import { isPaidPlan } from '../data/plans.js';
import { buildPortalUrl } from './urlHelper.js';

export async function runExpirySweepForWorkspace({
  config,
  store,
  workspace,
  emailService = null,
  withinDays = 14,
  sendReminders = true
}) {
  const safeDays = Math.max(1, Math.min(90, Number(withinDays) || 14));
  const nowMs = Date.now();
  const cutoffMs = nowMs + safeDays * 86400 * 1000;
  const instruments = await store.listInstruments(workspace.id);
  const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));

  let expiredCount = 0;
  let sentCount = 0;
  let skippedCount = 0;
  const expiredCodes = [];
  const notifiedCodes = [];

  for (const inst of instruments) {
    if (inst.status !== 'issued' && inst.status !== 'partially_redeemed') continue;
    if (!inst.expiresAt) continue;

    const expMs = new Date(inst.expiresAt).getTime();
    if (!Number.isFinite(expMs)) continue;

    // 1. Auto-mark instruments whose expiry timestamp has passed
    if (expMs <= nowMs) {
      await store.updateInstrument(workspace.id, inst.id, { status: 'expired' }).catch(() => {});
      expiredCount += 1;
      expiredCodes.push(inst.code);
      continue;
    }

    // 2. Send pre-expiry reminders for active instruments expiring within safeDays
    if (!sendReminders) continue;
    if (inst.expiryReminderSentAt || expMs > cutoffMs) {
      if (inst.expiryReminderSentAt && expMs <= cutoffMs) skippedCount += 1;
      continue;
    }

    const cust = await store.getCustomer(workspace.id, inst.customerId);
    if (!cust || !cust.contactEmail) {
      skippedCount += 1;
      continue;
    }

    const portalUrl = buildPortalUrl(config, workspace, cust.magicToken);
    const remainingDollars = (Number(inst.remainingCents || inst.amountCents || 0) / 100).toFixed(2);
    const expiresDate = inst.expiresAt.slice(0, 10);
    if (emailService) {
      await emailService
        .sendExpiryReminderEmail({
          to: cust.contactEmail,
          contactName: cust.contactName,
          workspaceName: workspace.name,
          code: inst.code,
          remainingDollars,
          expiresDate,
          portalUrl,
          brand: { whiteLabel, logoUrl: workspace.logoUrl, brandColor: workspace.brandColor }
        })
        .catch(() => {});
    }
    await store.updateInstrument(workspace.id, inst.id, { expiryReminderSentAt: new Date().toISOString() }).catch(() => {});
    sentCount += 1;
    notifiedCodes.push(inst.code);
  }

  return {
    workspaceId: workspace.id,
    withinDays: safeDays,
    expiredCount,
    expiredCodes,
    sentCount,
    skippedCount,
    notifiedCodes
  };
}

export async function runGlobalExpirySweep({ config, store, emailService = null, withinDays = 14, sendReminders = true }) {
  const workspaces = await store.listWorkspaces();
  let workspacesScanned = 0;
  let totalExpired = 0;
  let totalRemindersSent = 0;
  const details = [];

  for (const workspace of workspaces) {
    workspacesScanned += 1;
    const summary = await runExpirySweepForWorkspace({
      config,
      store,
      workspace,
      emailService,
      withinDays,
      sendReminders
    });
    totalExpired += summary.expiredCount;
    totalRemindersSent += summary.sentCount;
    if (summary.expiredCount > 0 || summary.sentCount > 0) {
      details.push({
        workspaceId: workspace.id,
        slug: workspace.slug,
        expiredCount: summary.expiredCount,
        sentCount: summary.sentCount
      });
    }
  }

  return {
    ok: true,
    ranAt: new Date().toISOString(),
    workspacesScanned,
    totalExpired,
    totalRemindersSent,
    details
  };
}
