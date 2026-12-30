/**
 * Client-side Google Workspace API client (Drive, Docs, Sheets, Slides).
 * Strictly keeps the OAuth access token in memory — never persists it to localStorage/sessionStorage.
 */

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/presentations.readonly',
] as const;

let cachedAccessToken: string | null = null;

export function setWorkspaceAccessToken(token: string | null): void {
  cachedAccessToken = token && token.trim().length > 0 ? token.trim() : null;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedAccessToken = null;
}

export class WorkspaceApiError extends Error {
  status: number;
  isAuthExpired: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
    this.isAuthExpired = status === 401;
  }
}

export type DriveFileFilter = 'all' | 'docs' | 'sheets' | 'slides' | 'pdf' | 'images';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
}

export const GOOGLE_MIME = {
  DOC: 'application/vnd.google-apps.document',
  SHEET: 'application/vnd.google-apps.spreadsheet',
  SLIDE: 'application/vnd.google-apps.presentation',
  FOLDER: 'application/vnd.google-apps.folder',
} as const;

export function getDriveKindLabel(mimeType: string): string {
  if (mimeType === GOOGLE_MIME.DOC) return 'Google Doc';
  if (mimeType === GOOGLE_MIME.SHEET) return 'Google Sheet';
  if (mimeType === GOOGLE_MIME.SLIDE) return 'Google Slides';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType.includes('wordprocessingml') || mimeType === 'application/msword') return 'Word';
  if (mimeType.includes('spreadsheetml') || mimeType === 'text/csv') return 'Spreadsheet';
  if (mimeType.includes('presentationml')) return 'Presentation';
  return 'File';
}

function buildFilterQuery(filter: DriveFileFilter, search: string): string {
  const parts: string[] = ['trashed = false', `mimeType != '${GOOGLE_MIME.FOLDER}'`];

  if (filter === 'docs') {
    parts.push(
      `(mimeType = '${GOOGLE_MIME.DOC}' or mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')`
    );
  } else if (filter === 'sheets') {
    parts.push(
      `(mimeType = '${GOOGLE_MIME.SHEET}' or mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or mimeType = 'text/csv')`
    );
  } else if (filter === 'slides') {
    parts.push(
      `(mimeType = '${GOOGLE_MIME.SLIDE}' or mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation')`
    );
  } else if (filter === 'pdf') {
    parts.push(`mimeType = 'application/pdf'`);
  } else if (filter === 'images') {
    parts.push(`mimeType contains 'image/'`);
  }

  const trimmed = search.trim().replace(/['\\]/g, '');
  if (trimmed.length > 0) {
    parts.push(`name contains '${trimmed}'`);
  }

  return parts.join(' and ');
}

async function parseErrorResponse(res: Response, fallback: string): Promise<never> {
  let msg = fallback;
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    if (data?.error?.message) msg = data.error.message;
  } catch {
    // fallback message
  }
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    msg = 'Your Google connection expired. Please sign in with Google again.';
  }
  throw new WorkspaceApiError(msg, res.status);
}

export async function listDriveFiles(params: {
  token: string;
  filter?: DriveFileFilter;
  search?: string;
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const { token, filter = 'all', search = '', pageSize = 30 } = params;
  const q = buildFilterQuery(filter, search);
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', q);
  url.searchParams.set('pageSize', String(Math.min(Math.max(pageSize, 1), 100)));
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink)');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    await parseErrorResponse(res, 'Could not load files from Google Drive.');
  }
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

function getExportTarget(mimeType: string): { exportMime: string; extension: string } | null {
  if (mimeType === GOOGLE_MIME.DOC) {
    return { exportMime: 'application/pdf', extension: 'pdf' };
  }
  if (mimeType === GOOGLE_MIME.SHEET) {
    return {
      exportMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: 'xlsx',
    };
  }
  if (mimeType === GOOGLE_MIME.SLIDE) {
    return { exportMime: 'application/pdf', extension: 'pdf' };
  }
  return null;
}

export async function downloadDriveFileAsFile(
  token: string,
  file: DriveFileItem,
  overrideExportMime?: { mime: string; ext: string }
): Promise<File> {
  const exportTarget = overrideExportMime
    ? { exportMime: overrideExportMime.mime, extension: overrideExportMime.ext }
    : getExportTarget(file.mimeType);

  let url: string;
  let finalName = file.name;
  let finalMime = file.mimeType;

  if (exportTarget && file.mimeType.startsWith('application/vnd.google-apps.')) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(
      exportTarget.exportMime
    )}`;
    finalMime = exportTarget.exportMime;
    if (!finalName.toLowerCase().endsWith(`.${exportTarget.extension}`)) {
      finalName = `${finalName}.${exportTarget.extension}`;
    }
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    await parseErrorResponse(res, `Could not download "${file.name}" from Google Drive.`);
  }
  const blob = await res.blob();
  return new File([blob], finalName, { type: blob.type || finalMime || 'application/octet-stream' });
}

export interface GoogleDocPreview {
  title: string;
  text: string;
  wordCount: number;
  paragraphCount: number;
}

export async function fetchGoogleDocPreview(
  token: string,
  documentId: string
): Promise<GoogleDocPreview> {
  const res = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    await parseErrorResponse(res, 'Could not read this Google Doc.');
  }
  const data = (await res.json()) as {
    title?: string;
    body?: {
      content?: Array<{
        paragraph?: {
          elements?: Array<{ textRun?: { content?: string } }>;
        };
      }>;
    };
  };

  const paragraphs: string[] = [];
  for (const block of data.body?.content || []) {
    const runs = block.paragraph?.elements || [];
    const line = runs
      .map((r) => r.textRun?.content || '')
      .join('')
      .trim();
    if (line.length > 0) paragraphs.push(line);
  }
  const text = paragraphs.join('\n\n');
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return {
    title: data.title || 'Untitled Document',
    text,
    wordCount: words,
    paragraphCount: paragraphs.length,
  };
}

export interface GoogleSheetMetadata {
  title: string;
  sheetTitles: string[];
}

export async function fetchGoogleSheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<GoogleSheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties.title`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    await parseErrorResponse(res, 'Could not read Google Sheet metadata.');
  }
  const data = (await res.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const sheetTitles = (data.sheets || [])
    .map((s) => s.properties?.title || '')
    .filter((t) => t.length > 0);
  return {
    title: data.properties?.title || 'Untitled Spreadsheet',
    sheetTitles,
  };
}

export async function fetchGoogleSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  maxRows = 50
): Promise<string[][]> {
  const safeSheet = `'${sheetTitle.replace(/'/g, "''")}'`;
  const range = `${safeSheet}!A1:Z${maxRows}`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    await parseErrorResponse(res, `Could not read values from "${sheetTitle}".`);
  }
  const data = (await res.json()) as { values?: string[][] };
  return Array.isArray(data.values) ? data.values : [];
}

export interface GoogleSlidePreview {
  title: string;
  slides: Array<{ index: number; objectId: string; textLines: string[] }>;
}

export async function fetchGoogleSlidePreview(
  token: string,
  presentationId: string
): Promise<GoogleSlidePreview> {
  const res = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    await parseErrorResponse(res, 'Could not read this Google Slides presentation.');
  }
  const data = (await res.json()) as {
    title?: string;
    slides?: Array<{
      objectId?: string;
      pageElements?: Array<{
        shape?: {
          text?: {
            textElements?: Array<{ textRun?: { content?: string } }>;
          };
        };
      }>;
    }>;
  };

  const slides = (data.slides || []).map((slide, idx) => {
    const lines: string[] = [];
    for (const el of slide.pageElements || []) {
      const text = (el.shape?.text?.textElements || [])
        .map((te) => te.textRun?.content || '')
        .join('')
        .trim();
      if (text) lines.push(text);
    }
    return {
      index: idx + 1,
      objectId: slide.objectId || `slide-${idx + 1}`,
      textLines: lines,
    };
  });

  return {
    title: data.title || 'Untitled Presentation',
    slides,
  };
}

export interface UploadedDriveFile {
  id: string;
  name: string;
  webViewLink?: string;
}

export async function uploadFileToDrive(params: {
  token: string;
  blob: Blob;
  name: string;
  mimeType?: string;
}): Promise<UploadedDriveFile> {
  const { token, blob, name, mimeType } = params;
  const metadata = {
    name: name.trim() || 'AmchiPDF-file',
    mimeType: mimeType || blob.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  if (!res.ok) {
    await parseErrorResponse(res, 'Could not upload this file to Google Drive.');
  }
  return (await res.json()) as UploadedDriveFile;
}
