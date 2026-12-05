import { ChevronLeft, ChevronRight } from "lucide-react";

export default function PaginationBar({
  page = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  itemLabel = "mục",
}) {
  if (totalItems <= pageSize && totalPages <= 1) return null;

  const startIdx = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, page * pageSize);

  const pages = [];
  const maxVisible = 5;
  let startPage = Math.max(1, page - Math.floor(maxVisible / 2));
  let endPage = Math.min(totalPages, startPage + maxVisible - 1);
  if (endPage - startPage + 1 < maxVisible) {
    startPage = Math.max(1, endPage - maxVisible + 1);
  }
  for (let p = startPage; p <= endPage; p++) {
    pages.push(p);
  }

  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-studio-cream-soft/80 border-t border-studio-border text-xs sm:text-sm text-studio-muted"
    >
      <span className="tabular-nums">
        Hiển thị <strong className="text-studio-text font-semibold">{startIdx}–{endIdx}</strong> trên tổng số{" "}
        <strong className="text-studio-text font-semibold">{totalItems}</strong> {itemLabel}
      </span>

      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange?.(page - 1)}
          aria-label="Trang trước"
          className="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-studio-border bg-studio-surface text-studio-text text-xs font-semibold hover:border-studio-primary hover:bg-studio-cream-soft disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Trước</span>
        </button>

        {pages.map((p) => {
          const isCurrent = p === page;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange?.(p)}
              aria-current={isCurrent ? "page" : undefined}
              aria-label={`Trang ${p}`}
              className={`min-w-[44px] min-h-[44px] rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                isCurrent
                  ? "bg-studio-dark text-white shadow-xs"
                  : "bg-studio-surface border border-studio-border text-studio-text hover:border-studio-primary hover:bg-studio-cream-soft"
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange?.(page + 1)}
          aria-label="Trang sau"
          className="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-studio-border bg-studio-surface text-studio-text text-xs font-semibold hover:border-studio-primary hover:bg-studio-cream-soft disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>Sau</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
