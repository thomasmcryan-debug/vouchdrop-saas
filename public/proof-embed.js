(function () {
  const script = document.currentScript;
  if (!script) return;
  const slug = script.getAttribute('data-vouchdrop-slug');
  const origin = new URL(script.src).origin;
  if (!slug) return;

  const container = document.createElement('div');
  container.className = 'vouchdrop-proof-wall';
  container.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;font-family:Inter,system-ui,sans-serif;';
  script.parentNode.insertBefore(container, script.nextSibling);

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  fetch(`${origin}/api/public/proof/${encodeURIComponent(slug)}`)
    .then((r) => r.json())
    .then((data) => {
      const assets = data.assets || [];
      if (!assets.length) return;
      container.innerHTML = assets
        .map(
          (a) => `
        <article style="background:#FFFFFF;border:1.5px solid #0D1F1A;padding:18px;border-radius:6px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#0F9D68;margin-bottom:6px;">
            Verified Customer Proof${a.ftcDisclosed ? ' | Incentivized Honest Review' : ''}
          </div>
          <h4 style="margin:0 0 8px;font-size:16px;color:#0D1F1A;">${esc(a.headline)}</h4>
          <p style="margin:0 0 12px;font-size:14px;color:#354741;line-height:1.5;">"${esc(a.quote)}"</p>
          <div style="font-size:12px;font-weight:600;color:#0D1F1A;">${esc(a.authorName)}, ${esc(a.customerCompany)}</div>
        </article>`
        )
        .join('');
    })
    .catch(() => {});
})();
