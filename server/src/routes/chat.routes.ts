import { Router, Request, Response } from "express";
import { chatService, ChatAIError } from "../services/Chat.service.js";
import { vinylRepository } from "../repositories/Vinyl.repository.js";

const router = Router();

router.post("/", async (req: Request, res: Response) => {
  try {
    const { customerId, message } = req.body;

    if (!customerId || typeof customerId !== "string") {
      return res.status(400).json({
        error: "customerId inválido",
      });
    }

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return res.status(400).json({
        error: "Mensagem vazia",
      });
    }

    console.log(`[Chat] Requisição de ${customerId}, ${message.length} chars`);

    const response = await chatService.processUserMessage(customerId, message);

    const suggestedVinyls =
      response.suggestedVinylIds.length > 0
        ? await vinylRepository.findByIds(response.suggestedVinylIds)
        : [];

    res.json({
      messageId: response.messageId,
      message: response.message,
      suggestedVinyls: suggestedVinyls.map((v) => ({
        id: v.id,
        title: v.title,
        artist: v.artist,
        genre: v.genre,
        year: v.year,
        price: typeof v.price === "string" ? parseFloat(v.price) : v.price,
        stock: typeof v.stock === "string" ? parseInt(v.stock) : v.stock || 0,
        coverUrl: v.coverUrl,
      })),
      estimatedTokens: response.estimatedTokens,
    });
  } catch (error) {
    if (error instanceof ChatAIError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("[Chat] Erro interno:", error instanceof Error ? error.message : "Erro");

    res.status(500).json({
      error: "Desculpe, não consegui processar sua pergunta. Tente novamente em instantes.",
    });
  }
});

router.post("/:id/feedback", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { customerId, rating } = req.body;

    if (!customerId || typeof customerId !== "string") {
      return res.status(400).json({
        error: "customerId inválido",
      });
    }

    if (!rating || !["helpful", "not_helpful"].includes(rating)) {
      return res.status(400).json({
        error: "rating deve ser 'helpful' ou 'not_helpful'",
      });
    }

    await chatService.rateChatMessage(
      typeof id === "string" ? id : id[0],
      customerId,
      rating
    );

    res.json({ success: true });
  } catch (error) {
    console.error("[Chat] Erro ao registrar feedback:", error);
    res.status(500).json({
      error: "Erro ao registrar feedback",
    });
  }
});

router.get("/vinyls", async (req: Request, res: Response) => {
  try {
    const vinyls = await vinylRepository.findAll();
    res.json(vinyls);
  } catch (error) {
    console.error("[Vinyls] Erro ao listar:", error);
    res.status(500).json({ error: "Erro ao listar vinis" });
  }
});

router.get("/vinyls/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const vinyl = await vinylRepository.findById(typeof id === "string" ? id : id[0]);

    if (!vinyl) {
      return res.status(404).json({ error: "Vinil não encontrado" });
    }

    res.json(vinyl);
  } catch (error) {
    console.error("[Vinyls] Erro ao buscar:", error);
    res.status(500).json({ error: "Erro ao buscar vinil" });
  }
});

export default router;
