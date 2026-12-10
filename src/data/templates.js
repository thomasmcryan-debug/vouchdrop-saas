export const BUSINESS_TYPES = [
  {
    id: 'brick_and_mortar',
    name: 'Brick & Mortar / Local Shop',
    shortLabel: 'Brick & Mortar',
    examples: 'Coffee shops, gyms, salons, restaurants, clinics, auto & retail',
    tagline: 'Put a QR code at checkout and let regulars step up for store vouchers, free add-ons, and VIP perks.'
  },
  {
    id: 'smb_services',
    name: 'SMB & Local Services',
    shortLabel: 'SMB Services',
    examples: 'Agencies, home services, dental/medspas, coaches, contractors',
    tagline: 'Turn satisfied clients into neighbor referrals, before-and-after proof, and invoice credits.'
  },
  {
    id: 'saas',
    name: 'SaaS & Subscriptions',
    shortLabel: 'SaaS / Subscription',
    examples: 'B2B software, memberships, AI tools, digital subscriptions',
    tagline: 'Replace blanket renewal discounts with Stripe credits earned via reference calls, case studies, and beta tests.'
  }
];

export const BOUNTY_TYPES = [
  {
    id: 'referral',
    name: 'Bring-a-Friend / Warm Referral',
    category: 'New Customers',
    summary: 'Reward customers who introduce a friend, neighbor, or peer buyer, instantly alerting your team for warm follow-up.',
    defaultRouting: 'sales_csm_alert'
  },
  {
    id: 'case_study',
    name: 'Verified Spotlight / Case Study',
    category: 'Proof Wall (TOS-Safe)',
    summary: 'Capture authentic 60-second stories or photo spotlights that publish to your Verified Proof Wall with 1-click consent (zero Google/Yelp TOS risk).',
    defaultRouting: 'proof_wall'
  },
  {
    id: 'product_feedback',
    name: 'Try Something New & Give Feedback',
    category: 'Menu & Product QA',
    summary: 'Invite regulars to taste-test a new item, try a new class, or beta test a feature and route honest feedback straight to your team.',
    defaultRouting: 'product_feedback'
  },
  {
    id: 'public_review',
    name: 'Honest B2B Platform Review',
    category: 'FTC-Safe G2/Capterra',
    summary: 'Reward verified honest reviews on platforms that permit disclosed incentives (G2, Capterra) with built-in FTC & Google/Yelp TOS guardrails.',
    defaultRouting: 'proof_wall'
  },
  {
    id: 'reference_call',
    name: 'Peer Reference / VIP Panel',
    category: 'High-Trust Proof',
    summary: 'Let loyal customers vouch for you in a quick 15-minute buyer call or VIP sounding board, protected by 90-day burnout cooldown caps.',
    defaultRouting: 'sales_csm_alert'
  },
  {
    id: 'custom_ask',
    name: 'Custom Step-Up Task',
    category: 'Flexible Perks',
    summary: 'Create any proactive ask (off-peak visits, annual plan switch, logo permission, template share) paired with store vouchers, credits, or perks.',
    defaultRouting: 'none'
  }
];

export const REWARD_RAILS = [
  { id: 'store_voucher', label: 'Store Voucher / QR Code', description: 'Generates a unique one-time code (VD-XXXX-XXXX) redeemable at the register or on an invoice.' },
  { id: 'stripe_credit', label: 'Stripe Invoice Credit', description: 'Applies negative balance credit automatically to the customer next Stripe invoice.' },
  { id: 'renewal_discount', label: 'Membership / Renewal Discount', description: 'Tracks progress toward a membership, retainer, or annual renewal discount goal.' },
  { id: 'usage_webhook', label: 'Loyalty / App Credits Webhook', description: 'Dispatches an HMAC-SHA256 signed webhook to add points, API tokens, or seats.' },
  { id: 'custom_reward', label: 'Custom Perk / Freebie', description: 'Free coffee, complimentary add-on, priority booking, gift card, or VIP invite.' }
];

export const SEED_PRESETS = {
  brick_and_mortar: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Bring a Friend or Neighbor',
        description: 'Introduce a friend who stops in for their first visit or purchase. Both of you unlock a voucher once they visit.',
        instructions: 'Enter your friend name and contact note so our counter staff can welcome them warmly.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 2000,
        rewardLabel: '$20 Store Credit Voucher',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Share a 2-Sentence Customer Spotlight',
        description: 'Tell neighbors why you love visiting in two candid sentences and approve featuring your quote on our local Proof Wall (100% Google/Yelp TOS-safe).',
        instructions: 'Share your favorite order or experience and whether we can feature your spotlight.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 1500,
        rewardLabel: '$15 Off Next Visit Voucher',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: 'Try Our New Seasonal Item & Rate It',
        description: 'Be one of the first 25 regulars to test our new menu item or class format and tell us bluntly what to keep or fix.',
        instructions: 'Tell us what you tried, what stood out, and one honest suggestion.',
        rewardRail: 'custom_reward',
        rewardAmountCents: 1200,
        rewardLabel: 'Free Add-On or Drink ($12 Value)',
        routingTarget: 'product_feedback',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: true
      },
      {
        bountyType: 'custom_ask',
        title: 'Off-Peak Weekday Visit Check-In',
        description: 'Step up during quiet Tuesday or Wednesday afternoons (1pm to 4pm) and unlock instant credit toward your next month.',
        instructions: 'Enter your visit date/receipt note to claim your off-peak bonus drop.',
        rewardRail: 'renewal_discount',
        rewardAmountCents: 1500,
        rewardLabel: '$15 Toward Monthly Membership',
        routingTarget: 'none',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Instagram / Local Community Tag',
        description: 'Tag us in a story or post from your visit and drop the handle/link below for an instant thank-you voucher.',
        instructions: 'Paste your handle or post link.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 1000,
        rewardLabel: '$10 Store Credit Voucher',
        routingTarget: 'none',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: 'Join Our 15-Min Quarterly Customer Panel',
        description: 'Hop on a friendly 15-minute chat with the owner to shape next season hours, offerings, and perks. Capped at 1 per quarter.',
        instructions: 'Share your preferred weekday time window.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 4000,
        rewardLabel: '$40 VIP Store Voucher',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'Neighborhood Regular',
        contactName: 'Maya Lin',
        contactEmail: 'maya.lin@localdemo.example',
        stripeCustomerId: 'cus_local_maya',
        acvCents: 120000,
        renewalTargetCents: 7500,
        annualCapCents: 25000,
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'VIP Member',
        contactName: 'Carlos Rivera',
        contactEmail: 'carlos@localdemo.example',
        stripeCustomerId: 'cus_local_carlos',
        acvCents: 180000,
        renewalTargetCents: 10000,
        annualCapCents: 35000,
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  },
  smb_services: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Refer a Neighbor or Business Peer',
        description: 'Introduce a homeowner or business owner who needs our services. Earn invoice credit once they book.',
        instructions: 'Share their contact details and project context.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 15000,
        rewardLabel: '$150 Next-Invoice Voucher',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Before & After Project Story',
        description: 'Share 3 quick answers about your finished project and allow us to showcase your verified story on our local Proof Wall (100% Google/Yelp TOS-safe).',
        instructions: 'Describe the original issue, what our crew delivered, and the measurable result.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 10000,
        rewardLabel: '$100 Invoice Credit',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: '2-Minute Post-Job Quality Check',
        description: 'Tell operations one thing we nailed and one thing we can tighten up on our next visit.',
        instructions: 'Share candid feedback on scheduling, quality, or communication.',
        rewardRail: 'custom_reward',
        rewardAmountCents: 5000,
        rewardLabel: 'Priority Booking Pass + $50 Credit',
        routingTarget: 'product_feedback',
        cooldownDays: 60,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: 'Quick 10-Min Peer Reference for a Major Project',
        description: 'Answer a few questions for a prospective client considering a major project. Capped at 1 call per quarter.',
        instructions: 'Let us know your preferred time window.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 20000,
        rewardLabel: '$200 Service Account Credit',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Annual Care Plan Early Renewal Bonus',
        description: 'Step up early on your annual maintenance renewal and apply earned vouchers seamlessly.',
        instructions: 'Confirm your renewal date and preferred service window.',
        rewardRail: 'renewal_discount',
        rewardAmountCents: 12500,
        rewardLabel: '$125 Renewal Credit',
        routingTarget: 'none',
        cooldownDays: 365,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Yard Sign / Local Showcase Permission',
        description: 'Allow our crew to place a clean project sign during your job week for an automatic service voucher.',
        instructions: 'Confirm site address approval below.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 7500,
        rewardLabel: '$75 Service Voucher',
        routingTarget: 'none',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'Oakridge Properties',
        contactName: 'Rachel Kim',
        contactEmail: 'rachel@oakridge.example',
        stripeCustomerId: 'cus_smb_oakridge',
        acvCents: 840000,
        renewalTargetCents: 40000,
        annualCapCents: 120000,
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Summit Dental Group',
        contactName: 'Dr. Andre Bell',
        contactEmail: 'andre@summitdental.example',
        stripeCustomerId: 'cus_smb_summit',
        acvCents: 1200000,
        renewalTargetCents: 50000,
        annualCapCents: 180000,
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  },
  saas: {
    bounties: [
      {
        bountyType: 'reference_call',
        title: '15-Min Buyer Reference Call',
        description: 'Share an honest 15-minute peer perspective with an evaluating buyer. Capped at 1 call per quarter.',
        instructions: 'Confirm preferred topics (implementation, ROI, security) and availability.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 35000,
        rewardLabel: '$350 Stripe Invoice Credit',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: '3-Minute Async Case Study',
        description: 'Answer three short questions about the problem you solved and measurable results achieved. You control publish consent.',
        instructions: 'Share before-state, key workflow win, and one measurable result.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 25000,
        rewardLabel: '$250 Stripe Invoice Credit',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'public_review',
        title: 'Verified Honest G2 / Capterra Review',
        description: 'Submit an honest, candid review of your experience (positive, mixed, or constructive). All ratings qualify equally with official disclosure.',
        instructions: 'Publish your honest review on G2 or Capterra with standard incentive disclosure and paste your link.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 10000,
        rewardLabel: '$100 Invoice Credit',
        routingTarget: 'proof_wall',
        cooldownDays: 365,
        ftcDisclosureRequired: true,
        autoApprove: false
      },
      {
        bountyType: 'referral',
        title: 'Warm Peer Referral Intro',
        description: 'Introduce a peer leader who could benefit from our product. Our Sales/CSM lead handles outreach respectfully.',
        instructions: 'Provide peer details and brief intro context.',
        rewardRail: 'renewal_discount',
        rewardAmountCents: 50000,
        rewardLabel: '$500 Renewal Discount Credit',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: 'Beta Feature & UX Stress Test',
        description: 'Test our upcoming workflow release for 10 minutes and share blunt feedback on friction points.',
        instructions: 'Tell us what worked, what slowed you down, and one capability you need next.',
        rewardRail: 'usage_webhook',
        rewardAmountCents: 15000,
        rewardLabel: '+50,000 Usage Credits ($150 value)',
        routingTarget: 'product_feedback',
        cooldownDays: 60,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Homepage Logo Permission & Workflow Template',
        description: 'Approve displaying your company logo on our customer wall and share one anonymized workflow template.',
        instructions: 'Confirm logo approval and share a brief template outline.',
        rewardRail: 'custom_reward',
        rewardAmountCents: 20000,
        rewardLabel: '1 Month Priority Support + $200 Value',
        routingTarget: 'proof_wall',
        cooldownDays: 365,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'Northstar Logistics',
        contactName: 'Hannah Park',
        contactEmail: 'hannah@northstarlogistics.example',
        stripeCustomerId: 'cus_demo_northstar',
        acvCents: 3600000,
        renewalTargetCents: 120000,
        annualCapCents: 540000,
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Redwood FinOps',
        contactName: 'Devon Brooks',
        contactEmail: 'devon@redwoodfinops.example',
        stripeCustomerId: 'cus_demo_redwood',
        acvCents: 4800000,
        renewalTargetCents: 180000,
        annualCapCents: 720000,
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  }
};

export function getSeedPreset(businessType = 'brick_and_mortar') {
  return SEED_PRESETS[businessType] || SEED_PRESETS.brick_and_mortar;
}
