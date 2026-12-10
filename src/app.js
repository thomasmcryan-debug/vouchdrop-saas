import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createStore } from '../db/store.js';
import { loadConfig } from './config.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createSlidingWindowRateLimiter } from './middleware/rateLimit.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { createEmailService } from './services/email.js';
import { createFulfillmentService } from './services/fulfillment.js';
import { createShopifyAndInstrumentService } from './services/shopifyService.js';
import { createStripeService } from './services/stripeService.js';
import { createAlertsRouter } from './routes/alerts.js';
import { createAssetsRouter } from './routes/assets.js';
import { createAuthRouter } from './routes/auth.js';
import { createBillingRouter } from './routes/billing.js';
import { createBountiesRouter } from './routes/bounties.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createCustomersRouter } from './routes/customers.js';
import { createInstrumentsRouter } from './routes/instruments.js';
import { createPlaybookRouter } from './routes/playbook.js';
import { createPortalRouter } from './routes/portal.js';
import { createSettingsRouter } from './routes/settings.js';
import { createSubmissionsRouter } from './routes/submissions.js';
import { createTeamRouter } from './routes/team.js';
import { createWebhookRouter } from './routes/webhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');

export function createApp(options = {}) {
  const config = loadConfig(options.envOverrides || {});
  const store = options.store || createStore(config.databaseUrl);
  const emailService = options.emailService || createEmailService(config, options.fetchImpl);
  const stripeService = options.stripeService || createStripeService(config, store);
  const shopifyService =
    options.shopifyService || createShopifyAndInstrumentService({ store, fetchImpl: options.fetchImpl });
  const fulfillmentService =
    options.fulfillmentService ||
    createFulfillmentService({
      config,
      store,
      emailService,
      shopifyService,
      fetchImpl: options.fetchImpl,
      lookupFn: options.lookupFn
    });
  const requireAuth = createAuthMiddleware(config, store);

  const limits = options.rateLimits || {};
  const authRateLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.authWindowMs || 15 * 60 * 1000,
    maxRequests: limits.authMax || 30,
    message: 'Too many authentication attempts. Please wait and retry.'
  });
  const portalRateLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.portalWindowMs || 5 * 60 * 1000,
    maxRequests: limits.portalMax || 120,
    message: 'Too many portal requests. Please wait briefly.'
  });
  // Two-tier walk-in join limiter: high shared-Wi-Fi IP ceiling (120/15m per IP+slug) + strict per-email limiter (5/15m)
  const walkInJoinIpLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.joinIpWindowMs || 15 * 60 * 1000,
    maxRequests: limits.joinIpMax || 120,
    keyGenerator: (req) => `${req.ip || req.socket?.remoteAddress || 'unknown'}:${req.params?.slug || 'global'}`,
    message: 'High walk-in traffic on this network right now. Please wait a moment and retry.'
  });
  const walkInJoinEmailLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.joinEmailWindowMs || 15 * 60 * 1000,
    maxRequests: limits.joinEmailMax || 5,
    keyGenerator: (req) => {
      const email = String(req.body?.email || '').trim().toLowerCase() || (req.ip || 'unknown');
      return `${req.params?.slug || 'global'}:${email}`;
    },
    message: 'Too many pass requests for this email. Please check your inbox or wait a few minutes.'
  });
  const emailAccessLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.emailAccessWindowMs || 15 * 60 * 1000,
    maxRequests: limits.emailAccessMax || 60,
    message: 'Too many pass link requests. Please check your inbox or wait a few minutes.'
  });
  const generalApiLimiter = createSlidingWindowRateLimiter({
    windowMs: limits.apiWindowMs || 5 * 60 * 1000,
    maxRequests: limits.apiMax || 400
  });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders(config));

  app.get('/health', async (_req, res) => {
    try {
      const dbHealth = await store.healthCheck();
      return res.json({
        status: 'ok',
        service: 'vouchdrop-saas',
        store: dbHealth.mode,
        uptimeSeconds: Math.round(process.uptime())
      });
    } catch (err) {
      return res.status(503).json({ status: 'degraded', error: err.message });
    }
  });

  // Stripe and Shopify webhooks MUST mount before global express.json() for raw body HMAC verification
  app.use('/api/webhooks', createWebhookRouter({ config, store, stripeService, shopifyService }));

  app.use(express.json({ limit: '4mb' }));
  app.use('/api', generalApiLimiter);

  app.use('/api', createCatalogRouter({ config, store }));
  app.use('/api/auth', createAuthRouter({ config, store, emailService, requireAuth, authRateLimiter }));
  app.use('/api/team', createTeamRouter({ config, store, emailService, requireAuth }));
  app.use('/api/bounties', createBountiesRouter({ store, requireAuth }));
  app.use('/api/customers', createCustomersRouter({ config, store, requireAuth, emailService, fulfillmentService }));
  app.use(
    '/api/portal',
    createPortalRouter({
      config,
      store,
      emailService,
      fulfillmentService,
      shopifyService,
      portalRateLimiter,
      emailAccessLimiter,
      walkInJoinIpLimiter,
      walkInJoinEmailLimiter
    })
  );
  app.use('/api/submissions', createSubmissionsRouter({ config, store, requireAuth, fulfillmentService, shopifyService, emailService }));
  app.use('/api/playbook', createPlaybookRouter({ store, requireAuth, fetchImpl: options.fetchImpl, lookupFn: options.lookupFn }));
  app.use('/api/instruments', createInstrumentsRouter({ config, store, requireAuth, shopifyService, fulfillmentService, emailService }));
  app.use('/api/alerts', createAlertsRouter({ store, requireAuth, shopifyService, fulfillmentService }));
  app.use('/api/assets', createAssetsRouter({ store, requireAuth }));
  app.use(
    '/api/settings',
    createSettingsRouter({
      config,
      store,
      requireAuth,
      lookupFn: options.lookupFn,
      fulfillmentService,
      shopifyService,
      dnsResolvers: options.dnsResolvers || null
    })
  );
  app.use('/api/billing', createBillingRouter({ stripeService, requireAuth }));

  app.use('/api/*', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

  app.use(express.static(publicDir, { maxAge: config.isProduction ? '1h' : 0 }));
  app.get('*', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
    if (status >= 500) console.error('[vouchdrop] Unhandled error:', err);
    res.status(status).json({
      error: status >= 500 && config.isProduction ? 'Internal server error.' : err.message || 'Request failed.',
      ...(status < 500 && err.code ? { code: err.code } : {})
    });
  });

  return { app, config, store, emailService, stripeService, shopifyService, fulfillmentService };
}
