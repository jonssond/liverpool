import { sanitizeUserInput, isClearlyOutOfContext } from "./inputGuard.js";
import { selectCandidates } from "./CatalogSelector.js";
import {
  buildSystemInstruction,
  buildUserPrompt,
  formatCatalog,
} from "./ChatPromptBuilder.js";
import { GeminiClient } from "./GeminiClient.js";
import { validate } from "./AIOutputValidator.js";
import { ChatMessageStore } from "./ChatMessageStore.js";
import { STANDARD_REFUSAL_MESSAGE } from "./types.js";
import type { ChatResponse } from "./types.js";
import type { CatalogVinyl } from "./CatalogSelector.js";
import type { ChatRepository } from "../../repositories/Chat.repository.js";
import type { VinylRepository } from "../../repositories/Vinyl.repository.js";

export class ChatService {
  private messageStore: ChatMessageStore;

  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly vinylRepository: VinylRepository,
    private readonly orderRepository: any,
    private readonly geminiClient: GeminiClient,
    modelVersion: string
  ) {
    this.messageStore = new ChatMessageStore(chatRepository, modelVersion);
  }

  async processUserMessage(
    customerId: string,
    userMessage: string
  ): Promise<ChatResponse> {
    const sanitized = sanitizeUserInput(userMessage);

    if (isClearlyOutOfContext(sanitized)) {
      return this.refuseWithoutAI(customerId, userMessage);
    }

    return this.answerWithAI(customerId, userMessage, sanitized);
  }

  private async refuseWithoutAI(
    customerId: string,
    userMessage: string
  ): Promise<ChatResponse> {
    const messageId = await this.messageStore.saveExchange(
      customerId,
      userMessage,
      STANDARD_REFUSAL_MESSAGE,
      []
    );
    return {
      messageId,
      message: STANDARD_REFUSAL_MESSAGE,
      suggestedVinylIds: [],
      estimatedTokens: 0,
    };
  }

  private async answerWithAI(
    customerId: string,
    userMessage: string,
    sanitized: string
  ): Promise<ChatResponse> {
    const allVinyls = (await this.vinylRepository.findAll()) as CatalogVinyl[];
    const catalogCandidates = await selectCandidates(
      sanitized,
      customerId,
      allVinyls,
      this.orderRepository
    );

    const catalogText = formatCatalog(catalogCandidates);
    const systemInstruction = buildSystemInstruction();
    const userPrompt = buildUserPrompt(sanitized, catalogText);

    const aiResponse = await this.geminiClient.generate(systemInstruction, userPrompt);
    const { message: finalMessage, suggestedVinylIds } = validate(
      aiResponse.text,
      catalogCandidates
    );

    const messageId = await this.messageStore.saveExchange(
      customerId,
      userMessage,
      finalMessage,
      suggestedVinylIds
    );

    return {
      messageId,
      message: finalMessage,
      suggestedVinylIds,
      estimatedTokens: aiResponse.tokensUsed,
    };
  }

  async rateChatMessage(
    messageId: string,
    customerId: string,
    rating: "helpful" | "not_helpful"
  ): Promise<void> {
    await this.messageStore.rateMessage(messageId, customerId, rating);
  }
}
