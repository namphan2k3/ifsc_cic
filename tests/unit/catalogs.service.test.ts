import { describe, it, expect, beforeEach } from "vitest";
import { catalogsService } from "@/features/catalogs/service";
import { toCatalogItem } from "@/features/catalogs/db.repo";
import { resetRepositoriesForTest } from "@/lib/repo-factory";

describe("Catalogs Service & SQL Mapping (Mốc 2.1)", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("lists seeded catalogs by catalogType and supports search", async () => {
    const vendors = await catalogsService.listCatalogs({ catalogType: "vendor" });
    expect(vendors.length).toBeGreaterThanOrEqual(5);
    expect(vendors.every((v) => v.catalogType === "vendor")).toBe(true);

    const searched = await catalogsService.listCatalogs({
      catalogType: "vendor",
      search: "enji",
    });
    expect(searched.some((v) => v.code === "ENJICAD_VENDOR")).toBe(true);
  });

  it("creates, rejects duplicate (catalogType, code), and updates soft status", async () => {
    const created = await catalogsService.createCatalogItem({
      catalogType: "vendor",
      code: "trimble_test",
      name: "Trimble Tekla",
      metaJson: { note: "Tekla Structures" },
      sortOrder: 99,
      isActive: true,
    });
    expect(created.code).toBe("TRIMBLE_TEST");

    await expect(
      catalogsService.createCatalogItem({
        catalogType: "vendor",
        code: "TRIMBLE_TEST",
        name: "Duplicate Trimble",
      }),
    ).rejects.toThrow(/đã tồn tại/);

    const updated = await catalogsService.updateCatalogItem(created.id, {
      isActive: false,
      name: "Trimble Inc.",
    });
    expect(updated.isActive).toBe(false);
    expect(updated.name).toBe("Trimble Inc.");
  });

  it("maps SQL cic_license.license_catalogs snake_case row to camelCase entity 1-to-1", () => {
    const mapped = toCatalogItem({
      id: "11111111-1111-4111-8111-111111111111",
      catalog_type: "duration_preset",
      code: "12M",
      name: "Thuê bao 12 tháng",
      meta_json: { months: 12, note: "Gia hạn hằng năm" },
      sort_order: 2,
      is_active: true,
      created_at: "2026-01-10T08:00:00.000Z",
      updated_at: "2026-01-10T08:00:00.000Z",
    });
    expect(mapped.catalogType).toBe("duration_preset");
    expect(mapped.metaJson.months).toBe(12);
    expect(mapped.sortOrder).toBe(2);
    expect(mapped.isActive).toBe(true);
  });
});
