import type { ConversionJobResult, ServerCapabilities } from '../types';

export interface PublicSiteConfig {
  branding: {
    siteName: string;
    domain: string;
    tagline: string;
    supportEmail: string;
  };
  tools: Record<string, boolean>;
  guides: Record<string, boolean>;
  limits: {
    maxUploadMb: number;
    jobTtlMinutes: number;
  };
  ads: {
    enabled: boolean;
    clientId: string;
    slotHome: string;
    slotTool: string;
    slotGuide: string;
    slotSidebar: string;
    autoAdsEnabled: boolean;
  };
}

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly dependency?: string;
  public readonly installHint?: string;

  constructor(
    message: string,
    status: number,
    code = 'REQUEST_FAILED',
    extra?: { dependency?: string; installHint?: string }
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.dependency = extra?.dependency;
    this.installHint = extra?.installHint;
  }
}

async function parseErrorResponse(res: Response): Promise<ApiRequestError> {
  try {
    const data = await res.json();
    return new ApiRequestError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.code || 'REQUEST_FAILED',
      { dependency: data?.dependency, installHint: data?.installHint }
    );
  } catch {
    return new ApiRequestError(`Request failed (${res.status})`, res.status);
  }
}

export async function fetchPublicConfig(): Promise<PublicSiteConfig> {
  const res = await fetch('/api/public-config', { cache: 'no-store' });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function fetchCapabilities(refresh = false): Promise<ServerCapabilities> {
  const url = refresh ? '/api/capabilities?refresh=1' : '/api/capabilities';
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export function trackAnalyticsEvent(event: {
  type: 'pageview' | 'visit' | 'tool_run' | 'tool_complete' | 'tool_fail' | 'download';
  page?: string;
  toolId?: string;
}): void {
  const device = window.innerWidth < 768 ? 'mobile' : 'desktop';
  fetch('/api/analytics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...event, device }),
    keepalive: true,
  }).catch(() => {
    // Non-blocking privacy-safe count collector
  });
}

async function postFileConversion(
  endpoint: string,
  file: File,
  extraFields?: Record<string, string>
): Promise<ConversionJobResult> {
  const form = new FormData();
  form.append('file', file);
  if (extraFields) {
    for (const [k, v] of Object.entries(extraFields)) {
      form.append(k, v);
    }
  }
  const res = await fetch(endpoint, { method: 'POST', body: form });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export const compressPdfOnServer = (file: File, quality: 'screen' | 'ebook' | 'printer') =>
  postFileConversion('/api/convert/compress', file, { quality });

export const convertPdfToDocxOnServer = (file: File, title?: string) =>
  postFileConversion('/api/convert/pdf-to-docx', file, title ? { title } : undefined);

export const convertPdfToExcelOnServer = (file: File) =>
  postFileConversion('/api/convert/pdf-to-excel', file);

export const convertPdfToPptxOnServer = (file: File) =>
  postFileConversion('/api/convert/pdf-to-pptx', file);

export const convertOfficeToPdfOnServer = (file: File) =>
  postFileConversion('/api/convert/office-to-pdf', file);

export const ocrPdfOnServer = (file: File, lang = 'eng') =>
  postFileConversion('/api/convert/ocr', file, { lang });

export const protectPdfOnServer = (file: File, password: string) =>
  postFileConversion('/api/convert/protect', file, { password });

export const unlockPdfOnServer = (file: File, password: string) =>
  postFileConversion('/api/convert/unlock', file, { password });

export async function downloadProtectedJob(job: ConversionJobResult): Promise<Blob> {
  const res = await fetch(job.downloadUrl, {
    method: 'GET',
    headers: { Authorization: `Bearer ${job.accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) throw await parseErrorResponse(res);
  trackAnalyticsEvent({ type: 'download', toolId: job.operation });
  return res.blob();
}

export async function deleteProtectedJob(job: ConversionJobResult): Promise<void> {
  const res = await fetch(`/api/jobs/${job.jobId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${job.accessToken}` },
  });
  if (!res.ok && res.status !== 404) throw await parseErrorResponse(res);
}

export async function probeUnauthorizedJobAccess(jobId: string): Promise<number> {
  const res = await fetch(`/api/jobs/${jobId}/download`, { method: 'GET', cache: 'no-store' });
  return res.status;
}

// --- Admin API helpers (session token held strictly in JS memory, never localStorage) ---
export async function fetchAdminStatus(): Promise<{
  envConfigured: boolean;
  claimed: boolean;
  requiresSetup: boolean;
}> {
  const res = await fetch('/api/admin/status', { cache: 'no-store' });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function claimAdminSetup(password: string): Promise<string> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = await res.json();
  return data.token;
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = await res.json();
  return data.token;
}

export async function logoutAdmin(token: string): Promise<void> {
  await fetch('/api/admin/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

export async function fetchAdminOverview(token: string) {
  const res = await fetch('/api/admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function patchAdminConfig(token: string, patch: Record<string, unknown>) {
  const res = await fetch('/api/admin/config', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function addAdminFinanceEntry(
  token: string,
  entry: { kind: 'revenue' | 'cost'; period: string; amountUsd: number; label: string; verified?: boolean }
) {
  const res = await fetch('/api/admin/revenue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(entry),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}
