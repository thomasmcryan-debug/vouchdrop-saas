-- VouchDrop PostgreSQL Schema (Idempotent) - Brick & Mortar, SMB Services, and SaaS

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  business_type TEXT NOT NULL DEFAULT 'brick_and_mortar',
  brand_color TEXT NOT NULL DEFAULT '#0F9D68',
  plan TEXT NOT NULL DEFAULT 'free',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  subscription_status TEXT NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  default_annual_cap_pct INTEGER NOT NULL DEFAULT 15,
  slack_sales_webhook TEXT NOT NULL DEFAULT '',
  slack_product_webhook TEXT NOT NULL DEFAULT '',
  usage_credit_webhook TEXT NOT NULL DEFAULT '',
  usage_webhook_secret TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  reward_label TEXT NOT NULL,
  routing_target TEXT NOT NULL DEFAULT 'none',
  cooldown_days INTEGER NOT NULL DEFAULT 60,
  ftc_disclosure_required BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bounties_workspace_id ON bounties(workspace_id);

CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  stripe_customer_id TEXT NOT NULL DEFAULT '',
  acv_cents INTEGER NOT NULL DEFAULT 120000,
  renewal_date TEXT NOT NULL DEFAULT '',
  renewal_target_cents INTEGER NOT NULL DEFAULT 10000,
  annual_cap_cents INTEGER NOT NULL DEFAULT 50000,
  credits_earned_cents INTEGER NOT NULL DEFAULT 0,
  reference_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  reference_cooldown_days INTEGER NOT NULL DEFAULT 90,
  last_reference_at TIMESTAMPTZ,
  magic_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_accounts_workspace_id ON customer_accounts(workspace_id);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  bounty_id TEXT NOT NULL REFERENCES bounties(id) ON DELETE CASCADE,
  bounty_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  distilled_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  publish_consent BOOLEAN NOT NULL DEFAULT FALSE,
  ftc_disclosed BOOLEAN NOT NULL DEFAULT FALSE,
  reward_rail TEXT NOT NULL,
  reward_amount_cents INTEGER NOT NULL DEFAULT 0,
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

CREATE INDEX IF NOT EXISTS idx_submissions_workspace_id ON submissions(workspace_id);
CREATE INDEX IF NOT EXISTS idx_submissions_customer_id ON submissions(customer_id);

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
  ftc_disclosed BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proof_assets_workspace_id ON proof_assets(workspace_id);

CREATE TABLE IF NOT EXISTS reference_calls (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  prospect_company TEXT NOT NULL,
  influenced_arr_cents INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
