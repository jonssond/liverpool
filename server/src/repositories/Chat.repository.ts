import { AppDataSource } from "../database/data-source.js";
import { ChatMessage } from "../entities/ChatMessage.entity.js";
import { CustomerPreference } from "../entities/CustomerPreference.entity.js";

export class ChatRepository {
  private messageRepo = AppDataSource.getRepository(ChatMessage);
  private preferenceRepo = AppDataSource.getRepository(CustomerPreference);

  async saveMessage(message: ChatMessage): Promise<ChatMessage> {
    return this.messageRepo.save(message);
  }

  async getMessageById(messageId: string): Promise<ChatMessage | null> {
    return this.messageRepo.findOne({ where: { id: messageId } });
  }

  async getMessagesByCustomerId(
    customerId: string,
    limit: number = 50
  ): Promise<ChatMessage[]> {
    return this.messageRepo.find({
      where: { customerId },
      order: { createdAt: "DESC" },
      take: limit,
    });
  }

  async updateMessageRating(
    messageId: string,
    rating: "helpful" | "not_helpful"
  ): Promise<ChatMessage | null> {
    await this.messageRepo.update({ id: messageId }, { rating });
    return this.messageRepo.findOne({ where: { id: messageId } });
  }

  async getHelpfulMessages(customerId: string): Promise<ChatMessage[]> {
    return this.messageRepo.find({
      where: { customerId, rating: "helpful" },
      order: { createdAt: "DESC" },
    });
  }

  async getOrCreatePreference(customerId: string): Promise<CustomerPreference> {
    let pref = await this.preferenceRepo.findOne({ where: { customerId } });

    if (!pref) {
      pref = this.preferenceRepo.create({
        customerId,
        favoriteGenres: [],
        favoriteArtists: [],
        origin: "inferred",
      });
      pref = await this.preferenceRepo.save(pref);
    }

    return pref;
  }

  async updatePreference(
    customerId: string,
    update: {
      favoriteGenres?: string[];
      favoriteArtists?: string[];
      origin?: "chat" | "inferred";
    }
  ): Promise<CustomerPreference> {
    const pref = await this.getOrCreatePreference(customerId);

    if (update.favoriteGenres) {
      pref.favoriteGenres = [
        ...new Set([...pref.favoriteGenres, ...update.favoriteGenres]),
      ];
    }

    if (update.favoriteArtists) {
      pref.favoriteArtists = [
        ...new Set([...pref.favoriteArtists, ...update.favoriteArtists]),
      ];
    }

    if (update.origin) {
      pref.origin = update.origin;
    }

    return this.preferenceRepo.save(pref);
  }
}

export const chatRepository = new ChatRepository();
