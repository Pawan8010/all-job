# AmchiPDF Deployment Dependencies & Configuration

## System Conversion Dependencies

Browser-side tools (Merge, Split, Rotate, Organize, Image Conversion, and PDF Editor) run entirely in client memory and require **no** system packages.

Server-side conversion routes probe host binaries dynamically via `GET /api/capabilities`:

| Feature | Engine | Required Package | Behavior When Missing |
|---|---|---|---|
| PDF → DOCX | `pdfjs-dist` + `docx` (Node.js) | None (built in) | Always available |
| Compress PDF | Ghostscript (`gs`) | `ghostscript` | Returns HTTP `503` with install hint |
| Office → PDF | LibreOffice (`soffice`) | `libreoffice-writer libreoffice-calc libreoffice-impress fonts-liberation` | Returns HTTP `503` with install hint |
| Optional PDF raster CLI | Poppler (`pdftoppm`) | `poppler-utils` | Browser `pdfjs-dist` already handles PDF → Images |

### Dockerfile Snippet

```dockerfile
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ghostscript \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    fonts-liberation \
    poppler-utils \
  && rm -rf /var/lib/apt/lists/*
```

## Environment Variables

Configure these in `.env` (or your hosting provider's secrets/environment settings):

- `MAX_UPLOAD_MB` (default: `25`) — Maximum upload size per server conversion request.
- `JOB_TTL_MINUTES` (default: `15`) — Automatic expiration time for temporary conversion outputs.
- `AMCHIPDF_ALLOWED_ORIGINS` (optional) — Comma-separated CORS allowlist (same-origin by default; wildcard `*` is never used).
- `VITE_ADSENSE_CLIENT_ID` (optional) — Google AdSense publisher ID. Leave blank to disable ad slots cleanly.
- `VITE_ADSENSE_FOOTER_SLOT` (optional) — Horizontal ad unit slot ID rendered **only** in isolated footers on the Overview and Privacy routes (never on upload, editing, conversion, or download screens).

## Running Checks

```bash
npm run lint    # TypeScript type checking
npm run test    # Unit + security + API integration suite
npm run build   # Production Vite build
```
