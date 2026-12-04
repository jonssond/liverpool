import type { Vinyl } from '../../mockData';

interface SuggestedVinylCardProps {
  vinyl: Vinyl;
  onAddToCart: (vinyl: Vinyl) => void;
}

export function SuggestedVinylCard({ vinyl, onAddToCart }: SuggestedVinylCardProps) {
  return (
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
        <h5 className="font-serif font-bold text-xs text-[#F4EFE6] truncate leading-tight">
          {vinyl.title}
        </h5>
        <p className="text-[10px] text-[#F4EFE6]/60 truncate mt-0.5">
          {vinyl.artist} • {vinyl.genre}
        </p>
        <p className="text-xs text-[#D97724] font-bold mt-1">R$ {vinyl.price.toFixed(2)}</p>
      </div>
      <button
        onClick={() => onAddToCart(vinyl)}
        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#D97724]/10 hover:bg-[#D97724] text-[#D97724] hover:text-[#F4EFE6] border border-[#D97724]/20 hover:border-transparent transition cursor-pointer"
      >
        Adicionar
      </button>
    </div>
  );
}
