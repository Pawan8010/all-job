# AmchiPDF Production Launch Checklist

## Before DNS Cutover
- [ ] Run `npm run lint` (0 TypeScript errors)
- [ ] Run `npm run test` (all automated tests pass)
- [ ] Run `npm run build` (production bundle succeeds cleanly)
- [ ] Run `bun audit` (no critical/high vulnerabilities)
- [ ] Set strong `ADMIN_PASSWORD` in `.env` (16+ characters, unique)
- [ ] Confirm `PUBLIC_DOMAIN=amchipdf.novesta.online`
- [ ] Confirm DNS edit touches **only** `amchipdf` subdomain record (leave `MX`/`TXT`/SPF/DKIM intact)

## Post-Deploy Verification
- [ ] HTTPS active with valid TLS certificate (`https://amchipdf.novesta.online/`)
- [ ] `GET /api/health` returns `200 OK`
- [ ] `GET /api/capabilities` reports expected installed binaries (`ghostscript`, `libreoffice`, `qpdf`, `tesseract`, `ocrmypdf`)
- [ ] `GET /robots.txt` and `GET /sitemap.xml` return valid responses with `amchipdf.novesta.online` URLs
- [ ] Test real file workflows on desktop (1440px, 1280px), tablet (768px), and mobile (390px, 360px)
- [ ] Verify Dark Mode contrast across homepage, PDF editor, AmchiWord, Diagnostics, and Admin
- [ ] Confirm unauthenticated download of a server job returns HTTP `401`
- [ ] Confirm `/admin` rejects wrong passwords and requires login

## Google AdSense Launch (After Approval)
- [ ] Confirm 10 original guides, Privacy Policy, and contact email are live
- [ ] Enter real `ca-pub-...` publisher ID and slot IDs in `/admin/ads` or `.env`
- [ ] Enable `ADSENSE_ENABLED=true`
- [ ] Verify `https://amchipdf.novesta.online/ads.txt` serves your exact publisher line
- [ ] Confirm consent banner appears before loading ad scripts and ads never overlap upload/editor/download controls
- [ ] Replace placeholder vector logo with official raster logo file if supplied later
