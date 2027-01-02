# Deploying AmchiPDF on Hostinger (`amchipdf.novesta.online`)

This guide covers both Hostinger Managed Node.js Hosting and Hostinger VPS (Docker + Nginx).

> **Important DNS safety note:** When connecting `amchipdf.novesta.online`, create or edit **only** the `A` / `AAAA` / `CNAME` record for the `amchipdf` subdomain. Do **not** touch `MX`, `TXT` (SPF/DKIM/DMARC), or root domain email records.

---

## Option A — Hostinger Managed Node.js Hosting (Quickest, Browser + Node conversions)

1. Push the project repository to GitHub/GitLab or upload the source zip.
2. In Hostinger hPanel → **Websites → Add Website → Node.js App**:
   - **Node version**: `22.x`
   - **Build command**: `npm run build`
   - **Start command**: `npm start`
3. Configure Environment Variables in hPanel (never commit real secrets to Git):
   - `PUBLIC_DOMAIN=amchipdf.novesta.online`
   - `ADMIN_PASSWORD=<strong-unique-password-16+-chars>`
   - `MAX_UPLOAD_MB=25`
   - `JOB_TTL_MINUTES=15`
   - `RATE_LIMIT_PER_MIN=30`
   - `ADSENSE_ENABLED=false` (set to `true` only after AdSense approval)
   - `ADSENSE_CLIENT_ID=` (`ca-pub-...`)
4. **Limitation on shared Managed Node.js:** System binaries (`libreoffice`, `qpdf`, `ocrmypdf`, `tesseract`, `ghostscript`) are typically unavailable. Browser tools and pure-Node `PDF → DOCX / Excel / PPTX` work fully; binary-dependent endpoints safely return HTTP `503` with install instructions.

---

## Option B — Hostinger VPS with Docker + Nginx (Recommended for Full Engine Suite)

1. Provision an Ubuntu 22.04 / 24.04 VPS (minimum 2 vCPU, 2–4 GB RAM for LibreOffice & OCR).
2. Install Docker, Docker Compose plugin, Nginx, and Certbot:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx
   ```
3. Point DNS for `amchipdf.novesta.online`:
   - Type: `A`
   - Name: `amchipdf`
   - Target: `<your-vps-ipv4>`
   - TTL: `300` (leave MX/SPF/DKIM records untouched)
4. Clone the app to `/opt/amchipdf` and create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   nano .env   # set ADMIN_PASSWORD, PUBLIC_DOMAIN, and optional ADSENSE_* vars
   ```
5. Build and launch:
   ```bash
   docker compose up -d --build
   docker compose ps
   curl -fsS http://127.0.0.1:3000/api/health
   curl -fsS http://127.0.0.1:3000/api/capabilities
   ```
6. Configure Nginx and HTTPS:
   ```bash
   sudo cp nginx.conf.example /etc/nginx/sites-available/amchipdf.novesta.online
   sudo ln -s /etc/nginx/sites-available/amchipdf.novesta.online /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d amchipdf.novesta.online
   ```
7. Enable firewall (SSH, HTTP, HTTPS only):
   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow 'Nginx Full'
   sudo ufw enable
   ```

---

## Enabling Google AdSense After Approval

1. Confirm live site serves HTTPS on `https://amchipdf.novesta.online/` with 10+ original guides and working tools.
2. Add your real publisher ID (`ca-pub-...`) and ad unit slot IDs via **Owner Admin → Ads** (`/admin/ads`) or `.env`.
3. Set `ADSENSE_ENABLED=true`.
4. Verify `/ads.txt` returns `google.com, pub-..., DIRECT, f08c47fec0942fa0`.
5. Keep ad placements disabled inside `/edit-pdf`, `/word-editor`, `/redact-pdf`, `/diagnostics`, and `/admin`.
