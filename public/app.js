const HERO_BIZ_MODES = {
  local: {
    kicker: 'VELVET ROAST REGULARS | PASS #CLUB-409',
    title: 'Maya Lin | Gold Regular (450 Roast Stamps)',
    goal: 40,
    footLeft: 'Ad spend saved (2 referred regulars): <strong class="mono-num">$180</strong>',
    footRight: 'Your reward cost:',
    items: [
      { title: 'Gift a Friend a Secret $5 Pass', detail: 'Counter Code VD-8A2F | Instant 2-sided drop', amount: 5, earned: true },
      { title: 'Share Your Go-To Order Photo', detail: 'Exportable brand asset + Proof Wall consent', amount: 4, earned: true },
      { title: 'Taste-Test Autumn Espresso', detail: 'Feedback routed privately to Roaster Team', amount: 3, earned: true },
      { title: 'Bring 2 Friends on Saturday', detail: 'Click to simulate unlocking +$6 voucher', amount: 6, earned: false }
    ]
  },
  ecommerce_dtc: {
    kicker: 'SOLIS BOTANICALS VIP | PASS #CLUB-774',
    title: 'Chloe Park | VIP Insider (1,850 Glow Points)',
    goal: 75,
    footLeft: 'Meta CAC avoided (2 referred orders): <strong class="mono-num">$210</strong>',
    footRight: 'Shopify codes earned:',
    items: [
      { title: '30-Sec Unboxing Reel or Photo', detail: 'Shopify Code VD-SHOP-9C12 | Rights-cleared UGC', amount: 15, earned: true },
      { title: 'Gift a Friend $15 Off First Order', detail: 'Auto-redeems via orders/paid Shopify webhook', amount: 15, earned: true },
      { title: '2-Min New Shade Feedback', detail: 'Routed privately to Product Development', amount: 10, earned: true },
      { title: 'Before & After Routine Photo', detail: 'Click to simulate unlocking +$20 Shopify code', amount: 20, earned: false }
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
  capped: 'Annual Cap Reached',
  logged_local: 'Logged Locally',
  delivered: 'Delivered',
  info: 'Info',
  warning: 'Alert',
  critical: 'Action Needed',
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Counter Staff',
  finance: 'Finance / Bookkeeper',
  brick_and_mortar: 'Local Shop',
  ecommerce_dtc: 'Ecommerce / Shopify',
  smb_services: 'SMB / Home Services',
  saas: 'B2B SaaS'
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
  dnsInstructions: null,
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
  teamMembers: [],
  teamQuota: { seatsUsed: 1, seatLimit: 1 },
  roiLedger: null,
  lastPlaybook: null,
  heroBiz: 'local',
  activeView: 'overview',
  overviewCycle: 'annual',
  settingsCycle: 'annual',
  activeSettingsTab: 'branding',
  authMode: 'signup',
  activePortalToken: '',
  activePortalData: null,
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
  // Counter lookup & undo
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

function fmtCents(cents, { exact = false } = {}) {
  const raw = Number(cents || 0);
  return fmtMoney(raw / 100, exact || raw % 100 !== 0);
}

function fmtDateShort(iso) {
  if (!iso) return '';
  return String(iso).slice(0, 10);
}

function fmtTimestamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function showToast(msg, isError = false) {
  const region = document.getElementById('toast-region');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' is-error' : ''}`;
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => el.remove(), 4600);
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

async function openLightboxModal({ title = 'Photo Preview', caption = '', imageUrl = '', fileName = 'vouchdrop-photo.jpg', triggerEl = document.activeElement }) {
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
    downloadAuthFile(downloadUrl, fileName || 'vouchdrop-photo.jpg');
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
  state.portalPreviewMode = 'member';
  hideUndoBanner();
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
          <span class="micro-label">${esc(labelOf(b.routingTarget))} | ${b.cooldownDays}d cap${b.maxCompletionsPerCustomer > 0 ? ` | max ${b.maxCompletionsPerCustomer}x` : ''}${b.autoApprove ? ' | Auto' : ''}</span>
        </div>
        <h4>${esc(b.title)}</h4>
        <p class="muted-text">${esc(b.description)}</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-outline btn-sm bnt-edit-btn" data-id="${b.id}">Edit Task</button>
          <button type="button" class="btn btn-outline btn-sm bnt-toggle-btn" data-id="${b.id}" data-active="${b.active}">${b.active ? 'Pause' : 'Activate'}</button>
          <button type="button" class="btn btn-ghost btn-sm bnt-del-btn" data-id="${b.id}" data-title="${esc(b.title)}">Delete</button>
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
        showToast(nextActive ? 'Task activated.' : 'Task paused.');
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  listEl.querySelectorAll('.bnt-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openConfirmModal({
        title: 'Delete A La Carte Task',
        message: `Remove "${btn.dataset.title}" from your club menu? Past submissions and issued codes stay intact in your ledger.`,
        confirmLabel: 'Delete Task',
        triggerEl: btn,
        onConfirm: async () => {
          try {
            await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Task removed from a la carte menu.');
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
  const isFormal = ws.businessType === 'saas' || ws.businessType === 'smb_services';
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
      <div class="eyebrow" style="color:${isLightHex(accent) ? '#11211B' : accent};">${esc(ws.clubTitle || `${ws.name} Private Club`)}</div>
      <h2 style="font-family:var(--font-serif);font-size:28px;margin:6px 0 8px;">${esc(headline)}</h2>
      <p class="muted-text" style="font-size:13.5px;margin:0 auto 14px;max-width:360px;">${esc(sub)}</p>
      <div class="standee-qr-wrap">${renderQrMarkup(joinUrl, 210)}</div>
      <div class="mono-val" style="font-size:12px;margin-bottom:14px;">${esc(joinUrl)}</div>
      ${
        topTasks.length
          ? `<div style="text-align:left;border-top:1.5px dashed var(--border);padding-top:12px;">
               <div class="micro-label" style="margin-bottom:6px;text-align:center;">WHAT INSIDERS UNLOCK</div>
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
      ${ws.plan !== 'free' && ws.whiteLabelEnabled ? '' : '<div class="micro-label" style="margin-top:12px;">Powered by VouchDrop</div>'}
    </div>
  `;
  openModal('standee-modal', triggerEl);
}

function downloadSampleCsv() {
  const sample = [
    'name,email,company,annual_spend,reward_goal,tier,tags',
    'Sam Patel,sam@patelhome.com,Patel Household,2400,150,Regular,VIP;Referral',
    'Elena Morales,elena@brightstudio.co,Bright Studio,6800,350,Insider,Design Partner'
  ].join('\n');
  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'vouchdrop-members-sample.csv';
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
  const ptsLbl = state.workspace?.pointsLabel || 'Points';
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
      '<div class="panel-card"><p class="muted-text">No matching members yet. Adjust your filters, import a CSV, or share your Counter QR Standee above.</p></div>';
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
          <div class="card-head-row">
            <div>
              <h3>${esc(c.contactName)} <span class="muted-text" style="font-weight:400;">(${esc(c.companyName)})</span></h3>
              <span class="muted-text">${esc(c.contactEmail)} | ${esc(c.memberCode || 'CLUB')} | ${esc(c.tier || 'Regular')}</span>
            </div>
            <span class="status-badge is-emerald">${Number(c.pointsBalance || 0).toLocaleString()} ${esc(ptsLbl)}</span>
          </div>
          ${tagsHtml}

          <div>
            <div class="card-head-row" style="margin-bottom:5px;">
              <span class="micro-label">REWARD PROGRESS (MILESTONE ${esc(c.renewalDate || 'TBD')})</span>
              <span class="mono-val">${fmtCents(c.creditsEarnedCents)} / ${fmtCents(c.renewalTargetCents)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${c.renewalProgressPct}%;"></div>
            </div>
            <span class="muted-text" style="font-size:12px;">Open codes: ${c.activeInstrumentCount || 0} (${fmtCents(c.openCreditBalanceCents || 0, { exact: true })}) | Notes: ${c.noteCount || 0} | Assets: ${c.assetCount || 0}${c.lastInvitedAt ? ` | Invited ${fmtDateShort(c.lastInvitedAt)}` : ''}</span>
          </div>

          <div class="card-head-row">
            <span class="status-badge ${refBadgeClass}">${esc(c.referenceStatus.reason)}</span>
          </div>

          <div class="panel-actions">
            <button type="button" class="btn btn-ink btn-sm cust-profile-btn" data-id="${c.id}">Profile &amp; Edit</button>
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
  body.innerHTML = '<p class="muted-text">Loading customer profile...</p>';

  try {
    const data = await apiFetch(`/api/customers/${customerId}`);
    const { customer, instruments, notes, assets } = data;
    const hasCrmWh = Boolean(state.workspace?.crmWebhookUrl);
    const hasAparWh = Boolean(state.workspace?.aparWebhookUrl);
    const openCodes = instruments.filter((i) => i.status === 'issued' || i.status === 'partially_redeemed');
    const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');

    document.getElementById('profile-modal-title').textContent = `${customer.contactName} (${customer.companyName}) | ${customer.memberCode}`;
    body.innerHTML = `
      <div class="roi-breakdown-grid" style="margin-bottom:14px;">
        <div class="roi-stat"><span class="roi-stat-label">Tier &amp; Points</span><strong>${esc(customer.tier)} | ${Number(customer.pointsBalance || 0)} pts</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Credits Earned</span><strong class="mono-num">${fmtCents(customer.creditsEarnedCents, { exact: true })}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Annual Cap</span><strong class="mono-num">${fmtCents(customer.annualCapCents)}</strong></div>
        <div class="roi-stat"><span class="roi-stat-label">Assets / Codes</span><strong class="mono-num">${assets.length} / ${instruments.length}</strong></div>
      </div>

      ${
        canManage
          ? `<details class="panel-inset" style="margin-bottom:14px;">
               <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">Edit Member Profile, Annual Cap &amp; Pass Security</summary>
               <form id="profile-edit-form" class="auth-form" style="margin-top:10px;">
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-name">Member Name</label>
                     <input type="text" id="pe-name" class="text-input" value="${esc(customer.contactName)}" required />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-company">Company / Household</label>
                     <input type="text" id="pe-company" class="text-input" value="${esc(customer.companyName)}" required />
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-email">Email</label>
                     <input type="email" id="pe-email" class="text-input" value="${esc(customer.contactEmail)}" required />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-tier">Tier</label>
                     <select id="pe-tier" class="select-input">
                       ${['Regular', 'Insider', 'VIP', 'Ambassador'].map((t) => `<option value="${t}" ${String(customer.tier || 'Regular') === t ? 'selected' : ''}>${t}</option>`).join('')}
                     </select>
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-acv">Annual Spend / ACV ($)</label>
                     <input type="number" id="pe-acv" class="text-input" min="0" step="1" value="${Math.round((customer.acvCents || 0) / 100)}" />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-cap">Annual Credit Cap ($)</label>
                     <input type="number" id="pe-cap" class="text-input" min="0" step="1" value="${Math.round((customer.annualCapCents || 0) / 100)}" />
                   </div>
                 </div>
                 <div class="two-col-inputs">
                   <div>
                     <label class="micro-label" for="pe-target">Reward Goal ($)</label>
                     <input type="number" id="pe-target" class="text-input" min="0" step="1" value="${Math.round((customer.renewalTargetCents || 0) / 100)}" />
                   </div>
                   <div>
                     <label class="micro-label" for="pe-renewal">Renewal / Milestone Date</label>
                     <input type="date" id="pe-renewal" class="text-input" value="${esc(customer.renewalDate || '')}" />
                   </div>
                 </div>
                 <div class="panel-actions" style="justify-content:space-between;margin-top:6px;">
                   <div style="display:flex;gap:8px;flex-wrap:wrap;">
                     <button type="submit" class="btn btn-ink btn-sm">Save Profile</button>
                     <button type="button" class="btn btn-outline btn-sm" id="btn-rotate-magic-link">Rotate Pass Link</button>
                   </div>
                   <button type="button" class="btn btn-danger-outline btn-sm" id="btn-delete-customer">Delete Member</button>
                 </div>
               </form>
             </details>`
          : ''
      }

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
        <datalist id="note-cn-list">${openCodes.map((c) => `<option value="${esc(c.code)}">${esc(c.code)} (${fmtCents(c.remainingCents, { exact: true })})</option>`).join('')}</datalist>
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
                      <div style="display:flex;gap:6px;align-items:center;">
                        <span class="status-badge ${i.status === 'redeemed' || i.status === 'revoked' ? '' : 'is-emerald'}">${esc(labelOf(i.status))} (${fmtCents(i.remainingCents, { exact: true })} avail)</span>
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
            : '<p class="muted-text">No tracked codes issued to this member yet.</p>'
        }
      </div>

      <h4 style="margin-bottom:8px;">Uploaded Brand Assets (${assets.length})</h4>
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
                        ? `<img src="${esc(directImg)}" alt="${esc(a.title)}" class="thumb-zoom" data-zoom-src="${esc(imgUrl || directImg)}" data-zoom-title="${esc(a.title)}" data-zoom-caption="${esc(a.caption)}" data-zoom-file="${esc(a.fileName || 'photo.jpg')}" style="max-height:110px;width:auto;object-fit:contain;border:1px solid var(--ink);" />`
                        : imgUrl
                          ? `<img data-auth-src="${esc(imgUrl)}" alt="${esc(a.title)}" class="thumb-zoom hidden" data-zoom-src="${esc(imgUrl)}" data-zoom-title="${esc(a.title)}" data-zoom-caption="${esc(a.caption)}" data-zoom-file="${esc(a.fileName || 'photo.jpg')}" style="max-height:110px;width:auto;object-fit:contain;border:1px solid var(--ink);" />`
                          : ''
                    }
                    <span class="muted-text">"${esc(a.caption)}"</span>
                  </div>`;
                })
                .join('')
            : '<p class="muted-text">No uploaded photos or stories from this member yet.</p>'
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
          showToast('Member profile updated.');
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
          title: 'Rotate Member Pass Link',
          message: `Generate a fresh magic link for ${customer.contactName}? Their previous link will stop working immediately.`,
          confirmLabel: 'Rotate Link',
          triggerEl: rotateBtn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/customers/${customerId}`, {
                method: 'PATCH',
                body: JSON.stringify({ rotateMagicToken: true })
              });
              showToast('New private Member Pass link generated.');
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
          title: 'Delete Member Profile',
          message: `Permanently delete ${customer.contactName} (${customer.contactEmail}) from your roster? This cannot be undone.`,
          confirmLabel: 'Delete Member',
          triggerEl: delCustBtn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/customers/${customerId}`, { method: 'DELETE' });
              closeModal('profile-modal');
              showToast('Member profile deleted.');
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
          message: `Cancel ${code} and roll back its unredeemed balance from ${customer.contactName}'s credit total?`,
          confirmLabel: 'Revoke Code',
          triggerEl: btn,
          onConfirm: async () => {
            try {
              await apiFetch(`/api/instruments/${encodeURIComponent(code)}/revoke`, {
                method: 'POST',
                body: JSON.stringify({ reason: 'Revoked from member profile' })
              });
              showToast(`Code ${code} revoked and credit balance rolled back.`);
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
    const refCode = getReferralParam();
    const q = refCode ? `?ref=${encodeURIComponent(refCode)}` : '';
    const data = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}${q}`, { noAuth: true });
    const ws = data.workspace;
    const voice = ws.voice || {};
    const isFormal = ws.businessType === 'saas' || ws.businessType === 'smb_services';
    const accent = safeColor(ws.brandColor);
    const logo = safeImgSrc(ws.logoUrl);
    const btnFg = isLightHex(accent) ? '#11211B' : '#FFFDF8';
    const accentText = isLightHex(accent) ? '#11211B' : accent;
    const sealHtml = logo
      ? `<img src="${esc(logo)}" alt="${esc(ws.name)}" style="height:40px;max-width:160px;object-fit:contain;" />`
      : `<span class="portal-brand-seal" style="background:${accent};color:${btnFg};">${esc(brandInitials(ws.name))}</span>`;
    const welcomeGiftStr = Number(ws.referralWelcomeCents || 0) > 0 ? fmtCents(ws.referralWelcomeCents) : '';

    container.innerHTML = `
      <div class="portal-hero-banner" data-voice="${isFormal ? 'formal' : 'club'}" style="border-top: 6px solid ${accent};max-width:680px;margin:0 auto;">
        <div class="card-head-row">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            ${sealHtml}
            <div style="min-width:0;">
              <span class="eyebrow" style="color:${accentText};">${esc(ws.name)} ${esc((ws.clubTitle || voice.clubName || 'Private Club').toUpperCase())}</span>
              <h2>${esc(isFormal ? 'Activate your client partner pass. Zero password needed.' : "You're invited in. Zero password needed.")}</h2>
              <p class="muted-text">${esc(
                isFormal
                  ? 'Access your account portal in 10 seconds to earn tracked invoice and renewal credits for referrals, case studies, and product feedback.'
                  : 'Grab your insider pass in 10 seconds to unlock secret drops, instant checkout perks, and store credits whenever you share a photo or refer a friend.'
              )}</p>
            </div>
          </div>
        </div>

        ${
          refCode
            ? `<div class="viral-share-box" style="margin-top:4px;">
                 <div>
                   <span class="micro-label" style="color:#7A4D04;">FRIEND INVITE RECOGNIZED</span>
                   <div class="viral-share-quote">${
                     data.referrerFirstName
                       ? `Invited by ${esc(data.referrerFirstName)} (Pass #${esc(refCode)})${welcomeGiftStr ? ` &middot; ${welcomeGiftStr} welcome gift waiting inside!` : ''}`
                       : `Invited by Pass #${esc(refCode)}${welcomeGiftStr ? ` &middot; ${welcomeGiftStr} welcome gift waiting inside.` : ' &middot; Your welcome pass is waiting inside.'}`
                   }</div>
                 </div>
               </div>`
            : ''
        }

        <div class="auth-tabs" style="margin-top:8px;">
          <button type="button" class="auth-tab is-active" id="join-tab-new">${isFormal ? 'New Member (Instant Pass)' : 'New Regular (Instant Pass)'}</button>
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
        <div id="walkin-inline-status" class="hidden" style="margin-top:10px;"></div>

        ${
          data.featuredRewards?.length
            ? `<div style="margin-top:12px;padding-top:12px;border-top:1.5px dashed var(--border);">
                <span class="micro-label" style="margin-bottom:8px;">${isFormal ? 'AVAILABLE PARTNER CREDITS' : 'WHAT INSIDERS UNLOCK'}</span>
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
      const statusBox = document.getElementById('walkin-inline-status');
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
            statusBox.className = 'panel-inset';
            statusBox.innerHTML = `<strong style="color:var(--emerald);">Pass Link Sent!</strong><p class="muted-text" style="margin:4px 0 0;font-size:13px;">${esc(r.message || 'Check your inbox for your private zero-password Member Pass link.')}</p>`;
            showToast(r.message || 'Check your inbox for your private pass link!');
          } else {
            const r = await apiFetch(`/api/portal/join/${encodeURIComponent(slug)}`, {
              method: 'POST',
              body: JSON.stringify({ name, email, referredByCode: refCode || undefined }),
              noAuth: true
            });
            if (r.magicToken) {
              const welcomeMsg = r.welcomeInstrument
                ? `Welcome in, ${name}! Your ${fmtCents(r.welcomeInstrument.amountCents)} welcome code (${r.welcomeInstrument.code}) is waiting inside.`
                : `Welcome in, ${name}! Your Member Pass is ready.`;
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
              statusBox.innerHTML = `<strong style="color:var(--emerald);">Welcome Back!</strong><p class="muted-text" style="margin:4px 0 0;font-size:13px;">${esc(r.message || 'We emailed your private Member Pass link to that address.')}</p>`;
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
  const isFormal = workspace.businessType === 'saas' || workspace.businessType === 'smb_services';
  const welcomeAmt = Number(workspace.referralWelcomeCents || 0) > 0 ? ` (${fmtCents(workspace.referralWelcomeCents)} welcome credit)` : '';
  if (isFormal) {
    return `Hi! I'm part of the ${workspace.name} client partner program and have an invite link for you${welcomeAmt}: https://${shareHost}?ref=${customer.memberCode}`;
  }
  return `Psst - I'm in the ${workspace.name} ${workspace.clubTitle || 'Regulars Club'} and have a welcome pass with your name on it${welcomeAmt}. Grab it here: https://${shareHost}?ref=${customer.memberCode}`;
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

function renderCustomerPortal(data) {
  const { workspace, customer, bounties, submissions, instruments = [], pointsShop = null } = data;
  const container = document.getElementById('portal-content');
  const voice = workspace.voice || {};
  const isFormal = workspace.businessType === 'saas' || workspace.businessType === 'smb_services';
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
  const refWelcomeAmt = Number(workspace.referralWelcomeCents || 0);
  const refBonusAmt = Number(workspace.referralReferrerCents || 0);
  const refHookHeadline =
    refWelcomeAmt > 0 && refBonusAmt > 0
      ? `GIVE ${fmtCents(refWelcomeAmt)}, GET ${fmtCents(refBonusAmt)} WHEN THEY JOIN`
      : refBounty
        ? `SHARE A WELCOME PASS, UNLOCK ${refBounty.rewardLabel.toUpperCase()}`
        : 'SHARE A WELCOME PASS, UNLOCK YOUR NEXT REWARD';

  const thresholds = workspace.tierThresholds || { Regular: 0, Insider: 500, VIP: 1500, Ambassador: 5000 };
  const tierNames = ['Regular', 'Insider', 'VIP', 'Ambassador'];
  const lifetimePts = Number(customer.lifetimePoints ?? customer.pointsBalance ?? 0);
  const tierStripHtml = `
    <div class="tier-progress-strip">
      ${tierNames
        .map((t) => {
          const minPts = Number(thresholds[t] || 0);
          const isCurrent = String(customer.tier || 'Regular').toLowerCase() === t.toLowerCase();
          const reached = lifetimePts >= minPts || isCurrent;
          return `<div class="tier-step${isCurrent ? ' is-current' : reached ? ' is-reached' : ''}">
            <strong>${esc(t)}</strong>
            <span>${minPts.toLocaleString()} ${esc(ptsLbl)}</span>
          </div>`;
        })
        .join('')}
    </div>`;

  const ptsBalance = Number(customer.pointsBalance || 0);
  const shopRate = pointsShop?.pointsPerDollar || workspace.pointsPerDollar || 10;
  const minShopPts = pointsShop?.minPointsToRedeem || Math.max(50, shopRate * 5);
  const shopTiers = [1, 2, 5].map((mult) => {
    const ptsCost = minShopPts * mult;
    const dollars = Math.floor(ptsCost / shopRate);
    return { ptsCost, dollars, canAfford: ptsBalance >= ptsCost };
  });

  container.innerHTML = `
    <div class="portal-hero-banner" data-voice="${isFormal ? 'formal' : 'club'}" style="border-top: 6px solid ${accent};">
      <div class="card-head-row">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          ${logoHtml}
          <div style="min-width:0;">
            <span class="eyebrow" style="color:${accentText};">${esc(workspace.name)} ${esc((workspace.clubTitle || voice.clubName || 'Member Club').toUpperCase())}</span>
            <h2>${esc(isFormal ? `Welcome, ${customer.contactName}.` : `You're on the list, ${customer.contactName}.`)}</h2>
            <span class="muted-text">${isFormal ? 'Account Status' : 'Insider Status'}: <strong>${esc(customer.tier || 'Regular')}</strong> &middot; Pass ${esc(customer.memberCode || 'MEMBER')} &middot; Zero passwords required</span>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span class="status-badge" style="background:${accent};color:${accentFg};border-color:var(--ink);">${ptsBalance.toLocaleString()} ${esc(ptsLbl)}</span>
          <span class="status-badge">${fmtCents(customer.creditsEarnedCents, { exact: true })} EARNED</span>
        </div>
      </div>

      ${tierStripHtml}

      <div>
        <div class="card-head-row" style="margin-bottom:6px;">
          <span class="micro-label">${isFormal ? 'RENEWAL CREDIT GOAL' : 'INSIDER GOAL PROGRESS'} (${fmtCents(customer.renewalTargetCents)} GOAL)</span>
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
          <div class="viral-share-quote">${esc(
            isFormal
              ? `Share your personal referral link (${customer.memberCode}) with a peer to unlock tracked account credits.`
              : `"Psst - I have a secret ${workspace.name} welcome pass with your name on it..."`
          )}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ink btn-sm" id="btn-copy-friend-pass">${isFormal ? 'Copy Referral Link' : 'Copy Friend Invite'}</button>
          <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="sms:?body=${encodeURIComponent(friendShareText)}">${isFormal ? 'Share via SMS' : 'Text a Friend'}</a>
        </div>
      </div>
    </div>

    <!-- Self-Serve Points-to-Reward Shop -->
    <div class="panel-card" style="margin-bottom:20px;">
      <div class="card-head-row">
        <div>
          <span class="micro-label" style="color:${accentText};">POINTS SHOP &middot; ${shopRate} ${esc(ptsLbl).toUpperCase()} = $1.00</span>
          <h3>Convert Your ${esc(ptsLbl)} Into Instant Reward Codes</h3>
          <p class="muted-text">Available balance: <strong>${ptsBalance.toLocaleString()} ${esc(ptsLbl)}</strong> (worth up to ${fmtMoney(Math.floor(ptsBalance / shopRate))}). Redeem anytime with 1 tap.</p>
        </div>
      </div>
      <div class="points-shop-grid">
        ${shopTiers
          .map(
            (tier) => `
          <div class="points-shop-card">
            <span class="micro-label">${tier.ptsCost.toLocaleString()} ${esc(ptsLbl)}</span>
            <strong class="mono-num" style="font-size:22px;">${fmtMoney(tier.dollars)} Reward</strong>
            <button type="button" class="btn ${tier.canAfford ? 'btn-emerald' : 'btn-outline'} btn-sm btn-full redeem-points-btn" data-pts="${tier.ptsCost}" ${tier.canAfford ? '' : 'disabled'}>
              ${tier.canAfford ? `Redeem ${tier.ptsCost.toLocaleString()} ${esc(ptsLbl)}` : `Need ${(tier.ptsCost - ptsBalance).toLocaleString()} more`}
            </button>
          </div>`
          )
          .join('')}
      </div>
    </div>

    ${
      workspace.freeformEnabled !== false
        ? `<!-- Free-Form Submission & Brand Asset Drop -->
           <div class="panel-card" style="margin-bottom:20px;border-left:5px solid ${accent};">
             <div class="card-head-row">
               <div>
                 <span class="micro-label" style="color:${accentText};">${isFormal ? 'DIRECT PARTNER SUBMISSION' : 'INSIDER FAST-TRACK'} &middot; NO PASSWORD NEEDED</span>
                 <h3>${isFormal ? 'Share a Workflow Win, Story, or Peer Intro' : 'Share a Favorite Moment or Introduce a Friend'}</h3>
                 <p class="muted-text">Got a great photo, quick shoutout, or someone who would love ${esc(workspace.name)}? Share it in 20 seconds${Number(workspace.freeformRewardCents || 0) > 0 ? ` to unlock ${fmtCents(workspace.freeformRewardCents)}` : ''}.</p>
               </div>
               <button type="button" class="btn btn-brand btn-sm" id="btn-open-freeform" style="background:${accent};color:${accentFg};">Share Photo or Note</button>
             </div>
           </div>`
        : ''
    }

    ${
      instruments.length
        ? `<div class="panel-card" style="margin-bottom:20px;">
            <h3>Your Active Reward Codes &amp; Credit Notes</h3>
            <div style="margin-top:10px;">
              ${instruments
                .map((i) => {
                  const isActive = i.status === 'issued' || i.status === 'partially_redeemed';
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
                        <span class="muted-text" style="margin-left:8px;font-size:12px;">${guide}${i.expiresAt ? ` &middot; Exp ${fmtDateShort(i.expiresAt)}` : ''}</span>
                      </div>
                      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                        <span class="status-badge" style="${!isActive ? '' : `background:${accent};color:${accentFg};`}">${esc(labelOf(i.status))} | ${fmtCents(i.remainingCents, { exact: true })} avail</span>
                        ${
                          isActive
                            ? `<button type="button" class="btn btn-ink btn-sm show-counter-code-btn" data-inst-id="${esc(i.id)}">Show at Counter</button>
                               <button type="button" class="btn btn-outline btn-sm copy-code-btn" data-code="${esc(i.code)}">Copy</button>`
                            : ''
                        }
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
      <h3>${isFormal ? 'A La Carte Partner Credits Menu' : 'A La Carte Perks Menu'}</h3>
    </div>
    <div class="portal-bounties-grid">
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
              ${elg.available ? (isFormal ? 'Submit & Earn Credit' : 'Unlock This Perk') : esc(cooldownText)}
            </button>
          </article>`;
        })
        .join('')}
    </div>

    <div class="panel-card" style="margin-top:20px;">
      <h3>Your Recent Activity (${submissions.length})</h3>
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
                <span class="muted-text">${s.voucherCode ? `Code: ${esc(s.voucherCode)} | ` : ''}Submitted ${esc(s.createdAt.slice(0, 10))}${s.reviewerNote && s.status === 'rejected' ? ` | Note: ${esc(s.reviewerNote)}` : ''}</span>
              </div>`
              )
              .join('')
          : '<p class="muted-text" style="margin-top:8px;">No submissions yet. Pick a task above or share a quick photo/referral anytime.</p>'
      }
      ${workspace.whiteLabelEnabled ? '' : '<p class="muted-text" style="margin-top:12px;font-size:11px;">Powered by VouchDrop</p>'}
    </div>
  `;

  document.getElementById('btn-copy-friend-pass').addEventListener('click', () => {
    copyText(friendShareText, 'Referral invite copied! Paste in any text, email, or DM.');
  });

  container.querySelectorAll('.copy-code-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyText(btn.dataset.code, `Copied code ${btn.dataset.code}`);
    });
  });

  container.querySelectorAll('.show-counter-code-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inst = instruments.find((x) => x.id === btn.dataset.instId);
      if (inst) openCounterCodeModal(inst, btn);
    });
  });

  container.querySelectorAll('.redeem-points-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      withButtonBusy(btn, 'Issuing...', async () => {
        try {
          const pts = Number(btn.dataset.pts);
          const res = await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}/redeem-points`, {
            method: 'POST',
            body: JSON.stringify({ pointsToRedeem: pts }),
            noAuth: true
          });
          showToast(`Redeemed ${pts} ${ptsLbl} into code ${res.instrument.code} (${fmtCents(res.amountCents)})!`);
          loadPortalByToken(state.activePortalToken);
        } catch (err) {
          showToast(err.message, true);
        }
      })
    );
  });

  const ffBtn = document.getElementById('btn-open-freeform');
  if (ffBtn) {
    ffBtn.addEventListener('click', (e) => {
      openSubmitModal(
        {
          id: 'freeform',
          bountyType: 'freeform',
          title: isFormal ? 'Share a Workflow Win or Peer Intro' : 'Share a Favorite Moment or Friend Intro',
          description: `Upload up to 4 photos (automatically resized from your phone), share a shoutout, or introduce a friend to ${workspace.name}.`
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
      <div class="two-col-inputs">
        <div>
          <label class="micro-label" for="sub-pname">Friend or Peer Name</label>
          <input type="text" id="sub-pname" class="text-input" required placeholder="Jamie Morgan" />
        </div>
        <div>
          <label class="micro-label" for="sub-pemail">Friend or Peer Email (or enter Phone below)</label>
          <input type="email" id="sub-pemail" class="text-input" placeholder="jamie@company.com" />
        </div>
      </div>
      <div class="two-col-inputs">
        <div>
          <label class="micro-label" for="sub-pphone">Phone Number (Optional if Email given)</label>
          <input type="tel" id="sub-pphone" class="text-input" placeholder="(555) 234-5678" />
        </div>
        <div>
          <label class="micro-label" for="sub-pcomp">Company / Neighborhood (Optional)</label>
          <input type="text" id="sub-pcomp" class="text-input" placeholder="Northside Studio" />
        </div>
      </div>
      <label class="micro-label" for="sub-notes">Intro Note</label>
      <textarea id="sub-notes" rows="2" class="text-input" placeholder="Why they would love us..."></textarea>
    `;
  } else {
    const isStoryType = bounty.bountyType === 'case_study' || bounty.bountyType === 'public_review';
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
      ${
        isStoryType
          ? `<div class="two-col-inputs">
               <div>
                 <label class="micro-label" for="sub-author-title">Your Role / Title (Optional)</label>
                 <input type="text" id="sub-author-title" class="text-input" placeholder="e.g., Head of Ops or Regular" />
               </div>
               <div>
                 <label class="micro-label" for="sub-metric">Key Result / Metric (Optional)</label>
                 <input type="text" id="sub-metric" class="text-input" placeholder="e.g., Saved 6 hrs/week" />
               </div>
             </div>`
          : ''
      }
      <label class="micro-label" for="sub-notes">Your Story, Caption, or Feedback</label>
      <textarea id="sub-notes" rows="3" class="text-input" required placeholder="Tell us what you loved, share a quick tip, or describe your result..."></textarea>
      <label class="micro-label" for="sub-social-url">Social Post / Reel / Review Link (Optional)</label>
      <input type="url" id="sub-social-url" class="text-input" placeholder="https://instagram.com/... or https://g2.com/..." />
      <label class="micro-label" for="sub-file">Attach Up to 4 Photos / Screenshots (Auto-compressed from phone)</label>
      <input type="file" id="sub-file" class="text-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple />
      <div id="sub-file-preview" class="hidden" style="margin-top:6px;"></div>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-consent" checked />
        <span>Yes, you have permission to feature my quote or photos on your Proof Wall &amp; brand channels</span>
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
      showToast(res.autoFulfilled ? 'Perk unlocked and code issued!' : 'Sent! You will receive your reward as soon as the team approves.');
      loadPortalByToken(state.activePortalToken);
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
    state.selectedSubIds.clear();

    const custSel = document.getElementById('inst-customer');
    custSel.innerHTML = state.customers
      .map((c) => `<option value="${c.id}">${esc(c.contactName)} (${esc(c.companyName)})</option>`)
      .join('');

    updateNavAlertPill(alertData.unreadCount || 0);
    renderRoiKpis(alertData.metrics);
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
  const attrCents = Number(l.dtcAttributedRevenueCents || 0);
  document.getElementById('roi-kpi-strip').innerHTML = `
    <div class="kpi-box"><span class="micro-label">UNREDEEMED EXPOSURE</span><strong class="mono-num" style="color:${metrics.thresholdExceeded ? '#8A5804' : 'var(--ink)'};">${fmtCents(metrics.totalExposureCents || 0, { exact: true })}</strong></div>
    <div class="kpi-box"><span class="micro-label">CREDITS REDEEMED</span><strong class="mono-num accent-emerald">${fmtCents(metrics.totalRedeemedCents || 0, { exact: true })}</strong></div>
    <div class="kpi-box"><span class="micro-label">${attrCents > 0 ? 'SHOPIFY ATTRIBUTED REV' : 'MARGIN PROTECTED'}</span><strong class="mono-num accent-emerald">${fmtCents(attrCents > 0 ? attrCents : l.cashMarginProtectedCents || 0)}</strong></div>
    <div class="kpi-box"><span class="micro-label">BRAND ASSETS &middot; K-FACTOR</span><strong class="mono-num">${l.uploadedAssetsCount || 0} files &middot; ${l.kFactor ?? 0}x</strong></div>
  `;
}

function renderMerchantAlerts(alerts = state.alerts, unreadCount = null) {
  const unread = unreadCount !== null ? unreadCount : alerts.filter((a) => !a.acknowledged).length;
  document.getElementById('alerts-unread-badge').textContent = `${unread} UNREAD`;
  const el = document.getElementById('merchant-alerts-list');

  const filtered = alerts.filter((a) => {
    if (state.alertUnreadOnly && a.acknowledged) return false;
    if (state.alertFilter === 'action') return a.severity === 'critical' || a.alertType === 'referral_lead' || a.alertType === 'cap_reached';
    if (state.alertFilter === 'warning') return a.severity === 'warning' || a.severity === 'critical';
    if (state.alertFilter === 'info') return a.severity === 'info';
    return true;
  });

  if (!filtered.length) {
    el.innerHTML = '<p class="muted-text">No alerts match this filter. Alerts fire automatically on exposure spikes, warm referral leads, redemptions, and uploads.</p>';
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
  if (countLbl) countLbl.textContent = `${filtered.length} code${filtered.length === 1 ? '' : 's'}`;

  if (!filtered.length) {
    el.innerHTML = '<p class="muted-text">No matching Shopify codes, vouchers, or Credit Notes.</p>';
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
          <span class="muted-text">${esc(i.customerName)} &middot; ${esc(labelOf(i.instrumentType))}${i.invoiceRef ? ` | Ref: ${esc(i.invoiceRef)}` : ''}${i.expiresAt ? ` | Exp ${fmtDateShort(i.expiresAt)}` : ''}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${isOpen ? `<button type="button" class="btn btn-ink btn-sm prefill-redeem-btn" data-code="${esc(i.code)}">Look Up &amp; Redeem</button>` : ''}
            ${canUndo ? `<button type="button" class="btn btn-outline btn-sm ledger-undo-btn" data-code="${esc(i.code)}">Undo</button>` : ''}
            ${isOpen && canManage ? `<button type="button" class="btn btn-danger-outline btn-sm ledger-revoke-btn" data-code="${esc(i.code)}">Revoke</button>` : ''}
          </div>
        </div>
      </div>`;
      })
      .join('') +
    (filtered.length > visible.length
      ? `<button type="button" class="btn btn-outline btn-sm btn-full" id="btn-more-ledger" style="margin-top:8px;">Load More Codes (${filtered.length - visible.length} remaining)</button>`
      : '');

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
    `vouchdrop-assets.${format === 'presskit' ? 'html' : format}`
  );
  showToast(`Exported ${clearedOnly === '1' ? 'rights-cleared ' : ''}brand assets (${format.toUpperCase()}).`);
}

function renderProofWall() {
  const ws = state.workspace;
  const embedOrigin =
    ws && ws.plan !== 'free' && ws.whiteLabelEnabled && ws.customDomain && ws.customDomainVerified
      ? `https://${ws.customDomain}`
      : window.location.origin;
  const snippet = `<script src="${embedOrigin}/proof-embed.js" data-vouchdrop-slug="${esc(ws?.slug || 'your-slug')}" async></script>`;
  document.getElementById('proof-embed-snippet').textContent = snippet;

  const grid = document.getElementById('proof-wall-grid');
  const canManage = ['owner', 'manager'].includes(state.user?.workspaceRole || 'owner');
  if (!state.proofAssets.length) {
    grid.innerHTML = '<p class="muted-text">Consented spotlights publish here automatically upon approval.</p>';
    return;
  }
  grid.innerHTML = state.proofAssets
    .map((p) => {
      const img = safeImgSrc(p.imageUrl);
      const isPub = p.published !== false;
      return `
      <article class="feature-card" style="${isPub ? '' : 'opacity:0.55;'}">
        <div class="card-head-row">
          <span class="status-badge ${isPub ? 'is-emerald' : 'is-amber'}">${esc(isPub ? labelOf(p.assetType) : 'Hidden from Wall')}</span>
          ${
            canManage
              ? `<button type="button" class="btn btn-outline btn-sm toggle-proof-btn" data-id="${p.id}" data-pub="${isPub}">${isPub ? 'Hide' : 'Republish'}</button>`
              : ''
          }
        </div>
        ${img ? `<img src="${esc(img)}" alt="${esc(p.headline)}" style="width:100%;max-height:150px;object-fit:cover;border:1.5px solid var(--ink);margin:8px 0;" />` : ''}
        <h4>${esc(p.headline)}</h4>
        <p class="muted-text">"${esc(p.quote)}"</p>
        <span class="micro-label" style="margin-top:8px;">${esc(p.authorName)}${p.customerCompany ? ` | ${esc(p.customerCompany)}` : ''}</span>
      </article>`;
    })
    .join('');

  grid.querySelectorAll('.toggle-proof-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextPub = btn.dataset.pub !== 'true';
      try {
        await apiFetch(`/api/assets/proof/${btn.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ published: nextPub })
        });
        showToast(nextPub ? 'Republished to Verified Proof Wall.' : 'Hidden from public Proof Wall.');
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
    txt.innerHTML = 'Save a custom domain above (e.g., <code>club.yourbrand.com</code>) on any paid plan, then point a CNAME to <code>clubs.vouchdrop.com</code> and click Verify DNS.';
    if (btn) btn.disabled = true;
    return;
  }
  if (btn) btn.disabled = false;
  if (dns.verified) {
    badge.textContent = 'DNS VERIFIED';
    badge.className = 'status-badge is-emerald';
    txt.innerHTML = `<strong>https://${esc(dns.customDomain)}</strong> is verified and active across all Member Pass emails, Counter QR codes, and Proof Wall embeds.`;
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

async function loadSettingsView() {
  syncAuthGates();
  if (!state.user || !state.workspace) return;
  try {
    const [data, meData] = await Promise.all([apiFetch('/api/settings'), apiFetch('/api/auth/me').catch(() => null)]);
    if (meData?.usage) state.usage = meData.usage;
    const ws = data.workspace;
    state.workspace = { ...state.workspace, ...ws };
    state.dnsInstructions = data.dnsInstructions || null;
    state.logoDirty = false;
    state.clearLogoRequested = false;
    state.pendingLogoDataUrl = '';

    document.getElementById('set-ws-name').value = ws.name || '';
    document.getElementById('set-slug').value = ws.slug || '';
    document.getElementById('set-biz-type').value = ws.businessType || 'brick_and_mortar';
    document.getElementById('set-club-title').value = ws.clubTitle || '';
    document.getElementById('set-logo-url').value = ws.logoUrl && ws.logoUrl.startsWith('http') ? ws.logoUrl : '';
    document.getElementById('set-custom-domain').value = ws.customDomain || '';
    document.getElementById('set-brand-color').value = safeColor(ws.brandColor);
    document.getElementById('set-white-label').checked = Boolean(ws.whiteLabelEnabled);

    document.getElementById('set-points-label').value = ws.pointsLabel || 'Points';
    document.getElementById('set-points-rate').value = ws.pointsPerDollar || 10;
    document.getElementById('set-default-disc').value = ws.defaultDiscountPct || 15;
    document.getElementById('set-cap-pct').value = ws.defaultAnnualCapPct || 15;
    document.getElementById('set-expiry-days').value = ws.voucherExpiryDays || 180;
    document.getElementById('set-freeform-rail').value = ws.freeformRewardRail || 'store_voucher';
    document.getElementById('set-freeform-dollars').value = Number(((ws.freeformRewardCents ?? 1500) / 100).toFixed(2));
    document.getElementById('set-freeform-enabled').checked = ws.freeformEnabled !== false;
    document.getElementById('set-ref-welcome').value = Number(((ws.referralWelcomeCents ?? 1000) / 100).toFixed(2));
    document.getElementById('set-ref-referrer').value = Number(((ws.referralReferrerCents ?? 1500) / 100).toFixed(2));
    document.getElementById('set-alert-threshold').value = Math.round((ws.alertExposureThresholdCents || 100000) / 100);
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

    document.getElementById('set-plan-badge').textContent = String(ws.plan || 'free').toUpperCase();
    document.getElementById('set-plan-meta').textContent =
      `${ws.billingCycle || 'monthly'} billing | ${data.entitlements.paid ? 'White-Label + Store Logo + Custom Domain UNLOCKED' : 'Upgrade to any paid plan ($39/mo annual) for White-Label & Store Logo'}`;

    const u = state.usage || {};
    document.getElementById('set-usage-meters').innerHTML = `
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Members</span><strong class="mono-num">${u.customersUsed ?? 0} / ${u.customerLimit ?? 25}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>A La Carte Tasks</span><strong class="mono-num">${u.bountiesUsed ?? 0} / ${u.bountyLimit ?? 6}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Team Seats</span><strong class="mono-num">${u.seatsUsed ?? 1} / ${u.seatLimit ?? 1}</strong></div></div>
      <div class="delivery-row" style="margin-bottom:0;"><div class="card-head-row"><span>Uploaded Brand Assets</span><strong class="mono-num">${u.assetsUsed ?? 0}</strong></div></div>
    `;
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
        voucherExpiryDays: Number(document.getElementById('set-expiry-days').value || 180),
        freeformEnabled: document.getElementById('set-freeform-enabled').checked,
        freeformRewardRail: document.getElementById('set-freeform-rail').value,
        freeformRewardDollars: Number(document.getElementById('set-freeform-dollars').value || 0),
        referralWelcomeDollars: Number(document.getElementById('set-ref-welcome').value || 0),
        referralReferrerDollars: Number(document.getElementById('set-ref-referrer').value || 0),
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
      state.dnsInstructions = data.dnsInstructions || null;
      state.pendingLogoDataUrl = '';
      state.logoDirty = false;
      state.clearLogoRequested = false;
      renderHeaderAuth();
      renderDnsStatusBox();
      renderSettingsWhiteLabelPreview();
      showToast('White-label branding, economics & integration settings saved.');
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
      const presets = {
        local: { customers: 120, acv: 400 },
        ecommerce_dtc: { customers: 250, acv: 400 },
        smb: { customers: 90, acv: 6000 },
        saas: { customers: 80, acv: 24000 }
      };
      const picked = presets[p] || presets.local;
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

  document.querySelectorAll('.auth-trigger-signup').forEach((b) => b.addEventListener('click', () => openAuthModal('signup')));
  document.querySelectorAll('.auth-trigger-login').forEach((b) => b.addEventListener('click', () => openAuthModal('login')));
  document.getElementById('auth-tab-signup').addEventListener('click', () => openAuthModal('signup'));
  document.getElementById('auth-tab-login').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('auth-form').addEventListener('submit', handleAuthSubmit);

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
    copyText(url, `Copied club link: ${url}`);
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
          body: JSON.stringify({ limit: 200 })
        });
        showToast(`Sent private Member Pass emails to ${res.sentCount} members (${res.remainingCount || 0} remaining).`);
        loadCustomers();
      } catch (err) {
        showToast(err.message, true);
      }
    })
  );

  // View 4: Portal preview switcher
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
    downloadAuthFile('/api/instruments/export?format=csv', `${state.workspace?.slug || 'vouchdrop'}-ledger.csv`);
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
            body: JSON.stringify({ target: btn.dataset.testWebhook })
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

  // Branded path routing: /j/<slug>, /p/<token>, or /<slug>
  const pathRaw = window.location.pathname.replace(/^\/+|\/+$/g, '');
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

  // Custom brand domain resolution (e.g., club.yourbrand.com)
  const host = window.location.hostname.toLowerCase();
  if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.endsWith('.vouchdrop.com') && host !== 'vouchdrop.com') {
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
