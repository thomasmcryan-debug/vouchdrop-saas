export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Launch your first proactive task board free',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    customerLimit: 25,
    bountyLimit: 6,
    webhooksEnabled: false,
    badge: 'Free Forever',
    highlights: [
      'Up to 25 participating customers',
      '6 proactive customer tasks & rewards',
      'Counter QR Code + Magic-Link Portal',
      '1-click Voucher Code redemption',
      'Embeddable Verified Proof Wall'
    ]
  },
  smb: {
    id: 'smb',
    name: 'Local & SMB',
    tagline: 'Built for shops, studios, clinics & local services',
    monthlyPrice: 49,
    annualMonthlyPrice: 39,
    customerLimit: 500,
    bountyLimit: 25,
    webhooksEnabled: true,
    badge: 'Brick & Mortar Pick',
    highlights: [
      'Up to 500 active participating customers',
      '25 custom tasks, perks & store vouchers',
      'Printable Counter QR & receipt links',
      'FTC-safe honest Google/Yelp/G2 review checks',
      'Instant Referral & Feedback alerts (Email/Slack)'
    ]
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    tagline: 'Multi-location SMBs & subscription SaaS teams',
    monthlyPrice: 149,
    annualMonthlyPrice: 122,
    customerLimit: 5000,
    bountyLimit: 100,
    webhooksEnabled: true,
    badge: 'Most Popular',
    highlights: [
      'Up to 5,000 participating customers',
      'Automated Stripe Invoice Credit issuance',
      'Renewal & Membership Progress Goals',
      'Reference Concierge with 90-day burnout caps',
      'HMAC-signed Usage / Loyalty Credit Webhooks'
    ]
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'High-volume brands, franchises & SaaS scaleups',
    monthlyPrice: 399,
    annualMonthlyPrice: 329,
    customerLimit: 50000,
    bountyLimit: 500,
    webhooksEnabled: true,
    badge: 'Multi-Location Scale',
    highlights: [
      'Up to 50,000 customer accounts',
      'Unlimited custom reward rails & routing rules',
      'Reference & Referral Revenue Attribution Ledger',
      'Custom branding & multi-location controls',
      'Priority webhook & Stripe delivery SLA'
    ]
  }
};

export const PLAN_ORDER = ['free', 'smb', 'growth', 'scale'];

export function getPlan(planId) {
  return PLANS[planId] || PLANS.free;
}

export function getPlanPriceCents(planId, billingCycle = 'monthly') {
  const plan = getPlan(planId);
  if (billingCycle === 'annual') {
    return plan.annualMonthlyPrice * 12 * 100;
  }
  return plan.monthlyPrice * 100;
}
