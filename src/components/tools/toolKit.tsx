import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { TOOL_BY_ID } from '../../data/catalog';
import { useVariant } from './VariantContext';

export const inputClass =
  'mt-1.5 w-full min-h-[44px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[15px] text-ink';
export const buttonClass =
  'min-h-[44px] px-4 rounded-[8px] bg-accent text-on-accent text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60';
export const quietButtonClass =
  'min-h-[44px] px-4 rounded-[8px] border border-line-strong bg-canvas text-[14px] font-semibold text-ink inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60';
export const panelClass = 'bg-surface border border-line rounded-[12px] p-5';

/** Title and description come from the catalog, so a tool is described in one place. */
export function ToolPage({ toolId, children }: { toolId: string; children: ReactNode }) {
  const tool = useVariant() ?? TOOL_BY_ID.get(toolId)!;
  return (
    <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink tracking-[-0.02em]">{tool.title}</h1>
        <p className="text-[15px] text-ink-muted mt-2 max-w-[66ch] leading-relaxed">{tool.description}</p>
      </header>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = 'number',
  ...rest
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      <input
        type={type}
        step={type === 'number' ? 'any' : undefined}
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        {...rest}
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Results({ items, empty }: { items: Array<[string, string]> | null; empty: string }) {
  if (!items) return <p className={`${panelClass} text-[14px] text-ink-muted`}>{empty}</p>;
  const [[mainLabel, mainValue], ...others] = items;
  return (
    <div aria-live="polite" className={panelClass}>
      <p className="text-[13px] font-semibold text-ink-muted">{mainLabel}</p>
      <p className="font-display text-3xl sm:text-4xl font-bold text-ink mt-1 tabular-nums break-words">{mainValue}</p>
      <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {others.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-ink-muted">{label}</dt>
            <dd className="text-[17px] font-semibold text-ink tabular-nums break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  return (
    <button
      type="button"
      disabled={!text}
      className={quietButtonClass}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState('done');
        } catch {
          setState('failed');
        }
        window.setTimeout(() => setState('idle'), 1800);
      }}
    >
      {state === 'done' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {state === 'done' ? 'Copied' : state === 'failed' ? 'Could not copy' : label}
    </button>
  );
}

/** Reads a number field; returns null when it is empty, invalid or out of range. */
export function readNumber(text: string, min = 0, max = 1e15): number | null {
  if (text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

export const rupees = (value: number) =>
  value.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
