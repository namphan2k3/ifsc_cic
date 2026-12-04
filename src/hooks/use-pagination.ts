"use client";

import * as React from "react";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  paginateItems,
  type PaginatedResult,
} from "@/lib/pagination";

export interface UsePaginationOptions {
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
}

export interface CicPaginationControlsProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  pageSizeOptions: readonly number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
}

export interface UsePaginationReturn<T> extends PaginatedResult<T> {
  setPage: (nextPage: number) => void;
  setPageSize: (nextPageSize: number) => void;
  resetPage: () => void;
  controlsProps: CicPaginationControlsProps;
}

/**
 * Drop-in client pagination hook for any filtered table list.
 * Usage:
 * ```tsx
 * const pagination = usePagination(filteredRows, { defaultPageSize: 20 });
 * // render pagination.pageItems
 * <CicPagination {...pagination.controlsProps} itemLabel="bản ghi" />
 * ```
 */
export function usePagination<T>(
  items: readonly T[],
  options?: UsePaginationOptions,
): UsePaginationReturn<T> {
  const defaultPageSize = options?.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const pageSizeOptions = options?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;

  const [requestedPage, setRequestedPage] = React.useState(1);
  const [pageSize, setPageSizeState] = React.useState(defaultPageSize);

  const result = React.useMemo(
    () => paginateItems(items, requestedPage, pageSize),
    [items, requestedPage, pageSize],
  );

  // Keep internal state synced when items shrink and page gets clamped
  React.useEffect(() => {
    if (requestedPage !== result.page) {
      setRequestedPage(result.page);
    }
  }, [requestedPage, result.page]);

  const setPage = React.useCallback((nextPage: number) => {
    setRequestedPage(Math.max(1, Math.floor(nextPage) || 1));
  }, []);

  const setPageSize = React.useCallback((nextPageSize: number) => {
    const safe = Math.max(1, Math.floor(nextPageSize) || DEFAULT_PAGE_SIZE);
    setPageSizeState(safe);
    setRequestedPage(1);
  }, []);

  const resetPage = React.useCallback(() => {
    setRequestedPage(1);
  }, []);

  const controlsProps: CicPaginationControlsProps = React.useMemo(
    () => ({
      page: result.page,
      totalPages: result.totalPages,
      pageSize: result.pageSize,
      totalItems: result.totalItems,
      startItem: result.startItem,
      endItem: result.endItem,
      pageSizeOptions,
      onPageChange: setPage,
      onPageSizeChange: setPageSize,
    }),
    [
      result.page,
      result.totalPages,
      result.pageSize,
      result.totalItems,
      result.startItem,
      result.endItem,
      pageSizeOptions,
      setPage,
      setPageSize,
    ],
  );

  return {
    ...result,
    setPage,
    setPageSize,
    resetPage,
    controlsProps,
  };
}
