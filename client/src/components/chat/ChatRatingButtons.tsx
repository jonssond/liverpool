interface ChatRatingButtonsProps {
  onRate: (rating: 'helpful' | 'not_helpful') => void;
}

export function ChatRatingButtons({ onRate }: ChatRatingButtonsProps) {
  return (
    <div className="flex gap-2 mt-2">
      <button
        onClick={() => onRate('helpful')}
        className="text-xs px-2 py-1 rounded-lg bg-[#4A5844]/20 hover:bg-[#4A5844]/40 text-[#F4EFE6] transition"
      >
        👍 Útil
      </button>
      <button
        onClick={() => onRate('not_helpful')}
        className="text-xs px-2 py-1 rounded-lg bg-[#4A5844]/20 hover:bg-[#4A5844]/40 text-[#F4EFE6] transition"
      >
        👎 Não útil
      </button>
    </div>
  );
}

interface ChatRatingDisplayProps {
  rating: 'helpful' | 'not_helpful';
}

export function ChatRatingDisplay({ rating }: ChatRatingDisplayProps) {
  return (
    <div className="mt-2 text-xs text-[#F4EFE6]/50">
      {rating === 'helpful' ? '👍 Obrigado!' : '👎 Anotado'}
    </div>
  );
}
