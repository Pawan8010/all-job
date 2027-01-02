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

## Google AdSense
- [ ] Follow [ADSENSE.md](ADSENSE.md)
- [ ] Replace placeholder vector logo with official raster logo file if supplied later
