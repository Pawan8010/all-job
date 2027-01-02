import { NonPersonalizedAdsChoice } from './AdPrivacyControls';
import { SiteLink } from './SiteLink';

interface PrivacyPageProps {
  onNavigate?: (path: string) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Security & Privacy Policy · Updated January 2027</p>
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
            AmchiPDF records only aggregate tool, visitor, and page counters (no filenames or document text). AmchiWord autosave stores your active draft strictly inside your own browser&apos;s <code className="font-mono text-[13px]">localStorage</code> with a one-click clear button. Optional account sign-in uses Firebase Authentication solely to sync your favorites, recent tools, and theme preference.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            6. Other companies that handle data
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Render hosts this website, so every page you open and every file you send for a server conversion passes through its servers, and it can see your IP address. Our server also keeps your IP address in memory for a short time to limit repeated requests.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            The AI tools send the text and questions you submit, including text taken from a document, to Google&apos;s Gemini service to create the answer, or to OpenAI when Gemini cannot answer. Do not use them for anything confidential.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            If you sign in, Google Firebase handles your account and saved favourites. If you connect Google Drive, your browser talks to Google directly with the access you approve.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            The page fonts come from Google Fonts, which receives your IP address. When GIF search is switched on and you search on the GIFs and Memes page, your search words and IP address go to GIPHY, which also serves the GIFs. Nothing is sent to GIPHY until you press Search.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            7. Advertising and cookies
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            This website may show ads from Google AdSense. When ads are on, third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. Google&apos;s use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and other sites on the Internet. Google and its partners may also use your IP address and device information to deliver, limit and measure ads and to prevent fraud.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            You can turn off personalized advertising in{' '}
            <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">Google Ads Settings</a>. You can also opt out of some other vendors&apos; use of cookies for personalized advertising at{' '}
            <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">aboutads.info</a>. Read{' '}
            <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">how Google uses information from sites that use its services</a>.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            In the European Economic Area, the UK and Switzerland, a Google consent message asks for your choice before personalized ads are used. You can change that choice later with &ldquo;Privacy and cookie settings&rdquo; at the bottom of pages that show ads.
          </p>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-3">
            Our ad spaces never receive the files you open or the text in them. Ads are not loaded on the editors, password tools, sign-in, contact or policy pages.
          </p>
          <NonPersonalizedAdsChoice />
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            8. Contact & your privacy rights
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
