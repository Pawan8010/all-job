import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveAds } from '../server/configStore.ts';
import { renderPage } from '../server/pageHtml.ts';
import { AdProvider } from '../src/components/AdProvider.tsx';
import { AdSlot, requestAd } from '../src/components/AdSlot.tsx';
import { AD_UNITS, AD_UNIT_KEYS, NO_ADS, getAdSlotId, getAdUnitKey, isAdHost, isParentHost, mapAdUnits, needsPageLoad, pageLoadsAds, type AdPlacement, type AdsConfig } from '../src/config/adsConfig.ts';
import { TOOL_VARIANTS } from '../src/data/toolVariants.ts';
import { TOOL_CATALOG } from '../src/data/catalog.ts';
import { GUIDES } from '../src/data/guides.ts';

const ID = 'ca-pub-0000000000000000';
const defaults = mapAdUnits((key) => AD_UNITS[key].id as string);
const ads: AdsConfig = { ...NO_ADS, ...defaults, enabled: true, clientId: ID };
const template = fs.readFileSync('index.html', 'utf8');
const page = (path: string, config: AdsConfig) =>
  renderPage(template, path, {
    origin: 'https://example.test',
    known: true,
    indexable: true,
    ads: { clientId: config.clientId, loadScript: pageLoadsAds(config, path) },
  });
const scripts = (html: string) => html.match(/<script[^>]+adsbygoogle\.js/g) ?? [];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AdSense settings', () => {
  const clear = () => {
    for (const key of Object.keys(process.env)) if (key.includes('ADSENSE_')) vi.stubEnv(key, '');
  };

  it('is off by default, and a publisher ID alone does not switch ads on', () => {
    clear();
    expect(resolveAds({})).toEqual({ ...NO_ADS, ...defaults });
    vi.stubEnv('VITE_ADSENSE_CLIENT_ID', ID);
    expect(resolveAds({})).toMatchObject({ enabled: false, clientId: ID });
  });

  it('reads the VITE_ names, still accepts the older ones, and prefers them to saved values', () => {
    clear();
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'true');
    vi.stubEnv('VITE_ADSENSE_CLIENT_ID', 'pub-0000000000000000');
    vi.stubEnv('VITE_ADSENSE_HOME_SLOT', '1111111111');
    vi.stubEnv('VITE_ADSENSE_ARTICLE_SLOT', '2222222222');
    vi.stubEnv('ADSENSE_SLOT_TOOL', '3333333333');
    expect(resolveAds({ enabled: false, slotHome: '9999999999', slotSidebar: '4444444444' })).toEqual({
      ...defaults, enabled: true, clientId: ID, slotHome: '1111111111', slotGuide: '2222222222', slotTool: '3333333333', slotSidebar: '4444444444', autoAdsEnabled: false,
    });
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'false');
    expect(resolveAds({ enabled: true }).enabled).toBe(false);
  });

  it('lets every ad unit be changed or switched off from the environment', () => {
    clear();
    AD_UNIT_KEYS.forEach((key, i) => vi.stubEnv(`VITE_ADSENSE_${AD_UNITS[key].env}`, String(7000000000 + i)));
    expect(resolveAds({})).toMatchObject(Object.fromEntries(AD_UNIT_KEYS.map((key, i) => [key, String(7000000000 + i)])));
    vi.stubEnv('VITE_ADSENSE_HOME_TOP_SLOT', 'off');
    expect(getAdSlotId({ ...ads, ...resolveAds({}) }, 'home-top', '/', 1200)).toBe('');
  });

  it('never writes environment values to the saved settings', async () => {
    clear();
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'true');
    vi.stubEnv('VITE_ADSENSE_CLIENT_ID', ID);
    vi.resetModules();
    const store = await import('../server/configStore.ts');
    const write = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => undefined);
    const rename = vi.spyOn(fs, 'renameSync').mockImplementation(() => undefined);
    try {
      const cfg = store.getConfig();
      store.updateAds(cfg, { ...cfg.ads, slotHome: '5555555555' });
      store.saveConfig(cfg);
      expect(cfg.ads).toMatchObject({ enabled: true, clientId: ID, slotHome: '5555555555' });
      const saved = JSON.parse(String(write.mock.calls[0][1])).ads;
      expect(saved.slotHome).toBe('5555555555');
      expect(saved.enabled ?? false).toBe(false);
      expect(saved.clientId).not.toBe(ID);
    } finally {
      write.mockRestore();
      rename.mockRestore();
    }
  });

  it('keeps no publisher ID in the code', () => {
    expect(template).not.toMatch(/ca-pub-|googlesyndication/);
    expect(fs.existsSync('public/ads.txt')).toBe(false);
  });
});

describe('AdSense script', () => {
  it('is in the head once, only when switched on with a valid ID', () => {
    const html = page('/', ads);
    expect(scripts(html)).toHaveLength(1);
    expect(html.indexOf('adsbygoogle.js')).toBeLessThan(html.indexOf('</head>'));
    expect(html).toContain(`<meta name="google-adsense-account" content="${ID}" />`);
    expect(scripts(page('/', { ...ads, enabled: false }))).toHaveLength(0);
    expect(page('/', { ...ads, enabled: false })).toContain('google-adsense-account');
    for (const clientId of ['', 'ca-pub-123', '"><script>alert(1)</script>']) {
      const bad = page('/', { ...ads, clientId });
      expect(scripts(bad)).toHaveLength(0);
      expect(bad).not.toContain('google-adsense-account');
    }
  });

  it('loads on content pages and never on editors, password, sign-in, policy or unknown pages', () => {
    for (const path of ['/', '/tools', '/pdf-tools', '/guides/how-to-merge-pdf', '/merge-pdf']) expect(pageLoadsAds(ads, path), path).toBe(true);
    for (const path of ['/edit-pdf', '/sign-pdf', '/word-editor', '/redact-pdf', '/protect-pdf', '/unlock-pdf', '/password-generator', '/gif-memes', '/guides', '/privacy', '/terms', '/about', '/contact', '/login', '/account', '/admin/ads', '/diagnostics', '/nope']) {
      expect(pageLoadsAds(ads, path), path).toBe(false);
    }
    expect(pageLoadsAds(ads, '/merge-pdf', { 'merge-pdf': false })).toBe(false);
  });

  it('keeps Auto ads away from tool pages', () => {
    const auto = { ...ads, autoAdsEnabled: true };
    expect(pageLoadsAds(auto, '/merge-pdf')).toBe(false);
    expect(pageLoadsAds(auto, '/guides/how-to-merge-pdf')).toBe(true);
  });

  it('reloads only when the next page differs in ads, or Auto ads must scan it', () => {
    expect(needsPageLoad(ads, '/', '/merge-pdf')).toBe(false);
    expect(needsPageLoad(ads, '/', '/edit-pdf')).toBe(true);
    expect(needsPageLoad(ads, '/edit-pdf', '/')).toBe(true);
    expect(needsPageLoad({ ...ads, autoAdsEnabled: true }, '/', '/tools')).toBe(true);
    expect(needsPageLoad(NO_ADS, '/', '/edit-pdf')).toBe(false);
  });

  it('runs on the live address only', () => {
    const live = 'amchipdf.novesta.online';
    expect(isAdHost(live, live)).toBe(true);
    for (const host of ['localhost', 'amchipdf-po0g.onrender.com', `staging.${live}`]) expect(isAdHost(host, live), host).toBe(false);
    expect(isAdHost(live, undefined)).toBe(false);
  });
});

describe('main domain', () => {
  it('is recognised only as the parent of the site', () => {
    const live = 'amchipdf.novesta.online';
    for (const host of ['novesta.online', 'www.novesta.online']) expect(isParentHost(host, live), host).toBe(true);
    for (const host of [live, 'online', 'localhost', 'vesta.online', 'evil.example', 'amchipdf-po0g.onrender.com']) expect(isParentHost(host, live), host).toBe(false);
  });
});

describe('ad units', () => {
  const PHONE = 390;
  const LAPTOP = 1280;
  const DESKTOP = 1920;
  const PLACES: AdPlacement[] = ['home-top', 'home-bottom', 'tool', 'tool-bottom', 'tool-sidebar', 'guide', 'guide-footer'];
  const unit = (config: AdsConfig, { placement = 'home-top' as AdPlacement, pathname = '/', width = LAPTOP, script = true } = {}) => {
    vi.stubGlobal('document', { getElementById: () => (script ? {} : null) });
    vi.stubGlobal('window', { innerWidth: width });
    return renderToStaticMarkup(createElement(AdProvider, { config, children: createElement(AdSlot, { placement, pathname }) }));
  };

  it('has the 16 numbers from the AdSense account', () => {
    expect(Object.fromEntries(AD_UNIT_KEYS.map((key) => [AD_UNITS[key].label, AD_UNITS[key].id]))).toEqual({
      Home: '1696224309', 'Home Top': '8108967294', 'Home Bottom': '6859610592', Article: '9422048966', Tool: '1379219052',
      'Tool Sidebar': '3076278255', 'Tool Bottom': '2314549289', 'Guide Footer': '4106143107', 'Image Tools': '8137033245',
      'OCR Tools': '7375304277', 'Related Tools': '4233447259', 'Word Guides': '2242397098', 'Excel Guides': '8616233758',
      'Calculator Guides': '4749140930', 'PDF Guides': '9191570946', 'Conversion Guides': '3391138872',
    });
    expect(new Set(AD_UNIT_KEYS.map((key) => AD_UNITS[key].env)).size).toBe(16);
  });

  it('shows a labelled unit only with the script, a valid number and ads switched on', () => {
    expect(unit(ads)).toContain('data-ad-slot="8108967294"');
    expect(unit(ads)).toContain('>Advertisements<');
    expect(unit(ads, { script: false })).toBe('');
    expect(unit({ ...ads, enabled: false })).toBe('');
    for (const slotHomeTop of ['', 'off', 'XXXXXXXXXX', '123', '"><script>']) expect(unit({ ...ads, slotHomeTop }), slotHomeTop).toBe('');
  });

  it('matches home, category and tool pages to their units', () => {
    const cases: Array<[AdPlacement, string, string | null]> = [
      ['home-top', '/', 'slotHomeTop'], ['home-bottom', '/', 'slotHomeBottom'], ['home-top', '/tools', null],
      ['category', '/tools', 'slotHome'], ['category', '/pdf-tools', 'slotHome'], ['category-help', '/pdf-tools', 'slotRelatedTools'], ['category-help', '/tools', null],
      ['tool', '/merge-pdf', 'slotTool'], ['tool', '/image-compressor', 'slotImageTools'], ['tool', '/ocr-pdf', 'slotOcrTools'],
      ['tool-sidebar', '/merge-pdf', 'slotSidebar'], ['tool', '/nope', null],
    ];
    for (const [placement, path, key] of cases) expect(getAdUnitKey(placement, path), `${placement} ${path}`).toBe(key);
  });

  it('matches each guide to the unit for its subject', () => {
    const key = (slug: string) => getAdUnitKey('guide', `/guides/${slug}`);
    expect(key('how-to-merge-pdf')).toBe('slotPdfGuides');
    expect(key('how-to-convert-pdf-to-word')).toBe('slotWordGuides');
    expect(key('how-to-calculate-gst')).toBe('slotCalculatorGuides');
    expect(key('how-to-convert-heic-to-jpg')).toBe('slotConversionGuides');
    expect(key('how-to-protect-pdf')).toBe('slotGuide');
    expect(getAdUnitKey('guide-footer', '/guides/how-to-calculate-gst')).toBe('slotGuideFooter');
    expect(getAdUnitKey('guide-footer', '/guides/how-to-sign-pdf')).toBeNull();
  });

  it('never shows more than two units, or the same one twice, on any page', () => {
    for (const path of ['/', ...GUIDES.map((g) => g.slug), ...TOOL_CATALOG.map((t) => t.slug), ...TOOL_VARIANTS.map((v) => v.slug)]) {
      for (const width of [PHONE, LAPTOP, DESKTOP]) {
        const shown = PLACES.map((place) => getAdSlotId(ads, place, path, width)).filter(Boolean);
        expect(shown.length, `${path} at ${width}`).toBeLessThanOrEqual(2);
        expect(new Set(shown).size).toBe(shown.length);
      }
    }
  });

  it('keeps the sidebar off phones and laptops, where the unit below the questions shows instead', () => {
    const tool = TOOL_CATALOG.find((t) => getAdUnitKey('tool-bottom', t.slug) && pageLoadsAds(ads, t.slug))!.slug;
    for (const width of [PHONE, LAPTOP]) {
      expect(unit(ads, { placement: 'tool-sidebar', pathname: tool, width })).toBe('');
      expect(unit(ads, { placement: 'tool-bottom', pathname: tool, width })).toContain('2314549289');
    }
    expect(unit(ads, { placement: 'tool-sidebar', pathname: tool, width: DESKTOP })).toContain('3076278255');
    expect(unit(ads, { placement: 'tool-bottom', pathname: tool, width: DESKTOP })).toBe('');
    expect(unit({ ...ads, slotSidebar: 'off' }, { placement: 'tool-bottom', pathname: tool, width: DESKTOP })).toContain('2314549289');
  });

  it('shows nothing on editors and password tools', () => {
    for (const pathname of ['/edit-pdf', '/sign-pdf', '/word-editor', '/redact-pdf', '/protect-pdf', '/unlock-pdf', '/password-generator', '/gif-memes']) {
      for (const placement of ['tool', 'tool-bottom', 'tool-sidebar'] as const) expect(unit(ads, { placement, pathname, width: DESKTOP }), pathname).toBe('');
    }
  });

  it('asks Google to fill each unit once', () => {
    const queue: unknown[] = [];
    vi.stubGlobal('window', { adsbygoogle: queue });
    const first = { dataset: {} } as HTMLElement;
    requestAd(first);
    requestAd(first);
    expect(queue).toHaveLength(1);
    requestAd({ dataset: {} } as HTMLElement);
    expect(queue).toHaveLength(2);
  });
});

describe('/ads.txt', { timeout: 20_000 }, () => {
  it('is plain text with the configured ID, also before ads are switched on', async () => {
    vi.stubEnv('VITE_ADSENSE_CLIENT_ID', ID);
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'false');
    vi.resetModules();
    const { createApp } = await import('../server.ts');
    const server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/ads.txt`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/^text\/plain/);
      expect(await res.text()).toBe('google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n');
    } finally {
      server.close();
    }
  });
});
