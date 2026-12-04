import { Router, Request, Response } from "express";
import { ChatService } from "../services/chat/ChatService.js";
import { GeminiClient } from "../services/chat/GeminiClient.js";
import { ChatController } from "../controllers/Chat.controller.js";
import { chatRepository } from "../repositories/Chat.repository.js";
import { vinylRepository } from "../repositories/Vinyl.repository.js";
import { orderRepository } from "../repositories/Order.repository.js";

const router = Router();

function getController() {
  const aiKey = process.env.AI_API_KEY;
  const aiModel = process.env.AI_MODEL || "gemini-2.0-flash";
  const geminiClient = new GeminiClient(aiKey || "", aiModel, fetch);
  const chatService = new ChatService(
    chatRepository,
    vinylRepository,
    orderRepository,
    geminiClient,
    aiModel
  );
  return new ChatController(chatService, vinylRepository);
}

router.post("/", async (req: Request, res: Response) => {
  const controller = getController();
  await controller.sendMessage(req, res);
});

router.post("/:id/feedback", async (req: Request, res: Response) => {
  const controller = getController();
  await controller.rateMessage(req, res);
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
