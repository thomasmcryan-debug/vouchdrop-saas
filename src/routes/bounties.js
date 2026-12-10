import express from 'express';
import { getPlan } from '../data/plans.js';
import { BOUNTY_TYPES, REWARD_RAILS } from '../data/templates.js';
import { validateFtcReviewBounty } from '../services/compliance.js';

const VALID_TYPES = new Set(BOUNTY_TYPES.map((t) => t.id));
const VALID_RAILS = new Set(REWARD_RAILS.map((r) => r.id));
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

  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const plan = getPlan(workspace.plan);
      const existing = await store.listBounties(workspace.id);
      if (existing.length >= plan.bountyLimit) {
        return res.status(403).json({
          error: `Your ${plan.name} plan allows up to ${plan.bountyLimit} customer tasks. Upgrade to add more.`,
          code: 'BOUNTY_LIMIT_REACHED'
        });
      }

      const bountyType = String(req.body?.bountyType || 'custom_ask').trim();
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const instructions = String(req.body?.instructions || '').trim();
      const rewardRail = String(req.body?.rewardRail || 'store_voucher').trim();
      const rewardDollars = Number(req.body?.rewardDollars ?? 20);
      const rewardAmountCents = Math.max(0, Math.round(rewardDollars * 100));
      const rewardLabel =
        String(req.body?.rewardLabel || '').trim() ||
        (rewardAmountCents > 0 ? `$${(rewardAmountCents / 100).toLocaleString()} Credit` : 'Custom Perk');
      const routingTarget = VALID_ROUTING.has(req.body?.routingTarget) ? req.body.routingTarget : 'none';
      const cooldownDays = Math.max(0, Math.min(730, Number(req.body?.cooldownDays ?? 60) || 60));

      if (!VALID_TYPES.has(bountyType)) return res.status(400).json({ error: 'Invalid task type.' });
      if (!VALID_RAILS.has(rewardRail)) return res.status(400).json({ error: 'Invalid reward rail.' });
      if (title.length < 3 || title.length > 120) return res.status(400).json({ error: 'Title must be 3 to 120 characters.' });
      if (description.length < 10 || description.length > 600) {
        return res.status(400).json({ error: 'Description must be 10 to 600 characters.' });
      }

      // Enforce FTC + Google/Yelp TOS guardrails on public reviews
      validateFtcReviewBounty({ bountyType, title, description, instructions, rewardAmountCents });

      const bounty = await store.createBounty({
        workspaceId: workspace.id,
        bountyType,
        title,
        description,
        instructions: instructions || 'Submit your participation details below.',
        rewardRail,
        rewardAmountCents,
        rewardLabel: rewardLabel.slice(0, 100),
        routingTarget,
        cooldownDays,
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

  router.patch('/:id', requireAuth, async (req, res, next) => {
    try {
      const existing = await store.getBounty(req.auth.workspace.id, req.params.id);
      if (!existing) return res.status(404).json({ error: 'Task not found.' });

      const patch = {};
      if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
      if (req.body?.autoApprove !== undefined) patch.autoApprove = Boolean(req.body.autoApprove);
      if (req.body?.title !== undefined) patch.title = String(req.body.title).trim().slice(0, 120);
      if (req.body?.description !== undefined) patch.description = String(req.body.description).trim().slice(0, 600);
      if (req.body?.rewardDollars !== undefined) patch.rewardAmountCents = Math.max(0, Math.round(Number(req.body.rewardDollars) * 100));
      if (req.body?.rewardLabel !== undefined) patch.rewardLabel = String(req.body.rewardLabel).trim().slice(0, 100);

      validateFtcReviewBounty({
        bountyType: existing.bountyType,
        title: patch.title ?? existing.title,
        description: patch.description ?? existing.description,
        instructions: existing.instructions,
        rewardAmountCents: patch.rewardAmountCents ?? existing.rewardAmountCents
      });

      const updated = await store.updateBounty(req.auth.workspace.id, existing.id, patch);
      return res.json({ bounty: updated });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  router.delete('/:id', requireAuth, async (req, res, next) => {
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
