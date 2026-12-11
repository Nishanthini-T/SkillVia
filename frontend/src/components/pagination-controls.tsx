import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PageResponse } from "@/lib/pagination";

export function PaginationControls<T>({
  result,
  onPageChange,
  className = "",
}: {
  result: PageResponse<T> | undefined;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (!result || result.totalElements === 0) return null;
  const firstItem = result.page * result.size + 1;
  const lastItem = Math.min(firstItem + result.content.length - 1, result.totalElements);
  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4 text-xs ${className}`}
    >
      <span className="text-muted-foreground">
        Showing {firstItem}–{lastItem} of {result.totalElements}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(result.page - 1)}
          disabled={result.first}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-muted-foreground transition-colors hover:border-cyan/40 hover:text-cyan disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <span className="min-w-16 text-center text-muted-foreground">
          Page {result.totalPages === 0 ? 0 : result.page + 1} of {result.totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(result.page + 1)}
          disabled={result.last}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-muted-foreground transition-colors hover:border-cyan/40 hover:text-cyan disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </nav>
  );
}
