import crypto from 'node:crypto';
import Stripe from 'stripe';
import { assertSafeOutboundUrl } from './ssrfGuard.js';

export function signOutboundWebhook(secret, timestampSec, bodyString) {
  const sig = crypto.createHmac('sha256', secret).update(`${timestampSec}.${bodyString}`).digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

function generateVoucherCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += chars[bytes[i] % chars.length];
    if (i === 3) out += '-';
  }
  return `VD-${out}`;
}

export function createFulfillmentService({ config, store, emailService, fetchImpl = globalThis.fetch, lookupFn }) {
  const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;

  async function dispatchSafeWebhook({ workspace, submissionId, url, channel, targetLabel, payloadObj, signWithSecret = '' }) {
    if (!url || !url.trim()) {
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
          headers,
          body: bodyStr,
          signal: controller.signal
        });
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

  async function approveAndFulfill({ workspace, ownerUser, submission, customer, bounty, reviewerNote = '' }) {
    if (submission.status === 'approved' && submission.payoutStatus === 'fulfilled') {
      return { alreadyFulfilled: true, submission, customer, deliveries: [] };
    }

    const remainingCapCents = Math.max(0, customer.annualCapCents - customer.creditsEarnedCents);
    const effectiveCreditCents = Math.min(submission.rewardAmountCents, remainingCapCents);
    const idempotencyKey = `vd_pay_${submission.id}`;

    let payoutReference = '';
    let voucherCode = null;
    const deliveries = [];

    if (submission.rewardRail === 'store_voucher') {
      voucherCode = generateVoucherCode();
      payoutReference = voucherCode;
      deliveries.push(
        await store.logRoutingDelivery({
          workspaceId: workspace.id,
          submissionId: submission.id,
          channel: 'store_voucher',
          targetLabel: `${customer.contactName} (${customer.companyName})`,
          status: 'voucher_issued',
          payloadPreview: `Issued redeemable store/invoice code ${voucherCode} (${submission.rewardLabel})`
        })
      );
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
            description: `VouchDrop Task Credit: ${bounty.title}`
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
      payoutReference = `vd_renewal_${submission.id.slice(-8)}`;
      deliveries.push(
        await store.logRoutingDelivery({
          workspaceId: workspace.id,
          submissionId: submission.id,
          channel: 'renewal_discount',
          targetLabel: `${customer.companyName} Membership / Renewal`,
          status: 'queued_for_renewal',
          payloadPreview: `Locked $${(effectiveCreditCents / 100).toFixed(2)} credit toward ${customer.renewalDate || 'next renewal'}`
        })
      );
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
            bountyTitle: bounty.title,
            rewardLabel: submission.rewardLabel,
            creditValueCents: effectiveCreditCents
          }
        })
      );
    } else {
      voucherCode = generateVoucherCode();
      payoutReference = voucherCode;
      deliveries.push(
        await store.logRoutingDelivery({
          workspaceId: workspace.id,
          submissionId: submission.id,
          channel: 'custom_reward',
          targetLabel: `${customer.contactName} (${customer.companyName})`,
          status: 'fulfilled_custom',
          payloadPreview: `Custom perk approved: ${submission.rewardLabel} (Claim code: ${voucherCode})`
        })
      );
    }

    const updatedSubmission = await store.updateSubmission(workspace.id, submission.id, {
      status: 'approved',
      payoutIdempotencyKey: idempotencyKey,
      payoutStatus: 'fulfilled',
      payoutReference,
      voucherCode,
      reviewerNote: reviewerNote.slice(0, 300),
      reviewedAt: new Date().toISOString()
    });

    const updatedCustomer = await store.updateCustomer(workspace.id, customer.id, {
      creditsEarnedCents: customer.creditsEarnedCents + effectiveCreditCents
    });

    // Auto-publish consented stories/reviews to Verified Proof Wall
    let publishedAsset = null;
    if (
      (bounty.routingTarget === 'proof_wall' || submission.bountyType === 'case_study' || submission.bountyType === 'public_review') &&
      submission.publishConsent
    ) {
      publishedAsset = await store.createProofAsset({
        workspaceId: workspace.id,
        submissionId: submission.id,
        customerCompany: customer.companyName,
        authorName: customer.contactName,
        authorTitle: String(submission.payload?.authorTitle || 'Verified Customer').slice(0, 80),
        assetType: submission.bountyType,
        headline: submission.distilledSummary?.headline || `${customer.contactName} verified spotlight`,
        quote: submission.distilledSummary?.quote || String(submission.payload?.outcome || submission.payload?.notes || ''),
        metricsHighlight: submission.distilledSummary?.metricsHighlight || '',
        ftcDisclosed: Boolean(submission.ftcDisclosed || bounty.ftcDisclosureRequired),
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
    if (submission.bountyType === 'referral' || bounty.routingTarget === 'sales_csm_alert') {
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
                : `[VouchDrop Advocate] ${customer.contactName} stepped up for ${bounty.title}.`,
            customerCompany: customer.companyName,
            bountyType: submission.bountyType,
            summary: refInfo
          }
        })
      );
    }

    // Product / Ops Feedback Routing
    if (submission.bountyType === 'product_feedback' || bounty.routingTarget === 'product_feedback') {
      const brief = submission.distilledSummary || {};
      deliveries.push(
        await dispatchSafeWebhook({
          workspace,
          submissionId: submission.id,
          url: workspace.slackProductWebhook,
          channel: 'product_feedback',
          targetLabel: 'Product / Operations Feedback Router',
          payloadObj: {
            text: `[VouchDrop Feedback] ${brief.ticketTitle || bounty.title}: ${brief.summary || ''}`,
            priority: brief.priority || 'Medium',
            customerName: customer.contactName
          }
        })
      );
    }

    await emailService
      .sendRewardApprovedEmail({
        to: customer.contactEmail,
        contactName: customer.contactName,
        workspaceName: workspace.name,
        bountyTitle: bounty.title,
        rewardLabel: voucherCode ? `${submission.rewardLabel} (Code: ${voucherCode})` : submission.rewardLabel
      })
      .catch(() => {});

    return {
      alreadyFulfilled: false,
      submission: updatedSubmission,
      customer: updatedCustomer,
      effectiveCreditCents,
      voucherCode,
      publishedAsset,
      deliveries
    };
  }

  return { approveAndFulfill };
}
