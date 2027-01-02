import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LogOut, RefreshCw, Shield } from 'lucide-react';
import { TOOL_CATALOG } from '../data/catalog';
import { GUIDES } from '../data/guides';
import {
  addAdminFinanceEntry,
  claimAdminSetup,
  fetchAdminOverview,
  fetchAdminStatus,
  loginAdmin,
  logoutAdmin,
  patchAdminConfig,
} from '../lib/api';
import { AdPlacementPreview } from './AdPlacementPreview';
import { AmchiLogo } from './AmchiLogo';

type AdminTab =
  | 'overview'
  | 'tools'
  | 'branding'
  | 'ads'
  | 'content'
  | 'analytics'
  | 'processing'
  | 'settings'
  | 'logs';

interface AdminDashboardProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

interface AdminOverviewData {
  config: {
    branding: { siteName: string; domain: string; tagline: string; supportEmail: string };
    tools: Record<string, boolean>;
    guides: Record<string, boolean>;
    ads: {
      enabled: boolean;
      clientId: string;
      slotHome: string;
      slotTool: string;
      slotGuide: string;
      slotSidebar: string;
      autoAdsEnabled: boolean;
    };
    limits: { maxUploadMb: number; jobTtlMinutes: number; rateLimitPerMin: number; maxConcurrentJobs: number };
  };
  analytics: {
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
  };
  finance: {
    totalRevenue: number;
    verifiedRevenue: number;
    estimatedRevenue: number;
    totalCosts: number;
    estimatedProfit: number;
    pageRpm: number;
    revenue: Array<{ id: string; period: string; verified: boolean; amountUsd: number; note: string }>;
    costs: Array<{ id: string; period: string; label: string; amountUsd: number }>;
  };
  processing: {
    activeProcessing: number;
    activeCount: number;
    totalStoredBytes: number;
    jobs: Array<{ id: string; state: string; operation: string; inputBytes: number; outputBytes: number; expiresAt: string }>;
  };
  capabilities: Record<string, { available?: boolean; version?: string | null; license?: string }>;
  auditLogs: Array<{ id: string; at: string; action: string; detail: string; actor: string }>;
}

const TABS: Array<{ id: AdminTab; path: string; label: string }> = [
  { id: 'overview', path: '/admin', label: 'Overview' },
  { id: 'analytics', path: '/admin/analytics', label: 'Analytics' },
  { id: 'ads', path: '/admin/ads', label: 'AdSense' },
  { id: 'tools', path: '/admin/tools', label: 'Tools' },
  { id: 'branding', path: '/admin/branding', label: 'Branding' },
  { id: 'content', path: '/admin/content', label: 'Guides' },
  { id: 'processing', path: '/admin/processing', label: 'Processing' },
  { id: 'settings', path: '/admin/settings', label: 'Settings' },
  { id: 'logs', path: '/admin/logs', label: 'Audit Logs' },
];

export function AdminDashboard({ currentPath, onNavigate }: AdminDashboardProps) {
  const [token, setToken] = useState<string | null>(null); // held strictly in JS memory
  const [authStatus, setAuthStatus] = useState<{ envConfigured: boolean; claimed: boolean; requiresSetup: boolean } | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Local editable config drafts
  const [finKind, setFinKind] = useState<'revenue' | 'cost'>('revenue');
  const [finPeriod, setFinPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [finAmount, setFinAmount] = useState('');
  const [finLabel, setFinLabel] = useState('');
  const [finVerified, setFinVerified] = useState(false);

  const activeTab: AdminTab =
    TABS.find((t) => t.path === currentPath)?.id || 'overview';

  useEffect(() => {
    fetchAdminStatus().then(setAuthStatus).catch(() => {});
  }, []);

  const refresh = async (tok = token) => {
    if (!tok) return;
    try {
      const ov = await fetchAdminOverview(tok);
      setData(ov);
    } catch {
      setToken(null);
      setAuthError('Session expired. Please sign in again.');
    }
  };

  useEffect(() => {
    if (token) void refresh(token);
  }, [token]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const tok = authStatus?.requiresSetup
        ? await claimAdminSetup(passwordInput)
        : await loginAdmin(passwordInput);
      setPasswordInput('');
      setToken(tok);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const applyPatch = async (patch: Record<string, unknown>, label: string) => {
    if (!token) return;
    await patchAdminConfig(token, patch);
    setSaveMsg(label);
    await refresh(token);
    window.setTimeout(() => setSaveMsg(null), 2500);
  };

  if (!token) {
    return (
      <section className="max-w-md mx-auto px-4 py-14">
        <div className="bg-surface border border-line rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <AmchiLogo product="pdf" size="sm" labelOverride="AmchiAdmin" />
            <Shield className="w-4 h-4 text-[#C23824]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {authStatus?.requiresSetup ? 'Claim owner admin password' : 'Owner admin sign in'}
          </h1>
          <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">
            {authStatus?.requiresSetup
              ? 'No ADMIN_PASSWORD env var is set yet. Choose a strong password (10+ characters) to lock this owner dashboard. You can override it anytime via ADMIN_PASSWORD in server secrets.'
              : 'Enter your owner admin password. Sessions remain strictly in memory and expire automatically.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3">
            <input
              type="password"
              required
              minLength={authStatus?.requiresSetup ? 10 : 1}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={authStatus?.requiresSetup ? 'Create password (min 10 chars)' : 'Admin password'}
              className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink text-sm"
            />
            {authError && <p className="text-xs text-[#b42318]">{authError}</p>}
            <button type="submit" className="w-full min-h-[44px] rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white text-sm font-medium cursor-pointer">
              {authStatus?.requiresSetup ? 'Claim & open dashboard' : 'Sign in'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const dailySeries = Object.entries(data?.analytics.daily || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, vals]) => ({
      date: date.slice(5),
      visits: vals.visits ?? 0,
      pageviews: vals.pageviews ?? 0,
      toolRuns: vals.toolRuns ?? 0,
      downloads: vals.downloads ?? 0,
    }));

  const topPages = Object.entries(data?.analytics.byPage || {})
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);

  const topTools = Object.entries(data?.analytics.byTool || {})
    .sort(([, a], [, b]) => b.runs - a.runs)
    .slice(0, 10);

  const totalDeviceEvents = (data?.analytics.mobileEvents || 0) + (data?.analytics.desktopEvents || 0);
  const mobilePct =
    totalDeviceEvents > 0
      ? Math.round(((data?.analytics.mobileEvents || 0) / totalDeviceEvents) * 100)
      : 0;
  const desktopPct = totalDeviceEvents > 0 ? 100 - mobilePct : 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-subtle">Owner console · No ads · No indexing</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">AmchiPDF Admin</h1>
        </div>
        <div className="flex items-center gap-2">
          {saveMsg && <span className="text-xs text-[#156E44] font-medium">{saveMsg}</span>}
          <button type="button" onClick={() => void refresh()} className="min-h-[38px] px-3 rounded-lg border border-line text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button type="button" onClick={async () => { await logoutAdmin(token); setToken(null); setData(null); }} className="min-h-[38px] px-3 rounded-lg border border-line text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <nav className="flex flex-wrap gap-1.5 py-4 border-b border-line mb-6">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onNavigate(t.path)}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
              activeTab === t.id ? 'bg-[#C23824] text-white' : 'bg-surface border border-line text-ink hover:bg-surface-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {!data ? (
        <p className="text-sm text-ink-muted">Loading admin data...</p>
      ) : (
        <>
          {(activeTab === 'overview' || activeTab === 'analytics') && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total visitors', value: data.analytics.visits.toLocaleString() },
                  { label: 'Pageviews', value: data.analytics.pageviews.toLocaleString() },
                  { label: 'Tool runs', value: data.analytics.toolRuns.toLocaleString() },
                  { label: 'Downloads', value: data.analytics.downloads.toLocaleString() },
                  { label: 'Page RPM', value: `$${data.finance.pageRpm.toFixed(2)}` },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-surface border border-line rounded-xl p-4">
                    <p className="text-xs text-ink-muted">{kpi.label}</p>
                    <p className="font-display text-2xl font-bold text-ink mt-1 tabular-nums">{kpi.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Recorded revenue (verified / estimated)</p>
                  <p className="text-lg font-bold text-ink mt-1 tabular-nums">
                    ${data.finance.verifiedRevenue.toFixed(2)} / ${data.finance.estimatedRevenue.toFixed(2)}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Recorded costs</p>
                  <p className="text-lg font-bold text-ink mt-1 tabular-nums">${data.finance.totalCosts.toFixed(2)}</p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Estimated profit (revenue − costs)</p>
                  <p className="text-lg font-bold text-ink mt-1 tabular-nums">${data.finance.estimatedProfit.toFixed(2)}</p>
                </div>
              </div>

              {/* Dedicated Daily Visitors & Pageviews Trend Graph */}
              <div className="bg-surface border border-line rounded-xl p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink">Visitors &amp; pageviews (last 14 days)</h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Real session visits and pageviews collected by the server.
                    </p>
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums">
                    Mobile: <strong className="text-ink">{mobilePct}%</strong> · Desktop:{' '}
                    <strong className="text-ink">{desktopPct}%</strong>
                  </div>
                </div>
                {dailySeries.length === 0 ? (
                  <p className="text-xs text-ink-muted">No visitor events recorded yet.</p>
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailySeries}>
                        <defs>
                          <linearGradient id="amchiVisitsFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#C23824" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#C23824" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="amchiViewsFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4de" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area
                          type="monotone"
                          dataKey="visits"
                          name="Visitors"
                          stroke="#C23824"
                          strokeWidth={2}
                          fill="url(#amchiVisitsFill)"
                        />
                        <Area
                          type="monotone"
                          dataKey="pageviews"
                          name="Pageviews"
                          stroke="#2563EB"
                          strokeWidth={2}
                          fill="url(#amchiViewsFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-surface border border-line rounded-xl p-5">
                <h2 className="text-sm font-semibold text-ink mb-4">Daily tool activity (runs &amp; downloads)</h2>
                {dailySeries.length === 0 ? (
                  <p className="text-xs text-ink-muted">No traffic events recorded yet.</p>
                ) : (
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dailySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4de" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="pageviews" name="Pageviews" fill="#C23824" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="toolRuns" name="Tool runs" fill="#2563EB" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="downloads" name="Downloads" fill="#15803D" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Top visited pages & tools */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-surface border border-line rounded-xl p-5">
                  <h2 className="text-sm font-semibold text-ink mb-3">Most visited pages &amp; tools</h2>
                  {topPages.length === 0 ? (
                    <p className="text-xs text-ink-muted">No pageviews recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-line text-xs">
                      {topPages.map(([page, count]) => (
                        <div key={page} className="py-2 flex items-center justify-between gap-3">
                          <span className="font-mono text-ink truncate">{page}</span>
                          <span className="font-semibold text-ink tabular-nums">{count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <h2 className="text-sm font-semibold text-ink mb-3">Server conversion runs by tool</h2>
                  {topTools.length === 0 ? (
                    <p className="text-xs text-ink-muted">No server tool runs recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-line text-xs">
                      {topTools.map(([toolId, stats]) => (
                        <div key={toolId} className="py-2 flex items-center justify-between gap-3">
                          <span className="font-mono text-ink truncate">{toolId}</span>
                          <span className="text-ink-muted tabular-nums">
                            <strong className="text-ink">{stats.runs}</strong> runs · {stats.completions} ok ·{' '}
                            {stats.failures} err
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Manual Revenue & Cost entry */}
              <div className="bg-surface border border-line rounded-xl p-5">
                <h2 className="text-sm font-semibold text-ink mb-3">Record AdSense earnings or operational cost</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!finAmount || !finLabel) return;
                    await addAdminFinanceEntry(token, {
                      kind: finKind,
                      period: finPeriod,
                      amountUsd: Number(finAmount),
                      label: finLabel,
                      verified: finKind === 'revenue' ? finVerified : undefined,
                    });
                    setFinAmount('');
                    setFinLabel('');
                    setSaveMsg('Entry recorded.');
                    await refresh(token);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end"
                >
                  <select value={finKind} onChange={(e) => setFinKind(e.target.value as 'revenue' | 'cost')} className="min-h-[38px] px-2 rounded-lg border border-line bg-canvas text-xs">
                    <option value="revenue">Revenue</option>
                    <option value="cost">Cost</option>
                  </select>
                  <input type="month" value={finPeriod} onChange={(e) => setFinPeriod(e.target.value)} className="min-h-[38px] px-2 rounded-lg border border-line bg-canvas text-xs" />
                  <input type="number" step="0.01" min="0" placeholder="USD" value={finAmount} onChange={(e) => setFinAmount(e.target.value)} className="min-h-[38px] px-2 rounded-lg border border-line bg-canvas text-xs tabular-nums" />
                  <input type="text" placeholder="Source / label" value={finLabel} onChange={(e) => setFinLabel(e.target.value)} className="min-h-[38px] px-2 rounded-lg border border-line bg-canvas text-xs" />
                  <button type="submit" className="min-h-[38px] px-4 rounded-lg bg-[#C23824] text-white text-xs font-medium cursor-pointer">Add entry</button>
                </form>
                {finKind === 'revenue' && (
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-ink-muted">
                    <input type="checkbox" checked={finVerified} onChange={(e) => setFinVerified(e.target.checked)} />
                    Mark as verified final AdSense payout
                  </label>
                )}
              </div>
            </div>
          )}

          {activeTab === 'ads' && (
            <div className="bg-surface border border-line rounded-xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">Google AdSense Configuration</h2>
                  <p className="text-xs text-ink-muted">
                    Values set as VITE_ADSENSE_ environment variables win over this form. On Render use those, because this form is lost at every restart. See ADSENSE.md.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={data.config.ads.enabled}
                    onChange={(e) => void applyPatch({ ads: { ...data.config.ads, enabled: e.target.checked } }, 'Updated AdSense state.')}
                  />
                  Enabled
                </label>
              </div>

              <form
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  void applyPatch(
                    {
                      ads: {
                        ...data.config.ads,
                        clientId: String(fd.get('clientId') || '').trim(),
                        slotHome: String(fd.get('slotHome') || '').trim(),
                        slotTool: String(fd.get('slotTool') || '').trim(),
                        slotGuide: String(fd.get('slotGuide') || '').trim(),
                        slotSidebar: String(fd.get('slotSidebar') || '').trim(),
                        autoAdsEnabled: fd.get('autoAds') === 'on',
                      },
                    },
                    'Saved AdSense IDs.'
                  );
                }}
              >
                <label className="text-xs sm:col-span-2">
                  <span className="block text-ink-muted mb-1">Publisher ID (ca-pub-XXXXXXXXXXXXXXXX)</span>
                  <input name="clientId" defaultValue={data.config.ads.clientId} placeholder="ca-pub-..." className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono text-xs" />
                </label>
                <label className="text-xs">
                  <span className="block text-ink-muted mb-1">Home Slot ID</span>
                  <input name="slotHome" defaultValue={data.config.ads.slotHome} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono text-xs" />
                </label>
                <label className="text-xs">
                  <span className="block text-ink-muted mb-1">Tool Page Slot ID</span>
                  <input name="slotTool" defaultValue={data.config.ads.slotTool} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono text-xs" />
                </label>
                <label className="text-xs">
                  <span className="block text-ink-muted mb-1">Guide Slot ID</span>
                  <input name="slotGuide" defaultValue={data.config.ads.slotGuide} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono text-xs" />
                </label>
                <label className="text-xs">
                  <span className="block text-ink-muted mb-1">Sidebar Slot ID</span>
                  <input name="slotSidebar" defaultValue={data.config.ads.slotSidebar} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono text-xs" />
                </label>
                <label className="text-xs sm:col-span-2 inline-flex items-center gap-2">
                  <input type="checkbox" name="autoAds" defaultChecked={data.config.ads.autoAdsEnabled} />
                  Auto ads are on in AdSense (tool pages then load no ads, to keep them away from upload and download buttons)
                </label>
                <div className="sm:col-span-2">
                  <button type="submit" className="min-h-[40px] px-5 rounded-lg bg-[#C23824] text-white text-xs font-medium cursor-pointer">Save AdSense settings</button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-line">
                <AdPlacementPreview label="Homepage horizontal slot" />
                <AdPlacementPreview label="Guide desktop sidebar slot" heightClass="min-h-[140px]" />
              </div>
            </div>
          )}

          {activeTab === 'tools' && (
            <div className="bg-surface border border-line rounded-xl divide-y divide-line">
              {TOOL_CATALOG.map((tool) => {
                const enabled = data.config.tools[tool.id] !== false;
                return (
                  <div key={tool.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-ink">{tool.title}</p>
                      <p className="text-xs text-ink-subtle">{tool.slug} · {tool.execution}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void applyPatch({ tools: { ...data.config.tools, [tool.id]: !enabled } }, `${tool.title} ${enabled ? 'disabled' : 'enabled'}.`)}
                      className={`min-h-[34px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                        enabled ? 'bg-[#156E44]/10 text-[#156E44]' : 'bg-surface-muted text-ink-subtle'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'branding' && (
            <form
              className="bg-surface border border-line rounded-xl p-5 space-y-3 max-w-xl"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void applyPatch(
                  {
                    branding: {
                      siteName: String(fd.get('siteName') || 'AmchiPDF'),
                      domain: String(fd.get('domain') || 'amchipdf.novesta.online'),
                      tagline: String(fd.get('tagline') || ''),
                      supportEmail: String(fd.get('supportEmail') || ''),
                    },
                  },
                  'Branding updated.'
                );
              }}
            >
              <h2 className="font-display text-lg font-semibold text-ink">Site Branding</h2>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Site Name</span><input name="siteName" defaultValue={data.config.branding.siteName} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Public Domain</span><input name="domain" defaultValue={data.config.branding.domain} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Tagline</span><input name="tagline" defaultValue={data.config.branding.tagline} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Support Email</span><input name="supportEmail" defaultValue={data.config.branding.supportEmail} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink" /></label>
              <button type="submit" className="min-h-[40px] px-5 rounded-lg bg-[#C23824] text-white text-xs font-medium cursor-pointer">Save branding</button>
            </form>
          )}

          {activeTab === 'content' && (
            <div className="bg-surface border border-line rounded-xl divide-y divide-line">
              {GUIDES.map((g) => {
                const enabled = data.config.guides[g.slug] !== false;
                return (
                  <div key={g.slug} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-ink">{g.title}</p>
                      <p className="text-xs text-ink-subtle">{g.slug}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void applyPatch({ guides: { ...data.config.guides, [g.slug]: !enabled } }, 'Updated guide visibility.')}
                      className={`min-h-[34px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                        enabled ? 'bg-[#156E44]/10 text-[#156E44]' : 'bg-surface-muted text-ink-subtle'
                      }`}
                    >
                      {enabled ? 'Published' : 'Hidden'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'processing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Active worker tasks</p>
                  <p className="text-2xl font-bold text-ink tabular-nums mt-1">{data.processing.activeProcessing}</p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Stored temp jobs</p>
                  <p className="text-2xl font-bold text-ink tabular-nums mt-1">{data.processing.activeCount}</p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-4">
                  <p className="text-xs text-ink-muted">Temp disk usage</p>
                  <p className="text-2xl font-bold text-ink tabular-nums mt-1">{(data.processing.totalStoredBytes / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <div className="bg-surface border border-line rounded-xl divide-y divide-line">
                {Object.entries(data.capabilities).map(([key, val]) => {
                  if (!val || typeof val !== 'object' || !('available' in val)) return null;
                  return (
                    <div key={key} className="px-5 py-3 flex items-center justify-between text-sm">
                      <span className="font-medium text-ink capitalize">{key}</span>
                      <span className={`text-xs font-medium ${val.available ? 'text-[#156E44]' : 'text-[#9a5b04]'}`}>
                        {val.available ? `Available ${val.version || ''}` : 'Not installed'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <form
              className="bg-surface border border-line rounded-xl p-5 space-y-3 max-w-md"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void applyPatch(
                  {
                    limits: {
                      maxUploadMb: Number(fd.get('maxUploadMb')),
                      jobTtlMinutes: Number(fd.get('jobTtlMinutes')),
                      rateLimitPerMin: Number(fd.get('rateLimitPerMin')),
                      maxConcurrentJobs: Number(fd.get('maxConcurrentJobs')),
                    },
                  },
                  'Limits saved.'
                );
              }}
            >
              <h2 className="font-display text-lg font-semibold text-ink">Limits & Retention</h2>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Max upload size (MB)</span><input type="number" name="maxUploadMb" min={1} max={100} defaultValue={data.config.limits.maxUploadMb} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink tabular-nums" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Temp file retention (minutes)</span><input type="number" name="jobTtlMinutes" min={1} max={120} defaultValue={data.config.limits.jobTtlMinutes} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink tabular-nums" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Rate limit (req/min)</span><input type="number" name="rateLimitPerMin" min={5} max={300} defaultValue={data.config.limits.rateLimitPerMin} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink tabular-nums" /></label>
              <label className="block text-xs"><span className="block text-ink-muted mb-1">Max concurrent jobs</span><input type="number" name="maxConcurrentJobs" min={1} max={12} defaultValue={data.config.limits.maxConcurrentJobs} className="w-full min-h-[38px] px-3 rounded-lg border border-line bg-canvas text-ink tabular-nums" /></label>
              <button type="submit" className="min-h-[40px] px-5 rounded-lg bg-[#C23824] text-white text-xs font-medium cursor-pointer">Save limits</button>
            </form>
          )}

          {activeTab === 'logs' && (
            <div className="bg-surface border border-line rounded-xl divide-y divide-line">
              {data.auditLogs.length === 0 ? (
                <p className="p-5 text-xs text-ink-muted">No audit events yet.</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-ink">{log.action}</span>
                      <span className="text-ink-muted ml-2">{log.detail}</span>
                    </div>
                    <span className="text-ink-subtle tabular-nums whitespace-nowrap">{new Date(log.at).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
