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
      .slice(0, 24) || 'workspace';
  return `${base}-${crypto.randomBytes(4).toString('hex')}`;
}

function createMagicToken() {
  return `vd_ml_${crypto.randomBytes(18).toString('hex')}`;
}

function createMemberCode() {
  return `CLUB-${crypto.randomInt(100, 9999)}`;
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
    brandColor: row.brand_color || '#0D7A52',
    logoUrl: row.logo_url || '',
    whiteLabelEnabled: Boolean(row.white_label_enabled),
    customDomain: row.custom_domain || '',
    customDomainVerified: Boolean(row.custom_domain_verified),
    pointsLabel: row.points_label || 'Points',
    pointsPerDollar: Number(row.points_per_dollar ?? 10),
    defaultDiscountPct: Number(row.default_discount_pct ?? 15),
    plan: row.plan,
    billingCycle: row.billing_cycle,
    subscriptionStatus: row.subscription_status,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    defaultAnnualCapPct: Number(row.default_annual_cap_pct),
    shopifyStoreDomain: row.shopify_store_domain || '',
    shopifyAdminToken: row.shopify_admin_token || '',
    slackSalesWebhook: row.slack_sales_webhook || '',
    slackProductWebhook: row.slack_product_webhook || '',
    usageCreditWebhook: row.usage_credit_webhook || '',
    crmWebhookUrl: row.crm_webhook_url || '',
    aparWebhookUrl: row.apar_webhook_url || '',
    usageWebhookSecret: row.usage_webhook_secret || '',
    alertExposureThresholdCents: Number(row.alert_exposure_threshold_cents ?? 100000),
    alertEmail: row.alert_email || '',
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
    pointsValue: Number(row.points_value ?? Math.round(Number(row.reward_amount_cents || 0) / 10)),
    discountPct: Number(row.discount_pct ?? 0),
    rewardLabel: row.reward_label,
    routingTarget: row.routing_target,
    cooldownDays: Number(row.cooldown_days),
    maxCompletionsPerCustomer: Number(row.max_completions_per_customer ?? 0),
    allowFreeformUpload: row.allow_freeform_upload !== undefined ? Boolean(row.allow_freeform_upload) : true,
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
    memberCode: row.member_code || 'CLUB-001',
    companyName: row.company_name,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    phone: row.phone || '',
    tier: row.tier || 'Regular',
    tags: Array.isArray(row.tags) ? row.tags : [],
    crmExternalId: row.crm_external_id || '',
    stripeCustomerId: row.stripe_customer_id || '',
    acvCents: Number(row.acv_cents),
    renewalDate: row.renewal_date || '',
    renewalTargetCents: Number(row.renewal_target_cents),
    annualCapCents: Number(row.annual_cap_cents),
    creditsEarnedCents: Number(row.credits_earned_cents),
    pointsBalance: Number(row.points_balance ?? 0),
    lifetimePoints: Number(row.lifetime_points ?? 0),
    referenceEligible: Boolean(row.reference_eligible),
    referenceCooldownDays: Number(row.reference_cooldown_days),
    lastReferenceAt: row.last_reference_at ? new Date(row.last_reference_at).toISOString() : null,
    magicToken: row.magic_token,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapCustomerNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    category: row.category || 'crm',
    body: row.body,
    invoiceRef: row.invoice_ref || '',
    creditNoteCode: row.credit_note_code || '',
    routedTo: row.routed_to || '',
    routedStatus: row.routed_status || 'internal',
    createdBy: row.created_by || 'Owner',
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    bountyId: row.bounty_id || null,
    bountyType: row.bounty_type,
    status: row.status,
    payload: row.payload || {},
    distilledSummary: row.distilled_summary || {},
    publishConsent: Boolean(row.publish_consent),
    ftcDisclosed: Boolean(row.ftc_disclosed),
    rewardRail: row.reward_rail,
    rewardAmountCents: Number(row.reward_amount_cents),
    pointsAwarded: Number(row.points_awarded ?? 0),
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

function mapInstrument(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    submissionId: row.submission_id || null,
    instrumentType: row.instrument_type,
    code: row.code,
    currency: row.currency || 'USD',
    amountCents: Number(row.amount_cents || 0),
    remainingCents: Number(row.remaining_cents || 0),
    discountPct: Number(row.discount_pct || 0),
    status: row.status,
    externalProvider: row.external_provider || 'vouchdrop',
    externalProviderId: row.external_provider_id || '',
    invoiceRef: row.invoice_ref || '',
    orderRef: row.order_ref || '',
    memo: row.memo || '',
    redemptionHistory: Array.isArray(row.redemption_history) ? row.redemption_history : [],
    issuedAt: new Date(row.issued_at).toISOString(),
    redeemedAt: row.redeemed_at ? new Date(row.redeemed_at).toISOString() : null,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null
  };
}

function mapCustomerAsset(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    submissionId: row.submission_id || null,
    assetCategory: row.asset_category || 'freeform',
    title: row.title,
    caption: row.caption || '',
    fileName: row.file_name || '',
    mimeType: row.mime_type || '',
    dataUrl: row.data_url || '',
    externalUrl: row.external_url || '',
    usageRightsGranted: Boolean(row.usage_rights_granted),
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapAlert(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    alertType: row.alert_type,
    severity: row.severity || 'info',
    title: row.title,
    message: row.message,
    metadata: row.metadata || {},
    acknowledged: Boolean(row.acknowledged),
    createdAt: new Date(row.created_at).toISOString()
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
    this.customerNotes = new Map();
    this.submissions = new Map();
    this.instruments = new Map();
    this.customerAssets = new Map();
    this.alerts = new Map();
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
      brandColor: '#0D7A52',
      logoUrl: '',
      whiteLabelEnabled: false,
      customDomain: '',
      customDomainVerified: false,
      pointsLabel: 'Points',
      pointsPerDollar: 10,
      defaultDiscountPct: 15,
      plan: 'free',
      billingCycle: 'monthly',
      subscriptionStatus: 'active',
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      defaultAnnualCapPct: 15,
      shopifyStoreDomain: '',
      shopifyAdminToken: '',
      slackSalesWebhook: '',
      slackProductWebhook: '',
      usageCreditWebhook: '',
      crmWebhookUrl: '',
      aparWebhookUrl: '',
      usageWebhookSecret: `vd_whsec_${crypto.randomBytes(16).toString('hex')}`,
      alertExposureThresholdCents: 100000,
      alertEmail: normalizedEmail,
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

  async findWorkspaceByCustomDomain(domain) {
    const clean = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    for (const ws of this.workspaces.values()) {
      if (ws.customDomain && ws.customDomain.toLowerCase() === clean) return { ...ws };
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
    if (patch.slug && patch.slug !== ws.slug) {
      for (const other of this.workspaces.values()) {
        if (other.id !== workspaceId && other.slug === patch.slug) {
          const err = new Error('That branded club URL slug is already taken.');
          err.status = 409;
          err.code = 'SLUG_TAKEN';
          throw err;
        }
      }
    }
    if (patch.customDomain) {
      const cleanDomain = String(patch.customDomain).trim().toLowerCase();
      for (const other of this.workspaces.values()) {
        if (other.id !== workspaceId && other.customDomain && other.customDomain.toLowerCase() === cleanDomain) {
          const err = new Error('That custom brand domain is already linked to another club.');
          err.status = 409;
          err.code = 'CUSTOM_DOMAIN_TAKEN';
          throw err;
        }
      }
    }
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
    const rewardAmountCents = Number(data.rewardAmountCents || 0);
    const bounty = {
      id: createId('bnt'),
      workspaceId: data.workspaceId,
      bountyType: data.bountyType,
      title: data.title,
      description: data.description,
      instructions: data.instructions || '',
      rewardRail: data.rewardRail || 'store_voucher',
      rewardAmountCents,
      pointsValue: Number(data.pointsValue ?? Math.max(25, Math.round(rewardAmountCents / 10))),
      discountPct: Number(data.discountPct ?? 0),
      rewardLabel: data.rewardLabel,
      routingTarget: data.routingTarget || 'none',
      cooldownDays: Number(data.cooldownDays ?? 60),
      maxCompletionsPerCustomer: Number(data.maxCompletionsPerCustomer ?? 0),
      allowFreeformUpload: data.allowFreeformUpload !== undefined ? Boolean(data.allowFreeformUpload) : true,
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
    for (const s of this.submissions.values()) {
      if (s.workspaceId === workspaceId && s.bountyId === bountyId) {
        s.bountyId = null;
      }
    }
    return true;
  }

  async listCustomers(workspaceId) {
    return Array.from(this.customers.values())
      .filter((c) => c.workspaceId === workspaceId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c, tags: [...(c.tags || [])] }));
  }

  async getCustomer(workspaceId, customerId) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    return { ...c, tags: [...(c.tags || [])] };
  }

  async findCustomerByMagicToken(token) {
    const id = this.customersByToken.get(String(token || '').trim());
    if (!id) return null;
    const c = this.customers.get(id);
    return c ? { ...c, tags: [...(c.tags || [])] } : null;
  }

  async findCustomerByEmail(workspaceId, email) {
    const clean = String(email || '').trim().toLowerCase();
    for (const c of this.customers.values()) {
      if (c.workspaceId === workspaceId && c.contactEmail === clean) return { ...c, tags: [...(c.tags || [])] };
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
      memberCode: data.memberCode || createMemberCode(),
      companyName: data.companyName,
      contactName: data.contactName,
      contactEmail: data.contactEmail.trim().toLowerCase(),
      phone: data.phone || '',
      tier: data.tier || 'Regular',
      tags: Array.isArray(data.tags) ? data.tags : [],
      crmExternalId: data.crmExternalId || '',
      stripeCustomerId: data.stripeCustomerId || '',
      acvCents,
      renewalDate: data.renewalDate || futureDateStr(60),
      renewalTargetCents: Number(data.renewalTargetCents ?? 10000),
      annualCapCents,
      creditsEarnedCents: Number(data.creditsEarnedCents || 0),
      pointsBalance: Number(data.pointsBalance || 0),
      lifetimePoints: Number(data.lifetimePoints || data.pointsBalance || 0),
      referenceEligible: data.referenceEligible !== undefined ? Boolean(data.referenceEligible) : true,
      referenceCooldownDays: Number(data.referenceCooldownDays ?? 90),
      lastReferenceAt: null,
      magicToken: createMagicToken(),
      createdAt: ts,
      updatedAt: ts
    };
    this.customers.set(customer.id, customer);
    this.customersByToken.set(customer.magicToken, customer.id);
    return { ...customer, tags: [...customer.tags] };
  }

  async updateCustomer(workspaceId, customerId, patch) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    if (patch.magicToken && patch.magicToken !== c.magicToken) {
      this.customersByToken.delete(c.magicToken);
      this.customersByToken.set(patch.magicToken, c.id);
    }
    Object.assign(c, patch, { updatedAt: nowIso() });
    return { ...c, tags: [...(c.tags || [])] };
  }

  async createCustomerNote(data) {
    const note = {
      id: createId('nte'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      category: data.category || 'crm',
      body: data.body,
      invoiceRef: data.invoiceRef || '',
      creditNoteCode: data.creditNoteCode || '',
      routedTo: data.routedTo || '',
      routedStatus: data.routedStatus || 'internal',
      createdBy: data.createdBy || 'Owner',
      createdAt: nowIso()
    };
    this.customerNotes.set(note.id, note);
    return { ...note };
  }

  async listCustomerNotes(workspaceId, { customerId = null } = {}) {
    return Array.from(this.customerNotes.values())
      .filter((n) => n.workspaceId === workspaceId && (!customerId || n.customerId === customerId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => ({ ...n }));
  }

  async createSubmission(data) {
    const ts = nowIso();
    const sub = {
      id: createId('sub'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      bountyId: data.bountyId || null,
      bountyType: data.bountyType,
      status: data.status || 'pending',
      payload: data.payload || {},
      distilledSummary: data.distilledSummary || {},
      publishConsent: Boolean(data.publishConsent),
      ftcDisclosed: Boolean(data.ftcDisclosed),
      rewardRail: data.rewardRail,
      rewardAmountCents: Number(data.rewardAmountCents || 0),
      pointsAwarded: Number(data.pointsAwarded || 0),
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
        const bounty = s.bountyId ? this.bounties.get(s.bountyId) : null;
        return {
          ...s,
          customerCompany: cust?.companyName || 'Customer',
          customerContact: cust?.contactName || 'Contact',
          bountyTitle: bounty?.title || (s.bountyType === 'freeform' ? 'Free-Form Brand Assist' : s.bountyType)
        };
      });
  }

  async updateSubmission(workspaceId, submissionId, patch) {
    const s = this.submissions.get(submissionId);
    if (!s || s.workspaceId !== workspaceId) return null;
    Object.assign(s, patch);
    return { ...s };
  }

  async claimSubmissionForFulfillment(workspaceId, submissionId) {
    const s = this.submissions.get(submissionId);
    if (!s || s.workspaceId !== workspaceId) return null;
    if (s.status !== 'pending' || s.payoutStatus !== 'pending') return null;
    s.payoutStatus = 'processing';
    return { ...s };
  }

  async createInstrument(data) {
    const ts = nowIso();
    const amountCents = Number(data.amountCents || 0);
    const code = String(data.code || '').trim().toUpperCase();
    for (const existing of this.instruments.values()) {
      if (existing.code.toUpperCase() === code) {
        const err = new Error(`Tracking code ${code} already exists.`);
        err.status = 409;
        err.code = 'DUPLICATE_CODE';
        throw err;
      }
    }
    const inst = {
      id: createId('ins'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      submissionId: data.submissionId || null,
      instrumentType: data.instrumentType || 'store_voucher',
      code,
      currency: data.currency || 'USD',
      amountCents,
      remainingCents: data.remainingCents !== undefined ? Number(data.remainingCents) : amountCents,
      discountPct: Number(data.discountPct || 0),
      status: data.status || 'issued',
      externalProvider: data.externalProvider || 'vouchdrop',
      externalProviderId: data.externalProviderId || '',
      invoiceRef: data.invoiceRef || '',
      orderRef: data.orderRef || '',
      memo: data.memo || '',
      redemptionHistory: Array.isArray(data.redemptionHistory) ? data.redemptionHistory : [],
      issuedAt: ts,
      redeemedAt: null,
      expiresAt: data.expiresAt || null
    };
    this.instruments.set(inst.id, inst);
    return { ...inst, redemptionHistory: [...inst.redemptionHistory] };
  }

  async listInstruments(workspaceId, { customerId = null, type = null } = {}) {
    return Array.from(this.instruments.values())
      .filter(
        (i) =>
          i.workspaceId === workspaceId &&
          (!customerId || i.customerId === customerId) &&
          (!type || i.instrumentType === type)
      )
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
      .map((i) => {
        const cust = this.customers.get(i.customerId);
        return {
          ...i,
          redemptionHistory: [...(i.redemptionHistory || [])],
          customerName: cust?.contactName || 'Customer',
          customerCompany: cust?.companyName || ''
        };
      });
  }

  async findInstrumentByCode(workspaceId, code) {
    const clean = String(code || '').trim().toUpperCase();
    for (const i of this.instruments.values()) {
      if (i.workspaceId === workspaceId && i.code.toUpperCase() === clean) {
        return { ...i, redemptionHistory: [...(i.redemptionHistory || [])] };
      }
    }
    return null;
  }

  async updateInstrument(workspaceId, instrumentId, patch) {
    const inst = this.instruments.get(instrumentId);
    if (!inst || inst.workspaceId !== workspaceId) return null;
    Object.assign(inst, patch);
    return { ...inst, redemptionHistory: [...(inst.redemptionHistory || [])] };
  }

  async redeemInstrumentAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const inst = this.instruments.get(instrumentId);
    if (!inst || inst.workspaceId !== workspaceId) return null;
    if (inst.remainingCents !== expectedRemainingCents) return null;
    if (inst.status !== 'issued' && inst.status !== 'partially_redeemed') return null;
    Object.assign(inst, patch);
    return { ...inst, redemptionHistory: [...(inst.redemptionHistory || [])] };
  }

  async createCustomerAsset(data) {
    const asset = {
      id: createId('ast'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      submissionId: data.submissionId || null,
      assetCategory: data.assetCategory || 'freeform',
      title: data.title,
      caption: data.caption || '',
      fileName: data.fileName || '',
      mimeType: data.mimeType || '',
      dataUrl: data.dataUrl || '',
      externalUrl: data.externalUrl || '',
      usageRightsGranted: Boolean(data.usageRightsGranted),
      tags: Array.isArray(data.tags) ? data.tags : [],
      createdAt: nowIso()
    };
    this.customerAssets.set(asset.id, asset);
    return { ...asset, tags: [...asset.tags] };
  }

  async listCustomerAssets(workspaceId, { customerId = null, category = null } = {}) {
    return Array.from(this.customerAssets.values())
      .filter(
        (a) =>
          a.workspaceId === workspaceId &&
          (!customerId || a.customerId === customerId) &&
          (!category || a.assetCategory === category)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => {
        const cust = this.customers.get(a.customerId);
        return {
          ...a,
          tags: [...(a.tags || [])],
          customerName: cust?.contactName || 'Member',
          customerCompany: cust?.companyName || ''
        };
      });
  }

  async createAlert(data) {
    const alert = {
      id: createId('alt'),
      workspaceId: data.workspaceId,
      alertType: data.alertType || 'activity',
      severity: data.severity || 'info',
      title: data.title,
      message: data.message,
      metadata: data.metadata || {},
      acknowledged: false,
      createdAt: nowIso()
    };
    this.alerts.set(alert.id, alert);
    return { ...alert };
  }

  async listAlerts(workspaceId, { unreadOnly = false } = {}) {
    return Array.from(this.alerts.values())
      .filter((a) => a.workspaceId === workspaceId && (!unreadOnly || !a.acknowledged))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      .map((a) => ({ ...a }));
  }

  async acknowledgeAlert(workspaceId, alertId) {
    const a = this.alerts.get(alertId);
    if (!a || a.workspaceId !== workspaceId) return null;
    a.acknowledged = true;
    return { ...a };
  }

  async acknowledgeAllAlerts(workspaceId) {
    let count = 0;
    for (const a of this.alerts.values()) {
      if (a.workspaceId === workspaceId && !a.acknowledged) {
        a.acknowledged = true;
        count += 1;
      }
    }
    return count;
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
        `INSERT INTO workspaces (id, name, slug, business_type, plan, billing_cycle, subscription_status, usage_webhook_secret, alert_email)
         VALUES ($1, $2, $3, $4, 'free', 'monthly', 'active', $5, $6)
         RETURNING *`,
        [wsId, workspaceName, slug, validType, whSecret, normalizedEmail]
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
            points_value, discount_pct, reward_label, routing_target, cooldown_days, ftc_disclosure_required, auto_approve, active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,TRUE)`,
          [
            createId('bnt'),
            wsId,
            tpl.bountyType,
            tpl.title,
            tpl.description,
            tpl.instructions,
            tpl.rewardRail,
            tpl.rewardAmountCents,
            tpl.pointsValue || 100,
            tpl.discountPct || 0,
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
           (id, workspace_id, member_code, company_name, contact_name, contact_email, tier, tags, stripe_customer_id, acv_cents,
            renewal_date, renewal_target_cents, annual_cap_cents, points_balance, lifetime_points, reference_eligible, reference_cooldown_days, magic_token)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
          [
            createId('cust'),
            wsId,
            createMemberCode(),
            c.companyName,
            c.contactName,
            c.contactEmail,
            c.tier || 'Regular',
            JSON.stringify(c.tags || []),
            c.stripeCustomerId,
            c.acvCents,
            futureDateStr(40 + i * 35),
            c.renewalTargetCents,
            c.annualCapCents,
            c.pointsBalance || 0,
            c.lifetimePoints || c.pointsBalance || 0,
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
      if (err.code === '23505' && err.constraint === 'users_email_key') {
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

  async findWorkspaceByCustomDomain(domain) {
    const clean = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    const res = await this.pool.query('SELECT * FROM workspaces WHERE LOWER(custom_domain) = $1 LIMIT 1', [clean]);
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
      logoUrl: 'logo_url',
      whiteLabelEnabled: 'white_label_enabled',
      customDomain: 'custom_domain',
      customDomainVerified: 'custom_domain_verified',
      pointsLabel: 'points_label',
      pointsPerDollar: 'points_per_dollar',
      defaultDiscountPct: 'default_discount_pct',
      plan: 'plan',
      billingCycle: 'billing_cycle',
      subscriptionStatus: 'subscription_status',
      stripeCustomerId: 'stripe_customer_id',
      stripeSubscriptionId: 'stripe_subscription_id',
      defaultAnnualCapPct: 'default_annual_cap_pct',
      shopifyStoreDomain: 'shopify_store_domain',
      shopifyAdminToken: 'shopify_admin_token',
      slackSalesWebhook: 'slack_sales_webhook',
      slackProductWebhook: 'slack_product_webhook',
      usageCreditWebhook: 'usage_credit_webhook',
      crmWebhookUrl: 'crm_webhook_url',
      aparWebhookUrl: 'apar_webhook_url',
      usageWebhookSecret: 'usage_webhook_secret',
      alertExposureThresholdCents: 'alert_exposure_threshold_cents',
      alertEmail: 'alert_email'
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
    try {
      const res = await this.pool.query(
        `UPDATE workspaces SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i} RETURNING *`,
        values
      );
      return mapWorkspace(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const isDomain =
          String(err.constraint || '').includes('custom_domain') ||
          String(err.detail || '').includes('custom_domain');
        const dup = new Error(
          isDomain
            ? 'That custom brand domain is already linked to another club.'
            : 'That branded club URL slug is already taken.'
        );
        dup.status = 409;
        dup.code = isDomain ? 'CUSTOM_DOMAIN_TAKEN' : 'SLUG_TAKEN';
        throw dup;
      }
      throw err;
    }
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
    const rewardAmountCents = Number(data.rewardAmountCents || 0);
    const res = await this.pool.query(
      `INSERT INTO bounties
       (id, workspace_id, bounty_type, title, description, instructions, reward_rail, reward_amount_cents,
        points_value, discount_pct, reward_label, routing_target, cooldown_days, max_completions_per_customer,
        allow_freeform_upload, ftc_disclosure_required, auto_approve, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING *`,
      [
        createId('bnt'),
        data.workspaceId,
        data.bountyType,
        data.title,
        data.description,
        data.instructions || '',
        data.rewardRail || 'store_voucher',
        rewardAmountCents,
        Number(data.pointsValue ?? Math.max(25, Math.round(rewardAmountCents / 10))),
        Number(data.discountPct ?? 0),
        data.rewardLabel,
        data.routingTarget || 'none',
        Number(data.cooldownDays ?? 60),
        Number(data.maxCompletionsPerCustomer ?? 0),
        data.allowFreeformUpload !== undefined ? Boolean(data.allowFreeformUpload) : true,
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
      pointsValue: 'points_value',
      discountPct: 'discount_pct',
      rewardLabel: 'reward_label',
      routingTarget: 'routing_target',
      cooldownDays: 'cooldown_days',
      maxCompletionsPerCustomer: 'max_completions_per_customer',
      allowFreeformUpload: 'allow_freeform_upload',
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
       (id, workspace_id, member_code, company_name, contact_name, contact_email, phone, tier, tags, crm_external_id,
        stripe_customer_id, acv_cents, renewal_date, renewal_target_cents, annual_cap_cents, credits_earned_cents,
        points_balance, lifetime_points, reference_eligible, reference_cooldown_days, magic_token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       RETURNING *`,
      [
        createId('cust'),
        data.workspaceId,
        data.memberCode || createMemberCode(),
        data.companyName,
        data.contactName,
        data.contactEmail.trim().toLowerCase(),
        data.phone || '',
        data.tier || 'Regular',
        JSON.stringify(Array.isArray(data.tags) ? data.tags : []),
        data.crmExternalId || '',
        data.stripeCustomerId || '',
        acvCents,
        data.renewalDate || futureDateStr(60),
        Number(data.renewalTargetCents ?? 10000),
        annualCapCents,
        Number(data.creditsEarnedCents || 0),
        Number(data.pointsBalance || 0),
        Number(data.lifetimePoints || data.pointsBalance || 0),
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
      phone: 'phone',
      tier: 'tier',
      crmExternalId: 'crm_external_id',
      stripeCustomerId: 'stripe_customer_id',
      acvCents: 'acv_cents',
      renewalDate: 'renewal_date',
      renewalTargetCents: 'renewal_target_cents',
      annualCapCents: 'annual_cap_cents',
      creditsEarnedCents: 'credits_earned_cents',
      pointsBalance: 'points_balance',
      lifetimePoints: 'lifetime_points',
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
    if (patch.tags !== undefined) {
      fields.push(`tags = $${i++}::jsonb`);
      values.push(JSON.stringify(Array.isArray(patch.tags) ? patch.tags : []));
    }
    if (!fields.length) return this.getCustomer(workspaceId, customerId);
    values.push(customerId, workspaceId);
    const res = await this.pool.query(
      `UPDATE customer_accounts SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapCustomer(res.rows[0]);
  }

  async createCustomerNote(data) {
    const res = await this.pool.query(
      `INSERT INTO customer_notes (id, workspace_id, customer_id, category, body, invoice_ref, credit_note_code, routed_to, routed_status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        createId('nte'),
        data.workspaceId,
        data.customerId,
        data.category || 'crm',
        data.body,
        data.invoiceRef || '',
        data.creditNoteCode || '',
        data.routedTo || '',
        data.routedStatus || 'internal',
        data.createdBy || 'Owner'
      ]
    );
    return mapCustomerNote(res.rows[0]);
  }

  async listCustomerNotes(workspaceId, { customerId = null } = {}) {
    const res = await this.pool.query(
      `SELECT * FROM customer_notes WHERE workspace_id = $1 AND ($2::text IS NULL OR customer_id = $2) ORDER BY created_at DESC`,
      [workspaceId, customerId]
    );
    return res.rows.map(mapCustomerNote);
  }

  async createSubmission(data) {
    const res = await this.pool.query(
      `INSERT INTO submissions
       (id, workspace_id, customer_id, bounty_id, bounty_type, status, payload, distilled_summary,
        publish_consent, ftc_disclosed, reward_rail, reward_amount_cents, points_awarded, reward_label)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        createId('sub'),
        data.workspaceId,
        data.customerId,
        data.bountyId || null,
        data.bountyType,
        data.status || 'pending',
        JSON.stringify(data.payload || {}),
        JSON.stringify(data.distilledSummary || {}),
        Boolean(data.publishConsent),
        Boolean(data.ftcDisclosed),
        data.rewardRail,
        Number(data.rewardAmountCents || 0),
        Number(data.pointsAwarded || 0),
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
       LEFT JOIN bounties b ON b.id = s.bounty_id
       WHERE s.workspace_id = $1 AND ($2::text IS NULL OR s.customer_id = $2)
       ORDER BY s.created_at DESC`,
      [workspaceId, customerId]
    );
    return res.rows.map((r) => ({
      ...mapSubmission(r),
      customerCompany: r.customer_company,
      customerContact: r.customer_contact,
      bountyTitle: r.bounty_title || (r.bounty_type === 'freeform' ? 'Free-Form Brand Assist' : r.bounty_type)
    }));
  }

  async updateSubmission(workspaceId, submissionId, patch) {
    const mapping = {
      status: 'status',
      pointsAwarded: 'points_awarded',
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

  async claimSubmissionForFulfillment(workspaceId, submissionId) {
    const res = await this.pool.query(
      `UPDATE submissions
       SET payout_status = 'processing'
       WHERE id = $1 AND workspace_id = $2 AND status = 'pending' AND payout_status = 'pending'
       RETURNING *`,
      [submissionId, workspaceId]
    );
    return mapSubmission(res.rows[0]);
  }

  async createInstrument(data) {
    const amountCents = Number(data.amountCents || 0);
    const code = String(data.code || '').trim().toUpperCase();
    try {
      const res = await this.pool.query(
        `INSERT INTO reward_instruments
         (id, workspace_id, customer_id, submission_id, instrument_type, code, currency, amount_cents, remaining_cents,
          discount_pct, status, external_provider, external_provider_id, invoice_ref, order_ref, memo, redemption_history, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18)
         RETURNING *`,
        [
          createId('ins'),
          data.workspaceId,
          data.customerId,
          data.submissionId || null,
          data.instrumentType || 'store_voucher',
          code,
          data.currency || 'USD',
          amountCents,
          data.remainingCents !== undefined ? Number(data.remainingCents) : amountCents,
          Number(data.discountPct || 0),
          data.status || 'issued',
          data.externalProvider || 'vouchdrop',
          data.externalProviderId || '',
          data.invoiceRef || '',
          data.orderRef || '',
          data.memo || '',
          JSON.stringify(Array.isArray(data.redemptionHistory) ? data.redemptionHistory : []),
          data.expiresAt || null
        ]
      );
      return mapInstrument(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const dup = new Error(`Tracking code ${code} already exists.`);
        dup.status = 409;
        dup.code = 'DUPLICATE_CODE';
        throw dup;
      }
      throw err;
    }
  }

  async listInstruments(workspaceId, { customerId = null, type = null } = {}) {
    const res = await this.pool.query(
      `SELECT i.*, c.contact_name AS customer_name, c.company_name AS customer_company
       FROM reward_instruments i
       JOIN customer_accounts c ON c.id = i.customer_id
       WHERE i.workspace_id = $1
         AND ($2::text IS NULL OR i.customer_id = $2)
         AND ($3::text IS NULL OR i.instrument_type = $3)
       ORDER BY i.issued_at DESC`,
      [workspaceId, customerId, type]
    );
    return res.rows.map((r) => ({
      ...mapInstrument(r),
      customerName: r.customer_name,
      customerCompany: r.customer_company
    }));
  }

  async findInstrumentByCode(workspaceId, code) {
    const res = await this.pool.query(
      'SELECT * FROM reward_instruments WHERE workspace_id = $1 AND UPPER(code) = UPPER($2) LIMIT 1',
      [workspaceId, String(code || '').trim()]
    );
    return mapInstrument(res.rows[0]);
  }

  async updateInstrument(workspaceId, instrumentId, patch) {
    const mapping = {
      remainingCents: 'remaining_cents',
      status: 'status',
      externalProvider: 'external_provider',
      externalProviderId: 'external_provider_id',
      invoiceRef: 'invoice_ref',
      orderRef: 'order_ref',
      memo: 'memo',
      redeemedAt: 'redeemed_at'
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
    if (patch.redemptionHistory !== undefined) {
      fields.push(`redemption_history = $${i++}::jsonb`);
      values.push(JSON.stringify(patch.redemptionHistory));
    }
    if (!fields.length) {
      const existing = await this.pool.query('SELECT * FROM reward_instruments WHERE id = $1 AND workspace_id = $2 LIMIT 1', [
        instrumentId,
        workspaceId
      ]);
      return mapInstrument(existing.rows[0]);
    }
    values.push(instrumentId, workspaceId);
    const res = await this.pool.query(
      `UPDATE reward_instruments SET ${fields.join(', ')} WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapInstrument(res.rows[0]);
  }

  async redeemInstrumentAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const res = await this.pool.query(
      `UPDATE reward_instruments
       SET remaining_cents = $1, status = $2, order_ref = $3, invoice_ref = $4, redeemed_at = $5, redemption_history = $6::jsonb
       WHERE id = $7 AND workspace_id = $8 AND remaining_cents = $9 AND status IN ('issued', 'partially_redeemed')
       RETURNING *`,
      [
        patch.remainingCents,
        patch.status,
        patch.orderRef || '',
        patch.invoiceRef || '',
        patch.redeemedAt || null,
        JSON.stringify(patch.redemptionHistory || []),
        instrumentId,
        workspaceId,
        expectedRemainingCents
      ]
    );
    return mapInstrument(res.rows[0]);
  }

  async createCustomerAsset(data) {
    const res = await this.pool.query(
      `INSERT INTO customer_assets
       (id, workspace_id, customer_id, submission_id, asset_category, title, caption, file_name, mime_type, data_url, external_url, usage_rights_granted, tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
       RETURNING *`,
      [
        createId('ast'),
        data.workspaceId,
        data.customerId,
        data.submissionId || null,
        data.assetCategory || 'freeform',
        data.title,
        data.caption || '',
        data.fileName || '',
        data.mimeType || '',
        data.dataUrl || '',
        data.externalUrl || '',
        Boolean(data.usageRightsGranted),
        JSON.stringify(Array.isArray(data.tags) ? data.tags : [])
      ]
    );
    return mapCustomerAsset(res.rows[0]);
  }

  async listCustomerAssets(workspaceId, { customerId = null, category = null } = {}) {
    const res = await this.pool.query(
      `SELECT a.*, c.contact_name AS customer_name, c.company_name AS customer_company
       FROM customer_assets a
       JOIN customer_accounts c ON c.id = a.customer_id
       WHERE a.workspace_id = $1
         AND ($2::text IS NULL OR a.customer_id = $2)
         AND ($3::text IS NULL OR a.asset_category = $3)
       ORDER BY a.created_at DESC`,
      [workspaceId, customerId, category]
    );
    return res.rows.map((r) => ({
      ...mapCustomerAsset(r),
      customerName: r.customer_name,
      customerCompany: r.customer_company
    }));
  }

  async createAlert(data) {
    const res = await this.pool.query(
      `INSERT INTO merchant_alerts (id, workspace_id, alert_type, severity, title, message, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)
       RETURNING *`,
      [
        createId('alt'),
        data.workspaceId,
        data.alertType || 'activity',
        data.severity || 'info',
        data.title,
        data.message,
        JSON.stringify(data.metadata || {})
      ]
    );
    return mapAlert(res.rows[0]);
  }

  async listAlerts(workspaceId, { unreadOnly = false } = {}) {
    const res = await this.pool.query(
      `SELECT * FROM merchant_alerts WHERE workspace_id = $1 ${unreadOnly ? 'AND acknowledged = FALSE' : ''} ORDER BY created_at DESC LIMIT 100`,
      [workspaceId]
    );
    return res.rows.map(mapAlert);
  }

  async acknowledgeAlert(workspaceId, alertId) {
    const res = await this.pool.query(
      'UPDATE merchant_alerts SET acknowledged = TRUE WHERE id = $1 AND workspace_id = $2 RETURNING *',
      [alertId, workspaceId]
    );
    return mapAlert(res.rows[0]);
  }

  async acknowledgeAllAlerts(workspaceId) {
    const res = await this.pool.query(
      'UPDATE merchant_alerts SET acknowledged = TRUE WHERE workspace_id = $1 AND acknowledged = FALSE',
      [workspaceId]
    );
    return res.rowCount || 0;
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
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query(
        `INSERT INTO reference_calls (id, workspace_id, customer_id, prospect_company, influenced_arr_cents, notes, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [createId('ref'), data.workspaceId, data.customerId, data.prospectCompany, Number(data.influencedArrCents || 0), data.notes || '', completedAt]
      );
      await client.query(
        'UPDATE customer_accounts SET last_reference_at = $1, updated_at = NOW() WHERE id = $2 AND workspace_id = $3',
        [completedAt, data.customerId, data.workspaceId]
      );
      await client.query('COMMIT');
      return mapReferenceCall(res.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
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
