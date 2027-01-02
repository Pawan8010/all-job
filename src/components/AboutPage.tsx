import { TOOL_CATALOG } from '../data/catalog';
import { SiteLink } from './SiteLink';
import { SocialLinkButtons } from './SocialIcons';

interface SiteInfoPageProps {
  onNavigate: (path: string) => void;
}

const OWNER_NAME = 'Pawan Rajput';
const OWNER_LOCATION = 'Jalgaon, Maharashtra, India';

export function AboutPage({ onNavigate }: SiteInfoPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · About Us</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Fast, private document & utility tools for everyone
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        AmchiPDF (part of the AmchiTools suite) is an independent web platform founded and operated by{' '}
        <span className="font-medium text-ink">{OWNER_NAME}</span> in {OWNER_LOCATION}. It is built to make everyday PDF, Office, image, writing, and calculation tasks quick, free, and respectful of your privacy — with no watermarks, subscriptions, or forced accounts.
      </p>

      <div className="mt-10 divide-y divide-line border-t border-b border-line">
        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            What we offer
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Our catalog brings together {TOOL_CATALOG.length} focused tools under one clean interface: PDF merging, splitting, compression, rotation, organization, annotation, signing, watermarking, encryption, Word/Excel/PowerPoint conversion, image resizing and format conversion, resume and invoice builders, calculators, text utilities, and optional AI document helpers.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Browser-first privacy by design
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Most AmchiPDF tools run directly inside your browser memory so your files never leave your device. When a conversion requires a server engine (such as PDF compression, Office conversion, or password encryption), uploads are verified by file signature, stored inside isolated temporary directories with a private access token, and deleted automatically shortly after processing.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            How the site stays free
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            The tools are free to use. The site may show clearly labelled ads from Google AdSense to pay for hosting. Our own ad spaces sit between blocks of text, away from upload and download buttons, and there are no ads on the editors, password tools, sign-in, contact or policy pages.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Original guides & ongoing reliability
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Alongside our interactive tools, we maintain step-by-step tutorials covering practical document workflows, troubleshooting, and security basics. If a result looks wrong, tell us through the contact page so it can be fixed.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Explore more
          </h2>
          <div className="mt-3 flex flex-wrap gap-3 text-[14px] font-medium">
            <SiteLink to="/tools" onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white cursor-pointer transition-colors"
            >
              Browse all tools
            </SiteLink>
            <SiteLink to="/guides" onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Helpful guides
            </SiteLink>
            <SiteLink to="/privacy" onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Privacy policy
            </SiteLink>
            <SiteLink to="/terms" onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Terms of service
            </SiteLink>
            <SiteLink to="/contact" onNavigate={onNavigate}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Contact us
            </SiteLink>
          </div>
          <div className="mt-5 pt-4 border-t border-line">
            <p className="text-[13px] font-medium text-ink-subtle mb-3">Connect with {OWNER_NAME}</p>
            <SocialLinkButtons variant="card" />
          </div>
        </section>
      </div>
    </article>
  );
}
