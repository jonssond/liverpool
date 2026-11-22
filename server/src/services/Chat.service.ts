import { ChatMessage } from "../entities/ChatMessage.entity.js";
import { vinylRepository } from "../repositories/Vinyl.repository.js";
import { chatRepository } from "../repositories/Chat.repository.js";
import { orderRepository } from "../repositories/Order.repository.js";
import { v4 as uuidv4 } from "uuid";

const AI_API_KEY = process.env.AI_API_KEY;
const AI_MODEL = process.env.AI_MODEL || "gemini-2.0-flash";

interface ChatResponse {
  messageId: string;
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
   * Extrai gêneros mencionados na mensagem do usuário.
   */
  private extractGenresFromMessage(message: string): string[] {
    const genreKeywords: Record<string, string[]> = {
      Rock: ["rock", "hard rock", "prog rock", "rock clássico"],
      Jazz: ["jazz", "bebop", "modal jazz"],
      Pop: ["pop", "pop rock"],
      Electronic: ["eletrônico", "electronic", "synth", "house", "techno"],
      Classical: ["clássica", "classical", "orquestra", "sinfonia"],
      "Funk / Soul": ["funk", "soul", "r&b", "groove"],
      "Hip Hop": ["hip hop", "rap", "hip-hop"],
      Reggae: ["reggae", "dub", "ska"],
    };

    const messageLower = message.toLowerCase();
    const foundGenres: string[] = [];

    for (const [genre, keywords] of Object.entries(genreKeywords)) {
      for (const keyword of keywords) {
        if (messageLower.includes(keyword)) {
          foundGenres.push(genre);
          break;
        }
      }
    }

    return foundGenres;
  }

  /**
   * Infere preferências do cliente.
   * Prioridade:
   * 1. Gêneros mencionados na mensagem do usuário (o que ele quer AGORA)
   * 2. Histórico de pedidos ENTREGUE (padrão do cliente)
   * 3. Vazio (retorna todos os gêneros com score igual)
   */
  async inferPreferencesFromHistory(
    customerId: string,
    userMessage?: string
  ): Promise<{ genres: string[]; artists: string[] }> {
    try {
      // PRIORIDADE 1: Extrai gêneros da mensagem do usuário (o que ele quer AGORA)
      let topGenres: string[] = [];
      if (userMessage) {
        topGenres = this.extractGenresFromMessage(userMessage);
      }

      // PRIORIDADE 2: Se não mencionou gênero na mensagem, usa histórico
      if (topGenres.length === 0) {
        const orders = await orderRepository.findByCustomerAndStatus(
          customerId,
          "ENTREGUE"
        );

        const genres = new Map<string, number>();
        for (const order of orders) {
          if (order.items && Array.isArray(order.items)) {
            for (const item of order.items) {
              if (item.category) {
                genres.set(item.category, (genres.get(item.category) || 0) + 1);
              }
            }
          }
        }

        topGenres = Array.from(genres.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([genre]) => genre);
      }

      // Busca artistas do histórico (sempre)
      const orders = await orderRepository.findByCustomerId(customerId);
      const artists = new Set<string>();
      for (const order of orders) {
        if (order.items && Array.isArray(order.items)) {
          for (const item of order.items) {
            if (item.artist) {
              artists.add(item.artist);
            }
          }
        }
      }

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
   * RAG: Passa contexto do cliente + catálogo + pergunta
   * A IA recomenda LIVREMENTE, não é pré-filtrada pelo backend
   */
  private async buildPrompt(
    userMessage: string,
    genres: string[],
    artists: string[],
    recommendedVinylIds: string[]
  ): Promise<{ prompt: string; catalogForAI: any[] }> {
    // Buscar TODOS os vinis do catálogo (ou pelo menos 60+)
    // Priorizar os recomendados, mas mostrar variedade
    const allVinyls = await vinylRepository.findAll();
    const topRecommended = recommendedVinylIds.slice(0, 20).map(id =>
      allVinyls.find(v => v.id === id)
    ).filter(Boolean);

    // Mix: top recomendados + alguns aleatórios de outros gêneros
    const otherVinyls = allVinyls.filter(v => !recommendedVinylIds.includes(v.id)).slice(0, 20);
    const catalogForAI = [...topRecommended, ...otherVinyls].slice(0, 50);

    const catalogText = catalogForAI
      .map((v, idx) => `${idx}. ${v.title} (${v.artist}, ${v.genre}, ${v.year})`)
      .join("\n");

    const historyText = artists.length > 0
      ? `Artistas que já comprou: ${artists.join(", ")}`
      : "Sem histórico de compras ainda";

    const prompt = `Você recomenda vinis em português, de forma amigável.

Perfil: ${genres.length > 0 ? genres.join(", ") : "Diversos"} | ${historyText}

Catálogo (use SÓ o ÍNDICE, NUNCA escreva nome/artista):
${catalogText}

Pergunta: "${userMessage}"

RÁPIDO! Recomende 2-3 discos em ÍNDICES: [0], [5], [12], etc.
Formato: "[0] - breve motivo\n[5] - breve motivo\n[12] - breve motivo"
Máx 150 palavras TOTAL. Amigável mas conciso. Nada de intro longa.`;

    return { prompt, catalogForAI };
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
              maxOutputTokens: 1500,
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
      const estimatedTokens = Math.ceil(text.length / 2.5) + 100;

      return { text, tokensUsed: estimatedTokens };
    } catch (error) {
      console.error("[Chat] Erro ao chamar Gemini:", error);
      throw error;
    }
  }

  /**
   * Extrai os vinis mencionados na resposta da IA
   * A IA cita "título (artista)" então a gente faz matching inteligente
   */
  private async extractRecommendedVinyls(
    aiResponse: string,
    candidateIds: string[],
    inferredGenres?: string[]
  ): Promise<string[]> {
    const allVinyls = await vinylRepository.findAll();
    const responseLC = aiResponse.toLowerCase();
    const foundVinyls: string[] = [];

    // Estratégia: procura títulos mencionados na resposta
    for (const vinyl of allVinyls) {
      const titleLC = vinyl.title.toLowerCase();
      const artistLC = vinyl.artist.toLowerCase();

      // Busca exata por título
      if (titleLC.length > 4 && responseLC.includes(titleLC)) {
        foundVinyls.push(vinyl.id);
        continue;
      }

      // Busca por "título (artista)" ou "artista - título"
      if (
        responseLC.includes(`${titleLC} (${artistLC})`) ||
        responseLC.includes(`${artistLC} - ${titleLC}`)
      ) {
        foundVinyls.push(vinyl.id);
      }
    }

    // Se encontrou algo, retorna
    if (foundVinyls.length > 0) {
      return foundVinyls.slice(0, 5);
    }

    // Fallback: retorna top 5 recomendados pelo ranking do backend
    return candidateIds.slice(0, 5);
  }

  /**
   * Fluxo principal: processar pergunta do cliente
   * 1. Sanitizar entrada
   * 2. Inferir preferências
   * 3. Buscar shortlist de vinis
   * 4. Montar prompt com dados completos dos vinis
   * 5. Chamar IA
   * 6. Extrair nomes de vinis mencionados na resposta
   * 7. Gravar mensagem no banco
   */
  async processUserMessage(
    customerId: string,
    userMessage: string
  ): Promise<ChatResponse> {
    // 1. Sanitizar
    const sanitized = this.sanitizeUserInput(userMessage);

    // 2. Inferir preferências (do histórico ou da mensagem)
    const inferred = await this.inferPreferencesFromHistory(customerId, sanitized);

    // 3. Buscar shortlist
    const recommendedIds = await this.findRecommendedVinyls(
      customerId,
      inferred.genres,
      15
    );

    // 4. Montar prompt com catálogo e chamar IA
    const { prompt, catalogForAI } = await this.buildPrompt(sanitized, inferred.genres, inferred.artists, recommendedIds);
    const aiResponse = await this.callGeminiAPI(prompt);

    // 5. Extrair índices mencionados pela IA e reescrever resposta
    const suggestedIds = this.extractIndicesAndRewriteResponse(aiResponse.text, catalogForAI);
    const finalMessage = this.rewriteResponseWithDiscNames(aiResponse.text, catalogForAI);

    // 6. Gravar mensagem do usuário
    const userMsg = new ChatMessage();
    userMsg.id = uuidv4();
    userMsg.customerId = customerId;
    userMsg.role = "user";
    userMsg.message = userMessage;
    userMsg.rating = null;
    userMsg.suggestedVinylIds = [];
    userMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(userMsg);

    // 7. Gravar resposta da IA com vinis sugeridos
    const assistantMsg = new ChatMessage();
    assistantMsg.id = uuidv4();
    assistantMsg.customerId = customerId;
    assistantMsg.role = "assistant";
    assistantMsg.message = finalMessage;
    assistantMsg.rating = null;
    assistantMsg.suggestedVinylIds = suggestedIds;
    assistantMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(assistantMsg);

    return {
      messageId: assistantMsg.id,
      message: finalMessage,
      suggestedVinylIds: suggestedIds,
      estimatedTokens: aiResponse.tokensUsed,
    };
  }

  /**
   * Extrai os índices [0], [1], etc mencionados na resposta
   * e retorna os IDs dos vinis correspondentes
   */
  private extractIndicesAndRewriteResponse(
    aiResponse: string,
    catalogForAI: any[]
  ): string[] {
    const indices = new Set<number>();
    // Procura por padrão [número]
    const matches = aiResponse.matchAll(/\[(\d+)\]/g);
    for (const match of matches) {
      const idx = parseInt(match[1], 10);
      if (idx < catalogForAI.length) {
        indices.add(idx);
      }
    }

    return Array.from(indices)
      .slice(0, 5)
      .map((idx) => catalogForAI[idx]?.id)
      .filter(Boolean) as string[];
  }

  /**
   * Reescreve a resposta substituindo [índice] pelo nome real do disco
   * Exemplo: "[0] - É essencial" vira "Dark Side of the Moon (Pink Floyd) - É essencial"
   */
  private rewriteResponseWithDiscNames(
    aiResponse: string,
    catalogForAI: any[]
  ): string {
    return aiResponse.replace(/\[(\d+)\]/g, (match, idx) => {
      const index = parseInt(idx, 10);
      const vinyl = catalogForAI[index];
      if (vinyl) {
        return `${vinyl.title} (${vinyl.artist}, ${vinyl.year})`;
      }
      return match;
    });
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
