import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NO_ADS, isValidAdSenseClientId, type AdsConfig } from '../src/config/adsConfig.ts';

export interface RevenueEntry {
  id: string;
  period: string; // e.g. "2026-12"
  source: 'manual' | 'adsense_api';
  verified: boolean;
  amountUsd: number;
  note: string;
  createdAt: string;
}

export interface CostEntry {
  id: string;
  period: string;
  label: string;
  amountUsd: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  at: string;
  action: string;
  detail: string;
  actor: string;
}

export interface StoredAnalytics {
  pageviews: number;
  visits: number;
  toolRuns: number;
  toolCompletions: number;
  toolFailures: number;
  downloads: number;
  mobileEvents: number;
  desktopEvents: number;
  byTool: Record<string, { runs: number; completions: number; failures: number }>;
  byPage: Record<string, number>;
  daily: Record<string, { visits?: number; pageviews: number; toolRuns: number; downloads: number }>;
}

export interface AmchiConfig {
  branding: {
    siteName: string;
    domain: string;
    tagline: string;
    supportEmail: string;
  };
  tools: Record<string, boolean>;
  ads: AdsConfig;
  limits: {
    maxUploadMb: number;
    jobTtlMinutes: number;
    rateLimitPerMin: number;
    maxConcurrentJobs: number;
  };
  guides: Record<string, boolean>;
  analytics: StoredAnalytics;
  revenue: RevenueEntry[];
  costs: CostEntry[];
  auditLogs: AuditLogEntry[];
  adminCredentialHash: string | null; // scrypt "salt:hash" only when claimed via first-run setup
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'amchi-config.json');

/** VITE_ADSENSE_* is read when the server starts, not at build time. ADSENSE_* are the older names. */
function adSetting(name: string, olderName = name): string | undefined {
  return process.env[`VITE_ADSENSE_${name}`]?.trim() || process.env[`ADSENSE_${olderName}`]?.trim() || undefined;
}

/** Environment settings win over values saved in /admin. Ads stay off unless they are switched on. */
export function resolveAds(saved: Partial<AdsConfig>): AdsConfig {
  const text = (fromEnv: string | undefined, savedValue: string | undefined) => fromEnv ?? (savedValue || '').trim();
  const flag = (fromEnv: string | undefined, savedValue: boolean | undefined) =>
    fromEnv === undefined ? savedValue === true : fromEnv.toLowerCase() === 'true';
  return {
    enabled: flag(adSetting('ENABLED'), saved.enabled),
    // AdSense shows the ID as pub-..., its code uses ca-pub-...
    clientId: text(adSetting('CLIENT_ID'), saved.clientId).replace(/^pub-/, 'ca-pub-'),
    slotHome: text(adSetting('HOME_SLOT', 'SLOT_HOME'), saved.slotHome),
    slotTool: text(adSetting('TOOL_SLOT', 'SLOT_TOOL'), saved.slotTool),
    slotGuide: text(adSetting('ARTICLE_SLOT', 'SLOT_GUIDE'), saved.slotGuide),
    slotSidebar: text(adSetting('SIDEBAR_SLOT', 'SLOT_SIDEBAR'), saved.slotSidebar),
    autoAdsEnabled: flag(adSetting('AUTO_ADS'), saved.autoAdsEnabled),
  };
}

function defaultConfig(): AmchiConfig {
  return {
    branding: {
      siteName: 'AmchiPDF',
      domain: process.env.PUBLIC_DOMAIN || process.env.RENDER_EXTERNAL_HOSTNAME || 'amchipdf.novesta.online',
      tagline: 'All Your Document Tools in One Place',
      supportEmail: 'novesta111@gmail.com',
    },
    tools: {},
    ads: resolveAds({}),
    limits: {
      maxUploadMb: Math.min(Math.max(Number(process.env.MAX_UPLOAD_MB || 25), 1), 100),
      jobTtlMinutes: Math.min(Math.max(Number(process.env.JOB_TTL_MINUTES || 15), 1), 120),
      rateLimitPerMin: Math.min(Math.max(Number(process.env.RATE_LIMIT_PER_MIN || 40), 5), 300),
      maxConcurrentJobs: Math.min(Math.max(Number(process.env.MAX_CONCURRENT_JOBS || 3), 1), 12),
    },
    guides: {},
    analytics: {
      pageviews: 0,
      visits: 0,
      toolRuns: 0,
      toolCompletions: 0,
      toolFailures: 0,
      downloads: 0,
      mobileEvents: 0,
      desktopEvents: 0,
      byTool: {},
      byPage: {},
      daily: {},
    },
    revenue: [],
    costs: [],
    auditLogs: [],
    adminCredentialHash: null,
  };
}

let cachedConfig: AmchiConfig | null = null;
/** Ad values saved in /admin, kept apart so that environment settings are never written to the file. */
let savedAds: Partial<AdsConfig> = {};

const configJson = (cfg: AmchiConfig) => JSON.stringify({ ...cfg, ads: savedAds }, null, 2);

/** Saves only what the owner changed: the admin form also sends back values that came from the environment. */
export function updateAds(cfg: AmchiConfig, patch: Partial<AdsConfig>): void {
  const changed = Object.entries(patch).filter(([key, value]) => value !== cfg.ads[key as keyof AdsConfig]);
  savedAds = { ...savedAds, ...Object.fromEntries(changed) };
  cfg.ads = resolveAds(savedAds);
}

export function getConfig(): AmchiConfig {
  if (cachedConfig) return cachedConfig;

  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) as Partial<AmchiConfig>;
      const base = defaultConfig();
      savedAds = raw.ads || {};
      cachedConfig = {
        ...base,
        ...raw,
        branding: { ...base.branding, ...(raw.branding || {}) },
        ads: resolveAds(savedAds),
        limits: { ...base.limits, ...(raw.limits || {}) },
        tools: raw.tools || {},
        guides: raw.guides || {},
        analytics: {
          ...base.analytics,
          ...(raw.analytics || {}),
          byTool: raw.analytics?.byTool || {},
          byPage: raw.analytics?.byPage || {},
          daily: raw.analytics?.daily || {},
        },
        revenue: Array.isArray(raw.revenue) ? raw.revenue : [],
        costs: Array.isArray(raw.costs) ? raw.costs : [],
        auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
        adminCredentialHash: typeof raw.adminCredentialHash === 'string' ? raw.adminCredentialHash : null,
      };
      return cachedConfig;
    }
  } catch {
    // Fallback to clean defaults if config file is missing or unreadable
  }

  cachedConfig = defaultConfig();
  return cachedConfig;
}

const MAX_TRACKED_PAGES = 500;
const MAX_TRACKED_TOOLS = 200;
const ANALYTICS_FLUSH_MS = 10_000;

let analyticsDirty = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushInFlight = false;

async function flushConfigAsync(): Promise<void> {
  if (!analyticsDirty || !cachedConfig || flushInFlight) return;
  analyticsDirty = false;
  flushInFlight = true;
  const snapshot = cachedConfig;
  try {
    await fs.promises.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
    const tmpPath = `${CONFIG_FILE}.tmp.${process.pid}`;
    await fs.promises.writeFile(tmpPath, configJson(snapshot), { mode: 0o600 });
    await fs.promises.rename(tmpPath, CONFIG_FILE);
  } catch {
    // Keep metrics safely in memory on read-only containers
  } finally {
    flushInFlight = false;
    if (analyticsDirty) {
      scheduleConfigFlush();
    }
  }
}

export function scheduleConfigFlush(): void {
  analyticsDirty = true;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushConfigAsync();
  }, ANALYTICS_FLUSH_MS);
  if (typeof flushTimer.unref === 'function') flushTimer.unref();
}

export function flushConfigNowSync(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!analyticsDirty || !cachedConfig) return;
  analyticsDirty = false;
  saveConfig(cachedConfig);
}

export function saveConfig(next: AmchiConfig): void {
  cachedConfig = next;
  analyticsDirty = false;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const tmpPath = `${CONFIG_FILE}.tmp`;
    fs.writeFileSync(tmpPath, configJson(next), { mode: 0o600 });
    fs.renameSync(tmpPath, CONFIG_FILE);
  } catch {
    // In read-only containers, keep updated config safely in memory
  }
}

export function appendAuditLog(action: string, detail: string, actor = 'owner'): void {
  const cfg = getConfig();
  cfg.auditLogs.unshift({
    id: crypto.randomUUID().slice(0, 8),
    at: new Date().toISOString(),
    action: action.slice(0, 60),
    detail: detail.slice(0, 240),
    actor: actor.slice(0, 40),
  });
  if (cfg.auditLogs.length > 200) {
    cfg.auditLogs.length = 200;
  }
  saveConfig(cfg);
}

export function recordAnalyticsEvent(event: {
  type: 'pageview' | 'visit' | 'tool_run' | 'tool_complete' | 'tool_fail' | 'download';
  page?: string;
  toolId?: string;
  device?: 'mobile' | 'desktop';
}): void {
  const cfg = getConfig();
  const a = cfg.analytics;
  const day = new Date().toISOString().slice(0, 10);

  if (!a.daily[day]) {
    a.daily[day] = { visits: 0, pageviews: 0, toolRuns: 0, downloads: 0 };
  }
  if (typeof a.daily[day].visits !== 'number') {
    a.daily[day].visits = 0;
  }

  if (event.device === 'mobile') a.mobileEvents += 1;
  else if (event.device === 'desktop') a.desktopEvents += 1;

  if (event.type === 'pageview') {
    a.pageviews += 1;
    a.daily[day].pageviews += 1;
    if (event.page) {
      const safePage = event.page.slice(0, 80);
      if (safePage in a.byPage || Object.keys(a.byPage).length < MAX_TRACKED_PAGES) {
        a.byPage[safePage] = (a.byPage[safePage] || 0) + 1;
      }
    }
  } else if (event.type === 'visit') {
    a.visits += 1;
    a.daily[day].visits = (a.daily[day].visits || 0) + 1;
  } else if (event.type === 'tool_run') {
    a.toolRuns += 1;
    a.daily[day].toolRuns += 1;
    if (event.toolId) {
      const key = event.toolId.slice(0, 60);
      if (key in a.byTool || Object.keys(a.byTool).length < MAX_TRACKED_TOOLS) {
        a.byTool[key] = a.byTool[key] || { runs: 0, completions: 0, failures: 0 };
        a.byTool[key].runs += 1;
      }
    }
  } else if (event.type === 'tool_complete') {
    a.toolCompletions += 1;
    if (event.toolId) {
      const key = event.toolId.slice(0, 60);
      if (key in a.byTool || Object.keys(a.byTool).length < MAX_TRACKED_TOOLS) {
        a.byTool[key] = a.byTool[key] || { runs: 0, completions: 0, failures: 0 };
        a.byTool[key].completions += 1;
      }
    }
  } else if (event.type === 'tool_fail') {
    a.toolFailures += 1;
    if (event.toolId) {
      const key = event.toolId.slice(0, 60);
      if (key in a.byTool || Object.keys(a.byTool).length < MAX_TRACKED_TOOLS) {
        a.byTool[key] = a.byTool[key] || { runs: 0, completions: 0, failures: 0 };
        a.byTool[key].failures += 1;
      }
    }
  } else if (event.type === 'download') {
    a.downloads += 1;
    a.daily[day].downloads += 1;
  }

  // Keep only last 90 days
  const keys = Object.keys(a.daily).sort();
  if (keys.length > 90) {
    for (const old of keys.slice(0, keys.length - 90)) {
      delete a.daily[old];
    }
  }

  // Batched non-blocking flush avoids blocking the Node.js event loop under heavy traffic
  scheduleConfigFlush();
}

export function getPublicConfig() {
  const cfg = getConfig();
  return {
    branding: cfg.branding,
    tools: cfg.tools,
    guides: cfg.guides,
    limits: {
      maxUploadMb: cfg.limits.maxUploadMb,
      jobTtlMinutes: cfg.limits.jobTtlMinutes,
    },
    ads: cfg.ads.enabled && isValidAdSenseClientId(cfg.ads.clientId) ? cfg.ads : NO_ADS,
  };
}
