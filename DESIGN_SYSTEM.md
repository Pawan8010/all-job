<!-- TYPEUI_SH_MANAGED_START -->

# iLovePDF Token-Driven Design System (Applied to AmchiPDF)

> **Design Intent:** Deliver a structured, accessible, token-driven marketing and tool-discovery interface that enables buyers, teams, and decision-makers to locate and launch document workflows rapidly with WCAG 2.2 AA compliance and zero one-off visual exceptions.

## 1. Context & Goals

- **Reference Spec**: iLovePDF (`https://www.ilovepdf.com/`) applied to the **AmchiPDF / AmchiTools** platform with the official AmchiPDF horizontal logo (`/assets/aistudio/Gemini_Generated_Image_0b023a98.png`).
- **Audience & Surface**: Buyers, teams, and decision-makers on a marketing and tool-discovery surface. *(Extraction diagnostic: inference confidence flagged low; teams should validate final messaging with live buyer research.)*
- **Known Benchmark Page Density**: `links` (`186`), `lists` (`29`), `cards` (`18`), `buttons` (`5`), `navigation` (`2`).
- **Goals**:
  1. Components **must** consume semantic tokens rather than raw hex literals or arbitrary spacing/typography values.
  2. Every interactive control **must** support keyboard-first traversal, visible focus rings, and all 7 states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`).
  3. Dedicated product pages (`/pdf-tools`, `/word-tools`, `/excel-tools`, `/slides-tools`, `/image-tools`, `/sign-tools`, `/ocr-tools`) **should** isolate tool families for clear scannability and SEO indexing.

## 2. Design Tokens & Foundations

### 2.1 Typography Scale
- `font.family.primary`: `Graphik`
- `font.family.stack`: `Graphik, Arial, sans-serif`
- Main base style: `font.size.base=16px`, `font.weight.base=400`, `font.lineHeight.base=20px`
- Scale steps: `xs=13px`, `sm=14px`, `md=16px`, `lg=20px`, `xl=22px`, `2xl=28px`, `3xl=36px`, `4xl=42px`
- Components **must** use only defined typography scale steps; teams **should** cap prose line length at `45ch–68ch`.

### 2.2 Semantic Color Palette (WCAG 2.2 AA Reconciled)

| Reference Token | Raw Value | Contrast Audit | Required Rule |
| --- | --- | --- | --- |
| `color.text.primary` | `#47474f` | **9.20:1** on white; **8.47:1** on `surface.raised` | **PASS** AA/AAA body text |
| `color.text.secondary` | `#ffffff` | **21.00:1** on `surface.base` | **PASS** AA/AAA inverse text |
| `color.text.tertiary` | `#e5322d` | **4.35:1** on white | **PASS** large text (`>=24px` or `>=18.66px` bold) & UI (`>=3:1`); **must not** be used for normal body text (`<4.5:1`) |
| `color.text.tertiary.accessible` | `#c23824` | **5.41:1** on white | **must** be used for small text links & CTA button fills carrying white text |
| `color.text.inverse` | `#33333b` | **12.52:1** on white; **11.52:1** on `surface.raised` | **PASS** AA/AAA headings |
| `color.surface.base` | `#000000` | — | Dark inverse surface / active pill fill |
| `color.surface.raised` | `#f5f5fa` | — | Raised containers & hover surface |

### 2.3 Spacing, Radius, Shadow & Motion
- **Spacing**: `space.1` (`2px`), `space.2` (`4px`), `space.3` (`6px`), `space.4` (`8px`), `space.5` (`12px`), `space.6` (`16px`), `space.7` (`20px`), `space.8` (`24px`).
- **Radius**: `radius.xs` (`8px` — cards, buttons, dropdowns, logo pill), `radius.sm` (`24px` — filter pills, search input, hero frames).
- **Elevation**: `shadow.1` (`rgba(22, 22, 22, 0.1) 0px 5px 30px 0px`).
- **Motion**: `motion.duration.instant` (`100ms`), `motion.duration.fast` (`200ms`), `motion.duration.normal` (`300ms`). All transitions **must** respect `prefers-reduced-motion: reduce`.

## 3. Component-Level Rules

Every interactive component **must** implement all 7 states:
- `default` (semantic base tokens), `hover` (`shadow.1` or `surface.raised` within `motion.duration.fast`), `focus-visible` (`2px` unclipped outline, `space.1` offset), `active` (`motion.duration.instant` feedback), `disabled` (`disabled`/`aria-disabled="true"`, reduced opacity, no hover), `loading` (locked dimensions, spinner, `aria-busy="true"`), `error` (`role="alert"` corrective message, high-contrast error border).

- **Navigation (`2` landmarks: `Primary` & `Footer`)**: Header stays single-row on desktop with `CONVERT PDF` dropdown, `ALL TOOLS` suite dropdown, theme toggle, and 9-dot app switcher. *Keyboard*: `Tab` traversal, `Enter`/`Space` activate, `Escape` closes dropdown/drawer and returns focus to trigger. *Touch*: `>=44×44px` hit box on mobile drawer items.
- **Tool Cards (`18` benchmark cards, 5-col desktop grid)**: Dual-tile/solid semantic icon badge + `font.size.lg` (`20px` / `28px` LH) heading + `font.size.sm` (`14px` / `20px` LH / weight `400`) clamped description (`line-clamp-3`). Uses `radius.xs` (`8px`), `space.7` (`20px`) padding, `space.6` (`16px`) gap. Single semantic `<button>` wrapper — no nested interactive controls.
- **Filter Pills & Search**: `radius.sm` (`24px`) pills (`font.size.sm`, active uses inverse surface). Empty search/filter state **must** present a clear explanation and one-click `"Clear search & filters"` recovery button.
- **Buttons (`5` benchmark CTAs)**: Concise verb-first labels, `radius.xs` (`8px`), `min-height: 44px`, `touch-action: manipulation`, width locked during `loading`.
- **Links & Lists (`186` links / `29` lists)**: Semantic `<ul>`/`<li>` groups with `space.3`–`space.4` spacing, explicit labels, and visible underline affordance on hover/inline usage.

## 4. Accessibility Acceptance Criteria (WCAG 2.2 AA)
- **A11Y-01 Contrast**: **PASS** if normal text measures `>=4.5:1` and large text/UI components measure `>=3:1` in light and dark mode.
- **A11Y-02 Focus-Visible**: **PASS** if every interactive element renders an unclipped `>=2px` outline on keyboard focus.
- **A11Y-03 Keyboard Flow**: **PASS** if dropdowns, 9-dot app switcher, mobile drawer, search, pills, and cards work via keyboard alone and `Escape` restores focus.
- **A11Y-04 Target Size**: **PASS** if touch controls meet `>=44×44px` and dense links meet `>=24×24px`.
- **A11Y-05 Landmarks & Headings**: **PASS** if one `<h1>`, sequential headings, and two uniquely labeled `<nav>` landmarks exist.
- **A11Y-06 Reduced Motion**: **PASS** if `prefers-reduced-motion: reduce` collapses animations/transitions to `0.01ms`.

## 5. Content & Tone Standards
- **Do**: `"Merge PDFs"`, `"Download DOCX"`, `"Clear search & filters"`, `"Unsupported file type. Upload a valid PDF, PNG, or JPEG file."`
- **Don't**: `"Click here"`, `"Submit"`, `"Learn more"`, `"Invalid input"`.

## 6. Anti-Patterns & Migration Notes
- **Must not** hardcode raw hex values or one-off pixel spacing in new components.
- **Must not** use `color.text.tertiary` (`#e5322d`) for normal-sized text on white surfaces (`4.35:1`).
- **Must not** suppress `:focus-visible` outlines or nest `<button>` elements inside cards.
- **Must not** stretch the official AmchiPDF logo or render it unframed on dark backgrounds.
- **Migration Note**: Existing secondary tool/canvas swatch palettes retain explicit colors for document ink selection; migrate UI chrome incrementally to semantic tokens.

## 7. QA Checklist
- [ ] Core shell and cards consume semantic tokens only.
- [ ] All 7 interactive states implemented on buttons, inputs, pills, cards, and navigation.
- [ ] Keyboard traversal and `Escape` focus return verified.
- [ ] Light/dark mode contrast passes WCAG 2.2 AA (`>=4.5:1` / `>=3:1`).
- [ ] Official AmchiPDF logo framed cleanly in light and dark modes.
- [ ] Dedicated pages (`/pdf-tools`, `/word-tools`, `/excel-tools`, `/slides-tools`, `/image-tools`, `/sign-tools`, `/ocr-tools`) route cleanly with zero horizontal overflow at `1440px`, `1280px`, `768px`, `390px`, `360px`.
- [ ] Empty states, long-content wrapping, and `prefers-reduced-motion` verified.
- [ ] `tsc --noEmit`, `vite build`, and automated tests green.

<!-- TYPEUI_SH_MANAGED_END -->
