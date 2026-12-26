import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express from 'express';
import { isPaidPlan, sanitizeWorkspace } from '../data/plans.js';
import { normalizeBusinessType } from '../data/templates.js';
import { assertSafeOutboundUrl } from '../services/ssrfGuard.js';
import { requireRole } from '../middleware/auth.js';

const VALID_BIZ_TYPES = new Set(['saas', 'agencies', 'b2b_services', 'brick_and_mortar', 'ecommerce_dtc', 'smb_services']);
const VALID_FREEFORM_RAILS = new Set(['credit_note', 'stripe_credit', 'renewal_discount', 'usage_webhook', 'custom_reward', 'store_voucher', 'shopify_discount']);
const VALID_UPGRADE_CATS = new Set(['seats', 'usage', 'addon', 'tier_upgrade', 'services']);
const SAFE_LOGO_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,350000}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,38}[a-z0-9]$/;
const RESERVED_SLUGS = new Set([
  'api',
  'health',
  'portal',
  'join',
  'offer',
  'brand',
  'login',
  'signup',
  'settings',
  'admin',
  'assets',
  'static',
  'pricing',
  'club'
]);
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,12}$/i;
const TESTABLE_WEBHOOKS = new Set(['slackSalesWebhook', 'slackProductWebhook', 'usageCreditWebhook', 'crmWebhookUrl', 'aparWebhookUrl']);

export function createSettingsRouter({
  config,
  store,
  requireAuth,
  lookupFn,
  fulfillmentService,
  shopifyService,
  dnsResolvers = null
}) {
  const router = express.Router();
  const resolveCname = dnsResolvers?.resolveCname || ((host) => dns.resolveCname(host));
  const resolveTxt = dnsResolvers?.resolveTxt || ((host) => dns.resolveTxt(host));
  const expectedCnameTarget = (config?.customDomainCnameTarget || 'portal.sharedterm.com').toLowerCase();

  const buildDnsInstructions = (workspace) =>
    workspace.customDomain
      ? {
          customDomain: workspace.customDomain,
          verified: Boolean(workspace.customDomainVerified),
          expectedCname: expectedCnameTarget,
          expectedTxtHost: `_sharedterm.${workspace.customDomain}`,
          expectedTxtValue: `sharedterm-verify=${workspace.customDomainVerifyToken || ''}`,
          legacyTxtHost: `_vouchdrop.${workspace.customDomain}`,
          legacyTxtValue: `vouchdrop-verify=${workspace.customDomainVerifyToken || ''}`
        }
      : null;

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.auth.workspace.id);
      const paid = isPaidPlan(workspace.plan);
      return res.json({
        workspace: sanitizeWorkspace(workspace),
        dnsInstructions: buildDnsInstructions(workspace),
        entitlements: {
          paid,
          storeLogoEnabled: paid,
          whiteLabelEnabled: paid,
          customDomainEnabled: paid,
          shopifySyncEnabled: paid,
          webhooksEnabled: paid
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const { workspace: currentWs } = req.auth;
      const paid = isPaidPlan(currentWs.plan);
      const patch = {};

      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Company name must be 2 to 80 characters.' });
        patch.name = name;
      }

      if (req.body?.clubTitle !== undefined) {
        patch.clubTitle = String(req.body.clubTitle || '').trim().slice(0, 80);
      }

      if (req.body?.slug !== undefined) {
        const slug = String(req.body.slug).trim().toLowerCase();
        if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) {
          return res.status(400).json({ error: 'Portal URL slug must be 4 to 40 lowercase letters, numbers, or hyphens (and not a reserved path).' });
        }
        patch.slug = slug;
      }

      if (req.body?.businessType !== undefined && VALID_BIZ_TYPES.has(req.body.businessType)) {
        patch.businessType = normalizeBusinessType(req.body.businessType);
      }

      if (req.body?.brandColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(req.body.brandColor)) {
        patch.brandColor = req.body.brandColor;
      }

      // Paid-plan white-label, company logo, custom brand URL, and outbound webhooks
      const incomingLogo = req.body?.logoUrl !== undefined ? String(req.body.logoUrl || '').trim() : undefined;
      const incomingDomain =
        req.body?.customDomain !== undefined
          ? String(req.body.customDomain || '')
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/\/.*$/, '')
          : undefined;
      const incomingShopify =
        req.body?.shopifyStoreDomain !== undefined
          ? String(req.body.shopifyStoreDomain || '')
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/\/.*$/, '')
          : undefined;
      const incomingShopifyToken =
        req.body?.shopifyAdminToken !== undefined && req.body.shopifyAdminToken !== '••••••••'
          ? String(req.body.shopifyAdminToken || '').trim()
          : undefined;
      const incomingShopifyWebhookSecret =
        req.body?.shopifyWebhookSecret !== undefined && req.body.shopifyWebhookSecret !== '••••••••'
          ? String(req.body.shopifyWebhookSecret || '').trim()
          : undefined;

      const wantsPaidBranding =
        (incomingLogo !== undefined && incomingLogo !== '' && incomingLogo !== currentWs.logoUrl) ||
        (req.body?.whiteLabelEnabled === true && !currentWs.whiteLabelEnabled) ||
        (incomingDomain !== undefined && incomingDomain !== '' && incomingDomain !== currentWs.customDomain);

      if (wantsPaidBranding && !paid) {
        return res.status(403).json({
          error: 'Company Logo, full White-Label, and Custom Brand URLs are included on any paid plan starting with Starter Pilot ($19/mo annual).',
          code: 'PAID_PLAN_REQUIRED'
        });
      }

      const wantsShopify =
        (incomingShopify !== undefined && incomingShopify !== '' && incomingShopify !== currentWs.shopifyStoreDomain) ||
        (incomingShopifyToken !== undefined && incomingShopifyToken !== '') ||
        (incomingShopifyWebhookSecret !== undefined && incomingShopifyWebhookSecret !== '');
      if (wantsShopify && !paid) {
        return res.status(403).json({
          error: 'Live Shopify sync unlocks on any paid plan.',
          code: 'PAID_PLAN_REQUIRED'
        });
      }

      if (incomingLogo !== undefined) {
        if (!incomingLogo) {
          patch.logoUrl = '';
        } else if (SAFE_LOGO_DATA_RE.test(incomingLogo)) {
          patch.logoUrl = incomingLogo;
        } else {
          try {
            const parsed = new URL(incomingLogo);
            if (parsed.protocol !== 'https:') throw new Error('Logo URL must use https://');
            patch.logoUrl = incomingLogo.slice(0, 500);
          } catch {
            return res.status(400).json({ error: 'Company logo must be an https:// image URL or uploaded PNG/JPG/WebP image (max 250KB).' });
          }
        }
      }

      if (req.body?.whiteLabelEnabled !== undefined) {
        patch.whiteLabelEnabled = paid ? Boolean(req.body.whiteLabelEnabled) : false;
      }

      if (incomingDomain !== undefined) {
        if (!incomingDomain) {
          patch.customDomain = '';
          patch.customDomainVerified = false;
        } else {
          if (
            !DOMAIN_RE.test(incomingDomain) ||
            incomingDomain === 'sharedterm.com' ||
            incomingDomain.endsWith('.sharedterm.com') ||
            incomingDomain === 'earndown.com' ||
            incomingDomain.endsWith('.earndown.com') ||
            incomingDomain === 'vouchdrop.com' ||
            incomingDomain.endsWith('.vouchdrop.com') ||
            incomingDomain === 'localhost' ||
            incomingDomain.endsWith('.localhost')
          ) {
            return res.status(400).json({
              error: 'Enter a valid custom brand domain you own (like portal.yourcompany.com).',
              code: 'INVALID_CUSTOM_DOMAIN'
            });
          }
          patch.customDomain = incomingDomain;
          if (incomingDomain !== currentWs.customDomain) {
            patch.customDomainVerified = false;
            patch.customDomainVerifyToken = crypto.randomBytes(12).toString('hex');
          } else if (!currentWs.customDomainVerifyToken) {
            patch.customDomainVerifyToken = crypto.randomBytes(12).toString('hex');
          }
        }
      }

      if (req.body?.pointsLabel !== undefined) {
        const lbl = String(req.body.pointsLabel || '').trim();
        if (lbl.length < 2 || lbl.length > 32) return res.status(400).json({ error: 'Credits label must be 2 to 32 characters.' });
        patch.pointsLabel = lbl;
      }
      if (req.body?.pointsPerDollar !== undefined) {
        patch.pointsPerDollar = Math.max(1, Math.min(1000, Number(req.body.pointsPerDollar) || 1));
      }
      if (req.body?.defaultDiscountPct !== undefined) {
        patch.defaultDiscountPct = Math.max(1, Math.min(50, Number(req.body.defaultDiscountPct) || 10));
      }
      if (req.body?.defaultAnnualCapPct !== undefined) {
        patch.defaultAnnualCapPct = Math.max(1, Math.min(50, Number(req.body.defaultAnnualCapPct) || 15));
      }
      if (req.body?.voucherExpiryDays !== undefined) {
        patch.voucherExpiryDays = Math.max(14, Math.min(730, Math.round(Number(req.body.voucherExpiryDays) || 365)));
      }
      if (req.body?.freeformEnabled !== undefined) {
        patch.freeformEnabled = Boolean(req.body.freeformEnabled);
      }
      if (req.body?.freeformRewardDollars !== undefined) {
        patch.freeformRewardCents = Math.max(0, Math.min(1000000, Math.round((Number(req.body.freeformRewardDollars) || 0) * 100)));
      } else if (req.body?.freeformRewardCents !== undefined) {
        patch.freeformRewardCents = Math.max(0, Math.min(1000000, Math.round(Number(req.body.freeformRewardCents) || 0)));
      }
      if (req.body?.freeformRewardRail !== undefined && VALID_FREEFORM_RAILS.has(req.body.freeformRewardRail)) {
        patch.freeformRewardRail = req.body.freeformRewardRail;
      }
      if (req.body?.referralWelcomeDollars !== undefined) {
        patch.referralWelcomeCents = Math.max(0, Math.min(1000000, Math.round((Number(req.body.referralWelcomeDollars) || 0) * 100)));
      }
      if (req.body?.referralReferrerDollars !== undefined) {
        patch.referralReferrerCents = Math.max(0, Math.min(1000000, Math.round((Number(req.body.referralReferrerDollars) || 0) * 100)));
      }
      if (req.body?.referralReferrerPoints !== undefined) {
        patch.referralReferrerPoints = Math.max(0, Math.min(100000, Math.round(Number(req.body.referralReferrerPoints) || 0)));
      }
      if (req.body?.referralAutoReward !== undefined) {
        patch.referralAutoReward = Boolean(req.body.referralAutoReward);
      }
      if (req.body?.tierThresholds && typeof req.body.tierThresholds === 'object') {
        const raw = req.body.tierThresholds;
        patch.tierThresholds = {
          Regular: 0,
          Insider: Math.max(50, Math.round(Number(raw.Insider) || 500)),
          VIP: Math.max(100, Math.round(Number(raw.VIP) || 1500)),
          Ambassador: Math.max(200, Math.round(Number(raw.Ambassador) || 5000))
        };
      }
      if (Array.isArray(req.body?.upgradeCatalog)) {
        patch.upgradeCatalog = req.body.upgradeCatalog
          .slice(0, 20)
          .map((item, idx) => {
            const title = String(item?.title || '').trim().slice(0, 120);
            if (!title) return null;
            const costCents =
              item.creditCostCents !== undefined
                ? Math.max(100, Math.min(5000000, Math.round(Number(item.creditCostCents) || 0)))
                : Math.max(100, Math.min(5000000, Math.round((Number(item.creditCostDollars) || 100) * 100)));
            const retailCents =
              item.retailValueCents !== undefined
                ? Math.max(costCents, Math.min(10000000, Math.round(Number(item.retailValueCents) || costCents)))
                : Math.max(costCents, Math.min(10000000, Math.round((Number(item.retailValueDollars) || costCents / 100) * 100)));
            return {
              id: String(item.id || `upg_${Date.now()}_${idx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48),
              title,
              category: VALID_UPGRADE_CATS.has(item.category) ? item.category : 'seats',
              creditCostCents: costCents,
              retailValueCents: retailCents,
              quantityLabel: String(item.quantityLabel || '').trim().slice(0, 60),
              description: String(item.description || '').trim().slice(0, 300),
              deliveryNote: String(item.deliveryNote || 'Provisioned by Account Ops within 1 business day.').trim().slice(0, 200),
              active: item.active !== false
            };
          })
          .filter(Boolean);
      }

      if (incomingShopify !== undefined) {
        if (incomingShopify && !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(incomingShopify)) {
          return res.status(400).json({ error: 'Shopify store domain must look like yourstore.myshopify.com.' });
        }
        patch.shopifyStoreDomain = incomingShopify;
      }
      if (incomingShopifyToken !== undefined) {
        patch.shopifyAdminToken = incomingShopifyToken.slice(0, 200);
      }
      if (incomingShopifyWebhookSecret !== undefined) {
        patch.shopifyWebhookSecret = incomingShopifyWebhookSecret.slice(0, 200);
      }
      if (req.body?.shopifyMinOrderDollars !== undefined) {
        const minDollars = Math.max(0, Math.min(10000, Number(req.body.shopifyMinOrderDollars) || 0));
        patch.shopifyMinOrderCents = Math.round(minDollars * 100);
      } else if (req.body?.shopifyMinOrderCents !== undefined) {
        patch.shopifyMinOrderCents = Math.max(0, Math.min(1000000, Math.round(Number(req.body.shopifyMinOrderCents) || 0)));
      }
      if (req.body?.shopifyAllowStacking !== undefined) {
        patch.shopifyAllowStacking = Boolean(req.body.shopifyAllowStacking);
      }

      if (req.body?.alertExposureThresholdDollars !== undefined) {
        const dollars = Math.max(50, Number(req.body.alertExposureThresholdDollars) || 1000);
        patch.alertExposureThresholdCents = Math.round(dollars * 100);
      }
      if (req.body?.alertEmail !== undefined) {
        const email = String(req.body.alertEmail || '').trim().toLowerCase();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Alert email must be a valid email address.' });
        }
        patch.alertEmail = email;
      }

      for (const field of ['slackSalesWebhook', 'slackProductWebhook', 'usageCreditWebhook', 'crmWebhookUrl', 'aparWebhookUrl']) {
        if (req.body?.[field] !== undefined) {
          const val = String(req.body[field] || '').trim();
          if (val) {
            if (val !== currentWs[field]) {
              if (!paid) {
                return res.status(403).json({
                  error: 'Outbound Slack, CRM, and finance webhooks unlock on any paid plan.',
                  code: 'PAID_PLAN_REQUIRED'
                });
              }
              await assertSafeOutboundUrl(val, lookupFn);
            }
          }
          patch[field] = val;
        }
      }

      const workspace = await store.updateWorkspace(currentWs.id, patch);
      return res.json({
        workspace: sanitizeWorkspace(workspace),
        dnsInstructions: buildDnsInstructions(workspace)
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  router.post('/verify-domain', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const ws = await store.getWorkspace(req.auth.workspace.id);
      if (!isPaidPlan(ws.plan)) {
        return res.status(403).json({ error: 'Custom brand domain verification requires any paid plan.', code: 'PAID_PLAN_REQUIRED' });
      }
      if (!ws.customDomain) {
        return res.status(400).json({ error: 'Save a custom brand domain first before running DNS verification.' });
      }

      const domain = ws.customDomain.toLowerCase();
      const verifyToken = ws.customDomainVerifyToken || crypto.randomBytes(12).toString('hex');
      if (!ws.customDomainVerifyToken) {
        await store.updateWorkspace(ws.id, { customDomainVerifyToken: verifyToken });
      }
      const expectedTxtHost = `_sharedterm.${domain}`;
      const legacyTxtHost = `_vouchdrop.${domain}`;
      const expectedTxtValue = `sharedterm-verify=${verifyToken}`;
      const legacyTxtValue = `vouchdrop-verify=${verifyToken}`;

      let cnameRecords = [];
      let txtRecords = [];
      try {
        cnameRecords = (await resolveCname(domain)) || [];
      } catch {
        cnameRecords = [];
      }
      try {
        const rawTxt = (await resolveTxt(expectedTxtHost)) || [];
        txtRecords = rawTxt.map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)));
      } catch {
        txtRecords = [];
      }
      if (!txtRecords.length) {
        try {
          const legacyRawTxt = (await resolveTxt(legacyTxtHost)) || [];
          txtRecords = legacyRawTxt.map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)));
        } catch {
          txtRecords = [];
        }
      }

      const validCnames = new Set([expectedCnameTarget, 'portal.sharedterm.com', 'portal.earndown.com', 'clubs.vouchdrop.com']);
      const cnameOk = cnameRecords.some((rec) => validCnames.has(String(rec || '').toLowerCase().replace(/\.$/, '')));
      const txtOk = txtRecords.some((rec) => {
        const trimmed = String(rec || '').trim();
        return trimmed === expectedTxtValue || trimmed === legacyTxtValue;
      });
      const verified = Boolean(cnameOk || txtOk);

      const updated = await store.updateWorkspace(ws.id, { customDomainVerified: verified });
      return res.json({
        verified,
        customDomain: domain,
        expectedCname: expectedCnameTarget,
        expectedTxtHost,
        expectedTxtValue,
        foundRecords: { cname: cnameRecords, txt: txtRecords },
        workspace: sanitizeWorkspace(updated),
        message: verified
          ? `Verified! ${domain} is now live for your customer portals, renewal offers, and Proof Wall embed.`
          : `DNS record not detected yet. Add a CNAME pointing ${domain} to ${expectedCnameTarget} (or TXT ${expectedTxtHost} = ${expectedTxtValue}) and re-check.`
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/test-webhook', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const ws = await store.getWorkspace(req.auth.workspace.id);
      if (!isPaidPlan(ws.plan)) {
        return res.status(403).json({ error: 'Webhook diagnostics require any paid plan.', code: 'PAID_PLAN_REQUIRED' });
      }
      const field = String(req.body?.field || req.body?.target || '').trim();
      if (!TESTABLE_WEBHOOKS.has(field)) {
        return res.status(400).json({ error: 'Select a valid webhook destination to test.' });
      }
      const url = ws[field];
      if (!url) {
        return res.status(400).json({ error: `Save a ${field} URL first before sending a test ping.` });
      }
      const delivery = await fulfillmentService.dispatchSafeWebhook({
        workspace: ws,
        submissionId: null,
        url,
        channel: 'webhook_test',
        targetLabel: `Test Ping (${field})`,
        signWithSecret: ws.usageWebhookSecret,
        payloadObj: {
          event: 'sharedterm.webhook.test',
          workspaceId: ws.id,
          workspaceName: ws.name,
          field,
          sentAt: new Date().toISOString()
        }
      });
      return res.json({
        ok: delivery.status === 'delivered',
        delivery
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/test-shopify', requireAuth, requireRole('owner'), async (req, res, next) => {
    try {
      const ws = await store.getWorkspace(req.auth.workspace.id);
      if (!isPaidPlan(ws.plan)) {
        return res.status(403).json({ error: 'Shopify connection testing requires any paid plan.', code: 'PAID_PLAN_REQUIRED' });
      }
      const result = await shopifyService.testShopifyConnection(ws);
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
