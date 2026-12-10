import express from 'express';
import { isPaidPlan, PLANS, PLAN_ORDER } from '../data/plans.js';
import { BOUNTY_TYPES, BUSINESS_TYPES, REWARD_RAILS } from '../data/templates.js';

export function createCatalogRouter({ store }) {
  const router = express.Router();

  router.get('/catalog', (_req, res) => {
    res.json({
      businessTypes: BUSINESS_TYPES,
      bountyTypes: BOUNTY_TYPES,
      rewardRails: REWARD_RAILS,
      plans: PLAN_ORDER.map((id) => PLANS[id])
    });
  });

  router.get('/public/proof/:slug', async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=60');
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Proof wall workspace not found.' });
      const assets = await store.listProofAssets(workspace.id, { publishedOnly: true });
      const whiteLabelEnabled = Boolean(isPaidPlan(workspace.plan) && workspace.whiteLabelEnabled);
      return res.json({
        workspace: {
          name: workspace.name,
          slug: workspace.slug,
          businessType: workspace.businessType,
          brandColor: workspace.brandColor,
          whiteLabelEnabled
        },
        whiteLabelEnabled,
        verifiedCount: assets.length,
        assets
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
