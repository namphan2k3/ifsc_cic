import { describe, expect, it } from "vitest";
import { buildPageWindow, paginateItems } from "@/lib/pagination";

describe("Shared Pagination Utilities (src/lib/pagination.ts)", () => {
  it("handles empty datasets cleanly without returning out-of-bounds indices", () => {
    const res = paginateItems([], 3, 20);
    expect(res).toEqual({
      pageItems: [],
      page: 1,
      pageSize: 20,
      totalItems: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    });
  });

  it("slices pages accurately and clamps out-of-range pages when list shrinks", () => {
    const rows = Array.from({ length: 53 }, (_, i) => `item-${i + 1}`);

    const page2 = paginateItems(rows, 2, 20);
    expect(page2.page).toBe(2);
    expect(page2.totalPages).toBe(3);
    expect(page2.startItem).toBe(21);
    expect(page2.endItem).toBe(40);
    expect(page2.pageItems[0]).toBe("item-21");
    expect(page2.pageItems).toHaveLength(20);

    const clampedHigh = paginateItems(rows, 99, 20);
    expect(clampedHigh.page).toBe(3);
    expect(clampedHigh.startItem).toBe(41);
    expect(clampedHigh.endItem).toBe(53);
    expect(clampedHigh.pageItems).toHaveLength(13);

    const clampedLow = paginateItems(rows, 0, 10);
    expect(clampedLow.page).toBe(1);
    expect(clampedLow.startItem).toBe(1);
    expect(clampedLow.endItem).toBe(10);
  });

  it("builds compact ellipsis page windows for large page counts", () => {
    expect(buildPageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPageWindow(1, 15)).toEqual([1, 2, 3, 4, "ellipsis", 15]);
    expect(buildPageWindow(8, 15)).toEqual([1, "ellipsis", 7, 8, 9, "ellipsis", 15]);
    expect(buildPageWindow(14, 15)).toEqual([1, "ellipsis", 12, 13, 14, 15]);
  });
});
