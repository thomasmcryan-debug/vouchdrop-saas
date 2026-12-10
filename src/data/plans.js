export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Test your first 25 regulars free. No credit card required.',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    customerLimit: 25,
    bountyLimit: 6,
    seatLimit: 1,
    webhooksEnabled: false,
    storeLogoEnabled: false,
    whiteLabelEnabled: false,
    customDomainEnabled: false,
    shopifySyncEnabled: false,
    assetExportEnabled: true,
    badge: 'Free Forever',
    highlights: [
      'Up to 25 participating regulars',
      '6 customizable a la carte tasks & perks',
      'Counter QR Code + vouchdrop.com/yourbrand link',
      'Free-form customer submissions & photo uploads',
      '1-click Voucher redemption & Proof Wall (includes VouchDrop badge)'
    ]
  },
  smb: {
    id: 'smb',
    name: 'Local & SMB',
    tagline: 'One referred customer pays for the whole year. Full white-label included.',
    monthlyPrice: 49,
    annualMonthlyPrice: 39,
    customerLimit: 500,
    bountyLimit: 25,
    seatLimit: 3,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Best Value | White-Label',
    highlights: [
      'Your Store Logo, 100% White-Label & Custom Brand URL (zero VouchDrop branding)',
      'Up to 500 active club members, 25 custom tasks & 3 team seats',
      'Shopify discount codes & tracked credit notes',
      'Website Playbook Generator + Asset Export pack',
      'Reward budget alerts, customer notes & invoice credit tracking'
    ]
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    tagline: 'For growing Shopify brands, multi-site SMBs & SaaS teams scaling referrals.',
    monthlyPrice: 149,
    annualMonthlyPrice: 122,
    customerLimit: 5000,
    bountyLimit: 100,
    seatLimit: 10,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Most Popular',
    highlights: [
      'Your Store Logo, 100% White-Label & Custom Brand URL (zero VouchDrop branding)',
      'Up to 5,000 members, 100 customizable tasks & 10 team seats',
      'Automated Stripe credits, Shopify codes & Credit Notes',
      'CRM + finance renewal note routing & webhooks',
      'Reference burnout caps + real-time budget exposure alerts'
    ]
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'High-volume franchises & brands running an always-on customer referral engine.',
    monthlyPrice: 399,
    annualMonthlyPrice: 329,
    customerLimit: 50000,
    bountyLimit: 500,
    seatLimit: 50,
    webhooksEnabled: true,
    storeLogoEnabled: true,
    whiteLabelEnabled: true,
    customDomainEnabled: true,
    shopifySyncEnabled: true,
    assetExportEnabled: true,
    badge: 'Multi-Location Scale',
    highlights: [
      'Your Store Logo, 100% White-Label & Custom Brand URLs (zero VouchDrop branding)',
      'Up to 50,000 member profiles, 50 team seats & custom rules',
      'Full Shopify, Stripe, Credit Note & invoice ledger sync',
      'Bulk customer email invites & press-kit asset exports',
      'Priority webhook & custom domain SLA'
    ]
  }
};

export const PLAN_ORDER = ['free', 'smb', 'growth', 'scale'];

export function getPlan(planId) {
  return PLANS[planId] || PLANS.free;
}

export function isPaidPlan(planId) {
  return planId === 'smb' || planId === 'growth' || planId === 'scale';
}

export function sanitizeWorkspace(ws) {
  if (!ws) return null;
  return {
    ...ws,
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
