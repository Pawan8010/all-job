/**
 * Development / Admin-only placement preview. Never rendered to public production visitors.
 */
export function AdPlacementPreview({ label, heightClass = 'min-h-[90px]' }: { label: string; heightClass?: string }) {
  return (
    <div
      className={`w-full ${heightClass} rounded-lg border border-dashed border-line-strong bg-surface-muted flex flex-col items-center justify-center p-4 text-center`}
    >
      <p className="text-xs font-medium text-ink">{label}</p>
      <p className="text-[11px] text-ink-subtle mt-0.5">
        Reserved AdSense slot preview (hidden in production until enabled & consented)
      </p>
    </div>
  );
}
