"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { buildPageWindow, DEFAULT_PAGE_SIZE_OPTIONS } from "@/lib/pagination";

export interface CicPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
  pageSizeOptions?: readonly number[];
  itemLabel?: string;
  className?: string;
}

/**
 * Shared CIC ERP Pagination Footer (`docs/04-ui-design-system.md` §3.3).
 * Pairs directly with `usePagination()` via `<CicPagination {...pagination.controlsProps} />`.
 */
export function CicPagination({
  page,
  totalPages,
  pageSize,
  totalItems,
  startItem,
  endItem,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel = "bản ghi",
  className,
}: CicPaginationProps) {
  if (totalItems === 0) {
    return null;
  }

  const tokens = buildPageWindow(page, totalPages);

  return (
    <div
      data-testid="cic-pagination"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/40 px-4 py-2.5 text-xs text-slate-600 tabular-nums",
        className,
      )}
    >
      <div className="text-slate-500">
        Hiển thị{" "}
        <span className="font-semibold text-slate-800">
          {startItem}–{endItem}
        </span>{" "}
        / <span className="font-semibold text-slate-800">{totalItems}</span>{" "}
        {itemLabel}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="inline-flex items-center gap-1.5 text-slate-500">
          <span className="hidden sm:inline">Hiển thị</span>
          <select
            aria-label="Số dòng mỗi trang"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / trang
              </option>
            ))}
          </select>
        </label>

        {totalPages > 1 ? (
          <nav
            aria-label="Phân trang"
            className="inline-flex items-center gap-1"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Trang trước"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand-300 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <span className="px-2 text-xs font-medium text-slate-700 sm:hidden">
              Trang {page} / {totalPages}
            </span>

            <div className="hidden items-center gap-1 sm:inline-flex">
              {tokens.map((token, idx) =>
                token === "ellipsis" ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="inline-flex h-8 min-w-[28px] items-center justify-center text-slate-400"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={token}
                    type="button"
                    onClick={() => onPageChange(token)}
                    aria-current={token === page ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors",
                      token === page
                        ? "bg-brand-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-600",
                    )}
                  >
                    {token}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Trang sau"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand-300 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
