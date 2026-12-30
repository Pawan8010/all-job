export function PrivacyPage() {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Security & Privacy Policy</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        How AmchiPDF protects your documents
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        AmchiPDF is engineered to keep document contents local whenever possible and to enforce strict isolation when server-side conversion engines are used.
      </p>

      <div className="mt-10 divide-y divide-line border-t border-b border-line">
        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            1. Browser-only PDF, Word, Excel & Image processing
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Merging, splitting, rotating, organizing, cropping, page numbering, watermarking, visual flatten redaction, AmchiWord editing, CSV/Excel conversion, image conversion, and PDF annotations execute entirely in your browser tab. These files never leave your device.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            2. Protected server conversions
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Server endpoints (<code className="font-mono text-[13px]">PDF → DOCX</code>, <code className="font-mono text-[13px]">PDF → Excel</code>, <code className="font-mono text-[13px]">PDF → PowerPoint</code>, <code className="font-mono text-[13px]">Compress PDF</code>, <code className="font-mono text-[13px]">Office → PDF</code>, <code className="font-mono text-[13px]">OCR</code>, and <code className="font-mono text-[13px]">Protect/Unlock</code>) verify real file magic bytes, inspect ZIP containers against decompression bombs, cap upload sizes and concurrency, enforce per-IP rate limits, and store temporary files inside an isolated temp directory.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            3. Unauthorized download protection
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Each server job receives a random UUID and a 256-bit random access token returned only to the uploading session. Only the SHA-256 hash is kept on the server and verified in constant time. Requests without a valid bearer token are blocked with HTTP 401.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            4. Automatic expiration and manual deletion
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Temporary job files expire automatically (default 15 minutes, configurable via <code className="font-mono text-[13px]">JOB_TTL_MINUTES</code>). After downloading, you can also click <strong className="text-ink">Delete now</strong> to immediately erase the server copy.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            5. Privacy-safe analytics & local storage
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF records only aggregate tool and page counters (no IP logs, filenames, or document text). AmchiWord autosave stores your active draft strictly inside your own browser&apos;s <code className="font-mono text-[13px]">localStorage</code> with a one-click clear button.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            6. AdSense isolation & visitor consent
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Google AdSense stays disabled until explicitly configured by the owner and approved by visitor consent. Even when active, ad containers are completely unmounted inside editors, admin screens, redaction tools, and interactive upload zones.
          </p>
        </section>
      </div>
    </article>
  );
}
