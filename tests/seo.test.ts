import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { renderPage } from '../server/pageHtml.ts';
import { TOOL_CATALOG } from '../src/data/catalog.ts';
import { GUIDES } from '../src/data/guides.ts';
import { TOOL_SEO } from '../src/data/toolSeo.ts';

const template = fs.readFileSync('index.html', 'utf8');
const origin = 'https://example.test';
const render = (path: string, known = true, indexable = true) => renderPage(template, path, { origin, known, indexable });

async function withServer<T>(run: (url: string) => Promise<T>): Promise<T> {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    return await run(`http://127.0.0.1:${(server.address() as { port: number }).port}`);
  } finally {
    server.close();
  }
}

describe('search pages', () => {
  it('gives every page in the sitemap a unique title and description, one h1 and a canonical address', async () => {
    const xml = await withServer(async (url) => (await fetch(`${url}/sitemap.xml`)).text());
    const paths = [...xml.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(new Set(paths).size).toBe(paths.length);
    for (const { slug } of [...TOOL_CATALOG, ...GUIDES]) expect(paths).toContain(slug);
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const path of paths) {
      const html = render(path);
      const title = /<title>(.*?)<\/title>/.exec(html)![1];
      const description = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)![1];
      expect(titles.get(title), `${path} title`).toBeUndefined();
      expect(descriptions.get(description), `${path} description`).toBeUndefined();
      titles.set(title, path);
      descriptions.set(description, path);
      expect(description.length, path).toBeLessThanOrEqual(175);
      expect(html.match(/<h1/g), path).toHaveLength(1);
      expect(html.match(/rel="canonical"/g), path).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="${origin}${path}" />`);
      expect(html).not.toContain('https://amchipdf.novesta.online');
      for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json">([\s\S]*?)<\/script>/g)) expect(() => JSON.parse(json), path).not.toThrow();
      // Every link in the page source must lead somewhere real.
      for (const [, href] of html.matchAll(/<a class="underline" href="([^"]+)"/g)) expect(paths, `${path} links to ${href}`).toContain(href);
    }
  });

  it('has its own questions for every tool, and links to every tool from the home page', () => {
    const home = render('/');
    for (const tool of TOOL_CATALOG) {
      expect(TOOL_SEO[tool.id]?.faqs.length, tool.id).toBeGreaterThanOrEqual(2);
      expect(home, tool.id).toContain(`href="${tool.slug}"`);
      expect(render(tool.slug).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).toContain(TOOL_SEO[tool.id].faqs[0][1]);
    }
  });

  it('keeps private and missing pages out of search', () => {
    for (const html of [render('/nope', false, false), render('/account', true, false)]) {
      expect(html).toMatch(/name="robots"\s+content="noindex, follow"/);
      expect(html).not.toContain('rel="canonical"');
    }
  });

  it('only accepts a safe verification code', () => {
    const verify = (verification: string) => renderPage(template, '/', { origin, known: true, indexable: true, verification });
    expect(verify('abcDEF_123-456')).toContain('<meta name="google-site-verification" content="abcDEF_123-456" />');
    expect(verify('"><script>alert(1)</script>')).not.toContain('google-site-verification');
  });

  it('redirects trailing slashes on this site only, and compresses text', async () => {
    await withServer(async (url) => {
      const get = (path: string) => fetch(url + path, { redirect: 'manual' });
      const res = await get('/merge-pdf/?a=1');
      expect([res.status, res.headers.get('location')]).toEqual([301, '/merge-pdf?a=1']);
      expect((await get('//evil.example/')).headers.get('location')).toBeNull();
      expect((await get('/sitemap.xml')).headers.get('content-encoding')).toBe('gzip');
    });
  });
});
