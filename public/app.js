const HERO_BIZ_MODES = {
  local: {
    kicker: 'VELVET ROAST REGULARS | PASS #CLUB-409',
    title: 'Maya Lin | Gold Regular (450 Roast Stamps)',
    goal: 60,
    footLeft: 'Ad spend saved (2 referred regulars): <strong class="mono-num">$240</strong>',
    footRight: 'Your reward cost:',
    items: [
      { title: 'Gift a Friend a Secret $20 Pass', detail: 'Shopify Code VD-SHOP-8A2F | Instant counter drop', amount: 20, earned: true },
      { title: 'Share Your Go-To Order Photo', detail: 'Exportable brand asset + Proof Wall consent', amount: 15, earned: true },
      { title: 'Taste-Test Autumn Espresso', detail: 'Feedback routed privately to Roaster Team', amount: 10, earned: true },
      { title: 'Free-Form Unboxing Story Drop', detail: 'Click to simulate unlocking +$15 voucher', amount: 15, earned: false }
    ]
  },
  smb: {
    kicker: 'OAKRIDGE HOME SERVICES | PASS #CLUB-218',
    title: 'Rachel Kim | VIP Client (1,500 Insider Points)',
    goal: 400,
    footLeft: 'Paid ad CPL avoided (2 warm bookings): <strong class="mono-num">$1,400</strong>',
    footRight: 'Earned invoice credits:',
    items: [
      { title: 'Refer a Neighbor or Peer', detail: 'Tracked Credit Note CN-2026-410290', amount: 150, earned: true },
      { title: 'Before & After Project Photo Story', detail: '100% Google/Yelp TOS-safe Proof Wall asset', amount: 100, earned: true },
      { title: '2-Min Post-Job Quality Check', detail: 'Sent straight to Operations lead', amount: 50, earned: true },
      { title: 'Annual Care Plan Early Renewal', detail: 'Click to simulate unlocking +$125 credit', amount: 125, earned: false }
    ]
  },
  saas: {
    kicker: 'NORTHSTAR LOGISTICS | PASS #CLUB-512',
    title: 'Hannah Park | Design Partner ($36,000/yr)',
    goal: 1500,
    footLeft: 'Blanket 20% renewal discount avoided: <strong class="mono-num">$7,200</strong>',
    footRight: 'Earned renewal credits:',
    items: [
      { title: '15-Min Buyer Reference Call', detail: 'Tracked Credit Note CN-2026-773104 | 90d burnout cap', amount: 350, earned: true },
      { title: '3-Min Case Study + Workflow Shot', detail: 'Published to Proof Wall + Press Kit Export', amount: 250, earned: true },
      { title: 'Warm Peer Referral Intro', detail: 'Routed to Sales/CRM + Renewal finance note', amount: 500, earned: true },
      { title: 'Beta Feature Stress Test', detail: 'Click to simulate unlocking +$150 credit', amount: 150, earned: false }
    ]
  }
};

const ENUM_LABELS = {
  shopify_discount: 'Shopify Code',
  credit_note: 'Credit Note',
  store_voucher: 'Store Voucher',
  stripe_credit: 'Stripe Credit',
  renewal_discount: 'Renewal Credit',
  usage_webhook: 'App Credits',
  custom_reward: 'VIP Perk',
  issued: 'Ready',
  partially_redeemed: 'Partial Balance',
  redeemed: 'Redeemed',
  revoked: 'Revoked',
  expired: 'Expired',
  proof_wall: 'Proof Wall',
  sales_csm_alert: 'Sales Alert',
  product_feedback: 'Product Team',
  none: 'Direct Perk',
  ap_ar: 'Finance / Billing',
  renewal: 'Renewal',
  crm: 'CRM Note',
  marketing: 'Marketing',
  photo: 'Customer Photo',
  unboxing: 'Unboxing',
  case_study: 'Case Study',
  referral_story: 'Referral Story',
  freeform: 'Brand Drop',
  review: 'Review',
  pending: 'Pending Review',
  approved: 'Approved',
  rejected: 'Declined',
  logged_local: 'Logged Locally',
  delivered: 'Delivered',
  info: 'Info',
  warning: 'Alert',
  critical: 'Action Needed'
};

function labelOf(key) {
  return ENUM_LABELS[key] || String(key || '').replace(/_/g, ' ');
}

function safeColor(c) {
  return /^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? c : '#0D7A52';
}

function safeImgSrc(u) {
  return /^(https:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(String(u || '')) ? u : '';
}

function isLightHex(hex) {
  const clean = safeColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function brandInitials(name) {
  const parts = String(name || 'Club').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'VD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const state = {
  token: localStorage.getItem('vd_auth_token') || '',
  user: null,
  workspace: null,
  plan: null,
  usage: null,
  bountyTypes: [],
  rewardRails: [],
  plans: [],
  bounties: [],
  customers: [],
  referenceCalls: [],
  submissions: [],
  instruments: [],
  assets: [],
  alerts: [],
  proofAssets: [],
  routingDeliveries: [],
  roiLedger: null,
  lastPlaybook: null,
  heroBiz: 'local',
  activeView: 'overview',
  overviewCycle: 'annual',
  settingsCycle: 'annual',
  authMode: 'signup',
  activePortalToken: '',
  activePortalData: null,
  portalPreviewMode: 'member',
  activeSubmitBounty: null,
  activeRefCustomerId: '',
  pendingLogoDataUrl: '',
  logoDirty: false,
  clearLogoRequested: false,
  pendingUploadAssetDataUrl: '',
  pendingUploadAssetName: '',
  lastModalTrigger: null
};

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtMoney(dollars) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(dollars || 0));
}

function fmtCents(cents) {
  return fmtMoney(Math.round(Number(cents || 0) / 100));
}

function showToast(msg, isError = false) {
  const region = document.getElementById('toast-region');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' is-error' : ''}`;
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => el.remove(), 4400);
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
    showToast('Could not copy automatically. Please highlight and copy the link.', true);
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

// ==================== UNIFIED MODAL CONTROLLER (ESC, BACKDROP, FOCUS TRAP) ====================
function getActiveModal() {
  const open = Array.from(document.querySelectorAll('.modal-backdrop')).filter((m) => !m.classList.contains('hidden'));
  return open.length ? open[open.length - 1] : null;
}

function openModal(id, triggerEl = document.activeElement, { preserveTrigger = false } = {}) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (!preserveTrigger) {
    state.lastModalTrigger = triggerEl instanceof HTMLElement ? triggerEl : null;
  }
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const focusable = modal.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)');
  if (focusable) setTimeout(() => focusable.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('hidden');
  const anyOpen = Array.from(document.querySelectorAll('.modal-backdrop')).some((m) => !m.classList.contains('hidden'));
  if (!anyOpen) document.body.style.overflow = '';
  if (state.lastModalTrigger && document.contains(state.lastModalTrigger) && typeof state.lastModalTrigger.focus === 'function') {
    state.lastModalTrigger.focus();
  }
}

function closeAllModals() {
  const hadOpen = Boolean(getActiveModal());
  document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
  document.body.style.overflow = '';
  if (hadOpen && state.lastModalTrigger && document.contains(state.lastModalTrigger) && typeof state.lastModalTrigger.focus === 'function') {
    state.lastModalTrigger.focus();
  }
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

function setActiveView(viewName, portalToken = '', opts = {}) {
  const valid = ['overview', 'bounties', 'customers', 'portal', 'verify', 'settings'];
  const target = valid.includes(viewName) ? viewName : 'overview';
  state.activeView = target;

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    const active = btn.dataset.view === target;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('is-visible', sec.dataset.viewPanel === target);
  });

  if (target !== 'portal') {
    setMemberShellMode(false);
  }

  if (target === 'portal' && portalToken) {
    state.activePortalToken = portalToken;
    state.portalPreviewMode = 'member';
    if (!opts.preserveUrl) history.replaceState(null, '', `#portal/${portalToken}`);
    setMemberShellMode(!state.user);
    if (!opts.skipLoad) loadPortalByToken(portalToken);
    return;
  }

  if (!opts.preserveUrl && window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }

  if (opts.skipLoad) return;

  if (target === 'bounties') loadBounties();
  else if (target === 'customers') loadCustomers();
  else if (target === 'portal') loadPortalForCurrentContext();
  else if (target === 'verify') loadVerifyView();
  else if (target === 'settings') loadSettingsView();
}

// ==================== AUTH ====================
function renderHeaderAuth() {
  const box = document.getElementById('header-actions');
  if (!state.user || !state.workspace) {
    box.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="btn-open-login">Sign In</button>
      <button type="button" class="btn btn-emerald btn-sm" id="btn-open-signup">Launch Free Club</button>
    `;
    document.getElementById('btn-open-login').addEventListener('click', () => openAuthModal('login'));
    document.getElementById('btn-open-signup').addEventListener('click', () => openAuthModal('signup'));
    return;
  }

  box.innerHTML = `
    <span class="user-chip">
      <span>${esc(state.workspace.name)}</span>
      <span class="user-plan-tag">${esc(state.workspace.plan)}</span>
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
  document.getElementById('verify-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('verify-authed-body').classList.toggle('hidden', !authed);
  document.getElementById('settings-auth-banner').classList.toggle('hidden', authed);
  document.getElementById('settings-authed-body').classList.toggle('hidden', !authed);
}

function openAuthModal(mode = 'signup') {
  state.authMode = mode;
  const isSignup = mode === 'signup';
  document.getElementById('auth-modal-title').textContent = isSignup ? 'Launch Your Free VouchDrop Club' : 'Sign In to VouchDrop';
  document.getElementById('auth-submit-btn').textContent = isSignup ? 'Launch Free Club' : 'Sign In';
  document.getElementById('signup-fields').classList.toggle('hidden', !isSignup);
  document.getElementById('auth-name').required = isSignup;
  document.getElementById('auth-tab-signup').classList.toggle('is-active', isSignup);
  document.getElementById('auth-tab-login').classList.toggle('is-active', !isSignup);
  openModal('auth-modal');
}

async function handleAuthSubmit(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const submitBtn = document.getElementById('auth-submit-btn');
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const name = document.getElementById('auth-name').value.trim();
  const workspaceName = document.getElementById('auth-workspace').value.trim();
  const businessType = document.getElementById('auth-business-type')?.value || 'brick_and_mortar';

  await withButtonBusy(submitBtn, state.authMode === 'signup' ? 'Launching Club...' : 'Signing In...', async () => {
    try {
      const endpoint = state.authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const body = state.authMode === 'signup' ? { name, workspaceName, businessType, email, password } : { email, password };
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body), noAuth: true });
      state.token = data.token;
      localStorage.setItem('vd_auth_token', data.token);
      form.reset();
      await hydrateSession();
      closeModal('auth-modal');
      showToast(
        state.authMode === 'signup'
          ? `Club "${data.workspace.name}" opened with 6 customizable tasks.`
          : `Signed in to ${data.workspace.name}.`
      );
      setActiveView('bounties');
    } catch (err) {
      showToast(err.message, true);
    }
  });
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
  state.token = '';
  state.user = null;
  state.workspace = null;
  state.plan = null;
  state.usage = null;
  state.bounties = [];
  state.customers = [];
  state.referenceCalls = [];
  state.submissions = [];
  state.instruments = [];
  state.assets = [];
  state.alerts = [];
  state.proofAssets = [];
  state.routingDeliveries = [];
  state.roiLedger = null;
  state.lastPlaybook = null;
  state.activePortalToken = '';
  state.activePortalData = null;
  state.portalPreviewMode = 'member';
  localStorage.removeItem('vd_auth_token');
  renderHeaderAuth();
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
    renderPricingGrids();
    syncAuthGates();
    apiFetch('/api/alerts?unread=1')
      .then((a) => updateNavAlertPill(a.unreadCount || 0))
      .catch(() => {});
  } catch {
    clearSession();
  }
}

// ==================== OVERVIEW: HERO DEMO, ROI CALC, MENU GRID, PRICING ====================
function renderHeroDemo() {
  const mode = HERO_BIZ_MODES[state.heroBiz] || HERO_BIZ_MODES.local;
  const total = mode.items.reduce((s, item) => s + (item.earned ? item.amount : 0), 0);
  const pct = Math.min(100, Math.round((total / mode.goal) * 100));

  document.getElementById('hero-demo-kicker').textContent = mode.kicker;
  document.getElementById('hero-demo-title').textContent = mode.title;
  document.getElementById('hero-demo-badge').textContent = `$${total.toLocaleString()} / $${mode.goal.toLocaleString()} UNLOCKED`;
  document.getElementById('hero-demo-bar').style.width = `${pct}%`;
  document.getElementById('hero-demo-foot-left').innerHTML = mode.footLeft;
  document.getElementById('hero-demo-foot-right').textContent = mode.footRight;
  document.getElementById('hero-demo-saved').textContent = `$${total.toLocaleString()}`;

  const list = document.getElementById('hero-demo-items');
  list.innerHTML = mode.items
    .map(
      (item, idx) => `
      <button type="button" class="ledger-item${item.earned ? ' is-earned' : ''}" data-demo-toggle="${idx}">
        <div>
          <strong>${esc(item.title)}</strong>
          <span>${esc(item.detail)}</span>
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

  document.getElementById('roi-customers-val').textContent = `${customers} customers`;
  document.getElementById('roi-acv-val').textContent = fmtMoney(acv);
  document.getElementById('roi-discount-rate-val').textContent = `${discRate}%`;
  document.getElementById('roi-blanket-pct-val').textContent = `${blanketPct}%`;

  const participating = Math.max(1, Math.round(customers * (discRate / 100)));
  const blanketGiven = participating * acv * (blanketPct / 100);
  const vouchdropCreditAvg = participating * acv * Math.min(0.06, (blanketPct / 100) * 0.35);
  const marginSaved = Math.max(0, Math.round(blanketGiven - vouchdropCreditAvg));
  const proofAssets = Math.round(participating * 1.5);
  const referrals = Math.max(2, Math.round(participating * 0.55));

  let rec = { name: 'Local & SMB', annualMonthly: 39 };
  if (customers > 5000) rec = { name: 'Scale', annualMonthly: 329 };
  else if (customers > 500) rec = { name: 'Growth', annualMonthly: 122 };

  const annualCost = rec.annualMonthly * 12;
  const multiple = Math.max(1, Math.round(marginSaved / annualCost));

  document.getElementById('roi-margin-saved').textContent = fmtMoney(marginSaved);
  document.getElementById('roi-proof-assets').textContent = `${proofAssets} photos & stories`;
  document.getElementById('roi-referrals').textContent = `${referrals} warm intros`;
  document.getElementById('roi-rec-plan').textContent = `${rec.name} ($${rec.annualMonthly}/mo annual)`;
  document.getElementById('roi-multiple').textContent = `${multiple}x`;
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
  const current = state.workspace?.plan || null;
  const rank = { free: 0, smb: 1, growth: 2, scale: 3 };

  el.innerHTML = state.plans
    .map((p) => {
      const price = cycle === 'annual' ? p.annualMonthlyPrice : p.monthlyPrice;
      const isCurrent = current === p.id;
      let label = p.id === 'free' ? 'Launch Free Club' : p.id === 'smb' ? 'Unlock White-Label' : `Unlock ${p.name}`;
      if (current) {
        if (isCurrent) label = 'Current Plan';
        else if (rank[p.id] > rank[current]) label = `Upgrade to ${p.name}`;
        else label = `Downgrade to ${p.name}`;
      }
      return `
        <article class="plan-card${p.id === 'smb' ? ' is-featured' : ''}">
          <div class="card-head-row">
            <h3>${esc(p.name)}</h3>
            <span class="status-badge${p.id === 'smb' ? ' is-emerald' : ''}">${esc(p.badge)}</span>
          </div>
          <p class="muted-text">${esc(p.tagline)}</p>
          <div>
            <span class="plan-price">$${price.toLocaleString()}</span>
            <span class="muted-text">/mo${p.monthlyPrice > 0 && cycle === 'annual' ? ' annual' : ''}</span>
            ${p.monthlyPrice > 0 && cycle === 'monthly' ? `<div class="muted-text" style="font-size:12px;">or $${p.annualMonthlyPrice}/mo billed yearly (save 18%)</div>` : ''}
          </div>
          <ul class="plan-list">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
          <button type="button" class="btn ${p.id === 'smb' ? 'btn-emerald' : 'btn-ink'} btn-full plan-select-btn" data-plan-id="${p.id}" data-cycle="${cycle}" ${isCurrent ? 'disabled' : ''}>${esc(label)}</button>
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
  if (!state.user) {
    openAuthModal('signup');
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
      showToast(`Applied ${data.appliedCount} recommended tasks & reward settings to your club.`);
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
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderBountiesList() {
  const listEl = document.getElementById('bounties-list');
  const ptsLbl = state.workspace?.pointsLabel || 'pts';
  if (!state.bounties.length) {
    listEl.innerHTML = '<div class="panel-card"><p class="muted-text">No tasks yet. Create your first a la carte task on the left or run the Playbook Generator above.</p></div>';
    return;
  }
  listEl.innerHTML = state.bounties
    .map(
      (b) => `
      <article class="bounty-row-card${b.active ? '' : ' is-paused'}">
        <div class="card-head-row">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="status-badge is-emerald">${esc(b.rewardLabel)}</span>
            <span class="micro-label">${esc(labelOf(b.rewardRail))}${b.discountPct > 0 ? ` &middot; ${b.discountPct}% Off` : ''} &middot; ${b.pointsValue || 0} ${esc(ptsLbl)}</span>
          </div>
          <span class="micro-label">${esc(labelOf(b.routingTarget))} | ${b.cooldownDays}d cap</span>
        </div>
        <h4>${esc(b.title)}</h4>
        <p class="muted-text">${esc(b.description)}</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-outline btn-sm bnt-edit-btn" data-id="${b.id}">Edit Task</button>
          <button type="button" class="btn btn-outline btn-sm bnt-toggle-btn" data-id="${b.id}" data-active="${b.active}">${b.active ? 'Pause' : 'Activate'}</button>
          <button type="button" class="btn btn-ghost btn-sm bnt-del-btn" data-id="${b.id}">Delete</button>
        </div>
      </article>`
    )
    .join('');

  listEl.querySelectorAll('.bnt-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = state.bounties.find((x) => x.id === btn.dataset.id);
      if (!b) return;
      document.getElementById('edit-bnt-id').value = b.id;
      document.getElementById('edit-bnt-title').value = b.title;
      document.getElementById('edit-bnt-desc').value = b.description;
      document.getElementById('edit-bnt-rail').value = b.rewardRail;
      document.getElementById('edit-bnt-dollars').value = Math.round((b.rewardAmountCents || 0) / 100);
      document.getElementById('edit-bnt-points').value = b.pointsValue || 0;
      document.getElementById('edit-bnt-disc').value = b.discountPct || 0;
      document.getElementById('edit-bnt-label').value = b.rewardLabel;
      openModal('bounty-edit-modal', btn);
    });
  });

  listEl.querySelectorAll('.bnt-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextActive = btn.dataset.active !== 'true';
      try {
        await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ active: nextActive }) });
        showToast(nextActive ? 'Task activated.' : 'Task paused.');
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  listEl.querySelectorAll('.bnt-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'DELETE' });
        showToast('Task removed from a la carte menu.');
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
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
        rewardRail: document.getElementById('edit-bnt-rail').value,
        rewardDollars: Number(document.getElementById('edit-bnt-dollars').value),
        pointsValue: Number(document.getElementById('edit-bnt-points').value),
        discountPct: Number(document.getElementById('edit-bnt-disc').value || 0),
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

// ==================== VIEW 3: MEMBERS, QR DISTRIBUTION & ACCOUNT NOTES ====================
function renderDistributionStrip() {
  if (!state.workspace) return;
  const slug = state.workspace.slug;
  document.getElementById('dist-hosted-url').textContent = `${window.location.origin}/${slug}`;
  document.getElementById('dist-custom-domain').textContent = state.workspace.customDomain
    ? `https://${state.workspace.customDomain}`
    : 'Configure in White-Label';
  document.getElementById('dist-qr-url').textContent = `${window.location.origin}/#join/${slug}`;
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
  const ptsLbl = state.workspace?.pointsLabel || 'Points';
  const query = (document.getElementById('cust-search')?.value || '').trim().toLowerCase();
  const refFilter = document.getElementById('cust-filter-ref')?.value || 'all';

  const filtered = state.customers.filter((c) => {
    const matchesQ =
      !query ||
      `${c.contactName} ${c.companyName} ${c.contactEmail} ${c.memberCode} ${c.tier}`.toLowerCase().includes(query);
    const matchesRef =
      refFilter === 'all' ||
      (refFilter === 'eligible' && c.referenceStatus.eligible) ||
      (refFilter === 'cooldown' && !c.referenceStatus.eligible);
    return matchesQ && matchesRef;
  });

  if (!filtered.length) {
    el.innerHTML =
      '<div class="panel-card"><p class="muted-text">No matching members yet. Share your Counter QR / Brand Link above or add your first member profile.</p></div>';
    return;
  }

  el.innerHTML = filtered
    .map((c) => {
      const refBadgeClass = c.referenceStatus.eligible ? 'is-emerald' : 'is-amber';
      return `
        <article class="customer-card">
          <div class="card-head-row">
            <div>
              <h3>${esc(c.contactName)} <span class="muted-text" style="font-weight:400;">(${esc(c.companyName)})</span></h3>
              <span class="muted-text">${esc(c.contactEmail)} | ${esc(c.memberCode || 'CLUB')} | ${esc(c.tier || 'Regular')}</span>
            </div>
            <span class="status-badge is-emerald">${Number(c.pointsBalance || 0).toLocaleString()} ${esc(ptsLbl)}</span>
          </div>

          <div>
            <div class="card-head-row" style="margin-bottom:5px;">
              <span class="micro-label">REWARD PROGRESS (MILESTONE ${esc(c.renewalDate || 'TBD')})</span>
              <span class="mono-val">${fmtCents(c.creditsEarnedCents)} / ${fmtCents(c.renewalTargetCents)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${c.renewalProgressPct}%;"></div>
            </div>
            <span class="muted-text" style="font-size:12px;">Open codes: ${c.activeInstrumentCount || 0} (${fmtCents(c.openCreditBalanceCents || 0)}) | Notes: ${c.noteCount || 0} | Assets: ${c.assetCount || 0}</span>
          </div>

          <div class="card-head-row">
            <span class="status-badge ${refBadgeClass}">${esc(c.referenceStatus.reason)}</span>
          </div>

          <div class="panel-actions">
            <button type="button" class="btn btn-ink btn-sm cust-profile-btn" data-id="${c.id}">Profile &amp; Notes</button>
            <button type="button" class="btn btn-emerald btn-sm cust-open-portal-btn" data-token="${esc(c.magicToken)}">Open Pass</button>
            <button type="button" class="btn btn-outline btn-sm cust-send-link-btn" data-id="${c.id}">Email Pass</button>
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
        showToast('Member Pass magic-link email dispatched.');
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
  body.innerHTML = '<p class="muted-text">Loading customer profile...</p>';

  try {
    const data = await apiFetch(`/api/customers/${customerId}`);
    const { customer, instruments, notes, assets } = data;
    const hasCrmWh = Boolean(state.workspace?.crmWebhookUrl);
    const hasAparWh = Boolean(state.workspace?.aparWebhookUrl);
    const openCodes = instruments.filter((i) => i.status !== 'redeemed' && i.status !== 'revoked');

    document.getElementById('profile-modal-title').textContent = `${customer.contactName} (${customer.companyName}) | ${customer.memberCode}`;
    body.innerHTML = `
      <div class="roi-breakdown-grid" style="margin-bottom:14px;">
        <div class="roi-stat"><span class="roi-stat-label">Tier &amp; Points</span><strong>${esc(customer.tier)} | ${Number(customer.pointsBalance || 0)} pts</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Credits Earned</span><strong class="mono-num">${fmtCents(customer.creditsEarnedCents)}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Tracked Codes</span><strong class="mono-num">${instruments.length}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Uploaded Assets</span><strong class="mono-num">${assets.length}</strong></div>
      </div>

      <form id="profile-note-form" class="auth-form" style="padding:14px;background:var(--paper);border:1.5px solid var(--ink);margin-bottom:14px;">
        <strong>Log Note for CRM, Finance / Billing, or Renewals</strong>
        <div class="two-col-inputs">
          <div>
            <label class="micro-label" for="note-cat">Category</label>
            <select id="note-cat" class="select-input">
              <option value="ap_ar">Finance / Invoice Credit</option>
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
        <datalist id="note-cn-list">${openCodes.map((c) => `<option value="${esc(c.code)}">${esc(c.code)} (${fmtCents(c.remainingCents)})</option>`).join('')}</datalist>
        <textarea id="note-body" rows="2" class="text-input" placeholder="e.g., Apply $250 credit note CN-2026-4812 to Q4 renewal invoice." required aria-label="Account note body"></textarea>
        <button type="submit" class="btn btn-emerald btn-sm">Save &amp; Route Note</button>
      </form>

      <h4 style="margin-bottom:8px;">CRM &amp; Finance Notes (${notes.length})</h4>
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

      <h4 style="margin-bottom:8px;">Tracked Codes &amp; Credit Notes (${instruments.length})</h4>
      <div style="margin-bottom:14px;">
        ${
          instruments.length
            ? instruments
                .map(
                  (i) => `<div class="delivery-row">
                    <div class="card-head-row">
                      <strong class="mono-val">${esc(i.code)}</strong>
                      <span class="status-badge ${i.status === 'redeemed' ? '' : 'is-emerald'}">${esc(labelOf(i.status))} (${fmtCents(i.remainingCents)} avail)</span>
                    </div>
                    <span class="muted-text">${esc(labelOf(i.instrumentType))} | ${esc(i.memo || '')}</span>
                  </div>`
                )
                .join('')
            : '<p class="muted-text">No tracked codes issued to this member yet.</p>'
        }
      </div>

      <h4 style="margin-bottom:8px;">Uploaded Brand Assets (${assets.length})</h4>
      <div>
        ${
          assets.length
            ? assets
                .map((a) => {
                  const img = safeImgSrc(a.dataUrl);
                  return `<div class="delivery-row">
                    <div class="card-head-row">
                      <strong>${esc(a.title)}</strong>
                      <span class="status-badge ${a.usageRightsGranted ? 'is-emerald' : 'is-amber'}">${a.usageRightsGranted ? 'Rights Cleared' : 'Internal Only'}</span>
                    </div>
                    ${img ? `<img src="${esc(img)}" alt="${esc(a.title)}" style="max-height:110px;width:auto;object-fit:contain;border:1px solid var(--ink);" />` : ''}
                    <span class="muted-text">"${esc(a.caption)}"</span>
                  </div>`;
                })
                .join('')
            : '<p class="muted-text">No uploaded photos or stories from this member yet.</p>'
        }
      </div>
    `;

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
          showToast('Note logged to customer profile.');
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
    showToast('Member profile created with zero-password magic link.');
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

// ==================== VIEW 4: WALK-IN QR JOIN & WHITE-LABEL MEMBER PASS ====================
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
    ? 'Walk-In QR Preview (Add a Member to Preview Pass)'
    : state.portalPreviewMode === 'walkin'
      ? 'Back to Member Pass'
      : 'Preview Walk-In QR Screen';
}

async function loadBrandJoinPortal(slug) {
  const container = document.getElementById('portal-content');
  state.portalPreviewMode = 'walkin';
  updatePortalPreviewToggleBtn();
  setMemberShellMode(!state.user);
  const bar = document.getElementById('portal-vendor-bar');
  if (bar) bar.classList.toggle('hidden', !state.user);
  container.innerHTML = '<div class="panel-card"><p class="muted-text">Opening club pass...</p></div>';
  try {
    const data = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}`, { noAuth: true });
    const ws = data.workspace;
    const accent = safeColor(ws.brandColor);
    const logo = safeImgSrc(ws.logoUrl);
    const btnFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
    const accentText = isLightHex(accent) ? '#11211B' : accent;
    const refCode = getReferralParam();
    const sealHtml = logo
      ? `<img src="${esc(logo)}" alt="${esc(ws.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
      : `<span class="portal-brand-seal" style="background:${accent};color:${btnFg};">${esc(brandInitials(ws.name))}</span>`;

    container.innerHTML = `
      <div class="portal-hero-banner" style="border-top: 6px solid ${accent};max-width:680px;margin:0 auto;">
        <div class="card-head-row">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            ${sealHtml}
            <div style="min-width:0;">
              <span class="eyebrow" style="color:${accentText};">${esc(ws.name)} PRIVATE REGULARS CLUB</span>
              <h2>You're invited in. Zero password needed.</h2>
              <p class="muted-text">Grab your insider pass in 10 seconds to unlock secret drops, instant checkout perks, and store credits whenever you share a photo or refer a friend.</p>
            </div>
          </div>
        </div>

        ${
          refCode
            ? `<div class="viral-share-box" style="margin-top:4px;">
                 <div>
                   <span class="micro-label" style="color:#7A4D04;">FRIEND INVITE RECOGNIZED</span>
                   <div class="viral-share-quote">Invited by Pass #${esc(refCode)} &middot; Your welcome pass is waiting inside.</div>
                 </div>
               </div>`
            : ''
        }

        <div class="auth-tabs" style="margin-top:8px;">
          <button type="button" class="auth-tab is-active" id="join-tab-new">New Regular (Instant Pass)</button>
          <button type="button" class="auth-tab" id="join-tab-email">Returning? Email My Pass</button>
        </div>

        <form id="walkin-join-form" class="auth-form">
          <div id="walkin-new-fields">
            <label class="micro-label" for="wk-name">Your Name</label>
            <input type="text" id="wk-name" class="text-input" placeholder="Maya Lin" required />
          </div>
          <label class="micro-label" for="wk-email">Your Email (for voucher &amp; pass delivery)</label>
          <input type="email" id="wk-email" class="text-input" placeholder="maya@example.com" required />
          <button type="submit" class="btn btn-brand btn-full" id="wk-submit-btn" style="background:${accent};color:${btnFg};">Get My Instant Member Pass</button>
        </form>

        ${
          data.featuredRewards?.length
            ? `<div style="margin-top:12px;padding-top:12px;border-top:1.5px dashed var(--border);">
                <span class="micro-label" style="margin-bottom:8px;">WHAT INSIDERS UNLOCK</span>
                ${data.featuredRewards.map((r) => `<div class="delivery-row" style="margin-bottom:6px;"><div class="card-head-row"><strong>${esc(r.title)}</strong><span class="status-badge" style="background:${accent};color:${btnFg};">${esc(r.rewardLabel)}</span></div></div>`).join('')}
              </div>`
            : ''
        }
        ${ws.whiteLabelEnabled ? '' : '<p class="muted-text" style="font-size:11px;margin-top:8px;">Powered by VouchDrop</p>'}
      </div>
    `;

    let joinMode = 'new';
    document.getElementById('join-tab-new').addEventListener('click', () => {
      joinMode = 'new';
      document.getElementById('join-tab-new').classList.add('is-active');
      document.getElementById('join-tab-email').classList.remove('is-active');
      document.getElementById('walkin-new-fields').classList.remove('hidden');
      document.getElementById('wk-name').required = true;
      document.getElementById('wk-submit-btn').textContent = 'Get My Instant Member Pass';
    });
    document.getElementById('join-tab-email').addEventListener('click', () => {
      joinMode = 'email';
      document.getElementById('join-tab-email').classList.add('is-active');
      document.getElementById('join-tab-new').classList.remove('is-active');
      document.getElementById('walkin-new-fields').classList.add('hidden');
      document.getElementById('wk-name').required = false;
      document.getElementById('wk-submit-btn').textContent = 'Email Me My Private Pass Link';
    });

    document.getElementById('walkin-join-form').addEventListener('submit', async (evt) => {
      evt.preventDefault();
      const submitBtn = document.getElementById('wk-submit-btn');
      const email = document.getElementById('wk-email').value.trim();
      const name = document.getElementById('wk-name').value.trim();
      await withButtonBusy(submitBtn, joinMode === 'email' ? 'Sending Pass...' : 'Opening Pass...', async () => {
        try {
          if (joinMode === 'email') {
            const r = await apiFetch(`/api/portal/email-access/${encodeURIComponent(slug)}`, {
              method: 'POST',
              body: JSON.stringify({ email, name }),
              noAuth: true
            });
            showToast(r.message || 'Check your inbox for your private pass link!');
          } else {
            const r = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}`, {
              method: 'POST',
              body: JSON.stringify({ name, email, referredByCode: refCode || undefined }),
              noAuth: true
            });
            if (r.magicToken) {
              showToast(`Welcome in, ${name}! Your Member Pass is ready.`);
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
              showToast(r.message || 'Welcome back! Check your email for your private Member Pass link.');
            }
          }
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="panel-card"><h3>Club Not Found</h3><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

async function loadPortalForCurrentContext() {
  const bar = document.getElementById('portal-vendor-bar');
  state.portalPreviewMode = 'member';
  updatePortalPreviewToggleBtn();
  if (state.user) {
    setMemberShellMode(false);
    bar.classList.remove('hidden');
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
    select.innerHTML = '<option value="">No members yet</option>';
    if (state.workspace?.slug) {
      await loadBrandJoinPortal(state.workspace.slug);
    }
    return;
  } else {
    bar.classList.add('hidden');
  }

  if (state.activePortalToken) {
    await loadPortalByToken(state.activePortalToken);
  }
}

async function loadPortalByToken(magicToken) {
  try {
    state.portalPreviewMode = 'member';
    updatePortalPreviewToggleBtn();
    const data = await apiFetch(`/api/portal/${encodeURIComponent(magicToken)}`, { noAuth: true });
    state.activePortalData = data;
    renderCustomerPortal(data);
  } catch (err) {
    document.getElementById('portal-content').innerHTML = `<div class="panel-card"><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

function getFriendShareText(workspace, customer) {
  const shareHost = workspace.whiteLabelEnabled && workspace.customDomain ? workspace.customDomain : `${window.location.host}/${workspace.slug}`;
  return `Psst - I'm in the ${workspace.name} Regulars Club and have a secret welcome pass with your name on it. Grab it here: https://${shareHost}?ref=${customer.memberCode}`;
}

function renderCustomerPortal(data) {
  const { workspace, customer, bounties, submissions, instruments = [] } = data;
  const container = document.getElementById('portal-content');
  const accent = safeColor(workspace.brandColor);
  const accentFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
  const accentText = isLightHex(accent) ? '#11211B' : accent;
  const ptsLbl = workspace.pointsLabel || 'Points';
  const safeLogo = safeImgSrc(workspace.logoUrl);
  const logoHtml = safeLogo
    ? `<img src="${esc(safeLogo)}" alt="${esc(workspace.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
    : `<span class="portal-brand-seal" style="background:${accent};color:${accentFg};">${esc(brandInitials(workspace.name))}</span>`;
  const friendShareText = getFriendShareText(workspace, customer);
  const refBounty = bounties.find((b) => b.bountyType === 'referral');
  const refHookHeadline = refBounty
    ? `GIFT A FRIEND A WELCOME PASS, UNLOCK ${refBounty.rewardLabel.toUpperCase()}`
    : 'GIFT A FRIEND A WELCOME PASS, UNLOCK YOUR NEXT DROP';

  container.innerHTML = `
    <div class="portal-hero-banner" style="border-top: 6px solid ${accent};">
      <div class="card-head-row">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          ${logoHtml}
          <div style="min-width:0;">
            <span class="eyebrow" style="color:${accentText};">${esc(workspace.name)} ${workspace.whiteLabelEnabled ? 'PRIVATE REGULARS CLUB' : 'MEMBER CLUB'}</span>
            <h2>You're on the list, ${esc(customer.contactName)}.</h2>
            <span class="muted-text">Insider status: <strong>${esc(customer.tier || 'Regular')}</strong> &middot; Pass ${esc(customer.memberCode || 'MEMBER')} &middot; Zero passwords required</span>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span class="status-badge" style="background:${accent};color:${accentFg};border-color:var(--ink);">${Number(customer.pointsBalance || 0).toLocaleString()} ${esc(ptsLbl)}</span>
          <span class="status-badge">${fmtCents(customer.creditsEarnedCents)} EARNED</span>
        </div>
      </div>

      <div>
        <div class="card-head-row" style="margin-bottom:6px;">
          <span class="micro-label">INSIDER GOAL PROGRESS (${fmtCents(customer.renewalTargetCents)} GOAL)</span>
          <span class="mono-val">${customer.renewalProgressPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${customer.renewalProgressPct}%;background:${accent};"></div>
        </div>
      </div>

      <!-- 1-Tap Viral Friend Gift Pass Hook -->
      <div class="viral-share-box">
        <div>
          <span class="micro-label" style="color:#7A4D04;">${esc(refHookHeadline)}</span>
          <div class="viral-share-quote">"Psst - I have a secret ${esc(workspace.name)} welcome pass with your name on it..."</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ink btn-sm" id="btn-copy-friend-pass">Copy Friend Invite</button>
          <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="sms:?body=${encodeURIComponent(friendShareText)}">Text a Friend</a>
        </div>
      </div>
    </div>

    <!-- Free-Form Submission & Brand Asset Drop -->
    <div class="panel-card" style="margin-bottom:20px;border-left:5px solid ${accent};">
      <div class="card-head-row">
        <div>
          <span class="micro-label" style="color:${accentText};">INSIDER FAST-TRACK &middot; NO PASSWORD NEEDED</span>
          <h3>Share a Favorite Moment or Introduce a Friend</h3>
          <p class="muted-text">Got a great photo, quick shoutout, or a friend who would love ${esc(workspace.name)}? Share it in 20 seconds and we will load ${esc(ptsLbl)} right onto your pass.</p>
        </div>
        <button type="button" class="btn btn-brand btn-sm" id="btn-open-freeform" style="background:${accent};color:${accentFg};">Share Photo or Note</button>
      </div>
    </div>

    ${
      instruments.length
        ? `<div class="panel-card" style="margin-bottom:20px;">
            <h3>Your Active Reward Codes &amp; Credit Notes</h3>
            <div style="margin-top:10px;">
              ${instruments
                .map((i) => {
                  const guide =
                    i.instrumentType === 'shopify_discount'
                      ? 'Apply at Shopify checkout'
                      : i.instrumentType === 'credit_note'
                        ? 'Applied to your invoice or renewal'
                        : 'Show at checkout counter';
                  return `<div class="delivery-row">
                    <div class="card-head-row">
                      <div>
                        <strong class="mono-val">${esc(i.code)}</strong>
                        <span class="muted-text" style="margin-left:8px;font-size:12px;">${guide}</span>
                      </div>
                      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                        <span class="status-badge" style="${i.status === 'redeemed' || i.status === 'revoked' ? '' : `background:${accent};color:${accentFg};`}">${esc(labelOf(i.status))} | ${fmtCents(i.remainingCents)} avail</span>
                        ${i.status !== 'redeemed' && i.status !== 'revoked' ? `<button type="button" class="btn btn-outline btn-sm copy-code-btn" data-code="${esc(i.code)}">Copy Code</button>` : ''}
                      </div>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div class="section-header" style="margin-bottom:16px;">
      <h3>A La Carte Perks Menu</h3>
    </div>
    <div class="portal-bounties-grid">
      ${bounties
        .map(
          (b) => `
          <article class="panel-card">
            <div class="card-head-row">
              <span class="status-badge" style="background:${accent};color:${accentFg};">${esc(b.rewardLabel)}</span>
              <span class="micro-label">${Number(b.pointsValue || 0)} ${esc(ptsLbl)}</span>
            </div>
            <h4>${esc(b.title)}</h4>
            <p class="muted-text" style="flex:1;">${esc(b.description)}</p>
            <button type="button" class="btn btn-ink btn-full portal-claim-btn" data-bounty-id="${b.id}">Unlock This Perk</button>
          </article>`
        )
        .join('')}
    </div>

    <div class="panel-card" style="margin-top:20px;">
      <h3>Your Recent Insider Activity (${submissions.length})</h3>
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
                <span class="muted-text">${s.voucherCode ? `Code: ${esc(s.voucherCode)} | ` : ''}Submitted ${esc(s.createdAt.slice(0, 10))}</span>
              </div>`
              )
              .join('')
          : '<p class="muted-text" style="margin-top:8px;">No submissions yet. Pick a perk above or share a quick photo/referral anytime.</p>'
      }
      ${workspace.whiteLabelEnabled ? '' : '<p class="muted-text" style="margin-top:12px;font-size:11px;">Powered by VouchDrop</p>'}
    </div>
  `;

  document.getElementById('btn-copy-friend-pass').addEventListener('click', () => {
    copyText(friendShareText, 'Friend invite copied! Paste in any text or DM.');
  });

  container.querySelectorAll('.copy-code-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyText(btn.dataset.code, `Copied code ${btn.dataset.code}`);
    });
  });

  document.getElementById('btn-open-freeform').addEventListener('click', (e) => {
    openSubmitModal(
      {
        id: 'freeform',
        bountyType: 'freeform',
        title: `Share a Favorite Moment or Friend Intro`,
        description: `Upload a photo (automatically resized from your phone), share a shoutout, or introduce a friend to ${workspace.name}.`
      },
      e.currentTarget
    );
  });

  container.querySelectorAll('.portal-claim-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bounty = bounties.find((b) => b.id === btn.dataset.bountyId);
      if (bounty) openSubmitModal(bounty, btn);
    });
  });
}

function openSubmitModal(bounty, triggerEl) {
  state.activeSubmitBounty = bounty;
  state.pendingUploadAssetDataUrl = '';
  state.pendingUploadAssetName = '';
  document.getElementById('submit-modal-title').textContent = bounty.title;
  document.getElementById('submit-modal-desc').textContent = bounty.description || '';

  const fieldsEl = document.getElementById('submit-dynamic-fields');
  let html = '';

  if (bounty.bountyType === 'referral') {
    const shareText =
      state.activePortalData?.workspace && state.activePortalData?.customer
        ? getFriendShareText(state.activePortalData.workspace, state.activePortalData.customer)
        : '';
    html += `
      ${
        shareText
          ? `<div class="viral-share-box" style="margin-bottom:10px;">
               <div>
                 <span class="micro-label" style="color:#7A4D04;">FASTEST WAY: TEXT YOUR PERSONAL INVITE</span>
                 <div style="font-size:12.5px;margin-top:2px;">Or fill out the warm intro below so our team rolls out the red carpet.</div>
               </div>
               <div style="display:flex;gap:8px;flex-wrap:wrap;">
                 <button type="button" class="btn btn-ink btn-sm" id="modal-copy-friend-pass">Copy Invite</button>
                 <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="sms:?body=${encodeURIComponent(shareText)}">Text a Friend</a>
               </div>
             </div>`
          : ''
      }
      <label class="micro-label" for="sub-pname">Friend or Peer Name</label>
      <input type="text" id="sub-pname" class="text-input" required placeholder="Jamie Morgan" />
      <label class="micro-label" for="sub-pemail">Friend or Peer Email</label>
      <input type="email" id="sub-pemail" class="text-input" required placeholder="jamie@company.com" />
      <label class="micro-label" for="sub-pcomp">Company / Neighborhood (Optional)</label>
      <input type="text" id="sub-pcomp" class="text-input" placeholder="Northside Studio" />
      <label class="micro-label" for="sub-notes">Intro Note</label>
      <textarea id="sub-notes" rows="2" class="text-input" placeholder="Why they would love us..."></textarea>
    `;
  } else {
    html += `
      ${
        bounty.bountyType === 'freeform'
          ? `<label class="micro-label" for="sub-ff-title">What are you sharing?</label>
             <input type="text" id="sub-ff-title" class="text-input" placeholder="e.g., Morning order photo, Friend intro, Favorite win" required />
             <label class="micro-label" for="sub-ff-cat">Category</label>
             <select id="sub-ff-cat" class="select-input">
               <option value="photo">Customer Photo / Product Shot</option>
               <option value="unboxing">Unboxing / In-Use Moment</option>
               <option value="case_study">Mini Case Study / Win</option>
               <option value="referral_story">Warm Friend / Peer Referral</option>
               <option value="freeform">Other Insider Note</option>
             </select>`
          : ''
      }
      <label class="micro-label" for="sub-notes">Your Story, Caption, Feedback, or Link</label>
      <textarea id="sub-notes" rows="3" class="text-input" required placeholder="Tell us what you loved, share a quick tip, or paste your social post link..."></textarea>
      <label class="micro-label" for="sub-file">Attach Photo / Screenshot (Auto-compressed from phone camera)</label>
      <input type="file" id="sub-file" class="text-input" accept="image/png,image/jpeg,image/webp,image/gif" />
      <div id="sub-file-preview" class="hidden" style="margin-top:6px;"></div>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-consent" checked />
        <span>Yes, you have permission to feature my quote or photo on your Proof Wall &amp; brand channels</span>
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
    modalCopyBtn.addEventListener('click', () => copyText(shareText, 'Friend invite copied!'));
  }

  const fileInput = document.getElementById('sub-file');
  const previewBox = document.getElementById('sub-file-preview');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const compressed = await compressImageToDataUrl(f);
        state.pendingUploadAssetDataUrl = compressed;
        state.pendingUploadAssetName = f.name;
        previewBox.classList.remove('hidden');
        previewBox.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><img src="${esc(compressed)}" alt="Upload preview" style="height:54px;width:54px;object-fit:cover;border:1.5px solid var(--ink);" /><span class="muted-text" style="font-size:12px;">${esc(f.name)} ready</span><button type="button" class="btn btn-ghost btn-sm" id="btn-rm-upload">Remove</button></div>`;
        document.getElementById('btn-rm-upload').addEventListener('click', () => {
          state.pendingUploadAssetDataUrl = '';
          state.pendingUploadAssetName = '';
          fileInput.value = '';
          previewBox.classList.add('hidden');
        });
      } catch (err) {
        showToast(err.message, true);
        fileInput.value = '';
      }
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
    payload.prospectCompany = document.getElementById('sub-pcomp').value.trim();
    payload.context = document.getElementById('sub-notes').value.trim();
  } else {
    payload.notes = document.getElementById('sub-notes').value.trim();
    payload.outcome = payload.notes;
  }

  const body = {
    bountyId: bounty.id,
    freeformTitle: document.getElementById('sub-ff-title')?.value.trim() || undefined,
    assetCategory: document.getElementById('sub-ff-cat')?.value || undefined,
    assetDataUrl: state.pendingUploadAssetDataUrl || undefined,
    assetFileName: state.pendingUploadAssetName || undefined,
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
      state.pendingUploadAssetDataUrl = '';
      closeModal('submit-modal');
      showToast(res.autoFulfilled ? 'Perk unlocked and code issued!' : 'Sent! You will receive your reward as soon as the team nods.');
      loadPortalByToken(state.activePortalToken);
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 5: LEDGER, SHOPIFY/CN, ALERTS & ASSET EXPORT ====================
function syncIssueInstrumentForm() {
  const type = document.getElementById('inst-type')?.value;
  const pctWrap = document.getElementById('inst-pct-wrap');
  if (pctWrap) pctWrap.classList.toggle('hidden', type === 'credit_note');
}

async function loadVerifyView() {
  syncAuthGates();
  if (!state.user) return;
  try {
    const [subData, alertData, instData, custData] = await Promise.all([
      apiFetch('/api/submissions'),
      apiFetch('/api/alerts'),
      apiFetch('/api/instruments'),
      apiFetch('/api/customers')
    ]);
    state.submissions = subData.submissions || [];
    state.proofAssets = subData.proofAssets || [];
    state.routingDeliveries = subData.routingDeliveries || [];
    state.roiLedger = subData.roiLedger;
    state.assets = subData.assets || [];
    state.alerts = alertData.alerts || [];
    state.instruments = instData.instruments || [];
    state.customers = custData.customers || [];

    const custSel = document.getElementById('inst-customer');
    custSel.innerHTML = state.customers
      .map((c) => `<option value="${c.id}">${esc(c.contactName)} (${esc(c.companyName)})</option>`)
      .join('');

    updateNavAlertPill(alertData.unreadCount || 0);
    renderRoiKpis(alertData.metrics);
    renderMerchantAlerts(alertData.alerts || [], alertData.unreadCount || 0);
    renderInstrumentsLedger(state.instruments);
    renderSubmissionsQueue();
    renderRoutingLog();
    renderCustomerAssetsVault(state.assets);
    renderProofWall();
    syncIssueInstrumentForm();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderRoiKpis(metrics = {}) {
  const l = state.roiLedger || {};
  document.getElementById('roi-kpi-strip').innerHTML = `
    <div class="kpi-box"><span class="micro-label">UNREDEEMED EXPOSURE</span><strong class="mono-num" style="color:${metrics.thresholdExceeded ? '#8A5804' : 'var(--ink)'};">${fmtCents(metrics.totalExposureCents || 0)}</strong></div>
    <div class="kpi-box"><span class="micro-label">CREDITS REDEEMED</span><strong class="mono-num accent-emerald">${fmtCents(metrics.totalRedeemedCents || 0)}</strong></div>
    <div class="kpi-box"><span class="micro-label">MARGIN PROTECTED</span><strong class="mono-num accent-emerald">${fmtCents(l.cashMarginProtectedCents || 0)}</strong></div>
    <div class="kpi-box"><span class="micro-label">BRAND ASSETS VAULT</span><strong class="mono-num">${l.uploadedAssetsCount || 0} files</strong></div>
  `;
}

function renderMerchantAlerts(alerts, unreadCount) {
  document.getElementById('alerts-unread-badge').textContent = `${unreadCount} UNREAD`;
  const el = document.getElementById('merchant-alerts-list');
  if (!alerts.length) {
    el.innerHTML = '<p class="muted-text">All clear. Alerts fire automatically when credit exposure crosses your threshold, codes redeem, or members upload assets.</p>';
    return;
  }
  el.innerHTML = alerts
    .slice(0, 12)
    .map(
      (a) => `
      <div class="delivery-row" data-alert-row="${a.id}" style="${a.acknowledged ? 'opacity:0.55;' : ''}">
        <div class="card-head-row">
          <strong>${esc(a.title)}</strong>
          <div>
            <span class="status-badge ${a.severity === 'warning' || a.severity === 'critical' ? 'is-amber' : 'is-emerald'}">${esc(labelOf(a.severity))}</span>
            ${!a.acknowledged ? `<button type="button" class="btn btn-ghost btn-sm ack-alert-btn" data-id="${a.id}">Acknowledge</button>` : ''}
          </div>
        </div>
        <span class="muted-text">${esc(a.message)}</span>
      </div>`
    )
    .join('');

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
}

function renderInstrumentsLedger(instruments) {
  const el = document.getElementById('instruments-ledger-list');
  if (!instruments.length) {
    el.innerHTML = '<p class="muted-text">No Shopify codes or Credit Notes issued yet.</p>';
    return;
  }
  el.innerHTML = instruments
    .slice(0, 12)
    .map(
      (i) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong class="mono-val">${esc(i.code)}</strong>
          <span class="status-badge ${i.status === 'redeemed' || i.status === 'revoked' ? '' : 'is-emerald'}">${esc(labelOf(i.status))} | ${fmtCents(i.remainingCents)} / ${fmtCents(i.amountCents)}</span>
        </div>
        <div class="card-head-row">
          <span class="muted-text">${esc(i.customerName)} &middot; ${esc(labelOf(i.instrumentType))} ${i.invoiceRef ? `| Ref: ${esc(i.invoiceRef)}` : ''}</span>
          ${
            i.status !== 'redeemed' && i.status !== 'revoked'
              ? `<button type="button" class="btn btn-outline btn-sm prefill-redeem-btn" data-code="${esc(i.code)}" data-type="${esc(i.instrumentType)}">Select to Redeem</button>`
              : ''
          }
        </div>
      </div>`
    )
    .join('');

  el.querySelectorAll('.prefill-redeem-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('voucher-redeem-code').value = btn.dataset.code;
      const partialInput = document.getElementById('redeem-partial-amt');
      partialInput.disabled = btn.dataset.type !== 'credit_note';
      if (btn.dataset.type !== 'credit_note') partialInput.value = '';
      document.getElementById('voucher-redeem-code').focus();
      showToast(`Loaded ${btn.dataset.code} for redemption.`);
    });
  });
}

function renderSubmissionsQueue() {
  const el = document.getElementById('submissions-queue-list');
  if (!state.submissions.length) {
    el.innerHTML = '<p class="muted-text">No customer submissions yet. Open the Member Pass tab to test a drop.</p>';
    return;
  }
  const assetsBySub = new Map();
  for (const a of state.assets) {
    if (a.submissionId) assetsBySub.set(a.submissionId, a);
  }

  el.innerHTML = state.submissions
    .map((s) => {
      const p = s.payload || {};
      const proofSnippet = p.prospectName
        ? `Referred: ${p.prospectName} (${p.prospectEmail || ''})${p.context ? ` - "${p.context}"` : ''}`
        : p.notes || p.outcome || s.distilledSummary?.quote || s.distilledSummary?.summary || '';
      const linkedAsset = assetsBySub.get(s.id);
      const thumb = linkedAsset ? safeImgSrc(linkedAsset.dataUrl) : '';
      return `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong>${esc(s.customerContact)} (${esc(s.customerCompany)}) - ${esc(s.bountyTitle)}</strong>
          <span class="status-badge ${s.status === 'approved' ? 'is-emerald' : s.status === 'rejected' ? 'is-danger' : 'is-amber'}">${esc(labelOf(s.status))}</span>
        </div>
        <p class="muted-text" style="margin:4px 0;">${esc(s.rewardLabel)}${s.voucherCode ? ` | Code: ${esc(s.voucherCode)}` : ''}</p>
        ${proofSnippet ? `<div style="font-size:13px;padding:8px 10px;background:var(--white);border:1px solid var(--border);border-radius:4px;">"${esc(proofSnippet.slice(0, 240))}"</div>` : ''}
        ${thumb ? `<img src="${esc(thumb)}" alt="Submitted asset" style="max-height:92px;width:auto;object-fit:contain;border:1.5px solid var(--ink);margin-top:4px;" />` : ''}
        ${
          s.status === 'pending'
            ? `<div class="panel-actions" style="margin-top:6px;">
                <button type="button" class="btn btn-emerald btn-sm sub-approve-btn" data-id="${s.id}">1-Click Approve &amp; Issue</button>
                <button type="button" class="btn btn-ghost btn-sm sub-reject-btn" data-id="${s.id}">Reject</button>
              </div>`
            : ''
        }
      </div>`;
    })
    .join('');

  el.querySelectorAll('.sub-approve-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Approving...', async () => {
        try {
          await apiFetch(`/api/submissions/${btn.dataset.id}/approve`, { method: 'POST', body: '{}' });
          showToast('Approved and tracked reward code issued!');
          loadVerifyView();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });
  el.querySelectorAll('.sub-reject-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Declining...', async () => {
        try {
          await apiFetch(`/api/submissions/${btn.dataset.id}/reject`, { method: 'POST', body: '{}' });
          showToast('Submission declined.');
          loadVerifyView();
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });
}

function renderRoutingLog() {
  const el = document.getElementById('routing-log-list');
  if (!state.routingDeliveries.length) {
    el.innerHTML = '<p class="muted-text">No routing events yet.</p>';
    return;
  }
  el.innerHTML = state.routingDeliveries
    .slice(0, 15)
    .map(
      (d) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong>${esc(labelOf(d.channel))} -> ${esc(d.targetLabel)}</strong>
          <span class="status-badge">${esc(labelOf(d.status))}</span>
        </div>
        <span class="muted-text">${esc(d.payloadPreview)}</span>
      </div>`
    )
    .join('');
}

function renderCustomerAssetsVault(assets) {
  const el = document.getElementById('customer-assets-grid');
  if (!assets.length) {
    el.innerHTML = '<p class="muted-text">No member-uploaded photos or brand assets yet. Try sharing a photo on the Member Pass tab.</p>';
    return;
  }
  el.innerHTML = assets
    .map((a) => {
      const img = safeImgSrc(a.dataUrl);
      return `
      <article class="feature-card">
        <div class="card-head-row">
          <span class="status-badge">${esc(labelOf(a.assetCategory))}</span>
          <span class="status-badge ${a.usageRightsGranted ? 'is-emerald' : 'is-amber'}">${a.usageRightsGranted ? 'Rights Cleared' : 'Internal Only'}</span>
        </div>
        ${img ? `<img src="${esc(img)}" alt="${esc(a.title)}" style="width:100%;max-height:160px;object-fit:cover;border:1.5px solid var(--ink);margin:8px 0;" />` : ''}
        <h4>${esc(a.title)}</h4>
        <p class="muted-text">"${esc(a.caption)}"</p>
        <div class="card-head-row" style="margin-top:8px;">
          <span class="micro-label">${esc(a.customerName)} | ${esc(a.createdAt.slice(0, 10))}</span>
          <button type="button" class="btn btn-ghost btn-sm copy-quote-btn" data-quote="${esc(a.caption)}">Copy Quote</button>
        </div>
      </article>`;
    })
    .join('');

  el.querySelectorAll('.copy-quote-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyText(btn.dataset.quote, 'Copied customer quote to clipboard.');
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
  try {
    const res = await fetch(`/api/assets/export?format=${encodeURIComponent(format)}&clearedOnly=${clearedOnly}`, {
      headers: { Authorization: `Bearer ${state.token}` }
    });
    if (!res.ok) throw new Error('Export failed.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vouchdrop-assets.${format === 'presskit' ? 'html' : format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${clearedOnly === '1' ? 'rights-cleared ' : ''}brand assets (${format.toUpperCase()}).`);
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderProofWall() {
  const snippet = `<script src="${window.location.origin}/proof-embed.js" data-vouchdrop-slug="${esc(state.workspace?.slug || 'your-slug')}" async></script>`;
  document.getElementById('proof-embed-snippet').textContent = snippet;
  const grid = document.getElementById('proof-wall-grid');
  if (!state.proofAssets.length) {
    grid.innerHTML = '<p class="muted-text">Consented spotlights publish here automatically upon approval.</p>';
    return;
  }
  grid.innerHTML = state.proofAssets
    .map(
      (p) => `
      <article class="feature-card">
        <span class="status-badge is-emerald">${esc(labelOf(p.assetType))}</span>
        <h4>${esc(p.headline)}</h4>
        <p class="muted-text">"${esc(p.quote)}"</p>
        <span class="micro-label" style="margin-top:8px;">${esc(p.authorName)} | ${esc(p.customerCompany)}</span>
      </article>`
    )
    .join('');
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

async function handleVoucherRedeem(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');
  const code = document.getElementById('voucher-redeem-code').value.trim().toUpperCase();
  const partialRaw = document.getElementById('redeem-partial-amt').value.trim();
  const ref = document.getElementById('redeem-ref').value.trim();
  await withButtonBusy(submitBtn, 'Redeeming...', async () => {
    try {
      const res = await apiFetch(`/api/instruments/${encodeURIComponent(code)}/redeem`, {
        method: 'POST',
        body: JSON.stringify({
          amountDollars: partialRaw ? Number(partialRaw) : undefined,
          orderRef: ref,
          invoiceRef: ref
        })
      });
      form.reset();
      document.getElementById('redeem-partial-amt').disabled = false;
      showToast(`Redeemed ${code} (${labelOf(res.instrument.status)}, ${fmtCents(res.instrument.remainingCents)} remaining).`);
      loadVerifyView();
    } catch (err) {
      if (err.code === 'INSTRUMENT_NOT_FOUND') {
        try {
          await apiFetch('/api/submissions/redeem-voucher', {
            method: 'POST',
            body: JSON.stringify({ voucherCode: code })
          });
          form.reset();
          showToast(`Voucher ${code} redeemed cleanly.`);
          loadVerifyView();
          return;
        } catch (e2) {
          showToast(e2.message, true);
          return;
        }
      }
      showToast(err.message, true);
    }
  });
}

// ==================== VIEW 6: WHITE-LABEL STUDIO & BILLING ====================
function renderSettingsWhiteLabelPreview() {
  const el = document.getElementById('settings-wl-preview-body');
  if (!el || !state.workspace) return;
  const name = document.getElementById('set-ws-name')?.value.trim() || state.workspace.name;
  const slug = document.getElementById('set-slug')?.value.trim() || state.workspace.slug;
  const domain = document.getElementById('set-custom-domain')?.value.trim() || state.workspace.customDomain;
  const color = safeColor(document.getElementById('set-brand-color')?.value || state.workspace.brandColor);
  const wl = Boolean(document.getElementById('set-white-label')?.checked);
  const pts = document.getElementById('set-points-label')?.value.trim() || 'Points';
  const logoSrc = safeImgSrc(state.pendingLogoDataUrl || (!state.clearLogoRequested && (document.getElementById('set-logo-url')?.value.trim() || state.workspace.logoUrl)));
  const fg = isLightHex(color) ? '#11211B' : '#FFFDF8';
  const isFree = state.workspace.plan === 'free';
  const wlNote = wl
    ? isFree
      ? 'Preview mode on Free plan: upgrade to Local & SMB ($39/mo annual) to publish White-Label & Store Logo live.'
      : '100% White-Label: zero VouchDrop branding on Member Pass & emails.'
    : 'Free tier displays a subtle Powered by VouchDrop badge.';

  el.innerHTML = `
    <div style="border:2px solid var(--ink);border-top:6px solid ${color};background:var(--paper);padding:16px;margin-top:8px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
          ${logoSrc ? `<img src="${esc(logoSrc)}" alt="${esc(name)}" style="height:36px;max-width:120px;object-fit:contain;flex-shrink:0;" />` : `<span class="portal-brand-seal" style="width:36px;height:36px;font-size:14px;background:${color};color:${fg};">${esc(brandInitials(name))}</span>`}
          <div style="min-width:0;overflow-wrap:anywhere;">
            <strong>${esc(name)}</strong>
            <div class="mono-val" style="font-size:11px;color:var(--ink-muted);overflow-wrap:anywhere;">${esc(wl && domain ? domain : `vouchdrop.com/${slug}`)}</div>
          </div>
        </div>
        <span class="status-badge" style="background:${color};color:${fg};border-color:var(--ink);">450 ${esc(pts)}</span>
      </div>
      <div class="muted-text" style="font-size:11.5px;margin-top:10px;">${wlNote}</div>
    </div>
  `;
}

async function loadSettingsView() {
  syncAuthGates();
  if (!state.user || !state.workspace) return;
  try {
    const [data, meData] = await Promise.all([apiFetch('/api/settings'), apiFetch('/api/auth/me').catch(() => null)]);
    if (meData?.usage) state.usage = meData.usage;
    const ws = data.workspace;
    state.workspace = { ...state.workspace, ...ws };
    state.logoDirty = false;
    state.clearLogoRequested = false;
    state.pendingLogoDataUrl = '';

    document.getElementById('set-ws-name').value = ws.name || '';
    document.getElementById('set-slug').value = ws.slug || '';
    document.getElementById('set-logo-url').value = ws.logoUrl && ws.logoUrl.startsWith('http') ? ws.logoUrl : '';
    document.getElementById('set-custom-domain').value = ws.customDomain || '';
    document.getElementById('set-brand-color').value = safeColor(ws.brandColor);
    document.getElementById('set-white-label').checked = Boolean(ws.whiteLabelEnabled);
    document.getElementById('set-points-label').value = ws.pointsLabel || 'Points';
    document.getElementById('set-points-rate').value = ws.pointsPerDollar || 10;
    document.getElementById('set-default-disc').value = ws.defaultDiscountPct || 15;
    document.getElementById('set-cap-pct').value = ws.defaultAnnualCapPct || 15;
    document.getElementById('set-shopify-domain').value = ws.shopifyStoreDomain || '';
    document.getElementById('set-shopify-token').value = ws.hasShopifyToken ? '••••••••' : '';
    document.getElementById('set-alert-threshold').value = Math.round((ws.alertExposureThresholdCents || 100000) / 100);
    document.getElementById('set-alert-email').value = ws.alertEmail || '';
    document.getElementById('set-crm-webhook').value = ws.crmWebhookUrl || '';
    document.getElementById('set-apar-webhook').value = ws.aparWebhookUrl || '';
    document.getElementById('set-slack-sales').value = ws.slackSalesWebhook || '';
    document.getElementById('set-slack-product').value = ws.slackProductWebhook || '';
    document.getElementById('set-usage-webhook').value = ws.usageCreditWebhook || '';
    document.getElementById('set-webhook-secret').value = ws.usageWebhookSecret || '';

    document.getElementById('set-plan-badge').textContent = String(ws.plan || 'free').toUpperCase();
    document.getElementById('set-plan-meta').textContent =
      `${ws.billingCycle || 'monthly'} billing | ${data.entitlements.paid ? 'White-Label + Store Logo + Custom Domain UNLOCKED' : 'Upgrade to any paid plan ($39/mo annual) for White-Label & Store Logo'}`;

    const u = state.usage || {};
    document.getElementById('set-usage-meters').innerHTML = `
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Members</span><strong class="mono-num">${u.customersUsed ?? 0} / ${u.customerLimit ?? 25}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>A La Carte Tasks</span><strong class="mono-num">${u.bountiesUsed ?? 0} / ${u.bountyLimit ?? 6}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Uploaded Brand Assets</span><strong class="mono-num">${u.assetsUsed ?? 0}</strong></div></div>
    `;
    renderSettingsWhiteLabelPreview();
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
        whiteLabelEnabled: document.getElementById('set-white-label').checked,
        customDomain: document.getElementById('set-custom-domain').value.trim(),
        brandColor: document.getElementById('set-brand-color').value,
        pointsLabel: document.getElementById('set-points-label').value.trim(),
        pointsPerDollar: Number(document.getElementById('set-points-rate').value),
        defaultDiscountPct: Number(document.getElementById('set-default-disc').value),
        defaultAnnualCapPct: Number(document.getElementById('set-cap-pct').value),
        shopifyStoreDomain: document.getElementById('set-shopify-domain').value.trim(),
        shopifyAdminToken: document.getElementById('set-shopify-token').value.trim(),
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
      state.pendingLogoDataUrl = '';
      state.logoDirty = false;
      state.clearLogoRequested = false;
      renderHeaderAuth();
      renderSettingsWhiteLabelPreview();
      showToast('White-label branding, Shopify & integration settings saved.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

// ==================== BOOTSTRAP ====================
async function init() {
  // Unified modal close & Tab focus-trap handlers (close button, backdrop click, Escape key)
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (evt) => {
      if (evt.target === backdrop) closeModal(backdrop.id);
    });
  });
  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape') closeAllModals();
    else if (evt.key === 'Tab') trapModalTab(evt);
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });
  document.getElementById('brand-logo').addEventListener('click', (e) => {
    e.preventDefault();
    setActiveView('overview');
  });

  document.getElementById('hero-start-btn').addEventListener('click', () => (state.user ? setActiveView('bounties') : openAuthModal('signup')));
  document.getElementById('hero-roi-btn').addEventListener('click', () => document.getElementById('roi-section').scrollIntoView({ behavior: 'smooth' }));
  document.getElementById('roi-start-cta').addEventListener('click', () => (state.user ? setActiveView('bounties') : openAuthModal('signup')));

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
      document.getElementById('roi-customers').value = p === 'local' ? 120 : p === 'smb' ? 90 : 80;
      document.getElementById('roi-acv').value = p === 'local' ? 1200 : p === 'smb' ? 8000 : 24000;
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

  document.querySelectorAll('.auth-trigger-signup').forEach((b) => b.addEventListener('click', () => openAuthModal('signup')));
  document.querySelectorAll('.auth-trigger-login').forEach((b) => b.addEventListener('click', () => openAuthModal('login')));
  document.getElementById('auth-tab-signup').addEventListener('click', () => openAuthModal('signup'));
  document.getElementById('auth-tab-login').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('auth-form').addEventListener('submit', handleAuthSubmit);

  document.getElementById('playbook-gen-form').addEventListener('submit', handlePlaybookGenerate);
  document.getElementById('bounty-create-form').addEventListener('submit', handleBountyCreate);
  document.getElementById('bounty-edit-form').addEventListener('submit', handleBountyEditSubmit);

  document.getElementById('customer-create-form').addEventListener('submit', handleCustomerCreate);
  document.getElementById('cust-search').addEventListener('input', renderCustomersList);
  document.getElementById('cust-filter-ref').addEventListener('change', renderCustomersList);
  document.getElementById('btn-copy-brand-url').addEventListener('click', () => {
    if (!state.workspace) return;
    const url = `${window.location.origin}/${state.workspace.slug}`;
    copyText(url, `Copied club link: ${url}`);
  });
  document.getElementById('btn-bulk-invite').addEventListener('click', (e) =>
    withButtonBusy(e.currentTarget, 'Sending...', async () => {
      try {
        const res = await apiFetch('/api/customers/bulk-invite', { method: 'POST', body: '{}' });
        showToast(`Sent private Member Pass emails to ${res.sentCount} members.`);
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );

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
      showToast('Select a member first to copy their magic link.', true);
      return;
    }
    const link = `${window.location.origin}/#portal/${state.activePortalToken}`;
    copyText(link, 'Copied customer magic link.');
  });

  document.getElementById('portal-submission-form').addEventListener('submit', handlePortalSubmission);
  document.getElementById('refcall-form').addEventListener('submit', handleRefCallSubmit);

  document.getElementById('inst-type').addEventListener('change', syncIssueInstrumentForm);
  document.getElementById('instrument-issue-form').addEventListener('submit', handleIssueInstrument);
  document.getElementById('voucher-redeem-code').addEventListener('input', (e) => {
    const val = e.target.value.trim().toUpperCase();
    const partialInput = document.getElementById('redeem-partial-amt');
    if (!val || val.startsWith('CN-')) {
      partialInput.disabled = false;
    } else if (val.startsWith('VD-')) {
      partialInput.disabled = true;
      partialInput.value = '';
    }
  });
  document.getElementById('voucher-redeem-form').addEventListener('submit', handleVoucherRedeem);
  document.getElementById('btn-refresh-verify').addEventListener('click', loadVerifyView);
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
  document.querySelectorAll('[data-export-assets]').forEach((btn) => {
    btn.addEventListener('click', () => handleExportAssets(btn.dataset.exportAssets));
  });
  document.getElementById('btn-copy-embed').addEventListener('click', () => {
    copyText(document.getElementById('proof-embed-snippet').textContent, 'Copied Verified Proof Wall embed snippet.');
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
    showToast('Logo marked for removal. Click Save White-Label & Settings.');
  });
  document.getElementById('set-logo-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state.pendingLogoDataUrl = await compressImageToDataUrl(f, 512, 240000);
      state.clearLogoRequested = false;
      renderSettingsWhiteLabelPreview();
      showToast(`Logo "${f.name}" ready. Click Save White-Label & Settings.`);
    } catch (err) {
      showToast(err.message, true);
      e.target.value = '';
    }
  });
  document.getElementById('settings-form').addEventListener('submit', handleSettingsSave);
  document.getElementById('btn-logout-all').addEventListener('click', handleLogoutAll);
  document.getElementById('btn-billing-portal').addEventListener('click', async () => {
    try {
      const data = await apiFetch('/api/billing/portal', { method: 'POST', body: '{}' });
      if (data.portalUrl) window.location.href = data.portalUrl;
      else showToast(data.message || 'Stripe Billing Portal ready in live mode.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  try {
    const catalog = await apiFetch('/api/catalog', { noAuth: true });
    state.bountyTypes = catalog.bountyTypes || [];
    state.rewardRails = catalog.rewardRails || [];
    state.plans = catalog.plans || [];
  } catch {
    showToast('Could not load catalog. Please refresh.', true);
  }

  renderHeroDemo();
  updateRoiCalculator();
  renderOverviewBountyGrid();
  populateBountyFormSelects();
  renderPricingGrids();
  await hydrateSession();

  // Branded path routing: vouchdrop.com/<slug> lands directly on that brand's walk-in club screen
  const pathSeg = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (pathSeg && /^[a-z0-9][a-z0-9-]{2,38}[a-z0-9]$/.test(pathSeg)) {
    setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
    loadBrandJoinPortal(pathSeg);
    return;
  }

  const rawHash = window.location.hash.replace(/^#/, '');
  const cleanHash = rawHash.split('?')[0];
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

  // Custom brand domain resolution (e.g., club.yourbrand.com)
  const host = window.location.hostname.toLowerCase();
  if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.endsWith('.vouchdrop.com') && host !== 'vouchdrop.com') {
    try {
      const resolved = await apiFetch('/api/portal/resolve-host', { noAuth: true });
      if (resolved?.workspace?.slug) {
        setActiveView('portal', '', { skipLoad: true, preserveUrl: true });
        loadBrandJoinPortal(resolved.workspace.slug);
        return;
      }
    } catch {
      // Not a mapped custom domain; stay on overview
    }
  }
}

init();
