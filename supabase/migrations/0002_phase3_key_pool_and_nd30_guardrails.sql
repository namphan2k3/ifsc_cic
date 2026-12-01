-- Phase 3 Guardrails Migration (100% isolated inside schema `cic_license`)
-- Adds:
-- 1. Partial Unique Index UPPER(key_code) WHERE pool_status <> 'retired' on cic_license.key_pool
-- 2. contract_item_id FK + Partial Unique Index UPPER(key_code) WHERE is_cic_provided = TRUE AND vendor_status <> 'revoked' on cic_license.license_keys
-- 3. revoked_at & replaces_doc_id self-FK on cic_license.handover_documents

-- 1. cic_license.key_pool: Replace rigid UNIQUE(key_code) with case-insensitive Partial Unique Index
ALTER TABLE cic_license.key_pool
  DROP CONSTRAINT IF EXISTS key_pool_key_code_key;

DROP INDEX IF EXISTS cic_license.idx_cic_key_pool_active_unique_code;
CREATE UNIQUE INDEX idx_cic_key_pool_active_unique_code
  ON cic_license.key_pool (UPPER(key_code))
  WHERE pool_status <> 'retired';

CREATE INDEX IF NOT EXISTS idx_cic_key_pool_fifo_lookup
  ON cic_license.key_pool (product_id, version, license_type_label, created_at ASC)
  WHERE pool_status = 'in_stock';

-- 2. cic_license.license_keys: Link 1-to-1 contract_item_id + case-insensitive Partial Unique Index
ALTER TABLE cic_license.license_keys
  ADD COLUMN IF NOT EXISTS contract_item_id UUID REFERENCES cic_license.contract_items(id) ON DELETE SET NULL;

DROP INDEX IF EXISTS cic_license.idx_cic_license_keys_unique_cic_code;
CREATE UNIQUE INDEX idx_cic_license_keys_unique_cic_code
  ON cic_license.license_keys (UPPER(key_code))
  WHERE is_cic_provided = TRUE AND vendor_status <> 'revoked';

CREATE INDEX IF NOT EXISTS idx_cic_license_keys_contract_item
  ON cic_license.license_keys (contract_item_id)
  WHERE contract_item_id IS NOT NULL;

-- 3. cic_license.handover_documents: Track revocation timestamp & replacement chain
ALTER TABLE cic_license.handover_documents
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS replaces_doc_id UUID REFERENCES cic_license.handover_documents(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_cic_handover_docs_replaces
  ON cic_license.handover_documents (replaces_doc_id)
  WHERE replaces_doc_id IS NOT NULL;
