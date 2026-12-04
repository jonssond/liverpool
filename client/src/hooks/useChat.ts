import { useState } from 'react';
import { sendChatMessage, rateChatMessage, type ChatResponse } from '../services/chatApi';
import type { Vinyl } from '../mockData';

interface Message {
  id?: string;
  sender: 'user' | 'bot';
  text: string;
  suggestedVinyls?: Vinyl[];
  rating?: 'helpful' | 'not_helpful' | null;
}

interface UseChatResult {
  messages: Message[];
  loading: boolean;
  sendMessage: (text: string) => Promise<void>;
  rateMessage: (messageIndex: number, rating: 'helpful' | 'not_helpful') => Promise<void>;
}

export function useChat(customerId: string): UseChatResult {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'bot',
      text: 'Olá! Sou o assistente virtual da Liverpool Discos. 🎧 Que tipo de som você gostaria de ouvir hoje? Posso sugerir alguns discos incríveis do nosso catálogo!',
    },
  ]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (text: string): Promise<void> => {
    if (!text.trim() || loading) return;

    const userMessage = text.trim();
    setMessages((prev) => [...prev, { sender: 'user', text: userMessage }]);
    setLoading(true);

    try {
      const response: ChatResponse = await sendChatMessage(customerId, userMessage);

      const suggestedVinyls = response.suggestedVinyls.map((v) => ({
        id: v.id,
        title: v.title,
        artist: v.artist,
        genre: v.genre,
        year: v.year,
        price: v.price,
        stock: v.stock,
        coverUrl: v.coverUrl,
      }));

      setMessages((prev) => [
        ...prev,
        {
          id: response.messageId,
          sender: 'bot',
          text: response.message,
          suggestedVinyls: suggestedVinyls.length > 0 ? suggestedVinyls : undefined,
          rating: null,
        },
      ]);
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente mais tarde.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const rateMessage = async (
    messageIndex: number,
    rating: 'helpful' | 'not_helpful'
  ): Promise<void> => {
    const message = messages[messageIndex];
    if (!message || !message.id) return;

    try {
      await rateChatMessage(customerId, message.id, rating);
      setMessages((prev) => {
        const updated = [...prev];
        updated[messageIndex] = { ...updated[messageIndex], rating };
        return updated;
      });
    } catch (error) {
      console.error('Rating error:', error);
    }
  };

  return { messages, loading, sendMessage, rateMessage };
}
