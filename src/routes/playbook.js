import express from 'express';
import { getPlan, sanitizeWorkspace } from '../data/plans.js';
import { BOUNTY_TYPES, REWARD_RAILS } from '../data/templates.js';
import { validateFtcReviewBounty } from '../services/compliance.js';
import { generatePlaybookFromSignals, safeFetchWebsiteText } from '../services/playbookEngine.js';
import { requireRole } from '../middleware/auth.js';

const VALID_TYPES = new Set(BOUNTY_TYPES.map((t) => t.id));
const VALID_RAILS = new Set(REWARD_RAILS.map((r) => r.id));
const VALID_ROUTING = new Set(['none', 'proof_wall', 'sales_csm_alert', 'product_feedback']);
const DEFAULT_POINTS_LABELS = new Set(['Points', 'Club Stamps', 'Insider Points', 'VIP Points', 'Client Credits', 'Partner Credits']);

export function createPlaybookRouter({ store, requireAuth, fetchImpl, lookupFn }) {
  const router = express.Router();

  router.post('/recommend', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const websiteUrl = String(req.body?.websiteUrl || '').trim();
      const pastedCopy = String(req.body?.pastedCopy || '').trim().slice(0, 15000);
      const rawAov = Number(req.body?.averageOrderDollars || 0);
      const averageOrderDollars = Number.isFinite(rawAov) && rawAov > 0 ? rawAov : 0;

      if (!websiteUrl && pastedCopy.length < 15) {
        return res.status(400).json({
          error: 'Enter your website URL or paste a short snippet of your pricing/offerings to generate a Program Playbook.'
        });
      }

      let fetched = { url: websiteUrl, title: workspace.name, text: '' };
      let fetchWarning = '';

      if (websiteUrl) {
        try {
          fetched = await safeFetchWebsiteText(websiteUrl, { fetchImpl, lookupFn });
        } catch (err) {
          if (err.code && err.code.startsWith('SSRF_')) {
            return res.status(err.status || 400).json({ error: err.message, code: err.code });
          }
          if (!pastedCopy) {
            fetchWarning = `Could not reach ${websiteUrl} directly (${err.message}); generated recommendations from URL signals and defaults.`;
          } else {
            fetchWarning = `Used your pasted pricing copy (site fetch skipped: ${err.message}).`;
          }
        }
      }

      const playbook = generatePlaybookFromSignals({
        brandName: fetched.title || workspace.name,
        sourceUrl: websiteUrl,
        rawText: `${fetched.text || ''} ${pastedCopy}`.trim(),
        fallbackBusinessType: workspace.businessType,
        averageOrderDollars
      });

      return res.json({ playbook, warning: fetchWarning || null });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Validate ALL incoming tasks against FTC/Platform TOS guardrails & enums BEFORE mutating existing menu
  router.post('/apply', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const plan = getPlan(workspace.plan);
      const tasks = Array.isArray(req.body?.tasks) ? req.body.tasks : [];
      const replaceExisting = Boolean(req.body?.replaceExisting);

      if (!tasks.length) {
        return res.status(400).json({ error: 'Provide at least one recommended task to apply.' });
      }

      const validatedTasks = [];
      for (const t of tasks.slice(0, plan.bountyLimit)) {
        const bountyType = VALID_TYPES.has(t?.bountyType) ? t.bountyType : 'custom_ask';
        const rewardRail = VALID_RAILS.has(t?.rewardRail) ? t.rewardRail : 'store_voucher';
        const routingTarget = VALID_ROUTING.has(t?.routingTarget) ? t.routingTarget : 'none';
        const title = String(t?.title || 'Custom Step-Up Task').trim().slice(0, 120);
        const description = String(t?.description || 'Complete this task to unlock a member drop.').trim().slice(0, 600);
        const instructions = String(t?.instructions || 'Share your proof or note below.').trim().slice(0, 400);
        const rawCents = Number(t?.rewardAmountCents ?? 1500);
        const rewardAmountCents = Number.isFinite(rawCents) ? Math.max(0, Math.round(rawCents)) : 1500;
        const rawPts = Number(t?.pointsValue ?? 150);
        const pointsValue = Number.isFinite(rawPts) ? Math.max(0, Math.round(rawPts)) : 150;
        const rawDisc = Number(t?.discountPct ?? 0);
        const discountPct = Number.isFinite(rawDisc) ? Math.max(0, Math.min(80, Math.round(rawDisc))) : 0;
        const rawCd = Number(t?.cooldownDays ?? 30);
        const cooldownDays = Number.isFinite(rawCd) ? Math.max(0, Math.min(730, Math.round(rawCd))) : 30;

        validateFtcReviewBounty({ bountyType, title, description, instructions, rewardAmountCents, discountPct, pointsValue });

        validatedTasks.push({
          bountyType,
          title,
          description,
          instructions,
          rewardRail,
          rewardAmountCents,
          pointsValue,
          discountPct,
          rewardLabel: String(t?.rewardLabel || '$15 Member Perk').trim().slice(0, 100),
          routingTarget,
          cooldownDays,
          ftcDisclosureRequired: bountyType === 'public_review',
          autoApprove: Boolean(t?.autoApprove),
          active: true
        });
      }

      if (replaceExisting) {
        const current = await store.listBounties(workspace.id);
        for (const b of current) {
          await store.deleteBounty(workspace.id, b.id);
        }
      }

      const existingAfter = await store.listBounties(workspace.id);
      const availableSlots = Math.max(0, plan.bountyLimit - existingAfter.length);
      const toCreate = validatedTasks.slice(0, availableSlots);
      const created = [];

      for (const t of toCreate) {
        created.push(await store.createBounty({ workspaceId: workspace.id, ...t }));
      }

      const pricingSummary = req.body?.pricingSummary || {};
      const wsPatch = {};
      // Preserve merchant's custom points label unless explicitly overridden or still a generic default
      if (
        pricingSummary.pointsLabel &&
        (req.body?.overridePointsLabel === true || !workspace.pointsLabel || DEFAULT_POINTS_LABELS.has(workspace.pointsLabel))
      ) {
        wsPatch.pointsLabel = String(pricingSummary.pointsLabel).trim().slice(0, 32);
      }
      if (Number.isFinite(Number(pricingSummary.pointsPerDollar)) && Number(pricingSummary.pointsPerDollar) > 0) {
        wsPatch.pointsPerDollar = Math.max(1, Math.min(1000, Math.round(Number(pricingSummary.pointsPerDollar))));
      }
      if (Number.isFinite(Number(pricingSummary.recommendedDiscountPct)) && Number(pricingSummary.recommendedDiscountPct) > 0) {
        wsPatch.defaultDiscountPct = Math.max(1, Math.min(50, Math.round(Number(pricingSummary.recommendedDiscountPct))));
      }
      if (Number.isFinite(Number(pricingSummary.recommendedExpiryDays)) && Number(pricingSummary.recommendedExpiryDays) >= 14) {
        wsPatch.voucherExpiryDays = Math.max(14, Math.min(730, Math.round(Number(pricingSummary.recommendedExpiryDays))));
      }
      if (Number.isFinite(Number(pricingSummary.suggestedExposureAlertDollars)) && Number(pricingSummary.suggestedExposureAlertDollars) > 0) {
        wsPatch.alertExposureThresholdCents = Math.max(5000, Math.round(Number(pricingSummary.suggestedExposureAlertDollars) * 100));
      }
      const updatedWorkspace = Object.keys(wsPatch).length ? await store.updateWorkspace(workspace.id, wsPatch) : workspace;

      return res.status(201).json({
        appliedCount: created.length,
        bounties: await store.listBounties(workspace.id),
        workspace: sanitizeWorkspace(updatedWorkspace)
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  return router;
}
