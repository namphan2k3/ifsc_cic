import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const IGNORED_DIRS = new Set(["node_modules", ".next", ".git", "coverage"]);
const SKIPPED_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".pdf",
  ".docx",
  ".lock",
]);

const SECRET_PATTERNS = [
  {
    id: "PRIVATE_KEY_BLOCK",
    description: "RSA / EC / OpenSSH Private Key",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    id: "GOOGLE_API_KEY",
    description: "Google / Gemini API Key (AIzaSy...)",
    regex: /\bAIzaSy[0-9A-Za-z_-]{33}\b/,
  },
  {
    id: "SUPABASE_SECRET_KEY",
    description: "Supabase Secret / Service Role Key",
    regex: /\b(?:sb_secret_[0-9A-Za-z_-]{20,}|sbp_[0-9a-f]{32,})\b/,
  },
  {
    id: "GITHUB_PAT_TOKEN",
    description: "GitHub Personal Access Token",
    regex: /\b(?:ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{50,})\b/,
  },
];

function walkSourceFiles(dir, relBase = "") {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full, rel));
    } else if (entry.isFile()) {
      results.push(rel);
    }
  }
  return results;
}

export function runSecretScan(rootDir = ROOT_DIR) {
  const findings = [];
  const allFiles = walkSourceFiles(rootDir);

  for (const relPath of allFiles) {
    const base = path.basename(relPath);
    if (/^\.env(?!\.example$)/i.test(base) && base !== ".env.local") {
      findings.push({
        file: relPath,
        rule: "UNEXPECTED_ENV_FILE",
        detail: `Phát hiện file môi trường nhạy cảm "${relPath}" trong workspace.`,
      });
      continue;
    }
    if (
      base === ".env.local" ||
      base === "package-lock.json" ||
      relPath === "scripts/secret-scan.mjs" ||
      relPath.startsWith("tests/")
    ) {
      continue;
    }

    const ext = path.extname(relPath).toLowerCase();
    if (SKIPPED_EXTS.has(ext)) continue;

    const content = fs.readFileSync(path.join(rootDir, relPath), "utf-8");
    for (const rule of SECRET_PATTERNS) {
      if (rule.regex.test(content)) {
        findings.push({
          file: relPath,
          rule: rule.id,
          detail: `${rule.description} phát hiện trong "${relPath}".`,
        });
      }
    }
  }

  return { passed: findings.length === 0, scannedCount: allFiles.length, findings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const result = runSecretScan(ROOT_DIR);
  if (!result.passed) {
    console.error("[Secret Scan] FAILED – Phát hiện khóa bí mật trong mã nguồn:");
    for (const f of result.findings) {
      console.error(`  - [${f.rule}] ${f.file}: ${f.detail}`);
    }
    process.exit(1);
  }
  console.log(`[Secret Scan] PASSED – Đã quét ${result.scannedCount} tệp, 0 rò rỉ khóa bí mật.`);
}
