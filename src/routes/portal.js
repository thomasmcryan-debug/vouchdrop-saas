import express from 'express';
import { getPlan, isPaidPlan } from '../data/plans.js';
import {
  VOC_THEMES,
  getDefaultMultiYearTerms,
  getDefaultUpgradeCatalog,
  getVerticalVoice
} from '../data/templates.js';
import { signQuickApproveToken } from '../services/authCrypto.js';
import { distillSubmission, getReferenceCooldownStatus } from '../services/compliance.js';
import { fireLifecycleHook } from '../services/lifecycleEngine.js';
import { buildOfferUrl, buildPortalUrl, hasVerifiedCustomDomain } from '../services/urlHelper.js';

const SAFE_ASSET_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,700000}$/i;
const VALID_ASSET_CATS = new Set(['photo', 'case_study', 'referral_story', 'unboxing', 'review', 'freeform']);
const VALID_VOC_THEMES = new Set(VOC_THEMES.map((t) => t.id));

function serializePublicWorkspace(workspace) {
  const paid = isPaidPlan(workspace.plan);
  const voice = getVerticalVoice(workspace.businessType);
  const rawUpgrades =
    Array.isArray(workspace.upgradeCatalog) && workspace.upgradeCatalog.length > 0
      ? workspace.upgradeCatalog
      : getDefaultUpgradeCatalog(workspace.businessType);
  return {
    name: workspace.name,
    slug: workspace.slug,
    businessType: workspace.businessType,
    clubTitle: workspace.clubTitle || voice.clubName,
    voice,
    brandColor: workspace.brandColor,
    logoUrl: paid ? workspace.logoUrl || '' : '',
    whiteLabelEnabled: Boolean(paid && workspace.whiteLabelEnabled),
    customDomain: hasVerifiedCustomDomain(workspace) ? workspace.customDomain : '',
    pointsLabel: workspace.pointsLabel || voice.defaultPointsLabel || 'Renewal Credits',
    pointsPerDollar: Number(workspace.pointsPerDollar || 1),
    freeformEnabled: workspace.freeformEnabled !== false,
    freeformRewardCents: Number(workspace.freeformRewardCents ?? 25000),
    freeformRewardRail: workspace.freeformRewardRail || 'credit_note',
    referralWelcomeCents: Number(workspace.referralWelcomeCents ?? 25000),
    referralReferrerCents: Number(workspace.referralReferrerCents ?? 50000),
    tierThresholds: workspace.tierThresholds || { Regular: 0, Insider: 500, VIP: 1500, Ambassador: 5000 },
    upgradeCatalog: rawUpgrades.filter((u) => u && u.active !== false)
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

export function createPortalRouter({
  config,
  store,
  emailService,
  fulfillmentService,
  shopifyService,
  portalRateLimiter,
  emailAccessLimiter,
  walkInJoinIpLimiter,
  walkInJoinEmailLimiter
}) {
  const router = express.Router();
  const strictEmailLimiter = emailAccessLimiter || portalRateLimiter;
  const joinIpLimiter = walkInJoinIpLimiter || portalRateLimiter;
  const joinEmailLimiter = walkInJoinEmailLimiter || strictEmailLimiter;
  const recentEmailMap = new Map();
  const recentOwnerAlertMap = new Map();

  function evictExpired(map, ttlMs) {
    const cutoff = Date.now() - ttlMs;
    for (const [k, ts] of map.entries()) {
      if (ts < cutoff) map.delete(k);
    }
  }

  function checkEmailCooldown(workspaceId, email) {
    const key = `${workspaceId}:${email}`;
    const last = recentEmailMap.get(key) || 0;
    if (Date.now() - last < 90 * 1000) return false;
    recentEmailMap.set(key, Date.now());
    if (recentEmailMap.size > 2000) evictExpired(recentEmailMap, 90 * 1000);
    return true;
  }

  function checkOwnerNotifyCooldown(workspaceId, customerId) {
    const key = `${workspaceId}:${customerId}`;
    const last = recentOwnerAlertMap.get(key) || 0;
    if (Date.now() - last < 60 * 1000) return false;
    recentOwnerAlertMap.set(key, Date.now());
    if (recentOwnerAlertMap.size > 2000) evictExpired(recentOwnerAlertMap, 60 * 1000);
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
      const refCode = String(req.query.ref || '').trim().toUpperCase();
      let referrerFirstName = '';
      if (refCode) {
        const refMember = await store.findCustomerByMemberCode(workspace.id, refCode);
        if (refMember) {
          referrerFirstName = String(refMember.contactName || '').split(/\s+/)[0] || '';
        }
      }
      return res.json({
        workspace: serializePublicWorkspace(workspace),
        activeTaskCount: bounties.length,
        referrerFirstName: referrerFirstName || null,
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
  router.post('/email-access/:slug', joinIpLimiter, joinEmailLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Customer club board not found.' });

      const contactEmail = String(req.body?.email || '').trim().toLowerCase();
      const contactName = String(req.body?.name || '').trim() || contactEmail.split('@')[0];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return res.status(400).json({ error: 'Enter a valid email address to receive your private club pass.' });
      }

      const voice = getVerticalVoice(workspace.businessType);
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
          companyName: voice.defaultCompany,
          contactName: contactName.slice(0, 80),
          contactEmail
        });
      }

      const paid = isPaidPlan(workspace.plan);
      const portalUrl = buildPortalUrl(config, workspace, customer.magicToken);

      let deliveryMode = 'throttled';
      if (checkEmailCooldown(workspace.id, contactEmail)) {
        const emailResult = await emailService.sendCustomerMagicLink({
          to: customer.contactEmail,
          contactName: customer.contactName,
          workspaceName: workspace.name,
          portalUrl,
          renewalTargetDollars: Math.round(customer.renewalTargetCents / 100).toLocaleString(),
          businessType: workspace.businessType,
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

  // Self-Serve Walk-In QR Enrollment: two-tier Wi-Fi safe limiter + real two-sided ?ref=CLUB-* rewards
  router.post('/join/:slug', joinIpLimiter, joinEmailLimiter, async (req, res, next) => {
    try {
      const workspace = await store.findWorkspaceBySlug(req.params.slug);
      if (!workspace) return res.status(404).json({ error: 'Customer club board not found.' });

      const voice = getVerticalVoice(workspace.businessType);
      const contactName = String(req.body?.name || '').trim();
      const contactEmail = String(req.body?.email || '').trim().toLowerCase();
      const companyName = String(req.body?.companyName || '').trim() || voice.defaultCompany;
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
      let welcomeInstrument = null;
      let referrerRewarded = false;

      if (!customer) {
        const plan = getPlan(workspace.plan);
        const existingCount = (await store.listCustomers(workspace.id)).length;
        if (existingCount >= plan.customerLimit) {
          return res.status(403).json({
            error: 'This business club has reached its plan capacity.',
            code: 'CUSTOMER_LIMIT_REACHED'
          });
        }

        let referrer = null;
        if (referredByCode) {
          const foundRef = await store.findCustomerByMemberCode(workspace.id, referredByCode);
          if (foundRef && foundRef.contactEmail !== contactEmail) {
            referrer = foundRef;
          }
        }

        const defaultAcv = workspace.businessType === 'saas' ? 1200000 : workspace.businessType === 'smb_services' ? 300000 : 100000;
        const defaultTarget = workspace.businessType === 'saas' ? 50000 : workspace.businessType === 'smb_services' ? 20000 : 7500;
        const defaultCap = workspace.businessType === 'saas' ? 200000 : workspace.businessType === 'smb_services' ? 75000 : 25000;
        const tags = referrer ? [`ref:${referrer.memberCode}`, 'Referred Friend'] : referredByCode ? [`ref:${referredByCode}`] : [];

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
          referenceCooldownDays: 90,
          referredByCustomerId: referrer ? referrer.id : null
        });
        createdNew = true;

        // Two-sided referral loop: issue immediate Friend Welcome Code & reward referrer if auto-reward enabled
        if (referrer && shopifyService) {
          const welcomeCents = Number(workspace.referralWelcomeCents || 1000);
          if (welcomeCents > 0) {
            const rail =
              workspace.businessType === 'ecommerce_dtc' || (workspace.shopifyStoreDomain && isPaidPlan(workspace.plan))
                ? 'shopify_discount'
                : workspace.businessType === 'saas' || workspace.businessType === 'smb_services'
                  ? 'credit_note'
                  : 'store_voucher';
            welcomeInstrument = await shopifyService
              .issueInstrument({
                workspace,
                customer,
                instrumentType: rail,
                amountCents: welcomeCents,
                memo: `Welcome gift via ${referrer.contactName} (${referrer.memberCode})`
              })
              .catch(() => null);
          }

          if (workspace.referralAutoReward && fulfillmentService) {
            const refInst = await fulfillmentService
              .issueReferrerBonusIfEligible({ workspace, referredCustomer: customer })
              .catch(() => null);
            referrerRewarded = Boolean(refInst);
          }
        }

        await store.createAlert({
          workspaceId: workspace.id,
          alertType: 'new_member',
          severity: 'info',
          title: `New Club Member Joined: ${customer.contactName}`,
          message: referrer
            ? `${customer.contactName} joined via ${referrer.contactName}'s Friend Pass (${referrer.memberCode})${welcomeInstrument ? ` and received welcome code ${welcomeInstrument.code}` : ''}.`
            : `${customer.contactName} (${customer.contactEmail}) joined via self-serve QR/link (${customer.memberCode}).`,
          metadata: {
            customerId: customer.id,
            referredByCode: referredByCode || null,
            referredByCustomerId: referrer?.id || null,
            welcomeCode: welcomeInstrument?.code || null
          }
        });
      }

      const paid = isPaidPlan(workspace.plan);
      const portalUrl = buildPortalUrl(config, workspace, customer.magicToken);

      // For existing members, email their pass link instead of exposing their token/points to an unauthenticated caller
      if (!createdNew) {
        if (checkEmailCooldown(workspace.id, contactEmail)) {
          await emailService.sendCustomerMagicLink({
            to: customer.contactEmail,
            contactName: customer.contactName,
            workspaceName: workspace.name,
            portalUrl,
            renewalTargetDollars: Math.round(customer.renewalTargetCents / 100).toLocaleString(),
            businessType: workspace.businessType,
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
        welcomeInstrument,
        referrerRewarded,
        workspace: serializePublicWorkspace(workspace),
        customer: {
          id: customer.id,
          memberCode: customer.memberCode,
          tier: customer.tier,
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

  // Resolve either primary customer magicToken OR secondary stakeholder account_contact magicToken
  async function resolvePortalIdentity(magicToken) {
    const token = String(magicToken || '').trim();
    if (!token) return null;
    const customer = await store.findCustomerByMagicToken(token);
    if (customer) return { customer, actorContact: null };
    if (typeof store.findAccountContactByMagicToken === 'function') {
      const contact = await store.findAccountContactByMagicToken(token);
      if (contact) {
        const parentCustomer = await store.getCustomer(contact.workspaceId, contact.customerId);
        if (parentCustomer) {
          return {
            customer: parentCustomer,
            actorContact: {
              id: contact.id,
              name: contact.name,
              email: contact.email,
              title: contact.title,
              contactRole: contact.contactRole
            }
          };
        }
      }
    }
    return null;
  }

  // Public 1-Click Earned-Discount Renewal Offer Page (with interactive Multi-Year Term Selector)
  router.get('/offer/:offerToken', portalRateLimiter, async (req, res, next) => {
    try {
      const offer = await store.findRenewalOfferByToken(req.params.offerToken);
      if (!offer) return res.status(404).json({ error: 'Renewal offer link is invalid or expired.' });

      const workspace = await store.getWorkspace(offer.workspaceId);
      const customer = await store.getCustomer(offer.workspaceId, offer.customerId);
      if (!workspace || !customer) return res.status(404).json({ error: 'Renewal offer account not found.' });

      if (!offer.viewedAt) {
        const viewedAt = new Date().toISOString();
        await store.updateRenewalOffer(workspace.id, offer.id, { viewedAt }).catch(() => {});
        offer.viewedAt = viewedAt;
      }

      const [bounties, submissions, upgradeClaims, instruments] = await Promise.all([
        store.listBounties(workspace.id, { activeOnly: true }),
        store.listSubmissions(workspace.id, { customerId: customer.id }),
        store.listUpgradeClaims(workspace.id, { customerId: customer.id }),
        store.listInstruments(workspace.id, { customerId: customer.id })
      ]);

      const selectedSet = new Set(offer.selectedBountyIds || []);
      const eligibleBounties = selectedSet.size > 0 ? bounties.filter((b) => selectedSet.has(b.id)) : bounties;
      const approvedCount = submissions.filter((s) => s.status === 'approved').length;
      const claimedUpgradeCents = upgradeClaims
        .filter((u) => u.status !== 'cancelled' && u.status !== 'declined')
        .reduce((sum, u) => sum + Number(u.creditCostCents || 0), 0);
      const availableUpgradeCreditCents = Math.max(0, Number(customer.creditsEarnedCents || 0) - claimedUpgradeCents);
      const earnedTowardsOfferCents = Math.min(availableUpgradeCreditCents, Number(offer.maxDiscountCents || 0));
      const isExpired =
        offer.status === 'expired' ||
        (offer.expiresAt && !Number.isNaN(new Date(offer.expiresAt).getTime()) && new Date(offer.expiresAt).getTime() < Date.now());

      const multiYearTerms =
        Array.isArray(offer.multiYearTerms) && offer.multiYearTerms.length > 0
          ? offer.multiYearTerms
          : getDefaultMultiYearTerms();

      return res.json({
        workspace: serializePublicWorkspace(workspace),
        offer: {
          ...offer,
          isExpired,
          multiYearTerms,
          offerUrl: buildOfferUrl(config, workspace, offer.offerToken)
        },
        customer: {
          id: customer.id,
          companyName: customer.companyName,
          contactName: customer.contactName,
          acvCents: customer.acvCents,
          renewalDate: offer.renewalDate || customer.renewalDate,
          creditsEarnedCents: customer.creditsEarnedCents,
          annualCapCents: customer.annualCapCents,
          pointsBalance: customer.pointsBalance,
          tier: customer.tier
        },
        progress: {
          approvedActivities: approvedCount,
          requiredActivities: offer.requiredActivities,
          earnedTowardsOfferCents,
          remainingEarnableCents: Math.max(0, Number(offer.maxDiscountCents || 0) - earnedTowardsOfferCents),
          progressPct:
            offer.maxDiscountCents > 0 ? Math.min(100, Math.round((earnedTowardsOfferCents / offer.maxDiscountCents) * 100)) : 0,
          availableUpgradeCreditCents
        },
        portalToken: customer.magicToken,
        portalUrl: buildPortalUrl(config, workspace, customer.magicToken),
        isExpired: Boolean(isExpired),
        bounties: eligibleBounties,
        upgradeClaims,
        instruments
      });
    } catch (err) {
      return next(err);
    }
  });

  // Buyer selects a 1-Year / 2-Year / 3-Year renewal term directly on the Renewal Offer page
  router.post('/offer/:offerToken/select-term', portalRateLimiter, async (req, res, next) => {
    try {
      const offer = await store.findRenewalOfferByToken(req.params.offerToken);
      if (!offer) return res.status(404).json({ error: 'Renewal offer link is invalid or expired.' });
      if (
        offer.status === 'expired' ||
        (offer.expiresAt && !Number.isNaN(new Date(offer.expiresAt).getTime()) && new Date(offer.expiresAt).getTime() < Date.now())
      ) {
        return res.status(410).json({ error: 'This renewal offer has expired. Contact your account team for an updated link.' });
      }

      const workspace = await store.getWorkspace(offer.workspaceId);
      const customer = await store.getCustomer(offer.workspaceId, offer.customerId);
      if (!workspace || !customer) return res.status(404).json({ error: 'Renewal offer account not found.' });

      const requestedYears = Math.round(Number(req.body?.termYears || 1));
      const terms =
        Array.isArray(offer.multiYearTerms) && offer.multiYearTerms.length > 0
          ? offer.multiYearTerms
          : getDefaultMultiYearTerms();
      const matchedTerm = terms.find((t) => Number(t.years) === requestedYears);
      if (!matchedTerm) {
        return res.status(400).json({ error: 'Select one of the available renewal term options.' });
      }

      const buyerNote = String(req.body?.buyerNote || '').trim().slice(0, 400);
      const updated = await store.updateRenewalOffer(workspace.id, offer.id, {
        selectedTermYears: matchedTerm.years,
        status: 'accepted'
      });

      const annualValueDollars = Math.round(Number(offer.contractValueCents || customer.acvCents || 0) / 100);
      const multiYearDiscountDollars = Math.round((annualValueDollars * Number(matchedTerm.termDiscountPct || 0)) / 100);

      await store.createAlert({
        workspaceId: workspace.id,
        alertType: 'renewal_term_selected',
        severity: 'critical',
        title: `Renewal Term Selected: ${customer.companyName} (${matchedTerm.label || `${matchedTerm.years}-Year`})`,
        message: `${customer.contactName} selected the ${matchedTerm.label || `${matchedTerm.years}-Year`} renewal option (${matchedTerm.termDiscountPct}% multi-year discount, ${matchedTerm.creditMultiplier}x credit boost${matchedTerm.bonusPerk ? `, perk: ${matchedTerm.bonusPerk}` : ''}).${buyerNote ? ` Note: "${buyerNote}"` : ''}`,
        metadata: {
          offerId: offer.id,
          customerId: customer.id,
          termYears: matchedTerm.years,
          termDiscountPct: matchedTerm.termDiscountPct,
          creditMultiplier: matchedTerm.creditMultiplier,
          multiYearDiscountDollars
        }
      });

      const ownerUser = await store.findWorkspaceOwner(workspace.id);
      const alertTarget = workspace.alertEmail || ownerUser?.email;
      if (alertTarget && emailService) {
        await emailService
          .sendMerchantAlertEmail({
            to: alertTarget,
            workspaceName: workspace.name,
            severity: 'info',
            title: `${customer.companyName} locked in a ${matchedTerm.years}-Year Renewal Option`,
            message: `${customer.contactName} selected ${matchedTerm.label || `${matchedTerm.years}-Year`} on "${offer.title}" (${matchedTerm.termDiscountPct}% multi-year discount, ${matchedTerm.creditMultiplier}x earned-credit boost).${buyerNote ? ` Buyer note: "${buyerNote}"` : ''}`
          })
          .catch(() => {});
      }

      return res.json({
        ok: true,
        offer: updated,
        selectedTerm: matchedTerm
      });
    } catch (err) {
      return next(err);
    }
  });

  // Token-scoped Printable AP/AR Credit Memo for end-client champions & Finance AP contacts
  router.get('/:magicToken/instruments/:code/memo', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });
      const { customer } = identity;
      const workspace = await store.getWorkspace(customer.workspaceId);
      if (!workspace) return res.status(404).json({ error: 'Workspace not found.' });

      const clean = String(req.params.code || '').trim().toUpperCase();
      const inst = await store.findInstrumentByCode(workspace.id, clean);
      if (!inst || inst.customerId !== customer.id) {
        return res.status(404).json({ error: `Credit memo ${clean} not found for this account.` });
      }

      const [contacts, linkedSubmission] = await Promise.all([
        typeof store.listAccountContacts === 'function'
          ? store.listAccountContacts(workspace.id, { customerId: customer.id })
          : Promise.resolve([]),
        inst.submissionId ? store.getSubmission(workspace.id, inst.submissionId) : Promise.resolve(null)
      ]);
      const linkedBounty =
        linkedSubmission?.bountyId ? await store.getBounty(workspace.id, linkedSubmission.bountyId) : null;
      const financeContacts = contacts.filter((c) => c.contactRole === 'finance_ap');
      const amountCents = Number(inst.amountCents || 0);
      const remainingCents = Number(inst.remainingCents || 0);
      const redeemedCents = Math.max(0, amountCents - remainingCents);

      return res.json({
        memo: {
          memoNumber: inst.code,
          instrumentType: inst.instrumentType,
          status: inst.status,
          issuedAt: inst.issuedAt,
          expiresAt: inst.expiresAt,
          redeemedAt: inst.redeemedAt,
          currency: inst.currency || 'USD',
          amountCents,
          redeemedCents,
          remainingCents,
          discountPct: Number(inst.discountPct || 0),
          invoiceRef: inst.invoiceRef || '',
          orderRef: inst.orderRef || '',
          notes: inst.memo || '',
          redemptionHistory: Array.isArray(inst.redemptionHistory) ? inst.redemptionHistory : [],
          issuer: {
            workspaceName: workspace.name,
            logoUrl: workspace.logoUrl || '',
            brandColor: workspace.brandColor || '#0D7A52',
            whiteLabelEnabled: Boolean(workspace.whiteLabelEnabled)
          },
          account: {
            id: customer.id,
            companyName: customer.companyName,
            memberCode: customer.memberCode,
            contactName: customer.contactName,
            contactEmail: customer.contactEmail,
            crmExternalId: customer.crmExternalId || '',
            renewalDate: customer.renewalDate || '',
            acvCents: Number(customer.acvCents || 0),
            financeContacts
          },
          activity: linkedBounty ? { title: linkedBounty.title, bountyType: linkedBounty.bountyType } : null
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // Customer-facing magic-link portal (zero password required; works for primary champion OR secondary stakeholders)
  router.get('/:magicToken', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const { customer, actorContact } = identity;
      const workspace = await store.getWorkspace(customer.workspaceId);
      const [bounties, submissions, instruments, upgradeClaims, vocItems, activeOffers] = await Promise.all([
        store.listBounties(workspace.id, { activeOnly: true }),
        store.listSubmissions(workspace.id, { customerId: customer.id }),
        store.listInstruments(workspace.id, { customerId: customer.id }),
        store.listUpgradeClaims(workspace.id, { customerId: customer.id }),
        store.listVocFeedback(workspace.id, { customerId: customer.id }),
        store.listRenewalOffers(workspace.id, { customerId: customer.id })
      ]);

      const renewalProgressPct =
        customer.renewalTargetCents > 0
          ? Math.min(100, Math.round((customer.creditsEarnedCents / customer.renewalTargetCents) * 100))
          : 0;
      const remainingCapCents = Math.max(0, customer.annualCapCents - customer.creditsEarnedCents);
      const claimedUpgradeCents = upgradeClaims
        .filter((u) => u.status !== 'cancelled' && u.status !== 'declined')
        .reduce((sum, u) => sum + Number(u.creditCostCents || 0), 0);
      const availableUpgradeCreditCents = Math.max(0, Number(customer.creditsEarnedCents || 0) - claimedUpgradeCents);

      const enrichedBounties = bounties.map((b) => {
        const prior = submissions.filter((s) => s.bountyId === b.id && s.status !== 'rejected');
        let cooldownRemainingDays = 0;
        let nextAvailableDate = null;
        if (b.cooldownDays > 0 && prior.length > 0) {
          const latestMs = new Date(prior[0].createdAt).getTime();
          const elapsedDays = (Date.now() - latestMs) / (86400 * 1000);
          if (elapsedDays < b.cooldownDays) {
            cooldownRemainingDays = Math.ceil(b.cooldownDays - elapsedDays);
            nextAvailableDate = new Date(latestMs + b.cooldownDays * 86400 * 1000).toISOString().slice(0, 10);
          }
        }
        const limitReached = Boolean(b.maxCompletionsPerCustomer > 0 && prior.length >= b.maxCompletionsPerCustomer);
        return {
          ...b,
          eligibility: {
            available: !limitReached && cooldownRemainingDays === 0,
            completionsCount: prior.length,
            limitReached,
            cooldownRemainingDays,
            nextAvailableDate
          }
        };
      });

      const pointsPerDollar = Math.max(1, Number(workspace.pointsPerDollar || 1));
      const minPointsToRedeem = Math.max(50, pointsPerDollar * 5);
      const publicWs = serializePublicWorkspace(workspace);

      return res.json({
        workspace: publicWs,
        actorContact,
        customer: {
          id: customer.id,
          memberCode: customer.memberCode,
          tier: customer.tier,
          companyName: customer.companyName,
          contactName: actorContact ? actorContact.name : customer.contactName,
          primaryContactName: customer.contactName,
          acvCents: customer.acvCents,
          renewalDate: customer.renewalDate,
          renewalTargetCents: customer.renewalTargetCents,
          annualCapCents: customer.annualCapCents,
          creditsEarnedCents: customer.creditsEarnedCents,
          availableUpgradeCreditCents,
          pointsBalance: customer.pointsBalance,
          lifetimePoints: customer.lifetimePoints,
          remainingCapCents,
          renewalProgressPct,
          referenceStatus: getReferenceCooldownStatus(customer)
        },
        pointsShop: {
          pointsLabel: workspace.pointsLabel || 'Renewal Credits',
          pointsPerDollar,
          minPointsToRedeem,
          redeemableDollars: Math.floor(Number(customer.pointsBalance || 0) / pointsPerDollar)
        },
        upgradeCatalog: publicWs.upgradeCatalog,
        upgradeClaims,
        vocItems: vocItems.slice(0, 10),
        activeOffers: activeOffers
          .filter((o) => o.status !== 'expired')
          .map((o) => ({
            ...o,
            offerUrl: buildOfferUrl(config, workspace, o.offerToken)
          })),
        bounties: enrichedBounties,
        submissions,
        instruments
      });
    } catch (err) {
      return next(err);
    }
  });

  // Customer Portal: Trade earned credits for customizable Non-Tangible Upgrades (seats, usage, add-ons, SLA)
  router.post('/:magicToken/claim-upgrade', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const { customer, actorContact } = identity;
      const workspace = await store.getWorkspace(customer.workspaceId);
      const catalog =
        Array.isArray(workspace.upgradeCatalog) && workspace.upgradeCatalog.length > 0
          ? workspace.upgradeCatalog
          : getDefaultUpgradeCatalog(workspace.businessType);

      const upgradeId = String(req.body?.upgradeId || '').trim();
      const upgrade = catalog.find((u) => u && u.id === upgradeId && u.active !== false);
      if (!upgrade) {
        return res.status(404).json({ error: 'Selected upgrade option is unavailable.' });
      }

      const existingClaims = await store.listUpgradeClaims(workspace.id, { customerId: customer.id });
      const claimedCents = existingClaims
        .filter((u) => u.status !== 'cancelled' && u.status !== 'declined')
        .reduce((sum, u) => sum + Number(u.creditCostCents || 0), 0);
      const availableCreditCents = Math.max(0, Number(customer.creditsEarnedCents || 0) - claimedCents);
      const costCents = Math.max(0, Math.round(Number(upgrade.creditCostCents || 0)));

      if (availableCreditCents < costCents) {
        return res.status(409).json({
          error: `This upgrade requires $${(costCents / 100).toLocaleString()} in available earned credits (you currently have $${(availableCreditCents / 100).toLocaleString()} available).`,
          code: 'INSUFFICIENT_CREDITS',
          availableCreditCents,
          requiredCents: costCents
        });
      }

      const claim = await store.createUpgradeClaim({
        workspaceId: workspace.id,
        customerId: customer.id,
        upgradeId: upgrade.id,
        title: upgrade.title,
        category: upgrade.category || 'addon',
        creditCostCents: costCents,
        retailValueCents: Number(upgrade.retailValueCents || costCents),
        status: 'requested',
        fulfillmentNote: String(req.body?.notes || '').trim().slice(0, 400),
        requestedBy: actorContact ? `${actorContact.name} (${actorContact.title || actorContact.contactRole})` : customer.contactName
      });

      await store.createAlert({
        workspaceId: workspace.id,
        alertType: 'upgrade_claimed',
        severity: 'warning',
        title: `Upgrade Requested: ${customer.companyName} (${upgrade.title})`,
        message: `${claim.requestedBy} redeemed $${(costCents / 100).toLocaleString()} in earned credits for "${upgrade.title}"${upgrade.quantityLabel ? ` (${upgrade.quantityLabel})` : ''}. Provision in the Renewals & Upgrades queue.`,
        metadata: { claimId: claim.id, customerId: customer.id, upgradeId: upgrade.id, creditCostCents: costCents }
      });

      if (fulfillmentService && workspace.usageCreditWebhook) {
        await fulfillmentService
          .dispatchSafeWebhook({
            workspace,
            submissionId: null,
            url: workspace.usageCreditWebhook,
            channel: 'upgrade_claim',
            targetLabel: 'Non-Tangible Upgrade Provisioning Webhook',
            signWithSecret: workspace.usageWebhookSecret,
            payloadObj: {
              event: 'sharedterm.upgrade.claimed',
              claimId: claim.id,
              customerCompany: customer.companyName,
              customerEmail: customer.contactEmail,
              stripeCustomerId: customer.stripeCustomerId,
              upgradeId: upgrade.id,
              upgradeTitle: upgrade.title,
              upgradeCategory: upgrade.category,
              quantityLabel: upgrade.quantityLabel,
              creditCostCents: costCents
            }
          })
          .catch(() => {});
      }

      return res.status(201).json({
        ok: true,
        claim,
        availableUpgradeCreditCents: Math.max(0, availableCreditCents - costCents)
      });
    } catch (err) {
      return next(err);
    }
  });

  // Customer Portal: Embedded Voice of the Customer (VoC) Pulse & Feature Feedback Submission
  router.post('/:magicToken/voc', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const { customer, actorContact } = identity;
      const workspace = await store.getWorkspace(customer.workspaceId);

      const npsRaw = req.body?.npsScore;
      const npsScore =
        npsRaw === null || npsRaw === undefined || npsRaw === ''
          ? null
          : Math.max(0, Math.min(10, Math.round(Number(npsRaw))));
      const theme = VALID_VOC_THEMES.has(req.body?.theme) ? req.body.theme : 'product_gap';
      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();

      if (title.length < 3) {
        return res.status(400).json({ error: 'Please include a short headline (3+ characters) for your feedback.' });
      }

      let sentiment = 'passive';
      if (npsScore !== null) {
        if (npsScore >= 9) sentiment = 'promoter';
        else if (npsScore <= 6) sentiment = 'detractor';
        else sentiment = 'passive';
      } else if (['promoter', 'passive', 'detractor'].includes(req.body?.sentiment)) {
        sentiment = req.body.sentiment;
      }

      const isRisk = sentiment === 'detractor' || req.body?.urgency === 'renewal_risk';
      const item = await store.createVocFeedback({
        workspaceId: workspace.id,
        customerId: customer.id,
        contactName: actorContact ? actorContact.name : customer.contactName,
        contactEmail: actorContact ? actorContact.email : customer.contactEmail,
        source: 'portal_pulse',
        npsScore,
        sentiment,
        theme,
        urgency: isRisk ? 'renewal_risk' : 'medium',
        title: title.slice(0, 140),
        body: body.slice(0, 1500),
        status: 'new',
        arrImpactCents: customer.acvCents || 0
      });

      await store.createAlert({
        workspaceId: workspace.id,
        alertType: isRisk ? 'voc_renewal_risk' : 'voc_submitted',
        severity: isRisk ? 'critical' : 'info',
        title: isRisk
          ? `Renewal Risk VoC Signal: ${customer.companyName}${npsScore !== null ? ` (NPS ${npsScore}/10)` : ''}`
          : `New VoC Feedback: ${customer.companyName} (${title.slice(0, 60)})`,
        message: `${item.contactName} logged "${item.title}" [${theme}]. Account ARR at stake: $${Math.round((customer.acvCents || 0) / 100).toLocaleString()}.`,
        metadata: { vocId: item.id, customerId: customer.id, npsScore, sentiment, theme, arrImpactCents: customer.acvCents || 0 }
      });

      if (isRisk && emailService) {
        const ownerUser = await store.findWorkspaceOwner(workspace.id);
        const alertTarget = workspace.alertEmail || ownerUser?.email;
        if (alertTarget) {
          await emailService
            .sendMerchantAlertEmail({
              to: alertTarget,
              workspaceName: workspace.name,
              severity: 'warning',
              title: `Renewal Risk Alert: ${customer.companyName} logged detractor feedback`,
              message: `${item.contactName} submitted "${item.title}"${npsScore !== null ? ` with NPS ${npsScore}/10` : ''} ($${Math.round((customer.acvCents || 0) / 100).toLocaleString()} ARR). Review immediately in your Voice of Customer Hub.`
            })
            .catch(() => {});
        }
      }

      let lifecycleHook = null;
      if (sentiment === 'promoter' && npsScore !== null && npsScore >= 9) {
        lifecycleHook = await fireLifecycleHook({
          config,
          store,
          emailService,
          workspace,
          customer,
          eventType: 'nps_promoter',
          context: { vocId: item.id, npsScore, source: 'portal_voc' }
        }).catch(() => null);
      }

      return res.status(201).json({ ok: true, item, lifecycleHook });
    } catch (err) {
      return next(err);
    }
  });

  // Self-serve Points-to-Reward Shop (atomic points deduction -> tracked reward code, auto-refund on failure)
  router.post('/:magicToken/redeem-points', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });
      const { customer } = identity;

      const workspace = await store.getWorkspace(customer.workspaceId);
      const pointsPerDollar = Math.max(1, Number(workspace.pointsPerDollar || 1));
      const minPoints = Math.max(50, pointsPerDollar * 5);
      const pointsToRedeem = Math.round(Number(req.body?.pointsToRedeem || 0));

      if (!Number.isFinite(pointsToRedeem) || pointsToRedeem < minPoints) {
        return res.status(400).json({
          error: `Redeem at least ${minPoints} ${workspace.pointsLabel || 'Points'} at a time.`,
          code: 'MIN_POINTS_REQUIRED'
        });
      }

      const amountCents = Math.floor((pointsToRedeem / pointsPerDollar) * 100);
      if (amountCents < 100) {
        return res.status(400).json({ error: 'Points redemption must equal at least $1.00.' });
      }

      const deducted = await store.deductCustomerPointsAtomic(workspace.id, customer.id, pointsToRedeem);
      if (!deducted) {
        return res.status(409).json({
          error: `Not enough ${workspace.pointsLabel || 'Points'} in your balance.`,
          code: 'INSUFFICIENT_POINTS'
        });
      }

      const rail =
        workspace.businessType === 'ecommerce_dtc' || (workspace.shopifyStoreDomain && isPaidPlan(workspace.plan))
          ? 'shopify_discount'
          : workspace.businessType === 'saas' || workspace.businessType === 'smb_services'
            ? 'credit_note'
            : 'store_voucher';

      let instrument;
      try {
        instrument = await shopifyService.issueInstrument({
          workspace,
          customer: deducted,
          instrumentType: rail,
          amountCents,
          memo: `Points Shop: redeemed ${pointsToRedeem} ${workspace.pointsLabel || 'Points'}`
        });
      } catch (err) {
        // Atomic rollback refund of points if instrument creation fails
        await store
          .updateCustomer(workspace.id, customer.id, {
            pointsBalance: Number(deducted.pointsBalance || 0) + pointsToRedeem
          })
          .catch(() => {});
        throw err;
      }

      await store.createAlert({
        workspaceId: workspace.id,
        alertType: 'points_redeemed',
        severity: 'info',
        title: `Points Redeemed: ${customer.contactName} (${instrument.code})`,
        message: `${customer.contactName} converted ${pointsToRedeem} ${workspace.pointsLabel || 'Points'} into $${(amountCents / 100).toFixed(2)} (${instrument.code}).`,
        metadata: { customerId: customer.id, pointsToRedeem, code: instrument.code }
      });

      return res.status(201).json({
        ok: true,
        instrument,
        pointsBalance: deducted.pointsBalance,
        amountCents
      });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
      return next(err);
    }
  });

  // Submit a task OR a free-form brand assist (referral, case study, multi-photo upload, feedback, quote)
  router.post('/:magicToken/submissions', portalRateLimiter, async (req, res, next) => {
    try {
      const identity = await resolvePortalIdentity(req.params.magicToken);
      if (!identity) return res.status(404).json({ error: 'Portal link is invalid or expired.' });

      const { customer, actorContact } = identity;
      const workspace = await store.getWorkspace(customer.workspaceId);
      const rawBountyId = String(req.body?.bountyId || '').trim();
      const isFreeform = !rawBountyId || rawBountyId === 'freeform';

      let bounty = null;
      if (isFreeform) {
        if (workspace.freeformEnabled === false) {
          return res.status(403).json({
            error: 'Free-form advocacy submissions are currently paused. Pick an activity from the menu instead.',
            code: 'FREEFORM_DISABLED'
          });
        }
        const customerSubs = await store.listSubmissions(workspace.id, { customerId: customer.id });
        const freeformSubs = customerSubs.filter((s) => s.bountyType === 'freeform');
        const pendingCount = freeformSubs.filter((s) => s.status === 'pending').length;
        const last24hCount = freeformSubs.filter((s) => Date.now() - new Date(s.createdAt).getTime() < 86400 * 1000).length;
        if (pendingCount >= 5 || last24hCount >= 10) {
          return res.status(429).json({
            error: 'Free-form submission limit reached. Please wait for your pending items to be reviewed before sending more.',
            code: 'FREEFORM_RATE_LIMITED'
          });
        }
      } else {
        bounty = await store.getBounty(workspace.id, rawBountyId);
        if (!bounty || !bounty.active) return res.status(404).json({ error: 'Activity is unavailable.' });

        // Enforce per-company cooldown and max completions caps
        const priorSubs = (await store.listSubmissions(workspace.id, { customerId: customer.id })).filter(
          (s) => s.bountyId === bounty.id && s.status !== 'rejected'
        );
        if (bounty.maxCompletionsPerCustomer > 0 && priorSubs.length >= bounty.maxCompletionsPerCustomer) {
          return res.status(409).json({
            error: `Your account has reached the completion limit (${bounty.maxCompletionsPerCustomer}) for this activity.`,
            code: 'TASK_LIMIT_REACHED'
          });
        }
        if (bounty.cooldownDays > 0 && priorSubs.length > 0) {
          const latestTs = new Date(priorSubs[0].createdAt).getTime();
          const daysSince = (Date.now() - latestTs) / (86400 * 1000);
          if (daysSince < bounty.cooldownDays) {
            const waitDays = Math.ceil(bounty.cooldownDays - daysSince);
            return res.status(429).json({
              error: `Cooldown active for this activity. Available again in ${waitDays} day(s).`,
              code: 'TASK_COOLDOWN_ACTIVE'
            });
          }
        }
      }

      const payload = typeof req.body?.payload === 'object' && req.body.payload ? { ...req.body.payload } : {};
      if (actorContact) {
        payload.submittedByName = actorContact.name;
        payload.submittedByEmail = actorContact.email;
        payload.submittedByRole = actorContact.contactRole;
        if (!payload.authorTitle && actorContact.title) {
          payload.authorTitle = actorContact.title;
        }
      }
      const submitterDisplayName = actorContact ? actorContact.name : customer.contactName;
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
        const pPhone = String(payload.prospectPhone || '').trim();
        const hasValidEmail = pEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pEmail);
        const phoneDigits = pPhone.replace(/\D/g, '');
        const hasValidPhone = phoneDigits.length >= 7 && phoneDigits.length <= 15;
        if (!pName) {
          return res.status(400).json({ error: 'Provide your peer or executive contact name for referrals.' });
        }
        if (pEmail && !hasValidEmail) {
          return res.status(400).json({ error: 'Please enter a valid email address (or leave email blank and provide a phone number).' });
        }
        if (!hasValidEmail && !hasValidPhone) {
          return res.status(400).json({ error: 'Provide either a valid email address or a phone number (7+ digits) for your referral.' });
        }
      }

      // Support multi-photo uploads (up to 4) while staying 100% compatible with single assetDataUrl
      const rawUploads = [];
      if (Array.isArray(req.body?.assetUploads)) {
        for (const item of req.body.assetUploads.slice(0, 4)) {
          if (item && typeof item.dataUrl === 'string' && item.dataUrl.trim()) {
            rawUploads.push({
              dataUrl: item.dataUrl.trim(),
              fileName: String(item.fileName || '').trim().slice(0, 120)
            });
          }
        }
      }
      const singleDataUrl = String(req.body?.assetDataUrl || payload.assetDataUrl || '').trim();
      if (singleDataUrl && !rawUploads.length) {
        rawUploads.push({
          dataUrl: singleDataUrl,
          fileName: String(req.body?.assetFileName || payload.assetFileName || '').trim().slice(0, 120)
        });
      }

      for (const up of rawUploads) {
        if (!SAFE_ASSET_DATA_RE.test(up.dataUrl)) {
          return res.status(400).json({
            error: 'Uploaded images must be PNG, JPEG, WebP, or GIF under 500KB.',
            code: 'INVALID_ASSET_UPLOAD'
          });
        }
      }

      const assetExternalUrl = String(req.body?.assetExternalUrl || payload.assetExternalUrl || payload.socialUrl || '').trim();
      const assetCaption = String(req.body?.assetCaption || payload.notes || payload.outcome || '').trim().slice(0, 800);
      const assetCategory = VALID_ASSET_CATS.has(req.body?.assetCategory)
        ? req.body.assetCategory
        : isFreeform
          ? 'freeform'
          : bounty?.bountyType === 'case_study'
            ? 'case_study'
            : 'photo';

      if (assetExternalUrl && !isValidHttpUrl(assetExternalUrl)) {
        return res.status(400).json({
          error: 'External asset link must be a valid https:// or http:// URL.',
          code: 'INVALID_ASSET_URL'
        });
      }

      delete payload.assetDataUrl;

      const freeformCents = Number(workspace.freeformRewardCents ?? 25000);
      const freeformRail = workspace.freeformRewardRail || 'credit_note';
      const freeformPoints = Math.max(50, Math.round((freeformCents / 100) * Number(workspace.pointsPerDollar || 1)));
      const syntheticBounty = bounty || {
        id: null,
        bountyType: 'freeform',
        title: String(req.body?.freeformTitle || payload.title || 'Custom Client Contribution').trim().slice(0, 100),
        rewardRail: freeformRail,
        rewardAmountCents: freeformCents,
        pointsValue: freeformPoints,
        discountPct: freeformCents === 0 ? workspace.defaultDiscountPct || 10 : 0,
        rewardLabel:
          freeformCents > 0
            ? `$${(freeformCents / 100).toFixed(freeformCents % 100 === 0 ? 0 : 2)} ${freeformRail === 'credit_note' ? 'Credit Note' : freeformRail === 'shopify_discount' ? 'Discount Code' : 'Renewal Credit'} (${freeformPoints} ${workspace.pointsLabel || 'Credits'})`
            : `${freeformPoints} ${workspace.pointsLabel || 'Credits'}`,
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

      // Automatically capture structured Voice of the Customer (VoC) record on product_feedback submissions
      if (syntheticBounty.bountyType === 'product_feedback' && typeof store.createVocFeedback === 'function') {
        const vocNpsRaw = payload.npsScore;
        const vocNps =
          vocNpsRaw !== undefined && vocNpsRaw !== null && vocNpsRaw !== ''
            ? Math.max(0, Math.min(10, Math.round(Number(vocNpsRaw))))
            : null;
        const vocTheme = VALID_VOC_THEMES.has(payload.vocTheme) ? payload.vocTheme : 'product_gap';
        const vocSentiment =
          vocNps !== null ? (vocNps >= 9 ? 'promoter' : vocNps <= 6 ? 'detractor' : 'passive') : 'passive';
        await store
          .createVocFeedback({
            workspaceId: workspace.id,
            customerId: customer.id,
            submissionId: submission.id,
            contactName: submitterDisplayName,
            contactEmail: actorContact ? actorContact.email : customer.contactEmail,
            source: 'bounty_feedback',
            npsScore: vocNps,
            sentiment: vocSentiment,
            theme: vocTheme,
            urgency: vocSentiment === 'detractor' ? 'renewal_risk' : 'medium',
            title: String(distilledSummary?.ticketTitle || payload.title || syntheticBounty.title).slice(0, 140),
            body: String(payload.feedback || payload.notes || distilledSummary?.summary || '').slice(0, 1500),
            status: 'new',
            arrImpactCents: customer.acvCents || 0
          })
          .catch(() => {});
      }

      const initialAssetStatus = syntheticBounty.autoApprove ? 'approved' : 'pending';
      const uploadedAssets = [];
      if (rawUploads.length > 0) {
        for (let idx = 0; idx < rawUploads.length; idx += 1) {
          const up = rawUploads[idx];
          const mimeMatch = up.dataUrl.match(/^data:(image\/[a-z]+);base64,/i);
          const created = await store.createCustomerAsset({
            workspaceId: workspace.id,
            customerId: customer.id,
            submissionId: submission.id,
            assetCategory,
            status: initialAssetStatus,
            title: rawUploads.length > 1 ? `${syntheticBounty.title} (${idx + 1}/${rawUploads.length})` : syntheticBounty.title,
            caption: assetCaption || distilledSummary.quote || distilledSummary.summary || '',
            fileName: up.fileName || `member-upload-${Date.now()}-${idx + 1}.png`,
            mimeType: mimeMatch ? mimeMatch[1] : '',
            dataUrl: up.dataUrl,
            externalUrl: idx === 0 ? assetExternalUrl.slice(0, 400) : '',
            usageRightsGranted: publishConsent || Boolean(req.body?.usageRightsGranted),
            tags: [syntheticBounty.bountyType, customer.tier || 'Regular']
          });
          uploadedAssets.push(created);
        }
      } else if (assetExternalUrl || isFreeform || (bounty?.bountyType === 'case_study' && assetCaption)) {
        const created = await store.createCustomerAsset({
          workspaceId: workspace.id,
          customerId: customer.id,
          submissionId: submission.id,
          assetCategory,
          status: initialAssetStatus,
          title: syntheticBounty.title,
          caption: assetCaption || distilledSummary.quote || distilledSummary.summary || '',
          fileName: '',
          mimeType: '',
          dataUrl: '',
          externalUrl: assetExternalUrl.slice(0, 400),
          usageRightsGranted: publishConsent || Boolean(req.body?.usageRightsGranted),
          tags: [syntheticBounty.bountyType, customer.tier || 'Regular']
        });
        uploadedAssets.push(created);
      }

      const uploadedAsset = uploadedAssets[0] || null;
      const ownerUser = await store.findWorkspaceOwner(workspace.id);

      // Instant Referral Lead Alert: fire immediately on submission so Sales/CSM never waits for reward approval
      if (syntheticBounty.bountyType === 'referral') {
        const refInfo = distilledSummary || {};
        if (emailService) {
          const teamUsers = typeof store.listUsersByWorkspace === 'function' ? await store.listUsersByWorkspace(workspace.id) : [];
          const recipientSet = new Set();
          if (ownerUser?.email) recipientSet.add(ownerUser.email.toLowerCase());
          if (workspace.alertEmail) recipientSet.add(workspace.alertEmail.toLowerCase());
          for (const u of teamUsers) {
            if ((u.workspaceRole === 'owner' || u.workspaceRole === 'manager') && u.email) {
              recipientSet.add(u.email.toLowerCase());
            }
          }
          const recipients = Array.from(recipientSet);
          if (recipients.length) {
            await emailService
              .sendReferralAlert({
                to: recipients.length === 1 ? recipients[0] : recipients,
                workspaceName: workspace.name,
                referrerCompany: customer.companyName,
                referrerName: submitterDisplayName,
                prospectName: refInfo.prospectName || 'Referred Contact',
                prospectCompany: refInfo.prospectCompany || 'Warm Lead',
                prospectEmail: refInfo.prospectEmail || '',
                prospectPhone: refInfo.prospectPhone || '',
                context: refInfo.context || '',
                statusLabel: 'NEW WARM LEAD - UNVERIFIED REWARD'
              })
              .catch(() => {});
          }
        }
        if (fulfillmentService) {
          await fulfillmentService
            .dispatchSafeWebhook({
              workspace,
              submissionId: submission.id,
              url: workspace.slackSalesWebhook,
              channel: 'sales_csm_alert',
              targetLabel: 'Instant Referral Lead Alert',
              payloadObj: {
                status: 'pending_verification',
                text: `[SharedTerm Instant Lead] ${submitterDisplayName} (${customer.companyName}) referred ${refInfo.prospectName || 'a contact'} (${refInfo.prospectEmail || ''}${refInfo.prospectPhone ? ` | ${refInfo.prospectPhone}` : ''}).`,
                customerCompany: customer.companyName,
                summary: refInfo
              }
            })
            .catch(() => {});
        }
        payload._referralAlertSent = true;
        await store.updateSubmission(workspace.id, submission.id, { payload }).catch(() => {});
        submission.payload = payload;
      }

      const isReferralSub = syntheticBounty.bountyType === 'referral';
      await store.createAlert({
        workspaceId: workspace.id,
        alertType: isReferralSub ? 'referral_lead' : uploadedAsset ? 'new_asset' : 'new_submission',
        severity: isReferralSub ? 'critical' : 'info',
        title: isReferralSub
          ? `Warm Referral Lead: ${distilledSummary?.prospectName || 'Referred Contact'} (via ${customer.contactName})`
          : `${customer.contactName} submitted "${syntheticBounty.title}"`,
        message: isReferralSub
          ? `Contact: ${distilledSummary?.prospectEmail || 'N/A'}${distilledSummary?.prospectPhone ? ` | ${distilledSummary.prospectPhone}` : ''}. Routed immediately to Sales/Dispatch (reward pending verification).`
          : uploadedAsset
            ? `Includes ${uploadedAssets.length} brand asset(s) ready for review & export (${uploadedAsset.usageRightsGranted ? 'Marketing Rights Cleared' : 'Internal Only'}).`
            : `Pending review for ${syntheticBounty.rewardLabel}.`,
        metadata: { submissionId: submission.id, customerId: customer.id, assetId: uploadedAsset?.id || null }
      });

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
        uploadedAssetsCount: uploadedAssets.length,
        autoFulfilled: Boolean(autoResult),
        quickApproveAvailable: Boolean(quickApproveUrl)
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
