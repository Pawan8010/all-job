import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveAds } from '../server/configStore.ts';
import { renderPage } from '../server/pageHtml.ts';
import { AdProvider } from '../src/components/AdProvider.tsx';
import { AdSlot } from '../src/components/AdSlot.tsx';
import { NO_ADS, getAdSlotId, isAdHost, isParentHost, needsPageLoad, pageLoadsAds, type AdsConfig } from '../src/config/adsConfig.ts';

const ID = 'ca-pub-0000000000000000';
const ads: AdsConfig = { ...NO_ADS, enabled: true, clientId: ID, slotHome: '1111111111' };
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
    expect(resolveAds({})).toEqual(NO_ADS);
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
      enabled: true, clientId: ID, slotHome: '1111111111', slotGuide: '2222222222', slotTool: '3333333333', slotSidebar: '4444444444', autoAdsEnabled: false,
    });
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'false');
    expect(resolveAds({ enabled: true }).enabled).toBe(false);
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
  const unit = (config: AdsConfig, scriptOnPage: boolean) => {
    vi.stubGlobal('document', { getElementById: () => (scriptOnPage ? {} : null) });
    return renderToStaticMarkup(createElement(AdProvider, { config, children: createElement(AdSlot, { placement: 'home', pathname: '/' }) }));
  };

  it('shows a labelled unit only with the script, a slot and ads switched on', () => {
    expect(unit(ads, true)).toContain('data-ad-slot="1111111111"');
    expect(unit(ads, true)).toContain('>Advertisements<');
    expect(unit(ads, false)).toBe('');
    expect(unit({ ...ads, slotHome: '' }, true)).toBe('');
    expect(unit({ ...ads, enabled: false }, true)).toBe('');
    expect(getAdSlotId({ ...ads, slotHome: 'XXXXXXXXXX' }, 'home')).toBe('');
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
