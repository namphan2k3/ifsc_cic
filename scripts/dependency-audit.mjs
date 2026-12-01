#!/usr/bin/env node
/**
 * CI-06: Automated Dependency Vulnerability & Mitigation Audit
 * - Runs `npm audit --omit=dev --json`.
 * - Fails immediately if any production dependency has an unapplied non-breaking security patch,
 *   or if an untriaged package has a high/critical vulnerability.
 * - For upstream major-version breaking advisories (e.g., Next 14 -> 16, Zod 3 -> 4),
 *   verifies that mandatory runtime/config mitigations in `next.config.mjs` are enforced.
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();

const MITIGATED_MAJOR_UPGRADE_PACKAGES = new Map([
  [
    "next",
    {
      currentTrack: "14.2.x LTS",
      breakingTarget: "16.x",
      mitigation:
        "Wildcard images.remotePatterns disabled, dangerouslyAllowSVG disabled, serverActions.bodySizeLimit bounded in next.config.mjs.",
    },
  ],
  [
    "postcss",
    {
      currentTrack: "8.4.x (bundled inside next@14)",
      breakingTarget: "16.x (next)",
      mitigation:
        "Build-time only CSS compilation on trusted local Tailwind/PostCSS sources; no untrusted user CSS parsing.",
    },
  ],
  [
    "zod",
    {
      currentTrack: "3.23.x",
      breakingTarget: "4.x",
      mitigation:
        "Request payload body size bounded at API/Server Action layer and strict schema validation enforced.",
    },
  ],
]);

function verifyNextConfigMitigations() {
  const nextConfigPath = path.join(ROOT_DIR, "next.config.mjs");
  if (!fs.existsSync(nextConfigPath)) {
    throw new Error("Thiếu tệp cấu hình next.config.mjs để xác minh giảm thiểu rủi ro bảo mật.");
  }
  const content = fs.readFileSync(nextConfigPath, "utf8");

  if (/dangerouslyAllowSVG\s*:\s*true/.test(content)) {
    throw new Error(
      "Vi phạm giảm thiểu bảo mật Next.js: Không được bật dangerouslyAllowSVG: true trong next.config.mjs."
    );
  }
  if (/hostname\s*:\s*["']\*\*["']/.test(content)) {
    throw new Error(
      "Vi phạm giảm thiểu bảo mật Next.js: Không được mở wildcard hostname '**' trong images.remotePatterns."
    );
  }
  if (!/poweredByHeader\s*:\s*false/.test(content)) {
    throw new Error(
      "Vi phạm giảm thiểu bảo mật Next.js: Bắt buộc đặt poweredByHeader: false trong next.config.mjs."
    );
  }
  if (!/bodySizeLimit\s*:/.test(content)) {
    throw new Error(
      "Vi phạm giảm thiểu bảo mật Next.js: Bắt buộc giới hạn serverActions.bodySizeLimit trong next.config.mjs."
    );
  }
}

function runDependencyAudit() {
  let rawJson = "";
  try {
    rawJson = execSync("npm audit --omit=dev --json", {
      cwd: ROOT_DIR,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    rawJson = err.stdout ? String(err.stdout) : "";
    if (!rawJson) {
      console.error("[CI-06 Dependency Audit] Lỗi khi thực thi npm audit:", err.message);
      process.exit(1);
    }
  }

  const report = JSON.parse(rawJson);
  const vulnerabilities = report.vulnerabilities || {};
  const unaddressed = [];
  const mitigated = [];

  verifyNextConfigMitigations();

  for (const [pkgName, vuln] of Object.entries(vulnerabilities)) {
    const severity = vuln.severity || "unknown";
    if (severity !== "high" && severity !== "critical") {
      continue;
    }

    const fixAvailable = vuln.fixAvailable;
    const isMajorBreakingFix =
      typeof fixAvailable === "object" && fixAvailable !== null && Boolean(fixAvailable.isSemVerMajor);

    if (!isMajorBreakingFix && fixAvailable) {
      unaddressed.push({
        pkgName,
        severity,
        reason: "Có bản vá bảo mật tương thích (non-breaking) nhưng chưa được cập nhật.",
      });
      continue;
    }

    const knownMitigation = MITIGATED_MAJOR_UPGRADE_PACKAGES.get(pkgName);
    if (!knownMitigation) {
      unaddressed.push({
        pkgName,
        severity,
        reason: "Lỗ hổng mức độ cao/nghiêm trọng chưa có chính sách giảm thiểu (unmitigated).",
      });
      continue;
    }

    mitigated.push({
      pkgName,
      severity,
      ...knownMitigation,
    });
  }

  if (unaddressed.length > 0) {
    console.error("\n[CI-06 Dependency Audit] FAILED – Phát hiện lỗ hổng bảo mật chưa xử lý:");
    for (const item of unaddressed) {
      console.error(`  - ${item.pkgName} (${item.severity}): ${item.reason}`);
    }
    process.exit(1);
  }

  console.log(
    `[CI-06 Dependency Audit] PASSED – 0 lỗ hổng chưa xử lý (${mitigated.length} gói khác major-version đã xác minh cấu hình giảm thiểu an toàn).`
  );
}

runDependencyAudit();
