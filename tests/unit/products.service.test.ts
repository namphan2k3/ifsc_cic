import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { productsService } from "@/features/products/service";

describe("Products 3-Layer Service (Mock Data Source)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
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
        vendorName: "GstarCAD",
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
});
