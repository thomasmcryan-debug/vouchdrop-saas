import crypto from 'node:crypto';
import express from 'express';
import { isPaidPlan } from '../data/plans.js';
import { isValidShopifyDomain } from '../services/shopifyService.js';
import { verifyStripeWebhookSignature } from '../services/stripeWebhook.js';

function verifyShopifyHmac(rawBodyBuffer, secret, signatureHeader) {
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBodyBuffer).digest('base64');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signatureHeader).trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createWebhookRouter({ config, store, stripeService, shopifyService }) {
  const router = express.Router();

  router.post(
    '/stripe',
    express.raw({ type: 'application/json', limit: '512kb' }),
    async (req, res, next) => {
      try {
        const secrets = [config.stripeWebhookSecret, config.stripeWebhookSecretPrevious].filter(Boolean);
        const event = verifyStripeWebhookSignature({
          rawBody: req.body,
          signatureHeader: req.headers['stripe-signature'],
          secrets
        });
        const outcome = await stripeService.applyWebhookEvent(event);
        return res.json({ received: true, eventId: event.id, duplicate: Boolean(outcome.duplicate) });
      } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
        return next(err);
      }
    }
  );

  // Inbound Shopify orders/paid webhook for automatic two-way discount code redemption
  router.post(
    '/shopify',
    express.raw({ type: 'application/json', limit: '512kb' }),
    async (req, res, next) => {
      try {
        const shopDomain = String(req.headers['x-shopify-shop-domain'] || '').trim().toLowerCase();
        const topic = String(req.headers['x-shopify-topic'] || 'orders/paid').trim().toLowerCase();
        const hmacHeader = String(req.headers['x-shopify-hmac-sha256'] || '').trim();
        const webhookId = String(req.headers['x-shopify-webhook-id'] || '').trim();

        if (!shopDomain || !isValidShopifyDomain(shopDomain)) {
          return res.status(400).json({ error: 'Invalid X-Shopify-Shop-Domain header.', code: 'INVALID_SHOP_DOMAIN' });
        }

        const workspace = await store.findWorkspaceByShopifyDomain(shopDomain);
        if (!workspace || !isPaidPlan(workspace.plan) || !workspace.shopifyWebhookSecret) {
          return res.status(401).json({ error: 'Shopify webhook not configured for this store.', code: 'SHOPIFY_WEBHOOK_UNCONFIGURED' });
        }

        const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''), 'utf8');
        if (!verifyShopifyHmac(rawBuf, workspace.shopifyWebhookSecret, hmacHeader)) {
          return res.status(401).json({ error: 'Invalid Shopify HMAC signature.', code: 'INVALID_SHOPIFY_SIGNATURE' });
        }

        const dedupeKey =
          webhookId || `sha256:${topic}:${crypto.createHash('sha256').update(rawBuf).digest('hex')}`;
        const isNew = await store.recordShopifyEventIfNew(dedupeKey, workspace.id, topic);
        if (!isNew) {
          return res.json({ received: true, duplicate: true, webhookId: dedupeKey });
        }

        let payload = {};
        try {
          payload = JSON.parse(rawBuf.toString('utf8'));
        } catch {
          return res.status(400).json({ error: 'Malformed JSON body.' });
        }

        const redeemedCodes = [];
        let attributedRevenueCents = 0;
        if (topic === 'orders/paid' || topic === 'orders/create') {
          const codes = Array.isArray(payload.discount_codes) ? payload.discount_codes : [];
          const orderRef = String(payload.name || payload.order_number || payload.id || 'Shopify Order');
          const rawTotal = Number(payload.total_price ?? payload.current_total_price ?? payload.subtotal_price ?? 0);
          const parsedOrderTotalCents = Number.isFinite(rawTotal) && rawTotal > 0 ? Math.round(rawTotal * 100) : 0;

          for (const entry of codes) {
            const code = String(entry?.code || '').trim().toUpperCase();
            if (!code) continue;
            const inst = await store.findInstrumentByCode(workspace.id, code);
            if (!inst || (inst.status !== 'issued' && inst.status !== 'partially_redeemed')) continue;
            try {
              const orderTotalForCode = redeemedCodes.length === 0 ? parsedOrderTotalCents : 0;
              await shopifyService.redeemInstrument({
                workspace,
                code,
                orderRef,
                orderTotalCents: orderTotalForCode,
                staffName: 'Shopify Auto-Sync'
              });
              redeemedCodes.push(code);
              attributedRevenueCents += orderTotalForCode;
            } catch {
              // Ignore already redeemed / expired gracefully
            }
          }
        }

        return res.json({ received: true, topic, redeemedCodes, attributedRevenueCents });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}
