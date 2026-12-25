export const BUSINESS_TYPES = [
  {
    id: 'saas',
    name: 'B2B SaaS & Subscriptions',
    shortLabel: 'B2B SaaS',
    examples: 'B2B software, dev tools, AI platforms, data & vertical SaaS',
    tagline: 'Replace blanket renewal discounts with earned invoice credits, peer reference calls, and verified G2/Capterra proof.'
  },
  {
    id: 'agencies',
    name: 'Agencies & Consultancies',
    shortLabel: 'Agencies',
    examples: 'Marketing, dev shops, RevOps, fractional CFO, design & advisory firms',
    tagline: 'Turn retainer renewal talks into warm executive intros, quantified client case studies, and tracked retainer credits.'
  },
  {
    id: 'b2b_services',
    name: 'B2B & Commercial Services',
    shortLabel: 'B2B Services',
    examples: 'MSPs, managed IT, accounting, legal, staffing & commercial operations',
    tagline: 'Convert happy commercial clients into partner referrals, video testimonials, and auditable AP/AR credit notes.'
  }
];

export const VALID_BUSINESS_TYPES = new Set(['saas', 'agencies', 'b2b_services']);

export function normalizeBusinessType(businessType = 'saas') {
  const raw = String(businessType || 'saas').trim().toLowerCase();
  if (VALID_BUSINESS_TYPES.has(raw)) return raw;
  if (raw === 'smb_services') return 'b2b_services';
  if (raw === 'brick_and_mortar' || raw === 'ecommerce_dtc') return 'agencies';
  return 'saas';
}

export const VERTICAL_VOICE = {
  saas: {
    clubName: 'Customer Advisory & Credit Portal',
    memberNoun: 'Account Champion',
    defaultCompany: 'Customer Account',
    defaultPointsLabel: 'Advocacy Credits',
    defaultExpiryDays: 365,
    proofBadge: 'Verified SaaS Customer',
    proofCta: 'Already a customer? Open your SharedTerm Partner Credit Portal ->',
    tone: 'formal'
  },
  agencies: {
    clubName: 'Client Partner & Retainer Credit Portal',
    memberNoun: 'Client Partner',
    defaultCompany: 'Client Company',
    defaultPointsLabel: 'Retainer Credits',
    defaultExpiryDays: 365,
    proofBadge: 'Verified Agency Client',
    proofCta: 'Current client? Earn retainer credits through our Partner Portal ->',
    tone: 'formal'
  },
  b2b_services: {
    clubName: 'VIP Commercial Client Portal',
    memberNoun: 'Client Stakeholder',
    defaultCompany: 'Commercial Client',
    defaultPointsLabel: 'Invoice Credits',
    defaultExpiryDays: 365,
    proofBadge: 'Verified B2B Client',
    proofCta: 'Work with us? Earn invoice credits in our VIP Client Portal ->',
    tone: 'formal'
  }
};

export function getVerticalVoice(businessType = 'saas') {
  return VERTICAL_VOICE[normalizeBusinessType(businessType)] || VERTICAL_VOICE.saas;
}

export function getDefaultExpiryDays(businessType = 'saas') {
  return getVerticalVoice(businessType).defaultExpiryDays || 365;
}

export const BOUNTY_TYPES = [
  {
    id: 'referral',
    name: 'Warm Executive / Peer Intro',
    category: 'Pipeline',
    summary: 'Reward client champions who introduce a peer buyer or decision-maker, instantly routing the warm lead to Sales and Account Management.',
    defaultRouting: 'sales_csm_alert'
  },
  {
    id: 'case_study',
    name: 'Quantified Case Study / ROI Spotlight',
    category: 'Sales Proof (TOS-Safe)',
    summary: 'Capture executive quotes, business metrics, and logo/asset approvals for your Sales Proof Wall and RFP decks with 1-click publish consent.',
    defaultRouting: 'proof_wall'
  },
  {
    id: 'reference_call',
    name: 'Peer Reference Call',
    category: 'Deal Closing',
    summary: 'Let trusted champions vouch for your team on a 15-minute late-stage prospect call, protected automatically by 90-day burnout cooldown caps.',
    defaultRouting: 'sales_csm_alert'
  },
  {
    id: 'public_review',
    name: 'Verified B2B Review (G2 / Capterra / Clutch)',
    category: 'FTC-Safe Reviews',
    summary: 'Reward honest, FTC-disclosed reviews on B2B platforms that permit neutral incentives (G2, Capterra, Clutch) while blocking Google/Yelp TOS violations.',
    defaultRouting: 'proof_wall'
  },
  {
    id: 'product_feedback',
    name: 'Product Advisory / Roadmap Session',
    category: 'Product & Retention',
    summary: 'Invite key users to share candid workflow feedback or test upcoming releases and route structured insights straight to Product and CS.',
    defaultRouting: 'product_feedback'
  },
  {
    id: 'custom_ask',
    name: 'Custom Advocacy / Renewal Activity',
    category: 'A La Carte Credits',
    summary: 'Create any proactive give-to-get ask (annual prepay switch, webinar co-host, logo permission, multi-year commit) paired with tracked credits.',
    defaultRouting: 'none'
  },
  {
    id: 'freeform',
    name: 'Open Client Assist / Asset Upload',
    category: 'Proactive Contribution',
    summary: 'Let customer champions proactively share a warm intro, executive quote, screenshot, or testimonial anytime to build partner credits toward their next renewal or upgrade.',
    defaultRouting: 'proof_wall'
  }
];

export const REWARD_RAILS = [
  { id: 'credit_note', label: 'Tracked Credit Note (CN-YYYY-XXXX)', description: 'Issues an auditable AP/AR credit note with partial or full invoice application and printable PDF memo.' },
  { id: 'stripe_credit', label: 'Stripe Invoice Credit', description: 'Applies negative balance credit automatically to the customer account next Stripe invoice.' },
  { id: 'renewal_discount', label: 'Renewal / Retainer Credit', description: 'Tracks earned credit progress directly against the account upcoming annual renewal or retainer.' },
  { id: 'usage_webhook', label: 'Platform Usage / Seat Credit', description: 'Dispatches a signed webhook to add seats, API credits, or add-on capacity automatically.' },
  { id: 'custom_reward', label: 'Executive Perk / Custom Grant', description: 'Complimentary implementation hours, priority SLA upgrade, advisory dinner, or custom concession.' }
];

export const SEED_PRESETS = {
  saas: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Warm Executive Intro to a Peer Buyer',
        description: 'Introduce a VP or Director at a peer company who fits our ICP. Earn a $500 renewal credit note when the qualified intro is verified.',
        instructions: 'Share your peer name, email or direct phone, company, and 1-sentence context for a warm double opt-in intro.',
        rewardRail: 'credit_note',
        rewardAmountCents: 50000,
        pointsValue: 500,
        discountPct: 0,
        rewardLabel: '$500 Renewal Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: '15-Min Quantified ROI Case Study',
        description: 'Share one specific business result your team achieved with our platform (hours saved, cost reduced, revenue lifted) for our Proof Wall and sales decks.',
        instructions: 'Include your title, one headline metric (e.g., cut onboarding time 42%), and a 2-sentence executive quote.',
        rewardRail: 'credit_note',
        rewardAmountCents: 35000,
        pointsValue: 350,
        discountPct: 0,
        rewardLabel: '$350 Invoice Credit Note',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: '15-Min Peer Reference Call with a Prospect',
        description: 'Speak candidly with a late-stage buyer evaluating our platform. Strictly capped at 1 call per 90 days so we never burn out your team.',
        instructions: 'Note your preferred topic focus (deployment, security, ROI) and general weekly availability.',
        rewardRail: 'credit_note',
        rewardAmountCents: 25000,
        pointsValue: 250,
        discountPct: 0,
        rewardLabel: '$250 Renewal Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'public_review',
        title: 'Honest Verified G2 or Capterra Review',
        description: 'Publish an honest, balanced review of your experience on G2 or Capterra (FTC disclosure required; positive and constructive reviews rewarded equally).',
        instructions: 'Paste your published G2 or Capterra review URL and confirm honest FTC disclosure.',
        rewardRail: 'stripe_credit',
        rewardAmountCents: 15000,
        pointsValue: 150,
        discountPct: 0,
        rewardLabel: '$150 Stripe Invoice Credit',
        routingTarget: 'proof_wall',
        cooldownDays: 365,
        ftcDisclosureRequired: true,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: '30-Min Roadmap & Beta Feedback Session',
        description: 'Walk our Product team through one friction point or test an upcoming release before general availability.',
        instructions: 'Describe the workflow you want to improve or paste your top 2 product requests.',
        rewardRail: 'usage_webhook',
        rewardAmountCents: 20000,
        pointsValue: 200,
        discountPct: 0,
        rewardLabel: '$200 Platform Usage Credit',
        routingTarget: 'product_feedback',
        cooldownDays: 60,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'custom_ask',
        title: 'Logo Permission + Annual Renewal Lock-In',
        description: 'Approve displaying your company logo on our customer roster and confirm your renewal scope 45 days early to bank automatic credit.',
        instructions: 'Upload your approved SVG/PNG logo or confirm brand usage guidelines below.',
        rewardRail: 'credit_note',
        rewardAmountCents: 25000,
        pointsValue: 250,
        discountPct: 0,
        rewardLabel: '$250 Early Renewal Credit',
        routingTarget: 'proof_wall',
        cooldownDays: 365,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'Helios Logistics Inc.',
        contactName: 'Rachel Kim',
        contactEmail: 'rachel.kim@heliosdemo.example',
        stripeCustomerId: 'cus_saas_helios',
        acvCents: 3600000,
        renewalTargetCents: 180000,
        annualCapCents: 540000,
        pointsBalance: 350,
        lifetimePoints: 350,
        tier: 'Partner',
        tags: ['Enterprise', 'Q3 Renewal', 'Reference Ready'],
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Stratos FinOps',
        contactName: 'David Okafor',
        contactEmail: 'david@stratosdemo.example',
        stripeCustomerId: 'cus_saas_stratos',
        acvCents: 2400000,
        renewalTargetCents: 120000,
        annualCapCents: 360000,
        pointsBalance: 150,
        lifetimePoints: 150,
        tier: 'Advisory',
        tags: ['Mid-Market', 'Case Study Target'],
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Vanguard Health Systems',
        contactName: 'Elena Rostova',
        contactEmail: 'elena@vanguarddemo.example',
        stripeCustomerId: 'cus_saas_vanguard',
        acvCents: 6000000,
        renewalTargetCents: 300000,
        annualCapCents: 900000,
        pointsBalance: 600,
        lifetimePoints: 600,
        tier: 'Executive Council',
        tags: ['Strategic', 'Multi-Year'],
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  },

  agencies: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Introduce a Peer Founder or Marketing Leader',
        description: 'Connect us with a fellow founder, CMO, or VP looking for retainer support. Earn a $750 credit note toward next month retainer upon qualified intro.',
        instructions: 'Share their name, email or direct phone, company, and what they are looking to solve.',
        rewardRail: 'credit_note',
        rewardAmountCents: 75000,
        pointsValue: 750,
        discountPct: 0,
        rewardLabel: '$750 Retainer Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Client ROI Case Study & Outcome Quote',
        description: 'Approve a short 3-paragraph case study highlighting the results we delivered together (pipeline, conversion lift, or time saved).',
        instructions: 'Drop your title, key campaign or project metric, and a brief quote we can publish.',
        rewardRail: 'credit_note',
        rewardAmountCents: 40000,
        pointsValue: 400,
        discountPct: 0,
        rewardLabel: '$400 Retainer Credit Note',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'public_review',
        title: 'Honest Verified Clutch or G2 Agency Review',
        description: 'Share a candid review of working with our agency on Clutch (FTC disclosure required; honest feedback of any rating qualifies).',
        instructions: 'Paste your published Clutch review link and confirm honest disclosure.',
        rewardRail: 'credit_note',
        rewardAmountCents: 25000,
        pointsValue: 250,
        discountPct: 0,
        rewardLabel: '$250 Invoice Credit Note',
        routingTarget: 'proof_wall',
        cooldownDays: 365,
        ftcDisclosureRequired: true,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: '10-Min Prospective Client Reference Call',
        description: 'Answer a few candid questions for a prospective client evaluating our retainer team. Capped at 1 call per quarter.',
        instructions: 'Share your best weekday windows for a brief 10-minute peer chat.',
        rewardRail: 'credit_note',
        rewardAmountCents: 30000,
        pointsValue: 300,
        discountPct: 0,
        rewardLabel: '$300 Retainer Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: 'Quarterly Retainer & Reporting Feedback',
        description: 'Tell our account partners what is working and one area where our weekly reporting or delivery can get sharper.',
        instructions: 'Share 2 to 3 bullet points of honest delivery feedback.',
        rewardRail: 'custom_reward',
        rewardAmountCents: 15000,
        pointsValue: 150,
        discountPct: 0,
        rewardLabel: '2 Bonus Strategy Hours ($150+ val)',
        routingTarget: 'product_feedback',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: true
      }
    ],
    customers: [
      {
        companyName: 'Redwood Industrial Supply',
        contactName: 'Marcus Vance',
        contactEmail: 'marcus@redwooddemo.example',
        stripeCustomerId: 'cus_ag_redwood',
        acvCents: 7200000,
        renewalTargetCents: 250000,
        annualCapCents: 720000,
        pointsBalance: 400,
        lifetimePoints: 400,
        tier: 'Partner',
        tags: ['Retainer $6k/mo', 'Growth Tier'],
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Kestrel BioLabs',
        contactName: 'Priya Nair',
        contactEmail: 'priya@kestreldemo.example',
        stripeCustomerId: 'cus_ag_kestrel',
        acvCents: 4800000,
        renewalTargetCents: 150000,
        annualCapCents: 480000,
        pointsBalance: 250,
        lifetimePoints: 250,
        tier: 'Advisory',
        tags: ['Retainer $4k/mo', 'Clutch Target'],
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  },

  b2b_services: {
    bounties: [
      {
        bountyType: 'referral',
        title: 'Warm Commercial Client Referral',
        description: 'Introduce another business owner, operations director, or office manager who needs reliable service. Earn a $350 invoice credit note.',
        instructions: 'Enter your peer name plus their email or direct phone number and brief context.',
        rewardRail: 'credit_note',
        rewardAmountCents: 35000,
        pointsValue: 350,
        discountPct: 0,
        rewardLabel: '$350 Invoice Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 30,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'case_study',
        title: 'Project Outcome Spotlight & Before/After',
        description: 'Share a quick quote and optional project photo highlighting the outcome our crew delivered (100% Google/Yelp TOS-safe for our Proof Wall).',
        instructions: 'Write 2 sentences on the outcome and attach any approved project screenshot or photo.',
        rewardRail: 'credit_note',
        rewardAmountCents: 20000,
        pointsValue: 200,
        discountPct: 0,
        rewardLabel: '$200 Tracked Credit Note',
        routingTarget: 'proof_wall',
        cooldownDays: 180,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'reference_call',
        title: '10-Min Commercial Buyer Reference Call',
        description: 'Vouch for our reliability on a quick call with a commercial prospect considering an annual maintenance or service contract.',
        instructions: 'Share the best weekday hours for a short 10-minute phone intro.',
        rewardRail: 'credit_note',
        rewardAmountCents: 25000,
        pointsValue: 250,
        discountPct: 0,
        rewardLabel: '$250 Service Credit Note',
        routingTarget: 'sales_csm_alert',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: false
      },
      {
        bountyType: 'product_feedback',
        title: 'Post-Service QA & Operations Check-In',
        description: 'Give our operations lead candid feedback on response time, invoicing clarity, and field quality to help us stay sharp.',
        instructions: 'Tell us what went smoothly and one thing we can improve next quarter.',
        rewardRail: 'credit_note',
        rewardAmountCents: 10000,
        pointsValue: 100,
        discountPct: 0,
        rewardLabel: '$100 Service Credit Note',
        routingTarget: 'product_feedback',
        cooldownDays: 90,
        ftcDisclosureRequired: false,
        autoApprove: true
      },
      {
        bountyType: 'custom_ask',
        title: 'Annual Maintenance Plan Renewal Lock-In',
        description: 'Confirm your annual service agreement 30 days ahead of renewal and automatically bank an invoice credit note.',
        instructions: 'Confirm your renewal contact and invoice reference below.',
        rewardRail: 'credit_note',
        rewardAmountCents: 25000,
        pointsValue: 250,
        discountPct: 0,
        rewardLabel: '$250 Annual Renewal Credit',
        routingTarget: 'none',
        cooldownDays: 365,
        ftcDisclosureRequired: false,
        autoApprove: false
      }
    ],
    customers: [
      {
        companyName: 'Summit Commercial Properties',
        contactName: 'Derek Morales',
        contactEmail: 'derek@summitdemo.example',
        stripeCustomerId: 'cus_svc_summit',
        acvCents: 1800000,
        renewalTargetCents: 90000,
        annualCapCents: 270000,
        pointsBalance: 200,
        lifetimePoints: 200,
        tier: 'Partner',
        tags: ['Annual SLA', 'Multi-Site'],
        referenceEligible: true,
        referenceCooldownDays: 90
      },
      {
        companyName: 'Pacific Dental Group',
        contactName: 'Hannah Brooks',
        contactEmail: 'hannah@pacificdemo.example',
        stripeCustomerId: 'cus_svc_pacific',
        acvCents: 1400000,
        renewalTargetCents: 75000,
        annualCapCents: 210000,
        pointsBalance: 100,
        lifetimePoints: 100,
        tier: 'Advisory',
        tags: ['Commercial', 'Referral Ready'],
        referenceEligible: true,
        referenceCooldownDays: 90
      }
    ]
  }
};

export function getSeedPreset(businessType = 'saas') {
  return SEED_PRESETS[normalizeBusinessType(businessType)] || SEED_PRESETS.saas;
}

export const UPGRADE_CATEGORIES = [
  { id: 'seats', label: 'Additional Seats / Licenses' },
  { id: 'usage', label: 'Platform Usage / API Pack' },
  { id: 'addon', label: 'Premium Add-On Module' },
  { id: 'tier_upgrade', label: 'Plan Tier / SLA Upgrade' },
  { id: 'services', label: 'Advisory / Implementation Hours' }
];

export const VOC_THEMES = [
  { id: 'product_gap', label: 'Product / Feature Request' },
  { id: 'pricing_value', label: 'Pricing & Renewal Value' },
  { id: 'onboarding', label: 'Onboarding & Enablement' },
  { id: 'support_cs', label: 'Support & Account Team' },
  { id: 'integration', label: 'Integrations & API' },
  { id: 'praise', label: 'Win / Positive Outcome' }
];

export function getDefaultUpgradeCatalog(businessType = 'saas') {
  const norm = normalizeBusinessType(businessType);
  if (norm === 'agencies') {
    return [
      {
        id: 'upg_strategy_hours',
        title: '+4 Executive Strategy / CRO Hours',
        category: 'services',
        creditCostCents: 35000,
        retailValueCents: 90000,
        description: 'Redeem earned credits for 4 dedicated senior strategy, analytics, or creative sprint hours.',
        deliveryNote: 'Scheduled directly by your Account Partner within 5 business days.',
        active: true
      },
      {
        id: 'upg_reporting_addon',
        title: 'Custom Live Executive Dashboard Add-On (12 Mo)',
        category: 'addon',
        creditCostCents: 50000,
        retailValueCents: 180000,
        description: 'Unlock real-time attribution & board-ready reporting dashboards at zero cash outlay.',
        deliveryNote: 'Provisioned on your next retainer cycle.',
        active: true
      },
      {
        id: 'upg_priority_sla',
        title: '48-Hour Priority Turnaround SLA Upgrade',
        category: 'tier_upgrade',
        creditCostCents: 75000,
        retailValueCents: 240000,
        description: 'Upgrade standard delivery turnaround to guaranteed 48-hour priority turnaround for 12 months.',
        deliveryNote: 'Activated on your retainer agreement immediately.',
        active: true
      }
    ];
  }
  if (norm === 'b2b_services') {
    return [
      {
        id: 'upg_priority_dispatch',
        title: 'Priority 4-Hour Commercial SLA Upgrade (12 Mo)',
        category: 'tier_upgrade',
        creditCostCents: 35000,
        retailValueCents: 120000,
        description: 'Upgrade to priority commercial response SLA without increasing your annual contract price.',
        deliveryNote: 'Applied directly to your commercial service contract.',
        active: true
      },
      {
        id: 'upg_site_audit',
        title: 'Complimentary Annual Security / Ops Audit',
        category: 'services',
        creditCostCents: 25000,
        retailValueCents: 85000,
        description: 'Redeem earned credits for a full preventive inspection, compliance audit, or optimization review.',
        deliveryNote: 'Booked with our lead operations engineer.',
        active: true
      },
      {
        id: 'upg_extra_location',
        title: 'Add 1 Secondary Branch / Location Coverage',
        category: 'addon',
        creditCostCents: 50000,
        retailValueCents: 180000,
        description: 'Extend core monitoring or support coverage to an additional site for 12 months.',
        deliveryNote: 'Provisioned by Account Ops within 48 hours.',
        active: true
      }
    ];
  }
  return [
    {
      id: 'upg_extra_seats',
      title: '+5 Full Team Seats (12 Months)',
      category: 'seats',
      creditCostCents: 35000,
      retailValueCents: 120000,
      description: 'Trade earned advocacy credits for 5 additional annual licenses instead of taking a cash discount.',
      deliveryNote: 'Provisioned automatically on your workspace subscription.',
      active: true
    },
    {
      id: 'upg_usage_pack',
      title: '+100,000 API / Platform Usage Pack',
      category: 'usage',
      creditCostCents: 25000,
      retailValueCents: 75000,
      description: 'Unlock extra monthly usage headroom, automation runs, or storage capacity for 12 months.',
      deliveryNote: 'Applied immediately to your usage meter.',
      active: true
    },
    {
      id: 'upg_sso_addon',
      title: 'SSO / SCIM & Audit Logs Add-On (12 Months)',
      category: 'addon',
      creditCostCents: 60000,
      retailValueCents: 240000,
      description: 'Unlock enterprise security, SAML SSO, and exportable audit logs using earned credits.',
      deliveryNote: 'Enabled by CS Ops within 1 business day.',
      active: true
    },
    {
      id: 'upg_priority_sla',
      title: 'Priority 2-Hour SLA + Dedicated Slack Channel',
      category: 'tier_upgrade',
      creditCostCents: 75000,
      retailValueCents: 300000,
      description: 'Upgrade to Enterprise support tier with a dedicated Slack Connect channel and quarterly QBRs.',
      deliveryNote: 'Activated on your current and upcoming renewal term.',
      active: true
    }
  ];
}

export function getDefaultMultiYearTerms() {
  return [
    {
      years: 1,
      label: '1-Year Standard Renewal',
      termDiscountPct: 0,
      creditMultiplier: 1.0,
      bonusPerk: 'Earn up to your standard advocacy credit cap toward renewal'
    },
    {
      years: 2,
      label: '2-Year Growth Lock',
      termDiscountPct: 6,
      creditMultiplier: 1.25,
      bonusPerk: '+6% rate lock + 1.25x credit boost + 1 complimentary seat/usage upgrade'
    },
    {
      years: 3,
      label: '3-Year Strategic Partner',
      termDiscountPct: 12,
      creditMultiplier: 1.5,
      bonusPerk: '+12% price-freeze guarantee + 1.5x credit boost + Priority SLA add-on included'
    }
  ];
}
