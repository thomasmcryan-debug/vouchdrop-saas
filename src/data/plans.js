export const PLANS = {
  free: {
    id: 'free',
    name: 'Sandbox',
    tagline: 'Test earned renewal credits with up to 10 accounts free. No credit card required.',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    customerLimit: 10,
    bountyLimit: 6,
    seatLimit: 1,
    webhooksEnabled: false,
    storeLogoEnabled: false,
    whiteLabelEnabled: false,
    customDomainEnabled: false,
    shopifySyncEnabled: false,
    assetExportEnabled: true,
    badge: 'Free Sandbox',
    highlights: [
      'Up to 10 participating B2B company accounts',
      '6 customizable a la carte advocacy activities',
      '1-Click Earned-Discount Renewal Offer links',
      'Tracked AP/AR Credit Notes (CN-YYYY-XXXX) & PDF Memos',
      'Embeddable B2B Outcome Proof Wall (includes SharedTerm badge)'
    ]
  },
  agency: {
    id: 'agency',
    name: 'Agency & Services',
    tagline: 'One retained retainer or warm client intro pays for the whole year. Full white-label included.',
    monthlyPrice: 99,
    annualMonthlyPrice: 79,
    customerLimit: 100,
    bountyLimit: 30,
    seatLimit: 5,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Best for Agencies | White-Label',
    highlights: [
      'Your Company Logo, 100% White-Label & Custom Domain (zero SharedTerm branding)',
      'Up to 100 company accounts, 30 custom activities & 5 team seats (RBAC)',
      'Multi-contact company accounts (champions + AP/Finance stakeholders)',
      'Printable AP/AR Credit Memos, CRM/Finance Webhooks & CSV ledger export',
      'Website Program Playbook Generator + Sales-Ready Proof Wall'
    ]
  },
  growth: {
    id: 'growth',
    name: 'Growth SaaS',
    tagline: 'For B2B SaaS & CS teams replacing blanket renewal discounts with earned advocacy.',
    monthlyPrice: 249,
    annualMonthlyPrice: 199,
    customerLimit: 1000,
    bountyLimit: 100,
    seatLimit: 15,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Most Popular',
    highlights: [
      'Your Company Logo, 100% White-Label & Custom Domain (zero SharedTerm branding)',
      'Up to 1,000 company accounts, 100 activities & 15 team seats',
      'Automated Stripe Invoice Balance Credits & Tracked Credit Notes',
      '90-day Peer Reference Burnout Caps + Renewal Exposure Alerts',
      'Slack, HubSpot, Salesforce & AP/AR Finance webhook routing'
    ]
  },
  scale: {
    id: 'scale',
    name: 'Enterprise Scale',
    tagline: 'High-volume B2B organizations running an always-on customer advocacy and renewal credit engine.',
    monthlyPrice: 499,
    annualMonthlyPrice: 399,
    customerLimit: 25000,
    bountyLimit: 500,
    seatLimit: 50,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Enterprise Scale',
    highlights: [
      'Your Company Logo, 100% White-Label & Custom Domain (zero SharedTerm branding)',
      'Up to 25,000 company accounts, 50 team seats & multi-contact rollups',
      'Full Stripe, Credit Note, Renewal Offer & AP/AR ledger sync',
      'Bulk account CSV import, targeted invites & executive asset exports',
      'Priority webhook SLA & automated credit expiry sweeps'
    ]
  }
};

export const PLAN_ORDER = ['free', 'agency', 'growth', 'scale'];

export function normalizePlanId(planId) {
  if (planId === 'smb') return 'agency';
  return PLANS[planId] ? planId : 'free';
}

export function getPlan(planId) {
  return PLANS[normalizePlanId(planId)] || PLANS.free;
}

export function isPaidPlan(planId) {
  const norm = normalizePlanId(planId);
  return norm === 'agency' || norm === 'growth' || norm === 'scale';
}

export function sanitizeWorkspace(ws) {
  if (!ws) return null;
  return {
    ...ws,
    plan: normalizePlanId(ws.plan),
    shopifyAdminToken: ws.shopifyAdminToken ? '••••••••' : '',
    hasShopifyToken: Boolean(ws.shopifyAdminToken),
    shopifyWebhookSecret: ws.shopifyWebhookSecret ? '••••••••' : '',
    hasShopifyWebhookSecret: Boolean(ws.shopifyWebhookSecret)
  };
}

export function getPlanPriceCents(planId, billingCycle = 'monthly') {
  const plan = getPlan(planId);
  if (billingCycle === 'annual') {
    return plan.annualMonthlyPrice * 12 * 100;
  }
  return plan.monthlyPrice * 100;
}
