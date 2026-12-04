interface ChatMessageBubbleProps {
  sender: 'user' | 'bot';
  text: string;
}

export function ChatMessageBubble({ sender, text }: ChatMessageBubbleProps) {
  const isUser = sender === 'user';

  return (
    <div
      data-cy={`chatbot-msg-${sender}`}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[#D97724] text-[#F4EFE6] rounded-tr-none'
            : 'bg-[#4A5844]/20 border border-[#4A5844]/30 text-[#F4EFE6] rounded-tl-none'
        }`}
      >
        <p className="whitespace-pre-line">{text}</p>
      </div>
    </div>
  );
}
