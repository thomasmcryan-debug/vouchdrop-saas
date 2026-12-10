import express from 'express';
import { isPaidPlan, sanitizeWorkspace } from '../data/plans.js';
import { assertSafeOutboundUrl } from '../services/ssrfGuard.js';

const VALID_BIZ_TYPES = new Set(['brick_and_mortar', 'smb_services', 'saas']);
const SAFE_LOGO_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,350000}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,38}[a-z0-9]$/;
const RESERVED_SLUGS = new Set([
  'api',
  'health',
  'portal',
  'join',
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

export function createSettingsRouter({ store, requireAuth, lookupFn }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.auth.workspace.id);
      const paid = isPaidPlan(workspace.plan);
      return res.json({
        workspace: sanitizeWorkspace(workspace),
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

  router.patch('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace: currentWs } = req.auth;
      const paid = isPaidPlan(currentWs.plan);
      const patch = {};

      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Business name must be 2 to 80 characters.' });
        patch.name = name;
      }

      if (req.body?.slug !== undefined) {
        const slug = String(req.body.slug).trim().toLowerCase();
        if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) {
          return res.status(400).json({ error: 'Brand URL slug must be 4 to 40 lowercase letters, numbers, or hyphens (and not a reserved path).' });
        }
        patch.slug = slug;
      }

      if (req.body?.businessType !== undefined && VALID_BIZ_TYPES.has(req.body.businessType)) {
        patch.businessType = req.body.businessType;
      }

      if (req.body?.brandColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(req.body.brandColor)) {
        patch.brandColor = req.body.brandColor;
      }

      // Paid-plan white-label, store logo, custom brand URL, Shopify sync, and outbound webhooks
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

      const wantsPaidBranding =
        (incomingLogo !== undefined && incomingLogo !== '' && incomingLogo !== currentWs.logoUrl) ||
        (req.body?.whiteLabelEnabled === true && !currentWs.whiteLabelEnabled) ||
        (incomingDomain !== undefined && incomingDomain !== '' && incomingDomain !== currentWs.customDomain);

      if (wantsPaidBranding && !paid) {
        return res.status(403).json({
          error: 'Store Logo, full White-Label, and Custom Brand URLs are included on any paid plan (Local & SMB, Growth, or Scale).',
          code: 'PAID_PLAN_REQUIRED'
        });
      }

      const wantsShopify =
        (incomingShopify !== undefined && incomingShopify !== '' && incomingShopify !== currentWs.shopifyStoreDomain) ||
        (incomingShopifyToken !== undefined && incomingShopifyToken !== '');
      if (wantsShopify && !paid) {
        return res.status(403).json({
          error: 'Live Shopify Admin sync unlocks on any paid plan (Local & SMB, Growth, or Scale).',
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
            return res.status(400).json({ error: 'Store logo must be an https:// image URL or uploaded PNG/JPG/WebP image (max 250KB).' });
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
            incomingDomain === 'vouchdrop.com' ||
            incomingDomain.endsWith('.vouchdrop.com') ||
            incomingDomain === 'localhost' ||
            incomingDomain.endsWith('.localhost')
          ) {
            return res.status(400).json({
              error: 'Enter a valid custom brand domain you own (like club.yourbrand.com).',
              code: 'INVALID_CUSTOM_DOMAIN'
            });
          }
          patch.customDomain = incomingDomain;
          patch.customDomainVerified = false;
        }
      }

      if (req.body?.pointsLabel !== undefined) {
        const lbl = String(req.body.pointsLabel || '').trim();
        if (lbl.length < 2 || lbl.length > 32) return res.status(400).json({ error: 'Points label must be 2 to 32 characters.' });
        patch.pointsLabel = lbl;
      }
      if (req.body?.pointsPerDollar !== undefined) {
        patch.pointsPerDollar = Math.max(1, Math.min(1000, Number(req.body.pointsPerDollar) || 10));
      }
      if (req.body?.defaultDiscountPct !== undefined) {
        patch.defaultDiscountPct = Math.max(1, Math.min(50, Number(req.body.defaultDiscountPct) || 15));
      }
      if (req.body?.defaultAnnualCapPct !== undefined) {
        patch.defaultAnnualCapPct = Math.max(1, Math.min(50, Number(req.body.defaultAnnualCapPct) || 15));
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
      return res.json({ workspace: sanitizeWorkspace(workspace) });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  return router;
}
