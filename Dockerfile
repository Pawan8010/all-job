FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS runner
WORKDIR /app

# Install optional server-side document conversion engines.
# License notes:
#   ghostscript: AGPL-3.0 (review commercial obligations or replace with dual-licensed engine)
#   libreoffice: MPL-2.0
#   qpdf: Apache-2.0
#   tesseract-ocr: Apache-2.0
#   ocrmypdf: MPL-2.0
#   poppler-utils: GPL-2.0+
RUN apt-get update && apt-get install -y --no-install-recommends \
    ghostscript \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    fonts-liberation \
    fonts-noto-core \
    qpdf \
    tesseract-ocr \
    tesseract-ocr-hin \
    tesseract-ocr-mar \
    ocrmypdf \
    poppler-utils \
    curl \
  && rm -rf /var/lib/apt/lists/*

# A finished LibreOffice profile. Each conversion copies it, which is quicker than making a new one.
RUN echo profile > /tmp/p.txt \
  && soffice -env:UserInstallation=file:///opt/libreoffice-profile --headless --convert-to pdf --outdir /tmp /tmp/p.txt \
  && rm -f /tmp/p.txt /tmp/p.pdf /opt/libreoffice-profile/.lock \
  && chmod -R a+rX /opt/libreoffice-profile

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/build ./build
COPY --from=builder /app/public ./public

# Create non-root runtime user and persistent config/temp dirs
RUN useradd -m -u 1001 amchi \
  && mkdir -p /app/data /tmp/amchipdf-jobs \
  && chown -R amchi:amchi /app/data /tmp/amchipdf-jobs

USER amchi

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" || exit 1

# Runs the built server. Loading the TypeScript directly uses about four times the memory.
CMD ["node", "build/server.js"]
