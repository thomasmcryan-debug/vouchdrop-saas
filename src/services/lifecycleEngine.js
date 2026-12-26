import { isPaidPlan } from '../data/plans.js';
import { buildOfferUrl, buildPortalUrl } from './urlHelper.js';

export const DEFAULT_LIFECYCLE_TRIGGERS = [
  {
    id: 'lt_onboarding',
    eventType: 'onboarding_completed',
    stageOrder: 1,
    stageLabel: 'Day 30 / Onboarding Win',
    name: 'Onboarding Win Kickoff',
    signalDescription: 'Fires when a new account finishes implementation or hits their first live workflow milestone.',
    recommendedBountyTypes: ['product_feedback', 'public_review', 'review'],
    hookSubject: 'Welcome gift unlocked: start building your renewal credit bank',
    hookCopy:
      'Now that your team is live, share a 2-minute onboarding pulse or product tip to unlock your first renewal credit or bonus usage pack.',
    cooldownDays: 60,
    daysBeforeRenewal: 0,
    autoCreateOffer: false,
    enabled: true
  },
  {
    id: 'lt_nps_promoter',
    eventType: 'nps_promoter',
    stageOrder: 2,
    stageLabel: 'QBR / Promoter Peak (NPS 9-10)',
    name: 'Promoter NPS Proof & Review Hook',
    signalDescription: 'Auto-fires whenever a stakeholder logs a 9 or 10 NPS pulse in VoC or after a positive QBR.',
    recommendedBountyTypes: ['public_review', 'review', 'case_study'],
    hookSubject: 'Thank you for the 9-10 score: unlock renewal credits or extra seats',
    hookCopy:
      'We are thrilled your team is seeing real ROI. Share a 3-sentence quote or verified G2 review to bank invoice credits or trade them for zero-COGS seats.',
    cooldownDays: 45,
    daysBeforeRenewal: 0,
    autoCreateOffer: false,
    enabled: true
  },
  {
    id: 'lt_usage_milestone',
    eventType: 'usage_milestone',
    stageOrder: 3,
    stageLabel: 'Adoption & Expansion Milestone',
    name: 'Power-User Expansion & Peer Intro Hook',
    signalDescription: 'Fires when an account hits >= 80% seat adoption, high API utilization, or expands teams.',
    recommendedBountyTypes: ['referral', 'reference_call'],
    hookSubject: 'Your team is crushing adoption: unlock bonus seats or $1,000 credit',
    hookCopy:
      'Introduce a peer VP or join a 20-minute prospect reference call to unlock bonus seats, an API expansion pack, or a direct renewal credit memo.',
    cooldownDays: 45,
    daysBeforeRenewal: 0,
    autoCreateOffer: false,
    enabled: true
  },
  {
    id: 'lt_renewal_window',
    eventType: 'renewal_window',
    stageOrder: 4,
    stageLabel: 'Pre-Renewal Window (90 Days Out)',
    name: '90-Day Multi-Year Shared Term Offer',
    signalDescription: 'Automatically detects contracts renewing within 90 days and sends a 1-click 1/2/3-year Shared Term Offer.',
    recommendedBountyTypes: ['case_study', 'referral', 'reference_call'],
    hookSubject: 'Your upcoming renewal on shared terms (1, 2 & 3-year options)',
    hookCopy:
      'Instead of back-and-forth discounting, choose a 1, 2, or 3-year term and apply your earned credits or zero-COGS upgrades directly to your renewal.',
    cooldownDays: 30,
    daysBeforeRenewal: 90,
    autoCreateOffer: true,
    enabled: true
  },
  {
    id: 'lt_voc_shipped',
    eventType: 'voc_shipped',
    stageOrder: 5,
    stageLabel: 'Closed-Loop Feature Shipped / Save',
    name: 'Shipped-Feedback Closed-Loop Hook',
    signalDescription: 'Auto-fires when Product marks a customer VoC request Shipped, turning goodwill into reciprocal advocacy.',
    recommendedBountyTypes: ['case_study', 'product_feedback'],
    hookSubject: 'We shipped what you requested + unlocked a partner thank-you task',
    hookCopy:
      'Your product feedback is now live! Once your team tries it, drop a quick outcome quote or advisory note to earn extra renewal credits.',
    cooldownDays: 30,
    daysBeforeRenewal: 0,
    autoCreateOffer: false,
    enabled: true
  }
];

export function normalizeLifecycleTriggers(raw) {
  const byEvent = new Map();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item === 'object' && item.eventType) {
        byEvent.set(String(item.eventType), item);
      }
    }
  }
  return DEFAULT_LIFECYCLE_TRIGGERS.map((def) => {
    const ov = byEvent.get(def.eventType);
    if (!ov) return { ...def, recommendedBountyTypes: [...def.recommendedBountyTypes] };
    return {
      ...def,
      name: String(ov.name || def.name).trim().slice(0, 120),
      hookSubject: String(ov.hookSubject || def.hookSubject).trim().slice(0, 180),
      hookCopy: String(ov.hookCopy || def.hookCopy).trim().slice(0, 500),
      cooldownDays: Math.max(0, Math.min(365, Number(ov.cooldownDays ?? def.cooldownDays) || 0)),
      daysBeforeRenewal: Math.max(0, Math.min(365, Number(ov.daysBeforeRenewal ?? def.daysBeforeRenewal) || 0)),
      autoCreateOffer: ov.autoCreateOffer !== undefined ? Boolean(ov.autoCreateOffer) : def.autoCreateOffer,
      enabled: ov.enabled !== undefined ? Boolean(ov.enabled) : def.enabled,
      recommendedBountyTypes:
        Array.isArray(ov.recommendedBountyTypes) && ov.recommendedBountyTypes.length
          ? ov.recommendedBountyTypes.map((t) => String(t))
          : [...def.recommendedBountyTypes]
    };
  });
}

export function getWorkspaceLifecycleTriggers(workspace) {
  return normalizeLifecycleTriggers(workspace?.lifecycleTriggers);
}

function daysUntilDate(isoDate) {
  if (!isoDate) return null;
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return null;
  return Math.ceil((ts - Date.now()) / (86400 * 1000));
}

export async function fireLifecycleHook({
  config,
  store,
  emailService = null,
  workspace,
  customer,
  eventType,
  context = {},
  force = false
}) {
  if (!workspace || !customer || !eventType) {
    return { fired: false, reason: 'missing_context' };
  }

  const triggers = getWorkspaceLifecycleTriggers(workspace);
  const trigger = triggers.find((t) => t.eventType === eventType);
  if (!trigger) {
    return { fired: false, reason: 'unknown_event_type' };
  }
  if (!trigger.enabled && !force) {
    return { fired: false, reason: 'trigger_disabled', trigger };
  }
  if (!customer.contactEmail) {
    return { fired: false, reason: 'missing_contact_email', trigger };
  }

  // Cooldown guard prevents spamming the same account repeatedly
  if (!force && trigger.cooldownDays > 0) {
    const logs = await store.listRoutingDeliveries(workspace.id, 200);
    const cutoffMs = Date.now() - trigger.cooldownDays * 86400 * 1000;
    const recent = logs.find(
      (l) =>
        l.channel === `lifecycle:${eventType}` &&
        String(l.targetLabel || '').includes(customer.id) &&
        new Date(l.createdAt).getTime() >= cutoffMs
    );
    if (recent) {
      return { fired: false, reason: 'cooldown_active', trigger, lastFiredAt: recent.createdAt };
    }
  }

  const allBounties = await store.listBounties(workspace.id);
  const activeBounties = allBounties.filter((b) => b.active !== false);
  const matchedBounties = activeBounties.filter((b) => trigger.recommendedBountyTypes.includes(b.bountyType));
  const recommendedTasks = (matchedBounties.length ? matchedBounties : activeBounties).slice(0, 3);

  let offer = null;
  let actionUrl = buildPortalUrl(config, workspace, customer.magicToken);
  if (trigger.autoCreateOffer) {
    const existingOffers = await store.listRenewalOffers(workspace.id, { customerId: customer.id });
    const openOffer = existingOffers.find((o) => o.status === 'active');
    if (openOffer) {
      offer = openOffer;
    } else {
      const acvCents = Number(customer.acvCents || 2400000);
      const maxCreditCents = Math.max(
        50000,
        Number(customer.renewalTargetCents || customer.targetEarnableCents || Math.round(acvCents * 0.1))
      );
      offer = await store.createRenewalOffer({
        workspaceId: workspace.id,
        customerId: customer.id,
        title: `${customer.companyName || customer.contactName} Shared-Term Renewal Offer`,
        contractValueCents: acvCents,
        maxDiscountCents: maxCreditCents,
        renewalDate: customer.renewalDate || '',
        personalNote: trigger.hookCopy,
        selectedBountyIds: recommendedTasks.map((b) => b.id),
        createdBy: 'Lifecycle Engine'
      });
    }
    if (offer?.offerToken) {
      actionUrl = buildOfferUrl(config, workspace, offer.offerToken);
    }
  }

  const whiteLabel = Boolean(workspace.whiteLabelEnabled && isPaidPlan(workspace.plan));
  const brand = {
    whiteLabel,
    logoUrl: workspace.logoUrl || '',
    brandColor: workspace.brandColor || '#0D7A52'
  };

  let emailResult = null;
  if (emailService && typeof emailService.sendLifecycleHookEmail === 'function') {
    emailResult = await emailService
      .sendLifecycleHookEmail({
        to: customer.contactEmail,
        contactName: customer.contactName || customer.companyName || 'Partner',
        companyName: customer.companyName || '',
        workspaceName: workspace.name,
        stageLabel: trigger.stageLabel,
        subject: trigger.hookSubject,
        hookCopy: context.customNote || trigger.hookCopy,
        recommendedTasks: recommendedTasks.map((b) => ({
          title: b.title,
          rewardLabel: b.rewardLabel
        })),
        actionUrl,
        ctaLabel: offer ? 'Review 1, 2 & 3-Year Renewal Offer' : 'Open Portal & Claim Task',
        eventType,
        brand
      })
      .catch(() => null);
  }

  await store.logRoutingDelivery({
    workspaceId: workspace.id,
    submissionId: null,
    channel: `lifecycle:${eventType}`,
    targetLabel: `${customer.companyName || customer.contactName} [${customer.id}]`,
    status: 'delivered',
    payloadPreview: `${trigger.name} sent to ${customer.contactEmail} (${recommendedTasks.length} tasks${offer ? `, offer ${offer.id}` : ''})`
  });

  await store.createAlert({
    workspaceId: workspace.id,
    alertType: 'lifecycle_hook_fired',
    severity: eventType === 'renewal_window' ? 'warning' : 'info',
    title: `Lifecycle Hook Sent: ${trigger.name} -> ${customer.companyName || customer.contactName}`,
    message: `Offered ${recommendedTasks.map((t) => t.title).join(', ') || 'partner menu'}${offer ? ' + 1-click Multi-Year Renewal Offer' : ''}.`,
    metadata: {
      customerId: customer.id,
      eventType,
      offerId: offer?.id || null
    }
  });

  return {
    fired: true,
    eventType,
    triggerName: trigger.name,
    stageLabel: trigger.stageLabel,
    customerId: customer.id,
    companyName: customer.companyName,
    recipientEmail: customer.contactEmail,
    actionUrl,
    offerId: offer?.id || null,
    recommendedTasks: recommendedTasks.map((b) => ({ id: b.id, title: b.title, rewardLabel: b.rewardLabel })),
    emailSent: Boolean(emailResult)
  };
}

export async function runRenewalWindowSweep({ config, store, emailService = null, workspace, withinDays = null }) {
  const triggers = getWorkspaceLifecycleTriggers(workspace);
  const renewalTrigger = triggers.find((t) => t.eventType === 'renewal_window');
  const windowDays = Math.max(
    1,
    Math.min(365, Number(withinDays ?? renewalTrigger?.daysBeforeRenewal ?? 90) || 90)
  );
  const customers = await store.listCustomers(workspace.id);

  let scanned = 0;
  let triggered = 0;
  let skipped = 0;
  const firedAccounts = [];

  for (const customer of customers) {
    scanned += 1;
    const daysLeft = daysUntilDate(customer.renewalDate);
    if (daysLeft === null || daysLeft < 0 || daysLeft > windowDays) {
      skipped += 1;
      continue;
    }
    const result = await fireLifecycleHook({
      config,
      store,
      emailService,
      workspace,
      customer,
      eventType: 'renewal_window',
      context: { daysUntilRenewal: daysLeft, source: 'renewal_sweep' }
    });
    if (result.fired) {
      triggered += 1;
      firedAccounts.push({
        customerId: customer.id,
        companyName: customer.companyName || customer.contactName,
        daysUntilRenewal: daysLeft,
        offerId: result.offerId,
        actionUrl: result.actionUrl
      });
    } else {
      skipped += 1;
    }
  }

  return {
    ok: true,
    workspaceId: workspace.id,
    withinDays: windowDays,
    scanned,
    triggered,
    skipped,
    firedAccounts
  };
}

export async function runGlobalLifecycleSweep({ config, store, emailService = null, withinDays = null }) {
  const workspaces = await store.listWorkspaces();
  let workspacesScanned = 0;
  let totalTriggered = 0;
  const details = [];

  for (const workspace of workspaces) {
    workspacesScanned += 1;
    const summary = await runRenewalWindowSweep({ config, store, emailService, workspace, withinDays });
    totalTriggered += summary.triggered;
    if (summary.triggered > 0) {
      details.push({
        workspaceId: workspace.id,
        slug: workspace.slug,
        triggered: summary.triggered,
        firedAccounts: summary.firedAccounts
      });
    }
  }

  return {
    ok: true,
    ranAt: new Date().toISOString(),
    workspacesScanned,
    totalTriggered,
    details
  };
}
