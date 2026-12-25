import crypto from 'node:crypto';
import pg from 'pg';
import {
  getSeedPreset,
  getDefaultExpiryDays,
  getVerticalVoice,
  normalizeBusinessType,
  getDefaultUpgradeCatalog,
  getDefaultMultiYearTerms
} from '../src/data/templates.js';
import { createSecretBox } from '../src/services/secretsCrypto.js';
import { runMigrations } from './migrate.js';
import { resolvePgSslConfig } from './pgConfig.js';

const DEFAULT_TIER_THRESHOLDS = { Regular: 0, Insider: 500, VIP: 1500, Ambassador: 5000 };
const WORKSPACE_SECRET_FIELDS = ['shopifyAdminToken', 'shopifyWebhookSecret', 'usageWebhookSecret'];

function normalizeUpgradeCatalog(raw, businessType = 'saas') {
  if (Array.isArray(raw) && raw.length > 0) return raw.map((item) => ({ ...item }));
  return getDefaultUpgradeCatalog(businessType);
}

function hashActionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || ''), 'utf8').digest('hex');
}

function encryptWorkspacePatch(patch, secretBox) {
  if (!patch || !secretBox) return patch;
  const out = { ...patch };
  for (const f of WORKSPACE_SECRET_FIELDS) {
    if (out[f] !== undefined && out[f] !== '') {
      out[f] = secretBox.encrypt(out[f]);
    }
  }
  return out;
}

function decryptWorkspace(ws, secretBox) {
  if (!ws) return null;
  const out = {
    ...ws,
    tierThresholds: normalizeTierThresholds(ws.tierThresholds),
    upgradeCatalog: normalizeUpgradeCatalog(ws.upgradeCatalog, ws.businessType),
    lifecycleTriggers: Array.isArray(ws.lifecycleTriggers) ? ws.lifecycleTriggers : []
  };
  if (secretBox) {
    for (const f of WORKSPACE_SECRET_FIELDS) {
      if (out[f]) out[f] = secretBox.decrypt(out[f]);
    }
  }
  return out;
}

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

export function createMagicToken() {
  return `ed_ml_${crypto.randomBytes(18).toString('hex')}`;
}

export function createOfferToken() {
  return `ed_of_${crypto.randomBytes(16).toString('hex')}`;
}

function createMemberCode() {
  return `CLUB-${crypto.randomInt(100, 9999)}`;
}

function createDomainVerifyToken() {
  return crypto.randomBytes(12).toString('hex');
}

function futureDateStr(daysAhead) {
  return new Date(Date.now() + daysAhead * 86400 * 1000).toISOString().slice(0, 10);
}

function normalizeTierThresholds(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TIER_THRESHOLDS };
  return {
    Regular: Number(raw.Regular ?? 0),
    Insider: Number(raw.Insider ?? 500),
    VIP: Number(raw.VIP ?? 1500),
    Ambassador: Number(raw.Ambassador ?? 5000)
  };
}

function mapWorkspace(row, secretBox = null) {
  if (!row) return null;
  const businessType = normalizeBusinessType(row.business_type || 'saas');
  const mapped = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    businessType,
    clubTitle: row.club_title || '',
    brandColor: row.brand_color || '#0D7A52',
    logoUrl: row.logo_url || '',
    whiteLabelEnabled: Boolean(row.white_label_enabled),
    customDomain: row.custom_domain || '',
    customDomainVerified: Boolean(row.custom_domain_verified),
    customDomainVerifyToken: row.custom_domain_verify_token || '',
    pointsLabel: row.points_label || 'Advocacy Credits',
    pointsPerDollar: Number(row.points_per_dollar ?? 1),
    defaultDiscountPct: Number(row.default_discount_pct ?? 10),
    voucherExpiryDays: Number(row.voucher_expiry_days ?? getDefaultExpiryDays(businessType)),
    freeformEnabled: row.freeform_enabled !== undefined ? Boolean(row.freeform_enabled) : true,
    freeformRewardCents: Number(row.freeform_reward_cents ?? 20000),
    freeformRewardRail: row.freeform_reward_rail || 'credit_note',
    plan: row.plan,
    billingCycle: row.billing_cycle,
    subscriptionStatus: row.subscription_status,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    defaultAnnualCapPct: Number(row.default_annual_cap_pct),
    shopifyStoreDomain: row.shopify_store_domain || '',
    shopifyAdminToken: row.shopify_admin_token || '',
    shopifyWebhookSecret: row.shopify_webhook_secret || '',
    shopifyMinOrderCents: Number(row.shopify_min_order_cents ?? 0),
    shopifyAllowStacking: Boolean(row.shopify_allow_stacking),
    slackSalesWebhook: row.slack_sales_webhook || '',
    slackProductWebhook: row.slack_product_webhook || '',
    usageCreditWebhook: row.usage_credit_webhook || '',
    crmWebhookUrl: row.crm_webhook_url || '',
    aparWebhookUrl: row.apar_webhook_url || '',
    usageWebhookSecret: row.usage_webhook_secret || '',
    alertExposureThresholdCents: Number(row.alert_exposure_threshold_cents ?? 500000),
    alertEmail: row.alert_email || '',
    lastExposureAlertAt: row.last_exposure_alert_at ? new Date(row.last_exposure_alert_at).toISOString() : null,
    exposureAlertsMutedUntil: row.exposure_alerts_muted_until ? new Date(row.exposure_alerts_muted_until).toISOString() : null,
    referralWelcomeCents: Number(row.referral_welcome_cents ?? 30000),
    referralReferrerCents: Number(row.referral_referrer_cents ?? 50000),
    referralReferrerPoints: Number(row.referral_referrer_points ?? 500),
    referralAutoReward: row.referral_auto_reward !== undefined ? Boolean(row.referral_auto_reward) : true,
    tierThresholds: normalizeTierThresholds(row.tier_thresholds),
    upgradeCatalog: normalizeUpgradeCatalog(row.upgrade_catalog, businessType),
    lifecycleTriggers: Array.isArray(row.lifecycle_triggers) ? row.lifecycle_triggers : [],
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
  return decryptWorkspace(mapped, secretBox);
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
    referredByCustomerId: row.referred_by_customer_id || null,
    referralRewardedAt: row.referral_rewarded_at ? new Date(row.referral_rewarded_at).toISOString() : null,
    lastInvitedAt: row.last_invited_at ? new Date(row.last_invited_at).toISOString() : null,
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
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    expiryReminderSentAt: row.expiry_reminder_sent_at ? new Date(row.expiry_reminder_sent_at).toISOString() : null,
    attributedRevenueCents: Number(row.attributed_revenue_cents || 0)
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
    status: row.status || 'approved',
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
    imageUrl: row.image_url || '',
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
    submissionId: row.submission_id || null,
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

function mapAccountContact(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    name: row.name,
    email: row.email,
    title: row.title || '',
    contactRole: row.contact_role || 'champion',
    phone: row.phone || '',
    magicToken: row.magic_token,
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapRenewalOffer(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    offerToken: row.offer_token,
    title: row.title,
    renewalDate: row.renewal_date || '',
    contractValueCents: Number(row.contract_value_cents || 0),
    maxDiscountCents: Number(row.max_discount_cents || 0),
    requiredActivities: Number(row.required_activities || 2),
    selectedBountyIds: Array.isArray(row.selected_bounty_ids) ? row.selected_bounty_ids : [],
    multiYearTerms: Array.isArray(row.multi_year_terms) && row.multi_year_terms.length ? row.multi_year_terms : getDefaultMultiYearTerms(),
    selectedTermYears: Number(row.selected_term_years || 1),
    personalNote: row.personal_note || '',
    status: row.status || 'active',
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    createdBy: row.created_by || 'Owner',
    viewedAt: row.viewed_at ? new Date(row.viewed_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString()
  };
}

function mapUpgradeClaim(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    upgradeId: row.upgrade_id,
    title: row.title,
    category: row.category || 'seats',
    creditCostCents: Number(row.credit_cost_cents || 0),
    retailValueCents: Number(row.retail_value_cents || 0),
    requestedBy: row.requested_by || '',
    status: row.status || 'requested',
    fulfillmentNote: row.fulfillment_note || '',
    createdAt: new Date(row.created_at).toISOString(),
    fulfilledAt: row.fulfilled_at ? new Date(row.fulfilled_at).toISOString() : null
  };
}

function mapVocFeedback(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    customerId: row.customer_id,
    submissionId: row.submission_id || null,
    contactName: row.contact_name || '',
    contactEmail: row.contact_email || '',
    npsScore: row.nps_score === null || row.nps_score === undefined ? null : Number(row.nps_score),
    sentiment: row.sentiment || 'passive',
    theme: row.theme || 'product_gap',
    urgency: row.urgency || 'medium',
    title: row.title,
    body: row.body,
    arrImpactCents: Number(row.arr_impact_cents || 0),
    status: row.status || 'new',
    internalOwnerNote: row.internal_owner_note || '',
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

class MemoryStore {
  constructor(secretBox = null) {
    this.mode = 'memory';
    this.secretBox = secretBox || createSecretBox();
    this.workspaces = new Map();
    this.users = new Map();
    this.usersByEmail = new Map();
    this.revokedTokens = new Map();
    this.authActionTokens = new Map();
    this.bounties = new Map();
    this.customers = new Map();
    this.customersByToken = new Map();
    this.accountContacts = new Map();
    this.accountContactsByToken = new Map();
    this.renewalOffers = new Map();
    this.renewalOffersByToken = new Map();
    this.upgradeClaims = new Map();
    this.vocFeedback = new Map();
    this.customerNotes = new Map();
    this.submissions = new Map();
    this.instruments = new Map();
    this.customerAssets = new Map();
    this.alerts = new Map();
    this.proofAssets = new Map();
    this.referenceCalls = new Map();
    this.routingDeliveries = new Map();
    this.stripeEvents = new Map();
    this.shopifyEvents = new Map();
  }

  async init() {
    return { mode: 'memory' };
  }

  async healthCheck() {
    return { ok: true, mode: 'memory' };
  }

  async close() {}

  async createWorkspaceWithOwner({ workspaceName, businessType = 'saas', name, email, roleTitle, passwordHash }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      const err = new Error('An account with this email already exists.');
      err.code = 'EMAIL_EXISTS';
      throw err;
    }

    const validType = normalizeBusinessType(businessType);
    const voice = getVerticalVoice(validType);
    const ts = nowIso();
    const rawWhSecret = `ed_whsec_${crypto.randomBytes(16).toString('hex')}`;
    const workspace = {
      id: createId('ws'),
      name: workspaceName,
      slug: createSlug(workspaceName),
      businessType: validType,
      clubTitle: '',
      brandColor: '#0D7A52',
      logoUrl: '',
      whiteLabelEnabled: false,
      customDomain: '',
      customDomainVerified: false,
      customDomainVerifyToken: createDomainVerifyToken(),
      pointsLabel: voice.defaultPointsLabel || 'Advocacy Credits',
      pointsPerDollar: 1,
      defaultDiscountPct: 10,
      voucherExpiryDays: getDefaultExpiryDays(validType),
      freeformEnabled: true,
      freeformRewardCents: validType === 'agencies' ? 25000 : validType === 'b2b_services' ? 15000 : 20000,
      freeformRewardRail: 'credit_note',
      plan: 'free',
      billingCycle: 'monthly',
      subscriptionStatus: 'active',
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      defaultAnnualCapPct: 15,
      shopifyStoreDomain: '',
      shopifyAdminToken: '',
      shopifyWebhookSecret: '',
      shopifyMinOrderCents: 0,
      shopifyAllowStacking: false,
      slackSalesWebhook: '',
      slackProductWebhook: '',
      usageCreditWebhook: '',
      crmWebhookUrl: '',
      aparWebhookUrl: '',
      usageWebhookSecret: this.secretBox.encrypt(rawWhSecret),
      alertExposureThresholdCents: 500000,
      alertEmail: normalizedEmail,
      lastExposureAlertAt: null,
      exposureAlertsMutedUntil: null,
      referralWelcomeCents: validType === 'agencies' ? 50000 : validType === 'b2b_services' ? 25000 : 30000,
      referralReferrerCents: validType === 'agencies' ? 75000 : validType === 'b2b_services' ? 35000 : 50000,
      referralReferrerPoints: 500,
      referralAutoReward: true,
      tierThresholds: { ...DEFAULT_TIER_THRESHOLDS },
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

    return { workspace: decryptWorkspace(workspace, this.secretBox), user: { ...user } };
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

  async listUsersByWorkspace(workspaceId) {
    return Array.from(this.users.values())
      .filter((u) => u.workspaceId === workspaceId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((u) => ({ ...u }));
  }

  async createTeamUser({ workspaceId, email, name, roleTitle, workspaceRole = 'staff', passwordHash }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      const err = new Error('An account with this email already exists.');
      err.status = 409;
      err.code = 'EMAIL_EXISTS';
      throw err;
    }
    const ts = nowIso();
    const user = {
      id: createId('usr'),
      workspaceId,
      email: normalizedEmail,
      name,
      roleTitle: roleTitle || workspaceRole,
      workspaceRole,
      passwordHash,
      tokenVersion: 1,
      createdAt: ts,
      updatedAt: ts
    };
    this.users.set(user.id, user);
    this.usersByEmail.set(normalizedEmail, user.id);
    return { ...user };
  }

  async updateUser(workspaceId, userId, patch) {
    const u = this.users.get(userId);
    if (!u || u.workspaceId !== workspaceId) return null;
    Object.assign(u, patch, { updatedAt: nowIso() });
    return { ...u };
  }

  async deleteUser(workspaceId, userId) {
    const u = this.users.get(userId);
    if (!u || u.workspaceId !== workspaceId) return false;
    u.tokenVersion += 1;
    this.usersByEmail.delete(u.email);
    this.users.delete(userId);
    return true;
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

  async createAuthActionToken({ userId, workspaceId, purpose, ttlSeconds = 3600 }) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashActionToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    this.authActionTokens.set(tokenHash, {
      tokenHash,
      userId,
      workspaceId,
      purpose,
      expiresAt,
      usedAt: null,
      createdAt: nowIso()
    });
    return { rawToken, expiresAt };
  }

  async invalidateAuthActionTokens(userId, purpose) {
    const ts = nowIso();
    for (const rec of this.authActionTokens.values()) {
      if (rec.userId === userId && (!purpose || rec.purpose === purpose) && !rec.usedAt) {
        rec.usedAt = ts;
      }
    }
  }

  async consumeAuthActionToken(rawToken, allowedPurposes = ['password_reset', 'team_invite']) {
    const tokenHash = hashActionToken(rawToken);
    const rec = this.authActionTokens.get(tokenHash);
    if (!rec || rec.usedAt) return null;
    if (allowedPurposes && !allowedPurposes.includes(rec.purpose)) return null;
    if (new Date(rec.expiresAt).getTime() <= Date.now()) return null;
    rec.usedAt = nowIso();
    return { userId: rec.userId, workspaceId: rec.workspaceId, purpose: rec.purpose };
  }

  async listWorkspaces() {
    return Array.from(this.workspaces.values()).map((ws) => decryptWorkspace(ws, this.secretBox));
  }

  async getWorkspace(workspaceId) {
    const ws = this.workspaces.get(workspaceId);
    return ws ? decryptWorkspace(ws, this.secretBox) : null;
  }

  async findWorkspaceBySlug(slug) {
    const clean = String(slug || '').trim().toLowerCase();
    for (const ws of this.workspaces.values()) {
      if (ws.slug === clean) return decryptWorkspace(ws, this.secretBox);
    }
    return null;
  }

  async findWorkspaceByCustomDomain(domain) {
    const clean = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    for (const ws of this.workspaces.values()) {
      if (ws.customDomain && ws.customDomain.toLowerCase() === clean) {
        return decryptWorkspace(ws, this.secretBox);
      }
    }
    return null;
  }

  async findWorkspaceByVerifiedCustomDomain(domain) {
    const clean = String(domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/:\d+$/, '')
      .replace(/\/.*$/, '');
    if (!clean) return null;
    for (const ws of this.workspaces.values()) {
      if (ws.customDomain && ws.customDomainVerified && ws.customDomain.toLowerCase() === clean) {
        return decryptWorkspace(ws, this.secretBox);
      }
    }
    return null;
  }

  async findWorkspaceByShopifyDomain(shopDomain) {
    const clean = String(shopDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    for (const ws of this.workspaces.values()) {
      const wsDom = String(ws.shopifyStoreDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (wsDom && wsDom === clean) {
        return decryptWorkspace(ws, this.secretBox);
      }
    }
    return null;
  }

  async findWorkspaceByStripeCustomerId(customerId) {
    for (const ws of this.workspaces.values()) {
      if (ws.stripeCustomerId === customerId) return decryptWorkspace(ws, this.secretBox);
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
    const encryptedPatch = encryptWorkspacePatch(patch, this.secretBox);
    Object.assign(ws, encryptedPatch, { updatedAt: nowIso() });
    return decryptWorkspace(ws, this.secretBox);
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

  async listCustomersPaginated(workspaceId, { page = 1, limit = 50, search = '', tier = '' } = {}) {
    const q = String(search || '').trim().toLowerCase();
    const t = String(tier || '').trim().toLowerCase();
    const filtered = Array.from(this.customers.values())
      .filter((c) => {
        if (c.workspaceId !== workspaceId) return false;
        if (t && t !== 'all' && String(c.tier || '').toLowerCase() !== t) return false;
        if (q) {
          const hay = `${c.contactName} ${c.contactEmail} ${c.companyName} ${c.memberCode} ${c.phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const total = filtered.length;
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const safePage = Math.max(1, Number(page) || 1);
    const start = (safePage - 1) * safeLimit;
    const items = filtered.slice(start, start + safeLimit).map((c) => ({ ...c, tags: [...(c.tags || [])] }));
    return { items, total, page: safePage, limit: safeLimit, totalPages: Math.max(1, Math.ceil(total / safeLimit)) };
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

  async findCustomerByMemberCode(workspaceId, memberCode) {
    const clean = String(memberCode || '').trim().toUpperCase();
    if (!clean) return null;
    for (const c of this.customers.values()) {
      if (c.workspaceId === workspaceId && String(c.memberCode || '').toUpperCase() === clean) {
        return { ...c, tags: [...(c.tags || [])] };
      }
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
    const normalizedEmail = data.contactEmail.trim().toLowerCase();
    for (const existing of this.customers.values()) {
      if (existing.workspaceId === data.workspaceId && existing.contactEmail === normalizedEmail) {
        const err = new Error('A member with this email already exists in your club.');
        err.status = 409;
        err.code = 'CUSTOMER_EMAIL_EXISTS';
        throw err;
      }
    }
    const acvCents = Number(data.acvCents || 120000);
    const annualCapCents = Number(data.annualCapCents ?? Math.round(acvCents * 0.2));
    let memberCode = String(data.memberCode || createMemberCode()).trim().toUpperCase();
    for (let tries = 0; tries < 5; tries += 1) {
      const clash = Array.from(this.customers.values()).some(
        (c) => c.workspaceId === data.workspaceId && String(c.memberCode || '').toUpperCase() === memberCode
      );
      if (!clash) break;
      memberCode = createMemberCode();
    }
    const customer = {
      id: createId('cust'),
      workspaceId: data.workspaceId,
      memberCode,
      companyName: data.companyName,
      contactName: data.contactName,
      contactEmail: normalizedEmail,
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
      referredByCustomerId: data.referredByCustomerId || null,
      referralRewardedAt: data.referralRewardedAt || null,
      lastInvitedAt: data.lastInvitedAt || null,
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
    if (patch.contactEmail !== undefined) {
      const normalized = String(patch.contactEmail).trim().toLowerCase();
      for (const other of this.customers.values()) {
        if (other.workspaceId === workspaceId && other.id !== customerId && other.contactEmail === normalized) {
          const err = new Error('Another club member already uses that email.');
          err.status = 409;
          err.code = 'CUSTOMER_EMAIL_EXISTS';
          throw err;
        }
      }
      patch = { ...patch, contactEmail: normalized };
    }
    if (patch.magicToken && patch.magicToken !== c.magicToken) {
      this.customersByToken.delete(c.magicToken);
      this.customersByToken.set(patch.magicToken, c.id);
    }
    Object.assign(c, patch, { updatedAt: nowIso() });
    return { ...c, tags: [...(c.tags || [])] };
  }

  async deleteCustomer(workspaceId, customerId) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return false;
    this.customersByToken.delete(c.magicToken);
    this.customers.delete(customerId);
    for (const [id, n] of this.customerNotes.entries()) {
      if (n.workspaceId === workspaceId && n.customerId === customerId) this.customerNotes.delete(id);
    }
    for (const [id, s] of this.submissions.entries()) {
      if (s.workspaceId === workspaceId && s.customerId === customerId) this.submissions.delete(id);
    }
    for (const [id, i] of this.instruments.entries()) {
      if (i.workspaceId === workspaceId && i.customerId === customerId) this.instruments.delete(id);
    }
    for (const [id, a] of this.customerAssets.entries()) {
      if (a.workspaceId === workspaceId && a.customerId === customerId) this.customerAssets.delete(id);
    }
    for (const [id, r] of this.referenceCalls.entries()) {
      if (r.workspaceId === workspaceId && r.customerId === customerId) this.referenceCalls.delete(id);
    }
    for (const [id, ct] of this.accountContacts.entries()) {
      if (ct.workspaceId === workspaceId && ct.customerId === customerId) {
        this.accountContactsByToken.delete(ct.magicToken);
        this.accountContacts.delete(id);
      }
    }
    for (const [id, o] of this.renewalOffers.entries()) {
      if (o.workspaceId === workspaceId && o.customerId === customerId) {
        this.renewalOffersByToken.delete(o.offerToken);
        this.renewalOffers.delete(id);
      }
    }
    for (const [id, u] of this.upgradeClaims.entries()) {
      if (u.workspaceId === workspaceId && u.customerId === customerId) this.upgradeClaims.delete(id);
    }
    for (const [id, v] of this.vocFeedback.entries()) {
      if (v.workspaceId === workspaceId && v.customerId === customerId) this.vocFeedback.delete(id);
    }
    for (const other of this.customers.values()) {
      if (other.workspaceId === workspaceId && other.referredByCustomerId === customerId) {
        other.referredByCustomerId = null;
      }
    }
    return true;
  }

  async deductCustomerPointsAtomic(workspaceId, customerId, points) {
    const c = this.customers.get(customerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    if (Number(c.pointsBalance || 0) < Number(points)) return null;
    c.pointsBalance = Number(c.pointsBalance || 0) - Number(points);
    c.updatedAt = nowIso();
    return { ...c, tags: [...(c.tags || [])] };
  }

  async claimReferralRewardAtomic(workspaceId, referredCustomerId) {
    const c = this.customers.get(referredCustomerId);
    if (!c || c.workspaceId !== workspaceId) return null;
    if (!c.referredByCustomerId || c.referralRewardedAt) return null;
    c.referralRewardedAt = nowIso();
    c.updatedAt = c.referralRewardedAt;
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
      expiresAt: data.expiresAt || null,
      expiryReminderSentAt: null,
      attributedRevenueCents: Number(data.attributedRevenueCents || 0)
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
          customerCompany: cust?.companyName || '',
          customerMemberCode: cust?.memberCode || ''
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

  async undoInstrumentRedemptionAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const inst = this.instruments.get(instrumentId);
    if (!inst || inst.workspaceId !== workspaceId) return null;
    if (inst.remainingCents !== expectedRemainingCents) return null;
    if (inst.status !== 'redeemed' && inst.status !== 'partially_redeemed') return null;
    Object.assign(inst, patch);
    return { ...inst, redemptionHistory: [...(inst.redemptionHistory || [])] };
  }

  async revokeInstrumentAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const inst = this.instruments.get(instrumentId);
    if (!inst || inst.workspaceId !== workspaceId) return null;
    if (inst.remainingCents !== expectedRemainingCents) return null;
    if (inst.status !== 'issued' && inst.status !== 'partially_redeemed' && inst.status !== 'expired') return null;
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
      status: data.status || 'approved',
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

  async getCustomerAsset(workspaceId, assetId) {
    const a = this.customerAssets.get(assetId);
    if (!a || a.workspaceId !== workspaceId) return null;
    return { ...a, tags: [...(a.tags || [])] };
  }

  async listCustomerAssets(workspaceId, { customerId = null, category = null, includePending = false } = {}) {
    return Array.from(this.customerAssets.values())
      .filter(
        (a) =>
          a.workspaceId === workspaceId &&
          (!customerId || a.customerId === customerId) &&
          (!category || a.assetCategory === category) &&
          (includePending || (a.status !== 'rejected' && a.status !== 'hidden'))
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

  async deleteCustomerAsset(workspaceId, assetId) {
    const a = this.customerAssets.get(assetId);
    if (!a || a.workspaceId !== workspaceId) return false;
    this.customerAssets.delete(assetId);
    return true;
  }

  async deleteCustomerAssetsBySubmission(workspaceId, submissionId) {
    let removed = 0;
    for (const [id, a] of this.customerAssets.entries()) {
      if (a.workspaceId === workspaceId && a.submissionId === submissionId) {
        this.customerAssets.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  async updateCustomerAssetsStatusBySubmission(workspaceId, submissionId, status) {
    let updated = 0;
    for (const a of this.customerAssets.values()) {
      if (a.workspaceId === workspaceId && a.submissionId === submissionId) {
        a.status = status;
        updated += 1;
      }
    }
    return updated;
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
      .slice(0, 200)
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
      if (data.submissionId && existing.submissionId === data.submissionId) {
        if (data.imageUrl && !existing.imageUrl) existing.imageUrl = data.imageUrl;
        return { ...existing };
      }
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
      imageUrl: data.imageUrl || '',
      ftcDisclosed: Boolean(data.ftcDisclosed),
      published: data.published !== undefined ? Boolean(data.published) : true,
      createdAt: nowIso()
    };
    this.proofAssets.set(asset.id, asset);
    return { ...asset };
  }

  async updateProofAsset(workspaceId, proofId, patch) {
    const p = this.proofAssets.get(proofId);
    if (!p || p.workspaceId !== workspaceId) return null;
    Object.assign(p, patch);
    return { ...p };
  }

  async listProofAssets(workspaceId, { publishedOnly = false } = {}) {
    return Array.from(this.proofAssets.values())
      .filter((p) => p.workspaceId === workspaceId && (!publishedOnly || p.published))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({ ...p }));
  }

  async createReferenceCall(data) {
    if (data.submissionId) {
      for (const existing of this.referenceCalls.values()) {
        if (existing.workspaceId === data.workspaceId && existing.submissionId === data.submissionId) {
          return { ...existing };
        }
      }
    }
    const ts = nowIso();
    const call = {
      id: createId('ref'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      submissionId: data.submissionId || null,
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

  async listRoutingDeliveries(workspaceId, limit = 100) {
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

  async recordShopifyEventIfNew(webhookId, workspaceId, topic) {
    if (this.shopifyEvents.has(webhookId)) return false;
    this.shopifyEvents.set(webhookId, { webhookId, workspaceId, topic, processedAt: nowIso() });
    return true;
  }

  // ---- Multi-Contact Company Stakeholders ----
  async createAccountContact(data) {
    const email = String(data.email || '').trim().toLowerCase();
    for (const existing of this.accountContacts.values()) {
      if (existing.customerId === data.customerId && existing.email === email) {
        const err = new Error('A stakeholder with this email is already attached to this company account.');
        err.status = 409;
        err.code = 'CONTACT_EMAIL_EXISTS';
        throw err;
      }
    }
    const contact = {
      id: createId('cnt'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      name: String(data.name || '').trim().slice(0, 80),
      email,
      title: String(data.title || '').trim().slice(0, 80),
      contactRole: ['champion', 'executive', 'finance_ap', 'technical'].includes(data.contactRole) ? data.contactRole : 'champion',
      phone: String(data.phone || '').trim().slice(0, 32),
      magicToken: createMagicToken(),
      createdAt: nowIso()
    };
    this.accountContacts.set(contact.id, contact);
    this.accountContactsByToken.set(contact.magicToken, contact.id);
    return { ...contact };
  }

  async listAccountContacts(workspaceId, { customerId = null } = {}) {
    return Array.from(this.accountContacts.values())
      .filter((c) => c.workspaceId === workspaceId && (!customerId || c.customerId === customerId))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c }));
  }

  async findAccountContactByMagicToken(token) {
    const id = this.accountContactsByToken.get(String(token || '').trim());
    if (!id) return null;
    const c = this.accountContacts.get(id);
    return c ? { ...c } : null;
  }

  async deleteAccountContact(workspaceId, customerId, contactId) {
    const c = this.accountContacts.get(contactId);
    if (!c || c.workspaceId !== workspaceId || c.customerId !== customerId) return false;
    this.accountContactsByToken.delete(c.magicToken);
    this.accountContacts.delete(contactId);
    return true;
  }

  // ---- Earned-Discount Renewal Offers ----
  async createRenewalOffer(data) {
    const terms =
      Array.isArray(data.multiYearTerms) && data.multiYearTerms.length > 0
        ? data.multiYearTerms
        : getDefaultMultiYearTerms();
    const offer = {
      id: createId('ofr'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      offerToken: createOfferToken(),
      title: String(data.title || 'Earned Renewal Credit Offer').slice(0, 120),
      renewalDate: String(data.renewalDate || '').slice(0, 20),
      contractValueCents: Math.max(0, Math.round(Number(data.contractValueCents || 0))),
      maxDiscountCents: Math.max(0, Math.round(Number(data.maxDiscountCents || 0))),
      requiredActivities: Math.max(1, Math.min(10, Math.round(Number(data.requiredActivities || 2)))),
      selectedBountyIds: Array.isArray(data.selectedBountyIds) ? data.selectedBountyIds.slice(0, 12) : [],
      multiYearTerms: terms.map((t) => ({ ...t })),
      selectedTermYears: Math.max(1, Math.min(5, Math.round(Number(data.selectedTermYears || 1)))),
      personalNote: String(data.personalNote || '').slice(0, 800),
      status: data.status || 'active',
      expiresAt: data.expiresAt || null,
      createdBy: String(data.createdBy || 'Owner').slice(0, 80),
      viewedAt: null,
      createdAt: nowIso()
    };
    this.renewalOffers.set(offer.id, offer);
    this.renewalOffersByToken.set(offer.offerToken, offer.id);
    return {
      ...offer,
      selectedBountyIds: [...offer.selectedBountyIds],
      multiYearTerms: offer.multiYearTerms.map((t) => ({ ...t }))
    };
  }

  async listRenewalOffers(workspaceId, { customerId = null } = {}) {
    return Array.from(this.renewalOffers.values())
      .filter((o) => o.workspaceId === workspaceId && (!customerId || o.customerId === customerId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => {
        const cust = this.customers.get(o.customerId);
        return {
          ...o,
          selectedBountyIds: [...(o.selectedBountyIds || [])],
          multiYearTerms: (o.multiYearTerms || getDefaultMultiYearTerms()).map((t) => ({ ...t })),
          customerCompany: cust?.companyName || 'Account',
          customerContact: cust?.contactName || 'Champion',
          customerEmail: cust?.contactEmail || ''
        };
      });
  }

  async getRenewalOffer(workspaceId, offerId) {
    const o = this.renewalOffers.get(offerId);
    if (!o || o.workspaceId !== workspaceId) return null;
    return {
      ...o,
      selectedBountyIds: [...(o.selectedBountyIds || [])],
      multiYearTerms: (o.multiYearTerms || getDefaultMultiYearTerms()).map((t) => ({ ...t }))
    };
  }

  async findRenewalOfferByToken(offerToken) {
    const id = this.renewalOffersByToken.get(String(offerToken || '').trim());
    if (!id) return null;
    const o = this.renewalOffers.get(id);
    return o
      ? {
          ...o,
          selectedBountyIds: [...(o.selectedBountyIds || [])],
          multiYearTerms: (o.multiYearTerms || getDefaultMultiYearTerms()).map((t) => ({ ...t }))
        }
      : null;
  }

  async updateRenewalOffer(workspaceId, offerId, patch) {
    const o = this.renewalOffers.get(offerId);
    if (!o || o.workspaceId !== workspaceId) return null;
    Object.assign(o, patch);
    return {
      ...o,
      selectedBountyIds: [...(o.selectedBountyIds || [])],
      multiYearTerms: (o.multiYearTerms || getDefaultMultiYearTerms()).map((t) => ({ ...t }))
    };
  }

  async deleteRenewalOffer(workspaceId, offerId) {
    const o = this.renewalOffers.get(offerId);
    if (!o || o.workspaceId !== workspaceId) return false;
    this.renewalOffersByToken.delete(o.offerToken);
    this.renewalOffers.delete(offerId);
    return true;
  }

  // ---- Non-Tangible Upgrade Claims ----
  async createUpgradeClaim(data) {
    const claim = {
      id: createId('upg'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      upgradeId: String(data.upgradeId || '').slice(0, 64),
      title: String(data.title || '').slice(0, 120),
      category: String(data.category || 'seats').slice(0, 32),
      creditCostCents: Math.max(0, Math.round(Number(data.creditCostCents || 0))),
      retailValueCents: Math.max(0, Math.round(Number(data.retailValueCents || 0))),
      requestedBy: String(data.requestedBy || '').slice(0, 100),
      status: data.status || 'requested',
      fulfillmentNote: String(data.fulfillmentNote || '').slice(0, 400),
      createdAt: nowIso(),
      fulfilledAt: null
    };
    this.upgradeClaims.set(claim.id, claim);
    return { ...claim };
  }

  async listUpgradeClaims(workspaceId, { customerId = null } = {}) {
    return Array.from(this.upgradeClaims.values())
      .filter((u) => u.workspaceId === workspaceId && (!customerId || u.customerId === customerId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => {
        const cust = this.customers.get(u.customerId);
        return {
          ...u,
          customerCompany: cust?.companyName || 'Account',
          customerContact: cust?.contactName || 'Champion'
        };
      });
  }

  async updateUpgradeClaim(workspaceId, claimId, patch) {
    const u = this.upgradeClaims.get(claimId);
    if (!u || u.workspaceId !== workspaceId) return null;
    Object.assign(u, patch);
    return { ...u };
  }

  // ---- Voice of the Customer (VoC) Feedback ----
  async createVocFeedback(data) {
    const ts = nowIso();
    const nps = data.npsScore === null || data.npsScore === undefined || data.npsScore === '' ? null : Math.max(0, Math.min(10, Math.round(Number(data.npsScore))));
    const inferredSentiment =
      data.sentiment || (nps === null ? 'passive' : nps >= 9 ? 'promoter' : nps >= 7 ? 'passive' : 'detractor');
    const rec = {
      id: createId('voc'),
      workspaceId: data.workspaceId,
      customerId: data.customerId,
      submissionId: data.submissionId || null,
      contactName: String(data.contactName || '').slice(0, 80),
      contactEmail: String(data.contactEmail || '').toLowerCase().slice(0, 120),
      npsScore: nps,
      sentiment: inferredSentiment,
      theme: String(data.theme || 'product_gap').slice(0, 40),
      urgency: String(data.urgency || (inferredSentiment === 'detractor' ? 'renewal_risk' : 'medium')).slice(0, 32),
      title: String(data.title || 'Customer Feedback').slice(0, 140),
      body: String(data.body || '').slice(0, 2000),
      arrImpactCents: Math.max(0, Math.round(Number(data.arrImpactCents || 0))),
      status: data.status || 'new',
      internalOwnerNote: String(data.internalOwnerNote || '').slice(0, 600),
      createdAt: ts,
      updatedAt: ts
    };
    this.vocFeedback.set(rec.id, rec);
    return { ...rec };
  }

  async listVocFeedback(workspaceId, { customerId = null, theme = null, status = null, sentiment = null } = {}) {
    return Array.from(this.vocFeedback.values())
      .filter(
        (v) =>
          v.workspaceId === workspaceId &&
          (!customerId || v.customerId === customerId) &&
          (!theme || theme === 'all' || v.theme === theme) &&
          (!status || status === 'all' || v.status === status) &&
          (!sentiment || sentiment === 'all' || v.sentiment === sentiment)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((v) => {
        const cust = this.customers.get(v.customerId);
        return {
          ...v,
          customerCompany: cust?.companyName || 'Account',
          customerAcvCents: Number(cust?.acvCents || v.arrImpactCents || 0)
        };
      });
  }

  async getVocFeedback(workspaceId, vocId) {
    const v = this.vocFeedback.get(vocId);
    if (!v || v.workspaceId !== workspaceId) return null;
    return { ...v };
  }

  async updateVocFeedback(workspaceId, vocId, patch) {
    const v = this.vocFeedback.get(vocId);
    if (!v || v.workspaceId !== workspaceId) return null;
    Object.assign(v, patch, { updatedAt: nowIso() });
    return { ...v };
  }

  async deleteVocFeedback(workspaceId, vocId) {
    const v = this.vocFeedback.get(vocId);
    if (!v || v.workspaceId !== workspaceId) return false;
    this.vocFeedback.delete(vocId);
    return true;
  }
}

class PostgresStore {
  constructor(databaseUrl, secretBox = null) {
    this.mode = 'postgres';
    this.secretBox = secretBox || createSecretBox();
    this.pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: resolvePgSslConfig(databaseUrl)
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

  async createWorkspaceWithOwner({ workspaceName, businessType = 'saas', name, email, roleTitle, passwordHash }) {
    const normalizedEmail = email.trim().toLowerCase();
    const validType = normalizeBusinessType(businessType);
    const voice = getVerticalVoice(validType);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const wsId = createId('ws');
      const userId = createId('usr');
      const slug = createSlug(workspaceName);
      const whSecret = this.secretBox.encrypt(`ed_whsec_${crypto.randomBytes(16).toString('hex')}`);
      const verifyTok = createDomainVerifyToken();
      const expiryDays = getDefaultExpiryDays(validType);
      const freeformCents = validType === 'agencies' ? 25000 : validType === 'b2b_services' ? 15000 : 20000;
      const freeformRail = 'credit_note';
      const refWelcomeCents = validType === 'agencies' ? 50000 : validType === 'b2b_services' ? 25000 : 30000;
      const refReferrerCents = validType === 'agencies' ? 75000 : validType === 'b2b_services' ? 35000 : 50000;

      const wsRes = await client.query(
        `INSERT INTO workspaces
         (id, name, slug, business_type, points_label, voucher_expiry_days, freeform_reward_cents, freeform_reward_rail,
          custom_domain_verify_token, referral_welcome_cents, referral_referrer_cents,
          plan, billing_cycle, subscription_status, usage_webhook_secret, alert_email)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'free','monthly','active',$12,$13)
         RETURNING *`,
        [
          wsId,
          workspaceName,
          slug,
          validType,
          voice.defaultPointsLabel || 'Points',
          expiryDays,
          freeformCents,
          freeformRail,
          verifyTok,
          refWelcomeCents,
          refReferrerCents,
          whSecret,
          normalizedEmail
        ]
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
      return { workspace: mapWorkspace(wsRes.rows[0], this.secretBox), user: mapUser(userRes.rows[0]) };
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

  async listUsersByWorkspace(workspaceId) {
    const res = await this.pool.query('SELECT * FROM users WHERE workspace_id = $1 ORDER BY created_at ASC', [workspaceId]);
    return res.rows.map(mapUser);
  }

  async createTeamUser({ workspaceId, email, name, roleTitle, workspaceRole = 'staff', passwordHash }) {
    try {
      const res = await this.pool.query(
        `INSERT INTO users (id, workspace_id, email, name, role_title, workspace_role, password_hash, token_version)
         VALUES ($1,$2,$3,$4,$5,$6,$7,1) RETURNING *`,
        [createId('usr'), workspaceId, email.trim().toLowerCase(), name, roleTitle || workspaceRole, workspaceRole, passwordHash]
      );
      return mapUser(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const dup = new Error('An account with this email already exists.');
        dup.status = 409;
        dup.code = 'EMAIL_EXISTS';
        throw dup;
      }
      throw err;
    }
  }

  async updateUser(workspaceId, userId, patch) {
    const mapping = {
      name: 'name',
      roleTitle: 'role_title',
      workspaceRole: 'workspace_role',
      passwordHash: 'password_hash',
      tokenVersion: 'token_version'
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
    if (!fields.length) return this.findUserById(userId);
    values.push(userId, workspaceId);
    const res = await this.pool.query(
      `UPDATE users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapUser(res.rows[0]);
  }

  async deleteUser(workspaceId, userId) {
    const res = await this.pool.query('DELETE FROM users WHERE id = $1 AND workspace_id = $2', [userId, workspaceId]);
    return res.rowCount > 0;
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

  async createAuthActionToken({ userId, workspaceId, purpose, ttlSeconds = 3600 }) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashActionToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    await this.pool.query(
      `INSERT INTO auth_action_tokens (token_hash, user_id, workspace_id, purpose, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [tokenHash, userId, workspaceId, purpose, expiresAt]
    );
    return { rawToken, expiresAt };
  }

  async invalidateAuthActionTokens(userId, purpose) {
    if (purpose) {
      await this.pool.query(
        'UPDATE auth_action_tokens SET used_at = NOW() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL',
        [userId, purpose]
      );
    } else {
      await this.pool.query('UPDATE auth_action_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [userId]);
    }
  }

  async consumeAuthActionToken(rawToken, allowedPurposes = ['password_reset', 'team_invite']) {
    const tokenHash = hashActionToken(rawToken);
    const res = await this.pool.query(
      `UPDATE auth_action_tokens
       SET used_at = NOW()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW() AND purpose = ANY($2::text[])
       RETURNING user_id, workspace_id, purpose`,
      [tokenHash, allowedPurposes]
    );
    if (!res.rows[0]) return null;
    return { userId: res.rows[0].user_id, workspaceId: res.rows[0].workspace_id, purpose: res.rows[0].purpose };
  }

  async listWorkspaces() {
    const res = await this.pool.query('SELECT * FROM workspaces ORDER BY created_at ASC');
    return res.rows.map((r) => mapWorkspace(r, this.secretBox));
  }

  async getWorkspace(workspaceId) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE id = $1 LIMIT 1', [workspaceId]);
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async findWorkspaceBySlug(slug) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE slug = $1 LIMIT 1', [String(slug || '').trim().toLowerCase()]);
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async findWorkspaceByCustomDomain(domain) {
    const clean = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    const res = await this.pool.query('SELECT * FROM workspaces WHERE LOWER(custom_domain) = $1 LIMIT 1', [clean]);
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async findWorkspaceByVerifiedCustomDomain(domain) {
    const clean = String(domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/:\d+$/, '')
      .replace(/\/.*$/, '');
    if (!clean) return null;
    const res = await this.pool.query(
      'SELECT * FROM workspaces WHERE LOWER(custom_domain) = $1 AND custom_domain_verified = TRUE LIMIT 1',
      [clean]
    );
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async findWorkspaceByShopifyDomain(shopDomain) {
    const clean = String(shopDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!clean) return null;
    const res = await this.pool.query('SELECT * FROM workspaces WHERE LOWER(shopify_store_domain) = $1 LIMIT 1', [clean]);
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async findWorkspaceByStripeCustomerId(customerId) {
    const res = await this.pool.query('SELECT * FROM workspaces WHERE stripe_customer_id = $1 LIMIT 1', [customerId]);
    return mapWorkspace(res.rows[0], this.secretBox);
  }

  async updateWorkspace(workspaceId, rawPatch) {
    const patch = encryptWorkspacePatch(rawPatch, this.secretBox);
    const mapping = {
      name: 'name',
      slug: 'slug',
      businessType: 'business_type',
      clubTitle: 'club_title',
      brandColor: 'brand_color',
      logoUrl: 'logo_url',
      whiteLabelEnabled: 'white_label_enabled',
      customDomain: 'custom_domain',
      customDomainVerified: 'custom_domain_verified',
      customDomainVerifyToken: 'custom_domain_verify_token',
      pointsLabel: 'points_label',
      pointsPerDollar: 'points_per_dollar',
      defaultDiscountPct: 'default_discount_pct',
      voucherExpiryDays: 'voucher_expiry_days',
      freeformEnabled: 'freeform_enabled',
      freeformRewardCents: 'freeform_reward_cents',
      freeformRewardRail: 'freeform_reward_rail',
      plan: 'plan',
      billingCycle: 'billing_cycle',
      subscriptionStatus: 'subscription_status',
      stripeCustomerId: 'stripe_customer_id',
      stripeSubscriptionId: 'stripe_subscription_id',
      defaultAnnualCapPct: 'default_annual_cap_pct',
      shopifyStoreDomain: 'shopify_store_domain',
      shopifyAdminToken: 'shopify_admin_token',
      shopifyWebhookSecret: 'shopify_webhook_secret',
      shopifyMinOrderCents: 'shopify_min_order_cents',
      shopifyAllowStacking: 'shopify_allow_stacking',
      slackSalesWebhook: 'slack_sales_webhook',
      slackProductWebhook: 'slack_product_webhook',
      usageCreditWebhook: 'usage_credit_webhook',
      crmWebhookUrl: 'crm_webhook_url',
      aparWebhookUrl: 'apar_webhook_url',
      usageWebhookSecret: 'usage_webhook_secret',
      alertExposureThresholdCents: 'alert_exposure_threshold_cents',
      alertEmail: 'alert_email',
      lastExposureAlertAt: 'last_exposure_alert_at',
      exposureAlertsMutedUntil: 'exposure_alerts_muted_until',
      referralWelcomeCents: 'referral_welcome_cents',
      referralReferrerCents: 'referral_referrer_cents',
      referralReferrerPoints: 'referral_referrer_points',
      referralAutoReward: 'referral_auto_reward'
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
    if (patch.tierThresholds !== undefined) {
      fields.push(`tier_thresholds = $${i++}::jsonb`);
      values.push(JSON.stringify(normalizeTierThresholds(patch.tierThresholds)));
    }
    if (patch.upgradeCatalog !== undefined) {
      fields.push(`upgrade_catalog = $${i++}::jsonb`);
      values.push(JSON.stringify(Array.isArray(patch.upgradeCatalog) ? patch.upgradeCatalog : []));
    }
    if (patch.lifecycleTriggers !== undefined) {
      fields.push(`lifecycle_triggers = $${i++}::jsonb`);
      values.push(JSON.stringify(Array.isArray(patch.lifecycleTriggers) ? patch.lifecycleTriggers : []));
    }
    if (!fields.length) return this.getWorkspace(workspaceId);
    values.push(workspaceId);
    try {
      const res = await this.pool.query(
        `UPDATE workspaces SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i} RETURNING *`,
        values
      );
      return mapWorkspace(res.rows[0], this.secretBox);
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

  async listCustomersPaginated(workspaceId, { page = 1, limit = 50, search = '', tier = '' } = {}) {
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;
    const clauses = ['workspace_id = $1'];
    const params = [workspaceId];
    let i = 2;

    const cleanTier = String(tier || '').trim();
    if (cleanTier && cleanTier.toLowerCase() !== 'all') {
      clauses.push(`LOWER(tier) = LOWER($${i++})`);
      params.push(cleanTier);
    }
    const cleanSearch = String(search || '').trim();
    if (cleanSearch) {
      clauses.push(
        `(contact_name ILIKE $${i} OR contact_email ILIKE $${i} OR company_name ILIKE $${i} OR member_code ILIKE $${i} OR phone ILIKE $${i})`
      );
      params.push(`%${cleanSearch}%`);
      i += 1;
    }
    const whereSql = clauses.join(' AND ');
    const countRes = await this.pool.query(`SELECT COUNT(*)::int AS total FROM customer_accounts WHERE ${whereSql}`, params);
    const total = Number(countRes.rows[0]?.total || 0);
    const dataRes = await this.pool.query(
      `SELECT * FROM customer_accounts WHERE ${whereSql} ORDER BY created_at ASC LIMIT $${i++} OFFSET $${i}`,
      [...params, safeLimit, offset]
    );
    return {
      items: dataRes.rows.map(mapCustomer),
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    };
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

  async findCustomerByMemberCode(workspaceId, memberCode) {
    const res = await this.pool.query(
      'SELECT * FROM customer_accounts WHERE workspace_id = $1 AND UPPER(member_code) = UPPER($2) LIMIT 1',
      [workspaceId, String(memberCode || '').trim()]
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
    try {
      const res = await this.pool.query(
        `INSERT INTO customer_accounts
         (id, workspace_id, member_code, company_name, contact_name, contact_email, phone, tier, tags, crm_external_id,
          stripe_customer_id, acv_cents, renewal_date, renewal_target_cents, annual_cap_cents, credits_earned_cents,
          points_balance, lifetime_points, reference_eligible, reference_cooldown_days, referred_by_customer_id,
          referral_rewarded_at, last_invited_at, magic_token)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
         RETURNING *`,
        [
          createId('cust'),
          data.workspaceId,
          String(data.memberCode || createMemberCode()).trim().toUpperCase(),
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
          data.referredByCustomerId || null,
          data.referralRewardedAt || null,
          data.lastInvitedAt || null,
          createMagicToken()
        ]
      );
      return mapCustomer(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const dup = new Error('A member with this email already exists in your club.');
        dup.status = 409;
        dup.code = 'CUSTOMER_EMAIL_EXISTS';
        throw dup;
      }
      throw err;
    }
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
      referredByCustomerId: 'referred_by_customer_id',
      referralRewardedAt: 'referral_rewarded_at',
      lastInvitedAt: 'last_invited_at',
      magicToken: 'magic_token'
    };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(k === 'contactEmail' ? String(patch[k]).trim().toLowerCase() : patch[k]);
      }
    }
    if (patch.tags !== undefined) {
      fields.push(`tags = $${i++}::jsonb`);
      values.push(JSON.stringify(Array.isArray(patch.tags) ? patch.tags : []));
    }
    if (!fields.length) return this.getCustomer(workspaceId, customerId);
    values.push(customerId, workspaceId);
    try {
      const res = await this.pool.query(
        `UPDATE customer_accounts SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
        values
      );
      return mapCustomer(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const dup = new Error('Another club member already uses that email.');
        dup.status = 409;
        dup.code = 'CUSTOMER_EMAIL_EXISTS';
        throw dup;
      }
      throw err;
    }
  }

  async deleteCustomer(workspaceId, customerId) {
    const res = await this.pool.query('DELETE FROM customer_accounts WHERE id = $1 AND workspace_id = $2', [customerId, workspaceId]);
    return res.rowCount > 0;
  }

  async deductCustomerPointsAtomic(workspaceId, customerId, points) {
    const res = await this.pool.query(
      `UPDATE customer_accounts
       SET points_balance = points_balance - $1, updated_at = NOW()
       WHERE id = $2 AND workspace_id = $3 AND points_balance >= $1
       RETURNING *`,
      [Number(points), customerId, workspaceId]
    );
    return mapCustomer(res.rows[0]);
  }

  async claimReferralRewardAtomic(workspaceId, referredCustomerId) {
    const res = await this.pool.query(
      `UPDATE customer_accounts
       SET referral_rewarded_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND workspace_id = $2 AND referred_by_customer_id IS NOT NULL AND referral_rewarded_at IS NULL
       RETURNING *`,
      [referredCustomerId, workspaceId]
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
      rewardAmountCents: 'reward_amount_cents',
      rewardLabel: 'reward_label',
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
    if (patch.payload !== undefined) {
      fields.push(`payload = $${i++}::jsonb`);
      values.push(JSON.stringify(patch.payload));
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
      `SELECT i.*, c.contact_name AS customer_name, c.company_name AS customer_company, c.member_code AS customer_member_code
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
      customerCompany: r.customer_company,
      customerMemberCode: r.customer_member_code || ''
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
      redeemedAt: 'redeemed_at',
      expiryReminderSentAt: 'expiry_reminder_sent_at',
      attributedRevenueCents: 'attributed_revenue_cents'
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
       SET remaining_cents = $1, status = $2, order_ref = $3, invoice_ref = $4, redeemed_at = $5, redemption_history = $6::jsonb,
           attributed_revenue_cents = COALESCE($7, attributed_revenue_cents)
       WHERE id = $8 AND workspace_id = $9 AND remaining_cents = $10 AND status IN ('issued', 'partially_redeemed')
       RETURNING *`,
      [
        patch.remainingCents,
        patch.status,
        patch.orderRef || '',
        patch.invoiceRef || '',
        patch.redeemedAt || null,
        JSON.stringify(patch.redemptionHistory || []),
        patch.attributedRevenueCents !== undefined ? Number(patch.attributedRevenueCents) : null,
        instrumentId,
        workspaceId,
        expectedRemainingCents
      ]
    );
    return mapInstrument(res.rows[0]);
  }

  async undoInstrumentRedemptionAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const res = await this.pool.query(
      `UPDATE reward_instruments
       SET remaining_cents = $1, status = $2, redeemed_at = $3, redemption_history = $4::jsonb
       WHERE id = $5 AND workspace_id = $6 AND remaining_cents = $7 AND status IN ('redeemed', 'partially_redeemed')
       RETURNING *`,
      [
        patch.remainingCents,
        patch.status,
        patch.redeemedAt || null,
        JSON.stringify(patch.redemptionHistory || []),
        instrumentId,
        workspaceId,
        expectedRemainingCents
      ]
    );
    return mapInstrument(res.rows[0]);
  }

  async revokeInstrumentAtomic(workspaceId, instrumentId, expectedRemainingCents, patch) {
    const res = await this.pool.query(
      `UPDATE reward_instruments
       SET status = $1, remaining_cents = $2, memo = $3
       WHERE id = $4 AND workspace_id = $5 AND remaining_cents = $6 AND status IN ('issued', 'partially_redeemed', 'expired')
       RETURNING *`,
      [
        patch.status || 'revoked',
        patch.remainingCents ?? 0,
        patch.memo || '',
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
       (id, workspace_id, customer_id, submission_id, asset_category, status, title, caption, file_name, mime_type, data_url, external_url, usage_rights_granted, tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb)
       RETURNING *`,
      [
        createId('ast'),
        data.workspaceId,
        data.customerId,
        data.submissionId || null,
        data.assetCategory || 'freeform',
        data.status || 'approved',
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

  async getCustomerAsset(workspaceId, assetId) {
    const res = await this.pool.query('SELECT * FROM customer_assets WHERE id = $1 AND workspace_id = $2 LIMIT 1', [assetId, workspaceId]);
    return mapCustomerAsset(res.rows[0]);
  }

  async listCustomerAssets(workspaceId, { customerId = null, category = null, includePending = false } = {}) {
    const res = await this.pool.query(
      `SELECT a.*, c.contact_name AS customer_name, c.company_name AS customer_company
       FROM customer_assets a
       JOIN customer_accounts c ON c.id = a.customer_id
       WHERE a.workspace_id = $1
         AND ($2::text IS NULL OR a.customer_id = $2)
         AND ($3::text IS NULL OR a.asset_category = $3)
         AND ($4::boolean = TRUE OR a.status NOT IN ('rejected', 'hidden'))
       ORDER BY a.created_at DESC`,
      [workspaceId, customerId, category, Boolean(includePending)]
    );
    return res.rows.map((r) => ({
      ...mapCustomerAsset(r),
      customerName: r.customer_name,
      customerCompany: r.customer_company
    }));
  }

  async deleteCustomerAsset(workspaceId, assetId) {
    const res = await this.pool.query('DELETE FROM customer_assets WHERE id = $1 AND workspace_id = $2', [assetId, workspaceId]);
    return res.rowCount > 0;
  }

  async deleteCustomerAssetsBySubmission(workspaceId, submissionId) {
    const res = await this.pool.query('DELETE FROM customer_assets WHERE workspace_id = $1 AND submission_id = $2', [
      workspaceId,
      submissionId
    ]);
    return res.rowCount || 0;
  }

  async updateCustomerAssetsStatusBySubmission(workspaceId, submissionId, status) {
    const res = await this.pool.query('UPDATE customer_assets SET status = $1 WHERE workspace_id = $2 AND submission_id = $3', [
      status,
      workspaceId,
      submissionId
    ]);
    return res.rowCount || 0;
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
      `SELECT * FROM merchant_alerts WHERE workspace_id = $1 ${unreadOnly ? 'AND acknowledged = FALSE' : ''} ORDER BY created_at DESC LIMIT 200`,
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
        headline, quote, metrics_highlight, image_url, ftc_disclosed, published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (submission_id) DO UPDATE SET published = EXCLUDED.published, image_url = COALESCE(NULLIF(EXCLUDED.image_url, ''), proof_assets.image_url)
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
        data.imageUrl || '',
        Boolean(data.ftcDisclosed),
        data.published !== undefined ? Boolean(data.published) : true
      ]
    );
    return mapProofAsset(res.rows[0]);
  }

  async updateProofAsset(workspaceId, proofId, patch) {
    const fields = [];
    const values = [];
    let i = 1;
    if (patch.published !== undefined) {
      fields.push(`published = $${i++}`);
      values.push(Boolean(patch.published));
    }
    if (patch.imageUrl !== undefined) {
      fields.push(`image_url = $${i++}`);
      values.push(patch.imageUrl);
    }
    if (!fields.length) return null;
    values.push(proofId, workspaceId);
    const res = await this.pool.query(
      `UPDATE proof_assets SET ${fields.join(', ')} WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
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
      if (data.submissionId) {
        const existing = await client.query(
          'SELECT * FROM reference_calls WHERE workspace_id = $1 AND submission_id = $2 LIMIT 1',
          [data.workspaceId, data.submissionId]
        );
        if (existing.rows[0]) {
          await client.query('COMMIT');
          return mapReferenceCall(existing.rows[0]);
        }
      }
      const res = await client.query(
        `INSERT INTO reference_calls (id, workspace_id, customer_id, submission_id, prospect_company, influenced_arr_cents, notes, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          createId('ref'),
          data.workspaceId,
          data.customerId,
          data.submissionId || null,
          data.prospectCompany,
          Number(data.influencedArrCents || 0),
          data.notes || '',
          completedAt
        ]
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

  async listRoutingDeliveries(workspaceId, limit = 100) {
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

  async recordShopifyEventIfNew(webhookId, workspaceId, topic) {
    const res = await this.pool.query(
      'INSERT INTO shopify_events (webhook_id, workspace_id, topic) VALUES ($1, $2, $3) ON CONFLICT (webhook_id) DO NOTHING RETURNING webhook_id',
      [webhookId, workspaceId, topic]
    );
    return res.rowCount > 0;
  }

  async createAccountContact(data) {
    const email = String(data.email || '').trim().toLowerCase();
    const role = ['champion', 'executive', 'finance_ap', 'technical'].includes(data.contactRole) ? data.contactRole : 'champion';
    try {
      const res = await this.pool.query(
        `INSERT INTO account_contacts (id, workspace_id, customer_id, name, email, title, contact_role, phone, magic_token)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
          createId('cnt'),
          data.workspaceId,
          data.customerId,
          String(data.name || '').trim().slice(0, 80),
          email,
          String(data.title || '').trim().slice(0, 80),
          role,
          String(data.phone || '').trim().slice(0, 32),
          createMagicToken()
        ]
      );
      return mapAccountContact(res.rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        const dup = new Error('A stakeholder with this email is already attached to this company account.');
        dup.status = 409;
        dup.code = 'CONTACT_EMAIL_EXISTS';
        throw dup;
      }
      throw err;
    }
  }

  async listAccountContacts(workspaceId, { customerId = null } = {}) {
    const res = await this.pool.query(
      `SELECT * FROM account_contacts
       WHERE workspace_id = $1 AND ($2::text IS NULL OR customer_id = $2)
       ORDER BY created_at ASC`,
      [workspaceId, customerId]
    );
    return res.rows.map(mapAccountContact);
  }

  async findAccountContactByMagicToken(token) {
    const res = await this.pool.query('SELECT * FROM account_contacts WHERE magic_token = $1 LIMIT 1', [
      String(token || '').trim()
    ]);
    return mapAccountContact(res.rows[0]);
  }

  async deleteAccountContact(workspaceId, customerId, contactId) {
    const res = await this.pool.query(
      'DELETE FROM account_contacts WHERE id = $1 AND workspace_id = $2 AND customer_id = $3',
      [contactId, workspaceId, customerId]
    );
    return res.rowCount > 0;
  }

  async createRenewalOffer(data) {
    const terms =
      Array.isArray(data.multiYearTerms) && data.multiYearTerms.length > 0
        ? data.multiYearTerms
        : getDefaultMultiYearTerms();
    const res = await this.pool.query(
      `INSERT INTO renewal_offers
       (id, workspace_id, customer_id, offer_token, title, renewal_date, contract_value_cents, max_discount_cents,
        required_activities, selected_bounty_ids, multi_year_terms, selected_term_years, personal_note, status, expires_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        createId('ofr'),
        data.workspaceId,
        data.customerId,
        createOfferToken(),
        String(data.title || 'Earned Renewal Credit Offer').slice(0, 120),
        String(data.renewalDate || '').slice(0, 20),
        Math.max(0, Math.round(Number(data.contractValueCents || 0))),
        Math.max(0, Math.round(Number(data.maxDiscountCents || 0))),
        Math.max(1, Math.min(10, Math.round(Number(data.requiredActivities || 2)))),
        JSON.stringify(Array.isArray(data.selectedBountyIds) ? data.selectedBountyIds.slice(0, 12) : []),
        JSON.stringify(terms),
        Math.max(1, Math.min(5, Math.round(Number(data.selectedTermYears || 1)))),
        String(data.personalNote || '').slice(0, 800),
        data.status || 'active',
        data.expiresAt || null,
        String(data.createdBy || 'Owner').slice(0, 80)
      ]
    );
    return mapRenewalOffer(res.rows[0]);
  }

  async listRenewalOffers(workspaceId, { customerId = null } = {}) {
    const res = await this.pool.query(
      `SELECT o.*, c.company_name AS customer_company, c.contact_name AS customer_contact, c.contact_email AS customer_email
       FROM renewal_offers o
       JOIN customer_accounts c ON c.id = o.customer_id
       WHERE o.workspace_id = $1 AND ($2::text IS NULL OR o.customer_id = $2)
       ORDER BY o.created_at DESC`,
      [workspaceId, customerId]
    );
    return res.rows.map((r) => ({
      ...mapRenewalOffer(r),
      customerCompany: r.customer_company,
      customerContact: r.customer_contact,
      customerEmail: r.customer_email
    }));
  }

  async getRenewalOffer(workspaceId, offerId) {
    const res = await this.pool.query('SELECT * FROM renewal_offers WHERE id = $1 AND workspace_id = $2 LIMIT 1', [
      offerId,
      workspaceId
    ]);
    return mapRenewalOffer(res.rows[0]);
  }

  async findRenewalOfferByToken(offerToken) {
    const res = await this.pool.query('SELECT * FROM renewal_offers WHERE offer_token = $1 LIMIT 1', [
      String(offerToken || '').trim()
    ]);
    return mapRenewalOffer(res.rows[0]);
  }

  async updateRenewalOffer(workspaceId, offerId, patch) {
    const mapping = {
      title: 'title',
      renewalDate: 'renewal_date',
      contractValueCents: 'contract_value_cents',
      maxDiscountCents: 'max_discount_cents',
      requiredActivities: 'required_activities',
      selectedTermYears: 'selected_term_years',
      personalNote: 'personal_note',
      status: 'status',
      expiresAt: 'expires_at',
      viewedAt: 'viewed_at'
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
    if (patch.selectedBountyIds !== undefined) {
      fields.push(`selected_bounty_ids = $${i++}::jsonb`);
      values.push(JSON.stringify(patch.selectedBountyIds));
    }
    if (patch.multiYearTerms !== undefined) {
      fields.push(`multi_year_terms = $${i++}::jsonb`);
      values.push(JSON.stringify(patch.multiYearTerms));
    }
    if (!fields.length) return this.getRenewalOffer(workspaceId, offerId);
    values.push(offerId, workspaceId);
    const res = await this.pool.query(
      `UPDATE renewal_offers SET ${fields.join(', ')} WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapRenewalOffer(res.rows[0]);
  }

  async deleteRenewalOffer(workspaceId, offerId) {
    const res = await this.pool.query('DELETE FROM renewal_offers WHERE id = $1 AND workspace_id = $2', [offerId, workspaceId]);
    return res.rowCount > 0;
  }

  async createUpgradeClaim(data) {
    const res = await this.pool.query(
      `INSERT INTO upgrade_claims
       (id, workspace_id, customer_id, upgrade_id, title, category, credit_cost_cents, retail_value_cents, requested_by, status, fulfillment_note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        createId('upg'),
        data.workspaceId,
        data.customerId,
        String(data.upgradeId || '').slice(0, 64),
        String(data.title || '').slice(0, 120),
        String(data.category || 'seats').slice(0, 32),
        Math.max(0, Math.round(Number(data.creditCostCents || 0))),
        Math.max(0, Math.round(Number(data.retailValueCents || 0))),
        String(data.requestedBy || '').slice(0, 100),
        data.status || 'requested',
        String(data.fulfillmentNote || '').slice(0, 400)
      ]
    );
    return mapUpgradeClaim(res.rows[0]);
  }

  async listUpgradeClaims(workspaceId, { customerId = null } = {}) {
    const res = await this.pool.query(
      `SELECT u.*, c.company_name AS customer_company, c.contact_name AS customer_contact
       FROM upgrade_claims u
       JOIN customer_accounts c ON c.id = u.customer_id
       WHERE u.workspace_id = $1 AND ($2::text IS NULL OR u.customer_id = $2)
       ORDER BY u.created_at DESC`,
      [workspaceId, customerId]
    );
    return res.rows.map((r) => ({
      ...mapUpgradeClaim(r),
      customerCompany: r.customer_company,
      customerContact: r.customer_contact
    }));
  }

  async updateUpgradeClaim(workspaceId, claimId, patch) {
    const mapping = { status: 'status', fulfillmentNote: 'fulfillment_note', fulfilledAt: 'fulfilled_at' };
    const fields = [];
    const values = [];
    let i = 1;
    for (const [k, col] of Object.entries(mapping)) {
      if (patch[k] !== undefined) {
        fields.push(`${col} = $${i++}`);
        values.push(patch[k]);
      }
    }
    if (!fields.length) return null;
    values.push(claimId, workspaceId);
    const res = await this.pool.query(
      `UPDATE upgrade_claims SET ${fields.join(', ')} WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapUpgradeClaim(res.rows[0]);
  }

  async createVocFeedback(data) {
    const nps = data.npsScore === null || data.npsScore === undefined || data.npsScore === '' ? null : Math.max(0, Math.min(10, Math.round(Number(data.npsScore))));
    const inferredSentiment =
      data.sentiment || (nps === null ? 'passive' : nps >= 9 ? 'promoter' : nps >= 7 ? 'passive' : 'detractor');
    const res = await this.pool.query(
      `INSERT INTO voc_feedback
       (id, workspace_id, customer_id, submission_id, contact_name, contact_email, nps_score, sentiment, theme, urgency,
        title, body, arr_impact_cents, status, internal_owner_note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [
        createId('voc'),
        data.workspaceId,
        data.customerId,
        data.submissionId || null,
        String(data.contactName || '').slice(0, 80),
        String(data.contactEmail || '').toLowerCase().slice(0, 120),
        nps,
        inferredSentiment,
        String(data.theme || 'product_gap').slice(0, 40),
        String(data.urgency || (inferredSentiment === 'detractor' ? 'renewal_risk' : 'medium')).slice(0, 32),
        String(data.title || 'Customer Feedback').slice(0, 140),
        String(data.body || '').slice(0, 2000),
        Math.max(0, Math.round(Number(data.arrImpactCents || 0))),
        data.status || 'new',
        String(data.internalOwnerNote || '').slice(0, 600)
      ]
    );
    return mapVocFeedback(res.rows[0]);
  }

  async listVocFeedback(workspaceId, { customerId = null, theme = null, status = null, sentiment = null } = {}) {
    const res = await this.pool.query(
      `SELECT v.*, c.company_name AS customer_company, c.acv_cents AS customer_acv_cents
       FROM voc_feedback v
       JOIN customer_accounts c ON c.id = v.customer_id
       WHERE v.workspace_id = $1
         AND ($2::text IS NULL OR v.customer_id = $2)
         AND ($3::text IS NULL OR $3 = 'all' OR v.theme = $3)
         AND ($4::text IS NULL OR $4 = 'all' OR v.status = $4)
         AND ($5::text IS NULL OR $5 = 'all' OR v.sentiment = $5)
       ORDER BY v.created_at DESC`,
      [workspaceId, customerId, theme, status, sentiment]
    );
    return res.rows.map((r) => ({
      ...mapVocFeedback(r),
      customerCompany: r.customer_company,
      customerAcvCents: Number(r.customer_acv_cents || r.arr_impact_cents || 0)
    }));
  }

  async getVocFeedback(workspaceId, vocId) {
    const res = await this.pool.query('SELECT * FROM voc_feedback WHERE id = $1 AND workspace_id = $2 LIMIT 1', [vocId, workspaceId]);
    return mapVocFeedback(res.rows[0]);
  }

  async updateVocFeedback(workspaceId, vocId, patch) {
    const mapping = {
      status: 'status',
      theme: 'theme',
      urgency: 'urgency',
      sentiment: 'sentiment',
      internalOwnerNote: 'internal_owner_note'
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
    if (!fields.length) return this.getVocFeedback(workspaceId, vocId);
    values.push(vocId, workspaceId);
    const res = await this.pool.query(
      `UPDATE voc_feedback SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${i++} AND workspace_id = $${i} RETURNING *`,
      values
    );
    return mapVocFeedback(res.rows[0]);
  }

  async deleteVocFeedback(workspaceId, vocId) {
    const res = await this.pool.query('DELETE FROM voc_feedback WHERE id = $1 AND workspace_id = $2', [vocId, workspaceId]);
    return res.rowCount > 0;
  }
}

export function createStore(databaseUrl = process.env.DATABASE_URL, options = {}) {
  const secretBox = createSecretBox({
    encryptionKey: options.secretsEncryptionKey || process.env.SECRETS_ENCRYPTION_KEY || '',
    fallbackSeed: options.jwtSecret || process.env.JWT_SECRET || ''
  });
  if (databaseUrl && databaseUrl.trim()) {
    return new PostgresStore(databaseUrl.trim(), secretBox);
  }
  return new MemoryStore(secretBox);
}
