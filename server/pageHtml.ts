/** Fills index.html with each page's own title, text and links, so it can be read without JavaScript. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AboutPage } from '../src/components/AboutPage.tsx';
import { PrivacyPage } from '../src/components/PrivacyPage.tsx';
import { TermsPage } from '../src/components/TermsPage.tsx';
import { AD_CHOICE_KEY, AD_SCRIPT_ID, isValidAdSenseClientId } from '../src/config/adsConfig.ts';
import { TOOL_VARIANTS } from '../src/data/toolVariants.ts';
import { TOOL_BY_SLUG, TOOL_CATALOG, type ToolDefinition } from '../src/data/catalog.ts';
import { GUIDES, GUIDE_BY_SLUG } from '../src/data/guides.ts';
import { PRODUCT_PAGES, PRODUCT_PAGE_BY_SLUG } from '../src/data/productPages.ts';
import { getRelatedTools } from '../src/data/relatedTools.ts';
import { getGuideFaqs, getPageHelp, getPageMeta, getStructuredData } from '../src/lib/seo.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const link = (href: string, text: string) => `<a class="underline" href="${esc(href)}">${esc(text)}</a>`;
const h2 = (text: string) => `<h2 class="font-display text-xl font-bold text-ink mt-8 mb-3">${esc(text)}</h2>`;
const p = (text: string) => `<p class="text-ink-muted mt-2">${esc(text)}</p>`;
const list = (items: string[]) => `<ul class="space-y-2">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const toolList = (tools: ToolDefinition[]) => list(tools.map((t) => `${link(t.slug, t.title)}: ${esc(t.description)}`));
const faqList = (faqs: Array<{ question: string; answer: string }>) =>
  faqs.map((f) => `<h3 class="font-semibold text-ink mt-4">${esc(f.question)}</h3>${p(f.answer)}`).join('');

/** Printed in full, so reviewers and search engines can read them without JavaScript. */
const POLICY_PAGES = { '/about': AboutPage, '/privacy': PrivacyPage, '/terms': TermsPage };

function pageBody(path: string, description: string): string {
  const help = getPageHelp(path);
  if (help) {
    const { tool } = help;
    const suite = PRODUCT_PAGE_BY_SLUG.get(`/${tool.product}-tools`);
    return (
      `<nav aria-label="Breadcrumb">${[link('/', 'Home'), suite ? link(suite.slug, suite.label) : link('/tools', 'All tools'), ...(help.title === tool.title ? [] : [link(tool.slug, tool.title)]), esc(help.title)].join(' › ')}</nav>` +
      p(help.description) +
      h2(`How to use ${help.title}`) +
      `<ol class="space-y-2">${help.steps.map((s) => `<li><strong>${esc(s.title)}.</strong> ${esc(s.detail)}</li>`).join('')}</ol>` +
      h2('When it helps') +
      list(help.uses.map(esc)) +
      h2('Good to know') +
      p(help.note) +
      h2('Frequently asked questions') +
      faqList(help.faqs) +
      (help.variants.length ? h2('Ready-made pages') + list(help.variants.map((v) => link(v.slug, v.title))) : '') +
      (help.guide ? h2('Step-by-step guide') + link(help.guide.slug, help.guide.title) : '') +
      h2('Related tools') +
      toolList(getRelatedTools(tool))
    );
  }
  const guide = GUIDE_BY_SLUG.get(path);
  if (guide) {
    return (
      p(guide.intro) +
      h2('Step-by-step instructions') +
      guide.steps.map((s, i) => `<h3 class="font-semibold text-ink mt-4">${i + 1}. ${esc(s.heading)}</h3>${p(s.body)}`).join('') +
      h2('Common errors and tips') +
      list(guide.commonErrors.map(esc)) +
      h2('Frequently asked questions') +
      faqList(getGuideFaqs(path)) +
      h2('Tools for this guide') +
      toolList(guide.relatedToolSlugs.flatMap((s) => TOOL_BY_SLUG.get(s) ?? []))
    );
  }
  const suite = PRODUCT_PAGE_BY_SLUG.get(path);
  if (suite) return p(description) + h2(`${suite.label} tools`) + toolList(TOOL_CATALOG.filter((t) => t.product === suite.id)) + h2('Which tool do you need?') + faqList(suite.help);
  if (path === '/' || path === '/tools') {
    return (
      `<p class="text-[18px] leading-relaxed text-ink-muted mt-3">${esc(description)}</p>` +
      PRODUCT_PAGES.map((s) => h2(s.label) + toolList(TOOL_CATALOG.filter((t) => t.product === s.id))).join('') +
      h2('Calculators and everyday tools') +
      toolList(TOOL_CATALOG.filter((t) => t.product === 'tools')) +
      h2('Popular exact tasks') +
      list(TOOL_VARIANTS.map((v) => link(v.slug, v.title))) +
      h2('Guides') +
      list(GUIDES.map((g) => link(g.slug, g.title)))
    );
  }
  if (path === '/guides') return p(description) + list(GUIDES.map((g) => `${link(g.slug, g.title)}: ${esc(g.summary)}`));
  return p(description);
}

/**
 * The official AdSense tags. The account tag only links the site to AdSense, so it is sent as
 * soon as a publisher ID is set. The script is the only place the site loads AdSense from.
 */
function adSenseHead(ads?: { clientId: string; loadScript: boolean }): string {
  if (!ads || !isValidAdSenseClientId(ads.clientId)) return '';
  const id = ads.clientId.trim();
  const account = `    <meta name="google-adsense-account" content="${id}" />\n`;
  if (!ads.loadScript) return account;
  return (
    account +
    `    <script>try{if(localStorage.getItem('${AD_CHOICE_KEY}')==='non_personalized')(window.adsbygoogle=window.adsbygoogle||[]).requestNonPersonalizedAds=1}catch(e){}</script>\n` +
    `    <script async id="${AD_SCRIPT_ID}" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${id}" crossorigin="anonymous"></script>\n`
  );
}

/** Google Search Console code for this site. It is public. */
const SITE_VERIFICATION = 'mYHp5u-xiwdTLQTAfA-2cCq5kql9Mt-9N0JcoxLAJZI';
const VERIFICATION_CODE = /^[\w-]{10,100}$/;

/** A valid GOOGLE_SITE_VERIFICATION replaces the built-in code. Anything else is ignored. */
export function pickVerification(setting?: string): string {
  const code = setting?.trim() ?? '';
  return VERIFICATION_CODE.test(code) ? code : SITE_VERIFICATION;
}

export function renderPage(
  template: string,
  path: string,
  o: { origin: string; known: boolean; indexable: boolean; verification?: string; ads?: { clientId: string; loadScript: boolean } }
): string {
  const { title, description } = getPageMeta(path, o.known);
  const url = esc(o.origin + path);
  // Replacement functions keep "$" in the text from being treated as a pattern.
  const setMeta = (html: string, attr: string, value: string) =>
    html.replace(new RegExp(`(<meta\\s+${attr}\\s+content=")[^"]*`, 'i'), (_m, start: string) => start + esc(value));

  let html = template.replaceAll('https://amchipdf.novesta.online', () => o.origin);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(title)}</title>`);
  for (const attr of ['property="og:title"', 'name="twitter:title"']) html = setMeta(html, attr, title);
  for (const attr of ['name="description"', 'property="og:description"', 'name="twitter:description"']) html = setMeta(html, attr, description);
  html = setMeta(html, 'property="og:url"', o.origin + path);
  if (!o.indexable) {
    html = setMeta(html, 'name="robots"', 'noindex, follow');
    return html.replace(/\s*<link rel="canonical"[^>]*>/i, '');
  }
  html = html.replace(/<link\s+rel="canonical"[^>]*>/i, () => `<link rel="canonical" href="${url}" />`);

  let head = adSenseHead(o.ads);
  const code = (o.verification ?? '').trim();
  if (VERIFICATION_CODE.test(code)) head += `    <meta name="google-site-verification" content="${code}" />\n`;
  const graph = getStructuredData(path, o.origin);
  if (graph.length > 0) {
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
    head += `    <script id="amchi-route-ldjson" type="application/ld+json">${json}</script>\n`;
  }
  html = html.replace('</head>', () => `${head}  </head>`);

  const heading = getPageHelp(path)?.title ?? title.replace(/ \| AmchiPDF$/, '');
  const nav = [link('/', 'Home'), link('/tools', 'All tools'), ...PRODUCT_PAGES.map((s) => link(s.slug, s.label)), link('/guides', 'Guides')].join(' · ');
  const policy = POLICY_PAGES[path as keyof typeof POLICY_PAGES];
  const main = policy
    ? renderToStaticMarkup(createElement(policy, { onNavigate: () => undefined }))
    : `<h1 class="font-display text-3xl font-bold text-ink mt-6">${esc(heading)}</h1>${pageBody(path, description)}`;
  return html.replace(
    '<div id="root"></div>',
    () =>
      `<div id="root"><div class="max-w-[1040px] mx-auto px-4 sm:px-6 py-8"><nav aria-label="Main">${nav}</nav><main>${main}</main></div></div>`
  );
}
