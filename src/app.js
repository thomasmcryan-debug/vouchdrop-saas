import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createStore } from '../db/store.js';
import { loadConfig } from './config.js';
import { isPaidPlan } from './data/plans.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createSlidingWindowRateLimiter } from './middleware/rateLimit.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { createEmailService } from './services/email.js';
import { runGlobalExpirySweep } from './services/expirySweep.js';
import { runGlobalLifecycleSweep } from './services/lifecycleEngine.js';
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
import { createLifecycleRouter } from './routes/lifecycle.js';
import { createOffersRouter } from './routes/offers.js';
import { createPlaybookRouter } from './routes/playbook.js';
import { createPortalRouter } from './routes/portal.js';
import { createSettingsRouter } from './routes/settings.js';
import { createSubmissionsRouter } from './routes/submissions.js';
import { createTeamRouter } from './routes/team.js';
import { createVocRouter } from './routes/voc.js';
import { createWebhookRouter } from './routes/webhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');

function timingSafeSecretEqual(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided), 'utf8');
  const b = Buffer.from(String(expected), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createApp(options = {}) {
  const config = loadConfig(options.envOverrides || {});
  const store =
    options.store ||
    createStore(config.databaseUrl, {
      secretsEncryptionKey: config.secretsEncryptionKey,
      jwtSecret: config.jwtSecret
    });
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
        service: 'sharedterm-saas',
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

  // Secret-guarded cron endpoint for automated voucher expiration and pre-expiry reminders
  app.post('/api/cron/expiry-sweep', async (req, res, next) => {
    try {
      if (!config.cronSecret) {
        return res.status(503).json({
          error: 'CRON_SECRET is not configured on this server.',
          code: 'CRON_NOT_CONFIGURED'
        });
      }
      const authHeader = String(req.headers.authorization || '');
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const provided = bearer || String(req.headers['x-cron-secret'] || '').trim();
      if (!timingSafeSecretEqual(provided, config.cronSecret)) {
        return res.status(401).json({ error: 'Invalid cron secret.', code: 'INVALID_CRON_SECRET' });
      }
      const withinDays = Math.max(1, Math.min(90, Number(req.body?.withinDays) || 14));
      const sendReminders = req.body?.sendReminders !== false;
      const summary = await runGlobalExpirySweep({ config, store, emailService, withinDays, sendReminders });
      return res.json(summary);
    } catch (err) {
      return next(err);
    }
  });

  // Secret-guarded cron endpoint for automated 90-day Pre-Renewal Lifecycle Hooks & Multi-Year Offer triggers
  app.post('/api/cron/lifecycle-sweep', async (req, res, next) => {
    try {
      if (!config.cronSecret) {
        return res.status(503).json({
          error: 'CRON_SECRET is not configured on this server.',
          code: 'CRON_NOT_CONFIGURED'
        });
      }
      const authHeader = String(req.headers.authorization || '');
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const provided = bearer || String(req.headers['x-cron-secret'] || '').trim();
      if (!timingSafeSecretEqual(provided, config.cronSecret)) {
        return res.status(401).json({ error: 'Invalid cron secret.', code: 'INVALID_CRON_SECRET' });
      }
      const withinDays = req.body?.withinDays !== undefined ? Number(req.body.withinDays) : null;
      const summary = await runGlobalLifecycleSweep({ config, store, emailService, withinDays });
      return res.json(summary);
    } catch (err) {
      return next(err);
    }
  });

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
  app.use('/api/offers', createOffersRouter({ config, store, requireAuth, emailService }));
  app.use('/api/lifecycle', createLifecycleRouter({ config, store, emailService, requireAuth }));
  app.use('/api/voc', createVocRouter({ config, store, requireAuth, emailService }));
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

  // Verified Custom Domain Host routing: visiting https://portal.mybrand.com/ lands directly in that portal's join flow
  app.get('/', async (req, res, next) => {
    try {
      const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase()
        .replace(/:\d+$/, '');
      if (rawHost && rawHost !== 'localhost' && rawHost !== '127.0.0.1' && typeof store.findWorkspaceByVerifiedCustomDomain === 'function') {
        const ws = await store.findWorkspaceByVerifiedCustomDomain(rawHost);
        if (ws && isPaidPlan(ws.plan)) {
          const ref = typeof req.query?.ref === 'string' ? req.query.ref.trim().slice(0, 32) : '';
          const target = ref ? `/j/${encodeURIComponent(ws.slug)}?ref=${encodeURIComponent(ref)}` : `/j/${encodeURIComponent(ws.slug)}`;
          return res.redirect(302, target);
        }
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });

  const sendIndexHtml = (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(path.join(publicDir, 'index.html'));
  };

  app.get('/j/:slug', sendIndexHtml);
  app.get('/p/:token', sendIndexHtml);
  app.get('/o/:offerToken', sendIndexHtml);

  app.use(
    express.static(publicDir, {
      maxAge: 0,
      etag: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    })
  );
  app.get('*', sendIndexHtml);

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
    if (status >= 500) console.error('[sharedterm] Unhandled error:', err);
    res.status(status).json({
      error: status >= 500 && config.isProduction ? 'Internal server error.' : err.message || 'Request failed.',
      ...(status < 500 && err.code ? { code: err.code } : {})
    });
  });

  return { app, config, store, emailService, stripeService, shopifyService, fulfillmentService };
}
