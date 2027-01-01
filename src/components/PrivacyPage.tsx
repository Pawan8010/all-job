import { SiteLink } from './SiteLink';
interface PrivacyPageProps {
  onNavigate?: (path: string) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Security & Privacy Policy · Updated December 2026</p>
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
            Merging, splitting, rotating, organizing, cropping, page numbering, watermarking, visual flatten redaction, AmchiWord editing, CSV/Excel conversion, image conversion, calculators, text utilities, and PDF annotations execute entirely in your browser tab. These files never leave your device.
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
            AmchiPDF records only aggregate tool, visitor, and page counters (no IP logs, filenames, or document text). AmchiWord autosave stores your active draft strictly inside your own browser&apos;s <code className="font-mono text-[13px]">localStorage</code> with a one-click clear button. Optional account sign-in uses Firebase Authentication solely to sync your favorites, recent tools, and theme preference.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            GIF search
          </h2>
          <p className="text-[15px] text-ink-muted mt-2 leading-relaxed">
            When GIF search is switched on and you search on the GIFs and Memes page, your search words and IP address go to GIPHY, which also serves the GIFs. Nothing is sent until you press Search. Making memes and GIFs from your own files does not use GIPHY.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            6. Advertising, Google AdSense & third-party cookies
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            To keep AmchiPDF free, we may display ads served by Google AdSense and third-party advertising vendors. Third-party vendors, including Google, use cookies (such as the DoubleClick cookie) to serve ads based on a user&apos;s prior visits to this website or other websites. Google&apos;s use of advertising cookies enables it and its partners to serve ads based on your visit to AmchiPDF and other sites on the internet.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            You can opt out of personalized advertising at any time by visiting{' '}
            <a
              href="https://www.google.com/settings/ads"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink underline underline-offset-4"
            >
              Google Ads Settings
            </a>{' '}
            or opting out of participating third-party vendors via{' '}
            <a
              href="https://www.aboutads.info/choices/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink underline underline-offset-4"
            >
              aboutads.info/choices
            </a>
            . Where applicable, you can also adjust consent preferences directly via our cookie consent banner. Ad containers are strictly excluded from document editors, upload dropzones, admin consoles, diagnostics, and all legal or contact pages.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            7. Contact & your privacy rights
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            If you have questions about this policy, wish to request deletion of optional account data, or need support, contact {`Pawan Rajput`} (Jalgaon, Maharashtra, India) by emailing{' '}
            <a
              href="mailto:novesta111@gmail.com"
              className="text-ink underline underline-offset-4"
            >
              novesta111@gmail.com
            </a>{' '}
            or visit our{' '}
            {onNavigate ? (
              <SiteLink to="/contact" onNavigate={onNavigate}
                className="text-ink underline underline-offset-4 cursor-pointer"
              >
                Contact page
              </SiteLink>
            ) : (
              <a href="/contact" className="text-ink underline underline-offset-4">
                Contact page
              </a>
            )}
            . Please also review our{' '}
            {onNavigate ? (
              <SiteLink to="/terms" onNavigate={onNavigate}
                className="text-ink underline underline-offset-4 cursor-pointer"
              >
                Terms of service
              </SiteLink>
            ) : (
              <a href="/terms" className="text-ink underline underline-offset-4">
                Terms of service
              </a>
            )}
            .
          </p>
        </section>
      </div>
    </article>
  );
}
