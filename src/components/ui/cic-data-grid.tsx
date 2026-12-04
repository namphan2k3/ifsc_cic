"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import { cn } from "@/lib/cn";
import { usePagination } from "@/hooks/use-pagination";
import { CicPagination } from "@/components/ui/cic-pagination";

export interface CicDataGridProps<TData> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
  getRowId?: (row: TData, index: number) => string;
  paginated?: boolean;
  defaultPageSize?: number;
  itemLabel?: string;
}

export function CicDataGrid<TData>({
  data,
  columns,
  emptyTitle = "Chưa có dữ liệu hiển thị",
  emptyDescription = "Thử thay đổi bộ lọc tìm kiếm hoặc thêm bản ghi mới.",
  loading = false,
  getRowId,
  paginated = true,
  defaultPageSize = 20,
  itemLabel = "bản ghi",
}: CicDataGridProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  const sortedRows = table.getRowModel().rows;
  const pagination = usePagination(sortedRows, { defaultPageSize });
  const visibleRows = paginated ? pagination.pageItems : sortedRows;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="cic-grid-table">
        <thead className="cic-grid-head">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const widthClass =
                  (header.column.columnDef.meta as { widthClassName?: string } | undefined)
                    ?.widthClassName ?? "";

                return (
                  <th
                    key={header.id}
                    className={cn("cic-grid-th text-left text-slate-600", widthClass)}
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="group inline-flex items-center gap-1 text-left uppercase tracking-[0.03em] hover:text-brand-600"
                      >
                        <span>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        {sorted === "asc" ? (
                          <ArrowUp className="h-3 w-3 text-brand-600" />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="h-3 w-3 text-brand-600" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        <tbody className="cic-grid-body">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <tr key={`skeleton-${idx}`}>
                <td colSpan={columns.length} className="cic-grid-cell py-3.5">
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                </td>
              </tr>
            ))
          ) : visibleRows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-12 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-1.5 px-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-bold text-slate-700">{emptyTitle}</div>
                  <div className="text-xs text-slate-400">{emptyDescription}</div>
                </div>
              </td>
            </tr>
          ) : (
            visibleRows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => {
                  const cellClass =
                    (cell.column.columnDef.meta as { cellClassName?: string } | undefined)
                      ?.cellClassName ?? "";
                  return (
                    <td key={cell.id} className={cn("cic-grid-cell", cellClass)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {paginated && !loading ? (
        <CicPagination {...pagination.controlsProps} itemLabel={itemLabel} />
      ) : null}
    </div>
  );
}
