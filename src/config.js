import crypto from 'node:crypto';

const fallbackSecret = crypto.randomBytes(32).toString('hex');

export function loadConfig(overrides = {}) {
  const env = { ...process.env, ...overrides };
  const nodeEnv = env.NODE_ENV || 'development';

  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number(env.PORT || 3000),
    appUrl: (env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
    databaseUrl: env.DATABASE_URL || '',
    jwtSecret: env.JWT_SECRET || fallbackSecret,
    jwtTtlSeconds: Number(env.JWT_TTL_SECONDS || 60 * 60 * 24 * 7),
    stripeSecretKey: env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    stripeWebhookSecretPrevious: env.STRIPE_WEBHOOK_SECRET_PREVIOUS || '',
    stripePrices: {
      smb: {
        monthly: env.STRIPE_PRICE_SMB_MONTHLY || '',
        annual: env.STRIPE_PRICE_SMB_ANNUAL || ''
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
    resendFromEmail: env.RESEND_FROM_EMAIL || 'VouchDrop <noreply@vouchdrop.com>',
    openaiApiKey: env.OPENAI_API_KEY || '',
    openaiModel: env.OPENAI_MODEL || 'gpt-4o-mini'
  };
}
