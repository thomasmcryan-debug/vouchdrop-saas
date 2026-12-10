import express from 'express';
import { getPlan } from '../data/plans.js';
import { signQuickApproveToken } from '../services/authCrypto.js';
import { distillSubmission, getReferenceCooldownStatus } from '../services/compliance.js';

export function createPortalRouter({ config, store, emailService, fulfillmentService, portalRateLimiter }) {
  const router = express.Router();

  // Public Counter QR Walk-In Info
  router.get('/join/:slug', portalRateLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'VouchDrop business board not found.' });
      const bounties = await store.listBounties(workspace.id, { activeOnly: true });
      return res.json({
        workspace: {
          name: workspace.name,
          slug: workspace.slug,
          businessType: workspace.businessType,
          brandColor: workspace.brandColor
        },
        activeTaskCount: bounties.length,
        featuredRewards: bounties.slice(0, 3).map((b) => ({ title: b.title, rewardLabel: b.rewardLabel }))
      });
    } catch (err) {
      return next(err);
    }
  });

  // Self-Serve Walk-In QR Enrollment (scan -> name + email -> instant magic-link board!)
  router.post('/join/:slug', portalRateLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'VouchDrop business board not found.' });

      const contactName = String(req.body?.name || '').trim();
      const contactEmail = String(req.body?.email || '').trim().toLowerCase();
      const companyName = String(req.body?.companyName || '').trim() || 'Walk-In Regular';

      if (contactName.length < 2 || contactName.length > 80) {
        return res.status(400).json({ error: 'Please enter your name (2 to 80 characters).' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email so we can deliver your voucher or credit.' });
      }

      // Resume existing customer account cleanly on repeat scans
      let customer = await store.findCustomerByEmail(workspace.id, contactEmail);
      let createdNew = false;

      if (!customer) {
        const plan = getPlan(workspace.plan);
        const existingCount = (await store.listCustomers(workspace.id)).length;
        if (existingCount >= plan.customerLimit) {
          return res.status(403).json({
            error: 'This business VouchDrop board has reached its plan capacity.',
            code: 'CUSTOMER_LIMIT_REACHED'
          });
        }

        const defaultAcv = workspace.businessType === 'saas' ? 1200000 : workspace.businessType === 'smb_services' ? 300000 : 100000;
        const defaultTarget = workspace.businessType === 'saas' ? 50000 : workspace.businessType === 'smb_services' ? 20000 : 7500;
        const defaultCap = workspace.businessType === 'saas' ? 200000 : workspace.businessType === 'smb_services' ? 75000 : 25000;

        customer = await store.createCustomer({
          workspaceId: workspace.id,
          companyName: companyName.slice(0, 80),
          contactName,
          contactEmail,
          acvCents: defaultAcv,
          renewalTargetCents: defaultTarget,
          annualCapCents: defaultCap,
          referenceEligible: true,
          referenceCooldownDays: 90
        });
        createdNew = true;
      }

      return res.status(createdNew ? 201 : 200).json({
        createdNew,
        magicToken: customer.magicToken,
        portalUrl: `${config.appUrl}/#portal/${customer.magicToken}`,
        customer: {
          id: customer.id,
          contactName: customer.contactName,
          companyName: customer.companyName,
          creditsEarnedCents: customer.creditsEarnedCents
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Customer-facing magic-link portal
  router.get('/:magicToken', portalRateLimiter, async (req, res, next) => {
    try {
      const customer = await store.findCustomerByMagicToken(req.params.magicToken);
      if (!customer) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const workspace = await store.getWorkspace(customer.workspaceId);
      const [bounties, submissions] = await Promise.all([
        store.listBounties(workspace.id, { activeOnly: true }),
        store.listSubmissions(workspace.id, { customerId: customer.id })
      ]);

      const renewalProgressPct =
        customer.renewalTargetCents > 0
          ? Math.min(100, Math.round((customer.creditsEarnedCents / customer.renewalTargetCents) * 100))
          : 0;
      const remainingCapCents = Math.max(0, customer.annualCapCents - customer.creditsEarnedCents);

      return res.json({
        workspace: { name: workspace.name, slug: workspace.slug, businessType: workspace.businessType, brandColor: workspace.brandColor },
        customer: {
          id: customer.id,
          companyName: customer.companyName,
          contactName: customer.contactName,
          renewalDate: customer.renewalDate,
          renewalTargetCents: customer.renewalTargetCents,
          annualCapCents: customer.annualCapCents,
          creditsEarnedCents: customer.creditsEarnedCents,
          remainingCapCents,
          renewalProgressPct,
          referenceStatus: getReferenceCooldownStatus(customer)
        },
        bounties,
        submissions
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:magicToken/submissions', portalRateLimiter, async (req, res, next) => {
    try {
      const customer = await store.findCustomerByMagicToken(req.params.magicToken);
      if (!customer) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const workspace = await store.getWorkspace(customer.workspaceId);
      const bounty = await store.getBounty(workspace.id, String(req.body?.bountyId || ''));
      if (!bounty || !bounty.active) return res.status(404).json({ error: 'Task is unavailable.' });

      const payload = typeof req.body?.payload === 'object' && req.body.payload ? req.body.payload : {};
      const publishConsent = Boolean(req.body?.publishConsent);
      const ftcDisclosed = Boolean(req.body?.ftcDisclosed);

      if (bounty.ftcDisclosureRequired && !ftcDisclosed) {
        return res.status(400).json({
          error: 'Please confirm that your review is honest and includes standard FTC incentive disclosure.',
          code: 'FTC_DISCLOSURE_REQUIRED'
        });
      }

      if (bounty.bountyType === 'referral') {
        const pName = String(payload.prospectName || '').trim();
        const pEmail = String(payload.prospectEmail || '').trim();
        if (!pName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pEmail)) {
          return res.status(400).json({ error: 'Provide your friend or peer name and a valid email for referrals.' });
        }
      }

      const distilledSummary = await distillSubmission({ config, bounty, customer, payload });

      const submission = await store.createSubmission({
        workspaceId: workspace.id,
        customerId: customer.id,
        bountyId: bounty.id,
        bountyType: bounty.bountyType,
        status: 'pending',
        payload,
        distilledSummary,
        publishConsent,
        ftcDisclosed,
        rewardRail: bounty.rewardRail,
        rewardAmountCents: bounty.rewardAmountCents,
        rewardLabel: bounty.rewardLabel
      });

      const ownerUser = await store.findWorkspaceOwner(workspace.id);
      let autoResult = null;
      let quickApproveUrl = '';

      if (bounty.autoApprove) {
        autoResult = await fulfillmentService.approveAndFulfill({
          workspace,
          ownerUser,
          submission,
          customer,
          bounty,
          reviewerNote: 'Auto-approved via task policy'
        });
      } else {
        // Generate HMAC-signed 1-click approval URL and send to workspace owner
        const approveToken = signQuickApproveToken({ workspaceId: workspace.id, submissionId: submission.id }, config.jwtSecret);
        quickApproveUrl = `${config.appUrl}/api/submissions/quick-approve/${approveToken}`;
        if (ownerUser?.email && emailService) {
          emailService
            .sendSubmissionApprovalEmail({
              to: ownerUser.email,
              workspaceName: workspace.name,
              customerName: customer.contactName,
              bountyTitle: bounty.title,
              rewardLabel: bounty.rewardLabel,
              quotePreview: distilledSummary.quote || distilledSummary.summary || 'Submitted for verification.',
              approveUrl: quickApproveUrl
            })
            .catch(() => {});
        }
      }

      return res.status(201).json({
        submission: autoResult ? autoResult.submission : submission,
        autoFulfilled: Boolean(autoResult),
        quickApproveAvailable: Boolean(quickApproveUrl)
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
