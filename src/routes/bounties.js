import express from 'express';
import { getPlan } from '../data/plans.js';
import { BOUNTY_TYPES, REWARD_RAILS } from '../data/templates.js';
import { validateFtcReviewBounty } from '../services/compliance.js';
import { requireRole } from '../middleware/auth.js';

const VALID_TYPES = new Set([...BOUNTY_TYPES.map((t) => t.id), 'video_testimonial', 'beta_test', 'social_post']);
const VALID_RAILS = new Set([...REWARD_RAILS.map((r) => r.id), 'store_voucher', 'shopify_discount', 'stripe_coupon']);
const VALID_ROUTING = new Set(['none', 'proof_wall', 'sales_csm_alert', 'product_feedback']);

function buildAutoRewardLabel({ rewardRail, rewardAmountCents, discountPct, pointsValue, pointsLabel }) {
  const ptsLbl = pointsLabel || 'Credits';
  if (discountPct > 0) return `${discountPct}% Renewal Credit (${pointsValue} ${ptsLbl})`;
  const dollars = Math.round((rewardAmountCents || 0) / 100);
  if (dollars <= 0) return `${pointsValue} ${ptsLbl}`;
  const railSuffix = {
    credit_note: 'Invoice Credit Note',
    stripe_credit: 'Stripe Invoice Credit',
    renewal_discount: 'Renewal Credit',
    usage_webhook: 'Usage / Seat Credit',
    custom_reward: 'Partner Upgrade Credit'
  }[rewardRail] || 'Partner Credit';
  return `$${dollars.toLocaleString()} ${railSuffix}`;
}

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
        buildAutoRewardLabel({
          rewardRail,
          rewardAmountCents,
          discountPct,
          pointsValue,
          pointsLabel: workspace.pointsLabel
        });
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

  // Bulk payout calibration: scale all active activity payouts by a multiplier or fit within a Target ACV % budget
  router.post('/calibrate-payouts', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const allBounties = await store.listBounties(workspace.id);
      const activeBounties = allBounties.filter((b) => b.active !== false && Number(b.rewardAmountCents || 0) > 0);
      if (!activeBounties.length) {
        return res.status(400).json({ error: 'No active dollar-valued activities found to calibrate.' });
      }

      const rawMultiplier = req.body?.multiplier !== undefined ? Number(req.body.multiplier) : null;
      const rawAcv = req.body?.targetAcvDollars !== undefined ? Number(req.body.targetAcvDollars) : null;
      const rawPct = req.body?.maxBudgetPct !== undefined ? Number(req.body.maxBudgetPct) : null;

      let scale = 1;
      if (Number.isFinite(rawMultiplier) && rawMultiplier > 0) {
        scale = Math.max(0.25, Math.min(5, rawMultiplier));
      } else if (Number.isFinite(rawAcv) && rawAcv >= 1000 && Number.isFinite(rawPct) && rawPct >= 1 && rawPct <= 50) {
        const currentTotalCents = activeBounties.reduce((sum, b) => sum + Number(b.rewardAmountCents || 0), 0);
        const targetTotalCents = Math.round(rawAcv * 100 * (rawPct / 100));
        scale = currentTotalCents > 0 ? Math.max(0.15, Math.min(10, targetTotalCents / currentTotalCents)) : 1;
      } else {
        return res.status(400).json({ error: 'Provide either a valid multiplier (0.25 to 5) or targetAcvDollars + maxBudgetPct.' });
      }

      const ptsPerDollar = Number(workspace.pointsPerDollar || 1);
      const updatedBounties = [];
      for (const b of activeBounties) {
        const rawNewDollars = ((Number(b.rewardAmountCents || 0) / 100) * scale);
        // Round to crisp $25 increments when >= $100, else $5 increments
        const step = rawNewDollars >= 100 ? 25 : 5;
        const nextDollars = Math.max(step, Math.round(rawNewDollars / step) * step);
        const nextCents = nextDollars * 100;
        const nextPoints = Math.max(0, Math.round(nextDollars * ptsPerDollar));
        const nextLabel = buildAutoRewardLabel({
          rewardRail: b.rewardRail,
          rewardAmountCents: nextCents,
          discountPct: b.discountPct || 0,
          pointsValue: nextPoints,
          pointsLabel: workspace.pointsLabel
        });
        const updated = await store.updateBounty(workspace.id, b.id, {
          rewardAmountCents: nextCents,
          pointsValue: nextPoints,
          rewardLabel: nextLabel.slice(0, 100)
        });
        if (updated) updatedBounties.push(updated);
      }

      const bounties = await store.listBounties(workspace.id);
      const totalPayoutCents = bounties
        .filter((b) => b.active !== false)
        .reduce((sum, b) => sum + Number(b.rewardAmountCents || 0), 0);

      return res.json({
        ok: true,
        updatedCount: updatedBounties.length,
        scaleApplied: Number(scale.toFixed(2)),
        totalPayoutCents,
        bounties
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/:id', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const existing = await store.getBounty(workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Task not found.' });

      const patch = {};
      if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
      if (req.body?.autoApprove !== undefined) patch.autoApprove = Boolean(req.body.autoApprove);
      if (req.body?.title !== undefined) patch.title = String(req.body.title).trim().slice(0, 120);
      if (req.body?.description !== undefined) patch.description = String(req.body.description).trim().slice(0, 600);
      if (req.body?.instructions !== undefined) patch.instructions = String(req.body.instructions).trim().slice(0, 400);
      if (req.body?.rewardRail !== undefined && VALID_RAILS.has(req.body.rewardRail)) patch.rewardRail = req.body.rewardRail;
      let payoutMutated = false;
      if (req.body?.rewardDollars !== undefined) {
        const d = Number(req.body.rewardDollars);
        if (!Number.isFinite(d) || d < 0) return res.status(400).json({ error: 'Invalid dollar amount.' });
        patch.rewardAmountCents = Math.round(d * 100);
        payoutMutated = true;
        if (req.body?.pointsValue === undefined) {
          patch.pointsValue = Math.max(0, Math.round(d * Number(workspace.pointsPerDollar || 1)));
        }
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
        payoutMutated = true;
      }
      if (req.body?.rewardLabel !== undefined && !req.body?.autoSyncLabel) {
        patch.rewardLabel = String(req.body.rewardLabel).trim().slice(0, 100);
      } else if (payoutMutated && (req.body?.autoSyncLabel || req.body?.rewardLabel === undefined)) {
        patch.rewardLabel = buildAutoRewardLabel({
          rewardRail: patch.rewardRail ?? existing.rewardRail,
          rewardAmountCents: patch.rewardAmountCents ?? existing.rewardAmountCents,
          discountPct: patch.discountPct ?? existing.discountPct,
          pointsValue: patch.pointsValue ?? existing.pointsValue,
          pointsLabel: workspace.pointsLabel
        }).slice(0, 100);
      }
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

      const updated = await store.updateBounty(workspace.id, existing.id, patch);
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
