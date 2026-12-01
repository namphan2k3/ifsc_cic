-- ============================================================================
-- Migration 0001: Initialize Isolated `cic_license` Schema & Modular Tables
-- SAFETY RULE: Strictly isolated inside `cic_license`. Zero touches on `public`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS cic_license;

-- 1. Internal CIC Staff Accounts (`admin_users`)
CREATE TABLE IF NOT EXISTS cic_license.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'license_operator', 'sales_viewer')),
  unit_code TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Dynamic Attribute Catalogs (`license_catalogs`: Hãng, Loại PM, Kiểu license, Thời hạn, Hình thức chuyển giao)
CREATE TABLE IF NOT EXISTS cic_license.license_catalogs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_type TEXT NOT NULL CHECK (
    catalog_type IN ('vendor', 'software_category', 'license_type', 'duration_preset', 'delivery_method')
  ),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  meta_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (catalog_type, code)
);

-- 3. Software Products Catalog & Download Hub (`products`)
CREATE TABLE IF NOT EXISTS cic_license.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  category_name TEXT,
  version TEXT,
  license_model TEXT NOT NULL DEFAULT 'standalone'
    CHECK (license_model IN ('standalone', 'network', 'named_user', 'dongle', 'file_license')),
  delivery_method TEXT,
  expiry_mode TEXT NOT NULL DEFAULT 'fixed_months'
    CHECK (expiry_mode IN ('vendor_api', 'fixed_months', 'perpetual')),
  default_duration_months INTEGER CHECK (default_duration_months IS NULL OR default_duration_months > 0),
  unit_label TEXT NOT NULL DEFAULT 'Bộ',
  installer_url TEXT,
  guide_url TEXT,
  deactivation_note TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  data_origin TEXT NOT NULL DEFAULT 'manual' CHECK (data_origin IN ('manual', 'excel_import', 'erp_sync')),
  erp_product_id TEXT UNIQUE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Customer, State Agency & Reseller Profiles (`customers` - ERP-Ready via `tax_code` + `erp_company_id`)
CREATE TABLE IF NOT EXISTS cic_license.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_code TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL DEFAULT 'enterprise'
    CHECK (entity_type IN ('enterprise', 'state_agency', 'individual')),
  company_name TEXT NOT NULL,
  short_name TEXT,
  company_role TEXT NOT NULL DEFAULT 'customer' CHECK (company_role IN ('customer', 'reseller', 'both')),
  province TEXT,
  address TEXT,
  representative_name TEXT,
  representative_title TEXT,
  phone TEXT,
  email TEXT,
  website TEXT,
  lead_unit TEXT,
  sale_owner_name TEXT,
  sale_owner_email TEXT,
  data_origin TEXT NOT NULL DEFAULT 'manual' CHECK (data_origin IN ('manual', 'excel_import', 'erp_sync')),
  erp_company_id TEXT UNIQUE,
  erp_synced_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Customer Contacts & Portal Login Accounts (`customer_contacts` - Password + 6-digit Email OTP)
CREATE TABLE IF NOT EXISTS cic_license.customer_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES cic_license.customers(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  position TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  can_login BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  username TEXT UNIQUE,
  password_hash TEXT,
  reset_token_hash TEXT,
  reset_token_expires_at TIMESTAMPTZ,
  otp_code_hash TEXT,
  otp_expires_at TIMESTAMPTZ,
  otp_attempts INTEGER NOT NULL DEFAULT 0,
  otp_cooldown_until TIMESTAMPTZ,
  data_origin TEXT NOT NULL DEFAULT 'manual' CHECK (data_origin IN ('manual', 'excel_import', 'erp_sync')),
  erp_contact_id TEXT,
  last_login_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cic_contacts_customer_email
  ON cic_license.customer_contacts (customer_id, lower(email));

CREATE INDEX IF NOT EXISTS idx_cic_contacts_login_email
  ON cic_license.customer_contacts (lower(email))
  WHERE can_login = TRUE AND is_active = TRUE;

-- 6. Software Contracts / Issuance Batches (`contracts` & `contract_items` - Standalone + ERP-Ready)
CREATE TABLE IF NOT EXISTS cic_license.contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES cic_license.customers(id) ON DELETE RESTRICT,
  buyer_customer_id UUID REFERENCES cic_license.customers(id) ON DELETE SET NULL,
  signed_date DATE,
  contract_status TEXT NOT NULL DEFAULT 'active'
    CHECK (contract_status IN ('draft', 'active', 'completed', 'cancelled')),
  lead_unit TEXT,
  sale_owner_name TEXT,
  sale_owner_email TEXT,
  data_origin TEXT NOT NULL DEFAULT 'manual' CHECK (data_origin IN ('manual', 'excel_import', 'erp_sync')),
  erp_contract_id TEXT UNIQUE,
  erp_synced_at TIMESTAMPTZ,
  erp_raw_snapshot JSONB,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cic_license.contract_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES cic_license.contracts(id) ON DELETE CASCADE,
  product_id UUID REFERENCES cic_license.products(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  vendor_supplier TEXT,
  delivery_method TEXT,
  version TEXT,
  license_duration_label TEXT,
  warranty_info TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. State-Standard Handover Minutes & Usage Certificates (`handover_documents` - Nghị định 30/2020/NĐ-CP)
CREATE TABLE IF NOT EXISTS cic_license.handover_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type TEXT NOT NULL CHECK (doc_type IN ('handover_minute', 'usage_certificate')),
  doc_number TEXT NOT NULL UNIQUE,
  verification_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES cic_license.customers(id) ON DELETE RESTRICT,
  contract_id UUID REFERENCES cic_license.contracts(id) ON DELETE SET NULL,
  issue_place TEXT NOT NULL DEFAULT 'Hà Nội',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  legal_bases_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  sender_rep_name TEXT NOT NULL,
  sender_rep_title TEXT NOT NULL,
  sender_auth_note TEXT,
  receiver_rep_name TEXT,
  receiver_rep_title TEXT,
  receiver_it_contact TEXT,
  key_display_mode TEXT NOT NULL DEFAULT 'masked'
    CHECK (
      key_display_mode IN ('full', 'masked', 'summary_only')
      AND (doc_type <> 'usage_certificate' OR key_display_mode = 'summary_only')
    ),
  copies_count INTEGER NOT NULL DEFAULT 4 CHECK (copies_count BETWEEN 1 AND 10),
  bilingual_mode BOOLEAN NOT NULL DEFAULT FALSE,
  items_snapshot JSONB NOT NULL DEFAULT '[]'::JSONB,
  license_key_ids UUID[] NOT NULL DEFAULT '{}'::UUID[],
  doc_status TEXT NOT NULL DEFAULT 'issued' CHECK (doc_status IN ('draft', 'issued', 'revoked')),
  revoked_reason TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cic_handover_docs_customer
  ON cic_license.handover_documents (customer_id, issue_date DESC);

-- 8. Customer Assigned & Self-Managed License Keys (`license_keys`)
CREATE TABLE IF NOT EXISTS cic_license.license_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES cic_license.customers(id) ON DELETE RESTRICT,
  contract_id UUID REFERENCES cic_license.contracts(id) ON DELETE SET NULL,
  is_cic_provided BOOLEAN NOT NULL DEFAULT TRUE,
  product_id UUID REFERENCES cic_license.products(id) ON DELETE SET NULL,
  custom_product_name TEXT,
  custom_vendor_name TEXT,
  custom_vendor_contact TEXT,
  key_code TEXT NOT NULL,
  delivery_method TEXT,
  license_type_label TEXT,
  version TEXT,
  warranty_info TEXT,
  vendor_status TEXT NOT NULL DEFAULT 'initialized'
    CHECK (vendor_status IN ('initialized', 'activated', 'expiring_soon', 'expired', 'revoked')),
  issued_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  expired_at TIMESTAMPTZ,
  last_checked_at TIMESTAMPTZ,
  sale_owner_email TEXT,
  admin_note TEXT,
  usage_status TEXT NOT NULL DEFAULT 'unused'
    CHECK (usage_status IN ('unused', 'in_use', 'maintenance')),
  pc_name TEXT,
  mac_address TEXT,
  end_user_name TEXT,
  end_user_email TEXT,
  end_user_phone TEXT,
  department TEXT,
  customer_note TEXT,
  updated_by_actor TEXT,
  checkin_token_hash TEXT UNIQUE,
  checkin_expires_at TIMESTAMPTZ,
  checkin_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cic_license_keys_unique_cic_code
  ON cic_license.license_keys (key_code)
  WHERE is_cic_provided = TRUE;

CREATE INDEX IF NOT EXISTS idx_cic_license_keys_customer
  ON cic_license.license_keys (customer_id, is_cic_provided);

CREATE INDEX IF NOT EXISTS idx_cic_license_keys_expiry
  ON cic_license.license_keys (expired_at)
  WHERE expired_at IS NOT NULL;

-- 9. Pre-imported Stock Key Pool (`key_pool` - Kho dữ liệu Keys)
CREATE TABLE IF NOT EXISTS cic_license.key_pool (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES cic_license.products(id) ON DELETE RESTRICT,
  key_code TEXT NOT NULL UNIQUE,
  version TEXT,
  license_type_label TEXT,
  pool_status TEXT NOT NULL DEFAULT 'in_stock'
    CHECK (pool_status IN ('in_stock', 'allocated', 'retired')),
  vendor_status TEXT NOT NULL DEFAULT 'initialized',
  expired_at TIMESTAMPTZ,
  allocated_license_key_id UUID REFERENCES cic_license.license_keys(id) ON DELETE SET NULL,
  allocated_at TIMESTAMPTZ,
  imported_by TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Vendor API Check History (`key_check_logs`)
CREATE TABLE IF NOT EXISTS cic_license.key_check_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_key_id UUID NOT NULL REFERENCES cic_license.license_keys(id) ON DELETE CASCADE,
  vendor_status TEXT NOT NULL,
  raw_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  checked_by TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Customer Technical Support & Machine Transfer Requests (`support_requests`)
CREATE TABLE IF NOT EXISTS cic_license.support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES cic_license.customers(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES cic_license.customer_contacts(id) ON DELETE SET NULL,
  license_key_id UUID REFERENCES cic_license.license_keys(id) ON DELETE SET NULL,
  request_type TEXT NOT NULL DEFAULT 'deactivate_transfer'
    CHECK (request_type IN ('deactivate_transfer', 'activation_error', 'renewal_quote', 'other')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  old_pc_info TEXT,
  new_pc_info TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'processing', 'resolved', 'closed')),
  admin_reply TEXT,
  handled_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Email Templates, Alert Milestone Rules & Delivery Logs (`email_templates`, `alert_rules`, `email_logs`)
CREATE TABLE IF NOT EXISTS cic_license.email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  template_type TEXT NOT NULL,
  subject_template TEXT NOT NULL,
  body_html_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cic_license.alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('before_or_after_expiry', 'after_activation')),
  offset_days INTEGER NOT NULL,
  template_id UUID NOT NULL REFERENCES cic_license.email_templates(id) ON DELETE RESTRICT,
  notify_customer BOOLEAN NOT NULL DEFAULT TRUE,
  notify_sale_owner BOOLEAN NOT NULL DEFAULT TRUE,
  cc_emails TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cic_license.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES cic_license.customers(id) ON DELETE SET NULL,
  template_id UUID REFERENCES cic_license.email_templates(id) ON DELETE SET NULL,
  alert_rule_id UUID REFERENCES cic_license.alert_rules(id) ON DELETE SET NULL,
  recipient_to TEXT NOT NULL,
  recipient_cc TEXT,
  subject TEXT NOT NULL,
  body_html TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  trigger_milestone_days INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Audit Logs, Integration Sync Logs & System Settings
CREATE TABLE IF NOT EXISTS cic_license.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'portal', 'system')),
  actor_id TEXT,
  actor_name TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  diff_summary JSONB NOT NULL DEFAULT '{}'::JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cic_license.integration_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  sync_mode TEXT NOT NULL CHECK (sync_mode IN ('manual', 'scheduled')),
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed')),
  records_processed INTEGER NOT NULL DEFAULT 0,
  records_created INTEGER NOT NULL DEFAULT 0,
  records_updated INTEGER NOT NULL DEFAULT 0,
  error_details JSONB,
  triggered_by TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS cic_license.system_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
