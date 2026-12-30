import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Presentation,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from './FirebaseAuthContext';
import {
  getDriveKindLabel,
  GOOGLE_MIME,
  listDriveFiles,
  downloadDriveFileAsFile,
  WorkspaceApiError,
  type DriveFileFilter,
  type DriveFileItem,
} from '../lib/googleWorkspace';

interface GoogleDrivePickerButtonProps {
  accept: string;
  disabled?: boolean;
  compact?: boolean;
  onPickFile: (file: File) => void;
}

export function GoogleDriveMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 87.3 78" className={className} aria-hidden="true">
      <path
        d="M6.6 66.85 10.45 73.5c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5z"
        fill="#0066da"
      />
      <path
        d="M43.65 25 29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5C.4 49.9 0 51.45 0 53h27.5z"
        fill="#00ac47"
      />
      <path
        d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75L86.1 57.5c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5z"
        fill="#ea4335"
      />
      <path
        d="M43.65 25 57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z"
        fill="#00832d"
      />
      <path
        d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
        fill="#2684fc"
      />
      <path
        d="M73.4 26.5 60.7 4.5c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z"
        fill="#ffba00"
      />
    </svg>
  );
}

export function GoogleIconMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function inferDriveFilter(accept: string): DriveFileFilter {
  const lower = accept.toLowerCase();
  if (lower.includes('pdf') && !lower.includes('image')) return 'pdf';
  if (lower.includes('image') || lower.includes('.png') || lower.includes('.jpg') || lower.includes('.webp')) {
    return 'images';
  }
  if (lower.includes('.docx') || lower.includes('word')) return 'docs';
  if (lower.includes('.xlsx') || lower.includes('.csv') || lower.includes('spreadsheet')) return 'sheets';
  if (lower.includes('.pptx') || lower.includes('presentation')) return 'slides';
  return 'all';
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === GOOGLE_MIME.SHEET || mimeType.includes('spreadsheet') || mimeType === 'text/csv') {
    return <FileSpreadsheet className="w-4 h-4 text-[#15803d] shrink-0" />;
  }
  if (mimeType === GOOGLE_MIME.SLIDE || mimeType.includes('presentation')) {
    return <Presentation className="w-4 h-4 text-[#c2410c] shrink-0" />;
  }
  if (mimeType.startsWith('image/')) {
    return <ImageIcon className="w-4 h-4 text-[#7c3aed] shrink-0" />;
  }
  if (mimeType === GOOGLE_MIME.DOC || mimeType.includes('word')) {
    return <FileText className="w-4 h-4 text-[#1d4ed8] shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-[#c23824] shrink-0" />;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const FILTER_OPTIONS: Array<{ id: DriveFileFilter; label: string }> = [
  { id: 'all', label: 'All Drive' },
  { id: 'pdf', label: 'PDF' },
  { id: 'docs', label: 'Docs' },
  { id: 'sheets', label: 'Sheets' },
  { id: 'slides', label: 'Slides' },
  { id: 'images', label: 'Images' },
];

export function GoogleDrivePickerButton({
  accept,
  disabled = false,
  compact = false,
  onPickFile,
}: GoogleDrivePickerButtonProps) {
  const { workspaceToken, connectGoogleWorkspace, clearWorkspaceToken, authBusy, authError } =
    useFirebaseAuth();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<DriveFileFilter>(() => inferDriveFilter(accept));
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = useState(false);

  const loadFiles = useCallback(
    async (token: string, activeFilter: DriveFileFilter, activeSearch: string) => {
      setLoading(true);
      setError(null);
      setNeedsReconnect(false);
      try {
        const list = await listDriveFiles({
          token,
          filter: activeFilter,
          search: activeSearch,
          pageSize: 30,
        });
        setFiles(list);
      } catch (err) {
        if (err instanceof WorkspaceApiError && err.isAuthExpired) {
          clearWorkspaceToken();
          setNeedsReconnect(true);
          setError(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Could not load files from Google Drive.');
        }
      } finally {
        setLoading(false);
      }
    },
    [clearWorkspaceToken]
  );

  useEffect(() => {
    if (!open || !workspaceToken) return;
    void loadFiles(workspaceToken, filter, search);
  }, [open, workspaceToken, filter, loadFiles]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    setFilter(inferDriveFilter(accept));
    setError(null);
    setOpen(true);
  };

  const handleConnect = async () => {
    setError(null);
    const token = await connectGoogleWorkspace();
    if (token) {
      setNeedsReconnect(false);
      await loadFiles(token, filter, search);
    }
  };

  const handleSelectFile = async (item: DriveFileItem) => {
    if (!workspaceToken) return;
    setDownloadingId(item.id);
    setError(null);
    try {
      const file = await downloadDriveFileAsFile(workspaceToken, item);
      onPickFile(file);
      setOpen(false);
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.isAuthExpired) {
        clearWorkspaceToken();
        setNeedsReconnect(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not open this Drive file.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={
          compact
            ? 'inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 text-[13px] font-medium text-ink bg-surface border border-line hover:border-line-strong rounded-[9px] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center justify-center gap-2 min-h-[36px] px-3.5 rounded-[9px] text-[13px] font-semibold text-ink-muted hover:text-ink bg-surface border border-line hover:border-line-strong hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs whitespace-nowrap'
        }
      >
        <GoogleDriveMark className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Drive' : 'Open from Google Drive'}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Open file from Google Drive"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-[16px] bg-surface border border-line shadow-xl overflow-hidden text-left"
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <GoogleDriveMark className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-[16px] font-bold text-ink truncate">
                    Open from Google Drive
                  </h2>
                  <p className="text-[12px] text-ink-subtle truncate">
                    Google Docs &amp; Slides export as PDF · Sheets export as Excel
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Google Drive picker"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!workspaceToken ? (
              <div className="p-8 text-center flex flex-col items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-surface-raised border border-line flex items-center justify-center">
                  <GoogleDriveMark className="w-8 h-8" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <p className="font-display text-[17px] font-bold text-ink">
                    {needsReconnect ? 'Reconnect Google Drive' : 'Connect your Google Drive'}
                  </p>
                  <p className="text-[13.5px] text-ink-muted leading-relaxed">
                    Sign in with Google to browse your real Drive files, Docs, Sheets, and Slides.
                    Access tokens stay strictly in memory for this session.
                  </p>
                </div>

                {(error || authError) && (
                  <div
                    role="alert"
                    className="w-full max-w-md flex items-start gap-2 px-3.5 py-2.5 rounded-[10px] bg-bad/10 border border-bad/30 text-[12.5px] text-bad-text text-left"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error || authError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleConnect()}
                  className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-5 rounded-[8px] bg-white text-[#1f1f1f] border border-[#dadce0] hover:bg-[#f8f9fa] font-medium text-[14px] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                  ) : (
                    <GoogleIconMark className="w-4 h-4" />
                  )}
                  <span>Sign in with Google</span>
                </button>
              </div>
            ) : (
              <>
                <div className="px-5 py-3 border-b border-line space-y-2.5 bg-surface-raised/40">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void loadFiles(workspaceToken, filter, search);
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search your Drive files..."
                        className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-surface border border-line text-[13.5px] text-ink placeholder:text-ink-subtle focus:border-accent"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[38px] px-3.5 rounded-[9px] bg-surface border border-line hover:border-line-strong text-[13px] font-semibold text-ink cursor-pointer"
                    >
                      Search
                    </button>
                    <button
                      type="button"
                      aria-label="Refresh Drive files"
                      disabled={loading}
                      onClick={() => void loadFiles(workspaceToken, filter, search)}
                      className="w-[38px] h-[38px] rounded-[9px] bg-surface border border-line hover:border-line-strong inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                  </form>

                  <div className="flex items-center gap-1.5 overflow-x-auto amchi-scroll pb-0.5">
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFilter(opt.id)}
                        className={`min-h-[30px] px-2.5 rounded-[7px] text-[12px] font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                          filter === opt.id
                            ? 'bg-surface-inverse text-surface border-surface-inverse'
                            : 'bg-surface border-line text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto amchi-scroll p-3">
                  {error && (
                    <div
                      role="alert"
                      className="mb-3 flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-[10px] bg-bad/10 border border-bad/30 text-[12.5px] text-bad-text"
                    >
                      <span className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadFiles(workspaceToken, filter, search)}
                        className="font-semibold underline shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {loading ? (
                    <div className="space-y-2 p-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-12 rounded-[10px] bg-surface-raised animate-pulse"
                        />
                      ))}
                    </div>
                  ) : files.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="font-display text-[15px] font-bold text-ink">No matching files found</p>
                      <p className="text-[13px] text-ink-muted mt-1">
                        Try switching to &ldquo;All Drive&rdquo; or clearing your search.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-line">
                      {files.map((item) => {
                        const busy = downloadingId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={downloadingId !== null}
                            onClick={() => void handleSelectFile(item)}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-surface-raised rounded-[8px] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <FileTypeIcon mimeType={item.mimeType} />
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-semibold text-ink truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11.5px] text-ink-subtle truncate">
                                  {getDriveKindLabel(item.mimeType)}
                                  {item.modifiedTime ? ` · ${formatShortDate(item.modifiedTime)}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-[12px] font-semibold text-accent-text inline-flex items-center gap-1.5">
                              {busy ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Opening...</span>
                                </>
                              ) : (
                                <span>Open</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
