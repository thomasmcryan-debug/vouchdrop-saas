import crypto from 'node:crypto';

const fallbackSecret = crypto.randomBytes(32).toString('hex');
const PLACEHOLDER_SECRET_RE = /(replace-with|change-me|changeme|your-secret|example|dev-secret|default-secret)/i;

export function loadConfig(overrides = {}) {
  const env = { ...process.env, ...overrides };
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const rawJwtSecret = String(env.JWT_SECRET || '').trim();
  if (isProduction) {
    if (!rawJwtSecret || rawJwtSecret.length < 32 || PLACEHOLDER_SECRET_RE.test(rawJwtSecret)) {
      throw new Error(
        '[vouchdrop] Fatal config error: JWT_SECRET must be set to a non-placeholder random secret of at least 32 characters when NODE_ENV=production.'
      );
    }
  }

  const rawEncKey = String(env.SECRETS_ENCRYPTION_KEY || '').trim();
  if (isProduction && rawEncKey && rawEncKey.length < 32) {
    throw new Error(
      '[vouchdrop] Fatal config error: SECRETS_ENCRYPTION_KEY must be at least 32 characters (or 64 hex chars) when provided in production.'
    );
  }

  const railwayDomain = String(env.RAILWAY_PUBLIC_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const resolvedAppUrl = (env.APP_URL || (railwayDomain ? `https://${railwayDomain}` : 'http://localhost:3000')).replace(/\/$/, '');

  return {
    nodeEnv,
    isProduction,
    port: Number(env.PORT || 3000),
    appUrl: resolvedAppUrl,
    customDomainCnameTarget: String(env.CUSTOM_DOMAIN_CNAME_TARGET || 'portal.sharedterm.com').trim().toLowerCase(),
    databaseUrl: env.DATABASE_URL || '',
    jwtSecret: rawJwtSecret || fallbackSecret,
    jwtTtlSeconds: Number(env.JWT_TTL_SECONDS || 60 * 60 * 24 * 7),
    secretsEncryptionKey: rawEncKey,
    cronSecret: String(env.CRON_SECRET || '').trim(),
    enableExpirySweepInterval: env.ENABLE_EXPIRY_SWEEP_INTERVAL !== 'false',
    stripeSecretKey: env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    stripeWebhookSecretPrevious: env.STRIPE_WEBHOOK_SECRET_PREVIOUS || '',
    stripePrices: {
      pilot: {
        monthly: env.STRIPE_PRICE_PILOT_MONTHLY || '',
        annual: env.STRIPE_PRICE_PILOT_ANNUAL || ''
      },
      agency: {
        monthly: env.STRIPE_PRICE_AGENCY_MONTHLY || env.STRIPE_PRICE_SMB_MONTHLY || '',
        annual: env.STRIPE_PRICE_AGENCY_ANNUAL || env.STRIPE_PRICE_SMB_ANNUAL || ''
      },
      smb: {
        monthly: env.STRIPE_PRICE_AGENCY_MONTHLY || env.STRIPE_PRICE_SMB_MONTHLY || '',
        annual: env.STRIPE_PRICE_AGENCY_ANNUAL || env.STRIPE_PRICE_SMB_ANNUAL || ''
      },
      growth: {
        monthly: env.STRIPE_PRICE_GROWTH_MONTHLY || '',
        annual: env.STRIPE_PRICE_GROWTH_ANNUAL || ''
      },
      scale: {
        monthly: env.STRIPE_PRICE_SCALE_MONTHLY || '',
        annual: env.STRIPE_PRICE_SCALE_ANNUAL || ''
      }
    },
    allowBillingSimulation:
      env.ALLOW_BILLING_SIMULATION !== undefined
        ? env.ALLOW_BILLING_SIMULATION === 'true'
        : nodeEnv !== 'production',
    resendApiKey: env.RESEND_API_KEY || '',
    resendFromEmail: env.RESEND_FROM_EMAIL || 'SharedTerm <noreply@sharedterm.com>',
    openaiApiKey: env.OPENAI_API_KEY || '',
    openaiModel: env.OPENAI_MODEL || 'gpt-4o-mini'
  };
}
