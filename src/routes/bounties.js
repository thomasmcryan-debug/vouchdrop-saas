import express from 'express';
import { getPlan } from '../data/plans.js';
import { BOUNTY_TYPES, REWARD_RAILS } from '../data/templates.js';
import { validateFtcReviewBounty } from '../services/compliance.js';
import { requireRole } from '../middleware/auth.js';

const VALID_TYPES = new Set([...BOUNTY_TYPES.map((t) => t.id), 'video_testimonial', 'beta_test', 'social_post']);
const VALID_RAILS = new Set([...REWARD_RAILS.map((r) => r.id), 'store_voucher', 'shopify_discount', 'stripe_coupon']);
const VALID_ROUTING = new Set(['none', 'proof_wall', 'sales_csm_alert', 'product_feedback']);

export function createBountiesRouter({ store, requireAuth }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const bounties = await store.listBounties(req.auth.workspace.id);
      return res.json({ bounties });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const plan = getPlan(workspace.plan);
      const existing = await store.listBounties(workspace.id);
      if (existing.length >= plan.bountyLimit) {
        return res.status(403).json({
          error: `Your ${plan.name} plan allows up to ${plan.bountyLimit} custom activities. Upgrade to add more.`,
          code: 'BOUNTY_LIMIT_REACHED'
        });
      }

      const bountyType = String(req.body?.bountyType || 'custom_ask').trim();
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const instructions = String(req.body?.instructions || '').trim();
      const rewardRail = String(req.body?.rewardRail || 'credit_note').trim();
      const rewardDollars = Number(req.body?.rewardDollars ?? 250);
      if (!Number.isFinite(rewardDollars) || rewardDollars < 0) return res.status(400).json({ error: 'Credit value must be a valid non-negative number.' });
      const rewardAmountCents = Math.max(0, Math.round(rewardDollars * 100));
      const rawPoints = Number(req.body?.pointsValue ?? Math.round(rewardDollars * (workspace.pointsPerDollar || 1)));
      const pointsValue = Number.isFinite(rawPoints) ? Math.max(0, Math.round(rawPoints)) : 0;
      const rawDiscount = Number(req.body?.discountPct ?? 0);
      const discountPct = Number.isFinite(rawDiscount) ? Math.max(0, Math.min(80, Math.round(rawDiscount))) : 0;
      const rewardLabel =
        String(req.body?.rewardLabel || '').trim() ||
        (discountPct > 0
          ? `${discountPct}% Off (${pointsValue} ${workspace.pointsLabel || 'pts'})`
          : rewardAmountCents > 0
            ? `$${(rewardAmountCents / 100).toLocaleString()} Credit (${pointsValue} ${workspace.pointsLabel || 'pts'})`
            : `${pointsValue} ${workspace.pointsLabel || 'Points'}`);
      const routingTarget = VALID_ROUTING.has(req.body?.routingTarget) ? req.body.routingTarget : 'none';
      const cooldownDays = Math.max(0, Math.min(730, Number(req.body?.cooldownDays ?? 60) || 0));
      const maxCompletionsPerCustomer = Math.max(0, Math.min(100, Number(req.body?.maxCompletionsPerCustomer ?? 0) || 0));

      if (!VALID_TYPES.has(bountyType)) return res.status(400).json({ error: 'Invalid task type.' });
      if (!VALID_RAILS.has(rewardRail)) return res.status(400).json({ error: 'Invalid reward rail.' });
      if (title.length < 3 || title.length > 120) return res.status(400).json({ error: 'Title must be 3 to 120 characters.' });
      if (description.length < 10 || description.length > 600) {
        return res.status(400).json({ error: 'Description must be 10 to 600 characters.' });
      }

      validateFtcReviewBounty({ bountyType, title, description, instructions, rewardAmountCents, discountPct, pointsValue });

      const bounty = await store.createBounty({
        workspaceId: workspace.id,
        bountyType,
        title,
        description,
        instructions: instructions || 'Submit your participation details or upload a photo below.',
        rewardRail,
        rewardAmountCents,
        pointsValue,
        discountPct,
        rewardLabel: rewardLabel.slice(0, 100),
        routingTarget,
        cooldownDays,
        maxCompletionsPerCustomer,
        allowFreeformUpload: req.body?.allowFreeformUpload !== false,
        ftcDisclosureRequired: bountyType === 'public_review',
        autoApprove: Boolean(req.body?.autoApprove),
        active: true
      });

      return res.status(201).json({ bounty });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  router.patch('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const existing = await store.getBounty(req.auth.workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Task not found.' });

      const patch = {};
      if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
      if (req.body?.autoApprove !== undefined) patch.autoApprove = Boolean(req.body.autoApprove);
      if (req.body?.title !== undefined) patch.title = String(req.body.title).trim().slice(0, 120);
      if (req.body?.description !== undefined) patch.description = String(req.body.description).trim().slice(0, 600);
      if (req.body?.instructions !== undefined) patch.instructions = String(req.body.instructions).trim().slice(0, 400);
      if (req.body?.rewardRail !== undefined && VALID_RAILS.has(req.body.rewardRail)) patch.rewardRail = req.body.rewardRail;
      if (req.body?.rewardDollars !== undefined) {
        const d = Number(req.body.rewardDollars);
        if (!Number.isFinite(d) || d < 0) return res.status(400).json({ error: 'Invalid dollar amount.' });
        patch.rewardAmountCents = Math.round(d * 100);
      }
      if (req.body?.pointsValue !== undefined) {
        const p = Number(req.body.pointsValue);
        if (!Number.isFinite(p) || p < 0) return res.status(400).json({ error: 'Invalid points value.' });
        patch.pointsValue = Math.round(p);
      }
      if (req.body?.discountPct !== undefined) {
        const dp = Number(req.body.discountPct);
        if (!Number.isFinite(dp) || dp < 0 || dp > 80) return res.status(400).json({ error: 'Invalid discount percentage.' });
        patch.discountPct = Math.round(dp);
      }
      if (req.body?.rewardLabel !== undefined) patch.rewardLabel = String(req.body.rewardLabel).trim().slice(0, 100);
      if (req.body?.routingTarget !== undefined && VALID_ROUTING.has(req.body.routingTarget)) patch.routingTarget = req.body.routingTarget;
      if (req.body?.cooldownDays !== undefined) patch.cooldownDays = Math.max(0, Math.min(730, Number(req.body.cooldownDays) || 0));
      if (req.body?.maxCompletionsPerCustomer !== undefined) {
        patch.maxCompletionsPerCustomer = Math.max(0, Math.min(100, Number(req.body.maxCompletionsPerCustomer) || 0));
      }
      if (req.body?.allowFreeformUpload !== undefined) patch.allowFreeformUpload = Boolean(req.body.allowFreeformUpload);

      validateFtcReviewBounty({
        bountyType: existing.bountyType,
        title: patch.title ?? existing.title,
        description: patch.description ?? existing.description,
        instructions: patch.instructions ?? existing.instructions,
        rewardAmountCents: patch.rewardAmountCents ?? existing.rewardAmountCents,
        discountPct: patch.discountPct ?? existing.discountPct,
        pointsValue: patch.pointsValue ?? existing.pointsValue
      });

      const updated = await store.updateBounty(req.auth.workspace.id, existing.id, patch);
      return res.json({ bounty: updated });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  router.delete('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const ok = await store.deleteBounty(req.auth.workspace.id, req.params.id);
      if (!ok) return res.status(404).json({ error: 'Task not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
