import express from 'express';
import { verifyStripeWebhookSignature } from '../services/stripeWebhook.js';

export function createWebhookRouter({ config, stripeService }) {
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

  return router;
}
