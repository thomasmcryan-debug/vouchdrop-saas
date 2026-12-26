import express from 'express';
import { isPaidPlan, PLANS, PUBLIC_PLAN_ORDER } from '../data/plans.js';
import {
  BOUNTY_TYPES,
  BUSINESS_TYPES,
  REWARD_RAILS,
  UPGRADE_CATEGORIES,
  VOC_THEMES,
  getDefaultMultiYearTerms,
  getVerticalVoice
} from '../data/templates.js';
import { buildJoinUrl, hasVerifiedCustomDomain } from '../services/urlHelper.js';

const SAFE_IMG_DATA_RE = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i;

export function createCatalogRouter({ config, store }) {
  const router = express.Router();

  router.get('/catalog', (_req, res) => {
    res.json({
      businessTypes: BUSINESS_TYPES,
      bountyTypes: BOUNTY_TYPES,
      rewardRails: REWARD_RAILS,
      upgradeCategories: UPGRADE_CATEGORIES,
      vocThemes: VOC_THEMES,
      defaultMultiYearTerms: getDefaultMultiYearTerms(),
      plans: PUBLIC_PLAN_ORDER.map((id) => PLANS[id]),
      capabilities: {
        emailLive: Boolean(config.resendApiKey),
        billingLive: Boolean(config.stripeSecretKey),
        billingSimulation: Boolean(config.allowBillingSimulation),
        persistenceMode: store.mode || (config.databaseUrl ? 'postgres' : 'memory')
      }
    });
  });

  // Resolve verified custom brand domain from request Host header for seamless white-label landing
  router.get('/domain-context', async (req, res, next) => {
    try {
      const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase()
        .replace(/:\d+$/, '');
      if (!rawHost || rawHost === 'localhost' || rawHost === '127.0.0.1') {
        return res.json({ customDomainActive: false });
      }
      const ws =
        typeof store.findWorkspaceByVerifiedCustomDomain === 'function'
          ? await store.findWorkspaceByVerifiedCustomDomain(rawHost)
          : null;
      if (!ws || !isPaidPlan(ws.plan)) {
        return res.json({ customDomainActive: false });
      }
      const voice = getVerticalVoice(ws.businessType);
      return res.json({
        customDomainActive: true,
        slug: ws.slug,
        workspace: {
          name: ws.name,
          slug: ws.slug,
          businessType: ws.businessType,
          clubTitle: ws.clubTitle || voice.clubName,
          brandColor: ws.brandColor,
          logoUrl: ws.logoUrl || '',
          whiteLabelEnabled: Boolean(ws.whiteLabelEnabled),
          customDomain: ws.customDomain
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/public/proof/:slug', async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=60');
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Proof wall workspace not found.' });
      const assets = await store.listProofAssets(workspace.id, { publishedOnly: true });
      const whiteLabelEnabled = Boolean(isPaidPlan(workspace.plan) && workspace.whiteLabelEnabled);
      const voice = getVerticalVoice(workspace.businessType);
      const clubUrl = buildJoinUrl(config, workspace);
      return res.json({
        workspace: {
          name: workspace.name,
          slug: workspace.slug,
          businessType: workspace.businessType,
          clubTitle: workspace.clubTitle || voice.clubName,
          brandColor: workspace.brandColor,
          customDomain: hasVerifiedCustomDomain(workspace) ? workspace.customDomain : '',
          clubUrl,
          whiteLabelEnabled,
          voice: {
            proofBadge: voice.proofBadge,
            proofCta: voice.proofCta,
            tone: voice.tone
          }
        },
        whiteLabelEnabled,
        verifiedCount: assets.length,
        assets
      });
    } catch (err) {
      return next(err);
    }
  });

  // Publicly serve approved, usage-rights-cleared photos attached to published Proof Wall cards
  router.get('/public/assets/:slug/:assetId/image', async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Workspace not found.' });
      const asset = await store.getCustomerAsset(workspace.id, req.params.assetId);
      if (!asset || !asset.dataUrl || !asset.usageRightsGranted || asset.status !== 'approved') {
        return res.status(404).json({ error: 'Public asset image not available.' });
      }
      const match = SAFE_IMG_DATA_RE.exec(asset.dataUrl);
      if (!match) return res.status(415).json({ error: 'Unsupported media type.' });
      const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(Buffer.from(match[2], 'base64'));
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
