import { useState, useRef, useEffect } from 'react';
import { sendChatMessage, rateChatMessage, type ChatResponse } from '../services/chatApi';
import type { Vinyl } from '../mockData';

interface ChatbotProps {
  customerId: string;
  onAddProductToCart: (product: Vinyl, qtyToAdd?: number) => void;
}

interface Message {
  id?: string;
  sender: 'user' | 'bot';
  text: string;
  suggestedVinyls?: Vinyl[];
  rating?: 'helpful' | 'not_helpful' | null;
}

export default function Chatbot({ customerId, onAddProductToCart }: ChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'bot',
      text: 'Olá! Sou o assistente virtual da Liverpool Discos. 🎧 Que tipo de som você gostaria de ouvir hoje? Posso sugerir alguns discos incríveis do nosso catálogo!'
    }
  ]);
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');

    setMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setLoading(true);

    try {
      const response: ChatResponse = await sendChatMessage(customerId, userText);
      setMessages(prev => [...prev, {
        id: response.messageId,
        sender: 'bot',
        text: response.message,
        suggestedVinyls: response.suggestedVinyls.map(v => ({
          id: v.id,
          title: v.title,
          artist: v.artist,
          genre: v.genre,
          year: v.year,
          price: v.price,
          stock: v.stock,
          coverUrl: v.coverUrl
        })),
        rating: null
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        sender: 'bot',
        text: 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente mais tarde.'
      }]);
      console.error('Chat error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRate = async (messageIndex: number, rating: 'helpful' | 'not_helpful') => {
    const message = messages[messageIndex];
    if (!message.id) return;

    try {
      await rateChatMessage(customerId, message.id, rating);
      setMessages(prev => {
        const updated = [...prev];
        updated[messageIndex].rating = rating;
        return updated;
      });
    } catch (error) {
      console.error('Rating error:', error);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans">
      {/* Trigger Button */}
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

      {/* Chat Window */}
      {isOpen && (
        <div
          data-cy="chatbot-window"
          className="w-[360px] md:w-[400px] h-[600px] rounded-3xl bg-[#121212] border border-[#4A5844]/40 flex flex-col shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200"
        >

          {/* Header */}
          <div className="bg-[#4A5844] px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#121212] flex items-center justify-center text-[#D97724] border border-[#D97724]/20">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
              </div>
              <div>
                <h4 className="font-serif font-bold text-[#F4EFE6] text-base leading-tight">Recomendações IA</h4>
                <span className="text-[11px] text-[#F4EFE6]/70 uppercase tracking-widest font-medium">Liverpool Discos</span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#F4EFE6]/70 hover:text-[#F4EFE6] transition cursor-pointer p-1"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#121212]/95 scrollbar-thin" data-cy="chatbot-messages">
            {messages.map((msg, i) => (
              <div key={i} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`} data-cy={`chatbot-msg-${msg.sender}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-[#D97724] text-[#F4EFE6] rounded-tr-none'
                    : 'bg-[#4A5844]/20 border border-[#4A5844]/30 text-[#F4EFE6] rounded-tl-none'
                }`}>
                  <p className="whitespace-pre-line">{msg.text}</p>
                </div>

                {msg.sender === 'bot' && msg.id && msg.suggestedVinyls && msg.suggestedVinyls.length > 0 && msg.rating === null && (
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => handleRate(i, 'helpful')}
                      className="text-xs px-2 py-1 rounded-lg bg-[#4A5844]/20 hover:bg-[#4A5844]/40 text-[#F4EFE6] transition"
                    >
                      👍 Útil
                    </button>
                    <button
                      onClick={() => handleRate(i, 'not_helpful')}
                      className="text-xs px-2 py-1 rounded-lg bg-[#4A5844]/20 hover:bg-[#4A5844]/40 text-[#F4EFE6] transition"
                    >
                      👎 Não útil
                    </button>
                  </div>
                )}

                {msg.sender === 'bot' && msg.rating && (
                  <div className="mt-2 text-xs text-[#F4EFE6]/50">
                    {msg.rating === 'helpful' ? '👍 Obrigado!' : '👎 Anotado'}
                  </div>
                )}

                {msg.suggestedVinyls && msg.suggestedVinyls.length > 0 && (
                  <div className="w-full mt-3 grid grid-cols-1 gap-2" data-cy="chatbot-vinyl-cards">
                    {msg.suggestedVinyls.map(vinyl => (
                      <div
                        key={vinyl.id}
                        data-cy={`chatbot-vinyl-card-${vinyl.id}`}
                        className="bg-[#121212] border border-[#4A5844]/30 rounded-xl p-3 flex gap-3 items-center hover:border-[#D97724]/40 transition group"
                      >
                        <img
                          src={vinyl.coverUrl}
                          alt={vinyl.title}
                          className="w-12 h-12 rounded-lg object-cover bg-black"
                        />
                        <div className="flex-1 min-w-0">
                          <h5 className="font-serif font-bold text-xs text-[#F4EFE6] truncate leading-tight">{vinyl.title}</h5>
                          <p className="text-[10px] text-[#F4EFE6]/60 truncate mt-0.5">{vinyl.artist} • {vinyl.genre}</p>
                          <p className="text-xs text-[#D97724] font-bold mt-1">R$ {vinyl.price.toFixed(2)}</p>
                        </div>
                        <button
                          onClick={() => onAddProductToCart(vinyl)}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#D97724]/10 hover:bg-[#D97724] text-[#D97724] hover:text-[#F4EFE6] border border-[#D97724]/20 hover:border-transparent transition cursor-pointer"
                        >
                          Adicionar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-1 justify-start">
                <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0s' }} />
                <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 rounded-full bg-[#F4EFE6]/50 animate-bounce" style={{ animationDelay: '0.4s' }} />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 bg-[#121212] border-t border-[#4A5844]/20 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder="Digite sua dúvida ou estilo musical..."
              disabled={loading}
              data-cy="chatbot-input"
              className="flex-1 bg-[#121212] border border-[#4A5844]/30 rounded-xl px-4 py-2 text-sm text-[#F4EFE6] focus:outline-none focus:border-[#D97724] transition font-sans disabled:opacity-50"
            />
            <button
              onClick={handleSend}
              disabled={loading}
              data-cy="chatbot-send"
              className="bg-[#D97724] hover:bg-[#D97724]/90 text-[#F4EFE6] p-2.5 rounded-xl transition cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-50"
            >
              <svg className="w-5 h-5 transform rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>

        </div>
      )}
    </div>
  );
}
