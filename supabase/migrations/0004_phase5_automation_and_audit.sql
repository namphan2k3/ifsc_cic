-- ============================================================================
-- Migration 0004: Phase 5 Automation, Email Anti-Duplicate Dispatch & Audit Guardrails
-- Schema Isolation: 100% strictly inside `cic_license.*` (NEVER touches public/auth/ERP)
-- Idempotent: Safe to re-run without side effects
-- ============================================================================

-- 1. Anti-Duplicate Email Alert Dispatch Ledger (`BR-5.3.2`)
-- Links each dispatched `(license_key_id, alert_rule_id, target_date)` to its exact `email_logs`
-- record so SMTP failures preserve the dispatch lock (preventing cron spam) while centralized
-- Resend retries the exact failed log. Renewing a key updates `target_date` for the new cycle.
CREATE TABLE IF NOT EXISTS cic_license.email_alert_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_key_id UUID NOT NULL REFERENCES cic_license.license_keys(id) ON DELETE CASCADE,
  alert_rule_id UUID NOT NULL REFERENCES cic_license.alert_rules(id) ON DELETE CASCADE,
  target_date DATE NOT NULL,
  email_log_id UUID NOT NULL REFERENCES cic_license.email_logs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_email_alert_dispatches_key_rule_target
    UNIQUE (license_key_id, alert_rule_id, target_date)
);

CREATE INDEX IF NOT EXISTS idx_cic_email_alert_dispatches_email_log
  ON cic_license.email_alert_dispatches (email_log_id);

-- 2. Unique Alert Rule Milestone Guard (`(rule_type, offset_days)`)
-- Prevents creating duplicate milestone rules that would cause double notifications.
CREATE UNIQUE INDEX IF NOT EXISTS uq_cic_alert_rules_type_offset
  ON cic_license.alert_rules (rule_type, offset_days);

-- 3. Atomic Overlap Lock for Sync Workers (`BR-5.2.4`)
-- Guarantees at most ONE `running` job per `provider` at the database level (`23505` -> 409 Conflict).
CREATE UNIQUE INDEX IF NOT EXISTS uq_running_sync_job
  ON cic_license.integration_sync_logs (provider)
  WHERE status = 'running';

-- 4. Performance Indexes for Phase 5 Operational Tables
CREATE INDEX IF NOT EXISTS idx_cic_key_check_logs_key_checked_at
  ON cic_license.key_check_logs (license_key_id, checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_cic_email_logs_status_created_at
  ON cic_license.email_logs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cic_email_logs_customer_created_at
  ON cic_license.email_logs (customer_id, created_at DESC)
  WHERE customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cic_audit_logs_created_entity
  ON cic_license.audit_logs (created_at DESC, entity_type);

CREATE INDEX IF NOT EXISTS idx_cic_audit_logs_actor_created
  ON cic_license.audit_logs (actor_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cic_integration_sync_logs_provider_status_started
  ON cic_license.integration_sync_logs (provider, status, started_at DESC);
