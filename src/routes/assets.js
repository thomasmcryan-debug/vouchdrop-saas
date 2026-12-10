import express from 'express';

const SAFE_IMG_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function csvEscape(val) {
  let s = String(val ?? '');
  if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createAssetsRouter({ store, requireAuth }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const category = req.query.category ? String(req.query.category) : null;
      const customerId = req.query.customerId ? String(req.query.customerId) : null;
      const assets = await store.listCustomerAssets(req.auth.workspace.id, { category, customerId });
      return res.json({ assets });
    } catch (err) {
      return next(err);
    }
  });

  // Export uploaded customer brand assets (JSON, CSV, or ready-to-share HTML Press Kit)
  router.get('/export', requireAuth, async (req, res, next) => {
    try {
      const { workspace } = req.auth;
      const format = String(req.query.format || 'json').toLowerCase();
      const clearedOnly = req.query.clearedOnly === '1' || req.query.clearedOnly === 'true';
      let assets = await store.listCustomerAssets(workspace.id);
      if (clearedOnly) {
        assets = assets.filter((a) => a.usageRightsGranted);
      }
      const stamp = new Date().toISOString().slice(0, 10);
      const safeSlug = String(workspace.slug || 'brand').replace(/[^a-z0-9-]/gi, '') || 'brand';

      if (format === 'csv') {
        const headers = ['id', 'createdAt', 'customerName', 'customerCompany', 'assetCategory', 'title', 'caption', 'fileName', 'usageRightsGranted', 'externalUrl'];
        const rows = [headers.join(',')];
        for (const a of assets) {
          rows.push(
            [
              a.id,
              a.createdAt,
              a.customerName,
              a.customerCompany,
              a.assetCategory,
              a.title,
              a.caption,
              a.fileName,
              a.usageRightsGranted ? 'YES' : 'NO',
              a.externalUrl
            ]
              .map(csvEscape)
              .join(',')
          );
        }
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-customer-assets-${stamp}.csv"`);
        return res.send(rows.join('\n'));
      }

      if (format === 'presskit') {
        const cards = assets
          .map((a) => {
            const safeImg = SAFE_IMG_DATA_RE.test(a.dataUrl || '') ? a.dataUrl : '';
            return `<article style="border:2px solid #11211B;padding:18px;margin-bottom:16px;background:#FFFDF8;">
              <div style="font-size:11px;font-family:monospace;text-transform:uppercase;color:#0D7A52;">${escapeHtml(a.assetCategory)} | Rights: ${a.usageRightsGranted ? 'Cleared for Marketing' : 'Internal Only'}</div>
              <h2 style="margin:6px 0 8px;font-size:20px;">${escapeHtml(a.title)}</h2>
              ${safeImg ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(a.title)}" style="max-width:100%;max-height:320px;border:1px solid #D5CEBF;margin-bottom:10px;" />` : ''}
              <p style="margin:0 0 8px;font-size:15px;">"${escapeHtml(a.caption)}"</p>
              <div style="font-size:12px;color:#485A52;">Submitted by ${escapeHtml(a.customerName)} (${escapeHtml(a.customerCompany)}) on ${escapeHtml(a.createdAt.slice(0, 10))}</div>
            </article>`;
          })
          .join('');
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(workspace.name)} Customer Asset Kit</title></head><body style="max-width:780px;margin:32px auto;font-family:Georgia,serif;background:#F5F0E5;color:#11211B;padding:24px;"><h1>${escapeHtml(workspace.name)} Brand Asset Export</h1><p>${assets.length} customer-submitted assets exported on ${stamp}.</p>${cards || '<p>No assets uploaded yet.</p>'}</body></html>`;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-presskit-${stamp}.html"`);
        return res.send(html);
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-customer-assets-${stamp}.json"`);
      return res.send(
        JSON.stringify(
          {
            workspace: { name: workspace.name, slug: workspace.slug },
            exportedAt: new Date().toISOString(),
            clearedOnly,
            totalAssets: assets.length,
            assets
          },
          null,
          2
        )
      );
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
