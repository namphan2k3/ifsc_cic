-- ============================================================================
-- Migration 0003: Phase 4 Customer Portal & Support Requests Guardrails
-- Schema Isolation: 100% strictly inside `cic_license.*` (NEVER touches public/auth/ERP)
-- Idempotent: Safe to re-run without side effects
-- ============================================================================

-- 1. Anti-duplicate Partial Unique Index for active support tickets on the same license key (`BR-4.4.3`, Section 7 #4)
-- Prevents race conditions when multiple IT contacts double-click or concurrently submit
-- identical active tickets (`open` / `processing`) for the same `(license_key_id, request_type)`.
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_key_ticket
  ON cic_license.support_requests (license_key_id, request_type)
  WHERE license_key_id IS NOT NULL AND status IN ('open', 'processing');

-- 2. Fast tenant & status listing index for `/portal/support` and `/admin/support-requests`
CREATE INDEX IF NOT EXISTS idx_cic_support_requests_customer_status
  ON cic_license.support_requests (customer_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cic_support_requests_status_created
  ON cic_license.support_requests (status, created_at DESC);

-- 3. Fast lookup for internal self-managed keys quota & soft-duplicate check (`BR-4.4.1`, `BR-4.4.2`)
CREATE INDEX IF NOT EXISTS idx_cic_license_keys_internal_soft_dup
  ON cic_license.license_keys (customer_id, UPPER(key_code), UPPER(COALESCE(pc_name, '')))
  WHERE is_cic_provided = FALSE;
