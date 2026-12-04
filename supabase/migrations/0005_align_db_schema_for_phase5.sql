-- ============================================================================
-- Migration 0005: Align `cic_license` Schema Columns for Phase 5.4B DB Repos
-- Schema Isolation: 100% strictly inside `cic_license.*` (NEVER touches public/auth/ERP)
-- Idempotent: Safe to re-run without side effects
-- ============================================================================

-- 1. Schema migration tracking ledger inside `cic_license`
CREATE TABLE IF NOT EXISTS cic_license._schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. cic_license.contract_items: Persist issued_count for O(1) progress tracking (`BR-3.2.3`)
ALTER TABLE cic_license.contract_items
  ADD COLUMN IF NOT EXISTS issued_count INTEGER NOT NULL DEFAULT 0
    CHECK (issued_count >= 0);

-- 3. cic_license.handover_documents: Persist immutable customer & contract snapshots (`BD-09`)
ALTER TABLE cic_license.handover_documents
  ADD COLUMN IF NOT EXISTS customer_snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS contract_code_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS contract_signed_date_snapshot TEXT;

-- 4. cic_license.email_templates: Track protected system templates for Reset Default (`Mốc 5.3`)
ALTER TABLE cic_license.email_templates
  ADD COLUMN IF NOT EXISTS is_system_template BOOLEAN NOT NULL DEFAULT FALSE;
