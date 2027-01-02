import { SiteLink } from './SiteLink';

interface SiteInfoPageProps {
  onNavigate: (path: string) => void;
}

const SUPPORT_EMAIL = 'novesta111@gmail.com';
const OWNER_NAME = 'Pawan Rajput';
const OWNER_LOCATION = 'Jalgaon, Maharashtra, India';

export function TermsPage({ onNavigate }: SiteInfoPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Terms of Service · Updated January 2027</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Terms of service
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        By accessing or using AmchiPDF (<span className="text-ink font-medium">amchipdf.novesta.online</span>), you agree to these terms. Please read them carefully alongside our{' '}
        <SiteLink to="/privacy" onNavigate={onNavigate}
          className="text-ink underline underline-offset-4 cursor-pointer"
        >
          Privacy policy
        </SiteLink>
        .
      </p>

      <div className="mt-10 divide-y divide-line border-t border-b border-line">
        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">1. Acceptance & use of service</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF provides free online tools for editing, converting, inspecting, and managing documents, images, and text. You may use the service for lawful personal, educational, and business purposes.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">2. Your files & intellectual property</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            You retain full ownership and copyright of every document, image, or text snippet you process. You are responsible for ensuring you have the right to process, modify, convert, or unlock any file you upload.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">3. Acceptable use</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            You agree not to upload malware, attempt to bypass server rate limits or upload caps, reverse-engineer private endpoints, use automated scrapers that degrade availability, or process unlawful content through AmchiPDF.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">4. Privacy & temporary storage</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Browser-only tools process files strictly inside your device memory. Server conversion endpoints temporarily store output files with a private download token and remove them automatically upon expiration or manual deletion. Always keep your own backup copies of important documents.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">5. Advertising & third-party services</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF may show ads from Google AdSense and its partners. The Privacy policy explains the cookies they use and your choices. Some tools also rely on services from other companies, such as Google Gemini for the AI tools and GIPHY for GIF search, and their own terms apply to what they provide. AI results can be wrong, so check them before you rely on them. We do not endorse advertised products or control websites linked from ads or directories.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">6. Disclaimer & limitation of liability</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of uninterrupted operation or exact layout fidelity for complex documents (for example, visual redaction flattens pages to raster images and should always be verified before distribution). To the fullest extent permitted by law, AmchiPDF is not liable for indirect or consequential damages arising from use of the service.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">7. Changes & contact</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            We may update these terms as new tools or legal requirements emerge. Continued use after updates constitutes acceptance. Questions about these terms can be sent via our{' '}
            <SiteLink to="/contact" onNavigate={onNavigate}
              className="text-ink underline underline-offset-4 cursor-pointer"
            >
              Contact page
            </SiteLink>{' '}
            or to <a href={`mailto:${SUPPORT_EMAIL}`} className="text-ink underline underline-offset-4">{SUPPORT_EMAIL}</a>. AmchiPDF is operated by {OWNER_NAME} ({OWNER_LOCATION}).
          </p>
        </section>
      </div>
    </article>
  );
}
