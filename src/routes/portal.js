import express from 'express';
import { getPlan, isPaidPlan } from '../data/plans.js';
import { signQuickApproveToken } from '../services/authCrypto.js';
import { distillSubmission, getReferenceCooldownStatus } from '../services/compliance.js';

const SAFE_ASSET_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,700000}$/i;
const VALID_ASSET_CATS = new Set(['photo', 'case_study', 'referral_story', 'unboxing', 'review', 'freeform']);

function serializePublicWorkspace(workspace) {
  const paid = isPaidPlan(workspace.plan);
  return {
    name: workspace.name,
    slug: workspace.slug,
    businessType: workspace.businessType,
    brandColor: workspace.brandColor,
    logoUrl: paid ? workspace.logoUrl || '' : '',
    whiteLabelEnabled: Boolean(paid && workspace.whiteLabelEnabled),
    customDomain: paid ? workspace.customDomain || '' : '',
    pointsLabel: workspace.pointsLabel || 'Points'
  };
}

function isValidHttpUrl(raw) {
  if (!raw) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createPortalRouter({ config, store, emailService, fulfillmentService, portalRateLimiter, emailAccessLimiter }) {
  const router = express.Router();
  const strictAccessLimiter = emailAccessLimiter || portalRateLimiter;
  const recentEmailMap = new Map();
  const recentOwnerAlertMap = new Map();

  function checkEmailCooldown(workspaceId, email) {
    const key = `${workspaceId}:${email}`;
    const last = recentEmailMap.get(key) || 0;
    if (Date.now() - last < 90 * 1000) return false;
    recentEmailMap.set(key, Date.now());
    if (recentEmailMap.size > 2000) recentEmailMap.clear();
    return true;
  }

  function checkOwnerNotifyCooldown(workspaceId, customerId) {
    const key = `${workspaceId}:${customerId}`;
    const last = recentOwnerAlertMap.get(key) || 0;
    if (Date.now() - last < 60 * 1000) return false;
    recentOwnerAlertMap.set(key, Date.now());
    if (recentOwnerAlertMap.size > 2000) recentOwnerAlertMap.clear();
    return true;
  }

  // Resolve custom domain host -> branded club workspace (uses Host header / req.hostname only)
  router.get('/resolve-host', portalRateLimiter, async (req, res, next) => {
    try {
      const host = String(req.hostname || '').trim().toLowerCase();
      if (!host) return res.status(404).json({ error: 'Host not mapped.' });
      const workspace = await store.findWorkspaceByCustomDomain(host);
      if (!workspace || !isPaidPlan(workspace.plan)) {
        return res.status(404).json({ error: 'Custom domain not mapped to an active paid club.' });
      }
      if (config.isProduction && !workspace.customDomainVerified) {
        return res.status(404).json({ error: 'Custom domain pending DNS verification.' });
      }
      return res.json({ workspace: serializePublicWorkspace(workspace) });
    } catch (err) {
      return next(err);
    }
  });

  // Public Counter QR / Branded URL Walk-In Info (vouchdrop.com/<slug> or custom domain)
  async function handleJoinInfo(req, res, next) {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Customer club board not found.' });
      const bounties = await store.listBounties(workspace.id, { activeOnly: true });
      return res.json({
        workspace: serializePublicWorkspace(workspace),
        activeTaskCount: bounties.length,
        featuredRewards: bounties.slice(0, 4).map((b) => ({
          id: b.id,
          title: b.title,
          rewardLabel: b.rewardLabel,
          pointsValue: b.pointsValue
        }))
      });
    } catch (err) {
      return next(err);
    }
  }

  router.get('/join/:slug', portalRateLimiter, handleJoinInfo);
  router.get('/brand/:slug', portalRateLimiter, handleJoinInfo);

  // Email-me-my-pass frictionless access (NEVER leaks magicToken or portalUrl in HTTP response)
  router.post('/email-access/:slug', strictAccessLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Customer club board not found.' });

      const contactEmail = String(req.body?.email || '').trim().toLowerCase();
      const contactName = String(req.body?.name || '').trim() || contactEmail.split('@')[0];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return res.status(400).json({ error: 'Enter a valid email address to receive your private club pass.' });
      }

      let customer = await store.findCustomerByEmail(workspace.id, contactEmail);
      if (!customer) {
        const plan = getPlan(workspace.plan);
        const existingCount = (await store.listCustomers(workspace.id)).length;
        if (existingCount >= plan.customerLimit) {
          return res.status(403).json({
            error: 'This business club has reached its plan capacity.',
            code: 'CUSTOMER_LIMIT_REACHED'
          });
        }
        customer = await store.createCustomer({
          workspaceId: workspace.id,
          companyName: 'Club Member',
          contactName: contactName.slice(0, 80),
          contactEmail
        });
      }

      const paid = isPaidPlan(workspace.plan);
      const portalUrl =
        paid && workspace.customDomain
          ? `https://${workspace.customDomain}/#portal/${customer.magicToken}`
          : `${config.appUrl}/#portal/${customer.magicToken}`;

      let deliveryMode = 'throttled';
      if (checkEmailCooldown(workspace.id, contactEmail)) {
        const emailResult = await emailService.sendCustomerMagicLink({
          to: customer.contactEmail,
          contactName: customer.contactName,
          workspaceName: workspace.name,
          portalUrl,
          renewalTargetDollars: Math.round(customer.renewalTargetCents / 100).toLocaleString(),
          brand: {
            whiteLabel: Boolean(paid && workspace.whiteLabelEnabled),
            logoUrl: paid ? workspace.logoUrl : '',
            brandColor: workspace.brandColor
          }
        });
        deliveryMode = emailResult.mode;
      }

      return res.json({
        ok: true,
        emailedTo: customer.contactEmail,
        deliveryMode,
        message: 'Check your inbox for your private zero-password Member Pass link.'
      });
    } catch (err) {
      return next(err);
    }
  });

  // Self-Serve Walk-In QR Enrollment: brand-new members enter immediately; existing emails receive their pass via email (prevents IDOR takeover)
  router.post('/join/:slug', strictAccessLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Customer club board not found.' });

      const contactName = String(req.body?.name || '').trim();
      const contactEmail = String(req.body?.email || '').trim().toLowerCase();
      const companyName = String(req.body?.companyName || '').trim() || 'Walk-In Regular';
      const referredByCode = String(req.body?.referredByCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 24);

      if (contactName.length < 2 || contactName.length > 80) {
        return res.status(400).json({ error: 'Please enter your name (2 to 80 characters).' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email so we can deliver your voucher or credit.' });
      }

      let customer = await store.findCustomerByEmail(workspace.id, contactEmail);
      let createdNew = false;

      if (!customer) {
        const plan = getPlan(workspace.plan);
        const existingCount = (await store.listCustomers(workspace.id)).length;
        if (existingCount >= plan.customerLimit) {
          return res.status(403).json({
            error: 'This business club has reached its plan capacity.',
            code: 'CUSTOMER_LIMIT_REACHED'
          });
        }

        const defaultAcv = workspace.businessType === 'saas' ? 1200000 : workspace.businessType === 'smb_services' ? 300000 : 100000;
        const defaultTarget = workspace.businessType === 'saas' ? 50000 : workspace.businessType === 'smb_services' ? 20000 : 7500;
        const defaultCap = workspace.businessType === 'saas' ? 200000 : workspace.businessType === 'smb_services' ? 75000 : 25000;
        const tags = referredByCode ? [`ref:${referredByCode}`] : [];

        customer = await store.createCustomer({
          workspaceId: workspace.id,
          companyName: companyName.slice(0, 80),
          contactName,
          contactEmail,
          tags,
          acvCents: defaultAcv,
          renewalTargetCents: defaultTarget,
          annualCapCents: defaultCap,
          referenceEligible: true,
          referenceCooldownDays: 90
        });
        createdNew = true;

        await store.createAlert({
          workspaceId: workspace.id,
          alertType: 'new_member',
          severity: 'info',
          title: `New Club Member Joined: ${customer.contactName}`,
          message: referredByCode
            ? `${customer.contactName} (${customer.contactEmail}) joined via Friend Pass ${referredByCode} (${customer.memberCode}).`
            : `${customer.contactName} (${customer.contactEmail}) joined via self-serve QR/link (${customer.memberCode}).`,
          metadata: { customerId: customer.id, referredByCode: referredByCode || null }
        });
      }

      const paid = isPaidPlan(workspace.plan);
      const portalUrl =
        paid && workspace.customDomain
          ? `https://${workspace.customDomain}/#portal/${customer.magicToken}`
          : `${config.appUrl}/#portal/${customer.magicToken}`;

      // For existing members, email their pass link instead of exposing their token/points to an unauthenticated caller
      if (!createdNew) {
        if (checkEmailCooldown(workspace.id, contactEmail)) {
          await emailService.sendCustomerMagicLink({
            to: customer.contactEmail,
            contactName: customer.contactName,
            workspaceName: workspace.name,
            portalUrl,
            renewalTargetDollars: Math.round(customer.renewalTargetCents / 100).toLocaleString(),
            brand: {
              whiteLabel: Boolean(paid && workspace.whiteLabelEnabled),
              logoUrl: paid ? workspace.logoUrl : '',
              brandColor: workspace.brandColor
            }
          });
        }
        return res.status(200).json({
          createdNew: false,
          emailed: true,
          message: 'Welcome back! We emailed your private Member Pass link to that address.',
          workspace: serializePublicWorkspace(workspace)
        });
      }

      return res.status(201).json({
        createdNew: true,
        magicToken: customer.magicToken,
        portalUrl,
        workspace: serializePublicWorkspace(workspace),
        customer: {
          id: customer.id,
          memberCode: customer.memberCode,
          contactName: customer.contactName,
          companyName: customer.companyName,
          creditsEarnedCents: customer.creditsEarnedCents,
          pointsBalance: customer.pointsBalance
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Customer-facing magic-link portal (zero password required)
  router.get('/:magicToken', portalRateLimiter, async (req, res, next) => {
    try {
      const customer = await store.findCustomerByMagicToken(req.params.magicToken);
      if (!customer) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const workspace = await store.getWorkspace(customer.workspaceId);
      const [bounties, submissions, instruments] = await Promise.all([
        store.listBounties(workspace.id, { activeOnly: true }),
        store.listSubmissions(workspace.id, { customerId: customer.id }),
        store.listInstruments(workspace.id, { customerId: customer.id })
      ]);

      const renewalProgressPct =
        customer.renewalTargetCents > 0
          ? Math.min(100, Math.round((customer.creditsEarnedCents / customer.renewalTargetCents) * 100))
          : 0;
      const remainingCapCents = Math.max(0, customer.annualCapCents - customer.creditsEarnedCents);

      return res.json({
        workspace: serializePublicWorkspace(workspace),
        customer: {
          id: customer.id,
          memberCode: customer.memberCode,
          tier: customer.tier,
          companyName: customer.companyName,
          contactName: customer.contactName,
          renewalDate: customer.renewalDate,
          renewalTargetCents: customer.renewalTargetCents,
          annualCapCents: customer.annualCapCents,
          creditsEarnedCents: customer.creditsEarnedCents,
          pointsBalance: customer.pointsBalance,
          lifetimePoints: customer.lifetimePoints,
          remainingCapCents,
          renewalProgressPct,
          referenceStatus: getReferenceCooldownStatus(customer)
        },
        bounties,
        submissions,
        instruments
      });
    } catch (err) {
      return next(err);
    }
  });

  // Submit a task OR a free-form brand assist (referral, case study, photo upload, unboxing, quote)
  router.post('/:magicToken/submissions', portalRateLimiter, async (req, res, next) => {
    try {
      const customer = await store.findCustomerByMagicToken(req.params.magicToken);
      if (!customer) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const workspace = await store.getWorkspace(customer.workspaceId);
      const rawBountyId = String(req.body?.bountyId || '').trim();
      const isFreeform = !rawBountyId || rawBountyId === 'freeform';

      let bounty = null;
      if (isFreeform) {
        const customerSubs = await store.listSubmissions(workspace.id, { customerId: customer.id });
        const freeformSubs = customerSubs.filter((s) => s.bountyType === 'freeform');
        const pendingCount = freeformSubs.filter((s) => s.status === 'pending').length;
        const last24hCount = freeformSubs.filter((s) => Date.now() - new Date(s.createdAt).getTime() < 86400 * 1000).length;
        if (pendingCount >= 5 || last24hCount >= 10) {
          return res.status(429).json({
            error: 'Free-form drop limit reached. Please wait for your pending drops to be reviewed before sending more.',
            code: 'FREEFORM_RATE_LIMITED'
          });
        }
      } else {
        bounty = await store.getBounty(workspace.id, rawBountyId);
        if (!bounty || !bounty.active) return res.status(404).json({ error: 'Task is unavailable.' });

        // Enforce per-customer cooldown and max completions caps
        const priorSubs = (await store.listSubmissions(workspace.id, { customerId: customer.id })).filter(
          (s) => s.bountyId === bounty.id && s.status !== 'rejected'
        );
        if (bounty.maxCompletionsPerCustomer > 0 && priorSubs.length >= bounty.maxCompletionsPerCustomer) {
          return res.status(409).json({
            error: `You have reached the completion limit (${bounty.maxCompletionsPerCustomer}) for this task.`,
            code: 'TASK_LIMIT_REACHED'
          });
        }
        if (bounty.cooldownDays > 0 && priorSubs.length > 0) {
          const latestTs = new Date(priorSubs[0].createdAt).getTime();
          const daysSince = (Date.now() - latestTs) / (86400 * 1000);
          if (daysSince < bounty.cooldownDays) {
            const waitDays = Math.ceil(bounty.cooldownDays - daysSince);
            return res.status(429).json({
              error: `Cooldown active for this task. Available again in ${waitDays} day(s).`,
              code: 'TASK_COOLDOWN_ACTIVE'
            });
          }
        }
      }

      const payload = typeof req.body?.payload === 'object' && req.body.payload ? { ...req.body.payload } : {};
      const publishConsent = Boolean(req.body?.publishConsent);
      const ftcDisclosed = Boolean(req.body?.ftcDisclosed);

      if (bounty?.ftcDisclosureRequired && !ftcDisclosed) {
        return res.status(400).json({
          error: 'Please confirm that your review is honest and includes standard FTC incentive disclosure.',
          code: 'FTC_DISCLOSURE_REQUIRED'
        });
      }

      if (bounty?.bountyType === 'referral') {
        const pName = String(payload.prospectName || '').trim();
        const pEmail = String(payload.prospectEmail || '').trim();
        if (!pName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pEmail)) {
          return res.status(400).json({ error: 'Provide your friend or peer name and a valid email for referrals.' });
        }
      }

      let uploadedAsset = null;
      const assetDataUrl = String(req.body?.assetDataUrl || payload.assetDataUrl || '').trim();
      const assetExternalUrl = String(req.body?.assetExternalUrl || payload.assetExternalUrl || '').trim();
      const assetFileName = String(req.body?.assetFileName || payload.assetFileName || '').trim().slice(0, 120);
      const assetCaption = String(req.body?.assetCaption || payload.notes || payload.outcome || '').trim().slice(0, 800);
      const assetCategory = VALID_ASSET_CATS.has(req.body?.assetCategory)
        ? req.body.assetCategory
        : isFreeform
          ? 'freeform'
          : bounty?.bountyType === 'case_study'
            ? 'case_study'
            : 'photo';

      if (assetDataUrl && !SAFE_ASSET_DATA_RE.test(assetDataUrl)) {
        return res.status(400).json({
          error: 'Uploaded images must be PNG, JPEG, WebP, or GIF under 500KB.',
          code: 'INVALID_ASSET_UPLOAD'
        });
      }
      if (assetExternalUrl && !isValidHttpUrl(assetExternalUrl)) {
        return res.status(400).json({
          error: 'External asset link must be a valid https:// or http:// URL.',
          code: 'INVALID_ASSET_URL'
        });
      }

      delete payload.assetDataUrl;

      const syntheticBounty = bounty || {
        id: null,
        bountyType: 'freeform',
        title: String(req.body?.freeformTitle || payload.title || 'Free-Form Brand Assist').trim().slice(0, 100),
        rewardRail: workspace.businessType === 'saas' ? 'credit_note' : 'store_voucher',
        rewardAmountCents: workspace.businessType === 'saas' ? 5000 : 1500,
        pointsValue: 150,
        discountPct: workspace.defaultDiscountPct || 15,
        rewardLabel: workspace.businessType === 'saas' ? '$50 Insider Credit Note (150 pts)' : '$15 Insider Voucher (150 pts)',
        routingTarget: 'proof_wall',
        ftcDisclosureRequired: false,
        autoApprove: false
      };

      const distilledSummary = await distillSubmission({ config, bounty: syntheticBounty, customer, payload });

      const submission = await store.createSubmission({
        workspaceId: workspace.id,
        customerId: customer.id,
        bountyId: bounty ? bounty.id : null,
        bountyType: syntheticBounty.bountyType,
        status: 'pending',
        payload,
        distilledSummary,
        publishConsent,
        ftcDisclosed,
        rewardRail: syntheticBounty.rewardRail,
        rewardAmountCents: syntheticBounty.rewardAmountCents,
        pointsAwarded: syntheticBounty.pointsValue || 100,
        rewardLabel: syntheticBounty.rewardLabel
      });

      if (assetDataUrl || assetExternalUrl || isFreeform || (bounty?.bountyType === 'case_study' && assetCaption)) {
        const mimeMatch = assetDataUrl.match(/^data:(image\/[a-z]+);base64,/i);
        uploadedAsset = await store.createCustomerAsset({
          workspaceId: workspace.id,
          customerId: customer.id,
          submissionId: submission.id,
          assetCategory,
          title: syntheticBounty.title,
          caption: assetCaption || distilledSummary.quote || distilledSummary.summary || '',
          fileName: assetFileName || (assetDataUrl ? `member-upload-${Date.now()}.png` : ''),
          mimeType: mimeMatch ? mimeMatch[1] : '',
          dataUrl: assetDataUrl,
          externalUrl: assetExternalUrl.slice(0, 400),
          usageRightsGranted: publishConsent || Boolean(req.body?.usageRightsGranted),
          tags: [syntheticBounty.bountyType, customer.tier || 'Regular']
        });
      }

      await store.createAlert({
        workspaceId: workspace.id,
        alertType: uploadedAsset ? 'new_asset' : 'new_submission',
        severity: 'info',
        title: `${customer.contactName} submitted "${syntheticBounty.title}"`,
        message: uploadedAsset
          ? `Includes a brand asset ready for review & export (${uploadedAsset.usageRightsGranted ? 'Marketing Rights Cleared' : 'Internal Only'}).`
          : `Pending review for ${syntheticBounty.rewardLabel}.`,
        metadata: { submissionId: submission.id, customerId: customer.id, assetId: uploadedAsset?.id || null }
      });

      const ownerUser = await store.findWorkspaceOwner(workspace.id);
      let autoResult = null;
      let quickApproveUrl = '';

      if (syntheticBounty.autoApprove) {
        autoResult = await fulfillmentService.approveAndFulfill({
          workspace,
          ownerUser,
          submission,
          customer,
          bounty: syntheticBounty,
          reviewerNote: 'Auto-approved via task policy'
        });
      } else {
        const approveToken = signQuickApproveToken({ workspaceId: workspace.id, submissionId: submission.id }, config.jwtSecret);
        quickApproveUrl = `${config.appUrl}/api/submissions/quick-approve/${approveToken}`;
        if (ownerUser?.email && emailService && checkOwnerNotifyCooldown(workspace.id, customer.id)) {
          emailService
            .sendSubmissionApprovalEmail({
              to: ownerUser.email,
              workspaceName: workspace.name,
              customerName: customer.contactName,
              bountyTitle: syntheticBounty.title,
              rewardLabel: syntheticBounty.rewardLabel,
              quotePreview: distilledSummary.quote || distilledSummary.summary || assetCaption || 'Submitted for verification.',
              approveUrl: quickApproveUrl
            })
            .catch(() => {});
        }
      }

      return res.status(201).json({
        submission: autoResult ? autoResult.submission : submission,
        uploadedAsset,
        autoFulfilled: Boolean(autoResult),
        quickApproveAvailable: Boolean(quickApproveUrl)
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
