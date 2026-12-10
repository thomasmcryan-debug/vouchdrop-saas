import crypto from 'node:crypto';
import Stripe from 'stripe';
import { isPaidPlan } from '../data/plans.js';
import { assertSafeOutboundUrl } from './ssrfGuard.js';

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
      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'VouchDrop-Router/1.0' };
      if (signWithSecret) {
        const ts = Math.floor(Date.now() / 1000);
        headers['X-VouchDrop-Signature'] = signOutboundWebhook(signWithSecret, ts, bodyStr);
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

  async function evaluateExposureAlert(workspace, ownerUser) {
    if (!shopifyService) return null;
    const summary = await shopifyService.computeExposureSummary(workspace);
    if (!summary.thresholdExceeded) return null;
    const alert = await store.createAlert({
      workspaceId: workspace.id,
      alertType: 'credit_exposure',
      severity: 'warning',
      title: `Credit Exposure Alert: $${(summary.totalExposureCents / 100).toFixed(0)} Unredeemed`,
      message: `Unredeemed vouchers, Shopify codes, and credit notes ($${(summary.totalExposureCents / 100).toFixed(2)}) reached your $${(summary.thresholdCents / 100).toFixed(2)} alert threshold across ${summary.activeInstrumentCount} active codes.`,
      metadata: summary
    });
    const alertTarget = workspace.alertEmail || ownerUser?.email;
    if (alertTarget && emailService) {
      emailService
        .sendMerchantAlertEmail({
          to: alertTarget,
          workspaceName: workspace.name,
          severity: 'warning',
          title: alert.title,
          message: alert.message
        })
        .catch(() => {});
    }
    return alert;
  }

  async function approveAndFulfill({ workspace, ownerUser, submission, customer, bounty, reviewerNote = '' }) {
    if (submission.status === 'approved' && submission.payoutStatus === 'fulfilled') {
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
    const pointsAwarded = Number(effectiveBounty.pointsValue || Math.round(effectiveCreditCents / 10));
    const idempotencyKey = `vd_pay_${submission.id}`;

    let payoutReference = '';
    let voucherCode = null;
    let instrument = null;
    const deliveries = [];

    try {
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
          effectiveCreditCents > 0
        ) {
          const tx = await stripe.customers.createBalanceTransaction(
            customer.stripeCustomerId,
            {
              amount: -effectiveCreditCents,
              currency: 'usd',
              description: `VouchDrop Task Credit: ${effectiveBounty.title}`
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
              rewardLabel: submission.rewardLabel,
              creditValueCents: effectiveCreditCents,
              pointsAwarded
            }
          })
        );
      } else {
        instrument = await shopifyService.issueInstrument({
          workspace,
          customer,
          submissionId: submission.id,
          instrumentType: 'store_voucher',
          amountCents: effectiveCreditCents,
          memo: `Custom perk: ${submission.rewardLabel}`
        });
        voucherCode = instrument.code;
        payoutReference = instrument.code;
      }
    } catch (err) {
      await store.updateSubmission(workspace.id, submission.id, { payoutStatus: 'pending' }).catch(() => {});
      throw err;
    }

    const updatedSubmission = await store.updateSubmission(workspace.id, submission.id, {
      status: 'approved',
      pointsAwarded,
      payoutIdempotencyKey: idempotencyKey,
      payoutStatus: 'fulfilled',
      payoutReference,
      voucherCode,
      reviewerNote: reviewerNote.slice(0, 300),
      reviewedAt: new Date().toISOString()
    });

    const newPoints = Number(customer.pointsBalance || 0) + pointsAwarded;
    const newLifetimePoints = Number(customer.lifetimePoints || 0) + pointsAwarded;
    const updatedCustomer = await store.updateCustomer(workspace.id, customer.id, {
      creditsEarnedCents: customer.creditsEarnedCents + effectiveCreditCents,
      pointsBalance: newPoints,
      lifetimePoints: newLifetimePoints
    });

    // Auto-publish consented stories/reviews/freeform wins to Verified Proof Wall
    let publishedAsset = null;
    if (
      (effectiveBounty.routingTarget === 'proof_wall' ||
        submission.bountyType === 'case_study' ||
        submission.bountyType === 'public_review' ||
        submission.bountyType === 'freeform') &&
      submission.publishConsent
    ) {
      publishedAsset = await store.createProofAsset({
        workspaceId: workspace.id,
        submissionId: submission.id,
        customerCompany: customer.companyName,
        authorName: customer.contactName,
        authorTitle: String(submission.payload?.authorTitle || 'Verified Member').slice(0, 80),
        assetType: submission.bountyType,
        headline: submission.distilledSummary?.headline || `${customer.contactName} verified spotlight`,
        quote: submission.distilledSummary?.quote || String(submission.payload?.outcome || submission.payload?.notes || ''),
        metricsHighlight: submission.distilledSummary?.metricsHighlight || '',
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
          payloadPreview: `Published "${publishedAsset.headline}" to Verified Proof Wall`
        })
      );
    }

    // Sales / Front-Desk Referral & Advocate Alerts
    if (submission.bountyType === 'referral' || effectiveBounty.routingTarget === 'sales_csm_alert') {
      const refInfo = submission.distilledSummary || {};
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
            context: refInfo.context || ''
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
                ? `[VouchDrop Referral] ${customer.contactName} (${customer.companyName}) referred ${refInfo.prospectName || 'a friend'} (${refInfo.prospectCompany || ''}).`
                : `[VouchDrop Advocate] ${customer.contactName} stepped up for ${effectiveBounty.title}.`,
            customerCompany: customer.companyName,
            bountyType: submission.bountyType,
            summary: refInfo
          }
        })
      );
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
            text: `[VouchDrop Feedback] ${brief.ticketTitle || effectiveBounty.title}: ${brief.summary || ''}`,
            priority: brief.priority || 'Medium',
            customerName: customer.contactName
          }
        })
      );
    }

    const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
    await emailService
      .sendRewardApprovedEmail({
        to: customer.contactEmail,
        contactName: customer.contactName,
        workspaceName: workspace.name,
        bountyTitle: effectiveBounty.title,
        rewardLabel: submission.rewardLabel,
        code: voucherCode || '',
        brand: {
          whiteLabel,
          logoUrl: workspace.logoUrl,
          brandColor: workspace.brandColor
        }
      })
      .catch(() => {});

    // Check total unredeemed exposure threshold for merchant alerts
    await evaluateExposureAlert(workspace, ownerUser).catch(() => {});

    return {
      alreadyFulfilled: false,
      submission: updatedSubmission,
      customer: updatedCustomer,
      effectiveCreditCents,
      pointsAwarded,
      voucherCode,
      instrument,
      publishedAsset,
      deliveries
    };
  }

  return { approveAndFulfill, dispatchSafeWebhook, evaluateExposureAlert };
}
