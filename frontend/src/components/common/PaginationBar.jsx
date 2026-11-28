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
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#FAF9F5] border-t border-[#DDD8CC] text-xs text-[#4F564D]">
      <span>
        Hiển thị <strong className="text-[#1E231D]">{startIdx}–{endIdx}</strong> trên tổng số{" "}
        <strong className="text-[#1E231D]">{totalItems}</strong> {itemLabel}
      </span>

      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange?.(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DDD8CC] bg-white text-[#1E231D] font-semibold hover:border-[#8B9E7B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Trước</span>
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange?.(p)}
            className={`w-8 h-8 rounded-full font-semibold transition-colors cursor-pointer ${
              p === page
                ? "bg-[#3E5C3B] text-white shadow-sm"
                : "bg-white border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B] hover:text-[#1E231D]"
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange?.(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DDD8CC] bg-white text-[#1E231D] font-semibold hover:border-[#8B9E7B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>Sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
