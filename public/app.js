const HERO_BIZ_MODES = {
  saas: {
    kicker: 'NORTHSTAR LOGISTICS · $48K ACV',
    title: 'Priya Nair, VP RevOps (2-Year Term Active | 1.5x Boost)',
    goal: 3600,
    blanketPct: 15,
    blanketDiscountAmount: 7200,
    footRight: 'Earned Credit:',
    items: [
      { title: '15-Min Executive Reference Call', detail: 'Tracked Credit Note CN-2026-773104 | 90-day burnout cap', amount: 750, earned: true },
      { title: 'Quantified ROI Case Study', detail: 'Published to Sales Proof Wall + RFP Deck Copy', amount: 500, earned: true },
      { title: 'Warm Peer Intro (VP Ops)', detail: 'Instant Slack/CRM alert + Finance AP/AR note', amount: 1000, earned: true },
      {
        title: 'Trade Credits for +5 Seats or API Pack',
        detail: 'Click to unlock +$500 zero-COGS upgrade credit',
        earnedDetail: 'Unlocked · +5 team seats provisioned ($0 COGS)',
        amount: 500,
        zeroCogs: true,
        earned: false
      }
    ]
  },
  agencies: {
    kicker: 'APEX MANUFACTURING · $72K RETAINER',
    title: 'Marcus Vance, CMO (Client Partner Portal)',
    goal: 4000,
    blanketPct: 15,
    blanketDiscountAmount: 10800,
    footRight: 'Retainer Credits:',
    items: [
      { title: 'Introduce a Peer CMO or Founder', detail: 'Tracked Credit Note CN-2026-410290', amount: 1500, earned: true },
      { title: 'Published Campaign Outcome Card', detail: 'Rights-cleared Proof Wall asset + Sales Kit export', amount: 750, earned: true },
      { title: 'Quarterly Executive VoC & QBR Pulse', detail: 'ARR-weighted feedback logged to Delivery Roadmap', amount: 250, earned: true },
      {
        title: 'Trade Credits for 4 Strategy Hours',
        detail: 'Click to unlock +$750 zero-COGS advisory credit',
        earnedDetail: 'Unlocked · 4 strategy hours scheduled ($0 COGS)',
        amount: 750,
        zeroCogs: true,
        earned: false
      }
    ]
  },
  b2b_services: {
    kicker: 'MERIDIAN COMMERCIAL · $30K MSA',
    title: 'Elena Torres, Director of Operations',
    goal: 2000,
    blanketPct: 12,
    blanketDiscountAmount: 3600,
    footRight: 'Earned Credits:',
    items: [
      { title: 'Refer a Commercial Peer Account', detail: 'Tracked Credit Note CN-2026-884102 | Auto-CC Finance AP', amount: 750, earned: true },
      { title: 'Client Outcome Quote + Photo', detail: '100% Google/Yelp TOS-safe Verified Proof Wall', amount: 350, earned: true },
      { title: '10-Min Prospective Buyer Call', detail: 'Protected by automatic 90-day reference cooldown', amount: 150, earned: true },
      {
        title: 'Lock In 2-Year MSA Extension (8% Off)',
        detail: 'Click to unlock +$500 multi-year renewal bonus',
        earnedDetail: 'Unlocked · 2-year MSA extension bonus applied ($0 cash cost)',
        amount: 500,
        zeroCogs: true,
        earned: false
      }
    ]
  }
};

const ENUM_LABELS = {
  shopify_discount: 'Commerce Code',
  credit_note: 'AP/AR Credit Note',
  store_voucher: 'Account Credit',
  stripe_credit: 'Stripe Invoice Credit',
  renewal_discount: 'Renewal Contract Credit',
  usage_webhook: 'Usage / Seat Credit',
  custom_reward: 'Non-Tangible Upgrade',
  issued: 'Open',
  partially_redeemed: 'Partial Balance',
  redeemed: 'Applied',
  revoked: 'Revoked',
  expired: 'Expired',
  proof_wall: 'Outcome Proof Wall',
  sales_csm_alert: 'Sales / CSM Alert',
  product_feedback: 'VoC & Product Hub',
  none: 'Direct Credit',
  ap_ar: 'Finance / AP-AR',
  renewal: 'Renewal Strategy',
  crm: 'CRM Note',
  marketing: 'Marketing / Sales',
  photo: 'Visual Asset',
  unboxing: 'Product Shot',
  case_study: 'Case Study',
  referral_story: 'Referral Story',
  freeform: 'Client Contribution',
  review: 'Verified Review',
  pending: 'Pending Review',
  approved: 'Approved',
  rejected: 'Declined',
  capped: 'Annual Cap Reached',
  logged_local: 'Logged Locally',
  delivered: 'Delivered',
  info: 'Activity',
  warning: 'Alert',
  critical: 'Action Needed',
  owner: 'Owner',
  manager: 'CSM / Manager',
  staff: 'Operations Staff',
  finance: 'Finance / AP-AR',
  saas: 'B2B SaaS',
  agencies: 'Agencies & Consultancies',
  b2b_services: 'B2B Services',
  brick_and_mortar: 'B2B Services',
  ecommerce_dtc: 'B2B SaaS',
  smb_services: 'B2B Services',
  seats: 'Additional Seats',
  usage: 'Usage / API Pack',
  addon: 'Premium Add-On',
  tier_upgrade: 'Plan / SLA Upgrade',
  services: 'Advisory Hours',
  requested: 'Pending Provisioning',
  provisioned: 'Provisioned',
  cancelled: 'Cancelled',
  declined: 'Declined',
  active: 'Active',
  accepted: 'Term Locked In',
  promoter: 'Promoter',
  passive: 'Passive',
  detractor: 'Detractor / Risk',
  feature_request: 'Feature Request',
  product_gap: 'Product / Feature Request',
  integration: 'Integrations & API',
  praise: 'Win / Positive Outcome',
  onboarding: 'Onboarding',
  performance: 'Speed & Reliability',
  integrations: 'Integrations & API',
  pricing_value: 'Pricing & Value',
  support_cs: 'Support & CS',
  renewal_risk: 'Renewal Risk',
  new: 'New',
  under_review: 'Under Review',
  planned: 'Planned',
  shipped: 'Shipped',
  closed: 'Closed',
  champion: 'Champion',
  executive: 'Executive Sponsor',
  finance_ap: 'Finance / AP',
  technical: 'Technical Lead'
};

function labelOf(key) {
  return ENUM_LABELS[key] || String(key || '').replace(/_/g, ' ');
}

function safeColor(c) {
  return /^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? c : '#0D7A52';
}

function safeImgSrc(u) {
  const s = String(u || '').trim();
  if (/^(https:\/\/|blob:|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(s)) return s;
  if (s.startsWith('/api/public/assets/')) return s;
  return '';
}

function isLightHex(hex) {
  const clean = safeColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function brandInitials(name) {
  const parts = String(name || 'SharedTerm').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const state = {
  token: localStorage.getItem('vd_auth_token') || '',
  user: null,
  workspace: null,
  plan: null,
  usage: null,
  dnsInstructions: null,
  bountyTypes: [],
  rewardRails: [],
  upgradeCategories: [],
  vocThemes: [],
  plans: [],
  capabilities: {},
  pendingPlanChoice: null,
  bounties: [],
  customers: [],
  referenceCalls: [],
  submissions: [],
  instruments: [],
  offers: [],
  upgradeClaims: [],
  vocItems: [],
  vocSummary: null,
  upgradeCatalogDraft: [],
  assets: [],
  alerts: [],
  proofAssets: [],
  routingDeliveries: [],
  teamMembers: [],
  teamQuota: { seatsUsed: 1, seatLimit: 1 },
  roiLedger: null,
  lastPlaybook: null,
  heroBiz: 'saas',
  roiPreset: 'saas',
  activeView: 'overview',
  overviewCycle: 'annual',
  settingsCycle: 'annual',
  activeSettingsTab: 'branding',
  authMode: 'signup',
  activePortalToken: '',
  activePortalData: null,
  activeOfferToken: '',
  activeMemoData: null,
  portalPreviewMode: 'member',
  activeSubmitBounty: null,
  activeRefCustomerId: '',
  pendingLogoDataUrl: '',
  logoDirty: false,
  clearLogoRequested: false,
  pendingUploadAssets: [],
  // Filters & pagination
  alertFilter: 'all',
  alertUnreadOnly: false,
  alertLimit: 15,
  ledgerLimit: 20,
  routingLimit: 20,
  activeSubTab: 'pending',
  selectedSubIds: new Set(),
  vaultCatFilter: 'all',
  vaultRightsFilter: 'all',
  // Lookup & undo
  lookedUpInstrument: null,
  lastRedeemedCode: '',
  lastRedeemedText: '',
  // Modals & image blob cache
  modalStack: [],
  pendingConfirmAction: null,
  assetBlobCache: new Map()
};

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtMoney(dollars, exact = false) {
  const num = Number(dollars || 0);
  const hasCents = exact || Math.abs(num - Math.round(num)) > 0.001;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0
  }).format(num);
}

function fmtCents(cents) {
  const raw = Number(cents || 0);
  return fmtMoney(raw / 100, raw % 100 !== 0);
}

function fmtDateShort(iso) {
  if (!iso) return '';
  const str = String(iso).trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(d);
    }
  }
  return str.slice(0, 10);
}

function fmtTimestamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function showToast(msg, isError = false) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast${isError ? ' is-error' : ''}`;
  const text = document.createElement('span');
  text.textContent = msg;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '\u00D7';
  const timer = setTimeout(() => el.remove(), isError ? 4800 : 3200);
  closeBtn.addEventListener('click', () => {
    clearTimeout(timer);
    el.remove();
  });
  el.appendChild(text);
  el.appendChild(closeBtn);
  region.appendChild(el);
}

async function copyText(text, successMsg = 'Copied to clipboard.') {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw new Error('Clipboard unavailable');
    }
    showToast(successMsg);
  } catch {
    showToast('Could not copy automatically. Please highlight and copy the text.', true);
  }
}

async function withButtonBusy(btn, busyText, fn) {
  if (!btn) return fn();
  if (btn.disabled) return;
  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = busyText;
  try {
    return await fn();
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
}

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token && !options.noAuth) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

async function resolveAuthImageUrl(url) {
  if (!url) return '';
  if (!url.startsWith('/api/assets/')) return safeImgSrc(url);
  if (state.assetBlobCache.has(url)) return state.assetBlobCache.get(url);
  if (!state.token) return '';
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${state.token}` } });
    if (!res.ok) return '';
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    state.assetBlobCache.set(url, objUrl);
    return objUrl;
  } catch {
    return '';
  }
}

function hydrateAuthImages(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('img[data-auth-src]').forEach(async (img) => {
    const raw = img.getAttribute('data-auth-src');
    if (!raw) return;
    const resolved = await resolveAuthImageUrl(raw);
    if (resolved) {
      img.src = resolved;
      img.classList.remove('hidden');
    }
  });
}

async function downloadAuthFile(url, filename) {
  try {
    const headers = state.token && url.startsWith('/api/') ? { Authorization: `Bearer ${state.token}` } : {};
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error('Download failed.');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch (err) {
    showToast(err.message || 'Could not download file.', true);
  }
}

function downloadSvgFile(svgMarkup, filename) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Client-side canvas compression so real 3-6MB phone photos upload smoothly under 450KB
function compressImageToDataUrl(file, maxDim = 1200, maxChars = 460000) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      return reject(new Error('Please select a PNG, JPG, WebP, or GIF image.'));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read uploaded image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (rawUrl.length <= maxChars) return resolve(rawUrl);

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        for (const q of [0.82, 0.68, 0.52]) {
          const out = canvas.toDataURL('image/jpeg', q);
          if (out.length <= maxChars) return resolve(out);
        }
        return reject(new Error('Image is still too large after compression. Try a smaller photo.'));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

// ==================== UNIFIED LIFO MODAL STACK (ESC, BACKDROP, FOCUS TRAP) ====================
function getActiveModal() {
  for (let i = state.modalStack.length - 1; i >= 0; i -= 1) {
    const el = document.getElementById(state.modalStack[i].id);
    if (el && !el.classList.contains('hidden')) return el;
  }
  const open = Array.from(document.querySelectorAll('.modal-backdrop')).filter((m) => !m.classList.contains('hidden'));
  return open.length ? open[open.length - 1] : null;
}

function openModal(id, triggerEl = document.activeElement, { preserveTrigger = false } = {}) {
  const modal = document.getElementById(id);
  if (!modal) return;
  const existingIdx = state.modalStack.findIndex((entry) => entry.id === id);
  const trigger =
    preserveTrigger && existingIdx >= 0
      ? state.modalStack[existingIdx].trigger
      : triggerEl instanceof HTMLElement
        ? triggerEl
        : null;
  if (existingIdx >= 0) state.modalStack.splice(existingIdx, 1);
  state.modalStack.push({ id, trigger });
  modal.style.zIndex = String(100 + state.modalStack.length * 5);
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const focusable = modal.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)');
  if (focusable) setTimeout(() => focusable.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('hidden');
  const idx = state.modalStack.findIndex((entry) => entry.id === id);
  let triggerToFocus = null;
  if (idx >= 0) {
    triggerToFocus = state.modalStack[idx].trigger;
    state.modalStack.splice(idx, 1);
  }
  if (!state.modalStack.length) {
    document.body.style.overflow = '';
  }
  if (triggerToFocus && document.contains(triggerToFocus) && typeof triggerToFocus.focus === 'function') {
    triggerToFocus.focus();
  }
}

function closeTopModal() {
  const top = state.modalStack[state.modalStack.length - 1];
  if (top) {
    closeModal(top.id);
    return;
  }
  const active = getActiveModal();
  if (active) closeModal(active.id);
}

function openConfirmModal({ title = 'Confirm Action', message = '', confirmLabel = 'Confirm', onConfirm, triggerEl = document.activeElement }) {
  document.getElementById('confirm-modal-title').textContent = title;
  document.getElementById('confirm-modal-message').textContent = message;
  const okBtn = document.getElementById('confirm-modal-ok');
  okBtn.textContent = confirmLabel;
  state.pendingConfirmAction = onConfirm || null;
  openModal('confirm-modal', triggerEl);
}

async function openLightboxModal({ title = 'Asset Preview', caption = '', imageUrl = '', fileName = 'sharedterm-asset.jpg', triggerEl = document.activeElement }) {
  document.getElementById('lightbox-title').textContent = title;
  document.getElementById('lightbox-caption').textContent = caption || '';
  const imgEl = document.getElementById('lightbox-img');
  const dlBtn = document.getElementById('lightbox-download');
  imgEl.src = '';
  imgEl.alt = title;
  openModal('lightbox-modal', triggerEl);

  const resolved = await resolveAuthImageUrl(imageUrl);
  if (resolved) imgEl.src = resolved;
  dlBtn.onclick = (e) => {
    e.preventDefault();
    const downloadUrl = imageUrl.startsWith('/api/assets/') ? `${imageUrl}?download=1` : resolved || imageUrl;
    downloadAuthFile(downloadUrl, fileName || 'sharedterm-asset.jpg');
  };
}

function trapModalTab(evt) {
  if (evt.key !== 'Tab') return;
  const modal = getActiveModal();
  if (!modal) return;
  const focusables = Array.from(
    modal.querySelectorAll('a[href], button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')
  ).filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (evt.shiftKey && document.activeElement === first) {
    evt.preventDefault();
    last.focus();
  } else if (!evt.shiftKey && document.activeElement === last) {
    evt.preventDefault();
    first.focus();
  }
}

// ==================== VIEW ROUTING & MEMBER SHELL ====================
function setMemberShellMode(enabled) {
  document.body.classList.toggle('is-member-portal', Boolean(enabled));
}

function syncWorkspaceBodyClasses() {
  const authed = Boolean(state.user && state.workspace);
  const inApp = authed && state.activeView !== 'overview';
  document.body.classList.toggle('is-app-workspace', inApp);
  document.body.classList.toggle('is-demo-workspace', authed && isDemoSession());
}

function syncDemoTourChips(explicitStep = '') {
  let step = explicitStep;
  if (!step) {
    if (state.activeView === 'portal') {
      step = state.activeOfferToken ? 'offer' : 'portal';
    } else if (state.activeView === 'verify') {
      step = 'offers';
    } else if (state.activeView === 'bounties') {
      step = 'payouts';
    }
  }
  document.querySelectorAll('[data-demo-tour]').forEach((b) => {
    b.classList.toggle('is-active', Boolean(step && b.dataset.demoTour === step));
  });
}

function setActiveView(viewName, portalToken = '', opts = {}) {
  const valid = ['overview', 'bounties', 'customers', 'portal', 'voc', 'verify', 'settings'];
  const target = valid.includes(viewName) ? viewName : 'overview';
  const changed = state.activeView !== target;
  state.activeView = target;
  if (target !== 'portal') {
    state.activeOfferToken = '';
  }

  // Clear non-error informational toasts when switching tabs so controls are never occluded
  document.querySelectorAll('#toast-region .toast:not(.is-error)').forEach((t) => t.remove());

  document.querySelectorAll('#mode-switcher .nav-tab').forEach((btn) => {
    const active = btn.dataset.view === target;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('is-visible', sec.dataset.viewPanel === target);
  });

  syncWorkspaceBodyClasses();
  if (changed && !opts.preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (target !== 'portal') {
    setMemberShellMode(false);
  }

  if (target === 'portal' && portalToken) {
    state.activePortalToken = portalToken;
    state.activeOfferToken = '';
    state.portalPreviewMode = 'member';
    if (!opts.preserveUrl) history.replaceState(null, '', `#portal/${portalToken}`);
    setMemberShellMode(!state.user);
    syncDemoTourChips('portal');
    if (!opts.skipLoad) loadPortalByToken(portalToken);
    return;
  }

  if (!opts.preserveUrl && window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }
  syncDemoTourChips();

  if (opts.skipLoad) return;

  if (target === 'bounties') loadBounties();
  else if (target === 'customers') loadCustomers();
  else if (target === 'portal') loadPortalForCurrentContext();
  else if (target === 'voc') loadVocView();
  else if (target === 'verify') loadVerifyView();
  else if (target === 'settings') loadSettingsView();
}

// ==================== AUTH & SESSION BANNERS ====================
function isDemoSession() {
  return /@sharedterm\.sandbox$/i.test(state.user?.email || '');
}

function renderSessionBanners() {
  const demoBanner = document.getElementById('demo-mode-banner');
  const liveBanner = document.getElementById('live-activation-banner');
  const qsBar = document.getElementById('ux-quickstart-bar');
  if (!demoBanner || !liveBanner) return;
  const authed = Boolean(state.user && state.workspace);
  const demo = authed && isDemoSession();
  const setup = authed && !demo && state.workspace.plan === 'free';
  demoBanner.classList.toggle('hidden', !demo);
  liveBanner.classList.toggle('hidden', !setup);
  if (qsBar) {
    const dismissed = localStorage.getItem('st_qs_dismissed') === '1';
    qsBar.classList.toggle('hidden', !authed || demo || dismissed);
  }
  syncWorkspaceBodyClasses();
}

function renderHeaderAuth() {
  const box = document.getElementById('header-actions');
  const marketingNav = document.getElementById('marketing-nav');
  const appNav = document.getElementById('mode-switcher');
  const authed = Boolean(state.user && state.workspace);
  if (marketingNav) marketingNav.classList.toggle('hidden', authed);
  if (appNav) appNav.classList.toggle('hidden', !authed);

  if (!authed) {
    box.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="btn-open-login">Sign In</button>
      <button type="button" class="btn btn-emerald btn-sm" id="btn-open-signup">Start Pilot ($19/mo)</button>
    `;
    document.getElementById('btn-open-login').addEventListener('click', () => openAuthModal('login'));
    document.getElementById('btn-open-signup').addEventListener('click', () => openAuthModal('signup', { planId: 'pilot', billingCycle: 'annual' }));
    return;
  }

  if (isDemoSession()) {
    box.innerHTML = `
      <span class="user-chip is-demo">
        <span>${esc(state.workspace.name)}</span>
        <span class="user-plan-tag is-demo">DEMO MODE</span>
      </span>
      <button type="button" class="btn btn-outline btn-sm" id="btn-logout">Exit Demo</button>
    `;
    document.getElementById('btn-logout').addEventListener('click', handleLogout);
    return;
  }

  const isSetup = state.workspace.plan === 'free';
  const planTagLabel = isSetup ? 'SETUP' : String(state.workspace.plan || 'pilot').toUpperCase();
  box.innerHTML = `
    <span class="user-chip">
      <span>${esc(state.workspace.name)}</span>
      <span class="user-plan-tag${isSetup ? ' is-setup' : ''}">${esc(planTagLabel)}</span>
    </span>
    <button type="button" class="btn btn-outline btn-sm" id="btn-logout">Log Out</button>
  `;
  document.getElementById('btn-logout').addEventListener('click', handleLogout);
}

function syncAuthGates() {
  const authed = Boolean(state.user);
  document.getElementById('bounties-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('bounties-authed-body').classList.toggle('hidden', !authed);
  document.getElementById('customers-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('customers-authed-body').classList.toggle('hidden', !authed);
  const vocBanner = document.getElementById('voc-auth-banner');
  const vocBody = document.getElementById('voc-authed-body');
  if (vocBanner) vocBanner.classList.toggle('hidden', authed);
  if (vocBody) vocBody.classList.toggle('hidden', !authed);
  document.getElementById('verify-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('verify-authed-body').classList.toggle('hidden', !authed);
  document.getElementById('settings-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('settings-authed-body').classList.toggle('hidden', !authed);
}

function openAuthModal(mode = 'signup', planIntent = null) {
  state.authMode = mode;
  state.pendingPlanChoice = mode === 'signup' ? planIntent || null : null;
  const isSignup = mode === 'signup';
  const chosenPlan = state.pendingPlanChoice ? state.plans.find((p) => p.id === state.pendingPlanChoice.planId) : null;
  document.getElementById('auth-modal-title').textContent = isSignup
    ? 'Start Starter Pilot ($19/mo annual · 14-day trial)'
    : 'Sign In to SharedTerm';
  document.getElementById('auth-submit-btn').textContent = isSignup
    ? state.pendingPlanChoice
      ? `Create Workspace & Activate ${chosenPlan?.name || 'Starter Pilot'}`
      : 'Create Live Workspace'
    : 'Sign In';
  const planNote = document.getElementById('auth-plan-note');
  if (planNote) {
    if (isSignup && state.pendingPlanChoice && state.pendingPlanChoice.planId !== 'free') {
      const cycle = state.pendingPlanChoice.billingCycle === 'monthly' ? 'monthly' : 'annual';
      const price = chosenPlan ? (cycle === 'annual' ? chosenPlan.annualMonthlyPrice : chosenPlan.monthlyPrice) : 19;
      const planName = chosenPlan?.name || 'Starter Pilot';
      const trialPart =
        state.pendingPlanChoice.planId === 'pilot' || Number(chosenPlan?.trialDays || 0) > 0
          ? ' · 14-day free trial included'
          : '';
      planNote.textContent = `Selected plan: ${planName} ($${price}/mo ${cycle}${trialPart}). You will activate right after signup.`;
      planNote.classList.remove('hidden');
    } else {
      planNote.textContent = '';
      planNote.classList.add('hidden');
    }
  }
  document.getElementById('signup-fields').classList.toggle('hidden', !isSignup);
  document.getElementById('auth-name').required = isSignup;
  document.getElementById('auth-tab-signup').classList.toggle('is-active', isSignup);
  document.getElementById('auth-tab-login').classList.toggle('is-active', !isSignup);
  document.getElementById('auth-form').classList.remove('hidden');
  document.getElementById('forgot-password-form').classList.add('hidden');
  document.getElementById('auth-forgot-row').classList.toggle('hidden', isSignup);
  openModal('auth-modal');
}

function openResetPasswordModal(token, isInvite = false) {
  document.getElementById('reset-action-token').value = token || '';
  document.getElementById('reset-modal-title').textContent = isInvite ? 'Set Password & Join Team' : 'Choose a New Password';
  document.getElementById('reset-modal-desc').textContent = isInvite
    ? 'Welcome aboard! Choose your password (8+ characters) to activate your team seat.'
    : 'Enter a fresh password (8+ characters). All older sessions will be signed out automatically.';
  document.getElementById('reset-new-password').value = '';
  document.getElementById('reset-confirm-password').value = '';
  openModal('reset-password-modal');
}

async function handleAuthSubmit(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const submitBtn = document.getElementById('auth-submit-btn');
  const isSignup = state.authMode === 'signup';
  const pendingChoice = isSignup ? state.pendingPlanChoice : null;
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const name = document.getElementById('auth-name').value.trim();
  const workspaceName = document.getElementById('auth-workspace').value.trim();
  const businessType = document.getElementById('auth-business-type')?.value || 'saas';

  await withButtonBusy(submitBtn, isSignup ? 'Creating Workspace...' : 'Signing In...', async () => {
    try {
      const endpoint = isSignup ? '/api/auth/signup' : '/api/auth/login';
      const body = isSignup ? { name, workspaceName, businessType, email, password } : { email, password };
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body), noAuth: true });
      state.token = data.token;
      state.pendingPlanChoice = null;
      localStorage.setItem('vd_auth_token', data.token);
      form.reset();
      await hydrateSession();
      closeModal('auth-modal');
      showToast(
        isSignup
          ? `Workspace "${data.workspace.name}" launched with B2B renewal activities & upgrade catalog.`
          : `Signed in to ${data.workspace.name}.`
      );
      if (isSignup && pendingChoice && pendingChoice.planId && pendingChoice.planId !== 'free') {
        await handlePlanSwitch(pendingChoice.planId, pendingChoice.billingCycle || 'annual');
      }
      setActiveView('bounties');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

async function openFirstDemoOfferOrBounties() {
  try {
    const [offerData, custData] = await Promise.all([
      apiFetch('/api/offers').catch(() => ({ offers: [] })),
      apiFetch('/api/customers').catch(() => ({ customers: [] }))
    ]);
    state.offers = offerData.offers || [];
    state.upgradeClaims = offerData.upgradeClaims || [];
    if (custData.customers?.length) {
      state.customers = custData.customers;
      if (!state.activePortalToken) state.activePortalToken = state.customers[0].magicToken;
    }
    const firstOffer = state.offers[0];
    if (firstOffer?.offerToken) {
      setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
      await loadOfferByToken(firstOffer.offerToken);
      return true;
    }
  } catch {
    // fallback below
  }
  setActiveView('bounties');
  return false;
}

async function launchInstantDemoSandbox(btn) {
  const shortId = Math.random().toString(36).slice(2, 7);
  const body = {
    name: 'Alex Rivera',
    workspaceName: 'Acme Cloud B2B',
    businessType: 'saas',
    email: `demo-${shortId}@sharedterm.sandbox`,
    password: `DemoSandbox!${shortId}9`
  };
  const run = async () => {
    try {
      const data = await apiFetch('/api/auth/signup', { method: 'POST', body: JSON.stringify(body), noAuth: true });
      state.token = data.token;
      state.pendingPlanChoice = null;
      localStorage.setItem('vd_auth_token', data.token);
      await hydrateSession();
      closeModal('auth-modal');
      await openFirstDemoOfferOrBounties();
    } catch (err) {
      showToast(err.message || 'Could not launch interactive demo.', true);
    }
  };
  if (btn) await withButtonBusy(btn, 'Launching Demo...', run);
  else await run();
}

async function handleLogout() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
  } catch {
    // ignore
  }
  clearSession();
  showToast('Logged out.');
  setActiveView('overview');
}

async function handleLogoutAll() {
  try {
    await apiFetch('/api/auth/logout-all', { method: 'POST', body: JSON.stringify({}) });
    clearSession();
    showToast('All devices logged out.');
    setActiveView('overview');
  } catch (err) {
    showToast(err.message, true);
  }
}

function clearSession() {
  for (const objUrl of state.assetBlobCache.values()) {
    try {
      URL.revokeObjectURL(objUrl);
    } catch {
      // ignore
    }
  }
  state.assetBlobCache.clear();
  state.token = '';
  state.user = null;
  state.workspace = null;
  state.plan = null;
  state.usage = null;
  state.dnsInstructions = null;
  state.bounties = [];
  state.customers = [];
  state.referenceCalls = [];
  state.submissions = [];
  state.instruments = [];
  state.offers = [];
  state.upgradeClaims = [];
  state.vocItems = [];
  state.vocSummary = null;
  state.upgradeCatalogDraft = [];
  state.assets = [];
  state.alerts = [];
  state.proofAssets = [];
  state.routingDeliveries = [];
  state.teamMembers = [];
  state.selectedSubIds.clear();
  state.roiLedger = null;
  state.lastPlaybook = null;
  state.activePortalToken = '';
  state.activePortalData = null;
  state.activeOfferToken = '';
  state.portalPreviewMode = 'member';
  state.pendingPlanChoice = null;
  hideUndoBanner();
  localStorage.removeItem('vd_auth_token');
  renderHeaderAuth();
  renderSessionBanners();
  renderPricingGrids();
  syncAuthGates();
  updateNavAlertPill(0);
}

function updateNavAlertPill(unread) {
  const pill = document.getElementById('nav-alerts-pill');
  if (!pill) return;
  pill.textContent = String(unread);
  pill.classList.toggle('hidden', !unread);
}

async function hydrateSession() {
  if (!state.token) {
    renderHeaderAuth();
    renderSessionBanners();
    syncAuthGates();
    return;
  }
  try {
    const data = await apiFetch('/api/auth/me');
    state.user = data.user;
    state.workspace = data.workspace;
    state.plan = data.plan;
    state.usage = data.usage;
    renderHeaderAuth();
    renderSessionBanners();
    renderPricingGrids();
    syncAuthGates();
    apiFetch('/api/alerts?unread=1')
      .then((a) => updateNavAlertPill(a.unreadCount || 0))
      .catch(() => {});
    apiFetch('/api/voc')
      .then((v) => {
        const riskPill = document.getElementById('nav-voc-risk-pill');
        if (!riskPill) return;
        const riskCount = Number(v.summary?.renewalRiskCount ?? v.summary?.atRiskCount ?? 0);
        riskPill.textContent = String(riskCount);
        riskPill.classList.toggle('hidden', riskCount <= 0);
      })
      .catch(() => {});
  } catch {
    clearSession();
  }
}

// ==================== OVERVIEW: HERO DEMO, ROI CALC, MENU GRID, PRICING ====================
function renderHeroDemo() {
  const mode = HERO_BIZ_MODES[state.heroBiz] || HERO_BIZ_MODES.saas;
  const earnedTotal = mode.items.reduce((s, item) => s + (item.earned ? item.amount : 0), 0);
  const cashCreditTotal = mode.items.reduce((s, item) => s + (item.earned && !item.zeroCogs ? item.amount : 0), 0);
  const zeroCogsTotal = mode.items.reduce((s, item) => s + (item.earned && item.zeroCogs ? item.amount : 0), 0);
  const pct = Math.min(100, Math.round((earnedTotal / mode.goal) * 100));
  const netMarginSaved = Math.max(0, mode.blanketDiscountAmount - cashCreditTotal);

  document.getElementById('hero-demo-kicker').textContent = mode.kicker;
  document.getElementById('hero-demo-title').textContent = mode.title;
  document.getElementById('hero-demo-badge').textContent = `$${earnedTotal.toLocaleString()} / $${mode.goal.toLocaleString()} EARNED`;
  document.getElementById('hero-demo-bar').style.width = `${pct}%`;
  document.getElementById('hero-demo-foot-left').innerHTML =
    `vs ${mode.blanketPct}% flat cut (${fmtMoney(mode.blanketDiscountAmount)}): <span class="hero-margin-pill mono-num">Save ${fmtMoney(netMarginSaved)}</span>${
      zeroCogsTotal > 0 ? `<span class="hero-zerocogs-pill mono-num">+${fmtMoney(zeroCogsTotal)} $0-COGS upgrade</span>` : ''
    }`;
  document.getElementById('hero-demo-foot-right').textContent = mode.footRight;
  document.getElementById('hero-demo-saved').textContent = `$${earnedTotal.toLocaleString()}`;

  const list = document.getElementById('hero-demo-items');
  list.innerHTML = mode.items
    .map(
      (item, idx) => `
      <button type="button" class="ledger-item${item.earned ? ' is-earned' : ''}" data-demo-toggle="${idx}" aria-pressed="${item.earned ? 'true' : 'false'}">
        <div class="ledger-item-lead">
          <span class="ledger-check" aria-hidden="true">${item.earned ? '\u2713' : ''}</span>
          <div>
            <strong>${esc(item.title)}</strong>
            <span>${esc(item.earned && item.earnedDetail ? item.earnedDetail : item.detail)}</span>
          </div>
        </div>
        <span class="mono-num${item.earned ? ' accent-emerald' : ''}">+$${item.amount.toLocaleString()}</span>
      </button>`
    )
    .join('');

  list.querySelectorAll('[data-demo-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.demoToggle);
      mode.items[idx].earned = !mode.items[idx].earned;
      renderHeroDemo();
    });
  });
}

function updateRoiCalculator() {
  const customers = Number(document.getElementById('roi-customers').value);
  const acv = Number(document.getElementById('roi-acv').value);
  const discRate = Number(document.getElementById('roi-discount-rate').value);
  const blanketPct = Number(document.getElementById('roi-blanket-pct').value);

  document.getElementById('roi-customers-val').textContent = `${customers} accounts`;
  document.getElementById('roi-acv-val').textContent = fmtMoney(acv);
  document.getElementById('roi-discount-rate-val').textContent = `${discRate}%`;
  document.getElementById('roi-blanket-pct-val').textContent = `${blanketPct}%`;

  const participating = Math.max(1, Math.round(customers * (discRate / 100)));
  const blanketGiven = participating * acv * (blanketPct / 100);
  const sharedtermCreditAvg = participating * acv * Math.min(0.06, (blanketPct / 100) * 0.38);
  const marginSaved = Math.max(0, Math.round(blanketGiven - sharedtermCreditAvg));
  const proofAssets = Math.round(participating * 1.5);
  const referrals = Math.max(2, Math.round(participating * 0.55));

  let rec = { id: 'pilot', name: 'Starter Pilot', annualMonthly: 19 };
  if (customers > 1000) rec = { id: 'scale', name: 'Enterprise Scale', annualMonthly: 399 };
  else if (customers > 100 || (state.roiPreset === 'saas' && customers > 25)) {
    rec = { id: 'growth', name: 'Growth SaaS', annualMonthly: 199 };
  } else if (customers > 25) {
    rec = { id: 'agency', name: 'Agency & Services', annualMonthly: 79 };
  }

  const annualCost = rec.annualMonthly * 12;
  const multiple = Math.max(1, Math.round(marginSaved / annualCost));

  document.getElementById('roi-margin-saved').textContent = fmtMoney(marginSaved);
  document.getElementById('roi-proof-assets').textContent = `${proofAssets} case studies & quotes`;
  document.getElementById('roi-referrals').textContent = `${referrals} warm intros`;
  document.getElementById('roi-rec-plan').textContent = `${rec.name} · $${rec.annualMonthly}/mo`;
  document.getElementById('roi-multiple').textContent = `${multiple}x`;
  const roiCta = document.getElementById('roi-start-cta');
  if (roiCta) {
    roiCta.textContent = 'Start 14-Day Pilot ($19/mo)';
  }
}

function renderOverviewBountyGrid() {
  const el = document.getElementById('overview-bounty-types');
  el.innerHTML = state.bountyTypes
    .slice(0, 6)
    .map(
      (bt, idx) => `
      <article class="feature-card">
        <div class="card-head-row">
          <span class="mono-num accent-emerald">0${idx + 1}</span>
          <span class="status-badge">${esc(bt.category)}</span>
        </div>
        <h3>${esc(bt.name)}</h3>
        <p class="muted-text">${esc(bt.summary)}</p>
      </article>`
    )
    .join('');
}

function renderPricingInto(containerId, cycle) {
  const el = document.getElementById(containerId);
  if (!el || !state.plans.length) return;
  const current = !state.user || isDemoSession() ? null : state.workspace?.plan || null;
  const rank = { free: 0, pilot: 1, agency: 2, growth: 3, scale: 4 };

  el.innerHTML = state.plans
    .map((p) => {
      const price = cycle === 'annual' ? p.annualMonthlyPrice : p.monthlyPrice;
      const isCurrent = current === p.id;
      const isFeatured = p.id === 'growth';
      const btnVariant = isFeatured ? 'btn-emerald' : p.id === 'pilot' ? 'btn-ink' : 'btn-outline';
      let label =
        p.id === 'pilot'
          ? 'Start 14-Day Free Trial'
          : p.id === 'free'
            ? 'Start Setup Mode'
            : p.id === 'agency'
              ? 'Unlock Agency & Services'
              : `Unlock ${p.name}`;
      if (current) {
        if (isCurrent) label = 'Current Plan';
        else if ((rank[p.id] ?? 0) > (rank[current] ?? 0)) {
          label = p.id === 'pilot' ? 'Activate 14-Day Pilot' : `Upgrade to ${p.name}`;
        } else {
          label = `Downgrade to ${p.name}`;
        }
      }
      return `
        <article class="plan-card${isFeatured ? ' is-featured' : ''}">
          <div class="plan-card-top">
            <div class="plan-card-head-stack">
              <span class="status-badge${isFeatured ? ' is-emerald' : ''}">${esc(p.badge)}</span>
              <h3>${esc(p.name)}</h3>
            </div>
            <p class="muted-text">${esc(p.tagline)}</p>
          </div>
          <div class="plan-price-block">
            <div class="plan-price-row">
              <span class="plan-price">$${price.toLocaleString()}</span>
              <span class="muted-text">/mo${p.monthlyPrice > 0 && cycle === 'annual' ? ' annual' : ''}</span>
            </div>
            ${p.monthlyPrice > 0 && cycle === 'monthly' ? `<div class="muted-text" style="font-size:12px;">or $${p.annualMonthlyPrice}/mo billed yearly (save 20%)</div>` : ''}
          </div>
          <ul class="plan-list">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
          <button type="button" class="btn ${btnVariant} btn-full plan-select-btn" data-plan-id="${p.id}" data-cycle="${cycle}" ${isCurrent ? 'disabled' : ''}>${esc(label)}</button>
        </article>`;
    })
    .join('');

  el.querySelectorAll('.plan-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => handlePlanSwitch(btn.dataset.planId, btn.dataset.cycle));
  });
}

function renderPricingGrids() {
  renderPricingInto('overview-pricing-grid', state.overviewCycle);
  renderPricingInto('settings-pricing-grid', state.settingsCycle);
}

async function handlePlanSwitch(planId, billingCycle) {
  if (!state.user || isDemoSession()) {
    openAuthModal('signup', { planId, billingCycle: billingCycle || 'annual' });
    return;
  }
  try {
    const data = await apiFetch('/api/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan: planId, billingCycle })
    });
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }
    await hydrateSession();
    showToast(data.message || `Updated plan to ${planId}.`);
    if (state.activeView === 'settings') loadSettingsView();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== VIEW 2: PROGRAM PLAYBOOK ENGINE & TASK MENU ====================
function populateBountyFormSelects() {
  document.getElementById('bnt-type').innerHTML = state.bountyTypes
    .map((t) => `<option value="${t.id}">${esc(t.name)} (${esc(t.category)})</option>`)
    .join('');
  const railOptions = state.rewardRails.map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join('');
  document.getElementById('bnt-rail').innerHTML = railOptions;
  document.getElementById('edit-bnt-rail').innerHTML = railOptions;
}

async function handlePlaybookGenerate(evt) {
  evt.preventDefault();
  if (!state.user) {
    openAuthModal('signup');
    return;
  }
  const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
  const websiteUrl = document.getElementById('pb-url').value.trim();
  const pastedCopy = document.getElementById('pb-copy').value.trim();
  const averageOrderDollars = Number(document.getElementById('pb-aov').value || 0);
  await withButtonBusy(submitBtn, 'Scanning site...', async () => {
    try {
      const data = await apiFetch('/api/playbook/recommend', {
        method: 'POST',
        body: JSON.stringify({ websiteUrl, pastedCopy, averageOrderDollars })
      });
      state.lastPlaybook = data.playbook;
      renderPlaybookPreview(data.playbook, data.warning);
      showToast('Custom Program Playbook generated from your pricing signals.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function renderPlaybookPreview(pb, warning) {
  const el = document.getElementById('playbook-results');
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="card-head-row" style="margin-bottom:10px;">
      <div>
        <strong>Recommended Program Playbook for ${esc(pb.brandName)}</strong>
        <p class="muted-text">Anchor Ticket: $${pb.pricingSummary.anchorPriceDollars} | Suggested Discount: ${pb.pricingSummary.recommendedDiscountPct}% | Currency: ${esc(pb.pricingSummary.pointsLabel)} (${pb.pricingSummary.pointsPerDollar} per $1)</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-emerald btn-sm" id="btn-apply-playbook-merge">Add Tasks to Menu</button>
        <button type="button" class="btn btn-ink btn-sm" id="btn-apply-playbook-replace">Replace Menu with Playbook</button>
      </div>
    </div>
    ${warning ? `<p class="muted-text" style="color:#8A5804;margin-bottom:8px;">${esc(warning)}</p>` : ''}
    <ul class="plan-list" style="margin-bottom:12px;">${pb.rationale.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <div class="bounty-list-col">
      ${pb.recommendedTasks
        .map(
          (t) => `
          <div class="delivery-row">
            <div class="card-head-row">
              <strong>${esc(t.title)}</strong>
              <span class="status-badge is-emerald">${esc(t.rewardLabel)}</span>
            </div>
            <span class="muted-text">${esc(t.description)}</span>
          </div>`
        )
        .join('')}
    </div>
  `;

  document.getElementById('btn-apply-playbook-merge').addEventListener('click', (e) => applyPlaybook(false, e.currentTarget));
  document.getElementById('btn-apply-playbook-replace').addEventListener('click', (e) => applyPlaybook(true, e.currentTarget));
}

async function applyPlaybook(replaceExisting, triggerBtn) {
  if (!state.lastPlaybook) return;
  await withButtonBusy(triggerBtn, 'Applying...', async () => {
    try {
      const data = await apiFetch('/api/playbook/apply', {
        method: 'POST',
        body: JSON.stringify({
          replaceExisting,
          tasks: state.lastPlaybook.recommendedTasks,
          pricingSummary: state.lastPlaybook.pricingSummary
        })
      });
      state.workspace = data.workspace;
      if (data.appliedCount === 0) {
        showToast('Your menu is at its activity limit. Click Replace Menu or upgrade to Starter Pilot (12 activities).', true);
      } else {
        showToast(`Applied ${data.appliedCount} recommended tasks & reward settings to your workspace.`);
      }
      loadBounties();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

async function loadBounties() {
  syncAuthGates();
  if (!state.user) {
    document.getElementById('bounties-list').innerHTML =
      '<div class="panel-card"><p class="muted-text">Sign up free to customize your a la carte tasks, points, discounts, and Website Playbook Generator.</p></div>';
    return;
  }
  try {
    const data = await apiFetch('/api/bounties');
    state.bounties = data.bounties || [];
    const limit = state.plan?.bountyLimit || 6;
    document.getElementById('bounty-quota-label').textContent = `${state.bounties.length} / ${limit} Tasks`;
    renderBountiesList();
    loadLifecycleTriggers();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function loadLifecycleTriggers() {
  if (!state.user) return;
  try {
    const [lcData, custData] = await Promise.all([
      apiFetch('/api/lifecycle'),
      state.customers?.length ? Promise.resolve({ customers: state.customers }) : apiFetch('/api/customers')
    ]);
    state.lifecycleTriggers = lcData.triggers || [];
    state.lifecycleUpcoming = lcData.upcomingRenewals || [];
    if (Array.isArray(custData?.customers)) state.customers = custData.customers;
    renderLifecycleTriggers();
  } catch {
    // non-fatal
  }
}

function renderLifecycleTriggers() {
  const listEl = document.getElementById('lifecycle-triggers-list');
  const badgeEl = document.getElementById('lc-upcoming-badge');
  const selEl = document.getElementById('lc-fire-account');
  if (badgeEl) {
    const cnt = (state.lifecycleUpcoming || []).length;
    badgeEl.textContent = `${cnt} renewal${cnt === 1 ? '' : 's'} in 90d`;
  }
  if (selEl) {
    const prev = selEl.value;
    const custs = state.customers || [];
    selEl.innerHTML = custs.length
      ? custs
          .map(
            (c) =>
              `<option value="${c.id}">${esc(c.companyName || c.contactName)} (${fmtCents(c.acvCents || 0)} ACV)</option>`
          )
          .join('')
      : '<option value="">Add a company account first</option>';
    if (prev && custs.some((c) => c.id === prev)) selEl.value = prev;
  }
  if (!listEl) return;
  const triggers = state.lifecycleTriggers || [];
  if (!triggers.length) {
    listEl.innerHTML = '<p class="muted-text">Loading lifecycle trigger playbooks...</p>';
    return;
  }
  listEl.innerHTML = triggers
    .map(
      (t) => `
      <div class="lifecycle-trigger-card${t.enabled ? '' : ' is-paused'}">
        <div class="card-head-row">
          <span class="status-badge ${t.enabled ? 'is-emerald' : 'is-amber'}">STAGE ${t.stageOrder} &middot; ${esc(t.stageLabel)}</span>
          <label style="font-size:12px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:600;">
            <input type="checkbox" class="lc-toggle-cb" data-event="${esc(t.eventType)}" ${t.enabled ? 'checked' : ''} />
            <span>${t.enabled ? 'Active' : 'Paused'}</span>
          </label>
        </div>
        <strong style="font-size:14px;">${esc(t.name)}</strong>
        <p class="muted-text" style="font-size:12px;">${esc(t.signalDescription)}</p>
        <div class="micro-label" style="margin-top:4px;">
          Offers: ${esc((t.recommendedBountyTypes || []).map((b) => labelOf(b)).join(', '))}${t.autoCreateOffer ? ' + Auto Multi-Year Offer' : ''} | ${t.cooldownDays}d cooldown
        </div>
      </div>`
    )
    .join('');

  listEl.querySelectorAll('.lc-toggle-cb').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const ev = cb.dataset.event;
      const updated = (state.lifecycleTriggers || []).map((t) =>
        t.eventType === ev ? { ...t, enabled: cb.checked } : t
      );
      try {
        const res = await apiFetch('/api/lifecycle', {
          method: 'PATCH',
          body: JSON.stringify({ triggers: updated })
        });
        state.lifecycleTriggers = res.triggers || updated;
        renderLifecycleTriggers();
        showToast(cb.checked ? 'Lifecycle trigger activated.' : 'Lifecycle trigger paused.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function updatePayoutBudgetPills() {
  const totalPill = document.getElementById('payout-total-pill');
  const pctPill = document.getElementById('payout-acv-pct-pill');
  const totalActiveCents = state.bounties
    .filter((b) => b.active !== false)
    .reduce((sum, b) => sum + Number(b.rewardAmountCents || 0), 0);
  if (totalPill) {
    totalPill.textContent = `Active Menu Total: ${fmtCents(totalActiveCents)}`;
  }
  if (pctPill) {
    const targetAcv = Math.max(1000, Number(document.getElementById('cal-acv')?.value || 36000));
    const pct = ((totalActiveCents / 100) / targetAcv) * 100;
    const acvLabel = targetAcv >= 1000 ? `$${Math.round(targetAcv / 1000)}k` : `$${targetAcv}`;
    pctPill.textContent = `${pct.toFixed(1)}% of ${acvLabel} ACV`;
  }
}

function renderBountiesList() {
  const listEl = document.getElementById('bounties-list');
  const ptsLbl = state.workspace?.pointsLabel || 'Credits';
  updatePayoutBudgetPills();

  if (!state.bounties.length) {
    listEl.innerHTML = '<div class="panel-card"><p class="muted-text">No activities yet. Create your first a la carte activity on the left or open the URL Scanner above.</p></div>';
    return;
  }
  listEl.innerHTML = state.bounties
    .map(
      (b) => {
        const dollars = Math.round((b.rewardAmountCents || 0) / 100);
        const disc = b.discountPct || 0;
        return `
      <article class="bounty-row-card${b.active ? '' : ' is-paused'}">
        <div class="card-head-row">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="status-badge is-emerald">${esc(b.rewardLabel)}</span>
            <span class="micro-label">${esc(labelOf(b.rewardRail))}${disc > 0 ? ` &middot; ${disc}% Off` : ''} &middot; ${b.pointsValue || 0} ${esc(ptsLbl)}</span>
          </div>
          <span class="micro-label">${esc(labelOf(b.routingTarget))} | ${b.cooldownDays}d cap${b.maxCompletionsPerCustomer > 0 ? ` | max ${b.maxCompletionsPerCustomer}x` : ''}${b.autoApprove ? ' | Auto' : ''}</span>
        </div>
        <h4>${esc(b.title)}</h4>
        <p class="muted-text">${esc(b.description)}</p>
        <div class="payout-editor-strip" data-bounty-id="${b.id}" data-orig-dollars="${dollars}" data-orig-disc="${disc}">
          <span class="micro-label" style="margin:0;">ADJUST PAYOUT</span>
          <div class="payout-stepper">
            <button type="button" class="btn btn-outline btn-sm bnt-step-btn" data-id="${b.id}" data-delta="-50" aria-label="Decrease payout by $50">-$50</button>
            <label class="payout-input-wrap" aria-label="Credit payout dollars">
              <span>$</span>
              <input type="number" class="payout-inline-input mono-val bnt-inline-dollars" data-id="${b.id}" min="0" max="50000" step="25" value="${dollars}" />
            </label>
            <button type="button" class="btn btn-outline btn-sm bnt-step-btn" data-id="${b.id}" data-delta="50" aria-label="Increase payout by $50">+$50</button>
          </div>
          <label class="payout-input-wrap" aria-label="Optional discount percentage" style="max-width:118px;">
            <span style="font-size:11px;font-weight:600;color:var(--ink-muted);">Disc</span>
            <input type="number" class="payout-inline-input mono-val bnt-inline-disc" data-id="${b.id}" min="0" max="80" step="1" value="${disc}" />
            <span>%</span>
          </label>
          <button type="button" class="btn btn-emerald btn-sm bnt-quick-save-btn" data-id="${b.id}">Save Payout</button>
        </div>
        <div class="panel-actions">
          <button type="button" class="btn btn-outline btn-sm bnt-edit-btn" data-id="${b.id}">Edit All Details</button>
          <button type="button" class="btn btn-outline btn-sm bnt-toggle-btn" data-id="${b.id}" data-active="${b.active}">${b.active ? 'Pause' : 'Activate'}</button>
          <button type="button" class="btn btn-ghost btn-sm bnt-del-btn" data-id="${b.id}" data-title="${esc(b.title)}">Delete</button>
        </div>
      </article>`;
      }
    )
    .join('');

  const syncStripDirty = (id) => {
    const strip = listEl.querySelector(`.payout-editor-strip[data-bounty-id="${CSS.escape(id)}"]`);
    const dollarsInput = listEl.querySelector(`.bnt-inline-dollars[data-id="${CSS.escape(id)}"]`);
    const discInput = listEl.querySelector(`.bnt-inline-disc[data-id="${CSS.escape(id)}"]`);
    const saveBtn = listEl.querySelector(`.bnt-quick-save-btn[data-id="${CSS.escape(id)}"]`);
    if (!strip || !dollarsInput || !discInput || !saveBtn) return;
    const origD = Number(strip.dataset.origDollars || 0);
    const origP = Number(strip.dataset.origDisc || 0);
    const curD = Math.max(0, Number(dollarsInput.value || 0));
    const curP = Math.max(0, Number(discInput.value || 0));
    const dirty = curD !== origD || curP !== origP;
    strip.classList.toggle('is-dirty', dirty);
    saveBtn.classList.toggle('is-dirty', dirty);
    saveBtn.textContent = dirty ? `Save $${curD.toLocaleString()}${curP > 0 ? ` / ${curP}%` : ''} *` : 'Save Payout';
  };

  listEl.querySelectorAll('.bnt-step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const delta = Number(btn.dataset.delta || 0);
      const input = listEl.querySelector(`.bnt-inline-dollars[data-id="${CSS.escape(id)}"]`);
      if (!input) return;
      const next = Math.max(0, Math.round((Number(input.value || 0) + delta) * 100) / 100);
      input.value = String(next);
      syncStripDirty(id);
    });
  });

  listEl.querySelectorAll('.bnt-inline-dollars, .bnt-inline-disc').forEach((input) => {
    input.addEventListener('input', () => syncStripDirty(input.dataset.id));
    input.addEventListener('keydown', (evt) => {
      const id = input.dataset.id;
      if (evt.key === 'Enter') {
        evt.preventDefault();
        listEl.querySelector(`.bnt-quick-save-btn[data-id="${CSS.escape(id)}"]`)?.click();
      } else if (evt.key === 'Escape') {
        const strip = listEl.querySelector(`.payout-editor-strip[data-bounty-id="${CSS.escape(id)}"]`);
        if (!strip) return;
        const dIn = listEl.querySelector(`.bnt-inline-dollars[data-id="${CSS.escape(id)}"]`);
        const pIn = listEl.querySelector(`.bnt-inline-disc[data-id="${CSS.escape(id)}"]`);
        if (dIn) dIn.value = strip.dataset.origDollars || '0';
        if (pIn) pIn.value = strip.dataset.origDisc || '0';
        syncStripDirty(id);
      }
    });
  });

  listEl.querySelectorAll('.bnt-quick-save-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const dollarsInput = listEl.querySelector(`.bnt-inline-dollars[data-id="${CSS.escape(id)}"]`);
      const discInput = listEl.querySelector(`.bnt-inline-disc[data-id="${CSS.escape(id)}"]`);
      const rewardDollars = Math.max(0, Number(dollarsInput?.value || 0));
      const discountPct = Math.max(0, Math.min(80, Number(discInput?.value || 0)));
      await withButtonBusy(btn, 'Saving...', async () => {
        try {
          await apiFetch(`/api/bounties/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ rewardDollars, discountPct, autoSyncLabel: true })
          });
          showToast('Activity payout & display label updated.');
          loadBounties();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  });

  listEl.querySelectorAll('.bnt-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = state.bounties.find((x) => x.id === btn.dataset.id);
      if (!b) return;
      document.getElementById('edit-bnt-id').value = b.id;
      document.getElementById('edit-bnt-title').value = b.title;
      document.getElementById('edit-bnt-desc').value = b.description;
      document.getElementById('edit-bnt-instructions').value = b.instructions || '';
      document.getElementById('edit-bnt-rail').value = b.rewardRail;
      document.getElementById('edit-bnt-dollars').value = Number(((b.rewardAmountCents || 0) / 100).toFixed(2));
      document.getElementById('edit-bnt-points').value = b.pointsValue || 0;
      document.getElementById('edit-bnt-disc').value = b.discountPct || 0;
      document.getElementById('edit-bnt-routing').value = b.routingTarget || 'proof_wall';
      document.getElementById('edit-bnt-cooldown').value = b.cooldownDays ?? 30;
      document.getElementById('edit-bnt-max-comp').value = b.maxCompletionsPerCustomer || 0;
      document.getElementById('edit-bnt-auto').checked = Boolean(b.autoApprove);
      document.getElementById('edit-bnt-label').value = b.rewardLabel;
      openModal('bounty-edit-modal', btn);
    });
  });

  listEl.querySelectorAll('.bnt-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextActive = btn.dataset.active !== 'true';
      try {
        await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ active: nextActive }) });
        showToast(nextActive ? 'Activity activated.' : 'Activity paused.');
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  listEl.querySelectorAll('.bnt-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openConfirmModal({
        title: 'Delete Partner Activity',
        message: `Remove "${btn.dataset.title}" from your menu? Past submissions and issued credit notes stay intact in your ledger.`,
        confirmLabel: 'Delete Activity',
        triggerEl: btn,
        onConfirm: async () => {
          try {
            await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Activity removed from menu.');
            loadBounties();
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    });
  });
}

async function handleBountyEditSubmit(evt) {
  evt.preventDefault();
  const id = document.getElementById('edit-bnt-id').value;
  try {
    await apiFetch(`/api/bounties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: document.getElementById('edit-bnt-title').value.trim(),
        description: document.getElementById('edit-bnt-desc').value.trim(),
        instructions: document.getElementById('edit-bnt-instructions').value.trim(),
        rewardRail: document.getElementById('edit-bnt-rail').value,
        rewardDollars: Number(document.getElementById('edit-bnt-dollars').value),
        pointsValue: Number(document.getElementById('edit-bnt-points').value),
        discountPct: Number(document.getElementById('edit-bnt-disc').value || 0),
        routingTarget: document.getElementById('edit-bnt-routing').value,
        cooldownDays: Number(document.getElementById('edit-bnt-cooldown').value || 0),
        maxCompletionsPerCustomer: Number(document.getElementById('edit-bnt-max-comp').value || 0),
        autoApprove: document.getElementById('edit-bnt-auto').checked,
        rewardLabel: document.getElementById('edit-bnt-label').value.trim()
      })
    });
    closeModal('bounty-edit-modal');
    showToast('Task updated.');
    loadBounties();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleBountyCreate(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  if (!state.user) {
    openAuthModal('signup');
    return;
  }
  const submitBtn = form.querySelector('button[type="submit"]');
  await withButtonBusy(submitBtn, 'Adding Task...', async () => {
    try {
      await apiFetch('/api/bounties', {
        method: 'POST',
        body: JSON.stringify({
          bountyType: document.getElementById('bnt-type').value,
          title: document.getElementById('bnt-title').value.trim(),
          description: document.getElementById('bnt-desc').value.trim(),
          rewardRail: document.getElementById('bnt-rail').value,
          rewardDollars: Number(document.getElementById('bnt-dollars').value),
          pointsValue: Number(document.getElementById('bnt-points').value),
          discountPct: Number(document.getElementById('bnt-discount-pct').value),
          rewardLabel: document.getElementById('bnt-reward-label').value.trim(),
          routingTarget: document.getElementById('bnt-routing').value,
          cooldownDays: Number(document.getElementById('bnt-cooldown').value),
          autoApprove: document.getElementById('bnt-auto-approve').checked
        })
      });
      form.reset();
      showToast('Custom task added to your a la carte menu.');
      loadBounties();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 3: MEMBERS, REAL QR STANDEE, CSV IMPORT & DRAWER ====================
function getActiveBrandJoinUrl() {
  if (!state.workspace) return window.location.origin;
  const ws = state.workspace;
  if (ws.plan !== 'free' && ws.whiteLabelEnabled && ws.customDomain && ws.customDomainVerified) {
    return `https://${ws.customDomain}`;
  }
  return `${window.location.origin}/${ws.slug}`;
}

function renderQrMarkup(url, sizePx = 148) {
  if (window.VouchDropQR && typeof window.VouchDropQR.renderQrSvg === 'function') {
    return window.VouchDropQR.renderQrSvg(url, {
      sizePx,
      fg: '#11211B',
      bg: '#FFFDF8',
      quiet: 4,
      label: `QR Code for ${url}`
    });
  }
  return `<div class="muted-text" style="padding:16px;">QR ready: ${esc(url)}</div>`;
}

function renderDistributionStrip() {
  if (!state.workspace) return;
  const ws = state.workspace;
  const joinUrl = getActiveBrandJoinUrl();
  document.getElementById('dist-hosted-url').textContent = `${window.location.origin}/${ws.slug}`;
  const domainText = ws.customDomain
    ? `https://${ws.customDomain}${ws.customDomainVerified ? ' (Verified)' : ' (Pending DNS)'}`
    : 'Configure in White-Label';
  document.getElementById('dist-custom-domain').textContent = domainText;
  document.getElementById('dist-qr-url').textContent = `${window.location.origin}/#join/${ws.slug}`;

  const qrHost = document.getElementById('dist-qr-svg');
  if (qrHost) {
    qrHost.innerHTML = renderQrMarkup(joinUrl, 138);
  }
}

async function openStandeeModal(triggerEl) {
  if (!state.workspace) return;
  if (!state.bounties.length) {
    const bData = await apiFetch('/api/bounties').catch(() => ({ bounties: [] }));
    state.bounties = bData.bounties || [];
  }
  const ws = state.workspace;
  const joinUrl = getActiveBrandJoinUrl();
  const accent = safeColor(ws.brandColor);
  const fg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
  const logo = safeImgSrc(ws.logoUrl);
  const topTasks = state.bounties.filter((b) => b.active).slice(0, 3);
  const isFormal = ['saas', 'agencies', 'b2b_services', 'smb_services'].includes(ws.businessType);
  const headline = isFormal ? `Join the ${ws.name} VIP Client Club` : `Scan to Join ${ws.name} Regulars`;
  const sub = isFormal
    ? 'Earn tracked invoice credits for referrals, case studies, and feedback. Zero passwords.'
    : 'Unlock secret drops, counter vouchers, and friend perks in 10 seconds. Zero passwords.';

  document.getElementById('standee-print-area').innerHTML = `
    <div style="border-top:8px solid ${accent};padding-top:16px;">
      ${
        logo
          ? `<img src="${esc(logo)}" alt="${esc(ws.name)}" style="height:44px;max-width:180px;object-fit:contain;margin:0 auto 10px;display:block;" />`
          : `<span class="portal-brand-seal" style="background:${accent};color:${fg};margin:0 auto 10px;">${esc(brandInitials(ws.name))}</span>`
      }
      <div class="eyebrow" style="color:${isLightHex(accent) ? '#11211B' : accent};">${esc(ws.clubTitle || `${ws.name} Partner Program`)}</div>
      <h2 style="font-family:var(--font-serif);font-size:28px;margin:6px 0 8px;">${esc(headline)}</h2>
      <p class="muted-text" style="font-size:13.5px;margin:0 auto 14px;max-width:360px;">${esc(sub)}</p>
      <div class="standee-qr-wrap">${renderQrMarkup(joinUrl, 210)}</div>
      <div class="mono-val" style="font-size:12px;margin-bottom:14px;">${esc(joinUrl)}</div>
      ${
        topTasks.length
          ? `<div style="text-align:left;border-top:1.5px dashed var(--border);padding-top:12px;">
               <div class="micro-label" style="margin-bottom:6px;text-align:center;">AVAILABLE RENEWAL CREDITS</div>
               ${topTasks
                 .map(
                   (t) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;">
                     <strong>${esc(t.title)}</strong>
                     <span class="status-badge" style="background:${accent};color:${fg};">${esc(t.rewardLabel)}</span>
                   </div>`
                 )
                 .join('')}
             </div>`
          : ''
      }
      ${ws.plan !== 'free' && ws.whiteLabelEnabled ? '' : '<div class="micro-label" style="margin-top:12px;">Powered by SharedTerm</div>'}
    </div>
  `;
  openModal('standee-modal', triggerEl);
}

function downloadSampleCsv() {
  const sample = [
    'name,email,company,annual_spend,reward_goal,tier,tags',
    'Priya Nair,priya@northstar.io,Northstar Logistics,48000,3600,VIP,Enterprise;Q3-Renewal',
    'Marcus Vance,marcus@apexmfg.com,Apex Manufacturing,72000,4000,Insider,Retainer;Advocate'
  ].join('\n');
  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sharedterm-accounts-sample.csv';
  a.click();
  URL.revokeObjectURL(url);
}

async function handleCsvImportSubmit(evt) {
  evt.preventDefault();
  const csvText = document.getElementById('csv-paste-area').value.trim();
  if (!csvText) {
    showToast('Select a CSV file or paste CSV rows first.', true);
    return;
  }
  const updateExisting = Boolean(document.getElementById('csv-update-existing')?.checked);
  const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
  await withButtonBusy(submitBtn, 'Importing...', async () => {
    try {
      const res = await apiFetch('/api/customers/import', {
        method: 'POST',
        body: JSON.stringify({ csvText, updateExisting })
      });
      closeModal('csv-import-modal');
      document.getElementById('csv-import-form').reset();
      showToast(`Imported ${res.importedCount} new, updated ${res.updatedCount}, skipped ${res.skippedCount}.`);
      loadCustomers();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

async function loadCustomers() {
  syncAuthGates();
  if (!state.user) return;
  renderDistributionStrip();
  try {
    const data = await apiFetch('/api/customers');
    state.customers = data.customers || [];
    state.referenceCalls = data.referenceCalls || [];
    document.getElementById('total-ref-arr-label').textContent =
      `Referral Revenue Influenced: ${fmtCents(data.totalInfluencedArrCents)}`;
    renderCustomersList();
    renderReferenceCalls();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderCustomersList() {
  const el = document.getElementById('customers-list');
  const query = (document.getElementById('cust-search')?.value || '').trim().toLowerCase();
  const tierFilter = document.getElementById('cust-filter-tier')?.value || 'all';
  const balFilter = document.getElementById('cust-filter-balance')?.value || 'all';
  const refFilter = document.getElementById('cust-filter-ref')?.value || 'all';

  const filtered = state.customers.filter((c) => {
    const tagsStr = Array.isArray(c.tags) ? c.tags.join(' ') : '';
    const matchesQ =
      !query ||
      `${c.contactName} ${c.companyName} ${c.contactEmail} ${c.memberCode} ${c.tier} ${tagsStr}`.toLowerCase().includes(query);
    const tierLower = String(c.tier || 'Regular').toLowerCase();
    const matchesTier =
      tierFilter === 'all' ||
      (tierFilter === 'VIP' ? tierLower.includes('vip') || tierLower.includes('gold') : tierFilter === 'Ambassador' ? tierLower.includes('ambassador') || tierLower.includes('champion') : tierLower === tierFilter.toLowerCase());
    const matchesBal =
      balFilter === 'all' ||
      (balFilter === 'has_balance' && Number(c.openCreditBalanceCents || 0) > 0) ||
      (balFilter === 'never_invited' && !c.lastInvitedAt);
    const matchesRef =
      refFilter === 'all' ||
      (refFilter === 'eligible' && c.referenceStatus.eligible) ||
      (refFilter === 'cooldown' && !c.referenceStatus.eligible);
    return matchesQ && matchesTier && matchesBal && matchesRef;
  });

  if (!filtered.length) {
    el.innerHTML =
      '<div class="panel-card"><p class="muted-text">No matching accounts yet. Adjust your filters, import accounts via CSV, or share your QBR QR code above.</p></div>';
    return;
  }

  el.innerHTML = filtered
    .map((c) => {
      const refBadgeClass = c.referenceStatus.eligible ? 'is-emerald' : 'is-amber';
      const tagsHtml = Array.isArray(c.tags) && c.tags.length
        ? `<div class="preset-chip-row" style="margin-top:4px;">${c.tags.slice(0, 4).map((t) => `<span class="status-badge">${esc(t)}</span>`).join('')}</div>`
        : '';
      return `
        <article class="customer-card">
          <div class="customer-head-row">
            <div style="min-width:0;flex:1;">
              <h3 style="margin-bottom:2px;">${esc(c.contactName)}</h3>
              <div style="font-size:13.5px;font-weight:600;color:var(--ink);margin-bottom:2px;">${esc(c.companyName)}</div>
              <span class="muted-text customer-meta-line" style="font-size:12.5px;" title="${esc(`${c.contactEmail} · ${c.memberCode || 'TERM'} · ${c.tier || 'Standard'}`)}">${esc(c.contactEmail)} &middot; ${esc(c.memberCode || 'TERM')} &middot; ${esc(c.tier || 'Standard')}</span>
            </div>
            <span class="status-badge is-emerald" style="flex-shrink:0;">${fmtCents(c.creditsEarnedCents)} Earned</span>
          </div>
          ${tagsHtml}

          <div>
            <div class="card-head-row" style="margin-bottom:5px;">
              <span class="micro-label">REWARD PROGRESS (RENEWAL ${esc(c.renewalDate ? fmtDateShort(c.renewalDate) : 'TBD')})</span>
              <span class="mono-val">${fmtCents(c.creditsEarnedCents)} / ${fmtCents(c.renewalTargetCents)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${c.renewalProgressPct}%;"></div>
            </div>
            <span class="muted-text" style="font-size:12px;">Open codes: ${c.activeInstrumentCount || 0} (${fmtCents(c.openCreditBalanceCents || 0)}) &middot; Notes: ${c.noteCount || 0} &middot; Assets: ${c.assetCount || 0}${c.lastInvitedAt ? ` &middot; Invited ${fmtDateShort(c.lastInvitedAt)}` : ''}</span>
          </div>

          <div class="card-head-row">
            <span class="status-badge ${refBadgeClass}">${esc(c.referenceStatus.reason)}</span>
          </div>

          <div class="panel-actions">
            <button type="button" class="btn btn-outline btn-sm cust-profile-btn" data-id="${c.id}">Profile &amp; Edit</button>
            <button type="button" class="btn btn-emerald btn-sm cust-open-portal-btn" data-token="${esc(c.magicToken)}">Open Portal</button>
            <button type="button" class="btn btn-outline btn-sm cust-send-link-btn" data-id="${c.id}">Email Portal</button>
            <button type="button" class="btn btn-ghost btn-sm cust-ref-btn" data-id="${c.id}" data-name="${esc(c.companyName)}">Log Ref Call</button>
          </div>
        </article>`;
    })
    .join('');

  el.querySelectorAll('.cust-profile-btn').forEach((btn) => {
    btn.addEventListener('click', () => openCustomerProfileModal(btn.dataset.id, btn));
  });
  el.querySelectorAll('.cust-open-portal-btn').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView('portal', btn.dataset.token));
  });
  el.querySelectorAll('.cust-send-link-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/customers/${btn.dataset.id}/send-link`, { method: 'POST', body: JSON.stringify({}) });
        showToast('Client Portal magic-link email dispatched.');
        loadCustomers();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
  el.querySelectorAll('.cust-ref-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeRefCustomerId = btn.dataset.id;
      document.getElementById('refcall-customer-label').textContent = `Reference Advocate: ${btn.dataset.name}`;
      openModal('refcall-modal', btn);
    });
  });
}

async function openCustomerProfileModal(customerId, triggerEl, opts = {}) {
  const body = document.getElementById('profile-modal-body');
  openModal('profile-modal', triggerEl, opts);
  body.innerHTML = '<p class="muted-text">Loading account profile...</p>';

  try {
    const data = await apiFetch(`/api/customers/${customerId}`);
    const { customer, instruments = [], notes = [], assets = [], contacts = [], offers = [], upgradeClaims = [], vocItems = [] } = data;
    const hasCrmWh = Boolean(state.workspace?.crmWebhookUrl);
    const hasAparWh = Boolean(state.workspace?.aparWebhookUrl);
    const openCodes = instruments.filter((i) => i.status === 'issued' || i.status === 'partially_redeemed');
    const openBalanceCents = openCodes.reduce((sum, c) => sum + Number(c.remainingCents || 0), 0);
    const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');

    document.getElementById('profile-modal-title').textContent = `${customer.companyName} | ${customer.contactName}`;
    body.innerHTML = `
      <div class="roi-breakdown-grid" style="margin-bottom:12px;">
        <div class="roi-stat"><span class="roi-stat-label">ACV &amp; Renewal</span><strong class="mono-num">${fmtCents(customer.acvCents)} | ${esc(customer.renewalDate || 'TBD')}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Credits Earned</span><strong class="mono-num accent-emerald">${fmtCents(customer.creditsEarnedCents, { exact: true })}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Annual Cap</span><strong class="mono-num">${fmtCents(customer.annualCapCents)}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Stakeholders / VoC</span><strong class="mono-num">${contacts.length + 1} contacts / ${vocItems.length} VoC</strong></div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        ${canManage ? `<button type="button" class="btn btn-emerald btn-sm" id="drawer-new-offer-btn">+ Create Renewal Offer</button>` : ''}
        <button type="button" class="btn btn-outline btn-sm" id="drawer-copy-csm-email">Copy CSM Renewal Email</button>
        <button type="button" class="btn btn-outline btn-sm" id="drawer-copy-apar-summary">Copy AP/AR Credit Summary</button>
      </div>

      <!-- Multi-Contact Company Stakeholders -->
      <div class="panel-inset" style="margin-bottom:14px;">
        <div class="card-head-row">
          <div>
            <strong style="font-size:13.5px;">Account Stakeholders (${contacts.length + 1})</strong>
            <p class="muted-text" style="font-size:12px;margin:2px 0 0;">Every stakeholder gets their own private portal link that rolls into ${esc(customer.companyName)}'s shared renewal cap. Finance/AP contacts are auto-CC'd on Credit Notes.</p>
          </div>
        </div>
        <div style="margin-top:8px;">
          <div class="delivery-row" style="margin-bottom:6px;">
            <div class="card-head-row">
              <strong>${esc(customer.contactName)} <span class="muted-text" style="font-weight:400;">(${esc(customer.contactEmail)})</span></strong>
              <span class="status-badge is-emerald">Primary Champion</span>
            </div>
          </div>
          ${contacts
            .map(
              (ct) => `<div class="delivery-row" style="margin-bottom:6px;">
                <div class="card-head-row">
                  <div>
                    <strong>${esc(ct.name)}</strong>${ct.title ? ` <span class="muted-text" style="font-size:12px;">(${esc(ct.title)})</span>` : ''}
                    <div class="muted-text" style="font-size:12px;">${esc(ct.email)}</div>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    <span class="status-badge">${esc(labelOf(ct.contactRole))}</span>
                    <button type="button" class="btn btn-outline btn-sm copy-contact-portal-btn" data-url="${esc(ct.portalUrl || `${window.location.origin}/#portal/${ct.magicToken}`)}">Copy Portal Link</button>
                    ${canManage ? `<button type="button" class="btn btn-ghost btn-sm del-contact-btn" data-contact-id="${ct.id}">&times;</button>` : ''}
                  </div>
                </div>
              </div>`
            )
            .join('')}
        </div>
        ${
          canManage
            ? `<form id="add-contact-form" class="auth-form" style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
                 <div class="two-col-inputs">
                   <input type="text" id="ct-name" class="text-input" placeholder="Stakeholder Name" required />
                   <input type="email" id="ct-email" class="text-input" placeholder="finance@company.com" required />
                 </div>
                 <div class="two-col-inputs">
                   <input type="text" id="ct-title" class="text-input" placeholder="Title (e.g., Controller, VP Eng)" />
                   <select id="ct-role" class="select-input">
                     <option value="finance_ap">Finance / AP (Auto-CC Credit Notes)</option>
                     <option value="executive">Executive Sponsor</option>
                     <option value="champion">Champion / Power User</option>
                     <option value="technical">Technical Lead</option>
                   </select>
                 </div>
                 <button type="submit" class="btn btn-ink btn-sm">+ Add Stakeholder &amp; Personal Link</button>
               </form>`
            : ''
        }
      </div>

      ${
        canManage
          ? `<details class="panel-inset" style="margin-bottom:14px;">
               <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">Edit Account Profile, ACV, Annual Cap &amp; Portal Security</summary>
               <form id="profile-edit-form" class="auth-form" style="margin-top:10px;">
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-name">Primary Contact Name</label>
                     <input type="text" id="pe-name" class="text-input" value="${esc(customer.contactName)}" required />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-company">Company Name</label>
                     <input type="text" id="pe-company" class="text-input" value="${esc(customer.companyName)}" required />
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-email">Email</label>
                     <input type="email" id="pe-email" class="text-input" value="${esc(customer.contactEmail)}" required />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-tier">Advocate Tier</label>
                     <select id="pe-tier" class="select-input">
                       ${['Regular', 'Insider', 'VIP', 'Ambassador'].map((t) => `<option value="${t}" ${String(customer.tier || 'Regular') === t ? 'selected' : ''}>${t}</option>`).join('')}
                     </select>
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-acv">Annual Contract Value ($)</label>
                     <input type="number" id="pe-acv" class="text-input" min="0" step="100" value="${Math.round((customer.acvCents || 0) / 100)}" />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-cap">Annual Credit Cap ($)</label>
                     <input type="number" id="pe-cap" class="text-input" min="0" step="50" value="${Math.round((customer.annualCapCents || 0) / 100)}" />
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-target">Earnable Renewal Target ($)</label>
                     <input type="number" id="pe-target" class="text-input" min="0" step="50" value="${Math.round((customer.renewalTargetCents || 0) / 100)}" />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-renewal">Contract Renewal Date</label>
                     <input type="date" id="pe-renewal" class="text-input" value="${esc(customer.renewalDate || '')}" />
                   </div>
                 </div>
                 <div class="panel-actions" style="justify-content:space-between;margin-top:6px;">
                   <div style="display:flex;gap:8px;flex-wrap:wrap;">
                     <button type="submit" class="btn btn-ink btn-sm">Save Profile</button>
                     <button type="button" class="btn btn-outline btn-sm" id="btn-rotate-magic-link">Rotate Portal Link</button>
                   </div>
                   <button type="button" class="btn btn-danger-outline btn-sm" id="btn-delete-customer">Delete Account</button>
                 </div>
               </form>
             </details>`
          : ''
      }

      <form id="profile-note-form" class="auth-form" style="padding:14px;background:var(--paper);border:1.5px solid var(--ink);margin-bottom:14px;">
        <strong>Log Note for CRM, Finance / AP-AR, or Renewals</strong>
        <div class="two-col-inputs">
          <div>
            <label class="micro-label" for="note-cat">Category</label>
            <select id="note-cat" class="select-input">
              <option value="ap_ar">Finance / AP-AR Credit</option>
              <option value="renewal">Renewal Strategy</option>
              <option value="crm">CRM Account Update</option>
              <option value="marketing">Marketing / Case Study</option>
            </select>
          </div>
          <div>
            <label class="micro-label" for="note-dispatch">Route Externally</label>
            <select id="note-dispatch" class="select-input">
              <option value="">Internal Profile Only</option>
              <option value="ap_ar">Finance Webhook (${hasAparWh ? 'Connected' : 'Logs Locally'})</option>
              <option value="crm">CRM Webhook (${hasCrmWh ? 'Connected' : 'Logs Locally'})</option>
            </select>
          </div>
        </div>
        <div class="two-col-inputs">
          <input type="text" id="note-inv" class="text-input" placeholder="Invoice Ref (e.g., INV-2026-904)" aria-label="Invoice Reference" />
          <input type="text" id="note-cn" list="note-cn-list" class="text-input mono-val" placeholder="Credit Note Code (CN-...)" aria-label="Credit Note Code" />
        </div>
        <datalist id="note-cn-list">${openCodes.map((c) => `<option value="${esc(c.code)}">${esc(c.code)} (${fmtCents(c.remainingCents, { exact: true })})</option>`).join('')}</datalist>
        <textarea id="note-body" rows="2" class="text-input" placeholder="e.g., Apply $500 credit note CN-2026-4812 to Q4 renewal invoice." required aria-label="Account note body"></textarea>
        <button type="submit" class="btn btn-emerald btn-sm">Save &amp; Route Note</button>
      </form>

      <h4 style="margin-bottom:8px;">CRM &amp; AP/AR Notes (${notes.length})</h4>
      <div style="margin-bottom:14px;">
        ${
          notes.length
            ? notes
                .map(
                  (n) => `<div class="delivery-row">
                    <div class="card-head-row">
                      <span class="status-badge">${esc(labelOf(n.category))}</span>
                      <span class="micro-label">${esc(n.routedTo ? `${labelOf(n.routedTo)}: ${labelOf(n.routedStatus)}` : 'Internal')} | ${esc(n.createdAt.slice(0, 10))}</span>
                    </div>
                    <p style="margin-top:4px;font-size:13.5px;">${esc(n.body)}</p>
                    ${n.invoiceRef || n.creditNoteCode ? `<span class="muted-text" style="font-size:12px;">Invoice: ${esc(n.invoiceRef || '-')} | Credit Note: ${esc(n.creditNoteCode || '-')}</span>` : ''}
                  </div>`
                )
                .join('')
            : '<p class="muted-text">No notes logged yet.</p>'
        }
      </div>

      <h4 style="margin-bottom:8px;">Tracked Credit Notes (${instruments.length})</h4>
      <div style="margin-bottom:14px;">
        ${
          instruments.length
            ? instruments
                .map(
                  (i) => `<div class="delivery-row">
                    <div class="card-head-row">
                      <strong class="mono-val">${esc(i.code)}</strong>
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <span class="status-badge ${i.status === 'redeemed' || i.status === 'revoked' ? '' : 'is-emerald'}">${esc(labelOf(i.status))} (${fmtCents(i.remainingCents, { exact: true })} avail)</span>
                        <button type="button" class="btn btn-outline btn-sm drawer-memo-btn" data-code="${esc(i.code)}">Printable Memo</button>
                        ${
                          canManage && (i.status === 'issued' || i.status === 'partially_redeemed')
                            ? `<button type="button" class="btn btn-danger-outline btn-sm drawer-revoke-btn" data-code="${esc(i.code)}">Revoke</button>`
                            : ''
                        }
                      </div>
                    </div>
                    <span class="muted-text">${esc(labelOf(i.instrumentType))} | ${esc(i.memo || '')}${i.expiresAt ? ` | Exp ${fmtDateShort(i.expiresAt)}` : ''}</span>
                  </div>`
                )
                .join('')
            : '<p class="muted-text">No tracked credit notes issued to this account yet.</p>'
        }
      </div>

      ${
        upgradeClaims.length
          ? `<h4 style="margin-bottom:8px;">Non-Tangible Upgrades (${upgradeClaims.length})</h4>
             <div style="margin-bottom:14px;">
               ${upgradeClaims
                 .map(
                   (u) => `<div class="delivery-row">
                     <div class="card-head-row">
                       <strong>${esc(u.title || u.upgradeTitle || 'Upgrade')}</strong>
                       <span class="status-badge ${u.status === 'provisioned' ? 'is-emerald' : 'is-amber'}">${esc(labelOf(u.status))}</span>
                     </div>
                     <span class="muted-text">${fmtCents(u.creditCostCents)} credit | Requested by ${esc(u.requestedBy || customer.contactName)}</span>
                   </div>`
                 )
                 .join('')}
             </div>`
          : ''
      }

      <h4 style="margin-bottom:8px;">Client Assets (${assets.length})</h4>
      <div>
        ${
          assets.length
            ? assets
                .map((a) => {
                  const imgUrl = a.imageUrl || (a.dataUrl ? `/api/assets/${a.id}/image` : '');
                  const directImg = safeImgSrc(a.dataUrl);
                  return `<div class="delivery-row">
                    <div class="card-head-row">
                      <strong>${esc(a.title)}</strong>
                      <span class="status-badge ${a.usageRightsGranted ? 'is-emerald' : 'is-amber'}">${a.usageRightsGranted ? 'Rights Cleared' : 'Internal Only'}</span>
                    </div>
                    ${
                      directImg
                        ? `<img src="${esc(directImg)}" alt="${esc(a.title)}" class="thumb-zoom" data-zoom-src="${esc(imgUrl || directImg)}" data-zoom-title="${esc(a.title)}" data-zoom-caption="${esc(a.caption)}" data-zoom-file="${esc(a.fileName || 'asset.jpg')}" style="max-height:110px;width:auto;object-fit:contain;border:1px solid var(--ink);" />`
                        : imgUrl
                          ? `<img data-auth-src="${esc(imgUrl)}" alt="${esc(a.title)}" class="thumb-zoom hidden" data-zoom-src="${esc(imgUrl)}" data-zoom-title="${esc(a.title)}" data-zoom-caption="${esc(a.caption)}" data-zoom-file="${esc(a.fileName || 'asset.jpg')}" style="max-height:110px;width:auto;object-fit:contain;border:1px solid var(--ink);" />`
                          : ''
                    }
                    <span class="muted-text">"${esc(a.caption)}"</span>
                  </div>`;
                })
                .join('')
            : '<p class="muted-text">No uploaded case study assets from this account yet.</p>'
        }
      </div>
    `;

    hydrateAuthImages(body);
    body.querySelectorAll('.thumb-zoom').forEach((img) => {
      img.addEventListener('click', () =>
        openLightboxModal({
          title: img.dataset.zoomTitle,
          caption: img.dataset.zoomCaption,
          imageUrl: img.dataset.zoomSrc,
          fileName: img.dataset.zoomFile,
          triggerEl: img
        })
      );
    });

    const newOfferBtn = document.getElementById('drawer-new-offer-btn');
    if (newOfferBtn) {
      newOfferBtn.addEventListener('click', () => {
        closeModal('profile-modal');
        openRenewalOfferModal(customer.id, newOfferBtn);
      });
    }

    document.getElementById('drawer-copy-csm-email')?.addEventListener('click', () => {
      const latestOffer = offers[0];
      const portalLink = customer.portalUrl || `${window.location.origin}/#portal/${customer.magicToken}`;
      const offerLine = latestOffer ? `View your personalized Renewal Offer (with 2-year & 3-year options): ${window.location.origin}/#offer/${latestOffer.offerToken}\n` : '';
      const emailTxt = `Hi ${customer.contactName},\n\nAhead of ${customer.companyName}'s upcoming renewal (${customer.renewalDate || 'upcoming term'}), you currently have ${fmtCents(customer.creditsEarnedCents, { exact: true })} in earned credits toward your ${fmtCents(customer.renewalTargetCents)} target.\n\n${offerLine}You can apply credits directly to your renewal invoice or trade them for zero-cost seats/upgrades in your private portal (no password needed): ${portalLink}\n\nBest,\n${state.user?.name || state.workspace?.name || 'Your Account Team'}`;
      copyText(emailTxt, 'Copied CSM renewal email draft to clipboard.');
    });

    document.getElementById('drawer-copy-apar-summary')?.addEventListener('click', () => {
      const codesList = openCodes.map((c) => `  - ${c.code}: ${fmtCents(c.remainingCents, { exact: true })} open (${c.memo || 'Earned Advocacy Credit'})`).join('\n') || '  - No open credit notes';
      const financeTxt = `AP/AR CREDIT SUMMARY | ${customer.companyName}\nPrimary Contact: ${customer.contactName} (${customer.contactEmail})\nACV: ${fmtCents(customer.acvCents)} | Renewal Date: ${customer.renewalDate || 'TBD'}\nTotal Open Earned Credit Balance: ${fmtCents(openBalanceCents, { exact: true })}\nOpen Credit Notes:\n${codesList}`;
      copyText(financeTxt, 'Copied AP/AR finance credit summary to clipboard.');
    });

    body.querySelectorAll('.copy-contact-portal-btn').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.url, 'Copied stakeholder personal portal link.'));
    });

    body.querySelectorAll('.del-contact-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/api/customers/${customerId}/contacts/${btn.dataset.contactId}`, { method: 'DELETE' });
          showToast('Stakeholder removed.');
          openCustomerProfileModal(customerId, null, { preserveTrigger: true });
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    const addContactForm = document.getElementById('add-contact-form');
    if (addContactForm) {
      addContactForm.addEventListener('submit', async (evt) => {
        evt.preventDefault();
        try {
          await apiFetch(`/api/customers/${customerId}/contacts`, {
            method: 'POST',
            body: JSON.stringify({
              name: document.getElementById('ct-name').value.trim(),
              email: document.getElementById('ct-email').value.trim(),
              title: document.getElementById('ct-title').value.trim(),
              contactRole: document.getElementById('ct-role').value
            })
          });
          showToast('Stakeholder added with private portal link.');
          openCustomerProfileModal(customerId, null, { preserveTrigger: true });
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    body.querySelectorAll('.drawer-memo-btn').forEach((btn) => {
      btn.addEventListener('click', () => openCreditMemoModal(btn.dataset.code, btn));
    });

    const editForm = document.getElementById('profile-edit-form');
    if (editForm) {
      editForm.addEventListener('submit', async (evt) => {
        evt.preventDefault();
        try {
          await apiFetch(`/api/customers/${customerId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              contactName: document.getElementById('pe-name').value.trim(),
              companyName: document.getElementById('pe-company').value.trim(),
              contactEmail: document.getElementById('pe-email').value.trim(),
              tier: document.getElementById('pe-tier').value,
              acvDollars: Number(document.getElementById('pe-acv').value || 0),
              annualCapDollars: Number(document.getElementById('pe-cap').value || 0),
              renewalTargetDollars: Number(document.getElementById('pe-target').value || 0),
              renewalDate: document.getElementById('pe-renewal').value
            })
          });
          showToast('Account profile updated.');
          openCustomerProfileModal(customerId, null, { preserveTrigger: true });
          loadCustomers();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const rotateBtn = document.getElementById('btn-rotate-magic-link');
    if (rotateBtn) {
      rotateBtn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Rotate Client Portal Link',
          message: `Generate a fresh magic link for ${customer.contactName}? Their previous link will stop working immediately.`,
          confirmLabel: 'Rotate Link',
          triggerEl: rotateBtn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/customers/${customerId}`, {
                method: 'PATCH',
                body: JSON.stringify({ rotateMagicToken: true })
              });
              showToast('New private Client Portal link generated.');
              openCustomerProfileModal(customerId, null, { preserveTrigger: true });
              loadCustomers();
            } catch (err) {
              showToast(err.message, true);
            }
          }
        });
      });
    }

    const delCustBtn = document.getElementById('btn-delete-customer');
    if (delCustBtn) {
      delCustBtn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Account Profile',
          message: `Permanently delete ${customer.companyName} (${customer.contactEmail}) from your accounts? This cannot be undone.`,
          confirmLabel: 'Delete Account',
          triggerEl: delCustBtn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/customers/${customerId}`, { method: 'DELETE' });
              closeModal('profile-modal');
              showToast('Account profile deleted.');
              loadCustomers();
            } catch (err) {
              showToast(err.message, true);
            }
          }
        });
      });
    }

    body.querySelectorAll('.drawer-revoke-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.code;
        openConfirmModal({
          title: `Revoke ${code}`,
          message: `Cancel ${code} and roll back its unredeemed balance from ${customer.companyName}'s credit total?`,
          confirmLabel: 'Revoke Credit Note',
          triggerEl: btn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/instruments/${encodeURIComponent(code)}/revoke`, {
                method: 'POST',
                body: JSON.stringify({ reason: 'Revoked from account profile' })
              });
              showToast(`Credit note ${code} revoked and credit balance rolled back.`);
              openCustomerProfileModal(customerId, null, { preserveTrigger: true });
              loadCustomers();
            } catch (err) {
              showToast(err.message, true);
            }
          }
        });
      });
    });

    document.getElementById('profile-note-form').addEventListener('submit', async (evt) => {
      evt.preventDefault();
      const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
      await withButtonBusy(submitBtn, 'Saving...', async () => {
        try {
          await apiFetch(`/api/customers/${customerId}/notes`, {
            method: 'POST',
            body: JSON.stringify({
              category: document.getElementById('note-cat').value,
              dispatchTo: document.getElementById('note-dispatch').value,
              invoiceRef: document.getElementById('note-inv').value.trim(),
              creditNoteCode: document.getElementById('note-cn').value.trim(),
              body: document.getElementById('note-body').value.trim()
            })
          });
          showToast('Note logged to account profile.');
          openCustomerProfileModal(customerId, null, { preserveTrigger: true });
          loadCustomers();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  } catch (err) {
    body.innerHTML = `<p class="muted-text">${esc(err.message)}</p>`;
  }
}

function renderReferenceCalls() {
  const el = document.getElementById('reference-calls-list');
  if (!state.referenceCalls.length) {
    el.innerHTML = '<p class="muted-text">No reference calls logged yet. Click "Log Ref Call" on any customer to track pipeline value and activate their 90-day burnout cap.</p>';
    return;
  }
  el.innerHTML = state.referenceCalls
    .map(
      (r) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong>${esc(r.customerCompany)} (${esc(r.contactName)}) -> Prospect: ${esc(r.prospectCompany)}</strong>
          <span class="status-badge is-emerald">${fmtCents(r.influencedArrCents)} Influenced</span>
        </div>
        <span class="muted-text">${esc(r.notes || 'Completed 15-minute buyer reference call.')}</span>
      </div>`
    )
    .join('');
}

async function handleCustomerCreate(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  if (!state.user) {
    openAuthModal('signup');
    return;
  }
  try {
    await apiFetch('/api/customers', {
      method: 'POST',
      body: JSON.stringify({
        companyName: document.getElementById('cust-company').value.trim(),
        contactName: document.getElementById('cust-contact').value.trim(),
        contactEmail: document.getElementById('cust-email').value.trim(),
        acvDollars: Number(document.getElementById('cust-acv').value),
        renewalTargetDollars: Number(document.getElementById('cust-target').value),
        renewalDate: document.getElementById('cust-renewal').value
      })
    });
    form.reset();
    showToast('Account profile created with zero-password Client Portal link.');
    loadCustomers();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleRefCallSubmit(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  try {
    await apiFetch(`/api/customers/${state.activeRefCustomerId}/reference-calls`, {
      method: 'POST',
      body: JSON.stringify({
        prospectCompany: document.getElementById('refcall-prospect').value.trim(),
        influencedArrDollars: Number(document.getElementById('refcall-arr').value),
        notes: document.getElementById('refcall-notes').value.trim()
      })
    });
    form.reset();
    closeModal('refcall-modal');
    showToast('Reference call logged and burnout cooldown activated.');
    loadCustomers();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== VIEW 4: SELF-ENROLL QR, 1-CLICK OFFER & CLIENT PORTAL ====================
function setPortalVendorBarMode(mode = 'account') {
  const bar = document.getElementById('portal-vendor-bar');
  const acctGroup = document.getElementById('portal-bar-account-mode');
  const offerGroup = document.getElementById('portal-bar-offer-mode');
  if (!bar) return;
  if (!state.user) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  if (acctGroup) acctGroup.classList.toggle('hidden', mode === 'offer');
  if (offerGroup) offerGroup.classList.toggle('hidden', mode !== 'offer');
}

function getReferralParam() {
  const qs = new URLSearchParams(window.location.search);
  const direct = qs.get('ref');
  if (direct) return direct.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  const hashParts = window.location.hash.split('?');
  if (hashParts[1]) {
    const hqs = new URLSearchParams(hashParts[1]);
    const hRef = hqs.get('ref');
    if (hRef) return hRef.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  }
  return '';
}

function updatePortalPreviewToggleBtn() {
  const btn = document.getElementById('btn-preview-walkin');
  if (!btn) return;
  const inWalkinNoMember = state.portalPreviewMode === 'walkin' && !state.activePortalToken;
  btn.disabled = inWalkinNoMember;
  btn.textContent = inWalkinNoMember
    ? 'Self-Enroll QR Preview (Add an Account to Preview Portal)'
    : state.portalPreviewMode === 'walkin'
      ? 'Back to Client Portal'
      : 'Preview Self-Enroll QR';
}

async function loadBrandJoinPortal(slug) {
  const container = document.getElementById('portal-content');
  state.portalPreviewMode = 'walkin';
  state.activeOfferToken = '';
  updatePortalPreviewToggleBtn();
  setMemberShellMode(!state.user);
  setPortalVendorBarMode('account');
  syncDemoTourChips('portal');
  container.innerHTML = '<div class="panel-card"><p class="muted-text">Opening client portal...</p></div>';
  try {
    const refCode = getReferralParam();
    const q = refCode ? `?ref=${encodeURIComponent(refCode)}` : '';
    const data = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}${q}`, { noAuth: true });
    const ws = data.workspace;
    const voice = ws.voice || {};
    const isFormal = ['saas', 'agencies', 'b2b_services', 'smb_services'].includes(ws.businessType);
    const accent = safeColor(ws.brandColor);
    const logo = safeImgSrc(ws.logoUrl);
    const btnFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
    const accentText = isLightHex(accent) ? '#11211B' : accent;
    const sealHtml = logo
      ? `<img src="${esc(logo)}" alt="${esc(ws.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
      : `<span class="portal-brand-seal" style="background:${accent};color:${btnFg};">${esc(brandInitials(ws.name))}</span>`;
    const welcomeGiftStr = Number(ws.referralWelcomeCents || 0) > 0 ? fmtCents(ws.referralWelcomeCents) : '';

    container.innerHTML = `
      <div class="portal-hero-banner" data-voice="${isFormal ? 'formal' : 'club'}" style="--portal-accent:${accent};max-width:680px;margin:0 auto;">
        <div class="card-head-row">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            ${sealHtml}
            <div style="min-width:0;">
              <span class="eyebrow" style="color:${accentText};">${esc(ws.name)} &middot; ${esc((ws.clubTitle || voice.clubName || 'Client Partner Portal').toUpperCase())}</span>
              <h2>${esc(isFormal ? 'Activate your client partner portal. Zero password needed.' : "You're invited in. Zero password needed.")}</h2>
              <p class="muted-text">${esc(
                isFormal
                  ? 'Access your account portal in 10 seconds to earn tracked invoice and renewal credits for referrals, case studies, and product feedback.'
                  : 'Grab your partner access in 10 seconds to unlock instant renewal credits and account perks whenever you share a quote or refer a peer.'
              )}</p>
            </div>
          </div>
        </div>

        ${
          refCode
            ? `<div class="viral-share-box" style="margin-top:4px;">
                 <div>
                   <span class="micro-label" style="color:#7A4D04;">PEER REFERRAL INVITE RECOGNIZED</span>
                   <div class="viral-share-quote">${
                     data.referrerFirstName
                       ? `Referred by ${esc(data.referrerFirstName)} (Code #${esc(refCode)})${welcomeGiftStr ? ` &middot; ${welcomeGiftStr} welcome credit waiting inside!` : ''}`
                       : `Referred via Code #${esc(refCode)}${welcomeGiftStr ? ` &middot; ${welcomeGiftStr} welcome credit waiting inside.` : ' &middot; Your partner portal is ready inside.'}`
                   }</div>
                 </div>
               </div>`
            : ''
        }

        <div class="auth-tabs" style="margin-top:8px;">
          <button type="button" class="auth-tab is-active" id="join-tab-new">New Stakeholder (Instant Access)</button>
          <button type="button" class="auth-tab" id="join-tab-email">Returning? Email Portal Link</button>
        </div>

        <form id="walkin-join-form" class="auth-form">
          <div id="walkin-new-fields">
            <div class="two-col-inputs">
              <div>
                <label class="micro-label" for="wk-name">Your Name</label>
                <input type="text" id="wk-name" class="text-input" placeholder="Maya Lin" required />
              </div>
              <div>
                <label class="micro-label" for="wk-company">Company Name</label>
                <input type="text" id="wk-company" class="text-input" placeholder="Northstar Logistics" required />
              </div>
            </div>
          </div>
          <label class="micro-label" for="wk-email">Work Email (for private portal &amp; credit memo delivery)</label>
          <input type="email" id="wk-email" class="text-input" placeholder="maya@company.com" required />
          <button type="submit" class="btn btn-brand btn-full" id="wk-submit-btn" style="background:${accent};color:${btnFg};">Open My Client Portal</button>
        </form>
        <div id="walkin-inline-status" class="hidden" style="margin-top:10px;"></div>

        ${
          data.featuredRewards?.length
            ? `<div style="margin-top:12px;padding-top:12px;border-top:1.5px dashed var(--border);">
                <span class="micro-label" style="margin-bottom:8px;">AVAILABLE PARTNER CREDITS</span>
                ${data.featuredRewards.map((r) => `<div class="delivery-row" style="margin-bottom:6px;"><div class="card-head-row"><strong>${esc(r.title)}</strong><span class="status-badge" style="background:${accent};color:${btnFg};">${esc(r.rewardLabel)}</span></div></div>`).join('')}
              </div>`
            : ''
        }
        ${ws.whiteLabelEnabled ? '' : '<p class="muted-text" style="font-size:11px;margin-top:8px;">Powered by SharedTerm</p>'}
      </div>
    `;

    let joinMode = 'new';
    document.getElementById('join-tab-new').addEventListener('click', () => {
      joinMode = 'new';
      document.getElementById('join-tab-new').classList.add('is-active');
      document.getElementById('join-tab-email').classList.remove('is-active');
      document.getElementById('walkin-new-fields').classList.remove('hidden');
      document.getElementById('wk-name').required = true;
      document.getElementById('wk-company').required = true;
      document.getElementById('wk-submit-btn').textContent = 'Open My Client Portal';
    });
    document.getElementById('join-tab-email').addEventListener('click', () => {
      joinMode = 'email';
      document.getElementById('join-tab-email').classList.add('is-active');
      document.getElementById('join-tab-new').classList.remove('is-active');
      document.getElementById('walkin-new-fields').classList.add('hidden');
      document.getElementById('wk-name').required = false;
      document.getElementById('wk-company').required = false;
      document.getElementById('wk-submit-btn').textContent = 'Email Me My Private Portal Link';
    });

    document.getElementById('walkin-join-form').addEventListener('submit', async (evt) => {
      evt.preventDefault();
      const submitBtn = document.getElementById('wk-submit-btn');
      const statusBox = document.getElementById('walkin-inline-status');
      const email = document.getElementById('wk-email').value.trim();
      const name = document.getElementById('wk-name').value.trim();
      const companyName = document.getElementById('wk-company')?.value.trim() || '';
      await withButtonBusy(submitBtn, joinMode === 'email' ? 'Sending Link...' : 'Opening Portal...', async () => {
        try {
          if (joinMode === 'email') {
            const r = await apiFetch(`/api/portal/email-access/${encodeURIComponent(slug)}`, {
              method: 'POST',
              body: JSON.stringify({ email, name }),
              noAuth: true
            });
            statusBox.className = 'panel-inset';
            statusBox.innerHTML = `<strong style="color:var(--emerald);">Portal Link Sent!</strong><p class="muted-text" style="margin:4px 0 0;font-size:13px;">${esc(r.message || 'Check your inbox for your private zero-password Client Portal link.')}</p>`;
            showToast(r.message || 'Check your inbox for your private Client Portal link!');
          } else {
            const r = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}`, {
              method: 'POST',
              body: JSON.stringify({ name, companyName: companyName || undefined, email, referredByCode: refCode || undefined }),
              noAuth: true
            });
            if (r.magicToken) {
              const welcomeMsg = r.welcomeInstrument
                ? `Welcome, ${name}! Your ${fmtCents(r.welcomeInstrument.amountCents)} welcome credit note (${r.welcomeInstrument.code}) is ready inside.`
                : `Welcome, ${name}! Your Client Portal is ready.`;
              showToast(welcomeMsg);
              if (state.user) {
                const custData = await apiFetch('/api/customers').catch(() => null);
                if (custData?.customers) {
                  state.customers = custData.customers;
                  const sel = document.getElementById('portal-customer-select');
                  if (sel) {
                    sel.innerHTML = state.customers
                      .map((c) => `<option value="${esc(c.magicToken)}">${esc(c.contactName)} (${esc(c.companyName)})</option>`)
                      .join('');
                    sel.value = r.magicToken;
                  }
                }
              }
              setActiveView('portal', r.magicToken);
            } else {
              statusBox.className = 'panel-inset';
              statusBox.innerHTML = `<strong style="color:var(--emerald);">Welcome Back!</strong><p class="muted-text" style="margin:4px 0 0;font-size:13px;">${esc(r.message || 'We emailed your private Client Portal link to that address.')}</p>`;
              showToast(r.message || 'Welcome back! Check your email for your private Client Portal link.');
            }
          }
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="panel-card"><h3>Portal Not Found</h3><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

async function loadPortalForCurrentContext() {
  state.portalPreviewMode = 'member';
  state.activeOfferToken = '';
  updatePortalPreviewToggleBtn();
  if (state.user) {
    setMemberShellMode(false);
    setPortalVendorBarMode('account');
    syncDemoTourChips('portal');
    if (!state.customers.length) {
      const data = await apiFetch('/api/customers').catch(() => ({ customers: [] }));
      state.customers = data.customers || [];
    }
    const select = document.getElementById('portal-customer-select');
    if (state.customers.length) {
      select.innerHTML = state.customers
        .map((c) => `<option value="${esc(c.magicToken)}">${esc(c.contactName)} (${esc(c.companyName)})</option>`)
        .join('');
      const chosenToken = state.activePortalToken || state.customers[0].magicToken;
      state.activePortalToken = chosenToken;
      select.value = chosenToken;
      await loadPortalByToken(chosenToken);
      return;
    }
    select.innerHTML = '<option value="">No accounts yet</option>';
    if (state.workspace?.slug) {
      await loadBrandJoinPortal(state.workspace.slug);
    }
    return;
  } else {
    setPortalVendorBarMode('account');
  }

  if (state.activePortalToken) {
    await loadPortalByToken(state.activePortalToken);
  }
}

async function loadOfferByToken(offerToken) {
  state.activeOfferToken = offerToken;
  setMemberShellMode(!state.user);
  setPortalVendorBarMode('offer');
  syncDemoTourChips('offer');
  const container = document.getElementById('portal-content');
  container.innerHTML = '<div class="panel-card"><p class="muted-text">Loading personalized renewal offer...</p></div>';
  try {
    const data = await apiFetch(`/api/portal/offer/${encodeURIComponent(offerToken)}`, { noAuth: true });
    if (data.portalToken) {
      state.activePortalToken = data.portalToken;
      state.activePortalData = { workspace: data.workspace, customer: data.customer };
    }
    renderRenewalOfferPage(data);
  } catch (err) {
    container.innerHTML = `<div class="panel-card"><h3>Renewal Offer Unavailable</h3><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

function renderRenewalOfferPage(data) {
  const { workspace, offer, customer, progress, portalToken, bounties = [], upgradeClaims = [], instruments = [] } = data;
  const isExpired = Boolean(data.isExpired || offer?.isExpired);
  const container = document.getElementById('portal-content');
  const accent = safeColor(workspace.brandColor);
  const accentFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
  const accentText = isLightHex(accent) ? '#11211B' : accent;
  const safeLogo = safeImgSrc(workspace.logoUrl);
  const logoHtml = safeLogo
    ? `<img src="${esc(safeLogo)}" alt="${esc(workspace.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
    : `<span class="portal-brand-seal" style="background:${accent};color:${accentFg};">${esc(brandInitials(workspace.name))}</span>`;
  const terms = Array.isArray(offer.multiYearTerms) && offer.multiYearTerms.length ? offer.multiYearTerms : [];
  let selectedYears = Number(offer.selectedTermYears || (terms.length > 1 ? 2 : 1));
  let buyerNoteDraft = '';
  let editingAcceptedTerm = offer.status !== 'accepted';
  const baseAcv = Number(offer.contractValueCents || customer.acvCents || 0);
  const maxAdvocacyCents = Number(offer.maxDiscountCents || 0);
  const baseEarnedCents = Number(progress.earnedTowardsOfferCents || 0);

  function renderOfferInner() {
    const activeTerm = terms.find((t) => Number(t.years) === selectedYears) || terms[0] || { years: 1, label: '1-Year Standard', termDiscountPct: 0, creditMultiplier: 1, bonusPerk: '' };
    const mult = Number(activeTerm.creditMultiplier || 1);
    const multiYrDiscountCents = Math.round((baseAcv * Number(activeTerm.termDiscountPct || 0)) / 100);
    const boostedMaxCreditCents = Math.round(maxAdvocacyCents * mult);
    const earnedBoostedCents = Math.min(boostedMaxCreditCents, Math.round(baseEarnedCents * mult));
    const netAnnualCents = Math.max(0, baseAcv - multiYrDiscountCents - earnedBoostedCents);
    const totalTermSavingsCents = (multiYrDiscountCents + earnedBoostedCents) * Number(activeTerm.years || 1);
    const boostedPct = boostedMaxCreditCents > 0 ? Math.min(100, Math.round((earnedBoostedCents / boostedMaxCreditCents) * 100)) : 0;

    container.innerHTML = `
      <div class="portal-hero-banner" style="--portal-accent:${accent};">
        <div class="card-head-row">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            ${logoHtml}
            <div>
              <span class="eyebrow" style="color:${accentText};">${esc(workspace.name)} &middot; 1-CLICK RENEWAL OFFER</span>
              <h2>${esc(offer.title || 'Earned Renewal Credit Offer')}</h2>
              <span class="muted-text">Prepared for <strong>${esc(customer.companyName)}</strong> (${esc(customer.contactName)}) &middot; Renewal Date: <strong>${esc(offer.renewalDate ? fmtDateShort(offer.renewalDate) : customer.renewalDate ? fmtDateShort(customer.renewalDate) : 'Upcoming')}</strong>${offer.expiresAt ? ` &middot; Offer Valid Through <strong>${fmtDateShort(offer.expiresAt)}</strong>` : ''}</span>
            </div>
          </div>
          <span class="status-badge ${isExpired ? 'is-danger' : offer.status === 'accepted' ? 'is-emerald' : ''}" style="${!isExpired && offer.status === 'accepted' ? `background:${accent};color:${accentFg};` : ''}">${esc(isExpired ? 'Expired' : labelOf(offer.status || 'active'))}</span>
        </div>

        ${offer.personalNote ? `<div class="panel-inset" style="font-size:14px;">"${esc(offer.personalNote)}"</div>` : ''}

        ${
          offer.status === 'accepted' && !editingAcceptedTerm
            ? `<div class="offer-locked-banner">
                 <div class="card-head-row">
                   <div>
                     <span class="micro-label" style="color:var(--emerald);">TERM LOCKED IN &middot; ACCOUNT TEAM &amp; FINANCE AP NOTIFIED</span>
                     <h3 style="margin:4px 0 2px;">${Number(offer.selectedTermYears || selectedYears)}-Year Renewal Option Confirmed at ${fmtCents(netAnnualCents)}/yr</h3>
                     <p class="muted-text" style="margin:0;font-size:13px;">Includes ${fmtCents(multiYrDiscountCents)}/yr term discount + ${fmtCents(earnedBoostedCents)} earned advocacy credit (${mult}x boost) = <strong>${fmtCents(totalTermSavingsCents)} total contract savings</strong>.</p>
                   </div>
                   <div style="display:flex;gap:8px;flex-wrap:wrap;">
                     <button type="button" class="btn btn-emerald btn-sm" id="btn-print-offer-summary">Print Renewal Summary</button>
                     ${!isExpired ? '<button type="button" class="btn btn-outline btn-sm" id="btn-change-locked-term">Change Term Option</button>' : ''}
                   </div>
                 </div>
               </div>`
            : ''
        }

        ${
          isExpired
            ? `<div class="panel-inset" style="border-color:var(--danger);background:rgba(185,28,28,0.06);">
                 <strong style="color:var(--danger);">This renewal offer expired on ${fmtDateShort(offer.expiresAt)}.</strong>
                 <p class="muted-text" style="margin:4px 0 0;font-size:13px;">Contact your ${esc(workspace.name)} account team to issue a refreshed multi-year renewal offer. Your earned credits remain safely tracked in your Client Portal.</p>
               </div>`
            : ''
        }

        <div class="kpi-strip" style="margin-bottom:0;">
          <div class="kpi-box"><span class="micro-label">ANNUAL CONTRACT (ACV)</span><strong class="mono-num">${fmtCents(baseAcv)}</strong></div>
          <div class="kpi-box"><span class="micro-label">TERM + EARNED SAVINGS</span><strong class="mono-num accent-emerald">${fmtCents(multiYrDiscountCents + earnedBoostedCents)}/yr</strong></div>
          <div class="kpi-box"><span class="micro-label">MAX EARNABLE CREDIT (${mult}x)</span><strong class="mono-num accent-emerald">${fmtCents(boostedMaxCreditCents)}</strong></div>
          <div class="kpi-box"><span class="micro-label">EST. NET ANNUAL RATE</span><strong class="mono-num">${fmtCents(netAnnualCents)}/yr</strong></div>
        </div>

        <div>
          <div class="card-head-row" style="margin-bottom:6px;">
            <span class="micro-label">EARNED CREDIT PROGRESS (${fmtCents(earnedBoostedCents)} / ${fmtCents(boostedMaxCreditCents)} AT ${mult}x TERM BOOST)</span>
            <span class="mono-val">${boostedPct}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${boostedPct}%;background:${accent};"></div>
          </div>
        </div>
      </div>

      <!-- Interactive Multi-Year Term Selector -->
      <div class="panel-card" style="margin-bottom:20px;">
        <div class="card-head-row">
          <div>
            <span class="eyebrow" style="color:${accentText};">STEP 1 &middot; COMPARE &amp; LOCK YOUR RENEWAL TERM</span>
            <h3>Multi-Year Discounts Stack Automatically with Your Earned Credits</h3>
            <p class="muted-text">Every option below reflects your live earned credit balance (${fmtCents(baseEarnedCents)} base) multiplied by the term boost so Finance AP and Procurement see the exact net invoice rate.</p>
          </div>
        </div>
        <div class="term-grid">
          ${terms
            .map((t) => {
              const yrs = Number(t.years || 1);
              const tMult = Number(t.creditMultiplier || 1);
              const isSel = yrs === selectedYears;
              const yrDisc = Math.round((baseAcv * Number(t.termDiscountPct || 0)) / 100);
              const tEarned = Math.min(Math.round(maxAdvocacyCents * tMult), Math.round(baseEarnedCents * tMult));
              const tNet = Math.max(0, baseAcv - yrDisc - tEarned);
              const tTotalSaved = (yrDisc + tEarned) * yrs;
              return `
              <button type="button" class="term-card${isSel ? ' is-selected' : ''}" data-select-years="${yrs}">
                <div class="card-head-row" style="width:100%;">
                  <strong>${esc(t.label || `${yrs}-Year Term`)}</strong>
                  <span class="status-badge ${isSel ? 'is-emerald' : ''}">${Number(t.termDiscountPct || 0)}% OFF &middot; ${tMult}x</span>
                </div>
                <div class="mono-num" style="font-size:22px;font-weight:800;">${fmtCents(tNet)}<span style="font-size:13px;font-weight:500;">/yr net</span></div>
                <div class="offer-term-breakdown" style="width:100%;">
                  <div class="offer-term-row"><span class="muted-text">Base ACV</span><span class="mono-num">${fmtCents(baseAcv)}</span></div>
                  <div class="offer-term-row"><span class="muted-text">Term discount (${Number(t.termDiscountPct || 0)}%)</span><span class="mono-num accent-emerald">-${fmtCents(yrDisc)}</span></div>
                  <div class="offer-term-row"><span class="muted-text">Earned credit (${tMult}x)</span><span class="mono-num accent-emerald">-${fmtCents(tEarned)}</span></div>
                  <div class="offer-term-row" style="font-weight:700;"><span>${yrs}-Yr total savings</span><span class="mono-num accent-emerald">${fmtCents(tTotalSaved)}</span></div>
                </div>
                ${t.bonusPerk ? `<span style="font-size:12px;color:var(--emerald);font-weight:600;margin-top:6px;">+ ${esc(t.bonusPerk)}</span>` : ''}
              </button>`;
            })
            .join('')}
        </div>
        ${
          !isExpired && editingAcceptedTerm
            ? `<div class="panel-inset" style="margin-top:12px;">
                 <label class="micro-label" for="offer-buyer-note">Optional Note for Your Account Team / Finance AP (PO #, Billing Contact, Order Form Request)</label>
                 <div class="counter-lookup-row" style="margin-top:6px;">
                   <input type="text" id="offer-buyer-note" class="text-input" value="${esc(buyerNoteDraft)}" placeholder="e.g., Please send the 2-year order form with our earned credits and AP memo attached." />
                   <button type="button" class="btn btn-brand" id="btn-confirm-term-selection" style="background:${accent};color:${accentFg};">Lock In ${selectedYears}-Year Option (${fmtCents(netAnnualCents)}/yr)</button>
                 </div>
               </div>`
            : ''
        }
      </div>

      <!-- Tracked AP/AR Credit Notes Applied to This Account -->
      ${
        instruments.length
          ? `<div class="panel-card" style="margin-bottom:20px;">
               <div class="card-head-row" style="margin-bottom:10px;">
                 <div>
                   <span class="eyebrow" style="color:${accentText};">FINANCE &amp; AP VERIFICATION</span>
                   <h3>Tracked Credit Memos Ready for Your Renewal Invoice (${instruments.length})</h3>
                 </div>
               </div>
               ${instruments
                 .map((inst) => {
                   const isOpen = inst.status === 'issued' || inst.status === 'partially_redeemed';
                   return `<div class="delivery-row">
                     <div class="card-head-row">
                       <div>
                         <strong class="mono-val">${esc(inst.code)}</strong>
                         <span class="muted-text" style="margin-left:8px;font-size:12.5px;">${esc(inst.memo || 'Earned Customer Advocacy Credit')}${inst.expiresAt ? ` &middot; Valid through ${fmtDateShort(inst.expiresAt)}` : ''}</span>
                       </div>
                       <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                         <span class="status-badge ${isOpen ? 'is-emerald' : ''}">${esc(labelOf(inst.status))} &middot; ${fmtCents(inst.remainingCents, { exact: true })}</span>
                         ${portalToken ? `<button type="button" class="btn btn-outline btn-sm offer-view-memo-btn" data-code="${esc(inst.code)}">View / Print Memo (PDF)</button>` : ''}
                       </div>
                     </div>
                   </div>`;
                 })
                 .join('')}
             </div>`
          : ''
      }

      <!-- Step 2: Interactive Eligible Activities & Portal CTA -->
      <div class="panel-card" style="margin-bottom:20px;">
        <div class="card-head-row">
          <div>
            <span class="eyebrow" style="color:${accentText};">STEP 2 &middot; EARN ADDITIONAL RENEWAL CREDITS RIGHT HERE</span>
            <h3>Complete ${offer.requiredActivities} Activities to Unlock Up to ${fmtCents(boostedMaxCreditCents)}</h3>
            <p class="muted-text">Submit any activity below to add tracked credits directly to this renewal offer, or open your full Client Portal to trade credits for extra seats and usage packs.</p>
          </div>
          <button type="button" class="btn btn-ink" id="btn-open-portal-from-offer">Open Full Client Portal &rarr;</button>
        </div>
        <div class="portal-bounties-grid" style="margin-top:14px;margin-bottom:0;">
          ${bounties
            .slice(0, 6)
            .map(
              (b) => `<div class="feature-card" style="display:flex;flex-direction:column;gap:8px;">
                <div class="card-head-row">
                  <strong>${esc(b.title)}</strong>
                  <span class="status-badge is-emerald">${esc(b.rewardLabel)}</span>
                </div>
                <p class="muted-text" style="font-size:13px;flex:1;margin:0;">${esc(b.description)}</p>
                ${
                  portalToken
                    ? `<button type="button" class="btn btn-outline btn-sm btn-full offer-claim-bounty-btn" data-bounty-id="${esc(b.id)}">Complete Activity (${esc(b.rewardLabel)})</button>`
                    : ''
                }
              </div>`
            )
            .join('')}
        </div>
        ${upgradeClaims.length ? `<p class="muted-text" style="margin-top:12px;font-size:12.5px;">Active non-tangible upgrades claimed: ${upgradeClaims.map((u) => esc(u.title || u.upgradeTitle || 'Upgrade')).join(', ')}</p>` : ''}
        ${workspace.whiteLabelEnabled ? '' : '<p class="muted-text" style="margin-top:14px;font-size:11px;">Powered by SharedTerm</p>'}
      </div>
    `;

    const noteInput = document.getElementById('offer-buyer-note');
    noteInput?.addEventListener('input', (e) => {
      buyerNoteDraft = e.target.value;
    });

    container.querySelectorAll('[data-select-years]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (noteInput) buyerNoteDraft = noteInput.value;
        selectedYears = Number(btn.dataset.selectYears);
        if (offer.status === 'accepted') editingAcceptedTerm = true;
        renderOfferInner();
      });
    });

    document.getElementById('btn-change-locked-term')?.addEventListener('click', () => {
      editingAcceptedTerm = true;
      renderOfferInner();
    });

    document.getElementById('btn-print-offer-summary')?.addEventListener('click', () => {
      window.print();
    });

    document.getElementById('btn-confirm-term-selection')?.addEventListener('click', (e) =>
      withButtonBusy(e.currentTarget, 'Locking Term...', async () => {
        try {
          const buyerNote = (document.getElementById('offer-buyer-note')?.value || buyerNoteDraft || '').trim();
          const res = await apiFetch(`/api/portal/offer/${encodeURIComponent(offer.offerToken)}/select-term`, {
            method: 'POST',
            body: JSON.stringify({ termYears: selectedYears, buyerNote }),
            noAuth: true
          });
          offer.status = res.offer.status;
          offer.selectedTermYears = res.offer.selectedTermYears;
          editingAcceptedTerm = false;
          showToast(`Locked in ${selectedYears}-Year renewal term! Your account team has been notified.`);
          renderOfferInner();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );

    container.querySelectorAll('.offer-claim-bounty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bounty = bounties.find((b) => b.id === btn.dataset.bountyId);
        if (bounty && portalToken) {
          state.activePortalToken = portalToken;
          openSubmitModal(bounty, btn);
        }
      });
    });

    container.querySelectorAll('.offer-view-memo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (portalToken) openClientCreditMemoModal(portalToken, btn.dataset.code, btn);
      });
    });

    document.getElementById('btn-open-portal-from-offer')?.addEventListener('click', () => {
      if (portalToken) setActiveView('portal', portalToken);
    });
  }

  renderOfferInner();
}

async function loadPortalByToken(magicToken) {
  try {
    state.portalPreviewMode = 'member';
    state.activeOfferToken = '';
    updatePortalPreviewToggleBtn();
    setPortalVendorBarMode('account');
    syncDemoTourChips('portal');
    const data = await apiFetch(`/api/portal/${encodeURIComponent(magicToken)}`, { noAuth: true });
    state.activePortalData = data;
    renderCustomerPortal(data);
  } catch (err) {
    document.getElementById('portal-content').innerHTML = `<div class="panel-card"><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

function getFriendShareText(workspace, customer) {
  const shareHost = workspace.whiteLabelEnabled && workspace.customDomain ? workspace.customDomain : `${window.location.host}/j/${workspace.slug}`;
  const welcomeAmt = Number(workspace.referralWelcomeCents || 0) > 0 ? ` (${fmtCents(workspace.referralWelcomeCents)} welcome credit)` : '';
  return `Hi! We partner with ${workspace.name} and have a direct peer invite link for you${welcomeAmt}: https://${shareHost}?ref=${customer.memberCode}`;
}

function openCounterCodeModal(instrument, triggerEl) {
  const qrHost = document.getElementById('counter-code-qr');
  document.getElementById('counter-code-value').textContent = instrument.code;
  document.getElementById('counter-code-meta').textContent =
    `${fmtCents(instrument.remainingCents, { exact: true })} available | ${labelOf(instrument.instrumentType)}${instrument.expiresAt ? ` | Expires ${fmtDateShort(instrument.expiresAt)}` : ''}`;
  if (qrHost) {
    qrHost.innerHTML = renderQrMarkup(instrument.code, 180);
  }
  openModal('counter-code-modal', triggerEl);
}

function openUpgradeClaimModal(upgrade, availableCents, triggerEl = document.activeElement) {
  const cost = Number(upgrade.creditCostCents || 0);
  const remainingAfter = Math.max(0, Number(availableCents || 0) - cost);
  document.getElementById('upgrade-claim-id').value = upgrade.id;
  document.getElementById('upgrade-claim-modal-title').textContent = `Confirm: ${upgrade.title}`;
  document.getElementById('upgrade-claim-summary').textContent =
    upgrade.description || `Trade ${fmtCents(cost)} of your earned partner credits for ${upgrade.title}. Your account team will provision it and email confirmation.`;
  const retailVal = Number(upgrade.retailValueCents || 0);
  document.getElementById('upgrade-claim-balance-box').innerHTML = `
    <div class="offer-term-row"><span>Upgrade Credit Cost</span><strong class="mono-num">-${fmtCents(cost)}</strong></div>
    ${retailVal > 0 ? `<div class="offer-term-row"><span>Retail / List Value</span><strong class="mono-num accent-emerald">${fmtCents(retailVal)}</strong></div>` : ''}
    <div class="offer-term-row" style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);"><span>Available Credit Balance</span><strong class="mono-num">${fmtCents(availableCents)} &rarr; ${fmtCents(remainingAfter)}</strong></div>
  `;
  const notesEl = document.getElementById('upgrade-claim-notes');
  if (notesEl) notesEl.value = '';
  openModal('upgrade-claim-modal', triggerEl);
}

function renderCustomerPortal(data, opts = {}) {
  const {
    workspace,
    actorContact = null,
    customer,
    bounties = [],
    submissions = [],
    instruments = [],
    upgradeCatalog = [],
    upgradeClaims = [],
    vocItems = [],
    activeOffers = []
  } = data;
  const container = document.getElementById('portal-content');
  const voice = workspace.voice || {};
  const accent = safeColor(workspace.brandColor);
  const accentFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
  const accentText = isLightHex(accent) ? '#11211B' : accent;
  const ptsLbl = workspace.pointsLabel || 'Renewal Credits';
  const safeLogo = safeImgSrc(workspace.logoUrl);
  const logoHtml = safeLogo
    ? `<img src="${esc(safeLogo)}" alt="${esc(workspace.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
    : `<span class="portal-brand-seal" style="background:${accent};color:${accentFg};">${esc(brandInitials(workspace.name))}</span>`;
  const friendShareText = getFriendShareText(workspace, customer);
  const availableUpgradeCents = Number(customer.availableUpgradeCreditCents ?? customer.creditsEarnedCents ?? 0);
  let selectedNps = null;

  const latestOffer = activeOffers[0] || null;

  const upgradesSectionHtml = upgradeCatalog.length
    ? `<div class="panel-card" style="margin-bottom:20px;">
        <div class="card-head-row">
          <div>
            <span class="micro-label" style="color:${accentText};">TRADE CREDITS FOR PRODUCT UPGRADES ($0 EXTRA SPEND)</span>
            <h3>Redeem Earned Credits for Extra Seats, Usage Packs, Add-Ons &amp; Advisory Hours</h3>
            <p class="muted-text">Available earned credit balance for upgrades: <strong class="mono-num accent-emerald">${fmtCents(availableUpgradeCents)}</strong></p>
          </div>
        </div>
        <div class="upgrade-grid" style="margin-top:12px;">
          ${upgradeCatalog
            .map((u) => {
              const cost = Number(u.creditCostCents || 0);
              const retail = Number(u.retailValueCents || 0);
              const multLabel = retail > 0 && cost > 0 ? `${(retail / cost).toFixed(1).replace(/\.0$/, '')}x credit value` : '';
              const canAfford = availableUpgradeCents >= cost;
              return `<div class="upgrade-card">
                <div>
                  <div class="card-head-row">
                    <span class="status-badge">${esc(labelOf(u.category))}</span>
                    <strong class="mono-num">${fmtCents(cost)} credit</strong>
                  </div>
                  ${retail > 0 ? `<div style="margin-top:6px;"><span class="upgrade-value-pill">${fmtCents(retail)} value${multLabel ? ` &middot; ${multLabel}` : ''}</span></div>` : ''}
                  <h4 style="margin:8px 0 4px;">${esc(u.title)}</h4>
                  <p class="muted-text" style="font-size:13px;margin:0;">${esc(u.description || u.quantityLabel || '')}</p>
                </div>
                <button type="button" class="btn ${canAfford ? 'btn-emerald-soft' : 'btn-outline'} btn-sm btn-full claim-upgrade-btn" data-upgrade-id="${esc(u.id)}" ${canAfford ? '' : 'disabled'}>
                  ${canAfford ? `Trade ${fmtCents(cost)} for This Upgrade` : `Earn ${fmtCents(cost - availableUpgradeCents)} more to unlock`}
                </button>
              </div>`;
            })
            .join('')}
        </div>
        ${
          upgradeClaims.length
            ? `<div style="margin-top:14px;padding-top:12px;border-top:1.5px dashed var(--border);">
                <span class="micro-label">YOUR UPGRADE REQUESTS (${upgradeClaims.length})</span>
                ${upgradeClaims
                  .map(
                    (c) => `<div class="delivery-row" style="margin-top:6px;">
                      <div class="card-head-row">
                        <strong>${esc(c.title || c.upgradeTitle)} (${fmtCents(c.creditCostCents)})</strong>
                        <span class="status-badge ${c.status === 'provisioned' ? 'is-emerald' : c.status === 'declined' ? 'is-danger' : 'is-amber'}">${esc(labelOf(c.status))}</span>
                      </div>
                      ${c.fulfillmentNote ? `<span class="muted-text" style="font-size:12px;">Note: ${esc(c.fulfillmentNote)}</span>` : ''}
                    </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      </div>`
    : '';

  const activitiesSectionHtml = `
    <div class="section-header section-header-split" style="margin-bottom:14px;">
      <h3>A La Carte Earned-Credit Activities</h3>
      ${workspace.freeformEnabled !== false ? `<button type="button" class="btn btn-outline btn-sm" id="btn-open-freeform">+ Submit Custom Contribution</button>` : ''}
    </div>
    <div class="portal-bounties-grid" style="margin-bottom:20px;">
      ${bounties
        .map((b) => {
          const elg = b.eligibility || { available: true };
          const cooldownText = elg.limitReached
            ? 'Completion Limit Reached'
            : elg.cooldownRemainingDays > 0
              ? `Available in ${elg.cooldownRemainingDays}d`
              : '';
          return `
          <article class="panel-card">
            <div class="card-head-row">
              <span class="status-badge" style="background:${accent};color:${accentFg};">${esc(b.rewardLabel)}</span>
              <span class="micro-label">${Number(b.pointsValue || 0)} ${esc(ptsLbl)}</span>
            </div>
            <h4>${esc(b.title)}</h4>
            <p class="muted-text" style="flex:1;">${esc(b.description)}</p>
            ${cooldownText ? `<span class="status-badge is-amber" style="align-self:flex-start;margin-bottom:8px;">${esc(cooldownText)}</span>` : ''}
            <button type="button" class="btn ${elg.available ? 'btn-ink' : 'btn-outline'} btn-full portal-claim-btn" data-bounty-id="${b.id}" ${elg.available ? '' : 'disabled'}>
              ${elg.available ? 'Submit & Earn Credit' : esc(cooldownText)}
            </button>
          </article>`;
        })
        .join('')}
    </div>`;

  const instrumentsSectionHtml = instruments.length
    ? `<div class="panel-card" style="margin-bottom:20px;">
        <h3>Your Tracked Invoice Credit Notes (${instruments.length})</h3>
        <p class="muted-text" style="font-size:12.5px;margin-top:2px;">Share any formal Credit Memo PDF directly with your Accounts Payable or Finance team ahead of renewal.</p>
        <div style="margin-top:10px;">
          ${instruments
            .map((i) => {
              const isActive = i.status === 'issued' || i.status === 'partially_redeemed';
              return `<div class="delivery-row">
                <div class="card-head-row">
                  <div>
                    <strong class="mono-val">${esc(i.code)}</strong>
                    <span class="muted-text" style="margin-left:8px;font-size:12px;">${esc(i.memo || 'Applied to your renewal invoice')}${i.expiresAt ? ` &middot; Exp ${fmtDateShort(i.expiresAt)}` : ''}</span>
                  </div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <span class="status-badge" style="${!isActive ? '' : `background:${accent};color:${accentFg};`}">${esc(labelOf(i.status))} | ${fmtCents(i.remainingCents, { exact: true })} avail</span>
                    <button type="button" class="btn btn-outline btn-sm portal-view-memo-btn" data-code="${esc(i.code)}">View / Print Memo (PDF)</button>
                    ${isActive ? `<button type="button" class="btn btn-outline btn-sm copy-code-btn" data-code="${esc(i.code)}">Copy ID</button>` : ''}
                  </div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>`
    : '';

  const showActivitiesFirst = availableUpgradeCents <= 0;

  container.innerHTML = `
    <div class="portal-hero-banner" data-voice="formal" style="--portal-accent:${accent};">
      <div class="card-head-row">
        <div class="portal-hero-lead" style="display:flex;align-items:flex-start;gap:12px;">
          ${logoHtml}
          <div style="min-width:0;">
            <span class="eyebrow" style="color:${accentText};">${esc(workspace.name)} &middot; ${esc((workspace.clubTitle || voice.clubName || 'Customer Renewal Portal').toUpperCase())}</span>
            <h2>Welcome, ${esc(customer.contactName)}.</h2>
            <span class="muted-text">Account: <strong>${esc(customer.companyName)}</strong>${actorContact ? ` &middot; Signed in as <strong>${esc(actorContact.title || labelOf(actorContact.contactRole))}</strong>` : ''} &middot; Renewal: <strong>${esc(customer.renewalDate ? fmtDateShort(customer.renewalDate) : 'Upcoming')}</strong> &middot; Zero passwords required</span>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span class="status-badge" style="background:${accent};color:${accentFg};border-color:var(--ink);">${fmtCents(customer.creditsEarnedCents)} EARNED</span>
          ${availableUpgradeCents !== Number(customer.creditsEarnedCents || 0) ? `<span class="status-badge">${fmtCents(availableUpgradeCents)} AVAIL TO TRADE</span>` : ''}
        </div>
      </div>

      ${
        latestOffer
          ? `<div class="viral-share-box" style="background:#EFFAF4;border-color:${accent};">
               <div>
                 <span class="micro-label" style="color:${accentText};">ACTIVE RENEWAL OFFER &middot; MULTI-YEAR BENEFITS AVAILABLE</span>
                 <div style="font-weight:700;font-size:15px;margin-top:2px;">${esc(latestOffer.title)} (Up to ${fmtCents(latestOffer.maxDiscountCents)} + Multi-Year Lock-In Discounts)</div>
               </div>
               <button type="button" class="btn btn-brand btn-sm" id="portal-view-offer-btn" data-offer-token="${esc(latestOffer.offerToken)}" style="background:${accent};color:${accentFg};">View Renewal Offer &amp; Multi-Year Options &rarr;</button>
             </div>`
          : ''
      }

      <div>
        <div class="card-head-row" style="margin-bottom:6px;">
          <span class="micro-label">RENEWAL CREDIT TARGET (${fmtCents(customer.renewalTargetCents)} GOAL &middot; ${fmtCents(customer.annualCapCents)} ANNUAL CAP)</span>
          <span class="mono-val">${customer.renewalProgressPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${customer.renewalProgressPct}%;background:${accent};"></div>
        </div>
      </div>

      <div class="viral-share-box">
        <div>
          <span class="micro-label" style="color:#7A4D04;">SHARE A PEER REFERRAL &middot; EARN ACCOUNT CREDITS</span>
          <div class="viral-share-quote">Share your personal peer referral link <code class="mono-chip">${esc(customer.memberCode)}</code> to unlock tracked renewal credits or seat upgrades.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" id="btn-copy-friend-pass">Copy Peer Referral Link</button>
        </div>
      </div>
    </div>

    ${showActivitiesFirst ? activitiesSectionHtml + upgradesSectionHtml : upgradesSectionHtml + instrumentsSectionHtml + activitiesSectionHtml}
    ${showActivitiesFirst ? instrumentsSectionHtml : ''}

    <!-- Embedded Voice of the Customer (VoC) Pulse Widget -->
    <div class="panel-card" style="margin-top:20px;">
      <span class="micro-label" style="color:${accentText};">VOICE OF THE CUSTOMER &middot; DIRECT ROADMAP FEEDBACK</span>
      <h3>How are we doing? Share a Pulse Score or Product Request</h3>
      <p class="muted-text" style="font-size:13px;">Your feedback goes straight to our executive and product team and closes the loop when your request ships.</p>
      <div id="portal-voc-promoter-prompt">
        ${
          opts.showPromoterPrompt && bounties.length
            ? `<div class="voc-promoter-prompt">
                 <div>
                   <strong style="color:var(--emerald);">Thank you for the high score!</strong>
                   <div class="muted-text" style="font-size:12.5px;">Turn that momentum into ${esc(bounties[0].rewardLabel)} off your upcoming renewal in 60 seconds.</div>
                 </div>
                 <button type="button" class="btn btn-emerald btn-sm" id="btn-promoter-claim-now" data-bounty-id="${esc(bounties[0].id)}">Claim ${esc(bounties[0].title)} &rarr;</button>
               </div>`
            : ''
        }
      </div>
      <form id="portal-voc-form" class="auth-form" style="margin-top:10px;">
        <div>
          <label class="micro-label">How likely are you to recommend ${esc(workspace.name)} to a peer? (0 = Not Likely, 10 = Extremely Likely)</label>
          <div class="nps-scale-row" id="portal-nps-scale">
            ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
              .map(
                (n) => `<button type="button" class="nps-btn ${n <= 6 ? 'is-detractor' : n >= 9 ? 'is-promoter' : ''}" data-nps="${n}">${n}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="two-col-inputs">
          <div>
            <label class="micro-label" for="pvoc-theme">Topic / Theme</label>
            <select id="pvoc-theme" class="select-input">
              <option value="product_gap">Product / Feature Request</option>
              <option value="integration">Integrations &amp; API</option>
              <option value="onboarding">Onboarding &amp; Enablement</option>
              <option value="pricing_value">Pricing &amp; Renewal Value</option>
              <option value="support_cs">Support &amp; Account Team</option>
              <option value="praise">Win / Positive Outcome</option>
            </select>
          </div>
          <div>
            <label class="micro-label" for="pvoc-title">Headline</label>
            <input type="text" id="pvoc-title" class="text-input" placeholder="e.g., Add Salesforce bi-directional sync" required />
          </div>
        </div>
        <label class="micro-label" for="pvoc-body">Details (Optional)</label>
        <textarea id="pvoc-body" rows="2" class="text-input" placeholder="Tell us what would make our partnership a 10/10 ahead of renewal..."></textarea>
        <button type="submit" class="btn btn-ink btn-sm" style="align-self:flex-start;">Submit Voice of Customer Feedback</button>
      </form>
      ${
        vocItems.length
          ? `<div style="margin-top:14px;padding-top:10px;border-top:1px dashed var(--border);">
               <span class="micro-label">YOUR SUBMITTED FEEDBACK STATUS (${vocItems.length})</span>
               ${vocItems
                 .slice(0, 4)
                 .map(
                   (v) => `<div class="delivery-row" style="margin-top:6px;">
                     <div class="card-head-row">
                       <strong>${esc(v.title)}</strong>
                       <span class="status-badge ${v.status === 'shipped' ? 'is-emerald' : ''}">${esc(labelOf(v.status))}</span>
                     </div>
                   </div>`
                 )
                 .join('')}
             </div>`
          : ''
      }
    </div>

    <div class="panel-card" style="margin-top:20px;">
      <h3>Account Advocacy History (${submissions.length})</h3>
      ${
        submissions.length
          ? submissions
              .map(
                (s) => `
              <div class="delivery-row">
                <div class="card-head-row">
                  <strong>${esc(s.bountyTitle)}</strong>
                  <span class="status-badge ${s.status === 'approved' ? '' : s.status === 'rejected' ? 'is-danger' : 'is-amber'}" style="${s.status === 'approved' ? `background:${accent};color:${accentFg};` : ''}">${esc(labelOf(s.status))} | ${esc(s.rewardLabel)}</span>
                </div>
                <span class="muted-text">${s.voucherCode ? `Credit Note: ${esc(s.voucherCode)} | ` : ''}Submitted ${esc(s.createdAt.slice(0, 10))}${s.reviewerNote && s.status === 'rejected' ? ` | Note: ${esc(s.reviewerNote)}` : ''}</span>
              </div>`
              )
              .join('')
          : '<p class="muted-text" style="margin-top:8px;">No submissions yet. Pick a partner activity above to start unlocking renewal credits or workspace upgrades.</p>'
      }
      ${workspace.whiteLabelEnabled ? '' : '<p class="muted-text" style="margin-top:12px;font-size:11px;">Powered by SharedTerm</p>'}
    </div>
  `;

  document.getElementById('portal-view-offer-btn')?.addEventListener('click', (e) => {
    const tok = e.currentTarget.dataset.offerToken;
    if (tok) loadOfferByToken(tok);
  });

  document.getElementById('btn-copy-friend-pass')?.addEventListener('click', () => {
    copyText(friendShareText, 'Peer referral invite copied! Paste in any email or Slack message.');
  });

  container.querySelectorAll('.copy-code-btn').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.code, `Copied Credit Note ID ${btn.dataset.code}`));
  });

  container.querySelectorAll('.portal-view-memo-btn').forEach((btn) => {
    btn.addEventListener('click', () => openClientCreditMemoModal(state.activePortalToken, btn.dataset.code, btn));
  });

  container.querySelectorAll('.claim-upgrade-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const upg = upgradeCatalog.find((u) => u.id === btn.dataset.upgradeId);
      if (upg) openUpgradeClaimModal(upg, availableUpgradeCents, btn);
    });
  });

  document.getElementById('btn-promoter-claim-now')?.addEventListener('click', (e) => {
    const b = bounties.find((x) => x.id === e.currentTarget.dataset.bountyId) || bounties[0];
    if (b) openSubmitModal(b, e.currentTarget);
  });

  container.querySelectorAll('#portal-nps-scale .nps-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedNps = Number(btn.dataset.nps);
      container.querySelectorAll('#portal-nps-scale .nps-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.getElementById('portal-voc-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
    const submittedNps = selectedNps;
    await withButtonBusy(submitBtn, 'Sending...', async () => {
      try {
        await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}/voc`, {
          method: 'POST',
          body: JSON.stringify({
            npsScore: submittedNps,
            theme: document.getElementById('pvoc-theme').value,
            title: document.getElementById('pvoc-title').value.trim(),
            body: document.getElementById('pvoc-body').value.trim()
          }),
          noAuth: true
        });
        showToast('Thank you! Your feedback has been routed to our product and CS leadership.');
        const refreshed = await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}`, { noAuth: true });
        state.activePortalData = refreshed;
        renderCustomerPortal(refreshed, { showPromoterPrompt: submittedNps !== null && submittedNps >= 9 });
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const ffBtn = document.getElementById('btn-open-freeform');
  if (ffBtn) {
    ffBtn.addEventListener('click', (e) => {
      openSubmitModal(
        {
          id: 'freeform',
          bountyType: 'freeform',
          title: 'Submit Custom Client Contribution',
          description: `Share a workflow win, executive quote, screenshot, or warm peer introduction with ${workspace.name}.`
        },
        e.currentTarget
      );
    });
  }

  container.querySelectorAll('.portal-claim-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bounty = bounties.find((b) => b.id === btn.dataset.bountyId);
      if (bounty) openSubmitModal(bounty, btn);
    });
  });
}

function renderPendingUploadsPreview() {
  const previewBox = document.getElementById('sub-file-preview');
  if (!previewBox) return;
  if (!state.pendingUploadAssets.length) {
    previewBox.classList.add('hidden');
    previewBox.innerHTML = '';
    return;
  }
  previewBox.classList.remove('hidden');
  previewBox.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;">
    ${state.pendingUploadAssets
      .map(
        (u, idx) => `<div style="display:flex;align-items:center;gap:6px;padding:4px 8px;border:1.5px solid var(--ink);background:var(--paper);">
          <img src="${esc(u.dataUrl)}" alt="${esc(u.fileName)}" style="height:44px;width:44px;object-fit:cover;border:1px solid var(--ink);" />
          <span class="muted-text" style="font-size:11.5px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.fileName)}</span>
          <button type="button" class="btn btn-ghost btn-sm rm-upload-idx" data-idx="${idx}" aria-label="Remove photo">&times;</button>
        </div>`
      )
      .join('')}
  </div>`;
  previewBox.querySelectorAll('.rm-upload-idx').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pendingUploadAssets.splice(Number(btn.dataset.idx), 1);
      renderPendingUploadsPreview();
    });
  });
}

function openSubmitModal(bounty, triggerEl) {
  state.activeSubmitBounty = bounty;
  state.pendingUploadAssets = [];
  document.getElementById('submit-modal-title').textContent = bounty.title;
  document.getElementById('submit-modal-desc').textContent = bounty.instructions || bounty.description || '';

  const fieldsEl = document.getElementById('submit-dynamic-fields');
  let html = '';

  if (bounty.bountyType === 'referral') {
    const shareText =
      state.activePortalData?.workspace && state.activePortalData?.customer
        ? getFriendShareText(state.activePortalData.workspace, state.activePortalData.customer)
        : '';
    const mailSubject = state.activePortalData?.workspace
      ? `Quick intro to ${state.activePortalData.workspace.name}`
      : 'Quick peer introduction';
    html += `
      ${
        shareText
          ? `<div class="viral-share-box" style="margin-bottom:10px;">
               <div>
                 <span class="micro-label" style="color:#7A4D04;">FASTEST WAY: REFER A PEER EXECUTIVE</span>
                 <div style="font-size:12.5px;margin-top:2px;">Copy your personal peer invite link, draft an email intro, or log the warm intro below.</div>
               </div>
               <div style="display:flex;gap:8px;flex-wrap:wrap;">
                 <button type="button" class="btn btn-ink btn-sm" id="modal-copy-friend-pass">Copy Peer Invite</button>
                 <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="mailto:?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(shareText)}">Draft Intro Email</a>
               </div>
             </div>`
          : ''
      }
      <div class="two-col-inputs">
        <div>
          <label class="micro-label" for="sub-pname">Peer Executive Name</label>
          <input type="text" id="sub-pname" class="text-input" required placeholder="Jamie Morgan" />
        </div>
        <div>
          <label class="micro-label" for="sub-pemail">Peer Work Email (or enter Phone below)</label>
          <input type="email" id="sub-pemail" class="text-input" placeholder="jamie@company.com" />
        </div>
      </div>
      <div class="two-col-inputs">
        <div>
          <label class="micro-label" for="sub-pphone">Direct Phone (Optional if Email given)</label>
          <input type="tel" id="sub-pphone" class="text-input" placeholder="(555) 234-5678" />
        </div>
        <div>
          <label class="micro-label" for="sub-pcomp">Company / Department (Optional)</label>
          <input type="text" id="sub-pcomp" class="text-input" placeholder="Northstar Logistics / RevOps" />
        </div>
      </div>
      <label class="micro-label" for="sub-notes">Warm Intro Context</label>
      <textarea id="sub-notes" rows="2" class="text-input" placeholder="Share context on their team, goals, or upcoming renewal timing..."></textarea>
    `;
  } else {
    const isStoryType = bounty.bountyType === 'case_study' || bounty.bountyType === 'public_review';
    html += `
      ${
        bounty.bountyType === 'freeform'
          ? `<label class="micro-label" for="sub-ff-title">What are you sharing?</label>
             <input type="text" id="sub-ff-title" class="text-input" placeholder="e.g., Workflow screenshot, ROI win, Peer executive intro" required />
             <label class="micro-label" for="sub-ff-cat">Category</label>
             <select id="sub-ff-cat" class="select-input">
               <option value="photo">Product / Workflow Screenshot</option>
               <option value="unboxing">Case Study / ROI Visual</option>
               <option value="case_study">Quantified Case Study / Win</option>
               <option value="referral_story">Refer a Peer Executive</option>
               <option value="freeform">Other Partner Contribution</option>
             </select>`
          : ''
      }
      ${
        isStoryType
          ? `<div class="two-col-inputs">
               <div>
                 <label class="micro-label" for="sub-author-title">Your Role / Title (Optional)</label>
                 <input type="text" id="sub-author-title" class="text-input" placeholder="e.g., VP RevOps or Director of CS" />
               </div>
               <div>
                 <label class="micro-label" for="sub-metric">Key Result / Metric (Optional)</label>
                 <input type="text" id="sub-metric" class="text-input" placeholder="e.g., Saved 6 hrs/week" />
               </div>
             </div>`
          : ''
      }
      <label class="micro-label" for="sub-notes">Your Outcome, Quote, or Feedback</label>
      <textarea id="sub-notes" rows="3" class="text-input" required placeholder="Share your workflow result, ROI metric, or product feedback..."></textarea>
      <label class="micro-label" for="sub-social-url">LinkedIn Post / G2 Review / Case Study Link (Optional)</label>
      <input type="url" id="sub-social-url" class="text-input" placeholder="https://linkedin.com/... or https://g2.com/..." />
      <label class="micro-label" for="sub-file">Attach Up to 4 Screenshots or Visuals (Optional)</label>
      <input type="file" id="sub-file" class="text-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple />
      <div id="sub-file-preview" class="hidden" style="margin-top:6px;"></div>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-consent" checked />
        <span>Yes, you have permission to feature my quote or visuals on your Proof Wall &amp; brand channels</span>
      </label>
      ${
        bounty.ftcDisclosureRequired
          ? `<label class="checkbox-row">
              <input type="checkbox" id="sub-ftc" required />
              <span>I confirm this review reflects my honest opinion and includes FTC disclosure</span>
            </label>`
          : ''
      }
    `;
  }

  fieldsEl.innerHTML = html;
  const modalCopyBtn = document.getElementById('modal-copy-friend-pass');
  if (modalCopyBtn && state.activePortalData?.workspace && state.activePortalData?.customer) {
    const shareText = getFriendShareText(state.activePortalData.workspace, state.activePortalData.customer);
    modalCopyBtn.addEventListener('click', () => copyText(shareText, 'Peer referral invite copied!'));
  }

  const fileInput = document.getElementById('sub-file');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const f of files) {
        if (state.pendingUploadAssets.length >= 4) {
          showToast('Up to 4 photos allowed per submission.', true);
          break;
        }
        try {
          const compressed = await compressImageToDataUrl(f);
          state.pendingUploadAssets.push({ dataUrl: compressed, fileName: f.name });
        } catch (err) {
          showToast(err.message, true);
        }
      }
      fileInput.value = '';
      renderPendingUploadsPreview();
    });
  }

  openModal('submit-modal', triggerEl);
}

async function handlePortalSubmission(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');
  const bounty = state.activeSubmitBounty;
  if (!bounty || !state.activePortalToken) return;

  const payload = {};
  if (bounty.bountyType === 'referral') {
    payload.prospectName = document.getElementById('sub-pname').value.trim();
    payload.prospectEmail = document.getElementById('sub-pemail').value.trim();
    payload.prospectPhone = document.getElementById('sub-pphone')?.value.trim() || '';
    payload.prospectCompany = document.getElementById('sub-pcomp').value.trim();
    payload.context = document.getElementById('sub-notes').value.trim();
  } else {
    payload.notes = document.getElementById('sub-notes').value.trim();
    payload.outcome = payload.notes;
    payload.socialUrl = document.getElementById('sub-social-url')?.value.trim() || '';
    const authorTitle = document.getElementById('sub-author-title')?.value.trim();
    const metric = document.getElementById('sub-metric')?.value.trim();
    if (authorTitle) payload.authorTitle = authorTitle;
    if (metric) payload.metric = metric;
  }

  const firstUpload = state.pendingUploadAssets[0] || null;
  const body = {
    bountyId: bounty.id,
    freeformTitle: document.getElementById('sub-ff-title')?.value.trim() || undefined,
    assetCategory: document.getElementById('sub-ff-cat')?.value || undefined,
    assetDataUrl: firstUpload?.dataUrl || undefined,
    assetFileName: firstUpload?.fileName || undefined,
    assetUploads: state.pendingUploadAssets.length ? state.pendingUploadAssets : undefined,
    externalUrl: payload.socialUrl || undefined,
    assetCaption: payload.notes || payload.context || '',
    publishConsent: Boolean(document.getElementById('sub-consent')?.checked),
    usageRightsGranted: Boolean(document.getElementById('sub-consent')?.checked),
    ftcDisclosed: Boolean(document.getElementById('sub-ftc')?.checked),
    payload
  };

  await withButtonBusy(submitBtn, 'Submitting...', async () => {
    try {
      const res = await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}/submissions`, {
        method: 'POST',
        body: JSON.stringify(body),
        noAuth: true
      });
      form.reset();
      state.pendingUploadAssets = [];
      closeModal('submit-modal');
      showToast(res.autoFulfilled ? 'Earned credit approved and tracked Credit Note issued!' : 'Submitted! Your account team will review and issue your Credit Note shortly.');
      if (state.activeOfferToken) {
        loadOfferByToken(state.activeOfferToken);
      } else {
        loadPortalByToken(state.activePortalToken);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 5: COUNTER LOOKUP, LEDGER, ALERTS, TRIAGE & ASSET VAULT ====================
function syncIssueInstrumentForm() {
  const type = document.getElementById('inst-type')?.value;
  const pctWrap = document.getElementById('inst-pct-wrap');
  if (pctWrap) pctWrap.classList.toggle('hidden', type === 'credit_note');
}

function showUndoBanner(code, text) {
  state.lastRedeemedCode = code;
  state.lastRedeemedText = text;
  const banner = document.getElementById('undo-redemption-banner');
  const txt = document.getElementById('undo-redemption-text');
  if (banner && txt) {
    txt.textContent = text;
    banner.classList.remove('hidden');
  }
}

function hideUndoBanner() {
  state.lastRedeemedCode = '';
  state.lastRedeemedText = '';
  const banner = document.getElementById('undo-redemption-banner');
  if (banner) banner.classList.add('hidden');
}

async function lookupCodeForCounter(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  const previewBox = document.getElementById('redeem-preview-box');
  if (!code) return;
  previewBox.classList.remove('hidden');
  previewBox.innerHTML = '<div class="redeem-preview-card"><p class="muted-text">Looking up code...</p></div>';

  try {
    const data = await apiFetch(`/api/instruments/${encodeURIComponent(code)}`);
    state.lookedUpInstrument = data;
    renderCounterRedeemPreview(data);
  } catch (err) {
    state.lookedUpInstrument = null;
    if (err.code === 'INSTRUMENT_NOT_FOUND') {
      previewBox.innerHTML = `
        <div class="redeem-preview-card">
          <div class="card-head-row">
            <strong class="mono-val">${esc(code)}</strong>
            <span class="status-badge is-amber">NOT IN INSTRUMENT LEDGER</span>
          </div>
          <p class="muted-text" style="font-size:13px;margin:6px 0 10px;">This code is not a tracked Shopify code or Credit Note. If it is a legacy submission voucher, you can redeem it below.</p>
          <div class="panel-actions">
            <button type="button" class="btn btn-ink btn-sm" id="btn-redeem-legacy-voucher" data-code="${esc(code)}">Redeem Legacy Voucher</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-dismiss-preview">Close</button>
          </div>
        </div>`;
      document.getElementById('btn-dismiss-preview').addEventListener('click', () => previewBox.classList.add('hidden'));
      document.getElementById('btn-redeem-legacy-voucher').addEventListener('click', async (e) => {
        await withButtonBusy(e.currentTarget, 'Redeeming...', async () => {
          try {
            await apiFetch('/api/submissions/redeem-voucher', {
              method: 'POST',
              body: JSON.stringify({ voucherCode: code })
            });
            previewBox.classList.add('hidden');
            document.getElementById('voucher-redeem-code').value = '';
            showToast(`Voucher ${code} redeemed cleanly.`);
            loadVerifyView();
          } catch (e2) {
            showToast(e2.message, true);
          }
        });
      });
      return;
    }
    previewBox.innerHTML = `<div class="redeem-preview-card"><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

function renderCounterRedeemPreview(data) {
  const { instrument: inst, customer, isExpired, daysUntilExpiry } = data;
  const previewBox = document.getElementById('redeem-preview-box');
  const isRedeemable = !isExpired && (inst.status === 'issued' || inst.status === 'partially_redeemed');
  const isCreditNote = inst.instrumentType === 'credit_note';
  const expWarning = isExpired
    ? 'EXPIRED'
    : daysUntilExpiry !== null && daysUntilExpiry <= 14
      ? `Expires in ${daysUntilExpiry}d (${fmtDateShort(inst.expiresAt)})`
      : inst.expiresAt
        ? `Expires ${fmtDateShort(inst.expiresAt)}`
        : 'No expiry set';
  const history = Array.isArray(inst.redemptionHistory) ? inst.redemptionHistory : [];
  const canUndo = inst.status === 'redeemed' || inst.status === 'partially_redeemed';

  previewBox.classList.remove('hidden');
  previewBox.innerHTML = `
    <div class="redeem-preview-card">
      <div class="card-head-row">
        <div>
          <strong class="mono-val" style="font-size:18px;">${esc(inst.code)}</strong>
          <span class="muted-text" style="margin-left:8px;font-size:13px;">${esc(labelOf(inst.instrumentType))}</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span class="status-badge ${isRedeemable ? 'is-emerald' : 'is-danger'}">${esc(isExpired ? 'Expired' : labelOf(inst.status))}</span>
          <span class="status-badge ${isExpired || (daysUntilExpiry !== null && daysUntilExpiry <= 14) ? 'is-amber' : ''}">${esc(expWarning)}</span>
        </div>
      </div>

      <div class="roi-breakdown-grid" style="margin:10px 0;">
        <div class="roi-stat">
          <span class="roi-stat-label">Member</span>
          <strong>${esc(customer ? `${customer.contactName} (${customer.tier || 'Regular'})` : inst.customerName || 'Club Member')}</strong>
        </div>
        <div class="roi-stat">
          <span class="roi-stat-label">Remaining Balance</span>
          <strong class="mono-num accent-emerald">${fmtCents(inst.remainingCents, { exact: true })} / ${fmtCents(inst.amountCents, { exact: true })}</strong>
        </div>
      </div>
      ${inst.memo ? `<p class="muted-text" style="font-size:12.5px;margin:0 0 10px;">Note: ${esc(inst.memo)}</p>` : ''}

      ${
        isRedeemable
          ? `<form id="confirm-redeem-form" class="auth-form" style="margin-top:8px;">
               <div class="two-col-inputs">
                 <div>
                   <label class="micro-label" for="confirm-redeem-partial">${isCreditNote ? 'Partial Amount ($ optional, blank = full)' : 'Redemption Amount'}</label>
                   <input type="number" id="confirm-redeem-partial" class="text-input" min="0.01" max="${(Number(inst.remainingCents || 0) / 100).toFixed(2)}" step="0.01" placeholder="${isCreditNote ? 'Leave blank for full balance' : 'Full single-use code'}" ${isCreditNote ? '' : 'disabled'} />
                 </div>
                 <div>
                   <label class="micro-label" for="confirm-redeem-ref">Order / POS / Invoice Ref (Optional)</label>
                   <input type="text" id="confirm-redeem-ref" class="text-input" placeholder="POS-1042 or INV-2026-99" value="${esc(inst.invoiceRef || '')}" />
                 </div>
               </div>
               <div class="panel-actions" style="justify-content:space-between;margin-top:6px;">
                 <button type="submit" class="btn btn-emerald">Confirm &amp; Redeem ${fmtCents(inst.remainingCents, { exact: true })}</button>
                 <button type="button" class="btn btn-ghost btn-sm" id="btn-dismiss-preview">Cancel</button>
               </div>
             </form>`
          : `<div class="panel-actions" style="margin-top:8px;">
               ${canUndo ? `<button type="button" class="btn btn-outline btn-sm" id="btn-preview-undo" data-code="${esc(inst.code)}">Undo Last Redemption</button>` : ''}
               <button type="button" class="btn btn-ghost btn-sm" id="btn-dismiss-preview">Close</button>
             </div>`
      }

      ${
        history.length
          ? `<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);font-size:12px;">
               <span class="micro-label">REDEMPTION HISTORY (${history.length})</span>
               ${history
                 .slice(-4)
                 .map((h) => `<div class="muted-text">${fmtTimestamp(h.redeemedAt)}: ${fmtCents(h.amountCents, { exact: true })}${h.orderRef || h.invoiceRef ? ` (Ref: ${esc(h.orderRef || h.invoiceRef)})` : ''}</div>`)
                 .join('')}
             </div>`
          : ''
      }
    </div>
  `;

  const dismissBtn = document.getElementById('btn-dismiss-preview');
  if (dismissBtn) dismissBtn.addEventListener('click', () => previewBox.classList.add('hidden'));

  const previewUndoBtn = document.getElementById('btn-preview-undo');
  if (previewUndoBtn) {
    previewUndoBtn.addEventListener('click', () => handleUndoRedemption(previewUndoBtn.dataset.code, previewUndoBtn));
  }

  const confirmForm = document.getElementById('confirm-redeem-form');
  if (confirmForm) {
    confirmForm.addEventListener('submit', async (evt) => {
      evt.preventDefault();
      const submitBtn = confirmForm.querySelector('button[type="submit"]');
      const partialRaw = document.getElementById('confirm-redeem-partial').value.trim();
      const ref = document.getElementById('confirm-redeem-ref').value.trim();
      await withButtonBusy(submitBtn, 'Redeeming...', async () => {
        try {
          const res = await apiFetch(`/api/instruments/${encodeURIComponent(inst.code)}/redeem`, {
            method: 'POST',
            body: JSON.stringify({
              amountDollars: partialRaw ? Number(partialRaw) : undefined,
              orderRef: ref,
              invoiceRef: ref
            })
          });
          previewBox.classList.add('hidden');
          document.getElementById('voucher-redeem-code').value = '';
          const msg = `Redeemed ${inst.code} (${labelOf(res.instrument.status)}, ${fmtCents(res.instrument.remainingCents, { exact: true })} remaining).`;
          showToast(msg);
          showUndoBanner(inst.code, `${msg} Clicked by mistake?`);
          loadVerifyView();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }
}

async function handleUndoRedemption(code, triggerBtn) {
  if (!code) return;
  await withButtonBusy(triggerBtn, 'Restoring...', async () => {
    try {
      const res = await apiFetch(`/api/instruments/${encodeURIComponent(code)}/undo`, {
        method: 'POST',
        body: '{}'
      });
      hideUndoBanner();
      document.getElementById('redeem-preview-box').classList.add('hidden');
      showToast(`Restored ${code} (${fmtCents(res.instrument.remainingCents, { exact: true })} available again).`);
      loadVerifyView();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 5: EMBEDDED VOICE OF THE CUSTOMER (VOC) HUB ====================
async function loadVocView() {
  syncAuthGates();
  if (!state.user) return;
  try {
    const [vocData, custData] = await Promise.all([
      apiFetch('/api/voc'),
      state.customers.length ? Promise.resolve({ customers: state.customers }) : apiFetch('/api/customers')
    ]);
    state.vocItems = vocData.items || [];
    state.vocSummary = vocData.summary || null;
    if (custData?.customers) state.customers = custData.customers;

    const custSel = document.getElementById('voc-customer');
    if (custSel) {
      custSel.innerHTML = state.customers
        .map((c) => `<option value="${c.id}">${esc(c.companyName)} (${esc(c.contactName)})</option>`)
        .join('');
    }
    renderVocHub();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderVocHub() {
  const s = state.vocSummary || { totalCount: 0, npsScore: null, promoters: 0, passives: 0, detractors: 0, atRiskArrCents: 0, byTheme: [] };
  const riskPill = document.getElementById('nav-voc-risk-pill');
  if (riskPill) {
    const openDetractors = (state.vocItems || []).filter((i) => i.sentiment === 'detractor' && i.status !== 'shipped' && i.status !== 'closed').length;
    riskPill.textContent = String(openDetractors);
    riskPill.classList.toggle('hidden', openDetractors <= 0);
  }
  const kpiEl = document.getElementById('voc-kpi-strip');
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="kpi-box"><span class="micro-label">LIVE ACCOUNT NPS</span><strong class="mono-num ${s.npsScore !== null && s.npsScore >= 30 ? 'accent-emerald' : ''}">${s.npsScore !== null ? s.npsScore : 'N/A'}</strong></div>
      <div class="kpi-box"><span class="micro-label">PROMOTERS / PASSIVES / DETRACTORS</span><strong class="mono-num">${s.promoters} / ${s.passives} / ${s.detractors}</strong></div>
      <div class="kpi-box"><span class="micro-label">AT-RISK ARR (DETRACTORS)</span><strong class="mono-num" style="color:${s.atRiskArrCents > 0 ? 'var(--danger)' : 'var(--ink)'};">${fmtCents(s.atRiskArrCents)}</strong></div>
      <div class="kpi-box"><span class="micro-label">TOTAL VOC SIGNALS</span><strong class="mono-num">${s.totalCount ?? state.vocItems.length}</strong></div>
    `;
  }

  const themesEl = document.getElementById('voc-themes-table');
  if (themesEl) {
    const themes = s.byTheme || [];
    themesEl.innerHTML = themes.length
      ? themes
          .map(
            (t) => `<div class="voc-theme-row">
              <div>
                <strong>${esc(t.label)}</strong>
                <div class="muted-text" style="font-size:12px;">${t.count} signal${t.count === 1 ? '' : 's'} across ${t.accountCount || 1} account${(t.accountCount || 1) === 1 ? '' : 's'}</div>
              </div>
              <strong class="mono-num accent-emerald">${fmtCents(t.totalArrCents || 0)} ARR</strong>
            </div>`
          )
          .join('')
      : '<p class="muted-text">No VoC signals captured yet. Submissions from Client Portals or QBR notes appear here ranked by ARR.</p>';
  }

  const listEl = document.getElementById('voc-items-list');
  if (!listEl) return;
  const sentFilter = document.getElementById('voc-filter-sentiment')?.value || 'all';
  const statusFilter = document.getElementById('voc-filter-status')?.value || 'all';
  const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');

  const filtered = state.vocItems.filter((item) => {
    if (sentFilter !== 'all' && item.sentiment !== sentFilter) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    return true;
  });

  if (!filtered.length) {
    listEl.innerHTML = '<p class="muted-text">No Voice of Customer entries match this filter.</p>';
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (v) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <div>
            <strong>${esc(v.title)}</strong>
            <span class="muted-text" style="margin-left:8px;font-size:12px;">${esc(v.customerCompany || 'Account')} (${esc(v.contactName || 'Contact')}) &middot; ${fmtCents(v.customerAcvCents || v.arrImpactCents || 0)} ARR</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${v.npsScore !== null && v.npsScore !== undefined ? `<span class="status-badge voc-badge-${esc(v.sentiment)}">NPS ${v.npsScore}/10</span>` : `<span class="status-badge voc-badge-${esc(v.sentiment)}">${esc(labelOf(v.sentiment))}</span>`}
            <span class="status-badge">${esc(labelOf(v.theme))}</span>
          </div>
        </div>
        ${v.body ? `<p class="muted-text" style="margin:6px 0;font-size:13.5px;">"${esc(v.body)}"</p>` : ''}
        <div class="card-head-row" style="margin-top:6px;">
          <span class="micro-label">${fmtDateShort(v.createdAt)}</span>
          ${
            canManage
              ? `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                   <select class="select-input voc-stage-select" data-id="${v.id}" style="padding:4px 8px;font-size:12px;">
                     ${['new', 'under_review', 'planned', 'shipped', 'closed'].map((st) => `<option value="${st}" ${v.status === st ? 'selected' : ''}>${esc(labelOf(st))}</option>`).join('')}
                   </select>
                   ${
                     v.status !== 'shipped'
                       ? `<button type="button" class="btn btn-emerald btn-sm voc-notify-shipped-btn" data-id="${v.id}">Ship &amp; Notify Client</button>`
                       : `<span class="status-badge is-emerald">Shipped</span>`
                   }
                 </div>`
              : `<span class="status-badge">${esc(labelOf(v.status))}</span>`
          }
        </div>
      </div>`
    )
    .join('');

  listEl.querySelectorAll('.voc-stage-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await apiFetch(`/api/voc/${sel.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value })
        });
        showToast(`Updated roadmap stage to ${labelOf(sel.value)}.`);
        loadVocView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  listEl.querySelectorAll('.voc-notify-shipped-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Notifying...', async () => {
        try {
          await apiFetch(`/api/voc/${btn.dataset.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'shipped', notifyCustomerShipped: true })
          });
          showToast('Marked Shipped and emailed closed-loop update to the customer!');
          loadVocView();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });
}

// ==================== RENEWAL OFFERS, UPGRADE QUEUE & PRINTABLE AP/AR CREDIT MEMO ====================
function openRenewalOfferModal(preselectCustomerId = '', triggerEl = document.activeElement) {
  const sel = document.getElementById('offer-customer');
  if (sel && state.customers.length) {
    sel.innerHTML = state.customers
      .map((c) => `<option value="${c.id}">${esc(c.companyName)} (${esc(c.contactName)} | ${fmtCents(c.acvCents)})</option>`)
      .join('');
    if (preselectCustomerId) sel.value = preselectCustomerId;
    const picked = state.customers.find((c) => c.id === sel.value) || state.customers[0];
    if (picked) {
      document.getElementById('offer-contract-val').value = Math.round((picked.acvCents || 2400000) / 100);
      document.getElementById('offer-max-disc').value = Math.round((picked.renewalTargetCents || 240000) / 100);
      document.getElementById('offer-renewal-date').value = picked.renewalDate || '';
      document.getElementById('offer-title').value = `${picked.companyName} Earned Renewal Offer`;
    }
  }
  openModal('renewal-offer-modal', triggerEl);
}

function renderRenewalOffers() {
  const el = document.getElementById('renewal-offers-list');
  if (!el) return;
  if (!state.offers.length) {
    el.innerHTML = '<p class="muted-text">No active renewal offers yet. Click "+ Create Renewal Offer" to send a personalized 1-click offer with 1/2/3-year term options.</p>';
    return;
  }
  el.innerHTML = state.offers
    .slice(0, 12)
    .map(
      (o) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <div>
            <div class="micro-label" style="margin-bottom:2px;">${esc(o.customerCompany)}</div>
            <strong>${esc(o.title)}</strong>
            <div class="muted-text" style="font-size:12px;">ACV ${fmtCents(o.contractValueCents)} &middot; Max Credit ${fmtCents(o.maxDiscountCents)} &middot; Selected Term: <strong>${o.selectedTermYears || 1}-Year</strong>${o.viewedAt ? ` &middot; Viewed ${fmtDateShort(o.viewedAt)}` : ''}</div>
          </div>
          <span class="status-badge ${o.status === 'accepted' ? 'is-emerald' : 'is-amber'}">${esc(labelOf(o.status))}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <button type="button" class="btn btn-ink btn-sm preview-offer-btn" data-token="${esc(o.offerToken)}">Preview Offer Page</button>
          <button type="button" class="btn btn-outline btn-sm copy-offer-url-btn" data-url="${esc(o.offerUrl || `${window.location.origin}/#offer/${o.offerToken}`)}">Copy 1-Click Offer Link</button>
        </div>
      </div>`
    )
    .join('');

  el.querySelectorAll('.preview-offer-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
      loadOfferByToken(btn.dataset.token);
    });
  });

  el.querySelectorAll('.copy-offer-url-btn').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.url, 'Copied 1-click Renewal Offer link!'));
  });
}

function renderUpgradeClaimsQueue() {
  const el = document.getElementById('upgrade-claims-queue');
  if (!el) return;
  const canManage = ['owner', 'manager', 'finance'].includes(state.user?.workspaceRole || 'owner');
  if (!state.upgradeClaims.length) {
    el.innerHTML = '<p class="muted-text">No non-tangible upgrade requests yet. When accounts trade earned credits for seats, usage packs, or add-ons, they appear here for provisioning.</p>';
    return;
  }
  el.innerHTML = state.upgradeClaims
    .slice(0, 12)
    .map(
      (u) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <div>
            <strong>${esc(u.customerCompany)} &middot; ${esc(u.title || u.upgradeTitle)}</strong>
            <div class="muted-text" style="font-size:12px;">${esc(labelOf(u.category || u.upgradeCategory))} | ${fmtCents(u.creditCostCents)} earned credit${u.fulfillmentNote ? ` | Note: ${esc(u.fulfillmentNote)}` : ''}</div>
          </div>
          <span class="status-badge ${u.status === 'provisioned' ? 'is-emerald' : u.status === 'declined' ? 'is-danger' : 'is-amber'}">${esc(labelOf(u.status))}</span>
        </div>
        ${
          canManage && u.status === 'requested'
            ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                 <button type="button" class="btn btn-emerald btn-sm provision-upgrade-btn" data-id="${u.id}">Mark Provisioned &amp; Email Client</button>
                 <button type="button" class="btn btn-danger-outline btn-sm cancel-upgrade-btn" data-id="${u.id}">Decline</button>
               </div>`
            : ''
        }
      </div>`
    )
    .join('');

  el.querySelectorAll('.provision-upgrade-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Provisioning...', async () => {
        try {
          await apiFetch(`/api/offers/upgrades/${btn.dataset.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'provisioned' })
          });
          showToast('Upgrade marked provisioned and confirmation emailed to client.');
          loadVerifyView();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });

  el.querySelectorAll('.cancel-upgrade-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/offers/upgrades/${btn.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'declined' })
        });
        showToast('Upgrade request declined and credit returned to account balance.');
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function renderCreditMemoMarkup(m) {
  const issuerName = m.issuer?.workspaceName || state.workspace?.name || 'Issuer';
  const acct = m.account || { companyName: 'Account', contactName: '', contactEmail: '', renewalDate: 'TBD', financeContacts: [] };
  const safeLogo = safeImgSrc(m.issuer?.logoUrl);
  return `
    <div class="credit-memo-header">
      <div>
        ${safeLogo ? `<img src="${esc(safeLogo)}" alt="${esc(issuerName)}" style="height:34px;max-width:140px;object-fit:contain;margin-bottom:6px;display:block;" />` : ''}
        <h3 style="margin:0;">CREDIT MEMORANDUM</h3>
        <div class="muted-text" style="font-size:13px;">Issued by <strong>${esc(issuerName)}</strong></div>
      </div>
      <div style="text-align:right;">
        <div class="mono-val" style="font-size:18px;font-weight:800;">${esc(m.memoNumber)}</div>
        <div class="muted-text" style="font-size:12px;">Issued: ${fmtDateShort(m.issuedAt)}</div>
        ${m.expiresAt ? `<div class="muted-text" style="font-size:12px;">Valid Until: ${fmtDateShort(m.expiresAt)}</div>` : ''}
      </div>
    </div>

    <div class="two-col-inputs" style="margin-bottom:14px;">
      <div>
        <span class="micro-label">BILL TO / ACCOUNT</span>
        <div><strong>${esc(acct.companyName)}</strong></div>
        <div style="font-size:13px;">${esc(acct.contactName)} (${esc(acct.contactEmail)})</div>
        ${acct.financeContacts?.length ? `<div class="muted-text" style="font-size:12px;">Finance/AP CC: ${acct.financeContacts.map((f) => esc(f.email)).join(', ')}</div>` : ''}
      </div>
      <div>
        <span class="micro-label">ACCOUNTING REFERENCE</span>
        <div style="font-size:13px;">Invoice / PO Ref: <strong>${esc(m.invoiceRef || 'Next Renewal Invoice')}</strong></div>
        <div style="font-size:13px;">Contract Renewal Date: <strong>${esc(acct.renewalDate ? fmtDateShort(acct.renewalDate) : 'TBD')}</strong></div>
        <div style="font-size:13px;">Status: <strong>${esc(labelOf(m.status))}</strong></div>
      </div>
    </div>

    <table class="credit-memo-table">
      <thead>
        <tr>
          <th>Description</th>
          <th>Original Credit</th>
          <th>Applied to Date</th>
          <th>Open Balance</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${esc(m.notes || m.activity?.title || m.activity?.bountyTitle || 'Earned Customer Advocacy Renewal Credit')}</td>
          <td class="mono-num">${fmtCents(m.amountCents, { exact: true })}</td>
          <td class="mono-num">${fmtCents(m.redeemedCents, { exact: true })}</td>
          <td class="mono-num"><strong>${fmtCents(m.remainingCents, { exact: true })}</strong></td>
        </tr>
      </tbody>
    </table>

    ${
      m.redemptionHistory?.length
        ? `<div style="margin-top:10px;">
             <span class="micro-label">APPLICATION HISTORY</span>
             ${m.redemptionHistory
               .map(
                 (h) => `<div style="font-size:12px;margin-top:4px;">${fmtDateShort(h.redeemedAt)}: Applied ${fmtCents(h.amountCents, { exact: true })} (Ref: ${esc(h.invoiceRef || 'Invoice')})</div>`
               )
               .join('')}
           </div>`
        : ''
    }
    <p class="muted-text" style="font-size:11.5px;margin-top:16px;border-top:1px dashed #D3CBC0;padding-top:10px;">
      Reference <strong>${esc(m.memoNumber)}</strong> on your renewal remittance or AP ledger. Non-transferable earned credit issued under ${esc(issuerName)} customer advocacy terms.${m.issuer?.whiteLabelEnabled ? '' : ' Generated via SharedTerm.'}
    </p>
  `;
}

async function openCreditMemoModal(code, triggerEl = document.activeElement) {
  const area = document.getElementById('credit-memo-print-area');
  openModal('credit-memo-modal', triggerEl);
  area.innerHTML = '<p class="muted-text">Loading AP/AR Credit Memo...</p>';
  try {
    const data = await apiFetch(`/api/instruments/${encodeURIComponent(code)}/memo`);
    state.activeMemoData = data.memo;
    area.innerHTML = renderCreditMemoMarkup(data.memo);
  } catch (err) {
    area.innerHTML = `<p class="muted-text">${esc(err.message)}</p>`;
  }
}

async function openClientCreditMemoModal(magicToken, code, triggerEl = document.activeElement) {
  const area = document.getElementById('credit-memo-print-area');
  openModal('credit-memo-modal', triggerEl);
  area.innerHTML = '<p class="muted-text">Loading formal AP/AR Credit Memo...</p>';
  try {
    const data = await apiFetch(`/api/portal/${encodeURIComponent(magicToken)}/instruments/${encodeURIComponent(code)}/memo`, { noAuth: true });
    state.activeMemoData = data.memo;
    area.innerHTML = renderCreditMemoMarkup(data.memo);
  } catch (err) {
    area.innerHTML = `<p class="muted-text">${esc(err.message)}</p>`;
  }
}

function updateVerifySubtabCounts(unreadAlerts = 0) {
  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(count);
    el.classList.toggle('hidden', count <= 0);
  };
  const pendingSubs = state.submissions.filter((s) => s.status === 'pending').length;
  const openAttention = unreadAlerts + pendingSubs;
  const openUpgrades = state.upgradeClaims.filter((u) => u.status === 'requested').length;
  const offersAndUpgrades = state.offers.length + openUpgrades;
  const openLedger = state.instruments.filter((i) => i.status === 'issued' || i.status === 'partially_redeemed').length;

  setBadge('vtab-count-attention', openAttention);
  setBadge('vtab-count-offers', offersAndUpgrades);
  setBadge('vtab-count-ledger', openLedger);
}

async function loadVerifyView() {
  syncAuthGates();
  if (!state.user) return;
  try {
    const [subData, alertData, instData, custData, offerData] = await Promise.all([
      apiFetch('/api/submissions'),
      apiFetch('/api/alerts'),
      apiFetch('/api/instruments'),
      apiFetch('/api/customers'),
      apiFetch('/api/offers').catch(() => ({ offers: [], upgradeClaims: [] }))
    ]);
    state.submissions = subData.submissions || [];
    state.proofAssets = subData.proofAssets || [];
    state.routingDeliveries = subData.routingDeliveries || [];
    state.roiLedger = subData.roiLedger;
    state.assets = subData.assets || [];
    state.alerts = alertData.alerts || [];
    state.instruments = instData.instruments || [];
    state.customers = custData.customers || [];
    state.offers = offerData.offers || [];
    state.upgradeClaims = offerData.upgradeClaims || [];
    state.selectedSubIds.clear();

    const custSel = document.getElementById('inst-customer');
    custSel.innerHTML = state.customers
      .map((c) => `<option value="${c.id}">${esc(c.companyName)} (${esc(c.contactName)})</option>`)
      .join('');

    updateNavAlertPill(alertData.unreadCount || 0);
    updateVerifySubtabCounts(alertData.unreadCount || 0);
    renderRoiKpis(alertData.metrics);
    renderRenewalOffers();
    renderUpgradeClaimsQueue();
    renderMerchantAlerts(state.alerts, alertData.unreadCount || 0);
    renderInstrumentsLedger();
    renderSubmissionsQueue();
    renderRoutingLog();
    renderCustomerAssetsVault();
    renderProofWall();
    syncIssueInstrumentForm();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderRoiKpis(metrics = {}) {
  const l = state.roiLedger || {};
  document.getElementById('roi-kpi-strip').innerHTML = `
    <div class="kpi-box"><span class="micro-label">OPEN CREDIT EXPOSURE</span><strong class="mono-num" style="color:${metrics.thresholdExceeded ? '#8A5804' : 'var(--ink)'};">${fmtCents(metrics.totalExposureCents || 0, { exact: true })}</strong></div>
    <div class="kpi-box"><span class="micro-label">CREDITS APPLIED</span><strong class="mono-num accent-emerald">${fmtCents(metrics.totalRedeemedCents || 0, { exact: true })}</strong></div>
    <div class="kpi-box"><span class="micro-label">ARR MARGIN PROTECTED</span><strong class="mono-num accent-emerald">${fmtCents(l.cashMarginProtectedCents || 0)}</strong></div>
    <div class="kpi-box"><span class="micro-label">ACTIVE OFFERS &middot; UPGRADES</span><strong class="mono-num">${state.offers.length} ${state.offers.length === 1 ? 'offer' : 'offers'} &middot; ${state.upgradeClaims.length} ${state.upgradeClaims.length === 1 ? 'upgrade' : 'upgrades'}</strong></div>
  `;
}

function renderMerchantAlerts(alerts = state.alerts, unreadCount = null) {
  const unread = unreadCount !== null ? unreadCount : alerts.filter((a) => !a.acknowledged).length;
  document.getElementById('alerts-unread-badge').textContent = `${unread} UNREAD`;
  const el = document.getElementById('merchant-alerts-list');

  const filtered = alerts.filter((a) => {
    if (state.alertUnreadOnly && a.acknowledged) return false;
    if (state.alertFilter === 'action') return a.severity === 'critical' || a.alertType === 'referral_lead' || a.alertType === 'voc_renewal_risk' || a.alertType === 'renewal_term_selected' || a.alertType === 'cap_reached';
    if (state.alertFilter === 'warning') return a.severity === 'warning' || a.severity === 'critical';
    if (state.alertFilter === 'info') return a.severity === 'info';
    return true;
  });

  if (!filtered.length) {
    el.innerHTML = '<p class="muted-text">No alerts match this filter. Alerts fire automatically on VoC renewal risks, multi-year lock-ins, upgrade requests, warm referrals, and exposure spikes.</p>';
    return;
  }

  const visible = filtered.slice(0, state.alertLimit);
  el.innerHTML =
    visible
      .map(
        (a) => `
      <div class="delivery-row" data-alert-row="${a.id}" style="${a.acknowledged ? 'opacity:0.58;' : ''}">
        <div class="card-head-row">
          <strong>${esc(a.title)}</strong>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="micro-label">${fmtTimestamp(a.createdAt)}</span>
            <span class="status-badge ${a.severity === 'critical' ? 'is-danger' : a.severity === 'warning' ? 'is-amber' : 'is-emerald'}">${esc(labelOf(a.severity))}</span>
            ${!a.acknowledged ? `<button type="button" class="btn btn-ghost btn-sm ack-alert-btn" data-id="${a.id}">Acknowledge</button>` : ''}
          </div>
        </div>
        <span class="muted-text">${esc(a.message)}</span>
      </div>`
      )
      .join('') +
    (filtered.length > visible.length
      ? `<button type="button" class="btn btn-outline btn-sm btn-full" id="btn-more-alerts" style="margin-top:8px;">Show More Alerts (${filtered.length - visible.length} remaining)</button>`
      : '');

  el.querySelectorAll('.ack-alert-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/alerts/${btn.dataset.id}/ack`, { method: 'POST' });
        const target = state.alerts.find((x) => x.id === btn.dataset.id);
        if (target) target.acknowledged = true;
        const nextUnread = state.alerts.filter((x) => !x.acknowledged).length;
        updateNavAlertPill(nextUnread);
        renderMerchantAlerts(state.alerts, nextUnread);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const moreBtn = document.getElementById('btn-more-alerts');
  if (moreBtn) {
    moreBtn.addEventListener('click', () => {
      state.alertLimit += 20;
      renderMerchantAlerts(state.alerts);
    });
  }
}

function renderInstrumentsLedger() {
  const el = document.getElementById('instruments-ledger-list');
  const query = (document.getElementById('ledger-search')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('ledger-status-filter')?.value || 'all';
  const canManage = ['owner', 'manager', 'finance'].includes(state.user?.workspaceRole || 'owner');

  const filtered = state.instruments.filter((i) => {
    const matchesQ =
      !query ||
      `${i.code} ${i.customerName || ''} ${i.customerCompany || ''} ${i.invoiceRef || ''} ${i.orderRef || ''} ${i.memo || ''}`
        .toLowerCase()
        .includes(query);
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'open' && (i.status === 'issued' || i.status === 'partially_redeemed')) ||
      (statusFilter === 'redeemed' && i.status === 'redeemed') ||
      (statusFilter === 'revoked' && (i.status === 'revoked' || i.status === 'expired'));
    return matchesQ && matchesStatus;
  });

  const countLbl = document.getElementById('ledger-count-label');
  if (countLbl) countLbl.textContent = `${filtered.length} note${filtered.length === 1 ? '' : 's'}`;

  if (!filtered.length) {
    el.innerHTML = '<p class="muted-text">No matching Credit Notes or account credits.</p>';
    return;
  }

  const visible = filtered.slice(0, state.ledgerLimit);
  el.innerHTML =
    visible
      .map((i) => {
        const isOpen = i.status === 'issued' || i.status === 'partially_redeemed';
        const canUndo = i.status === 'redeemed' || i.status === 'partially_redeemed';
        return `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong class="mono-val">${esc(i.code)}</strong>
          <span class="status-badge ${isOpen ? 'is-emerald' : i.status === 'revoked' ? 'is-danger' : ''}">${esc(labelOf(i.status))} | ${fmtCents(i.remainingCents, { exact: true })} / ${fmtCents(i.amountCents, { exact: true })}</span>
        </div>
        <div class="card-head-row" style="margin-top:4px;">
          <span class="muted-text">${esc(i.customerCompany || i.customerName)} &middot; ${esc(labelOf(i.instrumentType))}${i.invoiceRef ? ` | Ref: ${esc(i.invoiceRef)}` : ''}${i.expiresAt ? ` | Exp ${fmtDateShort(i.expiresAt)}` : ''}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm ledger-memo-btn" data-code="${esc(i.code)}">Printable Memo</button>
            ${isOpen ? `<button type="button" class="btn btn-ink btn-sm prefill-redeem-btn" data-code="${esc(i.code)}">Look Up &amp; Apply</button>` : ''}
            ${canUndo ? `<button type="button" class="btn btn-outline btn-sm ledger-undo-btn" data-code="${esc(i.code)}">Undo</button>` : ''}
            ${isOpen && canManage ? `<button type="button" class="btn btn-danger-outline btn-sm ledger-revoke-btn" data-code="${esc(i.code)}">Revoke</button>` : ''}
          </div>
        </div>
      </div>`;
      })
      .join('') +
    (filtered.length > visible.length
      ? `<button type="button" class="btn btn-outline btn-sm btn-full" id="btn-more-ledger" style="margin-top:8px;">Load More Notes (${filtered.length - visible.length} remaining)</button>`
      : '');

  el.querySelectorAll('.ledger-memo-btn').forEach((btn) => {
    btn.addEventListener('click', () => openCreditMemoModal(btn.dataset.code, btn));
  });

  el.querySelectorAll('.prefill-redeem-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.code;
      document.getElementById('voucher-redeem-code').value = code;
      document.getElementById('counter-redeem-strip').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      lookupCodeForCounter(code);
    });
  });

  el.querySelectorAll('.ledger-undo-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleUndoRedemption(btn.dataset.code, btn));
  });

  el.querySelectorAll('.ledger-revoke-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.code;
      openConfirmModal({
        title: `Revoke ${code}`,
        message: `Cancel ${code}, deactivate it in Shopify if connected, and roll back its remaining credit balance?`,
        confirmLabel: 'Revoke Code',
        triggerEl: btn,
        onConfirm: async () => {
          try {
            await apiFetch(`/api/instruments/${encodeURIComponent(code)}/revoke`, {
              method: 'POST',
              body: JSON.stringify({ reason: 'Revoked from ledger' })
            });
            showToast(`Revoked ${code} and rolled back unredeemed balance.`);
            loadVerifyView();
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    });
  });

  const moreBtn = document.getElementById('btn-more-ledger');
  if (moreBtn) {
    moreBtn.addEventListener('click', () => {
      state.ledgerLimit += 25;
      renderInstrumentsLedger();
    });
  }
}

function syncBulkApproveBar(pendingIds) {
  const bar = document.getElementById('bulk-approve-bar');
  const selectAll = document.getElementById('sub-select-all');
  const bulkBtn = document.getElementById('btn-bulk-approve');
  if (!bar) return;
  const show = state.activeSubTab === 'pending' && pendingIds.length > 0;
  bar.classList.toggle('hidden', !show);
  if (!show) return;
  const count = state.selectedSubIds.size;
  bulkBtn.textContent = `Approve Selected (${count})`;
  bulkBtn.disabled = count === 0;
  selectAll.checked = pendingIds.length > 0 && pendingIds.every((id) => state.selectedSubIds.has(id));
}

function renderSubmissionsQueue() {
  const el = document.getElementById('submissions-queue-list');
  const pendingSubs = state.submissions.filter((s) => s.status === 'pending');
  const approvedSubs = state.submissions.filter((s) => s.status === 'approved');
  const rejectedSubs = state.submissions.filter((s) => s.status === 'rejected');

  document.getElementById('sub-count-pending').textContent = String(pendingSubs.length);
  document.getElementById('sub-count-approved').textContent = String(approvedSubs.length);
  document.getElementById('sub-count-rejected').textContent = String(rejectedSubs.length);

  const list = state.activeSubTab === 'approved' ? approvedSubs : state.activeSubTab === 'rejected' ? rejectedSubs : pendingSubs;
  syncBulkApproveBar(pendingSubs.map((s) => s.id));

  if (!list.length) {
    el.innerHTML = `<p class="muted-text">No ${esc(state.activeSubTab)} submissions right now.</p>`;
    return;
  }

  el.innerHTML = list
    .map((s) => {
      const p = s.payload || {};
      const proofSnippet = p.prospectName
        ? `Referred: ${p.prospectName} (${p.prospectEmail || ''}${p.prospectPhone ? `, ${p.prospectPhone}` : ''})${p.context ? ` - "${p.context}"` : ''}`
        : p.notes || p.outcome || s.distilledSummary?.quote || s.distilledSummary?.summary || '';
      const attachments = Array.isArray(s.attachments) ? s.attachments : [];
      const thumbsHtml = attachments
        .filter((a) => a.hasImage && a.imageUrl)
        .map(
          (a) =>
            `<img data-auth-src="${esc(a.imageUrl)}" alt="${esc(a.title || 'Submitted asset')}" class="thumb-zoom hidden" data-zoom-src="${esc(a.imageUrl)}" data-zoom-title="${esc(a.title || s.bountyTitle)}" data-zoom-caption="${esc(a.caption || proofSnippet)}" data-zoom-file="${esc(a.fileName || 'submission.jpg')}" style="max-height:86px;width:auto;object-fit:contain;border:1.5px solid var(--ink);margin-top:4px;margin-right:6px;" />`
        )
        .join('');
      const isChecked = state.selectedSubIds.has(s.id);
      return `
      <div class="delivery-row">
        <div class="card-head-row">
          <div style="display:flex;gap:8px;align-items:center;">
            ${s.status === 'pending' ? `<input type="checkbox" class="sub-select-cb" data-id="${s.id}" ${isChecked ? 'checked' : ''} aria-label="Select submission" />` : ''}
            <strong>${esc(s.customerContact)} (${esc(s.customerCompany)}) - ${esc(s.bountyTitle)}</strong>
          </div>
          <span class="status-badge ${s.status === 'approved' ? 'is-emerald' : s.status === 'rejected' ? 'is-danger' : 'is-amber'}">${esc(labelOf(s.status))}</span>
        </div>
        <p class="muted-text" style="margin:4px 0;">${esc(s.rewardLabel)}${s.voucherCode ? ` | Code: ${esc(s.voucherCode)}` : ''} | ${fmtTimestamp(s.createdAt)}</p>
        ${proofSnippet ? `<div style="font-size:13px;padding:8px 10px;background:var(--white);border:1px solid var(--border);border-radius:4px;">"${esc(proofSnippet.slice(0, 260))}"</div>` : ''}
        ${thumbsHtml ? `<div style="display:flex;flex-wrap:wrap;margin-top:4px;">${thumbsHtml}</div>` : ''}
        ${s.reviewerNote && s.status === 'rejected' ? `<div class="muted-text" style="font-size:12px;margin-top:4px;">Decline note: ${esc(s.reviewerNote)}</div>` : ''}
        ${
          s.status === 'pending'
            ? `<div class="panel-actions" style="margin-top:6px;">
                <button type="button" class="btn btn-emerald btn-sm sub-approve-btn" data-id="${s.id}">1-Click Approve &amp; Issue</button>
                <button type="button" class="btn btn-danger-outline btn-sm sub-reject-btn" data-id="${s.id}">Decline</button>
              </div>`
            : ''
        }
      </div>`;
    })
    .join('');

  hydrateAuthImages(el);
  el.querySelectorAll('.thumb-zoom').forEach((img) => {
    img.addEventListener('click', () =>
      openLightboxModal({
        title: img.dataset.zoomTitle,
        caption: img.dataset.zoomCaption,
        imageUrl: img.dataset.zoomSrc,
        fileName: img.dataset.zoomFile,
        triggerEl: img
      })
    );
  });

  el.querySelectorAll('.sub-select-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedSubIds.add(cb.dataset.id);
      else state.selectedSubIds.delete(cb.dataset.id);
      syncBulkApproveBar(pendingSubs.map((s) => s.id));
    });
  });

  el.querySelectorAll('.sub-approve-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Approving...', async () => {
        try {
          const res = await apiFetch(`/api/submissions/${btn.dataset.id}/approve`, { method: 'POST', body: '{}' });
          showToast(
            res.payoutStatus === 'capped'
              ? 'Approved! Member reached annual credit cap so no extra cash code was issued.'
              : 'Approved and tracked reward code issued!'
          );
          loadVerifyView();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });

  el.querySelectorAll('.sub-reject-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('reject-sub-id').value = btn.dataset.id;
      document.getElementById('reject-reason-input').value = '';
      document.getElementById('reject-notify-email').checked = true;
      openModal('reject-modal', btn);
    });
  });
}

function renderRoutingLog() {
  const el = document.getElementById('routing-log-list');
  if (!state.routingDeliveries.length) {
    el.innerHTML = '<p class="muted-text">No routing events yet.</p>';
    return;
  }
  const visible = state.routingDeliveries.slice(0, state.routingLimit);
  el.innerHTML =
    visible
      .map(
        (d) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong>${esc(labelOf(d.channel))} -> ${esc(d.targetLabel)}</strong>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="micro-label">${fmtTimestamp(d.createdAt)}</span>
            <span class="status-badge">${esc(labelOf(d.status))}</span>
          </div>
        </div>
        <span class="muted-text">${esc(d.payloadPreview)}</span>
      </div>`
      )
      .join('') +
    (state.routingDeliveries.length > visible.length
      ? `<button type="button" class="btn btn-outline btn-sm btn-full" id="btn-more-routing" style="margin-top:8px;">Show More Events (${state.routingDeliveries.length - visible.length} remaining)</button>`
      : '');

  const moreBtn = document.getElementById('btn-more-routing');
  if (moreBtn) {
    moreBtn.addEventListener('click', () => {
      state.routingLimit += 25;
      renderRoutingLog();
    });
  }
}

function renderCustomerAssetsVault() {
  const el = document.getElementById('customer-assets-grid');
  const countLbl = document.getElementById('vault-count-label');
  const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');

  const filtered = state.assets.filter((a) => {
    if (state.vaultCatFilter !== 'all' && a.assetCategory !== state.vaultCatFilter) return false;
    if (state.vaultRightsFilter === 'cleared' && !a.usageRightsGranted) return false;
    if (state.vaultRightsFilter === 'internal' && a.usageRightsGranted) return false;
    return true;
  });

  if (countLbl) countLbl.textContent = `Showing ${filtered.length} of ${state.assets.length}`;
  if (!filtered.length) {
    el.innerHTML = '<p class="muted-text">No member-uploaded photos or brand assets match this filter.</p>';
    return;
  }

  el.innerHTML = filtered
    .map((a) => {
      const imgUrl = a.hasImage && a.imageUrl ? a.imageUrl : '';
      return `
      <article class="feature-card">
        <div class="card-head-row">
          <span class="status-badge">${esc(labelOf(a.assetCategory))}</span>
          <span class="status-badge ${a.usageRightsGranted ? 'is-emerald' : 'is-amber'}">${a.usageRightsGranted ? 'Rights Cleared' : 'Internal Only'}</span>
        </div>
        ${
          imgUrl
            ? `<img data-auth-src="${esc(imgUrl)}" alt="${esc(a.title)}" class="thumb-zoom hidden" data-zoom-src="${esc(imgUrl)}" data-zoom-title="${esc(a.title)}" data-zoom-caption="${esc(a.caption)}" data-zoom-file="${esc(a.fileName || 'brand-asset.jpg')}" style="width:100%;max-height:170px;object-fit:cover;border:1.5px solid var(--ink);margin:8px 0;" />`
            : ''
        }
        <h4>${esc(a.title)}</h4>
        <p class="muted-text">"${esc(a.caption)}"</p>
        <div class="card-head-row" style="margin-top:8px;">
          <span class="micro-label">${esc(a.customerName)} | ${fmtDateShort(a.createdAt)}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm copy-quote-btn" data-quote="${esc(a.caption)}">Copy Quote</button>
            ${imgUrl ? `<button type="button" class="btn btn-outline btn-sm dl-asset-btn" data-url="${esc(imgUrl)}?download=1" data-file="${esc(a.fileName || 'brand-asset.jpg')}">Download</button>` : ''}
            ${canManage ? `<button type="button" class="btn btn-danger-outline btn-sm del-asset-btn" data-id="${a.id}" data-title="${esc(a.title)}">Delete</button>` : ''}
          </div>
        </div>
      </article>`;
    })
    .join('');

  hydrateAuthImages(el);
  el.querySelectorAll('.thumb-zoom').forEach((img) => {
    img.addEventListener('click', () =>
      openLightboxModal({
        title: img.dataset.zoomTitle,
        caption: img.dataset.zoomCaption,
        imageUrl: img.dataset.zoomSrc,
        fileName: img.dataset.zoomFile,
        triggerEl: img
      })
    );
  });
  el.querySelectorAll('.copy-quote-btn').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.quote, 'Copied customer quote to clipboard.'));
  });
  el.querySelectorAll('.dl-asset-btn').forEach((btn) => {
    btn.addEventListener('click', () => downloadAuthFile(btn.dataset.url, btn.dataset.file));
  });
  el.querySelectorAll('.del-asset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openConfirmModal({
        title: 'Delete Brand Asset',
        message: `Remove "${btn.dataset.title}" permanently from your Brand Asset Vault?`,
        confirmLabel: 'Delete Asset',
        triggerEl: btn,
        onConfirm: async () => {
          try {
            await apiFetch(`/api/assets/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Asset deleted from vault.');
            loadVerifyView();
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    });
  });
}

async function handleExportAssets(format) {
  if (!state.token) return;
  if (!state.assets.length) {
    showToast('No customer assets to export yet.', true);
    return;
  }
  const clearedOnly = document.getElementById('export-cleared-only')?.checked ? '1' : '0';
  if (clearedOnly === '1' && !state.assets.some((a) => a.usageRightsGranted)) {
    showToast('No rights-cleared assets to export. Uncheck "Rights-Cleared Only" for internal use.', true);
    return;
  }
  await downloadAuthFile(
    `/api/assets/export?format=${encodeURIComponent(format)}&clearedOnly=${clearedOnly}`,
    `sharedterm-assets.${format === 'presskit' ? 'html' : format}`
  );
  showToast(`Exported ${clearedOnly === '1' ? 'rights-cleared ' : ''}brand assets (${format.toUpperCase()}).`);
}

function renderProofWall() {
  const ws = state.workspace;
  const embedOrigin =
    ws && ws.plan !== 'free' && ws.whiteLabelEnabled && ws.customDomain && ws.customDomainVerified
      ? `https://${ws.customDomain}`
      : window.location.origin;
  const snippet = `<script src="${embedOrigin}/proof-embed.js" data-sharedterm-slug="${esc(ws?.slug || 'your-slug')}" async></script>`;
  document.getElementById('proof-embed-snippet').textContent = snippet;

  const grid = document.getElementById('proof-wall-grid');
  const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');
  if (!state.proofAssets.length) {
    grid.innerHTML = '<p class="muted-text">Consented B2B case studies and executive quotes publish here automatically upon approval.</p>';
    return;
  }
  grid.innerHTML = state.proofAssets
    .map((p) => {
      const img = safeImgSrc(p.imageUrl);
      const isPub = p.published !== false;
      const rfpCopy = `${p.headline}${p.metricsHighlight ? ` (${p.metricsHighlight})` : ''}\n"${p.quote}"\n- ${p.authorName}${p.authorTitle ? `, ${p.authorTitle}` : ''}${p.customerCompany ? ` at ${p.customerCompany}` : ''}`;
      return `
      <article class="feature-card" style="${isPub ? '' : 'opacity:0.55;'}">
        <div class="card-head-row">
          <span class="status-badge ${isPub ? 'is-emerald' : 'is-amber'}">${esc(isPub ? labelOf(p.assetType) : 'Hidden from Wall')}</span>
          ${p.metricsHighlight ? `<span class="status-badge" style="background:var(--ink);color:var(--white);">${esc(p.metricsHighlight)}</span>` : ''}
        </div>
        ${img ? `<img src="${esc(img)}" alt="${esc(p.headline)}" style="width:100%;max-height:150px;object-fit:cover;border:1.5px solid var(--ink);margin:8px 0;" />` : ''}
        <h4>${esc(p.headline)}</h4>
        <p class="muted-text">"${esc(p.quote)}"</p>
        <span class="micro-label" style="margin-top:8px;">${esc(p.authorName)}${p.authorTitle ? `, ${esc(p.authorTitle)}` : ''}${p.customerCompany ? ` | ${esc(p.customerCompany)}` : ''}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn btn-ink btn-sm copy-rfp-btn" data-rfp="${esc(rfpCopy)}">Copy for Sales Deck / RFP</button>
          ${
            canManage
              ? `<button type="button" class="btn btn-outline btn-sm toggle-proof-btn" data-id="${p.id}" data-pub="${isPub}">${isPub ? 'Hide' : 'Republish'}</button>`
              : ''
          }
        </div>
      </article>`;
    })
    .join('');

  grid.querySelectorAll('.copy-rfp-btn').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.rfp, 'Copied executive proof card for sales deck / RFP!'));
  });

  grid.querySelectorAll('.toggle-proof-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextPub = btn.dataset.pub !== 'true';
      try {
        await apiFetch(`/api/assets/proof/${btn.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ published: nextPub })
        });
        showToast(nextPub ? 'Republished to Sales Proof Wall.' : 'Hidden from public Proof Wall.');
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

async function handleIssueInstrument(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');
  await withButtonBusy(submitBtn, 'Issuing Code...', async () => {
    try {
      const data = await apiFetch('/api/instruments', {
        method: 'POST',
        body: JSON.stringify({
          customerId: document.getElementById('inst-customer').value,
          instrumentType: document.getElementById('inst-type').value,
          amountDollars: Number(document.getElementById('inst-amount').value),
          discountPct: Number(document.getElementById('inst-pct').value || 0),
          invoiceRef: document.getElementById('inst-invoice').value.trim(),
          memo: document.getElementById('inst-memo').value.trim()
        })
      });
      form.reset();
      showToast(`Issued tracked code: ${data.instrument.code}`);
      loadVerifyView();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 6: 4-TAB WHITE-LABEL STUDIO, DNS, TEAM & BILLING ====================
function setActiveSettingsTab(tabName) {
  state.activeSettingsTab = tabName;
  document.querySelectorAll('[data-set-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.setTab === tabName);
  });
  document.querySelectorAll('[data-set-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.setPanel !== tabName);
  });
  const saveBar = document.getElementById('settings-save-bar');
  if (saveBar) saveBar.classList.toggle('hidden', tabName === 'team');
  const clearLogoBtn = document.getElementById('btn-clear-logo');
  if (clearLogoBtn) clearLogoBtn.classList.toggle('hidden', tabName !== 'branding');
  if (tabName === 'team') loadTeamMembers();
}

function renderDnsStatusBox() {
  const badge = document.getElementById('dns-status-badge');
  const txt = document.getElementById('dns-instructions-text');
  const btn = document.getElementById('btn-verify-domain');
  if (!badge || !txt) return;
  const dns = state.dnsInstructions;
  if (!dns || !dns.customDomain) {
    badge.textContent = 'NOT CONFIGURED';
    badge.className = 'status-badge';
    txt.innerHTML = 'Save a custom domain above (e.g., <code>renewals.yourcompany.com</code>) on any paid plan, then point a CNAME to <code>portal.sharedterm.com</code> and click Verify DNS.';
    if (btn) btn.disabled = true;
    return;
  }
  if (btn) btn.disabled = false;
  if (dns.verified) {
    badge.textContent = 'DNS VERIFIED';
    badge.className = 'status-badge is-emerald';
    txt.innerHTML = `<strong>https://${esc(dns.customDomain)}</strong> is verified and active across all Client Portal links, Renewal Offers, and Proof Wall embeds.`;
  } else {
    badge.textContent = 'PENDING DNS';
    badge.className = 'status-badge is-amber';
    txt.innerHTML = `Point CNAME <code>${esc(dns.customDomain)}</code> -> <code>${esc(dns.expectedCname)}</code> OR add TXT <code>${esc(dns.expectedTxtHost)}</code> = <code>${esc(dns.expectedTxtValue)}</code>, then click Verify.`;
  }
}

function renderSettingsWhiteLabelPreview() {
  const el = document.getElementById('settings-wl-preview-body');
  if (!el || !state.workspace) return;
  const name = document.getElementById('set-ws-name')?.value.trim() || state.workspace.name;
  const slug = document.getElementById('set-slug')?.value.trim() || state.workspace.slug;
  const domain = document.getElementById('set-custom-domain')?.value.trim() || state.workspace.customDomain;
  const color = safeColor(document.getElementById('set-brand-color')?.value || state.workspace.brandColor);
  const wl = Boolean(document.getElementById('set-white-label')?.checked);
  const pts = document.getElementById('set-points-label')?.value.trim() || 'Renewal Credits';
  const logoSrc = safeImgSrc(state.pendingLogoDataUrl || (!state.clearLogoRequested && (document.getElementById('set-logo-url')?.value.trim() || state.workspace.logoUrl)));
  const fg = isLightHex(color) ? '#0F172A' : '#FFFFFF';
  const isFree = state.workspace.plan === 'free';
  const wlNote = wl
    ? isFree
      ? 'Preview mode in Setup Mode: activate Starter Pilot ($19/mo annual · 14-day trial) to publish White-Label & Company Logo live.'
      : '100% White-Label: zero SharedTerm branding on Client Portal, Renewal Offers & emails.'
    : 'Setup Mode displays a subtle Powered by SharedTerm badge until a paid plan is active.';

  const rawHost = window.location.host || 'portal.sharedterm.com';
  const previewHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost) ? 'portal.sharedterm.com' : rawHost;
  const previewUrlText = wl && domain ? domain : `${previewHost}/${slug || 'your-brand'}`;

  el.innerHTML = `
    <div style="border:1px solid var(--border);border-top:4px solid ${color};border-radius:14px;background:var(--paper);padding:16px;margin-top:8px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
          ${logoSrc ? `<img src="${esc(logoSrc)}" alt="${esc(name)}" style="height:36px;max-width:120px;object-fit:contain;flex-shrink:0;" />` : `<span class="portal-brand-seal" style="width:36px;height:36px;font-size:14px;background:${color};color:${fg};">${esc(brandInitials(name))}</span>`}
          <div style="min-width:0;overflow-wrap:anywhere;">
            <strong>${esc(name)}</strong>
            <div class="mono-val" style="font-size:11px;color:var(--ink-muted);overflow-wrap:anywhere;">${esc(previewUrlText)}</div>
          </div>
        </div>
        <span class="status-badge" style="background:${color};color:${fg};">1,500 ${esc(pts)}</span>
      </div>
      <div class="muted-text" style="font-size:11.5px;margin-top:10px;">${wlNote}</div>
    </div>
  `;
}

async function loadTeamMembers() {
  const listEl = document.getElementById('team-members-list');
  const quotaEl = document.getElementById('team-seat-quota');
  if (!listEl || !state.user) return;
  try {
    const data = await apiFetch('/api/team');
    state.teamMembers = data.members || [];
    state.teamQuota = { seatsUsed: data.seatsUsed, seatLimit: data.seatLimit };
    if (quotaEl) quotaEl.textContent = `${data.seatsUsed} / ${data.seatLimit} Seats`;
    const isOwner = state.user.workspaceRole === 'owner';

    listEl.innerHTML = state.teamMembers
      .map(
        (m) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <div>
            <strong>${esc(m.name)}</strong>
            <span class="muted-text" style="margin-left:8px;font-size:12.5px;">${esc(m.email)}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${
              isOwner && m.id !== state.user.id
                ? `<select class="select-input team-role-sel" data-uid="${m.id}" style="padding:4px 8px;font-size:12px;">
                     ${['manager', 'staff', 'finance'].map((r) => `<option value="${r}" ${m.workspaceRole === r ? 'selected' : ''}>${esc(labelOf(r))}</option>`).join('')}
                   </select>
                   <button type="button" class="btn btn-outline btn-sm team-resend-btn" data-uid="${m.id}">Resend Link</button>
                   <button type="button" class="btn btn-danger-outline btn-sm team-rm-btn" data-uid="${m.id}" data-name="${esc(m.name)}">Remove</button>`
                : `<span class="status-badge is-emerald">${esc(labelOf(m.workspaceRole))}</span>`
            }
          </div>
        </div>
      </div>`
      )
      .join('');

    listEl.querySelectorAll('.team-role-sel').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await apiFetch(`/api/team/${sel.dataset.uid}`, {
            method: 'PATCH',
            body: JSON.stringify({ workspaceRole: sel.value })
          });
          showToast('Team member role updated.');
          loadTeamMembers();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    listEl.querySelectorAll('.team-resend-btn').forEach((btn) => {
      btn.addEventListener('click', () =>
        withButtonBusy(btn, 'Sending...', async () => {
          try {
            const res = await apiFetch(`/api/team/${btn.dataset.uid}/resend-invite`, { method: 'POST', body: '{}' });
            showToast(res.message || 'Fresh setup link sent.');
          } catch (err) {
            showToast(err.message, true);
          }
        })
      );
    });

    listEl.querySelectorAll('.team-rm-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Remove Team Seat',
          message: `Remove ${btn.dataset.name} and revoke their active session immediately?`,
          confirmLabel: 'Remove Member',
          triggerEl: btn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/team/${btn.dataset.uid}`, { method: 'DELETE' });
              showToast('Team member removed.');
              loadTeamMembers();
            } catch (err) {
              showToast(err.message, true);
            }
          }
        });
      });
    });
  } catch (err) {
    listEl.innerHTML = `<p class="muted-text">${esc(err.message)}</p>`;
  }
}

function markSettingsDirty(isDirty) {
  const bar = document.getElementById('settings-save-bar');
  const pill = document.getElementById('settings-dirty-pill');
  const btn = document.getElementById('btn-save-settings');
  if (bar) bar.classList.toggle('is-dirty', Boolean(isDirty));
  if (pill) pill.classList.toggle('hidden', !isDirty);
  if (btn) btn.className = isDirty ? 'btn btn-emerald' : 'btn btn-ink';
}

function renderUpgradeCatalogEditor() {
  const el = document.getElementById('upgrade-catalog-list');
  if (!el) return;
  const list = state.upgradeCatalogDraft || [];
  if (!list.length) {
    el.innerHTML = '<p class="muted-text" style="font-size:12.5px;margin:0;">No non-tangible upgrade options configured yet. Add one below (e.g., +5 User Seats or 100k API Calls).</p>';
    return;
  }
  el.innerHTML = list
    .map(
      (item, idx) => {
        const costDollars = Math.round((item.creditCostCents || 0) / 100);
        const retailDollars = Math.round((item.retailValueCents || item.creditCostCents || 0) / 100);
        const mult = costDollars > 0 ? (retailDollars / costDollars).toFixed(1) : '0.0';
        return `
      <div class="delivery-row" style="margin-bottom:0;">
        <div class="card-head-row">
          <div>
            <strong>${esc(item.title)}</strong>
            <span class="muted-text" style="margin-left:8px;font-size:12px;">${esc(labelOf(item.category))}${item.quantityLabel ? ` | ${esc(item.quantityLabel)}` : ''}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <label style="font-size:11.5px;display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" class="upg-toggle-cb" data-idx="${idx}" ${item.active !== false ? 'checked' : ''} /> Active
            </label>
            <button type="button" class="btn btn-ghost btn-sm upg-remove-btn" data-idx="${idx}" aria-label="Remove upgrade">&times;</button>
          </div>
        </div>
        <div class="upgrade-inline-pricing">
          <label class="payout-input-wrap" title="Credit cost required to claim">
            <span style="font-size:11px;">COST $</span>
            <input type="number" class="payout-inline-input mono-val upg-cost-input" data-idx="${idx}" min="0" step="25" value="${costDollars}" />
          </label>
          <label class="payout-input-wrap" title="Retail / list value shown to client">
            <span style="font-size:11px;">VALUE $</span>
            <input type="number" class="payout-inline-input mono-val upg-retail-input" data-idx="${idx}" min="0" step="25" value="${retailDollars}" />
          </label>
          <span class="status-badge is-amber upg-mult-badge" data-idx="${idx}">${mult}x cash value</span>
        </div>
      </div>`;
      }
    )
    .join('');

  const syncUpgradeMult = (idx) => {
    const item = state.upgradeCatalogDraft[idx];
    const badge = el.querySelector(`.upg-mult-badge[data-idx="${idx}"]`);
    if (!item || !badge) return;
    const cost = Math.max(0, Number(item.creditCostCents || 0));
    const retail = Math.max(0, Number(item.retailValueCents || 0));
    badge.textContent = `${cost > 0 ? (retail / cost).toFixed(1) : '0.0'}x cash value`;
    markSettingsDirty(true);
  };

  el.querySelectorAll('.upg-cost-input').forEach((input) => {
    input.addEventListener('input', () => {
      const idx = Number(input.dataset.idx);
      if (state.upgradeCatalogDraft[idx]) {
        state.upgradeCatalogDraft[idx].creditCostCents = Math.max(0, Math.round(Number(input.value || 0) * 100));
        syncUpgradeMult(idx);
      }
    });
  });

  el.querySelectorAll('.upg-retail-input').forEach((input) => {
    input.addEventListener('input', () => {
      const idx = Number(input.dataset.idx);
      if (state.upgradeCatalogDraft[idx]) {
        state.upgradeCatalogDraft[idx].retailValueCents = Math.max(0, Math.round(Number(input.value || 0) * 100));
        syncUpgradeMult(idx);
      }
    });
  });

  el.querySelectorAll('.upg-toggle-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      const idx = Number(cb.dataset.idx);
      if (state.upgradeCatalogDraft[idx]) {
        state.upgradeCatalogDraft[idx].active = cb.checked;
        markSettingsDirty(true);
      }
    });
  });

  el.querySelectorAll('.upg-remove-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.upgradeCatalogDraft.splice(Number(btn.dataset.idx), 1);
      renderUpgradeCatalogEditor();
      markSettingsDirty(true);
    });
  });
}

async function loadSettingsView() {
  syncAuthGates();
  if (!state.user || !state.workspace) return;
  try {
    const [data, meData] = await Promise.all([apiFetch('/api/settings'), apiFetch('/api/auth/me').catch(() => null)]);
    if (meData?.usage) state.usage = meData.usage;
    const ws = data.workspace;
    state.workspace = { ...state.workspace, ...ws };
    state.dnsInstructions = data.dnsInstructions || null;
    state.upgradeCatalogDraft = Array.isArray(ws.upgradeCatalog) ? ws.upgradeCatalog.map((u) => ({ ...u })) : [];
    state.logoDirty = false;
    state.clearLogoRequested = false;
    state.pendingLogoDataUrl = '';

    document.getElementById('set-ws-name').value = ws.name || '';
    document.getElementById('set-slug').value = ws.slug || '';
    document.getElementById('set-biz-type').value = ws.businessType || 'saas';
    document.getElementById('set-club-title').value = ws.clubTitle || '';
    document.getElementById('set-logo-url').value = ws.logoUrl && ws.logoUrl.startsWith('http') ? ws.logoUrl : '';
    document.getElementById('set-custom-domain').value = ws.customDomain || '';
    document.getElementById('set-brand-color').value = safeColor(ws.brandColor);
    document.getElementById('set-white-label').checked = Boolean(ws.whiteLabelEnabled);

    document.getElementById('set-points-label').value = ws.pointsLabel || 'Renewal Credits';
    document.getElementById('set-points-rate').value = ws.pointsPerDollar || 1;
    document.getElementById('set-default-disc').value = ws.defaultDiscountPct || 10;
    document.getElementById('set-cap-pct').value = ws.defaultAnnualCapPct || 15;
    document.getElementById('set-expiry-days').value = ws.voucherExpiryDays || 365;
    document.getElementById('set-freeform-rail').value = ws.freeformRewardRail || 'credit_note';
    document.getElementById('set-freeform-dollars').value = Number(((ws.freeformRewardCents ?? 25000) / 100).toFixed(2));
    document.getElementById('set-freeform-enabled').checked = ws.freeformEnabled !== false;
    document.getElementById('set-ref-welcome').value = Number(((ws.referralWelcomeCents ?? 25000) / 100).toFixed(2));
    document.getElementById('set-ref-referrer').value = Number(((ws.referralReferrerCents ?? 50000) / 100).toFixed(2));
    document.getElementById('set-alert-threshold').value = Math.round((ws.alertExposureThresholdCents || 500000) / 100);
    document.getElementById('set-alert-email').value = ws.alertEmail || '';

    document.getElementById('set-shopify-domain').value = ws.shopifyStoreDomain || '';
    document.getElementById('set-shopify-token').value = ws.hasShopifyToken ? '••••••••' : '';
    document.getElementById('set-shopify-wh-secret').value = ws.hasShopifyWebhookSecret ? '••••••••' : '';
    document.getElementById('set-shopify-min-order').value = Number(((ws.shopifyMinOrderCents || 0) / 100).toFixed(2));
    document.getElementById('set-shopify-allow-stacking').checked = Boolean(ws.shopifyAllowStacking);
    document.getElementById('set-crm-webhook').value = ws.crmWebhookUrl || '';
    document.getElementById('set-apar-webhook').value = ws.aparWebhookUrl || '';
    document.getElementById('set-slack-sales').value = ws.slackSalesWebhook || '';
    document.getElementById('set-slack-product').value = ws.slackProductWebhook || '';
    document.getElementById('set-usage-webhook').value = ws.usageCreditWebhook || '';
    document.getElementById('set-webhook-secret').value = ws.usageWebhookSecret || '';

    document.getElementById('set-plan-badge').textContent = ws.plan === 'free' ? 'SETUP MODE' : String(ws.plan || 'pilot').toUpperCase();
    document.getElementById('set-plan-meta').textContent = data.entitlements.paid
      ? `${ws.billingCycle === 'annual' ? 'Annual' : 'Monthly'} billing · White-Label, Company Logo & Custom Domain unlocked.`
      : 'Setup Mode · Activate Starter Pilot ($19/mo billed annually, 14-day free trial) to unlock white-label logo & custom domain.';

    const billingPortalBtn = document.getElementById('btn-billing-portal');
    if (billingPortalBtn) {
      const canOpenPortal = Boolean(state.workspace?.plan && state.workspace.plan !== 'free' && state.workspace?.stripeCustomerId);
      billingPortalBtn.disabled = !canOpenPortal;
      billingPortalBtn.textContent = canOpenPortal ? 'Open Stripe Billing Portal' : 'Available after activating a paid plan';
    }

    const u = state.usage || {};
    document.getElementById('set-usage-meters').innerHTML = `
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Company Accounts</span><strong class="mono-num">${u.customersUsed ?? 0} / ${u.customerLimit ?? 10}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Advocacy Activities</span><strong class="mono-num">${u.bountiesUsed ?? 0} / ${u.bountyLimit ?? 6}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Team Seats</span><strong class="mono-num">${u.seatsUsed ?? 1} / ${u.seatLimit ?? 1}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Client Assets</span><strong class="mono-num">${u.assetsUsed ?? 0}</strong></div></div>
    `;
    renderUpgradeCatalogEditor();
    renderDnsStatusBox();
    renderSettingsWhiteLabelPreview();
    setActiveSettingsTab(state.activeSettingsTab || 'branding');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleSettingsSave(evt) {
  evt.preventDefault();
  const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
  await withButtonBusy(submitBtn, 'Saving...', async () => {
    try {
      const payload = {
        name: document.getElementById('set-ws-name').value.trim(),
        slug: document.getElementById('set-slug').value.trim(),
        businessType: document.getElementById('set-biz-type').value,
        clubTitle: document.getElementById('set-club-title').value.trim(),
        whiteLabelEnabled: document.getElementById('set-white-label').checked,
        customDomain: document.getElementById('set-custom-domain').value.trim(),
        brandColor: document.getElementById('set-brand-color').value,
        pointsLabel: document.getElementById('set-points-label').value.trim(),
        pointsPerDollar: Number(document.getElementById('set-points-rate').value),
        defaultDiscountPct: Number(document.getElementById('set-default-disc').value),
        defaultAnnualCapPct: Number(document.getElementById('set-cap-pct').value),
        voucherExpiryDays: Number(document.getElementById('set-expiry-days').value || 365),
        freeformEnabled: document.getElementById('set-freeform-enabled').checked,
        freeformRewardRail: document.getElementById('set-freeform-rail').value,
        freeformRewardDollars: Number(document.getElementById('set-freeform-dollars').value || 0),
        referralWelcomeDollars: Number(document.getElementById('set-ref-welcome').value || 0),
        referralReferrerDollars: Number(document.getElementById('set-ref-referrer').value || 0),
        upgradeCatalog: state.upgradeCatalogDraft,
        shopifyStoreDomain: document.getElementById('set-shopify-domain').value.trim(),
        shopifyAdminToken: document.getElementById('set-shopify-token').value.trim(),
        shopifyWebhookSecret: document.getElementById('set-shopify-wh-secret').value.trim(),
        shopifyMinOrderDollars: Number(document.getElementById('set-shopify-min-order').value || 0),
        shopifyAllowStacking: document.getElementById('set-shopify-allow-stacking').checked,
        alertExposureThresholdDollars: Number(document.getElementById('set-alert-threshold').value),
        alertEmail: document.getElementById('set-alert-email').value.trim(),
        crmWebhookUrl: document.getElementById('set-crm-webhook').value.trim(),
        aparWebhookUrl: document.getElementById('set-apar-webhook').value.trim(),
        slackSalesWebhook: document.getElementById('set-slack-sales').value.trim(),
        slackProductWebhook: document.getElementById('set-slack-product').value.trim(),
        usageCreditWebhook: document.getElementById('set-usage-webhook').value.trim()
      };

      // Preserve previously uploaded base64 logo unless explicitly changed or cleared
      if (state.clearLogoRequested) {
        payload.logoUrl = '';
      } else if (state.pendingLogoDataUrl) {
        payload.logoUrl = state.pendingLogoDataUrl;
      } else if (state.logoDirty) {
        payload.logoUrl = document.getElementById('set-logo-url').value.trim();
      }

      const data = await apiFetch('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) });
      state.workspace = { ...state.workspace, ...data.workspace };
      state.upgradeCatalogDraft = Array.isArray(data.workspace.upgradeCatalog) ? data.workspace.upgradeCatalog.map((u) => ({ ...u })) : state.upgradeCatalogDraft;
      state.dnsInstructions = data.dnsInstructions || null;
      state.pendingLogoDataUrl = '';
      state.logoDirty = false;
      state.clearLogoRequested = false;
      renderHeaderAuth();
      renderUpgradeCatalogEditor();
      renderDnsStatusBox();
      renderSettingsWhiteLabelPreview();
      markSettingsDirty(false);
      showToast('White-label branding, upgrade catalog & integration settings saved.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== BOOTSTRAP ====================
async function init() {
  // Unified LIFO modal close & Tab focus-trap handlers
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (evt) => {
      if (evt.target === backdrop) closeModal(backdrop.id);
    });
  });
  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape') closeTopModal();
    else if (evt.key === 'Tab') trapModalTab(evt);
  });

  document.getElementById('confirm-modal-ok').addEventListener('click', async () => {
    const fn = state.pendingConfirmAction;
    state.pendingConfirmAction = null;
    closeModal('confirm-modal');
    if (typeof fn === 'function') await fn();
  });

  const siteHeader = document.getElementById('site-header');
  const mobileMenuBtn = document.getElementById('btn-mobile-menu');
  const mobileMenuLabel = document.getElementById('mobile-menu-label');
  const setMobileMenuOpen = (open) => {
    if (!siteHeader || !mobileMenuBtn) return;
    siteHeader.classList.toggle('is-menu-open', open);
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    if (mobileMenuLabel) mobileMenuLabel.textContent = open ? 'Close' : 'Menu';
  };
  mobileMenuBtn?.addEventListener('click', () => {
    setMobileMenuOpen(!siteHeader?.classList.contains('is-menu-open'));
  });
  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape') setMobileMenuOpen(false);
  });

  document.querySelectorAll('#mode-switcher .nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMobileMenuOpen(false);
      setActiveView(btn.dataset.view);
    });
  });
  document.querySelectorAll('.marketing-nav-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMobileMenuOpen(false);
      setActiveView('overview');
      const targetId = btn.dataset.scrollTarget;
      if (targetId) {
        setTimeout(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
    });
  });
  document.getElementById('marketing-nav')?.querySelectorAll('.auth-trigger-demo').forEach((btn) => {
    btn.addEventListener('click', () => setMobileMenuOpen(false));
  });
  document.getElementById('brand-logo')?.addEventListener('click', () => setMobileMenuOpen(false));
  document.getElementById('header-actions')?.addEventListener('click', () => setMobileMenuOpen(false));
  document.getElementById('brand-logo').addEventListener('click', (e) => {
    e.preventDefault();
    setActiveView('overview');
  });

  const openPilotSignupOrWorkspace = () =>
    state.user && !isDemoSession()
      ? setActiveView('bounties')
      : openAuthModal('signup', { planId: 'pilot', billingCycle: 'annual' });

  document.getElementById('hero-start-btn').addEventListener('click', openPilotSignupOrWorkspace);
  document.getElementById('hero-roi-btn').addEventListener('click', () => document.getElementById('roi-section').scrollIntoView({ behavior: 'smooth' }));
  document.getElementById('roi-start-cta').addEventListener('click', openPilotSignupOrWorkspace);
  document.getElementById('final-cta-start-btn')?.addEventListener('click', openPilotSignupOrWorkspace);

  document.getElementById('btn-demo-activate-live')?.addEventListener('click', () => {
    openAuthModal('signup', { planId: 'pilot', billingCycle: 'annual' });
  });
  document.getElementById('btn-demo-exit')?.addEventListener('click', () => {
    handleLogout();
  });
  document.getElementById('btn-activate-pilot')?.addEventListener('click', (e) => {
    withButtonBusy(e.currentTarget, 'Activating...', () => handlePlanSwitch('pilot', 'annual'));
  });
  document.querySelectorAll('[data-demo-tour]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const step = btn.dataset.demoTour;
      syncDemoTourChips(step);
      if (step === 'offer') {
        await openFirstDemoOfferOrBounties();
      } else if (step === 'payouts') {
        setActiveView('bounties');
      } else if (step === 'portal') {
        setActiveView('portal');
      } else if (step === 'voc') {
        setActiveView('voc');
      } else if (step === 'offers') {
        setActiveView('verify');
        setTimeout(() => {
          document.querySelector('#verify-subtabs [data-verify-tab="offers"]')?.click();
        }, 120);
      }
    });
  });

  document.querySelectorAll('[data-hero-biz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.heroBiz = btn.dataset.heroBiz;
      document.querySelectorAll('[data-hero-biz]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderHeroDemo();
    });
  });

  document.querySelectorAll('[data-roi-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-roi-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
      const p = btn.dataset.roiPreset;
      state.roiPreset = p || 'saas';
      const presets = {
        saas: { customers: 60, acv: 24000 },
        agencies: { customers: 25, acv: 60000 },
        b2b_services: { customers: 80, acv: 18000 }
      };
      const picked = presets[p] || presets.saas;
      document.getElementById('roi-customers').value = picked.customers;
      document.getElementById('roi-acv').value = picked.acv;
      updateRoiCalculator();
    });
  });

  ['roi-customers', 'roi-acv', 'roi-discount-rate', 'roi-blanket-pct'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateRoiCalculator);
  });

  document.querySelectorAll('[data-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.overviewCycle = btn.dataset.cycle;
      document.querySelectorAll('[data-cycle]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderPricingGrids();
    });
  });

  document.querySelectorAll('[data-settings-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settingsCycle = btn.dataset.settingsCycle;
      document.querySelectorAll('[data-settings-cycle]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderPricingGrids();
    });
  });

  document.querySelectorAll('.auth-trigger-signup').forEach((b) =>
    b.addEventListener('click', () => openAuthModal('signup', { planId: 'pilot', billingCycle: 'annual' }))
  );
  document.querySelectorAll('.auth-trigger-login').forEach((b) => b.addEventListener('click', () => openAuthModal('login')));
  document.querySelectorAll('.auth-trigger-demo').forEach((b) =>
    b.addEventListener('click', () => launchInstantDemoSandbox(b))
  );
  document.getElementById('auth-tab-signup').addEventListener('click', () => openAuthModal('signup', state.pendingPlanChoice));
  document.getElementById('auth-tab-login').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('auth-form').addEventListener('submit', handleAuthSubmit);

  // First-Run Quick-Start Checklist
  const qsBar = document.getElementById('ux-quickstart-bar');
  if (qsBar && localStorage.getItem('st_qs_dismissed') === '1') {
    qsBar.classList.add('hidden');
  }
  document.getElementById('btn-dismiss-quickstart')?.addEventListener('click', () => {
    localStorage.setItem('st_qs_dismissed', '1');
    qsBar?.classList.add('hidden');
  });
  document.querySelectorAll('[data-qs-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = btn.dataset.qsStep;
      if (step === 'payouts') {
        document.getElementById('payout-calibration-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (step === 'portal') {
        setActiveView('portal');
      } else if (step === 'offer') {
        setActiveView('verify');
        setTimeout(() => document.getElementById('btn-open-offer-modal')?.click(), 180);
      } else if (step === 'brand') {
        setActiveView('settings');
      }
    });
  });

  // Live % of ACV pill recalculation as Target ACV changes
  document.getElementById('cal-acv')?.addEventListener('input', updatePayoutBudgetPills);

  // Automated Lifecycle Triggers & 90-Day Renewal Sweep actions
  document.getElementById('btn-fire-lifecycle-hook')?.addEventListener('click', async (evt) => {
    const btn = evt.currentTarget;
    const customerId = document.getElementById('lc-fire-account')?.value;
    const eventType = document.getElementById('lc-fire-event')?.value;
    if (!customerId) {
      showToast('Select a company account first.', true);
      return;
    }
    await withButtonBusy(btn, 'Sending Hook...', async () => {
      try {
        const res = await apiFetch('/api/lifecycle/fire', {
          method: 'POST',
          body: JSON.stringify({ customerId, eventType, force: true })
        });
        const r = res.result;
        showToast(
          r?.fired
            ? `Sent "${r.triggerName}" hook to ${r.companyName || r.recipientEmail}${r.offerId ? ' (+ 1-click Multi-Year Offer created)' : ''}.`
            : `Hook skipped (${r?.reason || 'disabled'}).`
        );
        loadLifecycleTriggers();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('btn-run-lifecycle-sweep')?.addEventListener('click', async (evt) => {
    const btn = evt.currentTarget;
    await withButtonBusy(btn, 'Running Sweep...', async () => {
      try {
        const res = await apiFetch('/api/lifecycle/sweep', {
          method: 'POST',
          body: JSON.stringify({})
        });
        showToast(
          `90-day renewal sweep scanned ${res.scanned} account(s): triggered ${res.triggered} Multi-Year Offer hook(s).`
        );
        loadLifecycleTriggers();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // Settings form dirty watcher
  document.getElementById('settings-form')?.addEventListener('input', () => markSettingsDirty(true));
  document.getElementById('settings-form')?.addEventListener('change', () => markSettingsDirty(true));

  // Renewals & Ledger focused sub-tab switcher
  const applyVerifySubtab = (tabKey) => {
    document.querySelectorAll('#verify-subtabs [data-verify-tab]').forEach((b) => {
      const active = b.dataset.verifyTab === tabKey;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('#view-verify [data-verify-group]').forEach((el) => {
      const groups = (el.dataset.verifyGroup || '').split(/\s+/);
      el.classList.toggle('hidden', tabKey !== 'all' && !groups.includes(tabKey));
    });
  };
  document.querySelectorAll('#verify-subtabs [data-verify-tab]').forEach((btn) => {
    btn.addEventListener('click', () => applyVerifySubtab(btn.dataset.verifyTab));
  });
  applyVerifySubtab('attention');

  document.getElementById('playbook-gen-form').addEventListener('submit', handlePlaybookGenerate);
  document.getElementById('bounty-create-form').addEventListener('submit', handleBountyCreate);
  document.getElementById('bounty-edit-form').addEventListener('submit', handleBountyEditSubmit);

  // View 3: QR Standee, CSV Import, Roster filters & Bulk Invite
  document.getElementById('customer-create-form').addEventListener('submit', handleCustomerCreate);
  ['cust-search', 'cust-filter-tier', 'cust-filter-balance', 'cust-filter-ref'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderCustomersList);
      el.addEventListener('change', renderCustomersList);
    }
  });
  document.getElementById('btn-download-qr').addEventListener('click', () => {
    if (!state.workspace) return;
    const svg = renderQrMarkup(getActiveBrandJoinUrl(), 512);
    downloadSvgFile(svg, `${state.workspace.slug}-counter-qr.svg`);
    showToast('Downloaded crisp vector QR SVG.');
  });
  document.getElementById('btn-print-standee').addEventListener('click', (e) => openStandeeModal(e.currentTarget));
  document.getElementById('btn-standee-download-qr').addEventListener('click', () => {
    if (!state.workspace) return;
    downloadSvgFile(renderQrMarkup(getActiveBrandJoinUrl(), 640), `${state.workspace.slug}-standee-qr.svg`);
  });
  document.getElementById('btn-standee-print-now').addEventListener('click', () => window.print());
  document.getElementById('btn-copy-brand-url').addEventListener('click', () => {
    if (!state.workspace) return;
    const url = getActiveBrandJoinUrl();
    copyText(url, `Copied portal link: ${url}`);
  });
  document.getElementById('btn-open-csv-import').addEventListener('click', (e) => openModal('csv-import-modal', e.currentTarget));
  document.getElementById('btn-download-sample-csv').addEventListener('click', downloadSampleCsv);
  document.getElementById('csv-file-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById('csv-paste-area').value = String(reader.result || '');
      showToast(`Loaded "${file.name}" ready for import.`);
    };
    reader.readAsText(file);
  });
  document.getElementById('csv-import-form').addEventListener('submit', handleCsvImportSubmit);
  document.getElementById('btn-bulk-invite').addEventListener('click', (e) =>
    withButtonBusy(e.currentTarget, 'Sending...', async () => {
      try {
        const res = await apiFetch('/api/customers/bulk-invite', {
          method: 'POST',
          body: JSON.stringify({ batchSize: 200 })
        });
        const remaining = Math.max(0, Number(res.totalTargets || 0) - Number(res.nextOffset || 0));
        showToast(`Sent private Client Portal emails to ${res.sentCount} accounts (${remaining} remaining).`);
        loadCustomers();
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );

  // View 4: Portal preview switcher & 1-Click Offer preview controls
  document.getElementById('portal-customer-select').addEventListener('change', (e) => {
    if (!e.target.value) return;
    state.activePortalToken = e.target.value;
    loadPortalByToken(e.target.value);
  });
  document.getElementById('btn-preview-walkin').addEventListener('click', () => {
    if (state.portalPreviewMode === 'walkin' && state.activePortalToken) {
      loadPortalByToken(state.activePortalToken);
    } else if (state.workspace?.slug) {
      loadBrandJoinPortal(state.workspace.slug);
    }
  });
  document.getElementById('btn-copy-portal-link').addEventListener('click', () => {
    if (!state.activePortalToken) {
      showToast('Select an account first to copy their Client Portal link.', true);
      return;
    }
    const link = `${window.location.origin}/#portal/${state.activePortalToken}`;
    copyText(link, 'Copied Client Portal link.');
  });
  document.getElementById('btn-offer-back-renewals')?.addEventListener('click', () => {
    setActiveView('verify');
    setTimeout(() => document.querySelector('#verify-subtabs [data-verify-tab="offers"]')?.click(), 100);
  });
  document.getElementById('btn-copy-active-offer-link')?.addEventListener('click', () => {
    if (!state.activeOfferToken) return;
    const link = `${window.location.origin}/#offer/${state.activeOfferToken}`;
    copyText(link, 'Copied 1-Click Renewal Offer link.');
  });
  document.getElementById('btn-offer-switch-portal')?.addEventListener('click', () => {
    if (state.activePortalToken) {
      setActiveView('portal', state.activePortalToken);
    } else {
      loadPortalForCurrentContext();
    }
  });

  document.getElementById('upgrade-claim-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const upgradeId = document.getElementById('upgrade-claim-id')?.value;
    const notes = document.getElementById('upgrade-claim-notes')?.value.trim() || '';
    const submitBtn = document.getElementById('upgrade-claim-confirm-btn');
    if (!upgradeId || !state.activePortalToken) return;
    await withButtonBusy(submitBtn, 'Submitting Request...', async () => {
      try {
        const res = await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}/claim-upgrade`, {
          method: 'POST',
          body: JSON.stringify({ upgradeId, notes: notes || undefined }),
          noAuth: true
        });
        closeModal('upgrade-claim-modal');
        showToast(`Requested "${res.claim?.title || res.claim?.upgradeTitle || 'Upgrade'}"! Your account team will provision it shortly.`);
        loadPortalByToken(state.activePortalToken);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('portal-submission-form').addEventListener('submit', handlePortalSubmission);
  document.getElementById('refcall-form').addEventListener('submit', handleRefCallSubmit);

  // View 5: Counter Lookup, Undo, Ledger Export, Expiry Reminders, Alerts, Queue Triage & Vault
  document.getElementById('inst-type').addEventListener('change', syncIssueInstrumentForm);
  document.getElementById('instrument-issue-form').addEventListener('submit', handleIssueInstrument);
  document.getElementById('counter-lookup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    lookupCodeForCounter(document.getElementById('voucher-redeem-code').value);
  });
  document.getElementById('btn-undo-last-redemption').addEventListener('click', (e) => {
    handleUndoRedemption(state.lastRedeemedCode, e.currentTarget);
  });
  document.getElementById('btn-export-ledger-csv').addEventListener('click', () => {
    downloadAuthFile('/api/instruments/export?format=csv', `${state.workspace?.slug || 'sharedterm'}-ledger.csv`);
    showToast('Exported ledger CSV.');
  });
  document.getElementById('btn-send-expiry-reminders').addEventListener('click', (e) =>
    withButtonBusy(e.currentTarget, 'Checking...', async () => {
      try {
        const res = await apiFetch('/api/instruments/expiry-reminders', {
          method: 'POST',
          body: JSON.stringify({ withinDays: 14 })
        });
        showToast(
          res.sentCount > 0
            ? `Sent ${res.sentCount} pre-expiry reminder email(s).`
            : 'No active codes expiring within the next 14 days needed reminders.'
        );
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );
  document.getElementById('ledger-search').addEventListener('input', renderInstrumentsLedger);
  document.getElementById('ledger-status-filter').addEventListener('change', renderInstrumentsLedger);

  document.getElementById('btn-refresh-verify').addEventListener('click', loadVerifyView);
  document.getElementById('btn-snooze-exposure').addEventListener('click', async () => {
    try {
      await apiFetch('/api/alerts/snooze-exposure', { method: 'POST', body: JSON.stringify({ hours: 24 }) });
      showToast('Exposure alerts snoozed for 24 hours.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
  document.getElementById('btn-ack-all-alerts').addEventListener('click', async () => {
    try {
      await apiFetch('/api/alerts/ack-all', { method: 'POST' });
      state.alerts.forEach((a) => {
        a.acknowledged = true;
      });
      updateNavAlertPill(0);
      renderMerchantAlerts(state.alerts, 0);
      showToast('All alerts acknowledged.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
  document.getElementById('btn-eval-alerts').addEventListener('click', async () => {
    try {
      const res = await apiFetch('/api/alerts/evaluate', { method: 'POST' });
      showToast(res.triggeredAlert ? res.triggeredAlert.title : 'Credit exposure is within your configured threshold.');
      loadVerifyView();
    } catch (err) {
      showToast(err.message, true);
    }
  });
  document.querySelectorAll('[data-alert-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.alertFilter = btn.dataset.alertFilter;
      document.querySelectorAll('[data-alert-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMerchantAlerts();
    });
  });
  document.getElementById('alerts-unread-only').addEventListener('change', (e) => {
    state.alertUnreadOnly = e.target.checked;
    renderMerchantAlerts();
  });

  document.querySelectorAll('[data-sub-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeSubTab = btn.dataset.subTab;
      document.querySelectorAll('[data-sub-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderSubmissionsQueue();
    });
  });
  document.getElementById('sub-select-all').addEventListener('change', (e) => {
    const pendingIds = state.submissions.filter((s) => s.status === 'pending').map((s) => s.id);
    if (e.target.checked) pendingIds.forEach((id) => state.selectedSubIds.add(id));
    else state.selectedSubIds.clear();
    renderSubmissionsQueue();
  });
  document.getElementById('btn-bulk-approve').addEventListener('click', (e) => {
    const ids = Array.from(state.selectedSubIds);
    if (!ids.length) return;
    withButtonBusy(e.currentTarget, 'Approving...', async () => {
      try {
        const res = await apiFetch('/api/submissions/bulk-approve', {
          method: 'POST',
          body: JSON.stringify({ submissionIds: ids })
        });
        state.selectedSubIds.clear();
        showToast(`Bulk approved ${res.approvedCount} submission(s).`);
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.querySelectorAll('[data-reject-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.getElementById('reject-reason-input').value = chip.dataset.rejectChip;
    });
  });
  document.getElementById('reject-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const id = document.getElementById('reject-sub-id').value;
    const reason = document.getElementById('reject-reason-input').value.trim();
    const notifyCustomer = document.getElementById('reject-notify-email').checked;
    const submitBtn = evt.currentTarget.querySelector('button[type="submit"]');
    await withButtonBusy(submitBtn, 'Declining...', async () => {
      try {
        await apiFetch(`/api/submissions/${id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason, notifyCustomer })
        });
        closeModal('reject-modal');
        showToast('Submission declined and unapproved asset removed.');
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.querySelectorAll('[data-vault-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.vaultCatFilter = btn.dataset.vaultCat;
      document.querySelectorAll('[data-vault-cat]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderCustomerAssetsVault();
    });
  });
  document.getElementById('vault-rights-filter').addEventListener('change', (e) => {
    state.vaultRightsFilter = e.target.value;
    renderCustomerAssetsVault();
  });
  document.querySelectorAll('[data-export-assets]').forEach((btn) => {
    btn.addEventListener('click', () => handleExportAssets(btn.dataset.exportAssets));
  });
  document.getElementById('btn-copy-embed').addEventListener('click', () => {
    copyText(document.getElementById('proof-embed-snippet').textContent, 'Copied Verified Proof Wall embed snippet.');
  });

  // View 6: Settings Tabs, DNS Verify, Webhook/Shopify Diagnostics, Team & Password
  document.querySelectorAll('[data-set-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveSettingsTab(btn.dataset.setTab));
  });
  document.getElementById('btn-verify-domain').addEventListener('click', (e) =>
    withButtonBusy(e.currentTarget, 'Verifying DNS...', async () => {
      try {
        const res = await apiFetch('/api/settings/verify-domain', { method: 'POST', body: '{}' });
        state.workspace = { ...state.workspace, ...res.workspace };
        state.dnsInstructions = res.dnsInstructions || state.dnsInstructions;
        if (state.dnsInstructions) state.dnsInstructions.verified = Boolean(res.verified);
        renderDnsStatusBox();
        showToast(res.message || (res.verified ? 'Custom domain DNS verified!' : 'DNS record not detected yet.'), !res.verified);
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );
  document.getElementById('btn-test-shopify').addEventListener('click', (e) =>
    withButtonBusy(e.currentTarget, 'Testing...', async () => {
      try {
        const res = await apiFetch('/api/settings/test-shopify', { method: 'POST', body: '{}' });
        showToast(res.message || (res.ok ? 'Shopify connected!' : 'Shopify test failed.'), !res.ok);
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );
  document.querySelectorAll('[data-test-webhook]').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Pinging...', async () => {
        try {
          const res = await apiFetch('/api/settings/test-webhook', {
            method: 'POST',
            body: JSON.stringify({ field: btn.dataset.testWebhook })
          });
          showToast(res.ok ? `Webhook delivered cleanly (HTTP ${res.httpStatus || 200}).` : res.error || 'Webhook test failed.', !res.ok);
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });
  document.getElementById('btn-copy-wh-secret').addEventListener('click', () => {
    const val = document.getElementById('set-webhook-secret').value;
    if (val) copyText(val, 'Copied outbound webhook signing secret.');
  });

  document.getElementById('btn-forgot-password').addEventListener('click', () => {
    document.getElementById('auth-form').classList.add('hidden');
    document.getElementById('forgot-password-form').classList.remove('hidden');
    const prefill = document.getElementById('auth-email').value.trim();
    if (prefill) document.getElementById('forgot-email').value = prefill;
  });
  document.getElementById('btn-back-to-login').addEventListener('click', () => {
    document.getElementById('forgot-password-form').classList.add('hidden');
    document.getElementById('auth-form').classList.remove('hidden');
  });
  document.getElementById('forgot-password-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const btn = form.querySelector('button[type="submit"]');
    await withButtonBusy(btn, 'Sending...', async () => {
      try {
        const res = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          noAuth: true,
          body: JSON.stringify({ email: document.getElementById('forgot-email').value.trim() })
        });
        form.reset();
        showToast(res.message || 'If an account matches that email, we sent a password reset link.');
        closeModal('auth-modal');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
  document.getElementById('reset-password-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const btn = form.querySelector('button[type="submit"]');
    const pw = document.getElementById('reset-new-password').value;
    const confirm = document.getElementById('reset-confirm-password').value;
    if (pw !== confirm) {
      showToast('Passwords do not match.', true);
      return;
    }
    await withButtonBusy(btn, 'Saving...', async () => {
      try {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          noAuth: true,
          body: JSON.stringify({
            token: document.getElementById('reset-action-token').value.trim(),
            newPassword: pw
          })
        });
        if (res.token) {
          state.token = res.token;
          localStorage.setItem('vd_auth_token', res.token);
        }
        form.reset();
        closeModal('reset-password-modal');
        await hydrateSession();
        showToast(res.message || 'Password updated and signed in.');
        setActiveView('bounties');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('team-invite-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    await withButtonBusy(submitBtn, 'Inviting...', async () => {
      try {
        const pw = document.getElementById('team-inv-pass').value;
        const res = await apiFetch('/api/team', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('team-inv-name').value.trim(),
            email: document.getElementById('team-inv-email').value.trim(),
            workspaceRole: document.getElementById('team-inv-role').value,
            ...(pw ? { password: pw } : {})
          })
        });
        form.reset();
        showToast(
          res.inviteMode === 'email_link'
            ? 'Team invite sent with a secure 72-hour password setup link.'
            : 'Team seat added with temporary password.'
        );
        loadTeamMembers();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('change-password-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    await withButtonBusy(submitBtn, 'Updating...', async () => {
      try {
        const res = await apiFetch('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: document.getElementById('chg-cur-pass').value,
            newPassword: document.getElementById('chg-new-pass').value
          })
        });
        if (res.token) {
          state.token = res.token;
          localStorage.setItem('vd_auth_token', res.token);
        }
        form.reset();
        showToast('Password updated and all other devices signed out.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('set-logo-url').addEventListener('input', () => {
    state.logoDirty = true;
    state.clearLogoRequested = false;
    renderSettingsWhiteLabelPreview();
  });
  ['set-ws-name', 'set-slug', 'set-custom-domain', 'set-brand-color', 'set-white-label', 'set-points-label'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderSettingsWhiteLabelPreview);
    document.getElementById(id).addEventListener('change', renderSettingsWhiteLabelPreview);
  });
  document.getElementById('btn-clear-logo').addEventListener('click', () => {
    state.clearLogoRequested = true;
    state.pendingLogoDataUrl = '';
    document.getElementById('set-logo-url').value = '';
    document.getElementById('set-logo-file').value = '';
    renderSettingsWhiteLabelPreview();
    showToast('Logo marked for removal. Click Save Settings.');
  });
  document.getElementById('set-logo-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state.pendingLogoDataUrl = await compressImageToDataUrl(f, 512, 240000);
      state.clearLogoRequested = false;
      renderSettingsWhiteLabelPreview();
      showToast(`Logo "${f.name}" ready. Click Save Settings.`);
    } catch (err) {
      showToast(err.message, true);
      e.target.value = '';
    }
  });
  document.getElementById('settings-form').addEventListener('submit', handleSettingsSave);
  document.getElementById('btn-logout-all').addEventListener('click', handleLogoutAll);
  document.getElementById('btn-billing-portal').addEventListener('click', async () => {
    if (!state.workspace || state.workspace.plan === 'free' || !state.workspace.stripeCustomerId) {
      showToast('Available after activating a paid plan.', true);
      return;
    }
    try {
      const data = await apiFetch('/api/billing/portal', { method: 'POST', body: '{}' });
      if (data.portalUrl) window.location.href = data.portalUrl;
      else showToast(data.message || 'Stripe Billing Portal ready in live mode.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // SharedTerm B2B: Global Payout Calibration presets & Target ACV % auto-scaler
  document.querySelectorAll('.payout-scale-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const multiplier = Number(btn.dataset.scale || 1);
      await withButtonBusy(btn, 'Scaling...', async () => {
        try {
          const data = await apiFetch('/api/bounties/calibrate-payouts', {
            method: 'POST',
            body: JSON.stringify({ multiplier })
          });
          showToast(`Scaled ${data.updatedCount} activity payouts (${multiplier}x). New total: ${fmtCents(data.totalPayoutCents)}.`);
          loadBounties();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  });

  document.getElementById('payout-acv-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const btn = document.getElementById('btn-calibrate-acv');
    const targetAcvDollars = Number(document.getElementById('cal-acv')?.value || 36000);
    const maxBudgetPct = Number(document.getElementById('cal-pct')?.value || 10);
    await withButtonBusy(btn, 'Calibrating...', async () => {
      try {
        const data = await apiFetch('/api/bounties/calibrate-payouts', {
          method: 'POST',
          body: JSON.stringify({ targetAcvDollars, maxBudgetPct })
        });
        showToast(`Calibrated ${data.updatedCount} payouts to ${maxBudgetPct}% of $${targetAcvDollars.toLocaleString()} ACV (${fmtCents(data.totalPayoutCents)} total).`);
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // SharedTerm B2B: Non-Tangible Upgrade Catalog add button
  document.getElementById('btn-add-upgrade-item')?.addEventListener('click', () => {
    const title = document.getElementById('upg-new-title')?.value.trim();
    const category = document.getElementById('upg-new-cat')?.value || 'addon';
    const costDollars = Number(document.getElementById('upg-new-cost')?.value || 0);
    const quantityLabel = document.getElementById('upg-new-qty')?.value.trim() || '';
    const description = document.getElementById('upg-new-desc')?.value.trim() || '';
    if (!title || title.length < 2) {
      showToast('Enter an upgrade title first (e.g., +5 Additional User Seats).', true);
      return;
    }
    state.upgradeCatalogDraft.push({
      id: `upg_${Date.now().toString(36)}`,
      category,
      title,
      description,
      creditCostCents: Math.max(0, Math.round(costDollars * 100)),
      quantityLabel,
      active: true
    });
    document.getElementById('upg-new-title').value = '';
    document.getElementById('upg-new-cost').value = '';
    document.getElementById('upg-new-qty').value = '';
    document.getElementById('upg-new-desc').value = '';
    renderUpgradeCatalogEditor();
    showToast('Added upgrade option to draft. Click Save Settings to publish.');
  });

  // SharedTerm B2B: 1-Click Renewal Offer modal triggers & submission
  ['btn-open-offer-modal', 'btn-open-offer-modal-2', 'btn-open-offer-from-accounts'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', async (e) => {
      if (!state.customers.length && state.user) {
        const custData = await apiFetch('/api/customers').catch(() => ({ customers: [] }));
        state.customers = custData.customers || [];
      }
      openRenewalOfferModal('', e.currentTarget);
    });
  });

  document.getElementById('offer-customer')?.addEventListener('change', (e) => {
    const picked = state.customers.find((c) => c.id === e.target.value);
    if (!picked) return;
    document.getElementById('offer-contract-val').value = Math.round((picked.acvCents || 2400000) / 100);
    document.getElementById('offer-max-disc').value = Math.round((picked.renewalTargetCents || 240000) / 100);
    document.getElementById('offer-renewal-date').value = picked.renewalDate || '';
    document.getElementById('offer-title').value = `${picked.companyName} Earned Renewal Offer`;
  });

  document.getElementById('renewal-offer-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    await withButtonBusy(submitBtn, 'Creating Offer...', async () => {
      try {
        const multiYearTerms = [
          { years: 1, label: '1-Year Standard', termDiscountPct: 0, creditMultiplier: 1, bonusPerk: 'Standard earned credits' },
          {
            years: 2,
            label: '2-Year Growth',
            termDiscountPct: Number(document.getElementById('offer-yr2-disc').value || 8),
            creditMultiplier: Number(document.getElementById('offer-yr2-mult').value || 1.5),
            bonusPerk: document.getElementById('offer-yr2-perk').value.trim()
          },
          {
            years: 3,
            label: '3-Year Enterprise',
            termDiscountPct: Number(document.getElementById('offer-yr3-disc').value || 15),
            creditMultiplier: Number(document.getElementById('offer-yr3-mult').value || 2),
            bonusPerk: document.getElementById('offer-yr3-perk').value.trim()
          }
        ];
        const res = await apiFetch('/api/offers', {
          method: 'POST',
          body: JSON.stringify({
            customerId: document.getElementById('offer-customer').value,
            title: document.getElementById('offer-title').value.trim(),
            renewalDate: document.getElementById('offer-renewal-date').value,
            contractValueDollars: Number(document.getElementById('offer-contract-val').value || 0),
            maxDiscountDollars: Number(document.getElementById('offer-max-disc').value || 0),
            requiredActivities: Number(document.getElementById('offer-req-act').value || 2),
            expiresInDays: Number(document.getElementById('offer-expires-days').value || 60),
            personalNote: document.getElementById('offer-note').value.trim(),
            multiYearTerms,
            sendEmail: document.getElementById('offer-send-email').checked
          })
        });
        closeModal('renewal-offer-modal');
        const offerToast =
          res.emailDeliveryMode === 'resend'
            ? 'Renewal Offer created and emailed to champion!'
            : res.emailDeliveryMode === 'local'
              ? '1-Click Renewal Offer created! Email logged locally (copy link to share now).'
              : '1-Click Renewal Offer created!';
        showToast(offerToast);
        if (state.activeView === 'verify') {
          await loadVerifyView();
        } else {
          setActiveView('verify');
        }
        setTimeout(() => document.querySelector('#verify-subtabs [data-verify-tab="offers"]')?.click(), 120);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // SharedTerm B2B: Printable AP/AR Credit Memo modal actions
  document.getElementById('btn-print-credit-memo')?.addEventListener('click', () => {
    document.body.classList.add('printing-memo');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-memo'), 400);
  });

  document.getElementById('btn-copy-memo-summary')?.addEventListener('click', () => {
    const m = state.activeMemoData;
    if (!m) return;
    const summary = `CREDIT MEMO ${m.memoNumber}\nIssuer: ${m.issuer?.workspaceName || state.workspace?.name || 'SharedTerm'}\nBill To: ${m.account?.companyName || m.account?.contactName || 'Client Account'} (${m.account?.contactName || ''} <${m.account?.contactEmail || ''}>)\nInvoice Ref: ${m.invoiceRef || 'Next Renewal Invoice'}\nOriginal Credit: ${fmtCents(m.amountCents || 0, { exact: true })} | Applied: ${fmtCents(m.redeemedCents || 0, { exact: true })} | Open Balance: ${fmtCents(m.remainingCents || 0, { exact: true })}\nReason: ${m.notes || m.activity?.title || m.activity?.bountyTitle || 'Earned Renewal Credit'}`;
    copyText(summary, 'Copied AP/AR Credit Memo summary to clipboard.');
  });

  // SharedTerm B2B: Embedded VoC Hub listeners
  document.getElementById('btn-open-voc-drawer')?.addEventListener('click', () => {
    const drawer = document.getElementById('voc-log-drawer');
    if (drawer) {
      drawer.open = true;
      drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTimeout(() => document.getElementById('voc-title')?.focus(), 120);
    }
  });
  document.getElementById('btn-refresh-voc')?.addEventListener('click', loadVocView);
  document.getElementById('voc-filter-sentiment')?.addEventListener('change', renderVocHub);
  document.getElementById('voc-filter-status')?.addEventListener('change', renderVocHub);
  document.getElementById('voc-create-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    const npsRaw = document.getElementById('voc-nps').value.trim();
    await withButtonBusy(submitBtn, 'Logging...', async () => {
      try {
        await apiFetch('/api/voc', {
          method: 'POST',
          body: JSON.stringify({
            customerId: document.getElementById('voc-customer').value,
            theme: document.getElementById('voc-theme').value,
            npsScore: npsRaw === '' ? null : Number(npsRaw),
            title: document.getElementById('voc-title').value.trim(),
            body: document.getElementById('voc-body').value.trim()
          })
        });
        form.reset();
        const drawer = document.getElementById('voc-log-drawer');
        if (drawer) drawer.open = false;
        showToast('Logged Voice of Customer signal and updated ARR weights.');
        loadVocView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  try {
    const catalog = await apiFetch('/api/catalog', { noAuth: true });
    state.bountyTypes = catalog.bountyTypes || [];
    state.rewardRails = catalog.rewardRails || [];
    state.upgradeCategories = catalog.upgradeCategories || [];
    state.vocThemes = catalog.vocThemes || [];
    state.plans = catalog.plans || [];
    state.capabilities = catalog.capabilities || {};
  } catch {
    showToast('Could not load catalog. Please refresh.', true);
  }

  renderHeroDemo();
  updateRoiCalculator();
  renderOverviewBountyGrid();
  populateBountyFormSelects();
  renderPricingGrids();
  await hydrateSession();

  // Branded path routing: /j/<slug>, /p/<token>, /o/<offerToken>, or /<slug>
  const pathRaw = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (pathRaw.startsWith('o/')) {
    const offerTok = pathRaw.slice(2).split('/')[0];
    if (offerTok) {
      setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
      loadOfferByToken(offerTok);
      return;
    }
  }
  if (pathRaw.startsWith('j/')) {
    const slug = pathRaw.slice(2).split('/')[0];
    if (slug) {
      setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
      loadBrandJoinPortal(slug);
      return;
    }
  }
  if (pathRaw.startsWith('p/')) {
    const tok = pathRaw.slice(2).split('/')[0];
    if (tok) {
      setActiveView('portal', tok);
      return;
    }
  }
  if (pathRaw && /^[a-z0-9][a-z0-9-]{2,38}[a-z0-9]$/.test(pathRaw)) {
    setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
    loadBrandJoinPortal(pathRaw);
    return;
  }

  const rawHash = window.location.hash.replace(/^#/, '');
  const cleanHash = rawHash.split('?')[0];
  if (cleanHash.startsWith('offer/')) {
    setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
    loadOfferByToken(cleanHash.slice('offer/'.length));
    return;
  }
  if (cleanHash.startsWith('reset-password/')) {
    openResetPasswordModal(cleanHash.slice('reset-password/'.length), false);
    return;
  }
  if (cleanHash.startsWith('accept-invite/')) {
    openResetPasswordModal(cleanHash.slice('accept-invite/'.length), true);
    return;
  }
  if (cleanHash.startsWith('portal/')) {
    setActiveView('portal', cleanHash.slice('portal/'.length));
    return;
  }
  if (cleanHash.startsWith('join/')) {
    setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
    loadBrandJoinPortal(cleanHash.slice('join/'.length));
    return;
  }
  if (cleanHash) {
    setActiveView(cleanHash);
    return;
  }

  // Custom brand domain resolution (e.g., renewals.yourcompany.com)
  const host = window.location.hostname.toLowerCase();
  if (
    host &&
    host !== 'localhost' &&
    host !== '127.0.0.1' &&
    !host.endsWith('.sharedterm.com') &&
    host !== 'sharedterm.com'
  ) {
    try {
      const ctx = await apiFetch('/api/domain-context', { noAuth: true });
      if (ctx?.customDomainActive && ctx?.slug) {
        setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
        loadBrandJoinPortal(ctx.slug);
        return;
      }
    } catch {
      // Not a mapped custom domain; stay on overview
    }
  }
}

init();
