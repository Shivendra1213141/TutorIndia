import '../test-support/env.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { render } from '../../client/dist/server/entry-server.js';
import { listingFilters, listingPath } from '../../client/src/lib/listings.js';
import { config } from '../src/config.js';
import { Tutor } from '../src/models/index.js';
import { seoRoutes, frontendRoutes } from '../src/seo.js';
import { liveTutorFilter } from '../src/utils/visibility.js';

import { contentFixture, catalogFixture, mockContent, sectionResponse } from '../test-support/content.js';
const { CITIES, SUBJECT_PAGES } = catalogFixture;
const siteUrl = 'https://tutors.example';
const tutor = {
  id: '507f1f77bcf86cd799439011', name: 'Asha Sharma', qualification: 'M.Sc. Physics',
  subjects: ['Physics'], boards: ['CBSE'], levels: ['senior'], experienceYears: 5,
  city: 'Chandigarh', area: 'Sector 20', pincode: '160020', mode: 'both', feeMin: 2500,
  about: 'Physics tuition for school students.', photo: '/uploads/public/asha.jpg',
  ratingAvg: 4.5, ratingCount: 2, aadhaarVerified: true,
};
const settings = { registrationFee: 300, upiId: 'example@upi', supportPhone: '9000000000', supportEmail: 'support@example.com' };
function apiResponse(path) {
  const url = new URL(path, siteUrl);
  if (url.pathname === '/content/sections') return sectionResponse(path);
  if (url.pathname === '/payments/settings') return { status: 200, body: settings };
  if (url.pathname === `/tutors/${tutor.id}`) return { status: 200, body: { tutor, reviews: [] } };
  if (url.pathname.startsWith('/tutors/')) return { status: 404, body: { error: 'Tutor not found.' } };
  const page = Number(url.searchParams.get('page') || 1);
  return {
    status: 200,
    body: { items: url.pathname === '/tutors' && page <= 3 ? [tutor] : [], total: 36, pages: 3, page },
  };
}
const page = (url, fetchJson = apiResponse) => render(url, { siteUrl, fetchJson });
const canonical = (head) => head.match(/rel="canonical" href="([^"]+)"/)?.[1];
const jsonLd = (head) => JSON.parse(head.match(/<script[^>]*type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('every public landing page renders content, unique metadata and valid structured data', async () => {
  const urls = [
    '/', '/tutors', '/home-tuition', '/tuitions', '/post-requirement', '/become-a-tutor',
    '/how-it-works', '/contact', '/terms', '/subjects', `/tutors/${tutor.id}`,
    ...CITIES.map((c) => `/online-tuition/${c.slug}`),
    ...CITIES.map((c) => `/home-tuition/${c.slug}`),
    ...SUBJECT_PAGES.map((s) => `/tuition/${s.slug}`),
    ...CITIES.flatMap((c) => SUBJECT_PAGES.map((s) => `/home-tuition/${c.slug}/${s.slug}`)),
  ];
  const titles = new Set();
  const descriptions = new Set();
  for (const url of urls) {
    const out = await page(url);
    assert.equal(out.status, 200, url);
    assert.match(out.html, /<h1[\s>]/, url);
    const themeControl = out.html.match(/<button[^>]*class="theme-switch"[\s\S]*?<\/button>/)?.[0];
    assert.ok(themeControl?.includes('aria-label="Color theme:'), `Theme control on ${url}`);
    assert.ok(themeControl.includes(contentFixture.copy['theme.system']), `Current theme label on ${url}`);
    assert.equal(canonical(out.head), siteUrl + url, url);
    assert.match(out.head, /content="index, follow/, url);
    assert.doesNotMatch(out.html + out.head, /Lucknow|Kanpur|Prayagraj|Uttar Pradesh|UP Board/, url);
    assert.doesNotMatch(out.html, /Chandigarh \? Panchkula/, url);
    const title = out.head.match(/<title>(.*?)<\/title>/)?.[1];
    const description = out.head.match(/name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && !titles.has(title), `Unique title: ${url}`);
    assert.ok(description && !descriptions.has(description), `Unique description: ${url}`);
    titles.add(title);
    descriptions.add(description);
    if (out.head.includes('application/ld+json')) {
      const graph = jsonLd(out.head);
      assert.equal(graph['@context'], 'https://schema.org', url);
      assert.ok(graph['@graph'].length, url);
    }
  }
});

test('every city locality is discoverable and searches stay scoped to the city', async () => {
  for (const city of CITIES) {
    const out = await page(`/home-tuition/${city.slug}`);
    for (const area of city.areas) {
      assert.ok(out.html.includes(`/tutors?city=${encodeURIComponent(city.name)}&amp;q=${encodeURIComponent(area)}`), `${city.name}: ${area}`);
    }
    assert.ok(Object.keys(out.data).some((key) => key.includes(`city=${city.name}`)));
  }
});

test('contact and group links are configurable while service forms stay on the website', async () => {
  const withSettings = (values) => async (path) => path === '/payments/settings'
    ? { status: 200, body: { ...settings, ...values } } : apiResponse(path);
  const blank = await page('/contact', withSettings({ supportPhone: '', supportEmail: '', whatsappGroupUrl: '' }));
  assert.ok(!blank.html.includes('chat.whatsapp.com'));
  assert.ok(!blank.html.includes('mailto:'));
  const group = 'https://chat.whatsapp.com/TestGroupInvite';
  const configured = await page('/contact', withSettings({ whatsappGroupUrl: group }));
  assert.ok(configured.html.includes(`href="${group}" target="_blank" rel="noopener noreferrer"`));
  assert.ok(configured.html.includes('Join WhatsApp group'));
  assert.ok(configured.html.includes('aria-label="Join WhatsApp group"'));
  assert.ok(configured.html.includes('href="tel:+919000000000"'));
  assert.ok(configured.html.includes('href="mailto:support@example.com"'));
  for (const html of [blank.html, configured.html]) {
    assert.ok(html.includes('href="/post-requirement"'));
    assert.ok(html.includes('href="/post-requirement?mode=online"'));
    assert.ok(html.includes('href="/become-a-tutor"'));
    assert.ok(html.includes('href="/post-requirement?service=guidance"'));
    assert.doesNotMatch(html, /wa\.me|forms\.gle|docs\.google\.com\/forms/);
  }
  const invalid = await page('/contact', withSettings({ whatsappGroupUrl: 'javascript:alert(1)' }));
  assert.ok(!invalid.html.includes('Join WhatsApp group'));
  for (const url of ['/register', '/become-a-tutor', '/post-requirement']) {
    const out = await page(url);
    assert.doesNotMatch(out.html, /whatsappConsent|reply STOP|welcome messages/);
  }
});

test('pagination keeps page canonicals and exposes crawlable previous/next links', async () => {
  for (const path of ['/tutors', '/tuitions']) {
    const out = await page(`${path}?page=2&utm_source=campaign`);
    assert.equal(canonical(out.head), `${siteUrl}${path}?page=2`);
    assert.match(out.head, /Page 2/);
    assert.match(out.head, /content="index, follow/);
    assert.ok(out.html.includes(`rel="prev" href="${path}"`));
    assert.ok(out.html.includes(`rel="next" href="${path}?page=3"`));
    const third = await page(`${path}?page=3`);
    assert.ok(third.html.includes(`rel="prev" href="${path}?page=2"`));
    assert.equal((await page(`${path}?page=4`)).status, 404);
  }
});

test('filter variants are noindex, preserve pagination, and discard tracking parameters', async () => {
  const filters = listingFilters('?utm_source=x&q=Chandigarh&subject=Physics&page=2&sort=rating&mode=any&limit=999');
  assert.deepEqual(filters, { q: 'Chandigarh', subject: 'Physics', page: '2' });
  assert.equal(listingPath('/tutors', filters), '/tutors?page=2&q=Chandigarh&subject=Physics');
  for (const invalid of ['0', '-1', 'Infinity', 'abc', '2.5', '9007199254740992']) {
    assert.deepEqual(listingFilters(`?page=${invalid}`), {});
  }
  for (const path of ['/tutors', '/tuitions']) {
    const out = await page(`${path}?utm_source=x&q=Chandigarh&subject=Physics&page=2`);
    assert.equal(canonical(out.head), `${siteUrl}${path}?page=2&amp;q=Chandigarh&amp;subject=Physics`);
    assert.match(out.head, /content="noindex, follow/);
    assert.ok(out.html.includes(`${path}?q=Chandigarh&amp;subject=Physics`));
    assert.ok(!Object.keys(out.data).some((key) => key.includes('utm_source')));
    assert.equal(canonical((await page(`${path}?page=1&utm_source=x`)).head), siteUrl + path);
  }
});

test('missing pages return 404; account pages and errors are noindex', async () => {
  for (const url of ['/missing', '/home-tuition/missing', '/tuition/missing', '/home-tuition/chandigarh/missing', '/tutors/missing', '/tutors?page=4']) {
    const out = await page(url);
    assert.equal(out.status, 404, url);
    assert.match(out.head, /content="noindex, follow/, url);
  }
  for (const url of ['/login', '/register', '/admin', '/dashboard/parent', '/dashboard/tutor']) {
    assert.match((await page(url)).head, /content="noindex, follow/, url);
  }
});

test('API failures and network errors return retryable 503 responses rather than indexable empty pages', async () => {
  for (const url of ['/', '/tutors', `/tutors/${tutor.id}`, '/home-tuition/chandigarh']) {
    for (const fetchJson of [
      async () => ({ status: 500, body: { error: 'Database unavailable.' } }),
      async () => { throw new Error('Connection refused'); },
    ]) {
      const out = await page(url, fetchJson);
      assert.equal(out.status, 503, url);
      assert.match(out.head, /content="noindex, follow/, url);
    }
  }
  const settings404 = await page(`/tutors/${tutor.id}`, async (path) =>
    path === '/payments/settings' ? { status: 404, body: {} } : apiResponse(path));
  assert.equal(settings404.status, 503, 'A settings failure must not make an existing tutor a 404');
});

test('tutor previews use absolute image URLs and escape user content in HTML and JSON-LD', async () => {
  const custom = { ...tutor, name: 'Asha & <script>alert("x")</script>', photo: 'https://cdn.example/asha.jpg' };
  const out = await page(`/tutors/${tutor.id}`, async (path) => path === `/tutors/${tutor.id}`
    ? { status: 200, body: { tutor: custom, reviews: [] } } : apiResponse(path));
  assert.match(out.head, /property="og:image" content="https:\/\/cdn.example\/asha.jpg"/);
  assert.equal(jsonLd(out.head)['@graph'][0].image, custom.photo);
  assert.equal(jsonLd(out.head)['@graph'][0].name, custom.name);
  assert.ok(!out.head.includes('<script>alert('));
  assert.match(out.head, /&lt;script&gt;/);
  const local = await page(`/tutors/${tutor.id}`);
  assert.equal(jsonLd(local.head)['@graph'][0].image, siteUrl + tutor.photo);
});

test('HTTP output: robots, sitemap dates, redirects, statuses, and missing SSR builds', async (t) => {
  mockContent(t);
  const expectedFilter = await liveTutorFilter();
  const saved = { port: config.port, siteUrl: config.siteUrl, ssrEntry: config.ssrEntry, googleVerification: config.googleVerification };
  t.after(() => Object.assign(config, saved));
  config.siteUrl = siteUrl;
  config.googleVerification = 'verification<&"';
  t.mock.method(Tutor, 'find', (filter) => {
    assert.deepEqual(filter, expectedFilter);
    const query = { select: () => query, sort: () => query, limit: () => query,
      lean: async () => [{ _id: tutor.id, updatedAt: new Date('2026-01-15T12:00:00Z') }] };
    return query;
  });
  const app = express();
  let failure = false;
  let malformed = false;
  app.get('/api/*', (req, res) => {
    const out = apiResponse(req.originalUrl.slice(4));
    res.status(failure ? 500 : out.status).json(malformed ? {} : out.body);
  });
  seoRoutes(app);
  await frontendRoutes(app);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  config.port = server.address().port;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${config.port}`;
  const robots = await (await fetch(`${base}/robots.txt`)).text();
  assert.match(robots, /Disallow: \/api\//);
  assert.ok(!/Disallow: \/(login|register|admin|dashboard)/.test(robots));
  assert.ok(robots.includes(`Sitemap: ${siteUrl}/sitemap.xml`));
  const sitemapResponse = await fetch(`${base}/sitemap.xml`);
  assert.match(sitemapResponse.headers.get('content-type'), /application\/xml/);
  const sitemap = await sitemapResponse.text();
  assert.equal((sitemap.match(/<url>/g) || []).length, 10 + 2 * CITIES.length + SUBJECT_PAGES.length + CITIES.length * SUBJECT_PAGES.length + 1);
  assert.equal((sitemap.match(/<lastmod>/g) || []).length, 1);
  assert.match(sitemap, /<lastmod>2026-01-15T12:00:00.000Z<\/lastmod>/);
  assert.ok(!/\/login|\/register|\/dashboard|<priority>|<changefreq>/.test(sitemap));
  const redirect = await fetch(`${base}/Home-Tuition/Chandigarh/?utm_source=x`, { redirect: 'manual' });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), '/home-tuition/chandigarh?utm_source=x');
  const indexRedirect = await fetch(`${base}/index.html?utm_source=x`, { redirect: 'manual' });
  assert.equal(indexRedirect.status, 301);
  assert.equal(indexRedirect.headers.get('location'), '/?utm_source=x');
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /name="google-site-verification" content="verification&lt;&amp;&quot;"/);
  assert.ok(homeHtml.indexOf('id="theme-init"') < homeHtml.indexOf('rel="stylesheet"'), 'Saved theme applies before the first stylesheet');
  const missing = await fetch(`${base}/missing`);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('x-robots-tag'), 'noindex');
  failure = true;
  const unavailable = await fetch(`${base}/tutors`);
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get('retry-after'), '60');
  assert.equal(unavailable.headers.get('cache-control'), 'no-store');
  failure = false;
  malformed = true;
  t.mock.method(console, 'error', () => {});
  assert.equal((await fetch(`${base}/tutors`)).status, 503, 'Thrown render errors also return 503');

  config.ssrEntry = `${saved.ssrEntry}.missing`;
  const fallback = express();
  await frontendRoutes(fallback);
  const fallbackServer = fallback.listen(0, '127.0.0.1');
  await once(fallbackServer, 'listening');
  t.after(() => new Promise((resolve) => fallbackServer.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${fallbackServer.address().port}/tutors`);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.match(await response.text(), /name="robots" content="noindex, follow"/);
});
