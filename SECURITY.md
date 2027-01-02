# Security Architecture & Threat Controls

## Document Privacy & Isolation
- **Local-first processing**: Merge, Split, Rotate, Organize, Crop, Remove Pages, Page Numbers, Watermark, Visual Flatten Redact, Edit PDF, Sign PDF, AmchiWord, Excel/CSV tools, and Image tools execute strictly in the browser.
- **Server temp confinement**: Every backend conversion job writes to a UUID-scoped path inside the isolated temp directory and resolves paths strictly with containment checks.
- **Authorized downloads only**: Each job generates a 256-bit CSPRNG access token returned solely to the uploader. Only its SHA-256 hash is stored server-side and compared via `crypto.timingSafeEqual`. Requests without a valid `Authorization: Bearer <token>` header fail with HTTP `401`.
- **Automatic cleanup**: Background sweeper deletes expired jobs after `JOB_TTL_MINUTES` (default 15). Users can also click **Delete now** immediately after download.

## Input Validation & Abuse Controls
- Magic-byte inspection (`%PDF-`, PNG, JPEG, WebP, ZIP/OOXML, OLE2) before processing.
- ZIP container decompression safety check (`inspectZipSafety`) rejecting zip-bomb ratios or excessive uncompressed size/entry counts.
- Configurable `MAX_UPLOAD_MB` upload cap, per-IP rate limiting (`RATE_LIMIT_PER_MIN`), and server concurrency cap (`maxConcurrentJobs`).
- All external CLI conversions use `execFile` with fixed argument arrays — zero shell interpolation.
- Security response headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`.

## Owner Admin Protection
- Zero hardcoded default passwords. In production `ADMIN_PASSWORD` must be set or the server refuses to start. First-run password setup works only outside production (hashed with per-user random salt using `crypto.scryptSync`).
- Admin sessions use opaque Bearer tokens stored only in JS memory (never `localStorage`) with an 8-hour TTL.
- Mutating admin API routes check request `Origin` against the configured host to defend against CSRF.

## Known Operational Limits
- **Visual Flatten Redaction** rasterizes selected pages to remove rendered text pixels inside the flattened image, **but** users should verify metadata/attachments and seek legal-grade native PDF content-stream redaction tools for classified records.
- **AdSense isolation**: The server adds the ad script only when `VITE_ADSENSE_ENABLED=true`, the publisher ID is valid, the address is the live domain and the page is on the allowed list in `src/config/adsConfig.ts`. Editors, password tools, sign-in, admin, error and policy pages never load it. Consent in the EEA, UK and Switzerland is asked by Google's certified message, which must be published in AdSense (see `ADSENSE.md`).
