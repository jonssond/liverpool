import { v4 as uuidv4 } from "uuid";
import type { ChatRepository } from "../../repositories/Chat.repository.js";
import { ChatMessage } from "../../entities/ChatMessage.entity.js";
import { AppDataSource } from "../../database/data-source.js";

export class ChatMessageStore {
  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly modelVersion: string
  ) {}

  async saveExchange(
    customerId: string,
    userMessage: string,
    assistantMessage: string,
    suggestedIds: string[]
  ): Promise<string> {
    const messageRepo = AppDataSource.getRepository(ChatMessage);
    const userMsgId = uuidv4();
    const assistantMsgId = uuidv4();

    const userMsg = messageRepo.create({
      id: userMsgId,
      customerId,
      role: "user",
      message: userMessage,
      suggestedVinylIds: [],
      rating: null,
      modelVersion: this.modelVersion,
    });

    const assistantMsg = messageRepo.create({
      id: assistantMsgId,
      customerId,
      role: "assistant",
      message: assistantMessage,
      suggestedVinylIds: suggestedIds,
      rating: null,
      modelVersion: this.modelVersion,
    });

    await messageRepo.save(userMsg);
    await messageRepo.save(assistantMsg);

    return assistantMsgId;
  }

  async rateMessage(
    messageId: string,
    customerId: string,
    rating: "helpful" | "not_helpful"
  ): Promise<void> {
    const message = await this.chatRepository.getMessageById(messageId);
    if (!message || message.customerId !== customerId) {
      throw new Error("Unauthorized: mensagem não encontrada ou pertence a outro cliente.");
    }

    await this.chatRepository.updateMessageRating(messageId, rating);
  }
}
