import { useRef, useState } from 'react';
import { AlertCircle, FilePlus2, Sparkles, Upload } from 'lucide-react';
import { AMCHI_ALL_BRANDS, resolveBrandForPath } from './AmchiLogo';
import { GoogleDrivePickerButton } from './GoogleDrivePickerButton';

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint: string;
  onFiles: (files: File[]) => void;
  onLoadSample?: () => void;
  sampleLabel?: string;
  compact?: boolean;
  disabled?: boolean;
  error?: string | null;
  ctaLabel?: string;
}

function inferCtaLabel(accept: string, multiple: boolean): { button: string; dropHint: string } {
  const lower = accept.toLowerCase();
  if (lower.includes('pdf') && !lower.includes('image')) {
    return {
      button: multiple ? 'Select PDF files' : 'Select PDF file',
      dropHint: multiple ? 'or drop PDFs here' : 'or drop PDF here',
    };
  }
  if (lower.includes('image') || lower.includes('.png') || lower.includes('.jpg') || lower.includes('.webp')) {
    return {
      button: multiple ? 'Select images' : 'Select image',
      dropHint: multiple ? 'or drop images here' : 'or drop image here',
    };
  }
  if (lower.includes('.docx') || lower.includes('word')) {
    return {
      button: multiple ? 'Select Word files' : 'Select Word file',
      dropHint: multiple ? 'or drop Word files here' : 'or drop Word file here',
    };
  }
  if (lower.includes('.xlsx') || lower.includes('.csv') || lower.includes('spreadsheet')) {
    return {
      button: multiple ? 'Select spreadsheets' : 'Select spreadsheet',
      dropHint: 'or drop CSV or Excel file here',
    };
  }
  if (lower.includes('.pptx') || lower.includes('presentation')) {
    return {
      button: multiple ? 'Select presentations' : 'Select presentation',
      dropHint: 'or drop PowerPoint file here',
    };
  }
  return {
    button: multiple ? 'Select files' : 'Select file',
    dropHint: multiple ? 'or drop files here' : 'or drop file here',
  };
}

export function FileDropzone({
  accept,
  multiple = false,
  label,
  hint,
  onFiles,
  onLoadSample,
  sampleLabel = 'Load sample PDF',
  compact = false,
  disabled = false,
  error,
  ctaLabel,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const { brand } = resolveBrandForPath(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const brandMeta = AMCHI_ALL_BRANDS[brand] || AMCHI_ALL_BRANDS.pdf;
  const inferred = inferCtaLabel(accept, multiple);
  const buttonText = ctaLabel || inferred.button;

  const handleSelected = (list: FileList | null) => {
    if (!list || list.length === 0 || disabled) return;
    const files = Array.from(list);
    onFiles(multiple ? files : [files[0]]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const dragHandlers = {
    onDragEnter: (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) setIsDragging(true);
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled && !isDragging) setIsDragging(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      e.preventDefault();
      if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setIsDragging(false);
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleSelected(e.dataTransfer.files);
    },
  };

  if (compact) {
    return (
      <div className="w-full" data-amchi-upload-zone="true">
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          {...dragHandlers}
          className={`relative w-full border border-dashed rounded-[12px] px-5 py-3.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
            isDragging
              ? 'bg-surface-raised border-accent scale-[1.005]'
              : 'bg-surface border-line-strong hover:border-ink/40'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            multiple={multiple}
            disabled={disabled}
            onChange={(e) => handleSelected(e.target.files)}
            className="sr-only"
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-[9px] text-white flex items-center justify-center shrink-0 ${brandMeta.gradientClass}`}
              >
                <FilePlus2 className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <p className="text-[14px] font-semibold text-ink truncate">{label}</p>
                <p className="text-[12.5px] text-ink-muted truncate">{hint}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 justify-start sm:justify-end shrink-0">
              <span
                className={`amchi-cta-btn relative overflow-hidden inline-flex items-center justify-center min-h-[38px] px-4 text-[13px] font-semibold text-white rounded-[9px] transition-all whitespace-nowrap shrink-0 ${brandMeta.gradientClass}`}
              >
                <span className="relative z-10">{buttonText}</span>
                <span aria-hidden="true" className="amchi-cta-sheen pointer-events-none absolute inset-0" />
              </span>
              <GoogleDrivePickerButton
                accept={accept}
                disabled={disabled}
                compact
                onPickFile={(file) => onFiles([file])}
              />
              {onLoadSample && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!disabled) onLoadSample();
                  }}
                  className="inline-flex items-center justify-center min-h-[38px] px-3.5 text-[13px] font-medium text-ink bg-surface-muted hover:bg-line rounded-[9px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {sampleLabel}
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-bad/10 border border-bad/30 text-sm text-bad-text"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full" data-amchi-upload-zone="true">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${buttonText}. ${label}`}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        {...dragHandlers}
        className={`relative overflow-hidden w-full rounded-[20px] py-12 sm:py-16 px-5 sm:px-8 flex flex-col items-center justify-center text-center transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
          isDragging
            ? 'bg-surface ring-2 ring-accent scale-[1.01] shadow-[var(--shadow-1)]'
            : 'bg-transparent hover:bg-surface/45'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {/* Subtle ambient brand glow behind the hero CTA button */}
        <span
          aria-hidden="true"
          className="amchi-cta-aura pointer-events-none absolute left-1/2 top-1/2 w-[380px] h-[220px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${brandMeta.glowColor} 0%, transparent 70%)`,
          }}
        />

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => handleSelected(e.target.files)}
          className="sr-only"
        />

        {/* Iconic Primary Select Button */}
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div
            style={{
              boxShadow: `0 18px 42px -12px ${brandMeta.glowColor}, 0 4px 12px -4px rgba(0, 0, 0, 0.14)`,
            }}
            className={`amchi-cta-btn group relative overflow-hidden inline-flex items-center justify-center gap-3 min-h-[68px] sm:min-h-[78px] min-w-[260px] sm:min-w-[330px] px-9 sm:px-12 rounded-[14px] text-white font-display text-[19px] sm:text-[22px] font-bold tracking-[-0.015em] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] active:translate-y-0 active:scale-[0.985] ${brandMeta.gradientClass}`}
          >
            <Upload
              className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5"
              strokeWidth={2.4}
            />
            <span className="relative z-10 whitespace-nowrap">
              {isDragging ? 'Drop to open now' : buttonText}
            </span>
            <span
              aria-hidden="true"
              className="amchi-cta-sheen pointer-events-none absolute inset-0"
            />
          </div>

          <p className="text-[14px] font-medium text-ink-muted">
            {isDragging ? 'Release your file to start instantly' : inferred.dropHint}
          </p>

          {hint && (
            <p className="text-[12.5px] text-ink-subtle max-w-md leading-relaxed">
              {hint}
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <GoogleDrivePickerButton
              accept={accept}
              disabled={disabled}
              onPickFile={(file) => onFiles([file])}
            />
            {onLoadSample && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!disabled) onLoadSample();
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-[9px] text-[13px] font-semibold text-ink-muted hover:text-ink bg-surface border border-line hover:border-line-strong hover:-translate-y-0.5 transition-all cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-accent-text shrink-0" />
                <span>{sampleLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 max-w-xl mx-auto flex items-start gap-2.5 px-4 py-3 rounded-[10px] bg-bad/10 border border-bad/30 text-sm text-bad-text"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
