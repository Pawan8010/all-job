import { Download, ShieldCheck } from 'lucide-react';
import { downloadBlob, formatBytes } from '../../lib/files';

export interface FinishedFile {
  blob: Blob;
  name: string;
  /** For example "4 pages". */
  detail: string;
}

/** A finished file that was made on this device, so there is no server copy to delete. */
export function ReadyFile({ file }: { file: FinishedFile }) {
  return (
    <div role="status" className="mt-5 p-5 rounded-xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ok-text flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0" /> Ready. Made on your device, nothing was uploaded.
        </p>
        <p className="text-xs text-ink-muted mt-1 tabular-nums break-words">
          {file.name} · {formatBytes(file.blob.size)} · {file.detail}
        </p>
      </div>
      <button
        type="button"
        onClick={() => downloadBlob(file.blob, file.name)}
        className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
      >
        <Download className="w-4 h-4" /> Download
      </button>
    </div>
  );
}
