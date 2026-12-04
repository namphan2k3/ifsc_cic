export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export interface PaginatedResult<T> {
  pageItems: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startItem: number;
  endItem: number;
}

/**
 * Pure, deterministic pagination slicer with automatic page clamping.
 * Never returns an empty out-of-range page when `items.length > 0`.
 */
export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  requestedPageSize: number = DEFAULT_PAGE_SIZE,
): PaginatedResult<T> {
  const pageSize = Math.max(1, Math.floor(requestedPageSize) || DEFAULT_PAGE_SIZE);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);

  if (totalItems === 0) {
    return {
      pageItems: [],
      page: 1,
      pageSize,
      totalItems: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    };
  }

  const startIndex = (page - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  return {
    pageItems: items.slice(startIndex, endIndex),
    page,
    pageSize,
    totalItems,
    totalPages,
    startItem: startIndex + 1,
    endItem: endIndex,
  };
}

export type PageToken = number | "ellipsis";

/**
 * Builds a compact page window with ellipsis tokens (e.g. `[1, "ellipsis", 4, 5, 6, "ellipsis", 12]`).
 */
export function buildPageWindow(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const pages = new Set<number>([1, totalPages, safeCurrent]);
  if (safeCurrent - 1 > 1) pages.add(safeCurrent - 1);
  if (safeCurrent + 1 < totalPages) pages.add(safeCurrent + 1);
  if (safeCurrent <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (safeCurrent >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const tokens: PageToken[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const val = sorted[i];
    if (val === undefined) continue;
    const prev = sorted[i - 1];
    if (prev !== undefined && val - prev > 1) {
      tokens.push("ellipsis");
    }
    tokens.push(val);
  }

  return tokens;
}
