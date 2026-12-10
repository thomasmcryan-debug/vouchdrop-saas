const HERO_DEMO_ITEMS = [
  { amount: 350, earned: true },
  { amount: 250, earned: true },
  { amount: 500, earned: true },
  { amount: 150, earned: false }
];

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
  proofAssets: [],
  routingDeliveries: [],
  roiLedger: null,
  activeView: 'overview',
  overviewCycle: 'monthly',
  settingsCycle: 'monthly',
  authMode: 'signup',
  activePortalToken: '',
  activePortalData: null,
  activeSubmitBounty: null,
  activeRefCustomerId: ''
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
  setTimeout(() => el.remove(), 4200);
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

// ==================== VIEW ROUTING ====================
function setActiveView(viewName, portalToken = '') {
  const valid = ['overview', 'bounties', 'customers', 'portal', 'verify', 'settings'];
  const target = valid.includes(viewName) ? viewName : 'overview';
  state.activeView = target;

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === target);
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('is-visible', sec.dataset.viewPanel === target);
  });

  if (target === 'portal' && portalToken) {
    state.activePortalToken = portalToken;
    history.replaceState(null, '', `#portal/${portalToken}`);
    loadPortalByToken(portalToken);
    return;
  }

  if (window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }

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
      <button type="button" class="btn btn-emerald btn-sm" id="btn-open-signup">Launch Free</button>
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

function openAuthModal(mode = 'signup') {
  state.authMode = mode;
  const isSignup = mode === 'signup';
  document.getElementById('auth-modal-title').textContent = isSignup ? 'Launch Free VouchDrop Sandbox' : 'Sign In to VouchDrop';
  document.getElementById('auth-submit-btn').textContent = isSignup ? 'Create Free Sandbox' : 'Sign In';
  document.getElementById('signup-fields').classList.toggle('hidden', !isSignup);
  document.getElementById('auth-name').required = isSignup;
  document.getElementById('auth-tab-signup').classList.toggle('is-active', isSignup);
  document.getElementById('auth-tab-login').classList.toggle('is-active', !isSignup);
  document.getElementById('auth-modal').classList.remove('hidden');
}

function closeAuthModal() {
  document.getElementById('auth-modal').classList.add('hidden');
}

async function handleAuthSubmit(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const name = document.getElementById('auth-name').value.trim();
  const workspaceName = document.getElementById('auth-workspace').value.trim();
  const businessType = document.getElementById('auth-business-type')?.value || 'brick_and_mortar';

  try {
    const endpoint = state.authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
    const body = state.authMode === 'signup' ? { name, workspaceName, businessType, email, password } : { email, password };
    const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body), noAuth: true });
    state.token = data.token;
    localStorage.setItem('vd_auth_token', data.token);
    form.reset();
    await hydrateSession();
    closeAuthModal();
    showToast(
      state.authMode === 'signup'
        ? `Workspace "${data.workspace.name}" created with 6 proactive tasks.`
        : `Signed in to ${data.workspace.name}.`
    );
    setActiveView('bounties');
  } catch (err) {
    showToast(err.message, true);
  }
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
  localStorage.removeItem('vd_auth_token');
  renderHeaderAuth();
  renderPricingGrids();
  document.getElementById('bounties-auth-banner').classList.remove('hidden');
}

async function hydrateSession() {
  if (!state.token) {
    renderHeaderAuth();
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
    document.getElementById('bounties-auth-banner').classList.add('hidden');
  } catch {
    clearSession();
  }
}

// ==================== OVERVIEW: HERO DEMO, ROI CALC, BOUNTY GRID, PRICING ====================
function renderHeroDemo() {
  const total = HERO_DEMO_ITEMS.reduce((s, item) => s + (item.earned ? item.amount : 0), 0);
  const target = 1500;
  const pct = Math.min(100, Math.round((total / target) * 100));
  const saved = Math.max(0, 7200 - total);
  document.getElementById('hero-demo-badge').textContent = `$${total.toLocaleString()} / $${target.toLocaleString()} UNLOCKED`;
  document.getElementById('hero-demo-bar').style.width = `${pct}%`;
  document.getElementById('hero-demo-saved').textContent = `$${saved.toLocaleString()}`;
  document.querySelectorAll('[data-demo-toggle]').forEach((btn) => {
    const idx = Number(btn.dataset.demoToggle);
    btn.classList.toggle('is-earned', Boolean(HERO_DEMO_ITEMS[idx]?.earned));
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

  const negotiatingAccounts = Math.max(1, Math.round(customers * (discRate / 100)));
  const blanketGiven = negotiatingAccounts * acv * (blanketPct / 100);
  const vouchdropCreditAvg = negotiatingAccounts * acv * Math.min(0.06, (blanketPct / 100) * 0.35);
  const marginSaved = Math.max(0, Math.round(blanketGiven - vouchdropCreditAvg));
  const proofAssets = Math.round(negotiatingAccounts * 1.5);
  const referrals = Math.max(2, Math.round(negotiatingAccounts * 0.55));

  let rec = { name: 'Starter', annualMonthly: 122 };
  if (customers > 1500) rec = { name: 'Scale', annualMonthly: 829 };
  else if (customers > 150) rec = { name: 'Growth', annualMonthly: 329 };

  const annualCost = rec.annualMonthly * 12;
  const multiple = Math.max(1, Math.round(marginSaved / annualCost));

  document.getElementById('roi-margin-saved').textContent = fmtMoney(marginSaved);
  document.getElementById('roi-proof-assets').textContent = `${proofAssets} stories & calls`;
  document.getElementById('roi-referrals').textContent = `${referrals} warm intros`;
  document.getElementById('roi-rec-plan').textContent = `${rec.name} ($${rec.annualMonthly}/mo annual)`;
  document.getElementById('roi-multiple').textContent = `${multiple}x`;
}

function renderOverviewBountyGrid() {
  const el = document.getElementById('overview-bounty-types');
  el.innerHTML = state.bountyTypes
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
      let label = p.id === 'free' ? 'Start Free' : `Select ${p.name}`;
      if (current) {
        if (isCurrent) label = 'Current Plan';
        else if (rank[p.id] > rank[current]) label = `Upgrade to ${p.name}`;
        else label = `Downgrade to ${p.name}`;
      }
      return `
        <article class="plan-card${p.id === 'growth' ? ' is-featured' : ''}">
          <div class="card-head-row">
            <h3>${esc(p.name)}</h3>
            <span class="status-badge${p.id === 'growth' ? ' is-emerald' : ''}">${esc(p.badge)}</span>
          </div>
          <p class="muted-text">${esc(p.tagline)}</p>
          <div>
            <span class="plan-price">$${price.toLocaleString()}</span>
            <span class="muted-text">/mo${p.monthlyPrice > 0 && cycle === 'annual' ? ' annual' : ''}</span>
          </div>
          <ul class="plan-list">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
          <button type="button" class="btn ${p.id === 'growth' ? 'btn-emerald' : 'btn-ink'} btn-full plan-select-btn" data-plan-id="${p.id}" data-cycle="${cycle}" ${isCurrent ? 'disabled' : ''}>${esc(label)}</button>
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

// ==================== VIEW 2: BOUNTY STUDIO ====================
function populateBountyFormSelects() {
  document.getElementById('bnt-type').innerHTML = state.bountyTypes
    .map((t) => `<option value="${t.id}">${esc(t.name)} (${esc(t.category)})</option>`)
    .join('');
  document.getElementById('bnt-rail').innerHTML = state.rewardRails
    .map((r) => `<option value="${r.id}">${esc(r.label)}</option>`)
    .join('');
}

async function loadBounties() {
  const banner = document.getElementById('bounties-auth-banner');
  banner.classList.toggle('hidden', Boolean(state.user));
  if (!state.user) {
    document.getElementById('bounties-list').innerHTML =
      '<div class="panel-card"><p class="muted-text">Sign up free to view and customize your 6 preloaded customer bounties.</p></div>';
    return;
  }
  try {
    const data = await apiFetch('/api/bounties');
    state.bounties = data.bounties || [];
    const limit = state.plan?.bountyLimit || 6;
    document.getElementById('bounty-quota-label').textContent = `${state.bounties.length} / ${limit} Bounties`;
    renderBountiesList();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderBountiesList() {
  const listEl = document.getElementById('bounties-list');
  if (!state.bounties.length) {
    listEl.innerHTML = '<div class="panel-card"><p class="muted-text">No bounties yet. Create your first customer ask on the left.</p></div>';
    return;
  }
  listEl.innerHTML = state.bounties
    .map(
      (b) => `
      <article class="bounty-row-card${b.active ? '' : ' is-paused'}">
        <div class="card-head-row">
          <div>
            <span class="status-badge is-emerald">${esc(b.rewardLabel)}</span>
            <span class="status-badge">${esc(b.rewardRail)}</span>
            ${b.ftcDisclosureRequired ? '<span class="status-badge is-amber">FTC Disclosed</span>' : ''}
            ${b.autoApprove ? '<span class="status-badge">Auto-Approve</span>' : ''}
          </div>
          <span class="micro-label">${esc(b.routingTarget)} | ${b.cooldownDays}d cap</span>
        </div>
        <h4>${esc(b.title)}</h4>
        <p class="muted-text">${esc(b.description)}</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-outline btn-sm bnt-toggle-btn" data-id="${b.id}" data-active="${b.active}">${b.active ? 'Pause' : 'Activate'}</button>
          <button type="button" class="btn btn-ghost btn-sm bnt-del-btn" data-id="${b.id}">Delete</button>
        </div>
      </article>`
    )
    .join('');

  listEl.querySelectorAll('.bnt-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextActive = btn.dataset.active !== 'true';
      try {
        await apiFetch(`/api/bounties/${btn.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ active: nextActive }) });
        showToast(nextActive ? 'Bounty activated.' : 'Bounty paused.');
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
        showToast('Bounty deleted.');
        loadBounties();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

async function handleBountyCreate(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  if (!state.user) {
    openAuthModal('signup');
    return;
  }
  try {
    await apiFetch('/api/bounties', {
      method: 'POST',
      body: JSON.stringify({
        bountyType: document.getElementById('bnt-type').value,
        title: document.getElementById('bnt-title').value.trim(),
        description: document.getElementById('bnt-desc').value.trim(),
        rewardRail: document.getElementById('bnt-rail').value,
        rewardDollars: Number(document.getElementById('bnt-dollars').value),
        rewardLabel: document.getElementById('bnt-reward-label').value.trim(),
        routingTarget: document.getElementById('bnt-routing').value,
        cooldownDays: Number(document.getElementById('bnt-cooldown').value),
        autoApprove: document.getElementById('bnt-auto-approve').checked
      })
    });
    form.reset();
    showToast('Bounty added to customer portal.');
    loadBounties();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== VIEW 3: RENEWALS & REFERENCE ROSTER ====================
async function loadCustomers() {
  if (!state.user) {
    document.getElementById('customers-list').innerHTML =
      '<div class="panel-card"><p class="muted-text">Sign in to manage customer renewal targets, magic links, and reference burnout caps.</p></div>';
    return;
  }
  try {
    const data = await apiFetch('/api/customers');
    state.customers = data.customers || [];
    state.referenceCalls = data.referenceCalls || [];
    document.getElementById('total-ref-arr-label').textContent =
      `Reference-Influenced ARR: ${fmtCents(data.totalInfluencedArrCents)}`;
    renderCustomersList();
    renderReferenceCalls();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderCustomersList() {
  const el = document.getElementById('customers-list');
  el.innerHTML = state.customers
    .map((c) => {
      const refBadgeClass = c.referenceStatus.eligible ? 'is-emerald' : 'is-amber';
      return `
        <article class="customer-card">
          <div class="card-head-row">
            <div>
              <h3>${esc(c.companyName)}</h3>
              <span class="muted-text">${esc(c.contactName)} | ${esc(c.contactEmail)}</span>
            </div>
            <span class="status-badge">${fmtCents(c.acvCents)} ACV</span>
          </div>

          <div>
            <div class="card-head-row" style="margin-bottom:5px;">
              <span class="micro-label">RENEWAL BOUNTY PROGRESS (RENEWS ${esc(c.renewalDate || 'TBD')})</span>
              <span class="mono-val">${fmtCents(c.creditsEarnedCents)} / ${fmtCents(c.renewalTargetCents)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${c.renewalProgressPct}%;"></div>
            </div>
            <span class="muted-text" style="font-size:12px;">Annual credit cap: ${fmtCents(c.annualCapCents)} (${c.capUsedPct}% used)</span>
          </div>

          <div class="card-head-row">
            <span class="status-badge ${refBadgeClass}">${esc(c.referenceStatus.reason)}</span>
          </div>

          <div class="panel-actions">
            <button type="button" class="btn btn-emerald btn-sm cust-open-portal-btn" data-token="${esc(c.magicToken)}">Open Customer Portal</button>
            <button type="button" class="btn btn-outline btn-sm cust-send-link-btn" data-id="${c.id}">Email Magic Link</button>
            <button type="button" class="btn btn-ink btn-sm cust-ref-btn" data-id="${c.id}" data-name="${esc(c.companyName)}">Log Reference Call</button>
          </div>
        </article>`;
    })
    .join('');

  el.querySelectorAll('.cust-open-portal-btn').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView('portal', btn.dataset.token));
  });
  el.querySelectorAll('.cust-send-link-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/customers/${btn.dataset.id}/send-link`, { method: 'POST', body: JSON.stringify({}) });
        showToast('Renewal magic-link email dispatched via Resend.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
  el.querySelectorAll('.cust-ref-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeRefCustomerId = btn.dataset.id;
      document.getElementById('refcall-customer-label').textContent = `Reference Advocate: ${btn.dataset.name}`;
      document.getElementById('refcall-modal').classList.remove('hidden');
    });
  });
}

function renderReferenceCalls() {
  const el = document.getElementById('reference-calls-list');
  if (!state.referenceCalls.length) {
    el.innerHTML = '<p class="muted-text">No reference calls logged yet. Click "Log Reference Call" on any customer to track pipeline ARR and activate their 90-day burnout cap.</p>';
    return;
  }
  el.innerHTML = state.referenceCalls
    .map(
      (r) => `
      <div class="delivery-row">
        <div class="card-head-row">
          <strong>${esc(r.customerCompany)} (${esc(r.contactName)}) -> Prospect: ${esc(r.prospectCompany)}</strong>
          <span class="status-badge is-emerald">${fmtCents(r.influencedArrCents)} Influenced ARR</span>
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
    showToast('Customer account created with renewal magic link.');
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
    document.getElementById('refcall-modal').classList.add('hidden');
    showToast('Reference call logged and burnout cooldown activated.');
    loadCustomers();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== VIEW 4: CUSTOMER MAGIC-LINK PORTAL ====================
async function loadPortalForCurrentContext() {
  const bar = document.getElementById('portal-vendor-bar');
  if (state.user) {
    if (!state.customers.length) {
      const data = await apiFetch('/api/customers').catch(() => ({ customers: [] }));
      state.customers = data.customers || [];
    }
    if (state.customers.length) {
      bar.classList.remove('hidden');
      const select = document.getElementById('portal-customer-select');
      select.innerHTML = state.customers
        .map((c) => `<option value="${esc(c.magicToken)}">${esc(c.companyName)} (${esc(c.contactName)})</option>`)
        .join('');
      const chosenToken = state.activePortalToken || state.customers[0].magicToken;
      state.activePortalToken = chosenToken;
      select.value = chosenToken;
      await loadPortalByToken(chosenToken);
      return;
    }
  } else {
    bar.classList.add('hidden');
  }

  if (state.activePortalToken) {
    await loadPortalByToken(state.activePortalToken);
  }
}

async function loadPortalByToken(magicToken) {
  try {
    const data = await apiFetch(`/api/portal/${encodeURIComponent(magicToken)}`, { noAuth: true });
    state.activePortalData = data;
    renderCustomerPortal(data);
  } catch (err) {
    document.getElementById('portal-content').innerHTML = `<div class="panel-card"><p class="muted-text">${esc(err.message)}</p></div>`;
  }
}

function renderCustomerPortal(data) {
  const { workspace, customer, bounties, submissions } = data;
  const container = document.getElementById('portal-content');

  container.innerHTML = `
    <div class="portal-hero-banner" style="border-top: 5px solid ${esc(workspace.brandColor || '#0F9D68')};">
      <div class="card-head-row">
        <div>
          <span class="eyebrow">${esc(workspace.name)} CUSTOMER CREDIT PORTAL</span>
          <h2>Welcome, ${esc(customer.contactName)} (${esc(customer.companyName)})</h2>
        </div>
        <span class="status-badge is-emerald">${fmtCents(customer.creditsEarnedCents)} EARNED</span>
      </div>
      <div>
        <div class="card-head-row" style="margin-bottom:6px;">
          <span class="micro-label">RENEWAL PARTICIPATION PROGRESS (TARGET: ${fmtCents(customer.renewalTargetCents)} BY ${esc(customer.renewalDate || 'RENEWAL')})</span>
          <span class="mono-val">${customer.renewalProgressPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${customer.renewalProgressPct}%;background:${esc(workspace.brandColor || '#0F9D68')};"></div>
        </div>
        <p class="muted-text" style="margin-top:6px;">Remaining annual credit cap: <strong>${fmtCents(customer.remainingCapCents)}</strong> of ${fmtCents(customer.annualCapCents)}.</p>
      </div>
    </div>

    <div class="section-header" style="margin-bottom:16px;">
      <h3>Available A La Carte Bounties</h3>
    </div>
    <div class="portal-bounties-grid">
      ${bounties
        .map(
          (b) => `
          <article class="panel-card">
            <div class="card-head-row">
              <span class="status-badge is-emerald">${esc(b.rewardLabel)}</span>
              ${b.ftcDisclosureRequired ? '<span class="status-badge is-amber">Honest Review (Any Rating)</span>' : ''}
            </div>
            <h4>${esc(b.title)}</h4>
            <p class="muted-text" style="flex:1;">${esc(b.description)}</p>
            <button type="button" class="btn btn-ink btn-full portal-claim-btn" data-bounty-id="${b.id}">Complete &amp; Claim</button>
          </article>`
        )
        .join('')}
    </div>

    <div class="panel-card">
      <h3>Your Participation &amp; Credit History</h3>
      ${
        submissions.length
          ? submissions
              .map(
                (s) => `
            <div class="delivery-row">
              <div class="card-head-row">
                <strong>${esc(s.bountyTitle)}</strong>
                <span class="status-badge ${s.status === 'approved' ? 'is-emerald' : s.status === 'rejected' ? 'is-danger' : 'is-amber'}">${esc(s.status)} | ${esc(s.rewardLabel)}</span>
              </div>
              <span class="muted-text">Payout: ${esc(s.payoutStatus)}${s.payoutReference ? ` (${esc(s.payoutReference)})` : ''}</span>
            </div>`
              )
              .join('')
          : '<p class="muted-text">No submissions yet. Pick any bounty above to start unlocking credits.</p>'
      }
    </div>
  `;

  container.querySelectorAll('.portal-claim-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bounty = bounties.find((b) => b.id === btn.dataset.bountyId);
      if (bounty) openSubmissionModal(bounty);
    });
  });
}

function openSubmissionModal(bounty) {
  state.activeSubmitBounty = bounty;
  document.getElementById('submit-modal-title').textContent = `${bounty.title} (${bounty.rewardLabel})`;
  document.getElementById('submit-modal-desc').textContent = bounty.instructions || bounty.description;

  const fieldsEl = document.getElementById('submit-dynamic-fields');
  if (bounty.bountyType === 'case_study') {
    fieldsEl.innerHTML = `
      <label class="micro-label" for="sub-author-title">Your Job Title</label>
      <input type="text" id="sub-author-title" class="text-input" placeholder="VP of Operations" required />
      <label class="micro-label" for="sub-challenge">1. What problem were you solving before adopting us?</label>
      <textarea id="sub-challenge" rows="2" class="text-input" required></textarea>
      <label class="micro-label" for="sub-outcome">2. What changed after rollout (quotable highlight)?</label>
      <textarea id="sub-outcome" rows="3" class="text-input" required></textarea>
      <label class="micro-label" for="sub-metric">3. Key Measurable Result</label>
      <input type="text" id="sub-metric" class="text-input" placeholder="e.g., Cut onboarding time by 42% in 60 days" required />
      <label class="checkbox-row">
        <input type="checkbox" id="sub-publish-consent" checked />
        <span>I consent to publish this verified story on the public Proof Wall.</span>
      </label>
    `;
  } else if (bounty.bountyType === 'referral') {
    fieldsEl.innerHTML = `
      <label class="micro-label" for="sub-prospect-name">Peer Full Name</label>
      <input type="text" id="sub-prospect-name" class="text-input" placeholder="Samira Patel" required />
      <label class="micro-label" for="sub-prospect-company">Peer Company</label>
      <input type="text" id="sub-prospect-company" class="text-input" placeholder="Apex Freight" required />
      <label class="micro-label" for="sub-prospect-email">Peer Work Email</label>
      <input type="email" id="sub-prospect-email" class="text-input" placeholder="samira@apexfreight.io" required />
      <label class="micro-label" for="sub-context">Intro Context for Sales / CSM</label>
      <textarea id="sub-context" rows="3" class="text-input" placeholder="They are replacing their legacy tool in Q2 and asked who we use." required></textarea>
    `;
  } else if (bounty.bountyType === 'public_review') {
    fieldsEl.innerHTML = `
      <label class="micro-label" for="sub-platform">Review Platform</label>
      <select id="sub-platform" class="select-input">
        <option value="G2">G2</option>
        <option value="Capterra">Capterra</option>
        <option value="Trustpilot">Trustpilot</option>
      </select>
      <label class="micro-label" for="sub-review-url">Published Review URL</label>
      <input type="url" id="sub-review-url" class="text-input" placeholder="https://www.g2.com/products/..." required />
      <label class="micro-label" for="sub-review-excerpt">Brief Summary of Your Honest Review</label>
      <textarea id="sub-review-excerpt" rows="3" class="text-input" required></textarea>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-ftc-disclosed" required />
        <span>I confirm this is my honest, unbiased review (regardless of rating) and includes standard incentive disclosure per FTC guidelines.</span>
      </label>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-publish-consent" checked />
        <span>Allow sharing my disclosed quote on the Verified Proof Wall.</span>
      </label>
    `;
  } else if (bounty.bountyType === 'product_feedback') {
    fieldsEl.innerHTML = `
      <label class="micro-label" for="sub-feature-area">Product Area Tested</label>
      <input type="text" id="sub-feature-area" class="text-input" placeholder="Billing Reports / Workflow Builder" required />
      <label class="micro-label" for="sub-priority">Impact Severity</label>
      <select id="sub-priority" class="select-input">
        <option value="High">High Impact</option>
        <option value="Medium" selected>Medium Impact</option>
        <option value="Low">Nice to Have</option>
      </select>
      <label class="micro-label" for="sub-friction">Blunt Feedback &amp; Friction Points</label>
      <textarea id="sub-friction" rows="4" class="text-input" required></textarea>
    `;
  } else {
    fieldsEl.innerHTML = `
      <label class="micro-label" for="sub-notes">Participation Details / Availability / Links</label>
      <textarea id="sub-notes" rows="4" class="text-input" placeholder="Share your availability, logo approval confirmation, or workflow template details..." required></textarea>
      <label class="checkbox-row">
        <input type="checkbox" id="sub-publish-consent" />
        <span>Grant permission to showcase company name or quote on the Proof Wall.</span>
      </label>
    `;
  }

  document.getElementById('submit-modal').classList.remove('hidden');
}

async function handlePortalSubmission(evt) {
  evt.preventDefault();
  const form = evt.currentTarget;
  const bounty = state.activeSubmitBounty;
  if (!bounty || !state.activePortalToken) return;

  const val = (id) => document.getElementById(id)?.value?.trim() || '';
  const chk = (id) => Boolean(document.getElementById(id)?.checked);

  let payload = {};
  if (bounty.bountyType === 'case_study') {
    payload = { authorTitle: val('sub-author-title'), challenge: val('sub-challenge'), outcome: val('sub-outcome'), metric: val('sub-metric') };
  } else if (bounty.bountyType === 'referral') {
    payload = { prospectName: val('sub-prospect-name'), prospectCompany: val('sub-prospect-company'), prospectEmail: val('sub-prospect-email'), context: val('sub-context') };
  } else if (bounty.bountyType === 'public_review') {
    payload = { platform: val('sub-platform'), reviewUrl: val('sub-review-url'), reviewExcerpt: val('sub-review-excerpt') };
  } else if (bounty.bountyType === 'product_feedback') {
    payload = { featureArea: val('sub-feature-area'), priority: val('sub-priority'), friction: val('sub-friction') };
  } else {
    payload = { notes: val('sub-notes') };
  }

  try {
    const res = await apiFetch(`/api/portal/${encodeURIComponent(state.activePortalToken)}/submissions`, {
      method: 'POST',
      noAuth: true,
      body: JSON.stringify({
        bountyId: bounty.id,
        payload,
        publishConsent: chk('sub-publish-consent'),
        ftcDisclosed: chk('sub-ftc-disclosed')
      })
    });
    form.reset();
    document.getElementById('submit-modal').classList.add('hidden');
    showToast(res.autoFulfilled ? 'Submitted and reward credited automatically.' : 'Submitted for verification! Vendor can approve in Verify & Proof.');
    await loadPortalByToken(state.activePortalToken);
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== VIEW 5: VERIFY, PROOF WALL & CFO ROI LEDGER ====================
async function loadVerifyView() {
  if (!state.user) {
    document.getElementById('roi-kpi-strip').innerHTML = '';
    document.getElementById('submissions-queue-list').innerHTML = '<p class="muted-text">Sign in to verify submissions and publish to your Proof Wall.</p>';
    return;
  }
  try {
    const data = await apiFetch('/api/submissions');
    state.submissions = data.submissions || [];
    state.proofAssets = data.proofAssets || [];
    state.routingDeliveries = data.routingDeliveries || [];
    state.roiLedger = data.roiLedger;
    renderVerifyView();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderVerifyView() {
  const roi = state.roiLedger || {};
  document.getElementById('roi-kpi-strip').innerHTML = `
    <div class="kpi-box"><span class="micro-label">CASH MARGIN PROTECTED</span><strong class="accent-emerald">${fmtCents(roi.cashMarginProtectedCents)}</strong><span class="muted-text">vs 20% blanket discounts</span></div>
    <div class="kpi-box"><span class="micro-label">CREDITS FULFILLED</span><strong>${fmtCents(roi.totalCreditsIssuedCents)}</strong><span class="muted-text">Stripe &amp; renewal ledger</span></div>
    <div class="kpi-box"><span class="micro-label">PROOF ASSETS LIVE</span><strong>${roi.publishedProofCount || 0}</strong><span class="muted-text">${roi.referralsRouted || 0} referrals | ${roi.productInsights || 0} product briefs</span></div>
    <div class="kpi-box"><span class="micro-label">REFERENCE-INFLUENCED ARR</span><strong class="accent-emerald">${fmtCents(roi.referenceInfluencedArrCents)}</strong><span class="muted-text">${roi.referenceCallsCompleted || 0} completed calls</span></div>
  `;

  const queueEl = document.getElementById('submissions-queue-list');
  queueEl.innerHTML = state.submissions.length
    ? state.submissions
        .map((s) => {
          const summary = s.distilledSummary || {};
          const previewText =
            summary.quote || summary.summary || (summary.prospectCompany ? `Referred ${summary.prospectName} at ${summary.prospectCompany}` : JSON.stringify(s.payload));
          return `
            <div class="submission-card">
              <div class="card-head-row">
                <strong>${esc(s.customerCompany)} (${esc(s.customerContact)})</strong>
                <span class="status-badge ${s.status === 'approved' ? 'is-emerald' : s.status === 'rejected' ? 'is-danger' : 'is-amber'}">${esc(s.status)}</span>
              </div>
              <div class="muted-text"><strong>${esc(s.bountyTitle)}</strong> | ${esc(s.rewardLabel)} (${esc(s.rewardRail)})</div>
              <p style="font-size:13.5px;">"${esc(previewText)}"</p>
              ${
                s.status === 'pending'
                  ? `<div class="panel-actions">
                      <button type="button" class="btn btn-emerald btn-sm sub-approve-btn" data-id="${s.id}">Approve &amp; Fulfill</button>
                      <button type="button" class="btn btn-outline btn-sm sub-reject-btn" data-id="${s.id}">Reject</button>
                    </div>`
                  : `<span class="micro-label">Payout: ${esc(s.payoutStatus)} ${s.payoutReference ? `(${esc(s.payoutReference)})` : ''}</span>`
              }
            </div>`;
        })
        .join('')
    : '<p class="muted-text">No customer submissions yet. Open Customer Portal to submit a test case study, referral, review, or beta test.</p>';

  queueEl.querySelectorAll('.sub-approve-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiFetch(`/api/submissions/${btn.dataset.id}/approve`, { method: 'POST', body: JSON.stringify({}) });
        showToast(res.publishedAsset ? 'Approved, reward credited, and published to Proof Wall!' : 'Approved, reward fulfilled, and routed.');
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
  queueEl.querySelectorAll('.sub-reject-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/submissions/${btn.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({}) });
        showToast('Submission rejected.');
        loadVerifyView();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const logEl = document.getElementById('routing-log-list');
  logEl.innerHTML = state.routingDeliveries.length
    ? state.routingDeliveries
        .map(
          (d) => `
          <div class="delivery-row">
            <div class="card-head-row">
              <span class="status-badge">${esc(d.channel)}</span>
              <span class="micro-label">${esc(d.status)}</span>
            </div>
            <strong style="font-size:13px;">${esc(d.targetLabel)}</strong>
            <span class="muted-text" style="font-size:12px;">${esc(d.payloadPreview)}</span>
          </div>`
        )
        .join('')
    : '<p class="muted-text">Stripe credit fulfillments, Slack referral pings, Product feedback briefs, and Resend emails appear here.</p>';

  const slug = state.workspace?.slug || 'your-workspace';
  const snippet = `<script src="${window.location.origin}/proof-embed.js" data-vouchdrop-slug="${slug}"></script>`;
  document.getElementById('proof-embed-snippet').textContent = snippet;

  const wallEl = document.getElementById('proof-wall-grid');
  wallEl.innerHTML = state.proofAssets.length
    ? state.proofAssets
        .map(
          (p) => `
          <article class="proof-card">
            <div class="card-head-row">
              <span class="status-badge is-emerald">Verified Human Proof</span>
              ${p.ftcDisclosed ? '<span class="status-badge is-amber">FTC Disclosed</span>' : ''}
            </div>
            <h4>${esc(p.headline)}</h4>
            <p class="muted-text">"${esc(p.quote)}"</p>
            ${p.metricsHighlight ? `<strong class="mono-num accent-emerald" style="font-size:12.5px;">${esc(p.metricsHighlight)}</strong>` : ''}
            <span style="font-size:12.5px;font-weight:600;">${esc(p.authorName)}, ${esc(p.customerCompany)}</span>
          </article>`
        )
        .join('')
    : '<p class="muted-text">Approve a consented Case Study or Honest Review to publish your first Verified Proof card automatically.</p>';
}

// ==================== VIEW 6: SETTINGS & BILLING ====================
async function loadSettingsView() {
  if (!state.user) return;
  await hydrateSession();
  const ws = state.workspace;
  document.getElementById('set-ws-name').value = ws.name || '';
  document.getElementById('set-brand-color').value = ws.brandColor || '#0F9D68';
  document.getElementById('set-cap-pct').value = ws.defaultAnnualCapPct || 15;
  document.getElementById('set-slack-sales').value = ws.slackSalesWebhook || '';
  document.getElementById('set-slack-product').value = ws.slackProductWebhook || '';
  document.getElementById('set-usage-webhook').value = ws.usageCreditWebhook || '';
  document.getElementById('set-webhook-secret').value = ws.usageWebhookSecret || '';

  document.getElementById('set-plan-badge').textContent = ws.plan.toUpperCase();
  document.getElementById('set-plan-meta').textContent = `${ws.billingCycle === 'annual' ? 'Annual' : 'Monthly'} billing | Status: ${ws.subscriptionStatus}`;

  const u = state.usage || { customersUsed: 0, customerLimit: 15, bountiesUsed: 0, bountyLimit: 6 };
  document.getElementById('set-usage-meters').innerHTML = `
    <div>
      <div class="card-head-row"><span>Customer Accounts</span><span class="mono-val">${u.customersUsed} / ${u.customerLimit}</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.round((u.customersUsed / Math.max(1, u.customerLimit)) * 100))}%;"></div></div>
    </div>
    <div>
      <div class="card-head-row"><span>Active Bounties</span><span class="mono-val">${u.bountiesUsed} / ${u.bountyLimit}</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.round((u.bountiesUsed / Math.max(1, u.bountyLimit)) * 100))}%;"></div></div>
    </div>
  `;
  renderPricingGrids();
}

async function handleSettingsSave(evt) {
  evt.preventDefault();
  if (!state.user) return;
  try {
    await apiFetch('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        name: document.getElementById('set-ws-name').value.trim(),
        brandColor: document.getElementById('set-brand-color').value,
        defaultAnnualCapPct: Number(document.getElementById('set-cap-pct').value),
        slackSalesWebhook: document.getElementById('set-slack-sales').value.trim(),
        slackProductWebhook: document.getElementById('set-slack-product').value.trim(),
        usageCreditWebhook: document.getElementById('set-usage-webhook').value.trim()
      })
    });
    await hydrateSession();
    showToast('Workspace branding and webhooks saved.');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function handleBillingPortal() {
  if (!state.user) return;
  try {
    const data = await apiFetch('/api/billing/portal', { method: 'POST', body: JSON.stringify({}) });
    if (data.mode === 'stripe' && data.portalUrl) window.location.href = data.portalUrl;
    else showToast(data.message || 'Billing portal sandbox opened.');
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== BOOTSTRAP ====================
function bindEvents() {
  document.getElementById('brand-logo').addEventListener('click', (e) => {
    e.preventDefault();
    setActiveView('overview');
  });
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });

  document.getElementById('hero-start-btn').addEventListener('click', () => {
    if (state.user) setActiveView('bounties');
    else openAuthModal('signup');
  });
  document.getElementById('hero-roi-btn').addEventListener('click', () => {
    document.getElementById('roi-section').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('roi-start-cta').addEventListener('click', () => {
    if (state.user) setActiveView('bounties');
    else openAuthModal('signup');
  });

  document.querySelectorAll('[data-demo-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.demoToggle);
      HERO_DEMO_ITEMS[idx].earned = !HERO_DEMO_ITEMS[idx].earned;
      renderHeroDemo();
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
  document.getElementById('btn-close-auth-modal').addEventListener('click', closeAuthModal);
  document.getElementById('auth-tab-signup').addEventListener('click', () => openAuthModal('signup'));
  document.getElementById('auth-tab-login').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('auth-form').addEventListener('submit', handleAuthSubmit);

  document.getElementById('bounty-create-form').addEventListener('submit', handleBountyCreate);
  document.getElementById('customer-create-form').addEventListener('submit', handleCustomerCreate);
  document.getElementById('btn-close-refcall-modal').addEventListener('click', () => {
    document.getElementById('refcall-modal').classList.add('hidden');
  });
  document.getElementById('refcall-form').addEventListener('submit', handleRefCallSubmit);

  document.getElementById('portal-customer-select').addEventListener('change', (e) => {
    state.activePortalToken = e.target.value;
    loadPortalByToken(e.target.value);
  });
  document.getElementById('btn-copy-portal-link').addEventListener('click', async () => {
    const link = `${window.location.origin}/#portal/${state.activePortalToken}`;
    await navigator.clipboard?.writeText(link).catch(() => {});
    showToast('Customer magic link copied.');
  });
  document.getElementById('btn-close-submit-modal').addEventListener('click', () => {
    document.getElementById('submit-modal').classList.add('hidden');
  });
  document.getElementById('portal-submission-form').addEventListener('submit', handlePortalSubmission);

  document.getElementById('btn-refresh-verify').addEventListener('click', loadVerifyView);
  document.getElementById('voucher-redeem-form')?.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const form = evt.currentTarget;
    const voucherCode = document.getElementById('voucher-redeem-code').value.trim().toUpperCase();
    if (!voucherCode) return;
    try {
      await apiFetch('/api/submissions/redeem-voucher', {
        method: 'POST',
        body: JSON.stringify({ voucherCode })
      });
      form.reset();
      showToast(`Voucher ${voucherCode} redeemed cleanly.`);
      loadVerifyView();
    } catch (err) {
      showToast(err.message, true);
    }
  });
  document.getElementById('btn-copy-embed').addEventListener('click', async () => {
    const snippet = document.getElementById('proof-embed-snippet').textContent;
    await navigator.clipboard?.writeText(snippet).catch(() => {});
    showToast('Proof Wall embed snippet copied.');
  });

  document.getElementById('settings-form').addEventListener('submit', handleSettingsSave);
  document.getElementById('btn-logout-all').addEventListener('click', handleLogoutAll);
  document.getElementById('btn-billing-portal').addEventListener('click', handleBillingPortal);
}

async function init() {
  bindEvents();
  renderHeroDemo();
  updateRoiCalculator();

  try {
    const catalog = await apiFetch('/api/catalog', { noAuth: true });
    state.bountyTypes = catalog.bountyTypes || [];
    state.rewardRails = catalog.rewardRails || [];
    state.plans = catalog.plans || [];
    renderOverviewBountyGrid();
    populateBountyFormSelects();
    renderPricingGrids();
  } catch (err) {
    showToast(`Failed to load catalog: ${err.message}`, true);
  }

  await hydrateSession();

  const rawHash = window.location.hash.replace('#', '');
  if (rawHash.startsWith('portal/')) {
    const token = rawHash.slice('portal/'.length).split('?')[0];
    setActiveView('portal', token);
  } else {
    const view = rawHash.split('?')[0];
    if (['overview', 'bounties', 'customers', 'portal', 'verify', 'settings'].includes(view)) {
      setActiveView(view);
    }
  }
}

init();
