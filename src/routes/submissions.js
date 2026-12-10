import express from 'express';
import { verifyQuickApproveToken } from '../services/authCrypto.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function createSubmissionsRouter({ config, store, requireAuth, fulfillmentService }) {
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
        store.getBounty(workspace.id, submission.bountyId),
        store.findWorkspaceOwner(workspace.id)
      ]);
      if (!customer || !bounty) {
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

      return res.status(200).type('html').send(`<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VouchDrop Approved</title></head>
<body style="font-family:system-ui,sans-serif;background:#F8F9F7;color:#0D1F1A;padding:32px;">
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:2px solid #0D1F1A;padding:24px;">
    <div style="font-size:12px;font-weight:700;color:#0F9D68;text-transform:uppercase;margin-bottom:8px;">VouchDrop 1-Click Approval</div>
    <h1 style="margin:0 0 12px;font-size:22px;">${result.alreadyFulfilled ? 'Already Approved' : 'Reward Issued Cleanly'}</h1>
    <p style="margin:0 0 10px;font-size:15px;"><strong>${escapeHtml(customer.contactName)}</strong> completed <strong>${escapeHtml(bounty.title)}</strong>.</p>
    <p style="margin:0 0 16px;font-size:14px;">Reward: <strong>${escapeHtml(bounty.rewardLabel)}</strong>${result.voucherCode ? ` (Voucher Code: <code>${escapeHtml(result.voucherCode)}</code>)` : ''}</p>
    <a href="${escapeHtml(config.appUrl)}/#verify" style="display:inline-block;padding:10px 16px;background:#0F9D68;color:#FFFFFF;text-decoration:none;font-weight:600;">Open VouchDrop Dashboard</a>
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
      const [submissions, proofAssets, routingDeliveries, referenceCalls, customers] = await Promise.all([
        store.listSubmissions(workspaceId),
        store.listProofAssets(workspaceId),
        store.listRoutingDeliveries(workspaceId, 50),
        store.listReferenceCalls(workspaceId),
        store.listCustomers(workspaceId)
      ]);

      const approvedSubs = submissions.filter((s) => s.status === 'approved');
      const totalCreditsIssuedCents = customers.reduce((sum, c) => sum + c.creditsEarnedCents, 0);
      const referralsRouted = approvedSubs.filter((s) => s.bountyType === 'referral').length;
      const productInsights = approvedSubs.filter((s) => s.bountyType === 'product_feedback').length;
      const vouchersIssued = approvedSubs.filter((s) => Boolean(s.voucherCode)).length;
      const vouchersRedeemed = approvedSubs.filter((s) => Boolean(s.voucherRedeemedAt)).length;
      const referenceInfluencedArrCents = referenceCalls.reduce((sum, r) => sum + r.influencedArrCents, 0);
      const engagedCustomers = customers.filter((c) => c.creditsEarnedCents > 0);
      const blanketDiscountBaselineCents = engagedCustomers.reduce((sum, c) => sum + Math.round(c.acvCents * 0.2), 0);
      const cashMarginProtectedCents = Math.max(0, blanketDiscountBaselineCents - totalCreditsIssuedCents);

      return res.json({
        submissions,
        proofAssets,
        routingDeliveries,
        roiLedger: {
          totalCreditsIssuedCents,
          cashMarginProtectedCents,
          publishedProofCount: proofAssets.filter((p) => p.published).length,
          referralsRouted,
          productInsights,
          vouchersIssued,
          vouchersRedeemed,
          referenceCallsCompleted: referenceCalls.length,
          referenceInfluencedArrCents
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/approve', requireAuth, async (req, res, next) => {
    try {
      const { workspace, user } = req.auth;
      const submission = await store.getSubmission(workspace.id, req.params.id);
      if (!submission) return res.status(404).json({ error: 'Submission not found.' });
      if (submission.status === 'rejected') return res.status(409).json({ error: 'Cannot approve a rejected submission.' });

      const [customer, bounty] = await Promise.all([
        store.getCustomer(workspace.id, submission.customerId),
        store.getBounty(workspace.id, submission.bountyId)
      ]);
      if (!customer || !bounty) return res.status(404).json({ error: 'Linked customer or task not found.' });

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

  router.post('/:id/reject', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const submission = await store.getSubmission(workspace.id, req.params.id);
      if (!submission) return res.status(404).json({ error: 'Submission not found.' });
      if (submission.status === 'approved') return res.status(409).json({ error: 'Cannot reject an already fulfilled submission.' });

      const updated = await store.updateSubmission(workspace.id, submission.id, {
        status: 'rejected',
        payoutStatus: 'skipped',
        reviewerNote: String(req.body?.reviewerNote || 'Does not meet verification requirements.').slice(0, 300),
        reviewedAt: new Date().toISOString()
      });
      return res.json({ submission: updated });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
