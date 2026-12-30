import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  FileUp,
  FolderKanban,
  GraduationCap,
  ImagePlus,
  Languages,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { ToolIconBadge } from '../ToolIconBadge';
import { downloadBlob, formatBytes, sanitizeClientFilename } from '../../lib/files';
import { buildTemplateResumePdf } from '../../lib/globalPdfBuilders';
import {
  composeContactLine,
  evaluateAtsReadiness,
  RESUME_ACCENTS,
  RESUME_FONTS,
  RESUME_STARTER_PROFILES,
  RESUME_TEMPLATES,
  SUMMARY_STARTERS,
  type ExtendedResumeData,
  type ResumeFontId,
  type ResumeTemplateId,
} from '../../lib/resumeTemplates';
import type { DocPageSize } from '../../lib/trendingEngine';

const DRAFT_KEY = 'amchipdf_resume_draft_v2';

type EditorTab = 'personal' | 'experience' | 'education' | 'projects' | 'skills' | 'extras';

function TemplateMiniPreview({
  templateId,
  accentHex,
}: {
  templateId: ResumeTemplateId;
  accentHex: string;
}) {
  if (templateId === 'executive-sidebar') {
    return (
      <div className="w-full h-[92px] rounded-[6px] border border-line bg-white overflow-hidden flex">
        <div className="w-[34%] h-full bg-[#1e2432] p-2 flex flex-col gap-1.5">
          <div className="w-5 h-5 rounded-full bg-white/30 mx-auto" />
          <div className="h-1 w-full rounded bg-white/40" />
          <div className="h-1 w-4/5 rounded bg-white/25" />
          <div className="mt-1 h-1 w-full rounded" style={{ backgroundColor: accentHex }} />
          <div className="h-1 w-3/4 rounded bg-white/25" />
          <div className="h-1 w-4/5 rounded bg-white/25" />
        </div>
        <div className="flex-1 p-2 flex flex-col gap-1.5">
          <div className="h-2.5 w-3/4 rounded bg-[#1f2937]" />
          <div className="h-1.5 w-1/2 rounded" style={{ backgroundColor: accentHex }} />
          <div className="h-px w-full bg-gray-200 my-0.5" />
          <div className="h-1 w-full rounded bg-gray-200" />
          <div className="h-1 w-5/6 rounded bg-gray-200" />
          <div className="h-1 w-2/3 rounded bg-gray-300 mt-1" />
          <div className="h-1 w-full rounded bg-gray-200" />
        </div>
      </div>
    );
  }

  if (templateId === 'creative-bold') {
    return (
      <div className="w-full h-[92px] rounded-[6px] border border-line bg-white overflow-hidden flex flex-col">
        <div className="h-[34px] w-full bg-[#1c202c] px-2.5 flex flex-col justify-center gap-1" style={{ borderBottom: `3px solid ${accentHex}` }}>
          <div className="h-2 w-2/3 rounded bg-white" />
          <div className="h-1 w-2/5 rounded bg-white/60" />
        </div>
        <div className="p-2 flex flex-col gap-1.5 flex-1">
          <div className="h-1 w-full rounded bg-gray-200" />
          <div className="h-1 w-4/5 rounded bg-gray-200" />
          <div className="flex gap-1 mt-1">
            <div className="h-2.5 w-8 rounded-full" style={{ backgroundColor: `${accentHex}22` }} />
            <div className="h-2.5 w-10 rounded-full" style={{ backgroundColor: `${accentHex}22` }} />
            <div className="h-2.5 w-7 rounded-full" style={{ backgroundColor: `${accentHex}22` }} />
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'minimal-nordic') {
    return (
      <div className="w-full h-[92px] rounded-[6px] border border-line bg-white p-2.5 flex flex-col items-center gap-1.5">
        <div className="h-2.5 w-1/2 rounded bg-[#1f2937]" />
        <div className="h-1.5 w-1/3 rounded" style={{ backgroundColor: accentHex }} />
        <div className="h-px w-full bg-gray-300 my-0.5" />
        <div className="w-full space-y-1">
          <div className="h-1 w-full rounded bg-gray-200" />
          <div className="h-1 w-5/6 rounded bg-gray-200" />
          <div className="h-1 w-3/4 rounded bg-gray-200 mt-1" />
          <div className="h-1 w-full rounded bg-gray-200" />
        </div>
      </div>
    );
  }

  if (templateId === 'tech-developer') {
    return (
      <div className="w-full h-[92px] rounded-[6px] border border-line bg-white p-2 flex flex-col gap-1.5">
        <div className="flex justify-between items-start">
          <div className="space-y-1 w-2/3">
            <div className="h-2.5 w-full rounded bg-[#111827]" />
            <div className="h-1 w-2/3 rounded" style={{ backgroundColor: accentHex }} />
          </div>
          <div className="w-5 h-5 rounded border border-gray-200 bg-gray-100" />
        </div>
        <div className="h-3 w-full rounded px-1 flex items-center" style={{ backgroundColor: `${accentHex}18` }}>
          <div className="h-1 w-1/3 rounded" style={{ backgroundColor: accentHex }} />
        </div>
        <div className="grid grid-cols-2 gap-1">
          <div className="h-5 rounded bg-gray-100 border border-gray-200" />
          <div className="h-5 rounded bg-gray-100 border border-gray-200" />
        </div>
      </div>
    );
  }

  // modern-accent & classic-ats
  return (
    <div className="w-full h-[92px] rounded-[6px] border border-line bg-white overflow-hidden flex flex-col">
      {templateId === 'modern-accent' && <div className="h-2 w-full" style={{ backgroundColor: accentHex }} />}
      <div className="p-2 flex flex-col gap-1.5 flex-1">
        <div className="h-2.5 w-3/5 rounded bg-[#1f2937]" />
        <div className="h-1.5 w-2/5 rounded" style={{ backgroundColor: accentHex }} />
        <div className="h-0.5 w-full" style={{ backgroundColor: templateId === 'classic-ats' ? accentHex : '#e5e7eb' }} />
        <div className="h-1 w-full rounded bg-gray-200" />
        <div className="h-1 w-5/6 rounded bg-gray-200" />
        <div className="h-1 w-1/3 rounded bg-gray-400 mt-1" />
        <div className="h-1 w-full rounded bg-gray-200" />
      </div>
    </div>
  );
}

export function ResumeBuilderWorkspace() {
  const [data, setData] = useState<ExtendedResumeData>(() => {
    try {
      const saved = window.localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ExtendedResumeData>;
        if (parsed && typeof parsed.fullName === 'string' && parsed.templateId) {
          return { ...RESUME_STARTER_PROFILES.pm.data, ...parsed };
        }
      }
    } catch {
      // ignore corrupted drafts
    }
    return RESUME_STARTER_PROFILES.pm.data;
  });

  const [tab, setTab] = useState<EditorTab>('personal');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [showAts, setShowAts] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  const ats = useMemo(() => evaluateAtsReadiness(data), [data]);
  const contactLine = useMemo(() => composeContactLine(data), [data]);
  const activeFontClass = RESUME_FONTS.find((f) => f.id === data.fontId)?.cssClass || 'font-sans';
  const skillTags = useMemo(
    () => data.skills.split(',').map((s) => s.trim()).filter(Boolean),
    [data.skills]
  );

  const handleDownloadPdf = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await buildTemplateResumePdf(data);
      const out = sanitizeClientFilename(`${data.fullName || 'resume'}-${data.templateId}`, 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), out);
      setStatus(`Downloaded ${out} (${formatBytes(bytes.byteLength)})`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const out = sanitizeClientFilename(`${data.fullName || 'resume'}-backup`, 'json');
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), out);
    setStatus(`Saved backup ${out}`);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ExtendedResumeData>;
        if (!parsed || typeof parsed !== 'object') return;
        setData({ ...RESUME_STARTER_PROFILES.blank.data, ...parsed });
        setStatus(`Loaded CV backup from ${file.name}`);
      } catch {
        setStatus('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handlePhotoUpload = (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setStatus('Please upload a PNG or JPG photo for PDF compatibility.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setData((prev) => ({ ...prev, photoDataUrl: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  };

  const moveExp = (idx: number, dir: -1 | 1) => {
    setData((prev) => {
      const next = [...prev.experience];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, experience: next };
    });
  };

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-7 sm:py-9">
      {/* Header */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4" data-no-print="true">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <ToolIconBadge toolId="resume-builder" product="word" size="lg" />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink-muted">
              Browser studio · 6 professional templates · Free watermark-free PDF
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-0.5 break-words">
              Resume &amp; CV Builder
            </h1>
            <p className="text-[15px] text-ink-muted mt-1 max-w-2xl">
              Choose from 6 ATS-friendly &amp; modern CV templates, fill your details across every section, check your live ATS score, and download as PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAts((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className={`w-4 h-4 ${ats.score >= 80 ? 'text-ok-text' : 'text-[var(--icon-amber)]'}`} />
            <span>ATS Score: {ats.score}%</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[40px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Backup
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="min-h-[40px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" /> Load
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.[0]) handleImportJson(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Expandable ATS Checklist */}
      {showAts && (
        <div className="mb-5 bg-surface border border-line rounded-[var(--radius-xs)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-no-print="true">
          {ats.checks.map((c) => (
            <div key={c.label} className="flex items-start gap-2.5 text-[13px]">
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${c.pass ? 'text-ok-text' : 'text-ink-subtle'}`} />
              <div>
                <p className={`font-semibold ${c.pass ? 'text-ink' : 'text-ink-muted'}`}>{c.label}</p>
                {!c.pass && <p className="text-[12px] text-ink-subtle">{c.tip}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Visual Template Gallery — All 6 Templates Visible */}
      <div className="mb-5 bg-surface border border-line rounded-[var(--radius-xs)] p-4 sm:p-5" data-no-print="true">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div>
            <h2 className="font-display text-[16px] font-bold text-ink">1. Choose Your Resume / CV Template</h2>
            <p className="text-[12.5px] text-ink-subtle">Switch anytime — your entered details stay intact across all 6 templates.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold text-ink-muted">Starter samples:</span>
            {Object.entries(RESUME_STARTER_PROFILES).map(([key, profile]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setData(profile.data);
                  setStatus(`Loaded ${profile.label} sample profile.`);
                }}
                className="min-h-[30px] px-3 rounded-[var(--radius-sm)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-medium text-ink cursor-pointer transition-colors"
              >
                {profile.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {RESUME_TEMPLATES.map((tpl) => {
            const active = data.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                onClick={() => setData((prev) => ({ ...prev, templateId: tpl.id }))}
                className={`text-left p-2.5 rounded-[var(--radius-xs)] border transition-all cursor-pointer flex flex-col gap-2 ${
                  active
                    ? 'border-accent ring-2 ring-accent/20 bg-surface-raised'
                    : 'border-line bg-surface hover:border-line-strong hover:shadow-sm'
                }`}
              >
                <TemplateMiniPreview templateId={tpl.id} accentHex={data.accentHex} />
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-[13px] font-bold text-ink truncate">{tpl.name}</span>
                  </div>
                  <p className="text-[11px] text-ink-subtle line-clamp-1">{tpl.atsRating}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Style Controls: Accent Color, Font, Page Size */}
        <div className="mt-4 pt-3.5 border-t border-line flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold text-ink-muted mr-1">Accent:</span>
            {RESUME_ACCENTS.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-label={`Set accent color to ${c.name}`}
                aria-pressed={data.accentHex === c.hex}
                onClick={() => setData((prev) => ({ ...prev, accentHex: c.hex }))}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  data.accentHex === c.hex ? 'ring-2 ring-offset-2 ring-ink scale-110' : 'hover:scale-110'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
              <span>Font:</span>
              <select
                value={data.fontId}
                onChange={(e) => setData((prev) => ({ ...prev, fontId: e.target.value as ResumeFontId }))}
                className="min-h-[34px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink font-medium"
              >
                {RESUME_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
              <span>Page:</span>
              <select
                value={data.pageSize}
                onChange={(e) => setData((prev) => ({ ...prev, pageSize: e.target.value as DocPageSize }))}
                className="min-h-[34px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink font-medium"
              >
                <option value="a4">A4 (International)</option>
                <option value="letter">US Letter</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Tabbed Editor + Live Full Template Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form Editor */}
        <div className="xl:col-span-6 bg-surface border border-line rounded-[var(--radius-xs)] overflow-hidden" data-no-print="true">
          <div className="flex flex-wrap border-b border-line bg-surface-raised/60 px-2 pt-2 gap-1">
            {(
              [
                ['personal', 'Personal', User],
                ['experience', 'Experience', Briefcase],
                ['education', 'Education', GraduationCap],
                ['projects', 'Projects', FolderKanban],
                ['skills', 'Skills', Wrench],
                ['extras', 'More', Award],
              ] as Array<[EditorTab, string, typeof User]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[40px] px-3 rounded-t-[8px] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === id
                    ? 'bg-surface text-accent-text border-t border-x border-line -mb-px'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-5 space-y-4">
            {tab === 'personal' && (
              <>
                <div className="flex flex-wrap items-center gap-4 pb-3 border-b border-line">
                  <div className="w-16 h-16 rounded-full border border-line bg-surface-raised overflow-hidden flex items-center justify-center shrink-0">
                    {data.photoDataUrl ? (
                      <img src={data.photoDataUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-6 h-6 text-ink-subtle" />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[34px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" /> Upload Photo (Optional)
                      </button>
                      {data.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setData((prev) => ({ ...prev, photoDataUrl: undefined }))}
                          className="min-h-[34px] px-2.5 rounded-[var(--radius-xs)] text-[12.5px] font-medium text-bad-text hover:bg-[var(--icon-rose-soft)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11.5px] text-ink-subtle">PNG or JPG recommended. Tip: skip photo for strict US/UK ATS applications.</p>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      onChange={(e) => {
                        if (e.target.files?.[0]) handlePhotoUpload(e.target.files[0]);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">Full Name</label>
                    <input
                      type="text"
                      value={data.fullName}
                      onChange={(e) => setData({ ...data, fullName: e.target.value })}
                      placeholder="e.g. Maya Patel"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">Target Role / Headline</label>
                    <input
                      type="text"
                      value={data.headline}
                      onChange={(e) => setData({ ...data, headline: e.target.value })}
                      placeholder="e.g. Senior Product Manager"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">Email</label>
                    <input
                      type="email"
                      value={data.email}
                      onChange={(e) => setData({ ...data, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">Phone</label>
                    <input
                      type="tel"
                      value={data.phone}
                      onChange={(e) => setData({ ...data, phone: e.target.value })}
                      placeholder="+44 20 7946 0000"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">City, Country</label>
                    <input
                      type="text"
                      value={data.location}
                      onChange={(e) => setData({ ...data, location: e.target.value })}
                      placeholder="London, UK"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-ink-muted mb-1">LinkedIn URL</label>
                    <input
                      type="text"
                      value={data.linkedin}
                      onChange={(e) => setData({ ...data, linkedin: e.target.value })}
                      placeholder="linkedin.com/in/username"
                      className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Portfolio / GitHub / Website</label>
                  <input
                    type="text"
                    value={data.website}
                    onChange={(e) => setData({ ...data, website: e.target.value })}
                    placeholder="github.com/username"
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label className="text-[12px] font-semibold text-ink-muted">Professional Summary</label>
                    <div className="flex flex-wrap gap-1.5">
                      {SUMMARY_STARTERS.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => setData((prev) => ({ ...prev, summary: s.text }))}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-[var(--radius-sm)] border border-line bg-surface-raised hover:border-line-strong text-ink-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-2.5 h-2.5" /> {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={data.summary}
                    onChange={(e) => setData({ ...data, summary: e.target.value })}
                    placeholder="Write 2–4 crisp lines highlighting your experience, core skills, and key impact..."
                    className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] leading-relaxed text-ink"
                  />
                </div>
              </>
            )}

            {tab === 'experience' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-ink-muted">List roles from newest to oldest. Put one bullet achievement per line.</p>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        experience: [
                          ...prev.experience,
                          { role: '', company: '', location: '', period: '', bullets: '' },
                        ],
                      }))
                    }
                    className="min-h-[34px] px-3 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Role
                  </button>
                </div>

                {data.experience.map((exp, idx) => (
                  <div key={idx} className="p-4 rounded-[var(--radius-xs)] border border-line bg-surface-raised/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold uppercase tracking-wider text-ink-subtle">
                        Role #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Move role up"
                          disabled={idx === 0}
                          onClick={() => moveExp(idx, -1)}
                          className="w-7 h-7 rounded inline-flex items-center justify-center text-ink-muted hover:bg-surface disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move role down"
                          disabled={idx === data.experience.length - 1}
                          onClick={() => moveExp(idx, 1)}
                          className="w-7 h-7 rounded inline-flex items-center justify-center text-ink-muted hover:bg-surface disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Remove role"
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              experience: prev.experience.filter((_, i) => i !== idx),
                            }))
                          }
                          className="w-7 h-7 rounded inline-flex items-center justify-center text-bad-text hover:bg-[var(--icon-rose-soft)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Job Title"
                        value={exp.role}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            experience: prev.experience.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink font-medium"
                      />
                      <input
                        type="text"
                        placeholder="Company"
                        value={exp.company}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            experience: prev.experience.map((x, i) => (i === idx ? { ...x, company: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                      <input
                        type="text"
                        placeholder="Location (e.g. Remote / London)"
                        value={exp.location || ''}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            experience: prev.experience.map((x, i) => (i === idx ? { ...x, location: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                      <input
                        type="text"
                        placeholder="Dates (e.g. 2023 – Present)"
                        value={exp.period}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            experience: prev.experience.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                    </div>
                    <textarea
                      rows={4}
                      placeholder="One measurable achievement per line (e.g. Increased conversion by 28%)..."
                      value={exp.bullets}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          experience: prev.experience.map((x, i) => (i === idx ? { ...x, bullets: e.target.value } : x)),
                        }))
                      }
                      className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] leading-relaxed text-ink"
                    />
                  </div>
                ))}
              </div>
            )}

            {tab === 'education' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-ink-muted">Add degrees, diplomas, or bootcamps.</p>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        education: [...prev.education, { degree: '', school: '', year: '', details: '' }],
                      }))
                    }
                    className="min-h-[34px] px-3 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Education
                  </button>
                </div>

                {data.education.map((ed, idx) => (
                  <div key={idx} className="p-4 rounded-[var(--radius-xs)] border border-line bg-surface-raised/40 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Degree (e.g. B.Sc. Computer Science)"
                        value={ed.degree}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            education: prev.education.map((x, i) => (i === idx ? { ...x, degree: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink font-medium"
                      />
                      <input
                        type="text"
                        placeholder="University / School"
                        value={ed.school}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            education: prev.education.map((x, i) => (i === idx ? { ...x, school: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                      <input
                        type="text"
                        placeholder="Year (e.g. 2024)"
                        value={ed.year}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            education: prev.education.map((x, i) => (i === idx ? { ...x, year: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Honors / GPA (optional)"
                          value={ed.details || ''}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.map((x, i) => (i === idx ? { ...x, details: e.target.value } : x)),
                            }))
                          }
                          className="flex-1 min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                        />
                        <button
                          type="button"
                          aria-label="Remove education"
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              education: prev.education.filter((_, i) => i !== idx),
                            }))
                          }
                          className="w-9 h-[38px] rounded-[var(--radius-xs)] inline-flex items-center justify-center text-bad-text hover:bg-[var(--icon-rose-soft)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'projects' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-ink-muted">Showcase portfolio projects, open-source work, or case studies.</p>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        projects: [...prev.projects, { name: '', tech: '', link: '', description: '' }],
                      }))
                    }
                    className="min-h-[34px] px-3 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Project
                  </button>
                </div>

                {data.projects.length === 0 && (
                  <p className="text-[13px] text-ink-subtle py-4 text-center border border-dashed border-line rounded-[var(--radius-xs)]">
                    No projects added yet. Click “Add Project” to highlight key work.
                  </p>
                )}

                {data.projects.map((proj, idx) => (
                  <div key={idx} className="p-4 rounded-[var(--radius-xs)] border border-line bg-surface-raised/40 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Project Name"
                        value={proj.name}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            projects: prev.projects.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink font-medium"
                      />
                      <input
                        type="text"
                        placeholder="Tools / Tech Stack"
                        value={proj.tech}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            projects: prev.projects.map((x, i) => (i === idx ? { ...x, tech: e.target.value } : x)),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Link (optional)"
                        value={proj.link || ''}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            projects: prev.projects.map((x, i) => (i === idx ? { ...x, link: e.target.value } : x)),
                          }))
                        }
                        className="flex-1 min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                      />
                      <button
                        type="button"
                        aria-label="Remove project"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            projects: prev.projects.filter((_, i) => i !== idx),
                          }))
                        }
                        className="w-9 h-[38px] rounded-[var(--radius-xs)] inline-flex items-center justify-center text-bad-text hover:bg-[var(--icon-rose-soft)] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Short outcome-focused description..."
                      value={proj.description}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          projects: prev.projects.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                        }))
                      }
                      className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] text-ink"
                    />
                  </div>
                ))}
              </div>
            )}

            {tab === 'skills' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">
                    Core Skills (comma-separated)
                  </label>
                  <textarea
                    rows={4}
                    value={data.skills}
                    onChange={(e) => setData({ ...data, skills: e.target.value })}
                    placeholder="TypeScript, React, Product Strategy, SQL, Figma, Accessibility (WCAG 2.2)..."
                    className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
                {skillTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {skillTags.map((sk) => (
                      <span
                        key={sk}
                        className="px-2.5 py-1 rounded-[var(--radius-sm)] text-[12px] font-semibold border border-line bg-surface-raised text-ink"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'extras' && (
              <div className="space-y-5">
                {/* Certifications */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" /> Certifications
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          certifications: [...prev.certifications, { name: '', issuer: '', year: '' }],
                        }))
                      }
                      className="text-[12.5px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add cert
                    </button>
                  </div>
                  {data.certifications.map((c, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Certificate Name"
                        value={c.name}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                          }))
                        }
                        className="col-span-5 min-h-[36px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
                      />
                      <input
                        type="text"
                        placeholder="Issuer"
                        value={c.issuer}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((x, i) => (i === idx ? { ...x, issuer: e.target.value } : x)),
                          }))
                        }
                        className="col-span-4 min-h-[36px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
                      />
                      <input
                        type="text"
                        placeholder="Year"
                        value={c.year}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((x, i) => (i === idx ? { ...x, year: e.target.value } : x)),
                          }))
                        }
                        className="col-span-2 min-h-[36px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
                      />
                      <button
                        type="button"
                        aria-label="Remove certification"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.filter((_, i) => i !== idx),
                          }))
                        }
                        className="col-span-1 h-8 inline-flex items-center justify-center text-bad-text cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Languages */}
                <div className="space-y-2.5 pt-3 border-t border-line">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                      <Languages className="w-3.5 h-3.5" /> Languages
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          languages: [...prev.languages, { name: '', level: 'Fluent' }],
                        }))
                      }
                      className="text-[12.5px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add language
                    </button>
                  </div>
                  {data.languages.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Language"
                        value={l.name}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            languages: prev.languages.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                          }))
                        }
                        className="col-span-6 min-h-[36px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
                      />
                      <select
                        value={l.level}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            languages: prev.languages.map((x, i) =>
                              i === idx ? { ...x, level: e.target.value as ExtendedResumeData['languages'][number]['level'] } : x
                            ),
                          }))
                        }
                        className="col-span-5 min-h-[36px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
                      >
                        {['Native', 'Fluent', 'Professional', 'Intermediate', 'Basic'].map((lvl) => (
                          <option key={lvl} value={lvl}>{lvl}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Remove language"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            languages: prev.languages.filter((_, i) => i !== idx),
                          }))
                        }
                        className="col-span-1 h-8 inline-flex items-center justify-center text-bad-text cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Awards */}
                <div className="pt-3 border-t border-line">
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">
                    Awards, Honors &amp; Recognition
                  </label>
                  <textarea
                    rows={2}
                    value={data.awards}
                    onChange={(e) => setData({ ...data, awards: e.target.value })}
                    placeholder="Speaker at UX London (2025) · Hackathon Winner (2024)"
                    className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
                  />
                </div>
              </div>
            )}

            {/* Reset action footer */}
            <div className="pt-3 border-t border-line flex items-center justify-between text-[12px] text-ink-subtle">
              <span>Draft auto-saves locally in your browser.</span>
              <button
                type="button"
                onClick={() => {
                  setData(RESUME_STARTER_PROFILES.blank.data);
                  setStatus('Cleared draft to blank template.');
                }}
                className="text-ink-muted hover:text-bad-text inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset blank
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Paper Preview + Export Controls */}
        <div className="xl:col-span-6 flex flex-col gap-4 sticky top-[76px]">
          <div className="flex flex-wrap gap-2.5" data-no-print="true">
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadPdf}
              className="flex-1 min-h-[46px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              {busy ? 'Generating PDF...' : 'Download Resume PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[46px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-semibold text-ink inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
          </div>

          {status && (
            <p className="text-[13px] font-medium text-ok-text flex items-center gap-1.5" data-no-print="true">
              <CheckCircle2 className="w-4 h-4" /> {status}
            </p>
          )}

          {/* Live rendered paper sheet (always crisp white paper regardless of dark mode) */}
          <div
            className={`bg-white text-[#1e2028] border border-line rounded-[6px] shadow-[var(--shadow-1)] overflow-hidden ${activeFontClass}`}
          >
            {data.templateId === 'executive-sidebar' ? (
              <div className="grid grid-cols-12 min-h-[680px]">
                <div role="complementary" className="col-span-4 bg-[#1a1f2e] text-white p-5 space-y-5" style={{ borderRight: `3px solid ${data.accentHex}` }}>
                  {data.photoDataUrl && (
                    <img
                      src={data.photoDataUrl}
                      alt="Profile"
                      className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-white/30"
                    />
                  )}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider pb-1 border-b" style={{ borderColor: data.accentHex }}>
                      Contact
                    </p>
                    <div className="mt-2 space-y-1 text-[11px] text-white/85 break-words">
                      {[data.email, data.phone, data.location, data.linkedin, data.website]
                        .filter(Boolean)
                        .map((item, idx) => (
                          <p key={idx}>{item}</p>
                        ))}
                    </div>
                  </div>
                  {skillTags.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider pb-1 border-b" style={{ borderColor: data.accentHex }}>
                        Skills
                      </p>
                      <ul className="mt-2 space-y-1 text-[11px] text-white/85">
                        {skillTags.map((sk) => (
                          <li key={sk}>• {sk}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {data.languages.some((l) => l.name.trim()) && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider pb-1 border-b" style={{ borderColor: data.accentHex }}>
                        Languages
                      </p>
                      <ul className="mt-2 space-y-1 text-[11px] text-white/85">
                        {data.languages.filter((l) => l.name.trim()).map((l, i) => (
                          <li key={i}>{l.name} — <span className="text-white/60">{l.level}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {data.certifications.some((c) => c.name.trim()) && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider pb-1 border-b" style={{ borderColor: data.accentHex }}>
                        Certifications
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[11px] text-white/85">
                        {data.certifications.filter((c) => c.name.trim()).map((c, i) => (
                          <li key={i}>
                            <p className="font-semibold text-white">{c.name}</p>
                            <p className="text-[10px] text-white/65">{c.issuer} {c.year && `(${c.year})`}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <div className="col-span-8 p-6 space-y-4">
                  <div>
                    <h2 className="text-[24px] font-bold leading-tight text-[#12151e]">
                      {data.fullName || 'Your Name'}
                    </h2>
                    <p className="text-[13px] font-semibold mt-0.5" style={{ color: data.accentHex }}>
                      {data.headline || 'Professional Headline'}
                    </p>
                  </div>
                  <ResumeBodySections data={data} skillTags={[]} showSideExtras={false} />
                </div>
              </div>
            ) : (
              <div>
                {data.templateId === 'modern-accent' && (
                  <div className="h-3 w-full" style={{ backgroundColor: data.accentHex }} />
                )}

                {data.templateId === 'creative-bold' ? (
                  <div
                    className="bg-[#1b202e] text-white px-7 py-6 flex items-center gap-4"
                    style={{ borderBottom: `4px solid ${data.accentHex}` }}
                  >
                    {data.photoDataUrl && (
                      <img src={data.photoDataUrl} alt="Profile" className="w-16 h-16 rounded-full object-cover border-2 border-white/30 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <h2 className="text-[24px] font-bold leading-tight">{data.fullName || 'Your Name'}</h2>
                      <p className="text-[13px] font-semibold text-white/85 mt-0.5">{data.headline || 'Professional Headline'}</p>
                      {contactLine && <p className="text-[11px] text-white/70 mt-1.5 break-words">{contactLine}</p>}
                    </div>
                  </div>
                ) : data.templateId === 'minimal-nordic' ? (
                  <div className="px-7 pt-7 pb-4 text-center border-b border-gray-300">
                    <h2 className="text-[24px] font-bold text-[#12151e]">{data.fullName || 'Your Name'}</h2>
                    <p className="text-[13px] font-medium mt-0.5" style={{ color: data.accentHex }}>
                      {data.headline || 'Professional Headline'}
                    </p>
                    {contactLine && <p className="text-[11px] text-gray-500 mt-1.5 break-words">{contactLine}</p>}
                  </div>
                ) : (
                  <div
                    className="px-7 pt-6 pb-4 flex items-start justify-between gap-4 border-b-2"
                    style={{ borderColor: data.templateId === 'classic-ats' ? data.accentHex : '#e5e7eb' }}
                  >
                    <div className="min-w-0">
                      <h2 className="text-[24px] font-bold text-[#12151e]">{data.fullName || 'Your Name'}</h2>
                      <p className="text-[13px] font-semibold mt-0.5" style={{ color: data.accentHex }}>
                        {data.headline || 'Professional Headline'}
                      </p>
                      {contactLine && <p className="text-[11px] text-gray-600 mt-1.5 break-words">{contactLine}</p>}
                    </div>
                    {data.photoDataUrl && (
                      <img src={data.photoDataUrl} alt="Profile" className="w-16 h-16 rounded-[8px] object-cover border border-gray-200 shrink-0" />
                    )}
                  </div>
                )}

                <div className="px-7 py-5 space-y-4">
                  <ResumeBodySections data={data} skillTags={skillTags} showSideExtras />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ResumeBodySections({
  data,
  skillTags,
  showSideExtras,
}: {
  data: ExtendedResumeData;
  skillTags: string[];
  showSideExtras: boolean;
}) {
  const isTech = data.templateId === 'tech-developer';
  const heading = (title: string) =>
    isTech ? (
      <h3
        className="text-[10.5px] font-bold uppercase tracking-wider px-2 py-1 rounded-[4px] mb-2"
        style={{ backgroundColor: `${data.accentHex}15`, color: data.accentHex }}
      >
        {title}
      </h3>
    ) : (
      <h3
        className="text-[10.5px] font-bold uppercase tracking-wider pb-1 border-b mb-2"
        style={{
          color: data.templateId === 'modern-accent' || data.templateId === 'creative-bold' ? data.accentHex : '#181a24',
          borderColor: data.templateId === 'modern-accent' || data.templateId === 'creative-bold' ? data.accentHex : '#d1d5db',
        }}
      >
        {title}
      </h3>
    );

  return (
    <>
      {data.summary.trim() && (
        <div>
          {heading('Professional Summary')}
          <p className="text-[12px] leading-relaxed text-[#374151]">{data.summary}</p>
        </div>
      )}

      {data.experience.some((e) => e.role.trim() || e.company.trim()) && (
        <div>
          {heading('Experience')}
          <div className="space-y-3">
            {data.experience.filter((e) => e.role.trim() || e.company.trim()).map((exp, idx) => (
              <div key={idx} className="text-[12px]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-bold text-[#111827]">
                    {exp.role}
                    {exp.company && <span className="font-semibold text-[#374151]"> — {exp.company}</span>}
                    {exp.location && <span className="font-normal text-gray-500"> · {exp.location}</span>}
                  </p>
                  <span className="text-[11px] text-gray-500 shrink-0">{exp.period}</span>
                </div>
                <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[#374151] text-[11.5px] leading-snug">
                  {exp.bullets.split('\n').map((l) => l.replace(/^[-*•]\s*/, '').trim()).filter(Boolean).map((b, bi) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.projects.some((p) => p.name.trim()) && (
        <div>
          {heading('Projects')}
          <div className="space-y-2">
            {data.projects.filter((p) => p.name.trim()).map((proj, idx) => (
              <div key={idx} className="text-[11.5px]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-bold text-[#111827]">
                    {proj.name}
                    {proj.tech && <span className="font-normal text-gray-500"> · {proj.tech}</span>}
                  </p>
                  {proj.link && <span className="text-[10.5px]" style={{ color: data.accentHex }}>{proj.link}</span>}
                </div>
                {proj.description && <p className="text-[#374151] mt-0.5">{proj.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {data.education.some((e) => e.degree.trim() || e.school.trim()) && (
        <div>
          {heading('Education')}
          <div className="space-y-2">
            {data.education.filter((e) => e.degree.trim() || e.school.trim()).map((ed, idx) => (
              <div key={idx} className="text-[11.5px]">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-[#111827]">{ed.degree}</p>
                  <span className="text-[11px] text-gray-500 shrink-0">{ed.year}</span>
                </div>
                <p className="text-[#4b5563]">
                  {ed.school}
                  {ed.details ? ` · ${ed.details}` : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {showSideExtras && skillTags.length > 0 && (
        <div>
          {heading('Skills')}
          {data.templateId === 'creative-bold' || data.templateId === 'tech-developer' ? (
            <div className="flex flex-wrap gap-1.5">
              {skillTags.map((sk) => (
                <span
                  key={sk}
                  className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                  style={{ backgroundColor: `${data.accentHex}18`, color: data.accentHex }}
                >
                  {sk}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11.5px] text-[#374151] leading-relaxed">{data.skills}</p>
          )}
        </div>
      )}

      {showSideExtras && data.certifications.some((c) => c.name.trim()) && (
        <div>
          {heading('Certifications')}
          <ul className="space-y-1 text-[11.5px] text-[#374151]">
            {data.certifications.filter((c) => c.name.trim()).map((c, idx) => (
              <li key={idx}>
                <strong className="text-[#111827]">{c.name}</strong>
                {c.issuer ? ` — ${c.issuer}` : ''}
                {c.year ? ` (${c.year})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {showSideExtras && data.languages.some((l) => l.name.trim()) && (
        <div>
          {heading('Languages')}
          <p className="text-[11.5px] text-[#374151]">
            {data.languages
              .filter((l) => l.name.trim())
              .map((l) => `${l.name} (${l.level})`)
              .join('  ·  ')}
          </p>
        </div>
      )}

      {data.awards.trim() && (
        <div>
          {heading('Awards & Recognition')}
          <p className="text-[11.5px] text-[#374151]">{data.awards}</p>
        </div>
      )}
    </>
  );
}
