import crypto from 'node:crypto';
import pg from 'pg';
import { getSeedPreset } from '../src/data/templates.js';
import { runMigrations } from './migrate.js';

function nowIso() {
  return new Date().toISOString();
}

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function createSlug(name) {
  const base =
    String(name || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28) || 'workspace';
  return `${base}-${crypto.randomBytes(2).toString('hex')}`;
}

function createMagicToken() {
  return `vd_ml_${crypto.randomBytes(18).toString('hex')}`;
}

function futureDateStr(daysAhead) {
  return new Date(Date.now() + daysAhead * 86400 * 1000).toISOString().slice(0, 10);
}

function mapWorkspace(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    businessType: row.business_type || 'brick_and_mortar',
    brandColor: row.brand_color,
    plan: row.plan,
    billingCycle: row.billing_cycle,
    subscriptionStatus: row.subscription_status,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    defaultAnnualCapPct: Number(row.default_annual_cap_pct),
    slackSalesWebhook: row.slack_sales_webhook || '',
    slackProductWebhook: row.slack_product_webhook || '',
    usageCreditWebhook: row.usage_credit_webhook || '',
    usageWebhookSecret: row.usage_webhook_secret || '',
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    email: row.email,
    name: row.name,
    roleTitle: row.role_title,
    workspaceRole: row.workspace_role,
    passwordHash: row.password_hash,
    tokenVersion: Number(row.token_version),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapBounty(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    bountyType: row.bounty_type,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    rewardRail: row.reward_rail,
    rewardAmountCents: Number(row.reward_amount_cents),
    rewardLabel: row.reward_label,
    routingTarget: row.routing_target,
    cooldownDays: Number(row.cooldown_days),
    ftcDisclosureRequired: Boolean(row.ftc_disclosure_required),
    autoApprove: Boolean(row.auto_approve),
    active: Boolean(row.active),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapCustomer(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    companyName: row.company_name,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    stripeCustomerId: row.stripe_customer_id || '',
    acvCents: Number(row.acv_cents),
    renewalDate: row.renewal_date || '',
    renewalTargetCents: Number(row.renewal_target_cents),
    annualCapCents: Number(row.annual_cap_cents),
    creditsEarnedCents: Number(row.credits_earned_cents),
    referenceEligible: Boolean(row.reference_eligible),
    referenceCooldownDays: Number(row.reference_cooldown_days),
    lastReferenceAt: row.last_reference_at ? new Date(row.last_reference_at).toISOString() : null,
    magicToken: row.magic_token,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    bountyId: row.bounty_id,
    bountyType: row.bounty_type,
    status: row.status,
    payload: row.payload || {},
    distilledSummary: row.distilled_summary || {},
    publishConsent: Boolean(row.publish_consent),
    ftcDisclosed: Boolean(row.ftc_disclosed),
    rewardRail: row.reward_rail,
    rewardAmountCents: Number(row.reward_amount_cents),
    rewardLabel: row.reward_label,
    payoutIdempotencyKey: row.payout_idempotency_key || null,
    payoutStatus: row.payout_status,
    payoutReference: row.payout_reference || '',
    voucherCode: row.voucher_code || null,
    voucherRedeemedAt: row.voucher_redeemed_at ? new Date(row.voucher_redeemed_at).toISOString() : null,
    reviewerNote: row.reviewer_note || '',
    createdAt: new Date(row.created_at).toISOString(),
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : null
  };
}

function mapProofAsset(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    submissionId: row.submission_id,
    customerCompany: row.customer_company,
    authorName: row.author_name,
    authorTitle: row.author_title,
    assetType: row.asset_type,
    headline: row.headline,
    quote: row.quote,
    metricsHighlight: row.metrics_highlight || '',
    ftcDisclosed: Boolean(row.ftc_disclosed),
    published: Boolean(row.published),
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapReferenceCall(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    prospectCompany: row.prospect_company,
    influencedArrCents: Number(row.influenced_arr_cents),
    notes: row.notes || '',
    completedAt: new Date(row.completed_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapRoutingDelivery(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    submissionId: row.submission_id,
    channel: row.channel,
    targetLabel: row.target_label,
    status: row.status,
    payloadPreview: row.payload_preview || '',
    createdAt: new Date(row.created_at).toISOString()
  };
}

class MemoryStore {
  constructor() {
    this.mode = 'memory';
    this.workspaces = new Map();
    this.users = new Map();
    this.usersByEmail = new Map();
    this.revokedTokens = new Map();
    this.bounties = new Map();
    this.customers = new Map();
    this.customersByToken = new Map();
    this.submissions = new Map();
    this.proofAssets = new Map();
    this.referenceCalls = new Map();
    this.routingDeliveries = new Map();
    this.stripeEvents = new Map();
  }

  async init() {
    return { mode: 'memory' };
  }

  async healthCheck() {
    return { ok: true, mode: 'memory' };
  }

  async close() {}

  async createWorkspaceWithOwner({ workspaceName, businessType = 'brick_and_mortar', name, email, roleTitle, passwordHash }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      const err = new Error('An account with this email already exists.');
      err.code = 'EMAIL_EXISTS';
      throw err;
    }

    const validType = ['brick_and_mortar', 'smb_services', 'saas'].includes(businessType) ? businessType : 'brick_and_mortar';
    const ts = nowIso();
    const workspace = {
      id: createId('ws'),
      name: workspaceName,
      slug: createSlug(workspaceName),
      businessType: validType,
      brandColor: '#0F9D68',
      plan: 'free',
      billingCycle: 'monthly',
      subscriptionStatus: 'active',
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      defaultAnnualCapPct: 15,
      slackSalesWebhook: '',
      slackProductWebhook: '',
      usageCreditWebhook: '',
      usageWebhookSecret: `vd_whsec_${crypto.randomBytes(16).toString('hex')}`,
      createdAt: ts,
      updatedAt: ts
    };

    const user = {
      id: createId('usr'),
      workspaceId: workspace.id,
      email: normalizedEmail,
      name,
      roleTitle: roleTitle || 'Owner',
      workspaceRole: 'owner',
      passwordHash,
      tokenVersion: 1,
      createdAt: ts,
      updatedAt: ts
    };

    this.workspaces.set(workspace.id, workspace);
    this.users.set(user.id, user);
    this.usersByEmail.set(normalizedEmail, user.id);

    const preset = getSeedPreset(validType);
    for (const tpl of preset.bounties) {
      await this.createBounty({ workspaceId: workspace.id, ...tpl, active: true });
    }
    for (let i = 0; i < preset.customers.length; i += 1) {
      await this.createCustomer({
        workspaceId: workspace.id,
        ...preset.customers[i],
        renewalDate: futureDateStr(40 + i * 35)
      });
    }

    return { workspace: { ...workspace }, user: { ...user } };
  }

  async findUserByEmail(email) {
    const id = this.usersByEmail.get(email.trim().toLowerCase());
    if (!id) return null;
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async findUserById(id) {
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async incrementTokenVersion(userId) {
    const u = this.users.get(userId);
    if (!u) return null;
    u.tokenVersion += 1;
    u.updatedAt = nowIso();
    return u.tokenVersion;
  }

  async revokeToken(jti, userId, expiresAtIso) {
    this.revokedTokens.set(jti, { jti, userId, expiresAt: expiresAtIso });
  }

  async isTokenRevoked(jti) {
    const rec = this.revokedTokens.get(jti);
    if (!rec) return false;
    if (new Date(rec.expiresAt).getTime() <= Date.now()) {
      this.revokedTokens.delete(jti);
      return false;
    }
    return true;
  }

  async getWorkspace(workspaceId) {
    const ws = this.workspaces.get(workspaceId);
    return ws ? { ...ws } : null;
  }

  async findWorkspaceBySlug(slug) {
    const clean = String(slug || '').trim().toLowerCase();
    for (const ws of this.workspaces.values()) {
      if (ws.slug === clean) return { ...ws };
    }
    return null;
  }

  async findWorkspaceByStripeCustomerId(customerId) {
    for (const ws of this.workspaces.values()) {
      if (ws.stripeCustomerId === customerId) return { ...ws };
    }
    return null;
  }

  async updateWorkspace(workspaceId, patch) {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;
    Object.assign(ws, patch, { updatedAt: nowIso() });
    return { ...ws };
  }

  async listBounties(workspaceId, { activeOnly = false } = {}) {
    return Array.from(this.bounties.values())
      .filter((b) => b.workspaceId === workspaceId && (!activeOnly || b.active))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((b) => ({ ...b }));
  }

  async getBounty(workspaceId, bountyId) {
    const b = this.bounties.get(bountyId);
    if (!b || b.workspaceId !== workspaceId) return null;
    return { ...b };
  }

  async createBounty(data) {
    const ts = nowIso();
    const bounty = {
      id: createId('bnt'),
      workspaceId: data.workspaceId,
      bountyType: data.bountyType,
      title: data.title,
      description: data.description,
      instructions: data.instructions || '',
      rewardRail: data.rewardRail || 'store_voucher',
      rewardAmountCents: Number(data.rewardAmountCents || 0),
      rewardLabel: data.rewardLabel,
      routingTarget: data.routingTarget || 'none',
      cooldownDays: Number(data.cooldownDays ?? 60),
      ftcDisclosureRequired: Boolean(data.ftcDisclosureRequired),
      autoApprove: Boolean(data.autoApprove),
      active: data.active !== undefined ? Boolean(data.active) : true,
      createdAt: ts,
      updatedAt: ts
    };
    this.bounties.set(bounty.id, bounty);
    return { ...bounty };
  }

  async updateBounty(workspaceId, bountyId, patch) {
    const b = this.bounties.get(bountyId);
    if (!b || b.workspaceId !== workspaceId) return null;
    Object.assign(b, patch, { updatedAt: nowIso() });
    return { ...b };
  }

  async deleteBounty(workspaceId, bountyId) {
    const b = this.bounties.get(bountyId);
    if (!b || b.workspaceId !== workspaceId) return false;
    this.bounties.delete(bountyId);
    return true;
  }

  async listCustomers(workspaceId) {
    return Array.from(this.customers.values())
      .filter((c) => c.workspaceId === workspaceId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c }));
  }

  async getCustomer(workspaceId, customerId) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    return { ...c };
  }

  async findCustomerByMagicToken(token) {
    const id = this.customersByToken.get(String(token || '').trim());
    if (!id) return null;
    const c = this.customers.get(id);
    return c ? { ...c } : null;
  }

  async findCustomerByEmail(workspaceId, email) {
    const clean = String(email || '').trim().toLowerCase();
    for (const c of this.customers.values()) {
      if (c.workspaceId === workspaceId && c.contactEmail === clean) return { ...c };
    }
    return null;
  }

  async findWorkspaceOwner(workspaceId) {
    for (const u of this.users.values()) {
      if (u.workspaceId === workspaceId && u.workspaceRole === 'owner') return { ...u };
    }
    return null;
  }

  async createCustomer(data) {
    const ts = nowIso();
    const acvCents = Number(data.acvCents || 120000);
    const annualCapCents = Number(data.annualCapCents ?? Math.round(acvCents * 0.2));
    const customer = {
      id: createId('cust'),
      workspaceId: data.workspaceId,
      companyName: data.companyName,
      contactName: data.contactName,
      contactEmail: data.contactEmail.trim().toLowerCase(),
      stripeCustomerId: data.stripeCustomerId || '',
      acvCents,
      renewalDate: data.renewalDate || futureDateStr(60),
      renewalTargetCents: Number(data.renewalTargetCents ?? 10000),
      annualCapCents,
      creditsEarnedCents: 0,
      referenceEligible: data.referenceEligible !== undefined ? Boolean(data.referenceEligible) : true,
      referenceCooldownDays: Number(data.referenceCooldownDays ?? 90),
      lastReferenceAt: null,
      magicToken: createMagicToken(),
      createdAt: ts,
      updatedAt: ts
    };
    this.customers.set(customer.id, customer);
    this.customersByToken.set(customer.magicToken, customer.id);
    return { ...customer };
  }

  async updateCustomer(workspaceId, customerId, patch) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    if (patch.magicToken && patch.magicToken !== c.magicToken) {
      this.customersByToken.delete(c.magicToken);
      this.customersByToken.set(patch.magicToken, c.id);
    }
    Object.assign(c, patch, { updatedAt: nowIso() });
    return { ...c };
  }

  async createSubmission(data) {
    const ts = nowIso();
    const sub = {
      id: createId('sub'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      bountyId: data.bountyId,
      bountyType: data.bountyType,
      status: data.status || 'pending',
      payload: data.payload || {},
      distilledSummary: data.distilledSummary || {},
      publishConsent: Boolean(data.publishConsent),
      ftcDisclosed: Boolean(data.ftcDisclosed),
      rewardRail: data.rewardRail,
      rewardAmountCents: Number(data.rewardAmountCents || 0),
      rewardLabel: data.rewardLabel,
      payoutIdempotencyKey: null,
      payoutStatus: 'pending',
      payoutReference: '',
      voucherCode: null,
      voucherRedeemedAt: null,
      reviewerNote: '',
      createdAt: ts,
      reviewedAt: null
    };
    this.submissions.set(sub.id, sub);
    return { ...sub };
  }

  async getSubmission(workspaceId, submissionId) {
    const s = this.submissions.get(submissionId);
    if (!s || s.workspaceId !== workspaceId) return null;
    return { ...s };
  }

  async findSubmissionByVoucherCode(workspaceId, code) {
    const clean = String(code || '').trim().toUpperCase();
    for (const s of this.submissions.values()) {
      if (s.workspaceId === workspaceId && s.voucherCode && s.voucherCode.toUpperCase() === clean) {
        return { ...s };
      }
    }
    return null;
  }

  async listSubmissions(workspaceId, { customerId = null } = {}) {
    return Array.from(this.submissions.values())
      .filter((s) => s.workspaceId === workspaceId && (!customerId || s.customerId === customerId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => {
        const cust = this.customers.get(s.customerId);
        const bounty = this.bounties.get(s.bountyId);
        return {
          ...s,
          customerCompany: cust?.companyName || 'Customer',
          customerContact: cust?.contactName || 'Contact',
          bountyTitle: bounty?.title || s.bountyType
        };
      });
  }

  async updateSubmission(workspaceId, submissionId, patch) {
    const s = this.submissions.get(submissionId);
    if (!s || s.workspaceId !== workspaceId) return null;
    Object.assign(s, patch);
    return { ...s };
  }

  async createProofAsset(data) {
    for (const existing of this.proofAssets.values()) {
      if (data.submissionId && existing.submissionId === data.submissionId) return { ...existing };
    }
    const asset = {
      id: createId('prf'),
      workspaceId: data.workspaceId,
      submissionId: data.submissionId || null,
      customerCompany: data.customerCompany,
      authorName: data.authorName,
      authorTitle: data.authorTitle || 'Verified Customer',
      assetType: data.assetType || 'case_study',
      headline: data.headline,
      quote: data.quote,
      metricsHighlight: data.metricsHighlight || '',
      ftcDisclosed: Boolean(data.ftcDisclosed),
      published: data.published !== undefined ? Boolean(data.published) : true,
      createdAt: nowIso()
    };
    this.proofAssets.set(asset.id, asset);
    return { ...asset };
  }

  async listProofAssets(workspaceId, { publishedOnly = false } = {}) {
    return Array.from(this.proofAssets.values())
      .filter((p) => p.workspaceId === workspaceId && (!publishedOnly || p.published))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({ ...p }));
  }

  async createReferenceCall(data) {
    const ts = nowIso();
    const call = {
      id: createId('ref'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      prospectCompany: data.prospectCompany,
      influencedArrCents: Number(data.influencedArrCents || 0),
      notes: data.notes || '',
      completedAt: data.completedAt || ts,
      createdAt: ts
    };
    this.referenceCalls.set(call.id, call);
    const customer = this.customers.get(data.customerId);
    if (customer) {
      customer.lastReferenceAt = call.completedAt;
      customer.updatedAt = ts;
    }
    return { ...call };
  }

  async listReferenceCalls(workspaceId) {
    return Array.from(this.referenceCalls.values())
      .filter((r) => r.workspaceId === workspaceId)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .map((r) => {
        const cust = this.customers.get(r.customerId);
        return {
          ...r,
          customerCompany: cust?.companyName || 'Customer',
          contactName: cust?.contactName || 'Advocate'
        };
      });
  }

  async logRoutingDelivery(data) {
    const rec = {
      id: createId('dlv'),
      workspaceId: data.workspaceId,
      submissionId: data.submissionId || null,
      channel: data.channel,
      targetLabel: data.targetLabel,
      status: data.status || 'delivered',
      payloadPreview: String(data.payloadPreview || '').slice(0, 420),
      createdAt: nowIso()
    };
    this.routingDeliveries.set(rec.id, rec);
    return { ...rec };
  }

  async listRoutingDeliveries(workspaceId, limit = 40) {
    return Array.from(this.routingDeliveries.values())
      .filter((d) => d.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((d) => ({ ...d }));
  }

  async recordStripeEventIfNew(eventId, eventType) {
    if (this.stripeEvents.has(eventId)) return false;
    this.stripeEvents.set(eventId, { eventId, eventType, processedAt: nowIso() });
    return true;
  }
}

class PostgresStore {
  constructor(databaseUrl) {
    this.mode = 'postgres';
    this.pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: process.env.PGSSLMODE === 'disable' ? false : process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined
    });
  }

  async init() {
    await runMigrations(this.pool);
    return { mode: 'postgres' };
  }

  async healthCheck() {
    await this.pool.query('SELECT 1');
    return { ok: true, mode: 'postgres' };
  }

  async close() {
    await this.pool.end();
  }

  async createWorkspaceWithOwner({ workspaceName, businessType = 'brick_and_mortar', name, email, roleTitle, passwordHash }) {
    const normalizedEmail = email.trim().toLowerCase();
    const validType = ['brick_and_mortar', 'smb_services', 'saas'].includes(businessType) ? businessType : 'brick_and_mortar';
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const wsId = createId('ws');
      const userId = createId('usr');
      const slug = createSlug(workspaceName);
      const whSecret = `vd_whsec_${crypto.randomBytes(16).toString('hex')}`;

      const wsRes = await client.query(
        `INSERT INTO workspaces (id, name, slug, business_type, plan, billing_cycle, subscription_status, usage_webhook_secret)
         VALUES ($1, $2, $3, $4, 'free', 'monthly', 'active', $5)
         RETURNING *`,
        [wsId, workspaceName, slug, validType, whSecret]
      );

      const userRes = await client.query(
        `INSERT INTO users (id, workspace_id, email, name, role_title, workspace_role, password_hash, token_version)
         VALUES ($1, $2, $3, $4, $5, 'owner', $6, 1)
         RETURNING *`,
        [userId, wsId, normalizedEmail, name, roleTitle || 'Owner', passwordHash]
      );

      const preset = getSeedPreset(validType);
      for (const tpl of preset.bounties) {
        await client.query(
          `INSERT INTO bounties
           (id, workspace_id, bounty_type, title, description, instructions, reward_rail, reward_amount_cents,
            reward_label, routing_target, cooldown_days, ftc_disclosure_required, auto_approve, active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,TRUE)`,
          [
            createId('bnt'),
            wsId,
            tpl.bountyType,
            tpl.title,
            tpl.description,
            tpl.instructions,
            tpl.rewardRail,
            tpl.rewardAmountCents,
            tpl.rewardLabel,
            tpl.routingTarget,
            tpl.cooldownDays,
            tpl.ftcDisclosureRequired,
            tpl.autoApprove
          ]
        );
      }

      for (let i = 0; i < preset.customers.length; i += 1) {
        const c = preset.customers[i];
        await client.query(
          `INSERT INTO customer_accounts
           (id, workspace_id, company_name, contact_name, contact_email, stripe_customer_id, acv_cents,
            renewal_date, renewal_target_cents, annual_cap_cents, reference_eligible, reference_cooldown_days, magic_token)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            createId('cust'),
            wsId,
            c.companyName,
            c.contactName,
            c.contactEmail,
            c.stripeCustomerId,
            c.acvCents,
            futureDateStr(40 + i * 35),
            c.renewalTargetCents,
            c.annualCapCents,
            c.referenceEligible,
            c.referenceCooldownDays,
            createMagicToken()
          ]
        );
      }

      await client.query('COMMIT');
      return { workspace: mapWorkspace(wsRes.rows[0]), user: mapUser(userRes.rows[0]) };
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.code === '23505') {
        const dup = new Error('An account with this email already exists.');
        dup.code = 'EMAIL_EXISTS';
        throw dup;
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async findUserByEmail(email) {
    const res = await this.pool.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email.trim().toLowerCase()]);
    return mapUser(res.rows[0]);
  }

  async findUserById(userId) {
    const res = await this.pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    return mapUser(res.rows[0]);
  }

  async incrementTokenVersion(userId) {
    const res = await this.pool.query(
      'UPDATE users SET token_version = token_version + 1, updated_at = NOW() WHERE id = $1 RETURNING token_version',
      [userId]
    );
    return res.rows[0] ? Number(res.rows[0].token_version) : null;
  }

  async revokeToken(jti, userId, expiresAtIso) {
    await this.pool.query(
      'INSERT INTO revoked_tokens (jti, user_id, expires_at) VALUES ($1, $2, $3) ON CONFLICT (jti) DO NOTHING',
      [jti, userId, expiresAtIso]
    );
  }

  async isTokenRevoked(jti) {
    const res = await this.pool.query('SELECT 1 FROM revoked_tokens WHERE jti = $1 AND expires_at > NOW() LIMIT 1', [jti]);
    return res.rowCount > 0;
  }

  async getWorkspace(workspaceId) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE id = $1 LIMIT 1', [workspaceId]);
    return mapWorkspace(res.rows[0]);
  }

  async findWorkspaceBySlug(slug) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE slug = $1 LIMIT 1', [String(slug || '').trim().toLowerCase()]);
    return mapWorkspace(res.rows[0]);
  }

  async findWorkspaceByStripeCustomerId(customerId) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE stripe_customer_id = $1 LIMIT 1', [customerId]);
    return mapWorkspace(res.rows[0]);
  }

  async updateWorkspace(workspaceId, patch) {
    const mapping = {
      name: 'name',
      slug: 'slug',
      businessType: 'business_type',
      brandColor: 'brand_color',
      plan: 'plan',
      billingCycle: 'billing_cycle',
      subscriptionStatus: 'subscription_status',
      stripeCustomerId: 'stripe_customer_id',
      stripeSubscriptionId: 'stripe_subscription_id',
      defaultAnnualCapPct: 'default_annual_cap_pct',
      slackSalesWebhook: 'slack_sales_webhook',
      slackProductWebhook: 'slack_product_webhook',
      usageCreditWebhook: 'usage_credit_webhook',
      usageWebhookSecret: 'usage_webhook_secret'
    };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(patch[k]);
      }
    }
    if (!fields.length) return this.getWorkspace(workspaceId);
    values.push(workspaceId);
    const res = await this.pool.query(
      `UPDATE workspaces SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i} RETURNING *`,
      values
    );
    return mapWorkspace(res.rows[0]);
  }

  async listBounties(workspaceId, { activeOnly = false } = {}) {
    const res = await this.pool.query(
      `SELECT * FROM bounties WHERE workspace_id = $1 ${activeOnly ? 'AND active = TRUE' : ''} ORDER BY created_at ASC`,
      [workspaceId]
    );
    return res.rows.map(mapBounty);
  }

  async getBounty(workspaceId, bountyId) {
    const res = await this.pool.query('SELECT * FROM bounties WHERE id = $1 AND workspace_id = $2 LIMIT 1', [bountyId, workspaceId]);
    return mapBounty(res.rows[0]);
  }

  async createBounty(data) {
    const res = await this.pool.query(
      `INSERT INTO bounties
       (id, workspace_id, bounty_type, title, description, instructions, reward_rail, reward_amount_cents,
        reward_label, routing_target, cooldown_days, ftc_disclosure_required, auto_approve, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        createId('bnt'),
        data.workspaceId,
        data.bountyType,
        data.title,
        data.description,
        data.instructions || '',
        data.rewardRail || 'store_voucher',
        Number(data.rewardAmountCents || 0),
        data.rewardLabel,
        data.routingTarget || 'none',
        Number(data.cooldownDays ?? 60),
        Boolean(data.ftcDisclosureRequired),
        Boolean(data.autoApprove),
        data.active !== undefined ? Boolean(data.active) : true
      ]
    );
    return mapBounty(res.rows[0]);
  }

  async updateBounty(workspaceId, bountyId, patch) {
    const mapping = {
      title: 'title',
      description: 'description',
      instructions: 'instructions',
      rewardRail: 'reward_rail',
      rewardAmountCents: 'reward_amount_cents',
      rewardLabel: 'reward_label',
      routingTarget: 'routing_target',
      cooldownDays: 'cooldown_days',
      active: 'active',
      autoApprove: 'auto_approve'
    };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(patch[k]);
      }
    }
    if (!fields.length) return this.getBounty(workspaceId, bountyId);
    values.push(bountyId, workspaceId);
    const res = await this.pool.query(
      `UPDATE bounties SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapBounty(res.rows[0]);
  }

  async deleteBounty(workspaceId, bountyId) {
    const res = await this.pool.query('DELETE FROM bounties WHERE id = $1 AND workspace_id = $2', [bountyId, workspaceId]);
    return res.rowCount > 0;
  }

  async listCustomers(workspaceId) {
    const res = await this.pool.query('SELECT * FROM customer_accounts WHERE workspace_id = $1 ORDER BY created_at ASC', [workspaceId]);
    return res.rows.map(mapCustomer);
  }

  async getCustomer(workspaceId, customerId) {
    const res = await this.pool.query('SELECT * FROM customer_accounts WHERE id = $1 AND workspace_id = $2 LIMIT 1', [customerId, workspaceId]);
    return mapCustomer(res.rows[0]);
  }

  async findCustomerByMagicToken(token) {
    const res = await this.pool.query('SELECT * FROM customer_accounts WHERE magic_token = $1 LIMIT 1', [String(token || '').trim()]);
    return mapCustomer(res.rows[0]);
  }

  async findCustomerByEmail(workspaceId, email) {
    const res = await this.pool.query(
      'SELECT * FROM customer_accounts WHERE workspace_id = $1 AND LOWER(contact_email) = LOWER($2) LIMIT 1',
      [workspaceId, String(email || '').trim()]
    );
    return mapCustomer(res.rows[0]);
  }

  async findWorkspaceOwner(workspaceId) {
    const res = await this.pool.query(
      "SELECT * FROM users WHERE workspace_id = $1 AND workspace_role = 'owner' LIMIT 1",
      [workspaceId]
    );
    return mapUser(res.rows[0]);
  }

  async createCustomer(data) {
    const acvCents = Number(data.acvCents || 120000);
    const annualCapCents = Number(data.annualCapCents ?? Math.round(acvCents * 0.2));
    const res = await this.pool.query(
      `INSERT INTO customer_accounts
       (id, workspace_id, company_name, contact_name, contact_email, stripe_customer_id, acv_cents,
        renewal_date, renewal_target_cents, annual_cap_cents, reference_eligible, reference_cooldown_days, magic_token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING *`,
      [
        createId('cust'),
        data.workspaceId,
        data.companyName,
        data.contactName,
        data.contactEmail.trim().toLowerCase(),
        data.stripeCustomerId || '',
        acvCents,
        data.renewalDate || futureDateStr(60),
        Number(data.renewalTargetCents ?? 10000),
        annualCapCents,
        data.referenceEligible !== undefined ? Boolean(data.referenceEligible) : true,
        Number(data.referenceCooldownDays ?? 90),
        createMagicToken()
      ]
    );
    return mapCustomer(res.rows[0]);
  }

  async updateCustomer(workspaceId, customerId, patch) {
    const mapping = {
      companyName: 'company_name',
      contactName: 'contact_name',
      contactEmail: 'contact_email',
      stripeCustomerId: 'stripe_customer_id',
      acvCents: 'acv_cents',
      renewalDate: 'renewal_date',
      renewalTargetCents: 'renewal_target_cents',
      annualCapCents: 'annual_cap_cents',
      creditsEarnedCents: 'credits_earned_cents',
      referenceEligible: 'reference_eligible',
      referenceCooldownDays: 'reference_cooldown_days',
      lastReferenceAt: 'last_reference_at',
      magicToken: 'magic_token'
    };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(patch[k]);
      }
    }
    if (!fields.length) return this.getCustomer(workspaceId, customerId);
    values.push(customerId, workspaceId);
    const res = await this.pool.query(
      `UPDATE customer_accounts SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapCustomer(res.rows[0]);
  }

  async createSubmission(data) {
    const res = await this.pool.query(
      `INSERT INTO submissions
       (id, workspace_id, customer_id, bounty_id, bounty_type, status, payload, distilled_summary,
        publish_consent, ftc_disclosed, reward_rail, reward_amount_cents, reward_label)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13)
       RETURNING *`,
      [
        createId('sub'),
        data.workspaceId,
        data.customerId,
        data.bountyId,
        data.bountyType,
        data.status || 'pending',
        JSON.stringify(data.payload || {}),
        JSON.stringify(data.distilledSummary || {}),
        Boolean(data.publishConsent),
        Boolean(data.ftcDisclosed),
        data.rewardRail,
        Number(data.rewardAmountCents || 0),
        data.rewardLabel
      ]
    );
    return mapSubmission(res.rows[0]);
  }

  async getSubmission(workspaceId, submissionId) {
    const res = await this.pool.query('SELECT * FROM submissions WHERE id = $1 AND workspace_id = $2 LIMIT 1', [submissionId, workspaceId]);
    return mapSubmission(res.rows[0]);
  }

  async findSubmissionByVoucherCode(workspaceId, code) {
    const res = await this.pool.query(
      'SELECT * FROM submissions WHERE workspace_id = $1 AND UPPER(voucher_code) = UPPER($2) LIMIT 1',
      [workspaceId, String(code || '').trim()]
    );
    return mapSubmission(res.rows[0]);
  }

  async listSubmissions(workspaceId, { customerId = null } = {}) {
    const res = await this.pool.query(
      `SELECT s.*, c.company_name AS customer_company, c.contact_name AS customer_contact, b.title AS bounty_title
       FROM submissions s
       JOIN customer_accounts c ON c.id = s.customer_id
       JOIN bounties b ON b.id = s.bounty_id
       WHERE s.workspace_id = $1 AND ($2::text IS NULL OR s.customer_id = $2)
       ORDER BY s.created_at DESC`,
      [workspaceId, customerId]
    );
    return res.rows.map((r) => ({
      ...mapSubmission(r),
      customerCompany: r.customer_company,
      customerContact: r.customer_contact,
      bountyTitle: r.bounty_title
    }));
  }

  async updateSubmission(workspaceId, submissionId, patch) {
    const mapping = {
      status: 'status',
      payoutIdempotencyKey: 'payout_idempotency_key',
      payoutStatus: 'payout_status',
      payoutReference: 'payout_reference',
      voucherCode: 'voucher_code',
      voucherRedeemedAt: 'voucher_redeemed_at',
      reviewerNote: 'reviewer_note',
      reviewedAt: 'reviewed_at'
    };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(patch[k]);
      }
    }
    if (!fields.length) return this.getSubmission(workspaceId, submissionId);
    values.push(submissionId, workspaceId);
    const res = await this.pool.query(
      `UPDATE submissions SET ${fields.join(', ')} WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapSubmission(res.rows[0]);
  }

  async createProofAsset(data) {
    const res = await this.pool.query(
      `INSERT INTO proof_assets
       (id, workspace_id, submission_id, customer_company, author_name, author_title, asset_type,
        headline, quote, metrics_highlight, ftc_disclosed, published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (submission_id) DO UPDATE SET published = EXCLUDED.published
       RETURNING *`,
      [
        createId('prf'),
        data.workspaceId,
        data.submissionId || null,
        data.customerCompany,
        data.authorName,
        data.authorTitle || 'Verified Customer',
        data.assetType || 'case_study',
        data.headline,
        data.quote,
        data.metricsHighlight || '',
        Boolean(data.ftcDisclosed),
        data.published !== undefined ? Boolean(data.published) : true
      ]
    );
    return mapProofAsset(res.rows[0]);
  }

  async listProofAssets(workspaceId, { publishedOnly = false } = {}) {
    const res = await this.pool.query(
      `SELECT * FROM proof_assets WHERE workspace_id = $1 ${publishedOnly ? 'AND published = TRUE' : ''} ORDER BY created_at DESC`,
      [workspaceId]
    );
    return res.rows.map(mapProofAsset);
  }

  async createReferenceCall(data) {
    const completedAt = data.completedAt || nowIso();
    const res = await this.pool.query(
      `INSERT INTO reference_calls (id, workspace_id, customer_id, prospect_company, influenced_arr_cents, notes, completed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [createId('ref'), data.workspaceId, data.customerId, data.prospectCompany, Number(data.influencedArrCents || 0), data.notes || '', completedAt]
    );
    await this.pool.query('UPDATE customer_accounts SET last_reference_at = $1, updated_at = NOW() WHERE id = $2', [
      completedAt,
      data.customerId
    ]);
    return mapReferenceCall(res.rows[0]);
  }

  async listReferenceCalls(workspaceId) {
    const res = await this.pool.query(
      `SELECT r.*, c.company_name AS customer_company, c.contact_name
       FROM reference_calls r
       JOIN customer_accounts c ON c.id = r.customer_id
       WHERE r.workspace_id = $1
       ORDER BY r.completed_at DESC`,
      [workspaceId]
    );
    return res.rows.map((row) => ({
      ...mapReferenceCall(row),
      customerCompany: row.customer_company,
      contactName: row.contact_name
    }));
  }

  async logRoutingDelivery(data) {
    const res = await this.pool.query(
      `INSERT INTO routing_deliveries (id, workspace_id, submission_id, channel, target_label, status, payload_preview)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        createId('dlv'),
        data.workspaceId,
        data.submissionId || null,
        data.channel,
        data.targetLabel,
        data.status || 'delivered',
        String(data.payloadPreview || '').slice(0, 420)
      ]
    );
    return mapRoutingDelivery(res.rows[0]);
  }

  async listRoutingDeliveries(workspaceId, limit = 40) {
    const res = await this.pool.query(
      'SELECT * FROM routing_deliveries WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT $2',
      [workspaceId, limit]
    );
    return res.rows.map(mapRoutingDelivery);
  }

  async recordStripeEventIfNew(eventId, eventType) {
    const res = await this.pool.query(
      'INSERT INTO stripe_events (event_id, event_type) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING RETURNING event_id',
      [eventId, eventType]
    );
    return res.rowCount > 0;
  }
}

export function createStore(databaseUrl = process.env.DATABASE_URL) {
  if (databaseUrl && databaseUrl.trim()) {
    return new PostgresStore(databaseUrl.trim());
  }
  return new MemoryStore();
}
