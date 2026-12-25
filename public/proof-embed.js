(function () {
  const script = document.currentScript;
  if (!script) return;
  const slug =
    script.getAttribute('data-sharedterm-slug') ||
    script.getAttribute('data-earndown-slug') ||
    script.getAttribute('data-vouchdrop-slug');
  const origin = new URL(script.src).origin;
  if (!slug) return;

  const container = document.createElement('div');
  container.className = 'sharedterm-proof-wall';
  container.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px;font-family:Inter,system-ui,sans-serif;';
  script.parentNode.insertBefore(container, script.nextSibling);

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function resolveImgUrl(raw) {
    const str = String(raw || '').trim();
    if (!str) return '';
    if (str.startsWith('/api/public/assets/')) return `${origin}${str}`;
    if (/^https:\/\//i.test(str)) return str;
    return '';
  }

  fetch(`${origin}/api/public/proof/${encodeURIComponent(slug)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      const assets = data.assets || [];
      if (!assets.length) return;
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(data.workspace?.brandColor || '')) ? data.workspace.brandColor : '#0D7A52';
      const voice = data.workspace?.voice || {};
      const badgeLabel = voice.proofBadge || 'Verified Client Outcome';
      const ctaLabel = voice.proofCta || 'Open our partner credit portal ->';
      const clubUrl = data.workspace?.clubUrl || `${origin}/j/${encodeURIComponent(slug)}`;

      const cardsHtml = assets
        .map((a) => {
          const imgSrc = resolveImgUrl(a.imageUrl);
          return `
        <article style="background:#FFFDF8;border:2px solid #11211B;box-shadow:4px 4px 0 #11211B;padding:20px;border-radius:4px;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            ${imgSrc ? `<img src="${esc(imgSrc)}" alt="${esc(a.headline)}" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover;border:1.5px solid #11211B;margin-bottom:12px;display:block;" />` : ''}
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
              <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${accent};">
                ${esc(badgeLabel)}${a.ftcDisclosed ? ' | Disclosed Review' : ''}
              </span>
              ${a.metricsHighlight ? `<span style="font-size:11px;font-weight:800;background:#11211B;color:#FFFDF8;padding:3px 8px;border-radius:2px;">${esc(a.metricsHighlight)}</span>` : ''}
            </div>
            <h4 style="margin:0 0 8px;font-size:16px;color:#11211B;line-height:1.3;">${esc(a.headline)}</h4>
            <p style="margin:0 0 14px;font-size:14px;color:#485A52;line-height:1.55;">"${esc(a.quote)}"</p>
          </div>
          <div style="border-top:1px dashed #D3CBC0;padding-top:10px;font-size:12px;color:#11211B;">
            <strong>${esc(a.authorName)}</strong>${a.authorTitle ? `, ${esc(a.authorTitle)}` : ''}${a.customerCompany && a.customerCompany !== a.authorName ? ` at <strong>${esc(a.customerCompany)}</strong>` : ''}
          </div>
        </article>`;
        })
        .join('');
      const footerHtml = `
        <div style="grid-column:1 / -1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#F5F0E5;border:1.5px dashed #11211B;font-size:12.5px;">
          <a href="${esc(clubUrl)}" target="_blank" rel="noopener noreferrer" style="color:#11211B;font-weight:700;text-decoration:underline;">
            ${esc(ctaLabel)}
          </a>
          ${data.whiteLabelEnabled ? '' : `<a href="${esc(origin)}" target="_blank" rel="noopener noreferrer" style="color:#485A52;font-size:11px;text-decoration:none;">Powered by SharedTerm</a>`}
        </div>`;
      container.innerHTML = cardsHtml + footerHtml;
    })
    .catch(() => {});
})();
