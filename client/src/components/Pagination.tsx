import Button from './Button';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  itemsShowing: { start: number; end: number; total: number };
  onPageChange: (page: number) => void;
  maxVisiblePages?: number;
}

export default function Pagination({
  currentPage,
  totalPages,
  itemsShowing,
  onPageChange,
  maxVisiblePages = 7,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const getVisiblePages = () => {
    const pages: (number | string)[] = [];
    const halfVisible = Math.floor(maxVisiblePages / 2);

    let startPage = Math.max(1, currentPage - halfVisible);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
      pages.push(1);
      if (startPage > 2) pages.push('...');
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) pages.push('...');
      pages.push(totalPages);
    }

    return pages;
  };

  const visiblePages = getVisiblePages();

  return (
    <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="text-xs text-faded-olive">
        Mostrando <span className="font-bold">{itemsShowing.start}</span> a{' '}
        <span className="font-bold">{itemsShowing.end}</span> de{' '}
        <span className="font-bold">{itemsShowing.total}</span> pedidos
      </div>
      <div className="flex gap-2 items-center flex-wrap justify-center">
        <Button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          variant="outline"
          size="sm"
          className="px-3 py-1 text-xs"
        >
          ← Anterior
        </Button>

        <div className="flex items-center gap-1">
          {visiblePages.map((page, idx) => (
            <button
              key={`${page}-${idx}`}
              onClick={() => typeof page === 'number' && onPageChange(page)}
              disabled={page === '...'}
              className={`w-7 h-7 text-xs font-medium rounded-lg transition ${
                page === currentPage
                  ? 'bg-warm-amber text-white'
                  : page === '...'
                  ? 'bg-transparent text-faded-olive/60 cursor-default'
                  : 'bg-gray-200 text-vinyl-black hover:bg-gray-300'
              }`}
            >
              {page}
            </button>
          ))}
        </div>

        <Button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          variant="outline"
          size="sm"
          className="px-3 py-1 text-xs"
        >
          Próxima →
        </Button>
      </div>
    </div>
  );
}
