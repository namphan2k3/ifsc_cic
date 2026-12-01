import { describe, it, expect } from "vitest";
import {
  extractParentTaxCode,
  hasVietnameseDiacriticsInKey,
  normalizeContractCode,
  normalizeLicenseKeyCode,
  normalizeMacOrHostId,
  normalizeTaxCode,
} from "@/lib/erp-seam";
import {
  formatNd30DocNumber,
  formatNd30PlaceAndDate,
  maskLicenseKeyForDocument,
} from "@/lib/nd30-format";

describe("ERP-Ready Natural Key Normalization & Smart-Paste Sanitizer", () => {
  it("normalizes tax codes and extracts 10-digit parent MST from 13-digit branch MST", () => {
    expect(normalizeTaxCode(" 0300942001 – 020 ")).toBe("0300942001-020");
    expect(extractParentTaxCode("0300942001-020")).toBe("0300942001");
    expect(extractParentTaxCode("0100106169")).toBe("0100106169");
  });

  it("normalizes contract codes consistently", () => {
    expect(normalizeContractCode("  hđ_424/dcs_cic_2026  ")).toBe("HĐ_424/DCS_CIC_2026");
  });

  it("strips zero-width characters from Smart Paste keys and detects accidental Telex diacritics", () => {
    expect(normalizeLicenseKeyCode('"\u200B3719-DFB8-A55A-D0F0\uFEFF"')).toBe(
      "3719-DFB8-A55A-D0F0",
    );
    expect(hasVietnameseDiacriticsInKey("ENJICAD-PRÔ-2025")).toBe(true);
    expect(hasVietnameseDiacriticsInKey("3719-DFB8-A55A-D0F0")).toBe(false);
  });

  it("normalizes standard MAC addresses while preserving non-MAC HostIDs", () => {
    expect(normalizeMacOrHostId("00:1a:2b:3c:4d:5e")).toBe("00-1A-2B-3C-4D-5E");
    expect(normalizeMacOrHostId("001a2b3c4d5e")).toBe("00-1A-2B-3C-4D-5E");
    expect(normalizeMacOrHostId("disk-sn-98765")).toBe("DISK-SN-98765");
  });
});

describe("Decree 30/2020/NĐ-CP Administrative Document Formatting", () => {
  it("formats document numbers and issue dates strictly per Appendix I of Decree 30/2020/NĐ-CP", () => {
    expect(formatNd30DocNumber(5, 2026, "BBBG-CIC")).toBe("05/2026/BBBG-CIC");
    expect(formatNd30DocNumber(12, 2026, "GXN-CIC")).toBe("12/2026/GXN-CIC");

    expect(formatNd30PlaceAndDate("Hà Nội", "2026-02-05T00:00:00.000Z")).toBe(
      "Hà Nội, ngày 05 tháng 02 năm 2026",
    );
    expect(formatNd30PlaceAndDate("Hà Nội", "2026-11-09T00:00:00.000Z")).toBe(
      "Hà Nội, ngày 09 tháng 11 năm 2026",
    );
  });

  it("masks license keys safely for masked handover minutes and internal audit reports", () => {
    expect(maskLicenseKeyForDocument("3719-DFB8-A55A-D0F0")).toBe("3719-••••-••••-D0F0");
    expect(maskLicenseKeyForDocument("SHORT")).toBe("••••••••");
  });
});
