import crypto from 'node:crypto';
import Stripe from 'stripe';
import { isPaidPlan } from '../data/plans.js';
import { assertSafeOutboundUrl } from './ssrfGuard.js';
import { sanitizeProofCompany } from './compliance.js';

const TIER_ORDER = ['Regular', 'Insider', 'VIP', 'Ambassador'];

export function computeMemberTier(lifetimePoints = 0, currentTier = 'Regular', thresholds = {}) {
  const t = {
    Regular: Number(thresholds.Regular ?? 0),
    Insider: Number(thresholds.Insider ?? 500),
    VIP: Number(thresholds.VIP ?? 1500),
    Ambassador: Number(thresholds.Ambassador ?? 5000)
  };
  let earned = 'Regular';
  if (lifetimePoints >= t.Ambassador) earned = 'Ambassador';
  else if (lifetimePoints >= t.VIP) earned = 'VIP';
  else if (lifetimePoints >= t.Insider) earned = 'Insider';

  const currentIdx = TIER_ORDER.indexOf(currentTier);
  const earnedIdx = TIER_ORDER.indexOf(earned);
  // Never demote custom/higher manually assigned tiers
  if (currentIdx === -1 && currentTier && currentTier !== 'Regular') {
    return currentTier;
  }
  return earnedIdx > currentIdx ? earned : currentTier || 'Regular';
}

export function signOutboundWebhook(secret, timestampSec, bodyString) {
  const sig = crypto.createHmac('sha256', secret).update(`${timestampSec}.${bodyString}`).digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

export function createFulfillmentService({ config, store, emailService, shopifyService, fetchImpl = globalThis.fetch, lookupFn }) {
  const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;

  async function dispatchSafeWebhook({ workspace, submissionId, url, channel, targetLabel, payloadObj, signWithSecret = '' }) {
    if (!url || !url.trim() || !isPaidPlan(workspace.plan)) {
      return store.logRoutingDelivery({
        workspaceId: workspace.id,
        submissionId,
        channel,
        targetLabel: `${targetLabel} (internal log)`,
        status: 'logged_local',
        payloadPreview: JSON.stringify(payloadObj)
      });
    }

    try {
      await assertSafeOutboundUrl(url.trim(), lookupFn);
      const bodyStr = JSON.stringify(payloadObj);
      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'SharedTerm-Router/1.0' };
      if (signWithSecret) {
        const ts = Math.floor(Date.now() / 1000);
        const signed = signOutboundWebhook(signWithSecret, ts, bodyStr);
        headers['X-SharedTerm-Signature'] = signed;
        headers['X-VouchDrop-Signature'] = signed;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetchImpl(url.trim(), {
          method: 'POST',
          redirect: 'manual',
          headers,
          body: bodyStr,
          signal: controller.signal
        });
        if (res.status >= 300 && res.status < 400) {
          const err = new Error('Webhook redirects are blocked for SSRF protection.');
          err.code = 'SSRF_REDIRECT_BLOCKED';
          throw err;
        }
        return store.logRoutingDelivery({
          workspaceId: workspace.id,
          submissionId,
          channel,
          targetLabel,
          status: res.ok ? 'delivered' : `http_${res.status}`,
          payloadPreview: bodyStr
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      return store.logRoutingDelivery({
        workspaceId: workspace.id,
        submissionId,
        channel,
        targetLabel,
        status: `blocked_or_failed:${err.code || 'ERROR'}`,
        payloadPreview: err.message
      });
    }
  }

  if (shopifyService && typeof shopifyService.setAparDispatcher === 'function') {
    shopifyService.setAparDispatcher(dispatchSafeWebhook);
  }

  async function evaluateExposureAlert(workspace, ownerUser, { force = false } = {}) {
    if (!shopifyService) return null;
    const latestWs = (await store.getWorkspace(workspace.id)) || workspace;
    const summary = await shopifyService.computeExposureSummary(latestWs);
    if (!summary.thresholdExceeded) return null;

    if (!force) {
      if (latestWs.exposureAlertsMutedUntil && new Date(latestWs.exposureAlertsMutedUntil).getTime() > Date.now()) {
        return null;
      }
      if (latestWs.lastExposureAlertAt) {
        const elapsedMs = Date.now() - new Date(latestWs.lastExposureAlertAt).getTime();
        if (elapsedMs < 24 * 60 * 60 * 1000) {
          return null;
        }
      }
    }

    const nowIso = new Date().toISOString();
    await store.updateWorkspace(latestWs.id, { lastExposureAlertAt: nowIso }).catch(() => {});

    const alert = await store.createAlert({
      workspaceId: latestWs.id,
      alertType: 'credit_exposure',
      severity: 'warning',
      title: `Credit Exposure Alert: $${(summary.totalExposureCents / 100).toFixed(2)} Unredeemed`,
      message: `Unredeemed vouchers, Shopify codes, and credit notes ($${(summary.totalExposureCents / 100).toFixed(2)}) reached your $${(summary.thresholdCents / 100).toFixed(2)} alert threshold across ${summary.activeInstrumentCount} active codes.`,
      metadata: summary
    });
    const alertTarget = latestWs.alertEmail || ownerUser?.email;
    if (alertTarget && emailService) {
      emailService
        .sendMerchantAlertEmail({
          to: alertTarget,
          workspaceName: latestWs.name,
          severity: 'warning',
          title: alert.title,
          message: alert.message
        })
        .catch(() => {});
    }
    return alert;
  }

  async function issueReferrerBonusIfEligible({ workspace, referredCustomer }) {
    if (!referredCustomer?.referredByCustomerId) return null;
    const claimed = await store.claimReferralRewardAtomic(workspace.id, referredCustomer.id);
    if (!claimed) return null;

    const referrer = await store.getCustomer(workspace.id, referredCustomer.referredByCustomerId);
    if (!referrer) return null;

    // Guard against referral farming: max 10 auto-referral payouts in 30 days
    const recentInsts = await store.listInstruments(workspace.id, { customerId: referrer.id });
    const thirtyDaysAgo = Date.now() - 30 * 86400 * 1000;
    const recentRefRewards = recentInsts.filter(
      (i) => String(i.memo || '').startsWith('Referral bonus:') && new Date(i.issuedAt).getTime() >= thirtyDaysAgo
    );
    if (recentRefRewards.length >= 10) return null;

    const remainingCap = Math.max(0, Number(referrer.annualCapCents || 0) - Number(referrer.creditsEarnedCents || 0));
    const configuredCents = Number(workspace.referralReferrerCents || 1500);
    const rewardCents = Math.min(configuredCents, remainingCap);
    const bonusPoints = Number(workspace.referralReferrerPoints || 150);

    let refInstrument = null;
    if (rewardCents > 0) {
      const rail =
        workspace.businessType === 'ecommerce_dtc' || (workspace.shopifyStoreDomain && isPaidPlan(workspace.plan))
          ? 'shopify_discount'
          : workspace.businessType === 'saas' || workspace.businessType === 'smb_services'
            ? 'credit_note'
            : 'store_voucher';
      refInstrument = await shopifyService.issueInstrument({
        workspace,
        customer: referrer,
        instrumentType: rail,
        amountCents: rewardCents,
        memo: `Referral bonus: ${referredCustomer.contactName} joined & stepped up`
      });
    }

    const newPoints = Number(referrer.pointsBalance || 0) + bonusPoints;
    const newLifetime = Number(referrer.lifetimePoints || 0) + bonusPoints;
    const nextTier = computeMemberTier(newLifetime, referrer.tier, workspace.tierThresholds);
    await store.updateCustomer(workspace.id, referrer.id, {
      creditsEarnedCents: Number(referrer.creditsEarnedCents || 0) + rewardCents,
      pointsBalance: newPoints,
      lifetimePoints: newLifetime,
      tier: nextTier
    });

    await store.createAlert({
      workspaceId: workspace.id,
      alertType: 'referral_rewarded',
      severity: 'info',
      title: `Referral Reward Issued: ${referrer.contactName}`,
      message: `${referrer.contactName} unlocked ${refInstrument ? `$${(rewardCents / 100).toFixed(2)} (${refInstrument.code})` : `${bonusPoints} ${workspace.pointsLabel}`} for referring ${referredCustomer.contactName}.`,
      metadata: { referrerId: referrer.id, referredCustomerId: referredCustomer.id, code: refInstrument?.code || '' }
    });

    const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
    if (emailService) {
      emailService
        .sendRewardApprovedEmail({
          to: referrer.contactEmail,
          contactName: referrer.contactName,
          workspaceName: workspace.name,
          bountyTitle: `Friend Referral (${referredCustomer.contactName})`,
          rewardLabel: refInstrument ? `$${(rewardCents / 100).toFixed(2)} Referral Reward + ${bonusPoints} ${workspace.pointsLabel}` : `${bonusPoints} ${workspace.pointsLabel}`,
          code: refInstrument?.code || '',
          brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
        })
        .catch(() => {});
    }

    return refInstrument;
  }

  async function approveAndFulfill({ workspace, ownerUser, submission, customer, bounty, reviewerNote = '' }) {
    if (submission.status === 'approved' && (submission.payoutStatus === 'fulfilled' || submission.payoutStatus === 'capped')) {
      return { alreadyFulfilled: true, submission, customer, deliveries: [] };
    }

    const claimed = await store.claimSubmissionForFulfillment(workspace.id, submission.id);
    if (!claimed) {
      const latestSub = (await store.getSubmission(workspace.id, submission.id)) || submission;
      const latestCust = (await store.getCustomer(workspace.id, customer.id)) || customer;
      return { alreadyFulfilled: true, submission: latestSub, customer: latestCust, deliveries: [] };
    }

    const effectiveBounty = bounty || {
      title: 'Free-Form Brand Assist',
      routingTarget: 'proof_wall',
      pointsValue: Math.max(50, Math.round((submission.rewardAmountCents || 1000) / 10)),
      discountPct: 0,
      ftcDisclosureRequired: false
    };

    const remainingCapCents = Math.max(0, customer.annualCapCents - customer.creditsEarnedCents);
    const effectiveCreditCents = Math.min(submission.rewardAmountCents, remainingCapCents);
    const isPercentReward = Number(effectiveBounty.discountPct || 0) > 0;
    const isDollarReward = Number(submission.rewardAmountCents || 0) > 0;
    const fullyCapped = isDollarReward && !isPercentReward && effectiveCreditCents === 0;
    const partiallyCapped = isDollarReward && effectiveCreditCents > 0 && effectiveCreditCents < submission.rewardAmountCents;
    const pointsAwarded = Number(effectiveBounty.pointsValue || Math.round(effectiveCreditCents / 10));
    const idempotencyKey = `vd_pay_${submission.id}`;

    let payoutReference = '';
    let voucherCode = null;
    let instrument = null;
    let payoutStatus = 'fulfilled';
    let effectiveRewardLabel = submission.rewardLabel;
    const deliveries = [];

    try {
      if (fullyCapped) {
        payoutStatus = 'capped';
        payoutReference = 'annual_cap_reached';
        effectiveRewardLabel = `Annual Credit Cap Reached (${pointsAwarded} ${workspace.pointsLabel || 'Points'} awarded)`;
        await store.createAlert({
          workspaceId: workspace.id,
          alertType: 'cap_reached',
          severity: 'warning',
          title: `Annual Credit Cap Reached: ${customer.contactName}`,
          message: `${customer.contactName} (${customer.companyName}) hit their $${(customer.annualCapCents / 100).toFixed(2)} annual credit cap. Approved "${effectiveBounty.title}" with ${pointsAwarded} ${workspace.pointsLabel || 'Points'} and $0 cash code issued.`,
          metadata: { customerId: customer.id, submissionId: submission.id }
        });
      } else {
        if (partiallyCapped) {
          effectiveRewardLabel = `$${(effectiveCreditCents / 100).toFixed(2)} Prorated Credit (annual cap applied)`;
        }

        if (submission.rewardRail === 'shopify_discount' || submission.rewardRail === 'credit_note' || submission.rewardRail === 'store_voucher') {
          instrument = await shopifyService.issueInstrument({
            workspace,
            customer,
            submissionId: submission.id,
            instrumentType: submission.rewardRail,
            amountCents: effectiveCreditCents,
            discountPct: Number(effectiveBounty.discountPct || 0),
            memo: `Earned via ${effectiveBounty.title}`
          });
          voucherCode = instrument.code;
          payoutReference = instrument.code;
        } else if (submission.rewardRail === 'stripe_credit') {
          if (
            stripe &&
            customer.stripeCustomerId &&
            !customer.stripeCustomerId.startsWith('cus_demo_') &&
            !customer.stripeCustomerId.startsWith('cus_local_') &&
            !customer.stripeCustomerId.startsWith('cus_smb_') &&
            !customer.stripeCustomerId.startsWith('cus_dtc_') &&
            effectiveCreditCents > 0
          ) {
            const tx = await stripe.customers.createBalanceTransaction(
              customer.stripeCustomerId,
              {
                amount: -effectiveCreditCents,
                currency: 'usd',
                description: `SharedTerm Task Credit: ${effectiveBounty.title}`
              },
              { idempotencyKey }
            );
            payoutReference = tx.id;
          } else {
            payoutReference = `sbx_credit_${submission.id.slice(-8)}`;
          }
          deliveries.push(
            await store.logRoutingDelivery({
              workspaceId: workspace.id,
              submissionId: submission.id,
              channel: 'stripe_credit',
              targetLabel: customer.stripeCustomerId || customer.companyName,
              status: stripe ? 'fulfilled_stripe' : 'fulfilled_ledger',
              payloadPreview: `Applied -$${(effectiveCreditCents / 100).toFixed(2)} invoice credit (${payoutReference})`
            })
          );
        } else if (submission.rewardRail === 'renewal_discount' || submission.rewardRail === 'stripe_coupon') {
          instrument = await shopifyService.issueInstrument({
            workspace,
            customer,
            submissionId: submission.id,
            instrumentType: 'credit_note',
            amountCents: effectiveCreditCents,
            discountPct: Number(effectiveBounty.discountPct || 0),
            memo: `Renewal credit locked for ${customer.renewalDate || 'next renewal'}`
          });
          voucherCode = instrument.code;
          payoutReference = instrument.code;
        } else if (submission.rewardRail === 'usage_webhook') {
          payoutReference = `vd_usage_${submission.id.slice(-8)}`;
          deliveries.push(
            await dispatchSafeWebhook({
              workspace,
              submissionId: submission.id,
              url: workspace.usageCreditWebhook,
              channel: 'usage_webhook',
              targetLabel: 'Loyalty / App Credits Webhook',
              signWithSecret: workspace.usageWebhookSecret,
              payloadObj: {
                event: 'vouchdrop.usage_credit.granted',
                idempotencyKey,
                customerEmail: customer.contactEmail,
                stripeCustomerId: customer.stripeCustomerId,
                bountyTitle: effectiveBounty.title,
                rewardLabel: effectiveRewardLabel,
                creditValueCents: effectiveCreditCents,
                pointsAwarded
              }
            })
          );
        } else if (effectiveCreditCents > 0 || isPercentReward) {
          instrument = await shopifyService.issueInstrument({
            workspace,
            customer,
            submissionId: submission.id,
            instrumentType: 'store_voucher',
            amountCents: effectiveCreditCents,
            discountPct: Number(effectiveBounty.discountPct || 0),
            memo: `Custom perk: ${effectiveRewardLabel}`
          });
          voucherCode = instrument.code;
          payoutReference = instrument.code;
        } else {
          payoutReference = `vd_pts_${submission.id.slice(-8)}`;
        }
      }
    } catch (err) {
      await store.updateSubmission(workspace.id, submission.id, { payoutStatus: 'pending' }).catch(() => {});
      throw err;
    }

    // Flip any linked customer assets from pending -> approved
    await store.updateCustomerAssetsStatusBySubmission(workspace.id, submission.id, 'approved').catch(() => {});

    const updatedSubmission = await store.updateSubmission(workspace.id, submission.id, {
      status: 'approved',
      rewardAmountCents: effectiveCreditCents,
      rewardLabel: effectiveRewardLabel,
      pointsAwarded,
      payoutIdempotencyKey: idempotencyKey,
      payoutStatus,
      payoutReference,
      voucherCode,
      reviewerNote: reviewerNote.slice(0, 300),
      reviewedAt: new Date().toISOString()
    });

    const newPoints = Number(customer.pointsBalance || 0) + pointsAwarded;
    const newLifetimePoints = Number(customer.lifetimePoints || 0) + pointsAwarded;
    const nextTier = computeMemberTier(newLifetimePoints, customer.tier, workspace.tierThresholds);
    const tierUpgraded = nextTier !== customer.tier;
    const updatedCustomer = await store.updateCustomer(workspace.id, customer.id, {
      creditsEarnedCents: customer.creditsEarnedCents + effectiveCreditCents,
      pointsBalance: newPoints,
      lifetimePoints: newLifetimePoints,
      tier: nextTier
    });

    if (tierUpgraded) {
      await store.createAlert({
        workspaceId: workspace.id,
        alertType: 'tier_upgrade',
        severity: 'info',
        title: `Tier Upgrade: ${customer.contactName} reached ${nextTier}`,
        message: `${customer.contactName} crossed ${newLifetimePoints} lifetime ${workspace.pointsLabel || 'Points'} and automatically upgraded from ${customer.tier} to ${nextTier}.`,
        metadata: { customerId: customer.id, fromTier: customer.tier, toTier: nextTier, lifetimePoints: newLifetimePoints }
      });
    }

    // Auto-log reference_call and activate 90-day burnout cooldown automatically
    if (submission.bountyType === 'reference_call') {
      await store
        .createReferenceCall({
          workspaceId: workspace.id,
          customerId: customer.id,
          submissionId: submission.id,
          prospectCompany: String(submission.payload?.prospectCompany || 'Advocate Reference Call').slice(0, 120),
          influencedArrCents: Number(submission.payload?.influencedArrCents || customer.acvCents || 0),
          notes: String(submission.payload?.notes || `Auto-logged from approved task: ${effectiveBounty.title}`).slice(0, 400)
        })
        .catch(() => {});
    }

    // Auto-publish consented stories/reviews/freeform wins (with photo!) to Verified Proof Wall
    let publishedAsset = null;
    if (
      (effectiveBounty.routingTarget === 'proof_wall' ||
        submission.bountyType === 'case_study' ||
        submission.bountyType === 'public_review' ||
        submission.bountyType === 'freeform') &&
      submission.publishConsent
    ) {
      const linkedAssets = await store.listCustomerAssets(workspace.id, { customerId: customer.id, includePending: true });
      const firstPhoto = linkedAssets.find((a) => a.submissionId === submission.id && (a.dataUrl || a.externalUrl));
      const proofImageUrl = firstPhoto
        ? firstPhoto.dataUrl
          ? `/api/public/assets/${workspace.slug}/${firstPhoto.id}/image`
          : firstPhoto.externalUrl
        : '';

      publishedAsset = await store.createProofAsset({
        workspaceId: workspace.id,
        submissionId: submission.id,
        customerCompany: sanitizeProofCompany(customer.companyName, customer.contactName),
        authorName: customer.contactName,
        authorTitle: String(submission.payload?.authorTitle || 'Verified Member').slice(0, 80),
        assetType: submission.bountyType,
        headline: submission.distilledSummary?.headline || `${customer.contactName} verified spotlight`,
        quote: submission.distilledSummary?.quote || String(submission.payload?.outcome || submission.payload?.notes || ''),
        metricsHighlight: submission.distilledSummary?.metricsHighlight || '',
        imageUrl: proofImageUrl,
        ftcDisclosed: Boolean(submission.ftcDisclosed || effectiveBounty.ftcDisclosureRequired),
        published: true
      });
      deliveries.push(
        await store.logRoutingDelivery({
          workspaceId: workspace.id,
          submissionId: submission.id,
          channel: 'proof_wall',
          targetLabel: `/api/public/proof/${workspace.slug}`,
          status: 'published',
          payloadPreview: `Published "${publishedAsset.headline}" to Verified Proof Wall${proofImageUrl ? ' (with photo)' : ''}`
        })
      );
    }

    // Sales / Front-Desk Referral & Advocate Alerts (skip duplicate if already sent immediately on submission)
    if (submission.bountyType === 'referral' || effectiveBounty.routingTarget === 'sales_csm_alert') {
      const refInfo = submission.distilledSummary || {};
      const alreadySentInstant = Boolean(submission.payload?._referralAlertSent);
      if (!alreadySentInstant) {
        if (submission.bountyType === 'referral' && ownerUser?.email) {
          await emailService
            .sendReferralAlert({
              to: ownerUser.email,
              workspaceName: workspace.name,
              referrerCompany: customer.companyName,
              referrerName: customer.contactName,
              prospectName: refInfo.prospectName || 'Referred Friend',
              prospectCompany: refInfo.prospectCompany || 'New Lead',
              prospectEmail: refInfo.prospectEmail || '',
              prospectPhone: refInfo.prospectPhone || '',
              context: refInfo.context || '',
              statusLabel: 'APPROVED REFERRAL'
            })
            .catch(() => {});
        }
        deliveries.push(
          await dispatchSafeWebhook({
            workspace,
            submissionId: submission.id,
            url: workspace.slackSalesWebhook,
            channel: 'sales_csm_alert',
            targetLabel: 'Sales / Team Referral Alert',
            payloadObj: {
              text:
                submission.bountyType === 'referral'
                  ? `[SharedTerm Referral] ${customer.contactName} (${customer.companyName}) referred ${refInfo.prospectName || 'a peer'} (${refInfo.prospectCompany || ''}).`
                  : `[SharedTerm Advocate] ${customer.contactName} stepped up for ${effectiveBounty.title}.`,
              customerCompany: customer.companyName,
              bountyType: submission.bountyType,
              summary: refInfo
            }
          })
        );
      }
    }

    // Product / Ops Feedback Routing
    if (submission.bountyType === 'product_feedback' || effectiveBounty.routingTarget === 'product_feedback') {
      const brief = submission.distilledSummary || {};
      deliveries.push(
        await dispatchSafeWebhook({
          workspace,
          submissionId: submission.id,
          url: workspace.slackProductWebhook,
          channel: 'product_feedback',
          targetLabel: 'Product / Operations Feedback Router',
          payloadObj: {
            text: `[SharedTerm VoC Feedback] ${brief.ticketTitle || effectiveBounty.title}: ${brief.summary || ''}`,
            priority: brief.priority || 'Medium',
            customerName: customer.contactName,
            customerCompany: customer.companyName
          }
        })
      );
    }

    // Trigger referrer bonus if this member was referred and hasn't rewarded referrer yet
    const referrerInstrument = await issueReferrerBonusIfEligible({ workspace, referredCustomer: updatedCustomer }).catch(() => null);

    const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
    // Auto-CC any finance_ap stakeholders on the account when a Credit Note is issued
    const recipientEmails = new Set([customer.contactEmail.toLowerCase()]);
    if (submission.payload?.submittedByEmail) {
      recipientEmails.add(String(submission.payload.submittedByEmail).trim().toLowerCase());
    }
    if (instrument?.instrumentType === 'credit_note' && typeof store.listAccountContacts === 'function') {
      const contacts = await store.listAccountContacts(workspace.id, { customerId: customer.id }).catch(() => []);
      for (const ct of contacts) {
        if (ct.contactRole === 'finance_ap' && ct.email) {
          recipientEmails.add(ct.email.toLowerCase());
        }
      }
    }
    const emailTargets = Array.from(recipientEmails);

    await emailService
      .sendRewardApprovedEmail({
        to: emailTargets.length === 1 ? emailTargets[0] : emailTargets,
        contactName: submission.payload?.submittedByName || customer.contactName,
        workspaceName: workspace.name,
        bountyTitle: effectiveBounty.title,
        rewardLabel: effectiveRewardLabel,
        code: voucherCode || '',
        brand: {
          whiteLabel,
          logoUrl: workspace.logoUrl,
          brandColor: workspace.brandColor
        }
      })
      .catch(() => {});

    // Check total unredeemed exposure threshold for merchant alerts (deduped 24h)
    await evaluateExposureAlert(workspace, ownerUser).catch(() => {});

    return {
      alreadyFulfilled: false,
      submission: updatedSubmission,
      customer: updatedCustomer,
      effectiveCreditCents,
      pointsAwarded,
      payoutStatus,
      voucherCode,
      instrument,
      referrerInstrument,
      publishedAsset,
      fullyCapped,
      partiallyCapped,
      tierUpgraded,
      deliveries
    };
  }

  return { approveAndFulfill, dispatchSafeWebhook, evaluateExposureAlert, issueReferrerBonusIfEligible };
}
