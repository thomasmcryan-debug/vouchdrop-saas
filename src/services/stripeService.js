import Stripe from 'stripe';
import { getPlan, getPlanPriceCents, normalizePlanId, PLAN_ORDER, sanitizeWorkspace } from '../data/plans.js';

export function createStripeService(config, store) {
  const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;

  async function createCheckoutSession({ workspace, user, targetPlan, billingCycle = 'monthly' }) {
    const rawTarget = String(targetPlan || '').trim();
    const resolvedPlan = rawTarget === 'smb' ? 'agency' : rawTarget;
    if (!PLAN_ORDER.includes(resolvedPlan)) {
      const err = new Error('Invalid target plan.');
      err.status = 400;
      throw err;
    }
    const normalizedPlan = normalizePlanId(resolvedPlan);
    const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
    const plan = getPlan(normalizedPlan);

    if (normalizedPlan === 'free') {
      if (stripe && workspace.stripeSubscriptionId) {
        await stripe.subscriptions.cancel(workspace.stripeSubscriptionId).catch(() => {});
      }
      const updated = await store.updateWorkspace(workspace.id, {
        plan: 'free',
        billingCycle: 'monthly',
        subscriptionStatus: 'active',
        stripeSubscriptionId: null,
        whiteLabelEnabled: false
      });
      return { mode: stripe ? 'stripe' : 'local', immediate: true, workspace: sanitizeWorkspace(updated), message: 'Moved to Free Plan.' };
    }

    if (stripe) {
      let customerId = workspace.stripeCustomerId;
      if (!customerId) {
        const c = await stripe.customers.create({
          email: user.email,
          name: workspace.name,
          metadata: { workspaceId: workspace.id }
        });
        customerId = c.id;
        await store.updateWorkspace(workspace.id, { stripeCustomerId: customerId });
      }
      const priceId = config.stripePrices[normalizedPlan]?.[cycle];
      const lineItem = priceId
        ? { price: priceId, quantity: 1 }
        : {
            price_data: {
              currency: 'usd',
              product_data: { name: `SharedTerm ${plan.name} (${cycle})`, description: plan.tagline },
              unit_amount: getPlanPriceCents(normalizedPlan, cycle),
              recurring: { interval: cycle === 'annual' ? 'year' : 'month' }
            },
            quantity: 1
          };

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: customerId,
        line_items: [lineItem],
        client_reference_id: workspace.id,
        metadata: { workspaceId: workspace.id, targetPlan: normalizedPlan, billingCycle: cycle },
        subscription_data: { metadata: { workspaceId: workspace.id, targetPlan: normalizedPlan, billingCycle: cycle } },
        success_url: `${config.appUrl}/#settings?billing=success&plan=${normalizedPlan}`,
        cancel_url: `${config.appUrl}/#settings?billing=cancelled`
      });
      return { mode: 'stripe', immediate: false, checkoutUrl: session.url, sessionId: session.id };
    }

    if (!config.allowBillingSimulation) {
      const err = new Error('Stripe billing is not configured on this server.');
      err.status = 503;
      throw err;
    }

    const updated = await store.updateWorkspace(workspace.id, {
      plan: normalizedPlan,
      billingCycle: cycle,
      subscriptionStatus: 'active',
      stripeCustomerId: workspace.stripeCustomerId || `cus_sim_${workspace.id.slice(-8)}`
    });
    return {
      mode: 'simulation',
      immediate: true,
      workspace: sanitizeWorkspace(updated),
      message: `Updated workspace to ${plan.name} (${cycle}). Add STRIPE_SECRET_KEY for live Stripe Checkout.`
    };
  }

  async function createBillingPortalSession({ workspace }) {
    if (stripe) {
      if (!workspace.stripeCustomerId) {
        const err = new Error('No Stripe customer exists yet. Subscribe to a paid plan first.');
        err.status = 400;
        throw err;
      }
      const portal = await stripe.billingPortal.sessions.create({
        customer: workspace.stripeCustomerId,
        return_url: `${config.appUrl}/#settings`
      });
      return { mode: 'stripe', portalUrl: portal.url };
    }
    return {
      mode: 'simulation',
      portalUrl: `${config.appUrl}/#settings?portal=sandbox`,
      message: 'Running in local billing mode. Add STRIPE_SECRET_KEY to launch live Stripe Billing Portal.'
    };
  }

  async function applyWebhookEvent(event) {
    const isNew = await store.recordStripeEventIfNew(event.id, event.type);
    if (!isNew) return { processed: false, duplicate: true };

    const obj = event.data?.object || {};
    if (event.type === 'checkout.session.completed') {
      const workspaceId = obj.metadata?.workspaceId || obj.client_reference_id;
      const targetPlan = obj.metadata?.targetPlan;
      if (workspaceId && PLAN_ORDER.includes(targetPlan)) {
        await store.updateWorkspace(workspaceId, {
          plan: targetPlan,
          billingCycle: obj.metadata?.billingCycle || 'monthly',
          subscriptionStatus: 'active',
          stripeCustomerId: obj.customer || undefined,
          stripeSubscriptionId: obj.subscription || undefined
        });
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const ws = obj.metadata?.workspaceId
        ? await store.getWorkspace(obj.metadata.workspaceId)
        : obj.customer
          ? await store.findWorkspaceByStripeCustomerId(obj.customer)
          : null;
      if (ws) {
        await store.updateWorkspace(ws.id, {
          plan: 'free',
          billingCycle: 'monthly',
          subscriptionStatus: 'canceled',
          stripeSubscriptionId: null,
          whiteLabelEnabled: false
        });
      }
    }
    return { processed: true, duplicate: false };
  }

  return { isLive: Boolean(stripe), createCheckoutSession, createBillingPortalSession, applyWebhookEvent };
}
