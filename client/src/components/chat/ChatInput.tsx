interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled: boolean;
}

export function ChatInput({ value, onChange, onSend, disabled }: ChatInputProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onSend();
    }
  };

  return (
    <div className="p-4 bg-[#121212] border-t border-[#4A5844]/20 flex gap-2">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Digite sua dúvida ou estilo musical..."
        disabled={disabled}
        data-cy="chatbot-input"
        className="flex-1 bg-[#121212] border border-[#4A5844]/30 rounded-xl px-4 py-2 text-sm text-[#F4EFE6] focus:outline-none focus:border-[#D97724] transition font-sans disabled:opacity-50"
      />
      <button
        onClick={onSend}
        disabled={disabled}
        data-cy="chatbot-send"
        className="bg-[#D97724] hover:bg-[#D97724]/90 text-[#F4EFE6] p-2.5 rounded-xl transition cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-50"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </div>
  );
}
