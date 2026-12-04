import { Request, Response } from "express";
import type { ChatService } from "../services/chat/ChatService.js";
import type { VinylRepository } from "../repositories/Vinyl.repository.js";
import { ChatAIError } from "../services/chat/types.js";

export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly vinylRepository: VinylRepository
  ) {}

  async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      const { customerId, message } = req.body;

      if (typeof customerId !== "string") {
        res.status(400).json({ error: "customerId inválido" });
        return;
      }

      if (typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Mensagem vazia" });
        return;
      }

      console.log(`[Chat] Requisição de ${customerId}, ${message.length} chars`);

      const response = await this.chatService.processUserMessage(customerId, message);

      if (response.suggestedVinylIds.length > 0) {
        const vinyls = await this.vinylRepository.findByIds(response.suggestedVinylIds);
        const suggestedVinyls = vinyls.map((v: any) => ({
          id: v.id,
          title: v.title,
          artist: v.artist,
          genre: v.genre,
          year: v.year,
          price: parseFloat(String(v.price)),
          stock: parseInt(String(v.stock)) || 0,
          coverUrl: v.coverUrl,
        }));

        res.json({
          messageId: response.messageId,
          message: response.message,
          suggestedVinyls,
          estimatedTokens: response.estimatedTokens,
        });
      } else {
        res.json({
          messageId: response.messageId,
          message: response.message,
          suggestedVinyls: [],
          estimatedTokens: response.estimatedTokens,
        });
      }
    } catch (error: unknown) {
      this.sendChatError(res, error);
    }
  }

  async rateMessage(req: Request, res: Response): Promise<void> {
    try {
      const { customerId, rating } = req.body;
      const { id } = req.params;

      if (typeof customerId !== "string") {
        res.status(400).json({ error: "customerId inválido" });
        return;
      }

      if (!["helpful", "not_helpful"].includes(rating)) {
        res.status(400).json({ error: "rating deve ser 'helpful' ou 'not_helpful'" });
        return;
      }

      const messageId = typeof id === "string" ? id : id[0];
      await this.chatService.rateChatMessage(messageId, customerId, rating);

      res.json({ success: true });
    } catch (error: unknown) {
      res.status(500).json({ error: "Erro ao registrar feedback" });
    }
  }

  private sendChatError(res: Response, error: unknown): void {
    if (error instanceof ChatAIError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      res.status(500).json({
        error: "Desculpe, não consegui processar sua pergunta. Tente novamente em instantes.",
      });
    }
  }
}
