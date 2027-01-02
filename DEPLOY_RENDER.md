# Put AmchiPDF on Render

`render.yaml` holds the settings. Render builds the site from the `Dockerfile`, so LibreOffice, Ghostscript, qpdf and OCR are included.

## 1. Create the site
1. Push this code to GitHub.
2. In Render choose **New > Blueprint**, connect the repository and pick the branch that has `render.yaml`.
3. Leave `GEMINI_API_KEY`, `GIPHY_API_KEY` and `GOOGLE_SITE_VERIFICATION` empty if you do not have them.
4. Press **Apply**. The first build is slow because LibreOffice is large.
5. Open the `https://....onrender.com` address Render shows.

The admin password is made for you: **amchipdf > Environment > ADMIN_PASSWORD**. The admin page is `/admin`.

## 2. Check it
- `/api/health` shows `"ok":true`.
- `/api/capabilities` shows `"available":true` for ghostscript, libreoffice, qpdf, tesseract and ocrmypdf.
- Try Compress PDF, Word to PDF, Protect PDF and OCR PDF with a small file.

## 3. Free or paid
| | Free | 1c-2g |
|---|---|---|
| Memory | 512 MB | 2 GB |
| Sleeps after 15 idle minutes | Yes, then about 1 minute to wake | No |
| Tools that run in the browser | Fine once awake | Fine |
| Office to PDF, OCR, Compress | May fail or restart the site | Suitable |

Measured on a Windows computer with the built server: about 70 MB when idle and after several PDF to Word, Excel or PowerPoint conversions, including a 300-page PDF. Each of those conversions runs in its own process, so its memory is returned when it finishes. LibreOffice and OCR still need memory of their own while they run.

To upgrade, change `plan`, `MAX_CONCURRENT_JOBS`, `MAX_UPLOAD_MB` and `NODE_OPTIONS` in `render.yaml` as its comments say. Prices: https://render.com/pricing

## 4. Settings that stay
Without a Render disk, changes made in `/admin` and visitor counts are lost at every restart. Set lasting values under **Environment** instead: `ADSENSE_ENABLED`, `ADSENSE_CLIENT_ID`, `ADSENSE_SLOT_HOME`, `ADSENSE_SLOT_TOOL`, `ADSENSE_SLOT_GUIDE`, `ADSENSE_SLOT_SIDEBAR`.

A disk has not been set up or tested. The site runs as a non-root user, so the disk's folder must be writable by user id 1001.

## 5. Your own address
1. In Render: **amchipdf > Settings > Custom Domains**, add your address.
2. At your domain provider add a **CNAME** record from that name to your `....onrender.com` address. Remove any `AAAA` record for the same name. Do not change MX or TXT records.
3. Press **Verify**. HTTPS is set up for you.
4. Add `PUBLIC_DOMAIN` under **Environment** with your address and no `https://`. Until then the site uses its onrender.com address in Google tags and the sitemap.
5. For Google sign-in and Drive, add the address in Firebase under **Authentication > Settings > Authorized domains**.
