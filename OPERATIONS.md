# Operations Runbook

## Health & Readiness Checks

- Liveness: `GET /api/health` → expects `200 OK`
- Engine probes: `GET /api/capabilities` → lists exact availability & license strings for `ghostscript`, `libreoffice`, `qpdf`, `tesseract`, `ocrmypdf`, `pdftoppm`, and pure-Node converters.
- Owner Dashboard: `/admin/processing` shows active/completed/failed/expired job counts without exposing filenames or document contents.

## Common Maintenance Tasks

- **View logs**: `docker compose logs -f --tail=100 amchipdf`
- **Restart cleanly**: `docker compose restart amchipdf`
- **Upgrade app**:
  ```bash
  git pull
  docker compose up -d --build
  ```
- **Rotate admin password**:
  Update `ADMIN_PASSWORD` in `.env` and run `docker compose up -d`. `process.env.ADMIN_PASSWORD` always takes precedence over the stored first-run hash.
- **Check disk usage**:
  ```bash
  df -h
  docker system df
  ```
  Ensure `/tmp/amchipdf-jobs` stays small (TTL sweeper deletes expired jobs automatically).

## Engine Licensing Review (Commercial / Ad-Supported SaaS)

- `pdf-lib`, `jszip`, `docx`, `mammoth`, `pptxgenjs`, `recharts`: MIT
- `pdfjs-dist`, `xlsx`, `qpdf`, `tesseract-ocr`: Apache-2.0
- `libreoffice`, `ocrmypdf`: MPL-2.0
- `ghostscript`: **AGPL-3.0** — review legal obligations carefully before commercial SaaS deployment or consider a commercial Ghostscript license / alternative compressor.
- `poppler-utils`: GPL-2.0+ (optional; browser rendering uses `pdfjs-dist`).
