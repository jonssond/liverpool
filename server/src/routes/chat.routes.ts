import { Router, Request, Response } from "express";
import { chatService } from "../services/Chat.service.js";
import { vinylRepository } from "../repositories/Vinyl.repository.js";

const router = Router();

/**
 * POST /api/chat
 * Processa uma mensagem do usuário via chatbot
 *
 * Body: { customerId: string, message: string }
 * Response: { message: string, suggestedVinylIds: string[], estimatedTokens: number }
 *
 * Segurança:
 * - Valida que customerId não é vazio
 * - Sanitiza a mensagem no Chat.service
 * - Rate limit
 */
router.post("/", async (req: Request, res: Response) => {
  try {
    const { customerId, message } = req.body;

    // Validação básica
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

    // Log seguro (sem expor conteúdo completo)
    console.log(`[Chat] Requisição de ${customerId}, ${message.length} chars`);

    // Processa a mensagem
    const response = await chatService.processUserMessage(customerId, message);

    // Busca dados dos vinis sugeridos (para o frontend)
    const suggestedVinyls = await vinylRepository.findByIds(response.suggestedVinylIds);

    res.json({
      messageId: response.messageId,
      message: response.message,
      suggestedVinyls: suggestedVinyls.map((v) => ({
        id: v.id,
        title: v.title,
        artist: v.artist,
        genre: v.genre,
        price: typeof v.price === 'string' ? parseFloat(v.price) : v.price,
        stock: typeof v.stock === 'string' ? parseInt(v.stock) : (v.stock || 10),
        coverUrl: v.coverUrl,
      })),
      estimatedTokens: response.estimatedTokens,
    });
  } catch (error) {
    console.error("[Chat] Erro:", error);

    // Erro genérico ao cliente, detalhe no servidor
    res.status(500).json({
      error: "Desculpe, não consegui processar sua pergunta. Tente novamente em instantes.",
    });
  }
});

/**
 * POST /api/chat/messages/:id/feedback
 * Registra feedback (útil/não útil) sobre uma resposta
 *
 * Body: { rating: 'helpful' | 'not_helpful' }
 *
 * Segurança:
 * - Valida que messageId corresponde ao cliente (no Chat.service)
 * - Valida que rating é um dos valores permitidos
 */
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

    // Registra o feedback (com validação de ownership inside)
    await chatService.rateChatMessage(id, customerId, rating);

    res.json({ success: true });
  } catch (error) {
    console.error("[Chat] Erro ao registrar feedback:", error);
    res.status(500).json({
      error: "Erro ao registrar feedback",
    });
  }
});

/**
 * GET /api/vinyls
 * Lista todos os vinis do catálogo
 */
router.get("/vinyls", async (req: Request, res: Response) => {
  try {
    const vinyls = await vinylRepository.findAll();
    res.json(vinyls);
  } catch (error) {
    console.error("[Vinyls] Erro ao listar:", error);
    res.status(500).json({ error: "Erro ao listar vinis" });
  }
});

/**
 * GET /api/vinyls/:id
 * Detalhe de um vinil específico
 */
router.get("/vinyls/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const vinyl = await vinylRepository.findById(id);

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
