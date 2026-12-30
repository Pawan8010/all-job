import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Presentation,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from './FirebaseAuthContext';
import { GoogleDriveMark, GoogleIconMark } from './GoogleDrivePickerButton';
import { downloadBlob } from '../lib/files';
import {
  downloadDriveFileAsFile,
  fetchGoogleDocPreview,
  fetchGoogleSheetMetadata,
  fetchGoogleSheetValues,
  fetchGoogleSlidePreview,
  getDriveKindLabel,
  GOOGLE_MIME,
  listDriveFiles,
  uploadFileToDrive,
  WorkspaceApiError,
  type DriveFileFilter,
  type DriveFileItem,
  type GoogleDocPreview,
  type GoogleSlidePreview,
  type UploadedDriveFile,
} from '../lib/googleWorkspace';

interface GoogleWorkspacePageProps {
  onNavigate: (path: string) => void;
}

const FILTER_TABS: Array<{ id: DriveFileFilter; label: string }> = [
  { id: 'all', label: 'All Drive' },
  { id: 'docs', label: 'Google Docs' },
  { id: 'sheets', label: 'Google Sheets' },
  { id: 'slides', label: 'Google Slides' },
  { id: 'pdf', label: 'PDFs' },
  { id: 'images', label: 'Images' },
];

function formatBytes(raw?: string | number): string {
  const bytes = typeof raw === 'string' ? Number(raw) : raw || 0;
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function DriveKindBadge({ mimeType }: { mimeType: string }) {
  if (mimeType === GOOGLE_MIME.DOC || mimeType.includes('word')) {
    return (
      <span className="w-9 h-9 rounded-[10px] bg-[#1d4ed8]/12 text-[#1d4ed8] inline-flex items-center justify-center shrink-0">
        <FileText className="w-4 h-4" />
      </span>
    );
  }
  if (mimeType === GOOGLE_MIME.SHEET || mimeType.includes('spreadsheet') || mimeType === 'text/csv') {
    return (
      <span className="w-9 h-9 rounded-[10px] bg-[#15803d]/12 text-[#15803d] inline-flex items-center justify-center shrink-0">
        <FileSpreadsheet className="w-4 h-4" />
      </span>
    );
  }
  if (mimeType === GOOGLE_MIME.SLIDE || mimeType.includes('presentation')) {
    return (
      <span className="w-9 h-9 rounded-[10px] bg-[#c2410c]/12 text-[#c2410c] inline-flex items-center justify-center shrink-0">
        <Presentation className="w-4 h-4" />
      </span>
    );
  }
  if (mimeType.startsWith('image/')) {
    return (
      <span className="w-9 h-9 rounded-[10px] bg-[#7c3aed]/12 text-[#7c3aed] inline-flex items-center justify-center shrink-0">
        <ImageIcon className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="w-9 h-9 rounded-[10px] bg-[#c23824]/12 text-[#c23824] inline-flex items-center justify-center shrink-0">
      <FileText className="w-4 h-4" />
    </span>
  );
}

export function GoogleWorkspacePage({ onNavigate }: GoogleWorkspacePageProps) {
  const {
    user,
    authReady,
    authBusy,
    authError,
    workspaceToken,
    connectGoogleWorkspace,
    clearWorkspaceToken,
  } = useFirebaseAuth();

  const [filter, setFilter] = useState<DriveFileFilter>('all');
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = useState(false);

  const [selected, setSelected] = useState<DriveFileItem | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState<GoogleDocPreview | null>(null);
  const [sheetMeta, setSheetMeta] = useState<{ title: string; sheetTitles: string[] } | null>(null);
  const [activeSheetTab, setActiveSheetTab] = useState('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [slidePreview, setSlidePreview] = useState<GoogleSlidePreview | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);

  // Explicit upload confirmation flow (never auto-uploads or mutates Drive silently)
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [pendingUpload, setPendingUpload] = useState<{ file: File; name: string } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedResult, setUploadedResult] = useState<UploadedDriveFile | null>(null);

  const handleApiError = useCallback(
    (err: unknown, setter: (msg: string) => void) => {
      if (err instanceof WorkspaceApiError && err.isAuthExpired) {
        clearWorkspaceToken();
        setNeedsReconnect(true);
        setter(err.message);
      } else {
        setter(err instanceof Error ? err.message : 'Google Workspace request failed.');
      }
    },
    [clearWorkspaceToken]
  );

  const loadFiles = useCallback(
    async (token: string, nextFilter: DriveFileFilter, nextSearch: string) => {
      setLoadingList(true);
      setListError(null);
      setNeedsReconnect(false);
      try {
        const list = await listDriveFiles({
          token,
          filter: nextFilter,
          search: nextSearch,
          pageSize: 40,
        });
        setFiles(list);
      } catch (err) {
        handleApiError(err, setListError);
      } finally {
        setLoadingList(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    if (!workspaceToken) return;
    void loadFiles(workspaceToken, filter, search);
  }, [workspaceToken, filter, loadFiles]);

  const openFilePreview = useCallback(
    async (item: DriveFileItem) => {
      setSelected(item);
      setPreviewError(null);
      setDocPreview(null);
      setSheetMeta(null);
      setActiveSheetTab('');
      setSheetRows([]);
      setSlidePreview(null);
      setCopiedText(false);

      if (!workspaceToken) return;

      if (
        item.mimeType !== GOOGLE_MIME.DOC &&
        item.mimeType !== GOOGLE_MIME.SHEET &&
        item.mimeType !== GOOGLE_MIME.SLIDE
      ) {
        return;
      }

      setPreviewBusy(true);
      try {
        if (item.mimeType === GOOGLE_MIME.DOC) {
          const data = await fetchGoogleDocPreview(workspaceToken, item.id);
          setDocPreview(data);
        } else if (item.mimeType === GOOGLE_MIME.SHEET) {
          const meta = await fetchGoogleSheetMetadata(workspaceToken, item.id);
          setSheetMeta(meta);
          if (meta.sheetTitles.length > 0) {
            const firstTab = meta.sheetTitles[0];
            setActiveSheetTab(firstTab);
            const rows = await fetchGoogleSheetValues(workspaceToken, item.id, firstTab, 50);
            setSheetRows(rows);
          }
        } else if (item.mimeType === GOOGLE_MIME.SLIDE) {
          const data = await fetchGoogleSlidePreview(workspaceToken, item.id);
          setSlidePreview(data);
        }
      } catch (err) {
        handleApiError(err, setPreviewError);
      } finally {
        setPreviewBusy(false);
      }
    },
    [handleApiError, workspaceToken]
  );

  const handleSheetTabChange = async (tabName: string) => {
    if (!workspaceToken || !selected || selected.mimeType !== GOOGLE_MIME.SHEET) return;
    setActiveSheetTab(tabName);
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const rows = await fetchGoogleSheetValues(workspaceToken, selected.id, tabName, 50);
      setSheetRows(rows);
    } catch (err) {
      handleApiError(err, setPreviewError);
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleDownload = async (override?: { mime: string; ext: string }) => {
    if (!workspaceToken || !selected) return;
    setDownloadBusy(true);
    setPreviewError(null);
    try {
      const file = await downloadDriveFileAsFile(workspaceToken, selected, override);
      downloadBlob(file, file.name);
    } catch (err) {
      handleApiError(err, setPreviewError);
    } finally {
      setDownloadBusy(false);
    }
  };

  const handleCopyDocText = async () => {
    if (!docPreview?.text) return;
    try {
      await navigator.clipboard.writeText(docPreview.text);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handleConnect = async () => {
    setListError(null);
    const token = await connectGoogleWorkspace();
    if (token) {
      setNeedsReconnect(false);
      await loadFiles(token, filter, search);
    }
  };

  const handleConfirmUpload = async () => {
    if (!workspaceToken || !pendingUpload) return;
    setUploadBusy(true);
    setUploadError(null);
    try {
      const uploaded = await uploadFileToDrive({
        token: workspaceToken,
        blob: pendingUpload.file,
        name: pendingUpload.name.trim() || pendingUpload.file.name,
        mimeType: pendingUpload.file.type || 'application/octet-stream',
      });
      setUploadedResult(uploaded);
      setPendingUpload(null);
      await loadFiles(workspaceToken, filter, search);
    } catch (err) {
      handleApiError(err, setUploadError);
    } finally {
      setUploadBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-20 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent-text mx-auto" />
        <p className="text-[13.5px] text-ink-muted mt-3">Checking Google connection...</p>
      </div>
    );
  }

  return (
    <div className="w-full bg-canvas text-ink">
      {/* Compact Hero */}
      <section className="w-full bg-surface border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-11 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-subtle mb-2">
              <GoogleDriveMark className="w-4 h-4" />
              <span>Google Workspace Hub</span>
            </div>
            <h1 className="font-display text-[clamp(1.85rem,3.4vw,2.6rem)] font-bold tracking-[-0.03em] leading-[1.08] text-ink">
              Drive, Docs, Sheets &amp; Slides — live.
            </h1>
            <p className="text-[14.5px] text-ink-muted mt-2 leading-relaxed">
              Browse real Google Drive files, preview Docs, Sheets, and Slides, export to PDF or
              Office, and upload files back to Drive with explicit confirmation.
            </p>
          </div>

          {workspaceToken && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <input
                ref={uploadInputRef}
                type="file"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setUploadError(null);
                    setUploadedResult(null);
                    setPendingUpload({ file, name: file.name });
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-[10px] bg-accent hover:bg-accent-hover text-on-accent text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Save file to Drive</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearWorkspaceToken();
                  setFiles([]);
                  setSelected(null);
                  setDocPreview(null);
                  setSheetMeta(null);
                  setSlidePreview(null);
                }}
                className="min-h-[42px] px-3.5 rounded-[10px] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink-muted hover:text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Disconnect</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {!workspaceToken ? (
          <div className="max-w-2xl mx-auto bg-surface border border-line rounded-[18px] p-8 sm:p-10 text-center space-y-6">
            <div className="flex items-center justify-center gap-4">
              <span className="w-12 h-12 rounded-[14px] bg-surface-raised border border-line flex items-center justify-center">
                <GoogleDriveMark className="w-7 h-7" />
              </span>
              <span className="w-12 h-12 rounded-[14px] bg-[#1d4ed8]/10 text-[#1d4ed8] flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </span>
              <span className="w-12 h-12 rounded-[14px] bg-[#15803d]/10 text-[#15803d] flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6" />
              </span>
              <span className="w-12 h-12 rounded-[14px] bg-[#c2410c]/10 text-[#c2410c] flex items-center justify-center">
                <Presentation className="w-6 h-6" />
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-ink">
                {needsReconnect ? 'Your Google session expired' : 'Connect Google Workspace'}
              </h2>
              <p className="text-[14.5px] text-ink-muted max-w-lg mx-auto leading-relaxed">
                Sign in with Google to access your real Drive files, Docs, Sheets, and Slides.
                OAuth tokens stay strictly in memory for this tab and are never saved to storage.
              </p>
            </div>

            {(listError || authError) && (
              <div
                role="alert"
                className="max-w-lg mx-auto flex items-start gap-2.5 px-4 py-3 rounded-[10px] bg-bad/10 border border-bad/30 text-[13px] text-bad-text text-left"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{listError || authError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleConnect()}
              className="inline-flex items-center justify-center gap-3 min-h-[48px] px-6 rounded-[8px] bg-white text-[#1f1f1f] border border-[#dadce0] hover:bg-[#f8f9fa] font-medium text-[15px] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {authBusy ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#4285F4]" />
              ) : (
                <GoogleIconMark className="w-5 h-5" />
              )}
              <span>Sign in with Google</span>
            </button>

            <div className="pt-5 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              {[
                { title: 'Google Drive', desc: 'Browse, open & upload files' },
                { title: 'Google Docs', desc: 'Preview text & export PDF/DOCX' },
                { title: 'Google Sheets', desc: 'Inspect tabs & export XLSX/CSV' },
                { title: 'Google Slides', desc: 'Preview slides & export PDF/PPTX' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-3 rounded-[10px] bg-surface-raised border border-line"
                >
                  <p className="font-display text-[13px] font-bold text-ink">{item.title}</p>
                  <p className="text-[11.5px] text-ink-muted mt-0.5">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {uploadedResult && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[12px] bg-ok/10 border border-ok/30 text-[13.5px] text-ok-text">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Uploaded &ldquo;{uploadedResult.name}&rdquo; to Google Drive.</span>
                </span>
                <div className="flex items-center gap-3">
                  {uploadedResult.webViewLink && (
                    <a
                      href={uploadedResult.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline inline-flex items-center gap-1"
                    >
                      <span>Open in Drive</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label="Dismiss upload notice"
                    onClick={() => setUploadedResult(null)}
                    className="opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Search & Filter Toolbar */}
            <div className="bg-surface border border-line rounded-[14px] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadFiles(workspaceToken, filter, search);
                  }}
                  className="flex items-center gap-2 flex-1 max-w-xl"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search Drive by file name..."
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-[9px] bg-surface-raised border border-line text-[13.5px] text-ink placeholder:text-ink-subtle focus:border-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingList}
                    className="min-h-[40px] px-4 rounded-[9px] bg-surface-inverse text-surface text-[13px] font-semibold cursor-pointer"
                  >
                    Search
                  </button>
                  <button
                    type="button"
                    aria-label="Refresh files"
                    disabled={loadingList}
                    onClick={() => void loadFiles(workspaceToken, filter, search)}
                    className="w-[40px] h-[40px] rounded-[9px] border border-line bg-surface hover:bg-surface-raised inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                  </button>
                </form>

                {user?.email && (
                  <p className="text-[12.5px] text-ink-subtle truncate">
                    Connected as <span className="font-semibold text-ink">{user.email}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto amchi-scroll pb-0.5">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[34px] px-3 rounded-[8px] border text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      filter === tab.id
                        ? 'bg-surface-inverse text-surface border-surface-inverse'
                        : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-raised'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {listError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 px-4 py-3 rounded-[12px] bg-bad/10 border border-bad/30 text-[13px] text-bad-text"
              >
                <span className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{listError}</span>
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

            {/* Main Two-Column File List + Live Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 bg-surface border border-line rounded-[14px] overflow-hidden">
                <div className="px-4 py-3 border-b border-line bg-surface-raised/50 flex items-center justify-between">
                  <p className="text-[12.5px] font-bold text-ink">
                    Files ({files.length})
                  </p>
                  <span className="text-[11.5px] text-ink-subtle">Most recent</span>
                </div>

                {loadingList ? (
                  <div className="p-4 space-y-2.5">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-14 rounded-[10px] bg-surface-raised animate-pulse"
                      />
                    ))}
                  </div>
                ) : files.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="font-display text-[15px] font-bold text-ink">No files found</p>
                    <p className="text-[13px] text-ink-muted mt-1">
                      Nothing in this Google Drive view matches your filter.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[600px] overflow-y-auto amchi-scroll divide-y divide-line">
                    {files.map((item) => {
                      const active = selected?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void openFilePreview(item)}
                          className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-surface-raised ring-1 ring-inset ring-accent/40'
                              : 'hover:bg-surface-raised/60'
                          }`}
                        >
                          <DriveKindBadge mimeType={item.mimeType} />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-semibold text-ink truncate">
                              {item.name}
                            </p>
                            <p className="text-[11.5px] text-ink-subtle truncate">
                              {getDriveKindLabel(item.mimeType)}
                              {item.size ? ` · ${formatBytes(item.size)}` : ''}
                              {item.modifiedTime ? ` · ${formatDate(item.modifiedTime)}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 bg-surface border border-line rounded-[14px] overflow-hidden min-h-[380px] flex flex-col">
                {!selected ? (
                  <div className="flex-1 p-10 text-center flex flex-col items-center justify-center gap-2">
                    <GoogleDriveMark className="w-8 h-8 opacity-80" />
                    <p className="font-display text-[17px] font-bold text-ink mt-1">
                      Select a file to preview or export
                    </p>
                    <p className="text-[13.5px] text-ink-muted max-w-sm">
                      Google Docs show live text, Sheets show real tabs and rows, and Slides show
                      slide-by-slide outlines.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="px-5 py-4 border-b border-line bg-surface-raised/40 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <DriveKindBadge mimeType={selected.mimeType} />
                        <div className="min-w-0">
                          <h2 className="font-display text-[16px] font-bold text-ink break-words">
                            {selected.name}
                          </h2>
                          <p className="text-[12px] text-ink-subtle mt-0.5">
                            {getDriveKindLabel(selected.mimeType)}
                            {selected.size ? ` · ${formatBytes(selected.size)}` : ''}
                            {selected.modifiedTime ? ` · Updated ${formatDate(selected.modifiedTime)}` : ''}
                          </p>
                        </div>
                      </div>
                      {selected.webViewLink && (
                        <a
                          href={selected.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <span>Open in Drive</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    {/* Action Export Bar */}
                    <div className="px-5 py-3 border-b border-line flex flex-wrap items-center gap-2">
                      {selected.mimeType === GOOGLE_MIME.DOC && (
                        <>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() => void handleDownload({ mime: 'application/pdf', ext: 'pdf' })}
                            className="min-h-[34px] px-3 rounded-[8px] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export PDF</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() =>
                              void handleDownload({
                                mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                                ext: 'docx',
                              })
                            }
                            className="min-h-[34px] px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export DOCX</span>
                          </button>
                          {docPreview?.text && (
                            <button
                              type="button"
                              onClick={() => void handleCopyDocText()}
                              className="min-h-[34px] px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {copiedText ? <Check className="w-3.5 h-3.5 text-ok-text" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedText ? 'Copied' : 'Copy text'}</span>
                            </button>
                          )}
                        </>
                      )}

                      {selected.mimeType === GOOGLE_MIME.SHEET && (
                        <>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() =>
                              void handleDownload({
                                mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                ext: 'xlsx',
                              })
                            }
                            className="min-h-[34px] px-3 rounded-[8px] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export XLSX</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() => void handleDownload({ mime: 'text/csv', ext: 'csv' })}
                            className="min-h-[34px] px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export CSV</span>
                          </button>
                        </>
                      )}

                      {selected.mimeType === GOOGLE_MIME.SLIDE && (
                        <>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() => void handleDownload({ mime: 'application/pdf', ext: 'pdf' })}
                            className="min-h-[34px] px-3 rounded-[8px] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export PDF</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() =>
                              void handleDownload({
                                mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                                ext: 'pptx',
                              })
                            }
                            className="min-h-[34px] px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export PPTX</span>
                          </button>
                        </>
                      )}

                      {selected.mimeType !== GOOGLE_MIME.DOC &&
                        selected.mimeType !== GOOGLE_MIME.SHEET &&
                        selected.mimeType !== GOOGLE_MIME.SLIDE && (
                          <button
                            type="button"
                            disabled={downloadBusy}
                            onClick={() => void handleDownload()}
                            className="min-h-[34px] px-3 rounded-[8px] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadBusy ? 'Downloading...' : 'Download file'}</span>
                          </button>
                        )}
                    </div>

                    <div className="flex-1 p-5 overflow-y-auto max-h-[500px] amchi-scroll">
                      {previewError && (
                        <div
                          role="alert"
                          className="mb-4 flex items-start gap-2 px-3.5 py-2.5 rounded-[10px] bg-bad/10 border border-bad/30 text-[13px] text-bad-text"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{previewError}</span>
                        </div>
                      )}

                      {previewBusy && (
                        <div className="py-12 text-center">
                          <Loader2 className="w-5 h-5 animate-spin text-accent-text mx-auto" />
                          <p className="text-[13px] text-ink-muted mt-2">Loading live content...</p>
                        </div>
                      )}

                      {!previewBusy && docPreview && (
                        <div className="space-y-3">
                          <p className="text-[12px] font-medium text-ink-subtle tabular-nums">
                            {docPreview.wordCount.toLocaleString()} words · {docPreview.paragraphCount}{' '}
                            paragraphs
                          </p>
                          <div className="rounded-[10px] bg-surface-raised border border-line p-4 text-[13.5px] leading-relaxed text-ink whitespace-pre-wrap">
                            {docPreview.text || 'This document currently has no plain text content.'}
                          </div>
                        </div>
                      )}

                      {!previewBusy && sheetMeta && (
                        <div className="space-y-3">
                          {sheetMeta.sheetTitles.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                htmlFor="amchi-sheet-tab"
                                className="text-[12.5px] font-semibold text-ink-muted"
                              >
                                Tab:
                              </label>
                              <select
                                id="amchi-sheet-tab"
                                value={activeSheetTab}
                                onChange={(e) => void handleSheetTabChange(e.target.value)}
                                className="min-h-[34px] px-3 rounded-[8px] bg-surface-raised border border-line text-[13px] font-semibold text-ink"
                              >
                                {sheetMeta.sheetTitles.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {sheetRows.length === 0 ? (
                            <p className="text-[13.5px] text-ink-muted py-6">
                              This sheet tab is empty.
                            </p>
                          ) : (
                            <div className="overflow-x-auto rounded-[10px] border border-line">
                              <table className="w-full text-left border-collapse text-[12.5px]">
                                <tbody>
                                  {sheetRows.map((row, rIdx) => (
                                    <tr
                                      key={rIdx}
                                      className={
                                        rIdx === 0
                                          ? 'bg-surface-raised font-semibold text-ink border-b border-line'
                                          : 'border-b border-line last:border-b-0'
                                      }
                                    >
                                      {row.map((cell, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className="px-3 py-2 border-r border-line last:border-r-0 whitespace-nowrap max-w-[260px] truncate"
                                        >
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {!previewBusy && slidePreview && (
                        <div className="space-y-3">
                          <p className="text-[12px] font-medium text-ink-subtle tabular-nums">
                            {slidePreview.slides.length}{' '}
                            {slidePreview.slides.length === 1 ? 'slide' : 'slides'}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {slidePreview.slides.map((slide) => (
                              <div
                                key={slide.objectId}
                                className="rounded-[10px] border border-line bg-surface-raised p-3.5 space-y-1.5"
                              >
                                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                                  Slide {slide.index}
                                </p>
                                {slide.textLines.length === 0 ? (
                                  <p className="text-[12.5px] text-ink-subtle italic">
                                    No text elements
                                  </p>
                                ) : (
                                  slide.textLines.slice(0, 6).map((line, idx) => (
                                    <p
                                      key={idx}
                                      className={
                                        idx === 0
                                          ? 'text-[13px] font-bold text-ink line-clamp-2'
                                          : 'text-[12px] text-ink-muted line-clamp-2'
                                      }
                                    >
                                      {line}
                                    </p>
                                  ))
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {!previewBusy &&
                        !docPreview &&
                        !sheetMeta &&
                        !slidePreview &&
                        !previewError && (
                          <div className="space-y-4">
                            <p className="text-[13.5px] text-ink-muted">
                              Download this file directly or open it inside any Amchi tool using the
                              &ldquo;Open from Google Drive&rdquo; button on the upload screen.
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate(
                                    selected.mimeType.startsWith('image/')
                                      ? '/image-resizer'
                                      : '/edit-pdf'
                                  )
                                }
                                className="min-h-[36px] px-3.5 rounded-[9px] border border-line bg-surface-raised hover:border-line-strong text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>
                                  {selected.mimeType.startsWith('image/')
                                    ? 'Open Image Studio'
                                    : 'Open PDF Editor'}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal before uploading to Google Drive */}
      {pendingUpload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !uploadBusy) setPendingUpload(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Google Drive upload"
            className="w-full max-w-md rounded-[16px] bg-surface border border-line shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GoogleDriveMark className="w-5 h-5 shrink-0" />
                <h2 className="font-display text-[17px] font-bold text-ink">
                  Upload to Google Drive?
                </h2>
              </div>
              <button
                type="button"
                disabled={uploadBusy}
                aria-label="Cancel upload"
                onClick={() => setPendingUpload(null)}
                className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13.5px] text-ink-muted leading-relaxed">
              This will save a copy of your file to your Google Drive using your connected account.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="amchi-drive-upload-name"
                className="block text-[12px] font-semibold text-ink-muted"
              >
                File name in Drive
              </label>
              <input
                id="amchi-drive-upload-name"
                type="text"
                value={pendingUpload.name}
                disabled={uploadBusy}
                onChange={(e) =>
                  setPendingUpload((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
                className="w-full min-h-[40px] px-3 rounded-[9px] bg-surface-raised border border-line text-[13.5px] text-ink focus:border-accent"
              />
              <p className="text-[11.5px] text-ink-subtle">
                Size: {formatBytes(pendingUpload.file.size) || 'Unknown'} · Type:{' '}
                {pendingUpload.file.type || 'application/octet-stream'}
              </p>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2 px-3 py-2.5 rounded-[9px] bg-bad/10 border border-bad/30 text-[12.5px] text-bad-text"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => setPendingUpload(null)}
                className="min-h-[40px] px-4 rounded-[9px] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => void handleConfirmUpload()}
                className="min-h-[40px] px-4 rounded-[9px] bg-accent hover:bg-accent-hover text-on-accent text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {uploadBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{uploadBusy ? 'Uploading...' : 'Confirm upload'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
