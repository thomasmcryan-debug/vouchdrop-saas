export const BUSINESS_TYPES = [
  {
    id: 'brick_and_mortar',
    name: 'Brick & Mortar / Local Shop',
    shortLabel: 'Local Shop',
    examples: 'Coffee shops, gyms, salons, restaurants, clinics, auto & retail',
    tagline: 'Put a QR code at checkout and let regulars step up for store vouchers, Shopify perks, and insider drops.'
  },
  {
    id: 'ecommerce_dtc',
    name: 'Ecommerce / Shopify Brand',
    shortLabel: 'Ecommerce / DTC',
    examples: 'Shopify brands, skincare, apparel, coffee roasters, supplements, home goods',
    tagline: 'Turn post-purchase unboxing moments into Shopify discount codes, UGC photos, and friend referrals.'
  },
  {
    id: 'smb_services',
    name: 'SMB & Local Services',
    shortLabel: 'SMB Services',
    examples: 'Agencies, home services, HVAC, dental/medspas, coaches, contractors',
    tagline: 'Turn satisfied clients into neighbor referrals, photo stories, and tracked invoice credit notes.'
  },
  {
    id: 'saas',
    name: 'SaaS & Subscriptions',
    shortLabel: 'SaaS / Subscription',
    examples: 'B2B software, memberships, AI tools, digital subscriptions',
    tagline: 'Replace blanket renewal discounts with earned credits, tracked credit notes, and peer reference calls.'
  }
];

export const VERTICAL_VOICE = {
  brick_and_mortar: {
    clubName: 'Private Regulars Club',
    memberNoun: 'Regular',
    defaultCompany: 'Local Regular',
    defaultPointsLabel: 'Club Stamps',
    defaultExpiryDays: 60,
    proofBadge: 'Verified Regular',
    proofCta: 'Love us too? Join the Regulars Club for insider perks ->',
    tone: 'casual'
  },
  ecommerce_dtc: {
    clubName: 'VIP Insider Club',
    memberNoun: 'VIP Insider',
    defaultCompany: 'VIP Shopper',
    defaultPointsLabel: 'VIP Points',
    defaultExpiryDays: 90,
    proofBadge: 'Verified Buyer',
    proofCta: 'Love your order? Join the VIP Insider Club for store perks ->',
    tone: 'casual'
  },
  smb_services: {
    clubName: 'VIP Client Club',
    memberNoun: 'VIP Client',
    defaultCompany: 'Valued Client',
    defaultPointsLabel: 'Client Credits',
    defaultExpiryDays: 365,
    proofBadge: 'Verified Client',
    proofCta: 'Happy with our work? Join our VIP Client Club ->',
    tone: 'formal'
  },
  saas: {
    clubName: 'Customer Advisory Portal',
    memberNoun: 'Advisory Partner',
    defaultCompany: 'Customer Account',
    defaultPointsLabel: 'Partner Credits',
    defaultExpiryDays: 365,
    proofBadge: 'Verified Customer',
    proofCta: 'Already a customer? Open the Customer Advisory Portal ->',
    tone: 'formal'
  }
};

export function getVerticalVoice(businessType = 'brick_and_mortar') {
  return VERTICAL_VOICE[businessType] || VERTICAL_VOICE.brick_and_mortar;
}

export function getDefaultExpiryDays(businessType = 'brick_and_mortar') {
  return getVerticalVoice(businessType).defaultExpiryDays || 180;
}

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
    category: 'Brand Assets (TOS-Safe)',
    summary: 'Capture authentic stories, photos, or quotes with 1-click publish consent for your Proof Wall and social channels (zero Google/Yelp TOS risk).',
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
    category: 'A La Carte Perks',
    summary: 'Create any proactive ask (unboxing photos, off-peak visits, annual switch, logo permission, social tag) paired with custom points or rewards.',
    defaultRouting: 'none'
  },
  {
    id: 'freeform',
    name: 'Open / Free-Form Brand Assist',
    category: 'Member Initiative',
    summary: 'Let members proactively send a referral, photo, quote, or testimonial anytime in free-form style and earn points or custom drops.',
    defaultRouting: 'proof_wall'
  }
];

export const REWARD_RAILS = [
  { id: 'store_voucher', label: 'Counter Voucher (VD-XXXX)', description: 'Generates a unique one-time voucher code (VD-XXXX-XXXX) redeemable at checkout or on an invoice.' },
  { id: 'shopify_discount', label: 'Shopify Discount Code', description: 'Issues a unique single-use tracked Shopify discount code (VD-SHOP-XXXX) synced to your store.' },
  { id: 'credit_note', label: 'Tracked Credit Note (CN-XXXX)', description: 'Issues a unique credit note (CN-YYYY-XXXX) with partial or full balance tracking for invoices and renewals.' },
  { id: 'stripe_credit', label: 'Stripe Invoice Credit', description: 'Applies negative balance credit automatically to the customer next Stripe invoice.' },
  { id: 'renewal_discount', label: 'Renewal / Membership Discount', description: 'Tracks earned credit progress toward an upcoming membership, retainer, or annual renewal.' },
  { id: 'usage_webhook', label: 'App Credits / Loyalty Sync', description: 'Automatically sends points, store credits, or bonus perks straight into your app or loyalty system.' },
  { id: 'custom_reward', label: 'Custom Perk / Freebie', description: 'Free coffee, complimentary add-on, priority booking, merch drop, or VIP invite.' }
];

export const SEED_PRESETS = {
  brick_and_mortar: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Gift a Friend a Secret $20 Welcome Pass',
        description: 'Text your personal invite link to a friend. They get $20 off their first visit, and you unlock a $20 voucher the moment they stop in.',
        instructions: 'Share your invite link or drop your friend name below so our counter team rolls out the red carpet.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 2000,
        pointsValue: 200,
        discountPct: 0,
        rewardLabel: '$20 Store Voucher (200 pts)',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Share Your Go-To Order Photo',
        description: 'Snap your favorite order and tell us why it is your pick. Featured regulars unlock 15% off their next order (100% Google/Yelp TOS-safe).',
        instructions: 'Upload a photo or share your favorite item and confirm if we can post it.',
        rewardRail: 'shopify_discount',
        rewardAmountCents: 1500,
        pointsValue: 150,
        discountPct: 15,
        rewardLabel: '15% Off Shopify / Store Code ($15 val)',
        routingTarget: 'proof_wall',
        cooldownDays: 90,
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
        pointsValue: 120,
        discountPct: 0,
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
        instructions: 'Enter your visit date/receipt note or snap a quick pic to claim your off-peak drop.',
        rewardRail: 'credit_note',
        rewardAmountCents: 1500,
        pointsValue: 150,
        discountPct: 0,
        rewardLabel: '$15 Tracked Store Credit Note',
        routingTarget: 'none',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Instagram / Local Community Tag',
        description: 'Tag us in a story or post from your visit and drop the handle, link, or screenshot below for an instant thank-you code.',
        instructions: 'Paste your handle/link or upload your post photo.',
        rewardRail: 'store_voucher',
        rewardAmountCents: 1000,
        pointsValue: 100,
        discountPct: 10,
        rewardLabel: '$10 Store Credit Voucher',
        routingTarget: 'proof_wall',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: 'Join Our 15-Min Quarterly Regulars Panel',
        description: 'Hop on a friendly 15-minute chat with the owner to shape next season hours, offerings, and perks. Capped at 1 per quarter.',
        instructions: 'Share your preferred weekday time window.',
        rewardRail: 'credit_note',
        rewardAmountCents: 4000,
        pointsValue: 400,
        discountPct: 0,
        rewardLabel: '$40 VIP Credit Note',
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
        pointsBalance: 350,
        lifetimePoints: 350,
        tier: 'Gold Regular',
        tags: ['Morning Crew', 'VIP'],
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
        pointsBalance: 200,
        lifetimePoints: 200,
        tier: 'Insider',
        tags: ['Weekend Regular'],
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  },
  ecommerce_dtc: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Give $15, Get $15 Friend Pass',
        description: 'Text your private invite link to a friend. They get $15 off their first order, and you unlock a $15 Shopify code.',
        instructions: 'Share your invite link or drop your friend details below.',
        rewardRail: 'shopify_discount',
        rewardAmountCents: 1500,
        pointsValue: 150,
        discountPct: 0,
        rewardLabel: '$15 Off Shopify Code (150 pts)',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 7,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Unboxing Photo + 2-Sentence Review',
        description: 'Snap your delivery or routine photo and tell us what stood out. Cleared photos unlock 15% off your next box.',
        instructions: 'Upload 1-4 clear photos and share a quick note on your favorite item.',
        rewardRail: 'shopify_discount',
        rewardAmountCents: 1200,
        pointsValue: 120,
        discountPct: 15,
        rewardLabel: '15% Off Shopify Code ($12 val)',
        routingTarget: 'proof_wall',
        cooldownDays: 60,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: 'New Drop Early Taste / Formula Feedback',
        description: 'Try our newest release and share candid notes with our product team for instant store credit.',
        instructions: 'Tell us what worked and one thing we could improve on the next batch.',
        rewardRail: 'custom_reward',
        rewardAmountCents: 1000,
        pointsValue: 100,
        discountPct: 0,
        rewardLabel: '$10 VIP Store Credit (100 pts)',
        routingTarget: 'product_feedback',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: true
      },
      {
        bountyType: 'custom_ask',
        title: 'Instagram / TikTok Story Tag Screenshot',
        description: 'Tag us in a story or post and upload your screenshot or post URL for a single-use thank-you code.',
        instructions: 'Paste your social post URL or upload a screenshot.',
        rewardRail: 'shopify_discount',
        rewardAmountCents: 1200,
        pointsValue: 120,
        discountPct: 15,
        rewardLabel: '15% Off Shopify Code',
        routingTarget: 'proof_wall',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Join Subscribe & Save / Auto-Replenish',
        description: 'Switch your go-to staple to auto-replenish and unlock $20 off your next box.',
        instructions: 'Drop your order number or subscription confirmation email.',
        rewardRail: 'shopify_discount',
        rewardAmountCents: 2000,
        pointsValue: 200,
        discountPct: 0,
        rewardLabel: '$20 Off Next Box',
        routingTarget: 'none',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'VIP Shopper',
        contactName: 'Sora Takahashi',
        contactEmail: 'sora@dtcdemo.example',
        stripeCustomerId: 'cus_dtc_sora',
        acvCents: 48000,
        renewalTargetCents: 6000,
        annualCapCents: 15000,
        pointsBalance: 420,
        lifetimePoints: 620,
        tier: 'Insider',
        tags: ['Repeat Buyer', 'UGC Creator'],
        referenceEligible: true,
        referenceCooldownDays: 60
      },
      {
        companyName: 'VIP Shopper',
        contactName: 'Elena Vasquez',
        contactEmail: 'elena@dtcdemo.example',
        stripeCustomerId: 'cus_dtc_elena',
        acvCents: 36000,
        renewalTargetCents: 5000,
        annualCapCents: 12000,
        pointsBalance: 180,
        lifetimePoints: 180,
        tier: 'Regular',
        tags: ['Subscriber'],
        referenceEligible: true,
        referenceCooldownDays: 60
      }
    ]
  },
  smb_services: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Refer a Neighbor or Business Peer',
        description: 'Introduce a homeowner or business owner who needs our services. Earn a tracked credit note once they book.',
        instructions: 'Share their contact details and project context.',
        rewardRail: 'credit_note',
        rewardAmountCents: 15000,
        pointsValue: 1500,
        discountPct: 0,
        rewardLabel: '$150 Next-Invoice Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 14,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Before & After Project Photo Story',
        description: 'Upload a finished project photo and 3 quick notes for our verified local Proof Wall (100% Google/Yelp TOS-safe).',
        instructions: 'Describe the original issue, what our crew delivered, and attach a photo if you have one.',
        rewardRail: 'credit_note',
        rewardAmountCents: 10000,
        pointsValue: 1000,
        discountPct: 0,
        rewardLabel: '$100 Invoice Credit Note',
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
        pointsValue: 500,
        discountPct: 0,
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
        rewardRail: 'credit_note',
        rewardAmountCents: 20000,
        pointsValue: 2000,
        discountPct: 0,
        rewardLabel: '$200 Tracked Service Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Annual Care Plan Early Renewal Bonus',
        description: 'Renew your annual care plan early and apply earned credit notes right off your next invoice.',
        instructions: 'Confirm your renewal date and preferred service window.',
        rewardRail: 'renewal_discount',
        rewardAmountCents: 12500,
        pointsValue: 1250,
        discountPct: 10,
        rewardLabel: '$125 Renewal Credit (10% cap)',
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
        pointsValue: 750,
        discountPct: 0,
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
        pointsBalance: 1500,
        lifetimePoints: 1500,
        tier: 'Partner',
        tags: ['Commercial', 'Q3 Renewal'],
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
        pointsBalance: 1000,
        lifetimePoints: 1000,
        tier: 'VIP Client',
        tags: ['Annual Retainer'],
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
        rewardRail: 'credit_note',
        rewardAmountCents: 35000,
        pointsValue: 3500,
        discountPct: 0,
        rewardLabel: '$350 Tracked Renewal Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: '3-Minute Async Case Study + Screenshot',
        description: 'Answer three short questions about the problem you solved and upload a workflow win screenshot. You control publish consent.',
        instructions: 'Share before-state, key workflow win, and one measurable result.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 25000,
        pointsValue: 2500,
        discountPct: 0,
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
        pointsValue: 1000,
        discountPct: 0,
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
        rewardRail: 'credit_note',
        rewardAmountCents: 50000,
        pointsValue: 5000,
        discountPct: 0,
        rewardLabel: '$500 Renewal Credit Note',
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
        pointsValue: 1500,
        discountPct: 0,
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
        pointsValue: 2000,
        discountPct: 0,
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
        pointsBalance: 3500,
        lifetimePoints: 3500,
        tier: 'Design Partner',
        tags: ['Enterprise', 'Reference Ready'],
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
        pointsBalance: 2500,
        lifetimePoints: 2500,
        tier: 'Champion',
        tags: ['Q4 Renewal', 'Beta Tester'],
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  }
};

export function getSeedPreset(businessType = 'brick_and_mortar') {
  return SEED_PRESETS[businessType] || SEED_PRESETS.brick_and_mortar;
}
