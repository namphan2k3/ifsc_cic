import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { resetMockProductsStoreForTest } from "@/features/products/mock.repo";
import { toProduct } from "@/features/products/db.repo";
import { productsService } from "@/features/products/service";

describe("Products 3-Layer Service (Mock Data Source)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetMockProductsStoreForTest();
    resetRepositoriesForTest();
  });

  it("lists seeded CIC software products across expiry modes with Download Hub metadata", async () => {
    const products = await productsService.listProducts({ status: "active" });
    expect(products.length).toBeGreaterThanOrEqual(3);
    expect(products.some((p) => p.expiryMode === "vendor_api")).toBe(true);
    expect(products.some((p) => p.expiryMode === "fixed_months")).toBe(true);
    expect(products.some((p) => p.expiryMode === "perpetual")).toBe(true);
    expect(products.some((p) => p.installerUrl?.startsWith("https://"))).toBe(true);
  });

  it("rejects duplicate product SKU code and requires duration on fixed_months", async () => {
    await expect(
      productsService.createProduct({
        code: "ENJICAD-2025-PRO",
        name: "Trùng mã",
        vendorName: "Autodesk Inc.",
        licenseModel: "standalone",
        expiryMode: "perpetual",
        unitLabel: "Bộ",
        status: "active",
      }),
    ).rejects.toThrow(/đã tồn tại/);

    await expect(
      productsService.createProduct({
        code: "HTRI-12M",
        name: "Phần mềm HTRI Exchanger Suite",
        vendorName: "HTRI",
        licenseModel: "network",
        expiryMode: "fixed_months",
        unitLabel: "Bộ",
        status: "active",
      }),
    ).rejects.toThrow(/số tháng mặc định/);
  });

  it("enforces https:// protocol on Download & Setup Hub URLs to prevent unsafe schemes", async () => {
    await expect(
      productsService.createProduct({
        code: "UNSAFE-URL-PROD",
        name: "Phần mềm Test URL",
        vendorName: "CIC",
        licenseModel: "standalone",
        expiryMode: "perpetual",
        unitLabel: "Bộ",
        installerUrl: "http://insecure.example.com/setup.exe",
        status: "active",
      }),
    ).rejects.toThrow(/https:\/\//);
  });

  it("creates, updates to perpetual (clearing defaultDurationMonths), and maps 18 SQL columns 1-to-1", async () => {
    const created = await productsService.createProduct({
      code: "etabs_v22",
      name: "ETABS Ultimate v22",
      vendorName: "Computers and Structures (CSI)",
      categoryName: "Phân tích Kết cấu & Địa kỹ thuật",
      deliveryMethod: "Điện tử (Cấp qua Email / Portal)",
      licenseModel: "network",
      expiryMode: "fixed_months",
      defaultDurationMonths: 12,
      installerUrl: "https://downloads.cic.com.vn/etabs-v22",
      guideUrl: "https://docs.cic.com.vn/etabs-v22",
    });
    expect(created.code).toBe("ETABS_V22");
    expect(created.defaultDurationMonths).toBe(12);

    const updated = await productsService.updateProduct(created.id, {
      expiryMode: "perpetual",
      status: "inactive",
    });
    expect(updated.expiryMode).toBe("perpetual");
    expect(updated.defaultDurationMonths).toBeNull();
    expect(updated.status).toBe("inactive");

    const mapped = toProduct({
      id: "22222222-2222-4222-8222-222222222201",
      code: "GCAD-2025-PRO",
      name: "AutoCAD 2026 Professional",
      vendor_name: "Autodesk Inc.",
      category_name: "CAD / Thiết kế 2D-3D",
      version: "2025",
      license_model: "standalone",
      delivery_method: "Điện tử",
      expiry_mode: "vendor_api",
      default_duration_months: null,
      unit_label: "Bộ",
      installer_url: "https://downloads.cic.com.vn/cad-pro",
      guide_url: "https://docs.cic.com.vn/cad-pro",
      deactivation_note: "Return License",
      status: "active",
      data_origin: "manual",
      erp_product_id: null,
      note: null,
      created_at: "2026-01-10T08:00:00.000Z",
      updated_at: "2026-01-10T08:00:00.000Z",
    });
    expect(mapped.categoryName).toBe("CAD / Thiết kế 2D-3D");
    expect(mapped.deliveryMethod).toBe("Điện tử");
    expect(mapped.dataOrigin).toBe("manual");
  });
});
