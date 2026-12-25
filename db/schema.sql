-- VouchDrop PostgreSQL Schema (Idempotent) - Brick & Mortar, SMB Services, Ecommerce, and SaaS

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  business_type TEXT NOT NULL DEFAULT 'brick_and_mortar',
  brand_color TEXT NOT NULL DEFAULT '#0D7A52',
  logo_url TEXT NOT NULL DEFAULT '',
  white_label_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  custom_domain TEXT NOT NULL DEFAULT '',
  custom_domain_verified BOOLEAN NOT NULL DEFAULT FALSE,
  points_label TEXT NOT NULL DEFAULT 'Points',
  points_per_dollar INTEGER NOT NULL DEFAULT 10,
  default_discount_pct INTEGER NOT NULL DEFAULT 15,
  plan TEXT NOT NULL DEFAULT 'free',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  subscription_status TEXT NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  default_annual_cap_pct INTEGER NOT NULL DEFAULT 15,
  shopify_store_domain TEXT NOT NULL DEFAULT '',
  shopify_admin_token TEXT NOT NULL DEFAULT '',
  slack_sales_webhook TEXT NOT NULL DEFAULT '',
  slack_product_webhook TEXT NOT NULL DEFAULT '',
  usage_credit_webhook TEXT NOT NULL DEFAULT '',
  crm_webhook_url TEXT NOT NULL DEFAULT '',
  apar_webhook_url TEXT NOT NULL DEFAULT '',
  usage_webhook_secret TEXT NOT NULL DEFAULT '',
  alert_exposure_threshold_cents INTEGER NOT NULL DEFAULT 100000,
  alert_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotent column upgrades for existing workspaces tables
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS white_label_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS custom_domain TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS custom_domain_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS points_label TEXT NOT NULL DEFAULT 'Points';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS points_per_dollar INTEGER NOT NULL DEFAULT 10;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS default_discount_pct INTEGER NOT NULL DEFAULT 15;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS shopify_store_domain TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS shopify_admin_token TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS crm_webhook_url TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS apar_webhook_url TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS alert_exposure_threshold_cents INTEGER NOT NULL DEFAULT 100000;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS alert_email TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS club_title TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS voucher_expiry_days INTEGER NOT NULL DEFAULT 180;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS freeform_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS freeform_reward_cents INTEGER NOT NULL DEFAULT 1500;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS freeform_reward_rail TEXT NOT NULL DEFAULT 'store_voucher';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS shopify_webhook_secret TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS custom_domain_verify_token TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS last_exposure_alert_at TIMESTAMPTZ;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS exposure_alerts_muted_until TIMESTAMPTZ;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS referral_welcome_cents INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS referral_referrer_cents INTEGER NOT NULL DEFAULT 1500;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS referral_referrer_points INTEGER NOT NULL DEFAULT 150;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS referral_auto_reward BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS tier_thresholds JSONB NOT NULL DEFAULT '{"Regular":0,"Insider":500,"VIP":1500,"Ambassador":5000}'::jsonb;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS shopify_min_order_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS shopify_allow_stacking BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_custom_domain_unique ON workspaces (LOWER(custom_domain)) WHERE custom_domain <> '';

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT 'Owner',
  workspace_role TEXT NOT NULL DEFAULT 'owner',
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_workspace_id ON users(workspace_id);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bounties (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bounty_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  instructions TEXT NOT NULL,
  reward_rail TEXT NOT NULL DEFAULT 'store_voucher',
  reward_amount_cents INTEGER NOT NULL DEFAULT 0,
  points_value INTEGER NOT NULL DEFAULT 100,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  reward_label TEXT NOT NULL,
  routing_target TEXT NOT NULL DEFAULT 'none',
  cooldown_days INTEGER NOT NULL DEFAULT 60,
  max_completions_per_customer INTEGER NOT NULL DEFAULT 0,
  allow_freeform_upload BOOLEAN NOT NULL DEFAULT TRUE,
  ftc_disclosure_required BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE bounties ADD COLUMN IF NOT EXISTS points_value INTEGER NOT NULL DEFAULT 100;
ALTER TABLE bounties ADD COLUMN IF NOT EXISTS discount_pct INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bounties ADD COLUMN IF NOT EXISTS max_completions_per_customer INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bounties ADD COLUMN IF NOT EXISTS allow_freeform_upload BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_bounties_workspace_id ON bounties(workspace_id);

CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  member_code TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'Regular',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  crm_external_id TEXT NOT NULL DEFAULT '',
  stripe_customer_id TEXT NOT NULL DEFAULT '',
  acv_cents INTEGER NOT NULL DEFAULT 120000,
  renewal_date TEXT NOT NULL DEFAULT '',
  renewal_target_cents INTEGER NOT NULL DEFAULT 10000,
  annual_cap_cents INTEGER NOT NULL DEFAULT 50000,
  credits_earned_cents INTEGER NOT NULL DEFAULT 0,
  points_balance INTEGER NOT NULL DEFAULT 0,
  lifetime_points INTEGER NOT NULL DEFAULT 0,
  reference_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  reference_cooldown_days INTEGER NOT NULL DEFAULT 90,
  last_reference_at TIMESTAMPTZ,
  referred_by_customer_id TEXT REFERENCES customer_accounts(id) ON DELETE SET NULL,
  referral_rewarded_at TIMESTAMPTZ,
  last_invited_at TIMESTAMPTZ,
  magic_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS member_code TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'Regular';
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS crm_external_id TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS points_balance INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS lifetime_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS referred_by_customer_id TEXT REFERENCES customer_accounts(id) ON DELETE SET NULL;
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS referral_rewarded_at TIMESTAMPTZ;
ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS last_invited_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_customer_accounts_workspace_id ON customer_accounts(workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_ws_email_unique ON customer_accounts (workspace_id, LOWER(contact_email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_ws_member_code_unique ON customer_accounts (workspace_id, UPPER(member_code)) WHERE member_code <> '';

CREATE TABLE IF NOT EXISTS customer_notes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'crm',
  body TEXT NOT NULL,
  invoice_ref TEXT NOT NULL DEFAULT '',
  credit_note_code TEXT NOT NULL DEFAULT '',
  routed_to TEXT NOT NULL DEFAULT '',
  routed_status TEXT NOT NULL DEFAULT 'internal',
  created_by TEXT NOT NULL DEFAULT 'Owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_notes_customer_id ON customer_notes(customer_id);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  bounty_id TEXT REFERENCES bounties(id) ON DELETE SET NULL,
  bounty_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  distilled_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  publish_consent BOOLEAN NOT NULL DEFAULT FALSE,
  ftc_disclosed BOOLEAN NOT NULL DEFAULT FALSE,
  reward_rail TEXT NOT NULL,
  reward_amount_cents INTEGER NOT NULL DEFAULT 0,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  reward_label TEXT NOT NULL,
  payout_idempotency_key TEXT UNIQUE,
  payout_status TEXT NOT NULL DEFAULT 'pending',
  payout_reference TEXT NOT NULL DEFAULT '',
  voucher_code TEXT UNIQUE,
  voucher_redeemed_at TIMESTAMPTZ,
  reviewer_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS points_awarded INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_submissions_workspace_id ON submissions(workspace_id);
CREATE INDEX IF NOT EXISTS idx_submissions_customer_id ON submissions(customer_id);

CREATE TABLE IF NOT EXISTS reward_instruments (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  submission_id TEXT REFERENCES submissions(id) ON DELETE SET NULL,
  instrument_type TEXT NOT NULL DEFAULT 'store_voucher',
  code TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'USD',
  amount_cents INTEGER NOT NULL DEFAULT 0,
  remaining_cents INTEGER NOT NULL DEFAULT 0,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'issued',
  external_provider TEXT NOT NULL DEFAULT 'vouchdrop',
  external_provider_id TEXT NOT NULL DEFAULT '',
  invoice_ref TEXT NOT NULL DEFAULT '',
  order_ref TEXT NOT NULL DEFAULT '',
  memo TEXT NOT NULL DEFAULT '',
  redemption_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  redeemed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  expiry_reminder_sent_at TIMESTAMPTZ,
  attributed_revenue_cents INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE reward_instruments ADD COLUMN IF NOT EXISTS expiry_reminder_sent_at TIMESTAMPTZ;
ALTER TABLE reward_instruments ADD COLUMN IF NOT EXISTS attributed_revenue_cents INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_reward_instruments_workspace_id ON reward_instruments(workspace_id);
CREATE INDEX IF NOT EXISTS idx_reward_instruments_customer_id ON reward_instruments(customer_id);
CREATE INDEX IF NOT EXISTS idx_reward_instruments_expiry ON reward_instruments(workspace_id, status, expires_at);

CREATE TABLE IF NOT EXISTS customer_assets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  submission_id TEXT REFERENCES submissions(id) ON DELETE SET NULL,
  asset_category TEXT NOT NULL DEFAULT 'freeform',
  status TEXT NOT NULL DEFAULT 'approved',
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  data_url TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  usage_rights_granted BOOLEAN NOT NULL DEFAULT FALSE,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE customer_assets ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

CREATE INDEX IF NOT EXISTS idx_customer_assets_workspace_id ON customer_assets(workspace_id);

CREATE TABLE IF NOT EXISTS merchant_alerts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_merchant_alerts_workspace_id ON merchant_alerts(workspace_id);

CREATE TABLE IF NOT EXISTS proof_assets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  submission_id TEXT UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
  customer_company TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_title TEXT NOT NULL DEFAULT 'Verified Customer',
  asset_type TEXT NOT NULL DEFAULT 'case_study',
  headline TEXT NOT NULL,
  quote TEXT NOT NULL,
  metrics_highlight TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  ftc_disclosed BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE proof_assets ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_proof_assets_workspace_id ON proof_assets(workspace_id);

CREATE TABLE IF NOT EXISTS reference_calls (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  submission_id TEXT UNIQUE REFERENCES submissions(id) ON DELETE SET NULL,
  prospect_company TEXT NOT NULL,
  influenced_arr_cents INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE reference_calls ADD COLUMN IF NOT EXISTS submission_id TEXT UNIQUE REFERENCES submissions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_reference_calls_workspace_id ON reference_calls(workspace_id);

CREATE TABLE IF NOT EXISTS routing_deliveries (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  submission_id TEXT,
  channel TEXT NOT NULL,
  target_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'delivered',
  payload_preview TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_routing_deliveries_workspace_id ON routing_deliveries(workspace_id);

CREATE TABLE IF NOT EXISTS stripe_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shopify_events (
  webhook_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_action_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_action_tokens_user_purpose ON auth_action_tokens(user_id, purpose);

CREATE TABLE IF NOT EXISTS account_contacts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  contact_role TEXT NOT NULL DEFAULT 'champion',
  phone TEXT NOT NULL DEFAULT '',
  magic_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_account_contacts_customer_id ON account_contacts(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_contacts_cust_email_unique ON account_contacts(customer_id, LOWER(email));

CREATE TABLE IF NOT EXISTS renewal_offers (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  offer_token TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  renewal_date TEXT NOT NULL DEFAULT '',
  contract_value_cents INTEGER NOT NULL DEFAULT 0,
  max_discount_cents INTEGER NOT NULL DEFAULT 0,
  required_activities INTEGER NOT NULL DEFAULT 2,
  selected_bounty_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  multi_year_terms JSONB NOT NULL DEFAULT '[]'::jsonb,
  selected_term_years INTEGER NOT NULL DEFAULT 1,
  personal_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ,
  created_by TEXT NOT NULL DEFAULT 'Owner',
  viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS upgrade_catalog JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS lifecycle_triggers JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE renewal_offers ADD COLUMN IF NOT EXISTS multi_year_terms JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE renewal_offers ADD COLUMN IF NOT EXISTS selected_term_years INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_renewal_offers_workspace_id ON renewal_offers(workspace_id);
CREATE INDEX IF NOT EXISTS idx_renewal_offers_customer_id ON renewal_offers(customer_id);

CREATE TABLE IF NOT EXISTS upgrade_claims (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  upgrade_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'seats',
  credit_cost_cents INTEGER NOT NULL DEFAULT 0,
  retail_value_cents INTEGER NOT NULL DEFAULT 0,
  requested_by TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested',
  fulfillment_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fulfilled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_upgrade_claims_workspace_id ON upgrade_claims(workspace_id);
CREATE INDEX IF NOT EXISTS idx_upgrade_claims_customer_id ON upgrade_claims(customer_id);

CREATE TABLE IF NOT EXISTS voc_feedback (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  submission_id TEXT REFERENCES submissions(id) ON DELETE SET NULL,
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  nps_score INTEGER,
  sentiment TEXT NOT NULL DEFAULT 'passive',
  theme TEXT NOT NULL DEFAULT 'product_gap',
  urgency TEXT NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  arr_impact_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  internal_owner_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voc_feedback_workspace_id ON voc_feedback(workspace_id);
CREATE INDEX IF NOT EXISTS idx_voc_feedback_customer_id ON voc_feedback(customer_id);
