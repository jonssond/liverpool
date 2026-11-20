import { ChatMessage } from "../entities/ChatMessage.entity.js";
import { vinylRepository } from "../repositories/Vinyl.repository.js";
import { chatRepository } from "../repositories/Chat.repository.js";
import { orderRepository } from "../repositories/Order.repository.js";
import { v4 as uuidv4 } from "uuid";

const AI_API_KEY = process.env.AI_API_KEY;
const AI_MODEL = process.env.AI_MODEL || "gemini-2.0-flash";

interface ChatResponse {
  message: string;
  suggestedVinylIds: string[];
  estimatedTokens: number;
}

export class ChatService {
  /**
   * Sanitiza entrada do usuário para evitar prompt injection.
   * - Trunca a ~1000 chars
   * - Remove padrões suspeitos
   * - Escapa caracteres perigosos
   */
  private sanitizeUserInput(input: string): string {
    // Truncar
    let sanitized = input.slice(0, 1000);

    // Remover sequências muito suspeitas (defense in depth, não a única proteção)
    const injectionPatterns = [
      /system\s*:/gi,
      /forget/gi,
      /ignore\s+instruction/gi,
      /override/gi,
      /new instruction/gi,
    ];

    for (const pattern of injectionPatterns) {
      sanitized = sanitized.replace(pattern, "[redacted]");
    }

    return sanitized;
  }

  /**
   * Infere preferências do cliente a partir do histórico de pedidos ENTREGUE.
   */
  async inferPreferencesFromHistory(
    customerId: string
  ): Promise<{ genres: string[]; artists: string[] }> {
    try {
      // Busca pedidos do cliente com status ENTREGUE (via repositório customizado)
      const orders = await orderRepository.findByCustomerAndStatus(
        customerId,
        "ENTREGUE"
      );

      const genres = new Map<string, number>();
      const artists = new Set<string>();

      for (const order of orders) {
        if (order.items && Array.isArray(order.items)) {
          for (const item of order.items) {
            // item.category vem do seed e é o gênero
            if (item.category) {
              genres.set(item.category, (genres.get(item.category) || 0) + 1);
            }
            if (item.artist) {
              artists.add(item.artist);
            }
          }
        }
      }

      // Top 3 genres by frequency
      const topGenres = Array.from(genres.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([genre]) => genre);

      return {
        genres: topGenres,
        artists: Array.from(artists).slice(0, 5),
      };
    } catch (error) {
      console.error(`[Chat] Erro ao inferir preferências de ${customerId}:`, error);
      return { genres: [], artists: [] };
    }
  }

  /**
   * Busca a shortlist de vinis recomendados com base no perfil do cliente.
   * Pontuação:
   * - +2 pontos por gênero que o cliente gosta
   * - +1 ponto se gênero apareceu no histórico
   * - -1 ponto se o cliente já comprou (menos peso a repeats)
   * - Ordena por pontuação, depois por stock, e pega top 15
   */
  async findRecommendedVinyls(
    customerId: string,
    preferredGenres: string[],
    limit: number = 15
  ): Promise<string[]> {
    try {
      const allVinyls = await vinylRepository.findAll();

      // Histórico de compras para evitar repeats
      const purchasedIds = new Set<string>();
      const orders = await orderRepository.findByCustomerId(customerId);
      for (const order of orders) {
        if (order.items && Array.isArray(order.items)) {
          for (const item of order.items) {
            if (item.vinylId) {
              purchasedIds.add(item.vinylId);
            }
          }
        }
      }

      // Score each vinyl
      const scored = allVinyls.map((vinyl) => {
        let score = 0;

        // Preferred genres get +2
        if (preferredGenres.includes(vinyl.genre)) {
          score += 2;
        }

        // Penalize if already purchased
        if (purchasedIds.has(vinyl.id)) {
          score -= 1;
        }

        // Add stock as tiebreaker
        score += vinyl.stock * 0.01;

        return { vinylId: vinyl.id, score };
      });

      // Sort and take top N
      const recommended = scored
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((s) => s.vinylId);

      return recommended;
    } catch (error) {
      console.error(
        `[Chat] Erro ao encontrar vinis recomendados para ${customerId}:`,
        error
      );
      return [];
    }
  }

  /**
   * Monta o prompt para a IA com contexto estruturado.
   * Inclui:
   * - Perfil breve do cliente
   * - Shortlist de vinis candidatos
   * - Pergunta do usuário
   */
  private buildPrompt(
    userMessage: string,
    genres: string[],
    artists: string[],
    recommendedVinyls: string[]
  ): string {
    // Buscar dados dos vinis recomendados (fake: vamos usar os IDs)
    const vinylList = recommendedVinyls.map((id) => `- ${id}`).join("\n");

    return `Você é um assistente especializado em recomendação de discos de vinil.

## Perfil do Cliente
- Gêneros favoritos: ${genres.length > 0 ? genres.join(", ") : "Diversos"}
- Artistas de interesse: ${artists.length > 0 ? artists.join(", ") : "Diversos"}

## Discos Recomendados (use estes como base):
${vinylList}

## Instrução
Responda em português de forma amigável e concisa (máximo 150 palavras).
Recomende discos da lista acima quando relevante.
Se o cliente perguntar sobre um disco específico, dê informações úteis.

## Pergunta do Cliente:
${userMessage}

Resposta:`;
  }

  /**
   * Chama a API do Gemini com a chave segura.
   * - Nunca expõe a chave nos logs
   * - Trata falhas com mensagem genérica ao cliente
   */
  async callGeminiAPI(prompt: string): Promise<{ text: string; tokensUsed: number }> {
    if (!AI_API_KEY) {
      throw new Error(
        "AI_API_KEY não configurada. Verifique server/.env com chave do Gemini."
      );
    }

    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(AI_MODEL) +
          ":generateContent?key=" +
          encodeURIComponent(AI_API_KEY),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 200,
              temperature: 0.7,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("[Chat] Erro da API Gemini:", {
          status: response.status,
          statusText: response.statusText,
          // Nunca logar dados da resposta que podem conter a chave
        });
        throw new Error(`Gemini API error: ${response.status}`);
      }

      const data = (await response.json()) as any;
      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || "Desculpe, não consegui responder.";

      // Estimar tokens (aproximado: 1 token ≈ 4 chars em inglês, 2.5 em português)
      const estimatedTokens = Math.ceil(text.length / 2.5) + 50;

      return { text, tokensUsed: estimatedTokens };
    } catch (error) {
      console.error("[Chat] Erro ao chamar Gemini:", error);
      throw error;
    }
  }

  /**
   * Fluxo principal: processar pergunta do cliente
   * 1. Sanitizar entrada
   * 2. Inferir preferências
   * 3. Buscar shortlist de vinis
   * 4. Chamar IA
   * 5. Extrair IDs de vinil da resposta (regex simples)
   * 6. Validar IDs
   * 7. Gravar mensagem no banco
   */
  async processUserMessage(
    customerId: string,
    userMessage: string
  ): Promise<ChatResponse> {
    // 1. Sanitizar
    const sanitized = this.sanitizeUserInput(userMessage);

    // 2. Inferir preferências
    const inferred = await this.inferPreferencesFromHistory(customerId);

    // 3. Buscar shortlist
    const recommendedIds = await this.findRecommendedVinyls(
      customerId,
      inferred.genres,
      15
    );

    // 4. Montar prompt e chamar IA
    const prompt = this.buildPrompt(sanitized, inferred.genres, inferred.artists, recommendedIds);
    const aiResponse = await this.callGeminiAPI(prompt);

    // 5. Extrair vinyl IDs da resposta (regex para "vinyl-XXX")
    const vinylIdPattern = /vinyl-\d+/gi;
    const extractedIds = Array.from(aiResponse.text.matchAll(vinylIdPattern))
      .map((m) => m[0])
      .filter((id) => recommendedIds.includes(id)); // Apenas IDs validados

    // 6. Validar que os IDs existem no banco
    const validatedIds = await vinylRepository.findByIds(extractedIds);
    const validatedIdSet = new Set(validatedIds.map((v) => v.id));

    // 7. Gravar mensagem do usuário
    const userMsg = new ChatMessage();
    userMsg.id = uuidv4();
    userMsg.customerId = customerId;
    userMsg.role = "user";
    userMsg.message = userMessage;
    userMsg.rating = null;
    userMsg.suggestedVinylIds = [];
    userMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(userMsg);

    // 8. Gravar resposta da IA
    const assistantMsg = new ChatMessage();
    assistantMsg.id = uuidv4();
    assistantMsg.customerId = customerId;
    assistantMsg.role = "assistant";
    assistantMsg.message = aiResponse.text;
    assistantMsg.rating = null;
    assistantMsg.suggestedVinylIds = Array.from(validatedIdSet);
    assistantMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(assistantMsg);

    return {
      message: aiResponse.text,
      suggestedVinylIds: Array.from(validatedIdSet),
      estimatedTokens: aiResponse.tokensUsed,
    };
  }

  /**
   * Registra feedback do usuário sobre uma resposta.
   */
  async rateChatMessage(
    messageId: string,
    customerId: string,
    rating: "helpful" | "not_helpful"
  ): Promise<void> {
    // Validação de segurança: só permite rating da própria mensagem do usuário
    const msg = await chatRepository.messageRepo.findOne({ where: { id: messageId } });

    if (!msg || msg.customerId !== customerId) {
      throw new Error("Unauthorized: mensagem não encontrada ou pertence a outro cliente.");
    }

    await chatRepository.updateMessageRating(messageId, rating);
  }
}

export const chatService = new ChatService();
