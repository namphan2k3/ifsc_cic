import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import tailwindConfig from "../../tailwind.config";

const ROOT_DIR = path.resolve(__dirname, "../..");
const SRC_DIR = path.join(ROOT_DIR, "src");
const MIGRATIONS_DIR = path.join(ROOT_DIR, "supabase/migrations");

function collectFiles(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, exts));
    } else if (entry.isFile() && exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Architecture, Security & CIC ERP Design Guardrails", () => {
  const allSrcFiles = collectFiles(SRC_DIR, [".ts", ".tsx"]);
  const allTsxFiles = collectFiles(SRC_DIR, [".tsx"]);

  it("enforces strict <= 500 lines limit on every .ts and .tsx file in src/** (zero exceptions)", () => {
    const oversized: string[] = [];
    for (const file of allSrcFiles) {
      const lines = fs.readFileSync(file, "utf-8").split(/\r?\n/).length;
      if (lines > 500) {
        oversized.push(`${path.relative(SRC_DIR, file)} (${lines} lines)`);
      }
    }
    expect(oversized).toEqual([]);
  });

  it("forbids explicit 'any' or '@ts-ignore' across src/**", () => {
    const violations: string[] = [];
    const anyPattern = /(:\s*any\b|\bas\s+any\b|@ts-ignore\b)/;
    for (const file of allSrcFiles) {
      const content = fs.readFileSync(file, "utf-8");
      if (anyPattern.test(content)) {
        violations.push(path.relative(SRC_DIR, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it("enforces 3-layer separation: UI (app/ & components/) never imports mock.repo, db.repo, mocks/data, or pg directly", () => {
    const uiFiles = [
      ...collectFiles(path.join(SRC_DIR, "app"), [".ts", ".tsx"]),
      ...collectFiles(path.join(SRC_DIR, "components"), [".ts", ".tsx"]),
    ];
    const forbiddenImport =
      /from\s+["']([^"']*(?:mock\.repo|db\.repo|mocks\/data|^pg$|@supabase\/supabase-js)[^"']*)["']/;
    const violations: string[] = [];

    for (const file of uiFiles) {
      const content = fs.readFileSync(file, "utf-8");
      if (forbiddenImport.test(content)) {
        violations.push(path.relative(SRC_DIR, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it("enforces Defense-in-Depth Auth Guard on EVERY /api/admin/** and /api/portal/** route.ts", () => {
    const adminRoutes = collectFiles(path.join(SRC_DIR, "app/api/admin"), ["route.ts"]);
    const portalRoutes = collectFiles(path.join(SRC_DIR, "app/api/portal"), ["route.ts"]);
    const missingAuth: string[] = [];

    for (const file of adminRoutes) {
      const rel = path.relative(SRC_DIR, file).replace(/\\/g, "/");
      if (rel.startsWith("app/api/admin/auth/")) continue;
      const content = fs.readFileSync(file, "utf-8");
      if (!content.includes("requireAdminSession(")) {
        missingAuth.push(`${rel} (missing requireAdminSession)`);
      }
    }

    for (const file of portalRoutes) {
      const rel = path.relative(SRC_DIR, file).replace(/\\/g, "/");
      if (rel.startsWith("app/api/portal/auth/")) continue;
      const content = fs.readFileSync(file, "utf-8");
      if (!content.includes("requirePortalSession(")) {
        missingAuth.push(`${rel} (missing requirePortalSession)`);
      }
    }

    const publicRoutes = collectFiles(path.join(SRC_DIR, "app/api/public"), ["route.ts"]);
    for (const file of publicRoutes) {
      const rel = path.relative(SRC_DIR, file).replace(/\\/g, "/");
      const allowedPublic =
        rel.startsWith("app/api/public/verify/") || rel.startsWith("app/api/public/checkin/");
      if (!allowedPublic) {
        missingAuth.push(`${rel} (unapproved /api/public endpoint)`);
      }
    }

    expect(missingAuth).toEqual([]);
  });

  it("forbids native browser dialogs (window.confirm, alert, prompt), hardcoded brand hexes, dark buttons, and non-Roboto font classes (font-mono, font-display) in .tsx files", () => {
    const dialogRegex = /\b(window\.)?(confirm|alert|prompt)\s*\(/;
    const hexRegex = /#(f97316|ea580c|c2410c|e95124|d24218|fff7ed|fff4f0)\b/i;
    const darkBtnRegex = /<button[^>]*className=[^>]*\bbg-(black|slate-900|slate-950|zinc-900)(?!\/)\b/;
    const forbiddenFontClassRegex = /\bfont-(mono|display)\b/;
    const violations: string[] = [];

    for (const file of allTsxFiles) {
      const rel = path.relative(SRC_DIR, file);
      const content = fs.readFileSync(file, "utf-8");
      if (dialogRegex.test(content)) violations.push(`${rel}: forbidden browser dialog`);
      if (hexRegex.test(content)) violations.push(`${rel}: forbidden hardcoded brand hex`);
      if (darkBtnRegex.test(content)) violations.push(`${rel}: forbidden dark button`);
      if (forbiddenFontClassRegex.test(content)) {
        violations.push(`${rel}: forbidden font-mono/font-display (must use unified Roboto font-sans)`);
      }
    }

    expect(violations).toEqual([]);
  });

  it("verifies Tailwind & Global CSS wire unified Roboto font and CIC ERP brand tokens", () => {
    const fonts = (tailwindConfig.theme?.extend as { fontFamily?: Record<string, string[]> })
      ?.fontFamily;
    expect(fonts?.sans).toContain("var(--font-roboto)");
    expect(fonts?.mono).toBeUndefined();
    expect(fonts?.display).toBeUndefined();

    const css = fs.readFileSync(path.join(SRC_DIR, "app/globals.css"), "utf-8");
    expect(css).toContain("--color-primary-500: #f97316");
    expect(css).toContain("--color-primary-600: #ea580c");
    expect(css).toContain(".cic-grid-table");
    expect(css).toContain(".input-cic");
    expect(css).toContain(".cic-surface-card");
  });

  it("enforces strict PostgreSQL schema isolation inside cic_license across all SQL migrations", () => {
    const sqlFiles = collectFiles(MIGRATIONS_DIR, [".sql"]);
    expect(sqlFiles.length).toBeGreaterThan(0);

    for (const sqlFile of sqlFiles) {
      const sql = fs.readFileSync(sqlFile, "utf-8");
      expect(sql).not.toMatch(/\bpublic\./i);
      expect(sql).not.toMatch(/\bDROP\s+SCHEMA\b/i);
      expect(sql).toContain("cic_license.");
    }
  });

  it("enforces compact <= 130px action column width on all .cic-grid-th 'Thao tác' headers (AGENTS.md Section 4)", () => {
    const actionThRegex =
      /<th[^>]*cic-grid-th[^>]*>(?:(?!<\/th>)[\s\S])*?Thao tác(?:(?!<\/th>)[\s\S])*?<\/th>/g;
    const twScalePx: Record<string, number> = {
      "w-36": 144,
      "w-40": 160,
      "w-44": 176,
      "w-48": 192,
      "w-52": 208,
      "w-56": 224,
      "w-60": 240,
      "w-64": 256,
    };
    const violations: string[] = [];

    for (const file of allTsxFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const matches = content.match(actionThRegex);
      if (!matches) continue;
      const rel = path.relative(SRC_DIR, file);
      for (const th of matches) {
        for (const [cls, px] of Object.entries(twScalePx)) {
          if (new RegExp(`\\b${cls}\\b`).test(th)) {
            violations.push(`${rel}: action header uses ${cls} (${px}px > 130px)`);
          }
        }
        const arb = th.match(/\bw-\[(\d+)px\]/);
        if (arb && Number(arb[1]) > 130) {
          violations.push(`${rel}: action header uses w-[${arb[1]}px] (> 130px)`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
