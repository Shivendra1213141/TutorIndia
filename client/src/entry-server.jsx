import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { matchRoutes } from 'react-router-dom';
import App, { routes, ALWAYS_PREFETCH } from './App.jsx';
import { DataContext, SeoContext, SiteContext, headTags } from './lib/ssr.jsx';

import { assembleContent, contentSectionsForUrl, sectionQueryPath } from '../../shared/content-sections.js';

/**
 * Renders a page on the server.
 * fetchJson(path) -> { status, body } calls this site's own API.
 * Returns { html, head, data, status } for the server to put into index.html.
 */
export async function render(url, { fetchJson, siteUrl }) {
  const u = new URL(url, 'http://local');
  const matches = matchRoutes(routes, u.pathname) || [];
  const leaf = matches[matches.length - 1];
  let status = leaf?.route.notFound ? 404 : 200;

  const data = {};
  let content;
  try {
    const contentKey = sectionQueryPath(contentSectionsForUrl(url));
    const result = await fetchJson(contentKey);
    if (result.status !== 200 || !Array.isArray(result.body?.sections)) throw new Error('Site content unavailable');
    data[contentKey] = result.body;
    content = assembleContent(result.body.sections);
  } catch {
    return { html: '<main><h1>Temporarily unavailable</h1><p>Please try again shortly.</p></main>', head: '<title>Temporarily unavailable</title><meta name="robots" content="noindex, follow">', data, status: 503 };
  }
  const plan = leaf?.route.ssr?.({ params: leaf.params, search: u.search, content }) ?? [];
  const pageKeys = Array.isArray(plan) ? plan : [];
  const keys = [...ALWAYS_PREFETCH, ...pageKeys];
  if (!Array.isArray(plan) && plan.status) status = plan.status;

  await Promise.all(
    [...new Set(keys)].map(async (k) => {
      try {
        const r = await fetchJson(k);
        if (r.status >= 400) {
          data[k] = { __error: r.body?.error || 'Not found.' };
          if (r.status === 404 && leaf?.route.required && pageKeys.includes(k)) status = 404;
          else if (status !== 404) status = 503;
        } else {
          data[k] = r.body;
          // Out-of-range listing pages are missing resources, not successful empty pages.
          if (pageKeys.includes(k) && ['/tutors', '/tuitions'].includes(u.pathname)) {
            const page = Number(new URL(k, 'http://local').searchParams.get('page') || 1);
            if (page > Math.max(1, r.body?.pages || 0)) status = 404;
          }
        }
      } catch {
        data[k] = { __error: 'Temporarily unavailable. Please try again shortly.' };
        if (status !== 404) status = 503;
      }
    })
  );

  const seo = { path: u.pathname };
  const html = renderToString(
    <SiteContext.Provider value={{ url: siteUrl }}>
      <DataContext.Provider value={data}>
        <SeoContext.Provider value={seo}>
          <StaticRouter location={url}>
            <App />
          </StaticRouter>
        </SeoContext.Provider>
      </DataContext.Provider>
    </SiteContext.Provider>
  );
  if (status >= 400) seo.noindex = true;
  const { title, tags } = headTags(seo, siteUrl, content);
  return { html, head: `<title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>\n${tags.join('\n')}`, data, status };
}
