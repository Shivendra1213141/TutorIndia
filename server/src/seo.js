import fs from 'node:fs';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import express from 'express';
import { config } from './config.js';
import { Tutor } from './models/index.js';
import { liveTutorFilter } from './utils/visibility.js';
import { getCatalog } from './services/content.js';

/** Secret header so the server's own SSR calls to its API skip the rate limiter. */
export const INTERNAL_TOKEN = crypto.randomBytes(16).toString('hex');

const siteUrlFor = (req) => config.siteUrl || `${req.protocol}://${req.get('host')}`;
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const htmlEsc = (s) => xmlEsc(s).replace(/"/g, '&quot;');

/** robots.txt and sitemap.xml. Work with or without the SSR build. */
export function seoRoutes(app) {
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        // Account pages expose noindex in HTML. Allow crawling so it can be read.
        '',
        `Sitemap: ${siteUrlFor(req)}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const base = siteUrlFor(req);
      const { CITIES, SUBJECT_PAGES } = await getCatalog(['catalog.cities', 'catalog.subjects']);
      const urls = [
        '/', '/tutors', '/home-tuition', '/post-requirement', '/tuitions',
        '/become-a-tutor', '/how-it-works', '/contact', '/terms', '/subjects',
        ...CITIES.map((c) => `/home-tuition/${c.slug}`),
        ...CITIES.map((c) => `/online-tuition/${c.slug}`),
        ...SUBJECT_PAGES.map((s) => `/tuition/${s.slug}`),
        ...CITIES.flatMap((c) => SUBJECT_PAGES.map((s) => `/home-tuition/${c.slug}/${s.slug}`)),
      ].map((p) => ({ loc: base + p }));

      const tutors = await Tutor.find(await liveTutorFilter()).select('_id updatedAt').sort({ updatedAt: -1 }).limit(45000).lean();
      for (const t of tutors)
        urls.push({ loc: `${base}/tutors/${t._id}`, ...(t.updatedAt ? { lastmod: new Date(t.updatedAt).toISOString() } : {}) });

      res.type('application/xml').set('Cache-Control', 'no-cache').send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
          `\n</urlset>\n`
      );
    } catch (e) {
      next(e);
    }
  });
}

/**
 * Serves the built React app. With the SSR build present, every page is rendered on the server
 * (full HTML, meta tags, structured data and correct 404 status) so search engines see real content.
 */
export async function frontendRoutes(app) {
  const indexPath = `${config.clientDist}/index.html`;
  if (!fs.existsSync(indexPath)) return false;
  const template = fs.readFileSync(indexPath, 'utf8');
  const verify = config.googleVerification
    ? `<meta name="google-site-verification" content="${htmlEsc(config.googleVerification)}">\n`
    : '';

  // The build template is not a rendered page; never expose it as a duplicate home URL.
  app.get('/index.html', (req, res) => res.redirect(301, '/' + req.originalUrl.slice(req.path.length)));
  app.use('/assets', express.static(`${config.clientDist}/assets`, { maxAge: '1y', immutable: true }));
  app.use(express.static(config.clientDist, { index: false, maxAge: '1d' }));

  let render = null;
  if (fs.existsSync(config.ssrEntry)) {
    ({ render } = await import(pathToFileURL(config.ssrEntry).href));
    console.log('Server-side rendering enabled');
  } else console.log('SSR build not found; frontend will return 503. Run `npm run build` in client/ and restart the server.');

  const unavailable = (res) => res.status(503)
    .set({ 'Cache-Control': 'no-store', 'Retry-After': '60', 'X-Robots-Tag': 'noindex' })
    .send(template.replace('<!--head-->', `${verify}<title>Temporarily unavailable</title><meta name="robots" content="noindex, follow">`));

  app.get('*', async (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    // Consolidate route casing and trailing slashes while retaining query parameters.
    const path = req.path.replace(/\/{2,}/g, '/').replace(/\/+$/, '').toLowerCase() || '/';
    if (path !== req.path) return res.redirect(301, path + req.originalUrl.slice(req.path.length));
    if (!render) return unavailable(res);
    try {
      const siteUrl = siteUrlFor(req);
      const fetchJson = async (p) => {
        const r = await fetch(`http://127.0.0.1:${config.port}/api${p}`, {
          headers: { 'x-internal': INTERNAL_TOKEN },
          signal: AbortSignal.timeout(8000),
        });
        return { status: r.status, body: await r.json().catch(() => null) };
      };
      const out = await render(req.originalUrl, { fetchJson, siteUrl });
      const json = JSON.stringify(out.data).replace(/</g, '\\u003c');
      const site = JSON.stringify({ url: siteUrl }).replace(/</g, '\\u003c');
      const html = template
        .replace('<!--head-->', verify + out.head)
        .replace('<!--app-->', out.html)
        .replace('<!--data-->', `<script>window.__DATA__=${json};window.__SITE__=${site};</script>`);
      res.status(out.status).set('Cache-Control', out.status >= 400 ? 'no-store' : 'public, max-age=0, must-revalidate');
      if (out.status >= 500) res.set('Retry-After', '60');
      if (out.status >= 400) res.set('X-Robots-Tag', 'noindex');
      res.send(html);
    } catch (e) {
      console.error('SSR failed, falling back to client render:', e);
      unavailable(res);
    }
  });
  return true;
}
