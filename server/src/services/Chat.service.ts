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
  private readonly GENRE_KEYWORDS: Record<string, string[]> = {
    Rock: ["rock", "hard rock", "prog rock", "rock clássico"],
    Jazz: ["jazz", "bebop", "modal jazz"],
    Pop: ["pop", "pop rock"],
    Electronic: ["eletrônico", "electronic", "synth", "house", "techno"],
    Classical: ["clássica", "classical", "orquestra", "sinfonia"],
    "Funk / Soul": ["funk", "soul", "r&b", "groove"],
    "Hip Hop": ["hip hop", "rap", "hip-hop"],
    Reggae: ["reggae", "dub", "ska"],
  };

  private sanitizeUserInput(input: string): string {
    let sanitized = input.slice(0, 1000);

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

  private extractGenresFromMessage(message: string): string[] {
    const messageLower = message.toLowerCase();
    const foundGenres: string[] = [];

    for (const [genre, keywords] of Object.entries(this.GENRE_KEYWORDS)) {
      for (const keyword of keywords) {
        if (messageLower.includes(keyword)) {
          foundGenres.push(genre);
          break;
        }
      }
    }

    return foundGenres;
  }

  private extractOrderItems(orders: any[]): any[] {
    const items: any[] = [];
    for (const order of orders) {
      if (order.items && Array.isArray(order.items)) {
        items.push(...order.items);
      }
    }
    return items;
  }

  private countGenresFromItems(items: any[]): Map<string, number> {
    const genres = new Map<string, number>();
    for (const item of items) {
      if (item.category) {
        genres.set(item.category, (genres.get(item.category) || 0) + 1);
      }
    }
    return genres;
  }

  private extractArtistsFromItems(items: any[]): string[] {
    const artists = new Set<string>();
    for (const item of items) {
      if (item.artist) {
        artists.add(item.artist);
      }
    }
    return Array.from(artists);
  }

  private async getGenresFromHistory(customerId: string): Promise<string[]> {
    const orders = await orderRepository.findByCustomerAndStatus(customerId, "ENTREGUE");
    const items = this.extractOrderItems(orders);
    const genreFreq = this.countGenresFromItems(items);

    return Array.from(genreFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([genre]) => genre);
  }

  private async getPurchasedVinylIds(customerId: string): Promise<Set<string>> {
    const orders = await orderRepository.findByCustomerId(customerId);
    const items = this.extractOrderItems(orders);

    const purchased = new Set<string>();
    for (const item of items) {
      if (item.vinylId) {
        purchased.add(item.vinylId);
      }
    }
    return purchased;
  }

  private async getCustomerArtists(customerId: string): Promise<string[]> {
    const orders = await orderRepository.findByCustomerId(customerId);
    const items = this.extractOrderItems(orders);
    return this.extractArtistsFromItems(items).slice(0, 5);
  }

  private scoreVinyls(
    vinyls: any[],
    purchasedIds: Set<string>,
    preferredGenres: string[]
  ): Array<{ vinylId: string; score: number }> {
    return vinyls.map((vinyl) => {
      let score = 0;

      if (preferredGenres.includes(vinyl.genre)) {
        score += 2;
      }

      if (purchasedIds.has(vinyl.id)) {
        score -= 1;
      }

      score += vinyl.stock * 0.01;

      return { vinylId: vinyl.id, score };
    });
  }

  async inferPreferencesFromHistory(
    customerId: string,
    userMessage?: string
  ): Promise<{ genres: string[]; artists: string[] }> {
    try {
      let genres: string[] = [];
      if (userMessage) {
        genres = this.extractGenresFromMessage(userMessage);
      }

      if (genres.length === 0) {
        genres = await this.getGenresFromHistory(customerId);
      }

      const artists = await this.getCustomerArtists(customerId);

      return { genres, artists };
    } catch (error) {
      console.error(`[Chat] Erro ao inferir preferências de ${customerId}:`, error);
      return { genres: [], artists: [] };
    }
  }

  async findRecommendedVinyls(
    customerId: string,
    preferredGenres: string[],
    allVinyls: any[],
    limit: number = 15
  ): Promise<string[]> {
    try {
      const purchasedIds = await this.getPurchasedVinylIds(customerId);
      const scored = this.scoreVinyls(allVinyls, purchasedIds, preferredGenres);

      return scored
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((s) => s.vinylId);
    } catch (error) {
      console.error(
        `[Chat] Erro ao encontrar vinis recomendados para ${customerId}:`,
        error
      );
      return [];
    }
  }

  private buildVinylCatalog(allVinyls: any[], recommendedVinylIds: string[]): any[] {
    const topRecommended = recommendedVinylIds.slice(0, 20)
      .map(id => allVinyls.find(v => v.id === id))
      .filter((v): v is typeof allVinyls[0] => v !== undefined);

    const otherVinyls = allVinyls.filter(v => !recommendedVinylIds.includes(v.id)).slice(0, 20);

    return [...topRecommended, ...otherVinyls].slice(0, 50);
  }

  private formatCatalogText(catalog: any[]): string {
    return catalog
      .map((v, idx) => `${idx}. ${v.title} (${v.artist}, ${v.genre}, ${v.year})`)
      .join("\n");
  }

  private buildAIPrompt(
    userMessage: string,
    genres: string[],
    artists: string[],
    catalogText: string
  ): string {
    const historyText = artists.length > 0
      ? `Artistas que já comprou: ${artists.join(", ")}`
      : "Sem histórico de compras ainda";

    return `Você recomenda vinis em português, de forma amigável.

Perfil: ${genres.length > 0 ? genres.join(", ") : "Diversos"} | ${historyText}

Catálogo (use SÓ o ÍNDICE, NUNCA escreva nome/artista):
${catalogText}

Pergunta: "${userMessage}"

RÁPIDO! Recomende 2-3 discos em ÍNDICES: [0], [5], [12], etc.
Formato: "[0] - breve motivo\n[5] - breve motivo\n[12] - breve motivo"
Máx 150 palavras TOTAL. Amigável mas conciso. Nada de intro longa.`;
  }

  private buildPrompt(
    userMessage: string,
    genres: string[],
    artists: string[],
    recommendedVinylIds: string[],
    allVinyls: any[]
  ): { prompt: string; catalogForAI: any[] } {
    const catalogForAI = this.buildVinylCatalog(allVinyls, recommendedVinylIds);
    const catalogText = this.formatCatalogText(catalogForAI);
    const prompt = this.buildAIPrompt(userMessage, genres, artists, catalogText);

    return { prompt, catalogForAI };
  }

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
        });
        throw new Error(`Gemini API error: ${response.status}`);
      }

      const data = (await response.json()) as any;
      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || "Desculpe, não consegui responder.";

      const estimatedTokens = Math.ceil(text.length / 2.5) + 100;

      return { text, tokensUsed: estimatedTokens };
    } catch (error) {
      console.error("[Chat] Erro ao chamar Gemini:", error);
      throw error;
    }
  }

  private extractIndicesFromResponse(aiResponse: string, catalogForAI: any[]): string[] {
    const indices = new Set<number>();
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

  private async saveChatMessages(
    customerId: string,
    userMessage: string,
    finalMessage: string,
    suggestedIds: string[]
  ): Promise<string> {
    const userMsg = new ChatMessage();
    userMsg.id = uuidv4();
    userMsg.customerId = customerId;
    userMsg.role = "user";
    userMsg.message = userMessage;
    userMsg.rating = null;
    userMsg.suggestedVinylIds = [];
    userMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(userMsg);

    const assistantMsg = new ChatMessage();
    assistantMsg.id = uuidv4();
    assistantMsg.customerId = customerId;
    assistantMsg.role = "assistant";
    assistantMsg.message = finalMessage;
    assistantMsg.rating = null;
    assistantMsg.suggestedVinylIds = suggestedIds;
    assistantMsg.modelVersion = AI_MODEL;
    await chatRepository.saveMessage(assistantMsg);

    return assistantMsg.id;
  }

  async processUserMessage(
    customerId: string,
    userMessage: string
  ): Promise<ChatResponse> {
    const sanitized = this.sanitizeUserInput(userMessage);

    const inferred = await this.inferPreferencesFromHistory(customerId, sanitized);

    const allVinyls = await vinylRepository.findAll();

    const recommendedIds = await this.findRecommendedVinyls(
      customerId,
      inferred.genres,
      allVinyls,
      15
    );

    const { prompt, catalogForAI } = this.buildPrompt(
      sanitized,
      inferred.genres,
      inferred.artists,
      recommendedIds,
      allVinyls
    );
    const aiResponse = await this.callGeminiAPI(prompt);

    const suggestedIds = this.extractIndicesFromResponse(aiResponse.text, catalogForAI);
    const finalMessage = this.rewriteResponseWithDiscNames(aiResponse.text, catalogForAI);

    const messageId = await this.saveChatMessages(customerId, userMessage, finalMessage, suggestedIds);

    return {
      messageId,
      message: finalMessage,
      suggestedVinylIds: suggestedIds,
      estimatedTokens: aiResponse.tokensUsed,
    };
  }

  async rateChatMessage(
    messageId: string,
    customerId: string,
    rating: "helpful" | "not_helpful"
  ): Promise<void> {
    const msg = await chatRepository.getMessageById(messageId);

    if (!msg || msg.customerId !== customerId) {
      throw new Error("Unauthorized: mensagem não encontrada ou pertence a outro cliente.");
    }

    await chatRepository.updateMessageRating(messageId, rating);
  }
}

export const chatService = new ChatService();
