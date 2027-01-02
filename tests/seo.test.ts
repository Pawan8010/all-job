import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { pickVerification, renderPage } from '../server/pageHtml.ts';
import { TOOL_CATALOG } from '../src/data/catalog.ts';
import { GUIDES } from '../src/data/guides.ts';
import { GUIDE_FAQS, TOOL_HELP, VARIANT_HELP } from '../src/data/seoRegistry.ts';
import { TOOL_SEO } from '../src/data/toolSeo.ts';
import { TOOL_VARIANTS } from '../src/data/toolVariants.ts';
import { getGuideFaqs, getPageHelp } from '../src/lib/seo.ts';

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
    for (const { slug } of [...TOOL_CATALOG, ...GUIDES, ...TOOL_VARIANTS]) expect(paths).toContain(slug);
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

  it('explains every tool and every special page in its own words', () => {
    const seen = new Map<string, string>();
    const unique = (text: string, path: string) => {
      expect(seen.get(text), `${path} repeats: ${text}`).toBeUndefined();
      seen.set(text, path);
    };
    for (const path of [...TOOL_CATALOG, ...TOOL_VARIANTS].map((t) => t.slug)) {
      const help = getPageHelp(path)!;
      expect(help.steps.length, path).toBeGreaterThanOrEqual(3);
      expect(help.uses.length, path).toBeGreaterThanOrEqual(3);
      expect(help.faqs.length, path).toBeGreaterThanOrEqual(4);
      help.uses.forEach((use) => unique(use, path));
      unique(help.note, path);
      help.faqs.forEach((faq) => unique(faq.question, path));
      const html = render(path);
      for (const type of ['WebApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) expect(html, path).toContain(`"@type":"${type}"`);
    }
    for (const guide of GUIDES) expect(getGuideFaqs(guide.slug).length, guide.slug).toBeGreaterThanOrEqual(4);
  });

  it('points help only at guides and pages that exist, and special pages at a real tool', () => {
    const guides = GUIDES.map((g) => g.slug);
    for (const help of [...Object.values(TOOL_HELP), ...Object.values(VARIANT_HELP)]) if (help.guide) expect(guides).toContain(help.guide);
    for (const slug of Object.keys(GUIDE_FAQS)) expect(guides).toContain(slug);
    for (const variant of TOOL_VARIANTS) {
      expect(TOOL_CATALOG.map((t) => t.id)).toContain(variant.toolId);
      expect(render(TOOL_CATALOG.find((t) => t.id === variant.toolId)!.slug)).toContain(`href="${variant.slug}"`);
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

  it('uses the built-in verification code unless a valid one is set', () => {
    const builtIn = pickVerification();
    expect(builtIn).toMatch(/^[\w-]{43}$/);
    for (const wrong of ['', ' ', 'google-site-verification=abc123456789', '<meta content="x">', 'google123.html']) expect(pickVerification(wrong), wrong).toBe(builtIn);
    expect(pickVerification(' abcDEF_123-456 ')).toBe('abcDEF_123-456');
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
