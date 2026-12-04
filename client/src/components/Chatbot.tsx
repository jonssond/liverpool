import { useRef, useEffect, useState } from 'react';
import { useChat } from '../hooks/useChat';
import { ChatMessageBubble } from './chat/ChatMessageBubble';
import { SuggestedVinylCard } from './chat/SuggestedVinylCard';
import { ChatRatingButtons, ChatRatingDisplay } from './chat/ChatRatingButtons';
import { ChatInput } from './chat/ChatInput';
import type { Vinyl } from '../mockData';

interface ChatbotProps {
  customerId: string;
  onAddProductToCart: (product: Vinyl, qtyToAdd?: number) => void;
}

export default function Chatbot({ customerId, onAddProductToCart }: ChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const { messages, loading, sendMessage, rateMessage } = useChat(customerId);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    await sendMessage(input);
    setInput('');
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans">
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          data-cy="chatbot-toggle"
          className="flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-tr from-[#D97724] to-[#B85D43] text-[#F4EFE6] shadow-[0_4px_20px_rgba(217,119,36,0.4)] hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer"
        >
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </button>
      )}

      {isOpen && (
        <div
          data-cy="chatbot-window"
          className="w-[360px] md:w-[400px] h-[600px] rounded-3xl bg-[#121212] border border-[#4A5844]/40 flex flex-col shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200"
        >
          <div className="bg-[#4A5844] px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#121212] flex items-center justify-center text-[#D97724] border border-[#D97724]/20">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
              </div>
              <div>
                <h4 className="font-serif font-bold text-[#F4EFE6] text-base leading-tight">
                  Recomendações IA
                </h4>
                <span className="text-[11px] text-[#F4EFE6]/70 uppercase tracking-widest font-medium">
                  Liverpool Discos
                </span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#F4EFE6] hover:opacity-70 transition"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div
            data-cy="chatbot-messages"
            className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#121212]/95 scrollbar-thin"
          >
            {messages.map((msg, i) => (
              <div key={i}>
                <ChatMessageBubble sender={msg.sender} text={msg.text} />

                {msg.sender === 'bot' && msg.id && msg.suggestedVinyls && msg.suggestedVinyls.length > 0 && msg.rating === null && (
                  <ChatRatingButtons onRate={(rating) => rateMessage(i, rating)} />
                )}

                {msg.sender === 'bot' && msg.rating && (
                  <ChatRatingDisplay rating={msg.rating} />
                )}

                {msg.suggestedVinyls && msg.suggestedVinyls.length > 0 && (
                  <div className="w-full mt-3 grid grid-cols-1 gap-2" data-cy="chatbot-vinyl-cards">
                    {msg.suggestedVinyls.map((vinyl) => (
                      <SuggestedVinylCard
                        key={vinyl.id}
                        vinyl={vinyl}
                        onAddToCart={onAddProductToCart}
                      />
                    ))}
                  </div>
                )}

                {loading && i === messages.length - 1 && (
                  <div className="flex gap-1 justify-start">
                    <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0s' }} />
                    <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0.2s' }} />
                    <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0.4s' }} />
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            disabled={loading}
          />
        </div>
      )}
    </div>
  );
}
