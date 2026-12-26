import express from 'express';
import { isPaidPlan } from '../data/plans.js';
import { verifyQuickApproveToken } from '../services/authCrypto.js';
import { buildPortalUrl } from '../services/urlHelper.js';
import { requireRole } from '../middleware/auth.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toLightAsset(a) {
  return {
    ...a,
    dataUrl: undefined,
    hasImage: Boolean(a.dataUrl),
    imageUrl: a.dataUrl ? `/api/assets/${a.id}/image` : a.externalUrl || ''
  };
}

export function createSubmissionsRouter({ config, store, requireAuth, fulfillmentService, shopifyService, emailService }) {
  const router = express.Router();

  // 1-Click Signed Owner Approval Endpoint (works directly from phone email or Slack!)
  router.get('/quick-approve/:token', async (req, res, next) => {
    try {
      const verified = verifyQuickApproveToken(req.params.token, config.jwtSecret);
      if (!verified) {
        return res.status(401).json({ error: 'Approval link is invalid or expired.', code: 'QUICK_APPROVE_INVALID' });
      }

      const workspace = await store.getWorkspace(verified.workspaceId);
      const submission = await store.getSubmission(verified.workspaceId, verified.submissionId);
      if (!workspace || !submission) {
        return res.status(404).json({ error: 'Submission not found.' });
      }
      if (submission.status === 'rejected') {
        return res.status(409).json({ error: 'Submission was already rejected.' });
      }

      const [customer, bounty, ownerUser] = await Promise.all([
        store.getCustomer(workspace.id, submission.customerId),
        submission.bountyId ? store.getBounty(workspace.id, submission.bountyId) : Promise.resolve(null),
        store.findWorkspaceOwner(workspace.id)
      ]);
      if (!customer || (submission.bountyId && !bounty)) {
        return res.status(404).json({ error: 'Linked customer or task not found.' });
      }

      const result = await fulfillmentService.approveAndFulfill({
        workspace,
        ownerUser,
        submission,
        customer,
        bounty,
        reviewerNote: 'Approved via 1-click signed link'
      });

      if ((req.headers.accept || '').includes('application/json')) {
        return res.json(result);
      }

      const taskTitle = bounty?.title || 'Free-Form Brand Assist';
      const rewardText = result.submission?.rewardLabel || bounty?.rewardLabel || submission.rewardLabel;
      return res.status(200).type('html').send(`<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SharedTerm Approved</title></head>
<body style="font-family:system-ui,sans-serif;background:#F5F0E5;color:#11211B;padding:32px;">
  <div style="max-width:480px;margin:0 auto;background:#FFFDF8;border:2px solid #11211B;padding:24px;">
    <div style="font-size:12px;font-weight:700;color:#0D7A52;text-transform:uppercase;margin-bottom:8px;">SharedTerm 1-Click Approval</div>
    <h1 style="margin:0 0 12px;font-size:22px;">${result.alreadyFulfilled ? 'Already Approved' : 'Reward Issued Cleanly'}</h1>
    <p style="margin:0 0 10px;font-size:15px;"><strong>${escapeHtml(customer.contactName)}</strong> completed <strong>${escapeHtml(taskTitle)}</strong>.</p>
    <p style="margin:0 0 16px;font-size:14px;">Reward: <strong>${escapeHtml(rewardText)}</strong>${result.voucherCode ? ` (Code: <code>${escapeHtml(result.voucherCode)}</code>)` : ''}</p>
    <a href="${escapeHtml(config.appUrl)}/#verify" style="display:inline-block;padding:10px 16px;background:#0D7A52;color:#FFFFFF;text-decoration:none;font-weight:600;">Open SharedTerm Dashboard</a>
  </div>
</body>
</html>`);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const workspaceId = req.auth.workspace.id;
      const [submissions, proofAssets, routingDeliveries, referenceCalls, customers, instruments, allAssets] = await Promise.all([
        store.listSubmissions(workspaceId),
        store.listProofAssets(workspaceId),
        store.listRoutingDeliveries(workspaceId, 100),
        store.listReferenceCalls(workspaceId),
        store.listCustomers(workspaceId),
        store.listInstruments(workspaceId),
        store.listCustomerAssets(workspaceId, { includePending: true })
      ]);

      const lightAssets = allAssets.map(toLightAsset);
      const vaultAssets = lightAssets.filter((a) => a.status !== 'rejected' && a.status !== 'hidden');

      const approvedSubs = submissions.filter((s) => s.status === 'approved');
      const totalCreditsIssuedCents = customers.reduce((sum, c) => sum + c.creditsEarnedCents, 0);
      const referralsRouted = approvedSubs.filter((s) => s.bountyType === 'referral').length;
      const referredMembersCount = customers.filter((c) => Boolean(c.referredByCustomerId)).length;
      const kFactor = customers.length > 0 ? Number((referredMembersCount / Math.max(1, customers.length - referredMembersCount)).toFixed(2)) : 0;
      const productInsights = approvedSubs.filter((s) => s.bountyType === 'product_feedback').length;
      const vouchersIssued = approvedSubs.filter((s) => Boolean(s.voucherCode)).length;
      const vouchersRedeemed = approvedSubs.filter((s) => Boolean(s.voucherRedeemedAt)).length;
      const referenceInfluencedArrCents = referenceCalls.reduce((sum, r) => sum + r.influencedArrCents, 0);
      const dtcAttributedRevenueCents = instruments.reduce((sum, i) => sum + Number(i.attributedRevenueCents || 0), 0);
      const totalAttributedRevenueCents = referenceInfluencedArrCents + dtcAttributedRevenueCents;
      const engagedCustomers = customers.filter((c) => c.creditsEarnedCents > 0);
      const blanketDiscountBaselineCents = engagedCustomers.reduce((sum, c) => sum + Math.round(c.acvCents * 0.2), 0);
      const cashMarginProtectedCents = Math.max(0, blanketDiscountBaselineCents - totalCreditsIssuedCents);
      const nowMs = Date.now();
      const totalExposureCents = instruments
        .filter(
          (i) =>
            (i.status === 'issued' || i.status === 'partially_redeemed') &&
            !(i.expiresAt && new Date(i.expiresAt).getTime() <= nowMs)
        )
        .reduce((sum, i) => sum + Number(i.remainingCents || 0), 0);

      // Attach lightweight image previews to submissions for instant triage without base64 bloat
      const assetsBySub = new Map();
      for (const a of lightAssets) {
        if (!a.submissionId) continue;
        if (!assetsBySub.has(a.submissionId)) assetsBySub.set(a.submissionId, []);
        assetsBySub.get(a.submissionId).push(a);
      }
      const enrichedSubmissions = submissions.map((s) => ({
        ...s,
        attachments: assetsBySub.get(s.id) || []
      }));

      return res.json({
        submissions: enrichedSubmissions,
        proofAssets,
        routingDeliveries,
        instruments,
        assets: vaultAssets,
        roiLedger: {
          totalCreditsIssuedCents,
          totalExposureCents,
          cashMarginProtectedCents,
          publishedProofCount: proofAssets.filter((p) => p.published).length,
          uploadedAssetsCount: vaultAssets.length,
          referralsRouted,
          referredMembersCount,
          kFactor,
          productInsights,
          vouchersIssued,
          vouchersRedeemed,
          referenceCallsCompleted: referenceCalls.length,
          referenceInfluencedArrCents,
          dtcAttributedRevenueCents,
          totalAttributedRevenueCents
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Bulk approve pending submissions (up to 50 at once)
  router.post('/bulk-approve', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const ids = Array.isArray(req.body?.submissionIds) ? req.body.submissionIds.slice(0, 50) : [];
      if (!ids.length) return res.status(400).json({ error: 'Select at least one pending submission to approve.' });

      let approvedCount = 0;
      let skippedCount = 0;
      const results = [];

      for (const id of ids) {
        const submission = await store.getSubmission(workspace.id, String(id));
        if (!submission || submission.status !== 'pending') {
          skippedCount += 1;
          continue;
        }
        const [customer, bounty] = await Promise.all([
          store.getCustomer(workspace.id, submission.customerId),
          submission.bountyId ? store.getBounty(workspace.id, submission.bountyId) : Promise.resolve(null)
        ]);
        if (!customer || (submission.bountyId && !bounty)) {
          skippedCount += 1;
          continue;
        }
        const outcome = await fulfillmentService.approveAndFulfill({
          workspace,
          ownerUser: user,
          submission,
          customer,
          bounty,
          reviewerNote: String(req.body?.reviewerNote || 'Bulk approved')
        });
        if (!outcome.alreadyFulfilled) approvedCount += 1;
        else skippedCount += 1;
        results.push({ submissionId: submission.id, voucherCode: outcome.voucherCode || null, capped: Boolean(outcome.fullyCapped) });
      }

      return res.json({ ok: true, approvedCount, skippedCount, results });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/approve', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const submission = await store.getSubmission(workspace.id, req.params.id);
      if (!submission) return res.status(404).json({ error: 'Submission not found.' });
      if (submission.status === 'rejected') return res.status(409).json({ error: 'Cannot approve a rejected submission.' });

      const [customer, bounty] = await Promise.all([
        store.getCustomer(workspace.id, submission.customerId),
        submission.bountyId ? store.getBounty(workspace.id, submission.bountyId) : Promise.resolve(null)
      ]);
      if (!customer || (submission.bountyId && !bounty)) return res.status(404).json({ error: 'Linked customer or task not found.' });

      const result = await fulfillmentService.approveAndFulfill({
        workspace,
        ownerUser: user,
        submission,
        customer,
        bounty,
        reviewerNote: String(req.body?.reviewerNote || '')
      });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/redeem-voucher', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const code = String(req.body?.voucherCode || '').trim().toUpperCase();
      if (!code) return res.status(400).json({ error: 'Enter a voucher code to redeem.' });

      const submission = await store.findSubmissionByVoucherCode(workspace.id, code);
      if (!submission || submission.status !== 'approved') {
        return res.status(404).json({ error: 'Voucher code not found in this workspace.', code: 'VOUCHER_NOT_FOUND' });
      }
      if (submission.voucherRedeemedAt) {
        return res.status(409).json({
          error: `Voucher ${code} was already redeemed on ${submission.voucherRedeemedAt.slice(0, 10)}.`,
          code: 'VOUCHER_ALREADY_REDEEMED'
        });
      }

      const inst = await store.findInstrumentByCode(workspace.id, code);
      if (inst && shopifyService) {
        try {
          const updatedInst = await shopifyService.redeemInstrument({
            workspace,
            code,
            amountCents: null,
            orderRef: 'Counter Checkout',
            staffName: req.auth.user?.name || 'Merchant'
          });
          const updatedSub = await store.getSubmission(workspace.id, submission.id);
          return res.json({ ok: true, submission: updatedSub, instrument: updatedInst });
        } catch (err) {
          if (err.status) {
            return res.status(err.status).json({ error: err.message, code: err.code });
          }
          throw err;
        }
      }

      const redeemedAt = new Date().toISOString();
      const updated = await store.updateSubmission(workspace.id, submission.id, { voucherRedeemedAt: redeemedAt });
      await store.logRoutingDelivery({
        workspaceId: workspace.id,
        submissionId: submission.id,
        channel: 'voucher_redeemed',
        targetLabel: `Checkout Redemption (${code})`,
        status: 'redeemed',
        payloadPreview: `Redeemed ${submission.rewardLabel} at counter/invoice`
      });
      return res.json({ ok: true, submission: updated });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/reject', requireAuth, requireRole('owner', 'manager'), async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const submission = await store.getSubmission(workspace.id, req.params.id);
      if (!submission) return res.status(404).json({ error: 'Submission not found.' });
      if (submission.status === 'approved') return res.status(409).json({ error: 'Cannot reject an already fulfilled submission.' });

      const reason = String(req.body?.reviewerNote || req.body?.reason || 'Does not meet verification requirements.').trim().slice(0, 300);
      const notifyCustomer = req.body?.notifyCustomer !== false;

      // Immediately purge any spam or rejected photos from the Brand Asset Vault
      const removedAssetsCount = await store.deleteCustomerAssetsBySubmission(workspace.id, submission.id);

      const updated = await store.updateSubmission(workspace.id, submission.id, {
        status: 'rejected',
        payoutStatus: 'skipped',
        reviewerNote: reason,
        reviewedAt: new Date().toISOString()
      });

      if (notifyCustomer && emailService) {
        const [customer, bounty] = await Promise.all([
          store.getCustomer(workspace.id, submission.customerId),
          submission.bountyId ? store.getBounty(workspace.id, submission.bountyId) : Promise.resolve(null)
        ]);
        if (customer?.contactEmail) {
          const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
          await emailService
            .sendSubmissionRejectedEmail({
              to: customer.contactEmail,
              contactName: customer.contactName,
              workspaceName: workspace.name,
              bountyTitle: bounty?.title || 'Free-Form Brand Assist',
              reason,
              portalUrl: buildPortalUrl(config, workspace, customer.magicToken),
              brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
            })
            .catch(() => {});
        }
      }

      return res.json({ submission: updated, removedAssetsCount });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
