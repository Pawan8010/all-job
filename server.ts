import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  assertAdminConfigured,
  claimFirstRunAdmin,
  extractAdminToken,
  getAdminAuthStatus,
  issueAdminSession,
  requireAdminAuth,
  revokeAdminSession,
  verifyAdminPassword,
} from './server/auth.ts';
import {
  appendAuditLog,
  flushConfigNowSync,
  getConfig,
  getPublicConfig,
  recordAnalyticsEvent,
  saveConfig,
} from './server/configStore.ts';
import { TOOL_BY_SLUG, TOOL_CATALOG } from './src/data/catalog.ts';
import { GUIDE_BY_SLUG } from './src/data/guides.ts';
import { PRODUCT_PAGE_BY_SLUG } from './src/data/productPages.ts';
import {
  compressPdfWithGhostscript,
  convertOfficeToPdfWithFallback,
  convertPdfToDocx,
  convertPdfToExcel,
  convertPdfToPptx,
  DependencyMissingError,
  DocumentProcessingError,
  InvalidPasswordError,
  ocrPdfWithOcrmypdf,
  probeCapabilities,
  protectPdfWithFallback,
  unlockPdfWithFallback,
} from './server/converters.ts';
import {
  authorizeJob,
  createEphemeralJob,
  deleteJob,
  getActiveJobCount,
  getJobSummaryList,
  readJobOutput,
  runWithConcurrencyLimit,
} from './server/jobs.ts';
import {
  createRateLimiter,
  detectFileMagic,
  extractBearerToken,
  inspectZipSafety,
  sanitizeDownloadFilename,
} from './server/security.ts';
import { createAiRouter } from './server/aiRoutes.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_UPLOAD_HARD_CAP = 100 * 1024 * 1024;

const ALLOWED_OFFICE_EXTENSIONS = new Set([
  '.docx',
  '.doc',
  '.xlsx',
  '.xls',
  '.pptx',
  '.ppt',
  '.odt',
  '.ods',
  '.odp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_HARD_CAP,
    files: 1,
    fields: 8,
  },
});

const compressOptionsSchema = z.object({
  quality: z.enum(['screen', 'ebook', 'printer']).default('ebook'),
});

const docxOptionsSchema = z.object({
  title: z.string().max(120).optional(),
});

const passwordSchema = z.object({
  password: z
    .string()
    .min(1)
    .max(128)
    .refine((p) => !p.includes('\0'), 'Invalid password characters.'),
});

const ocrSchema = z.object({
  lang: z.string().regex(/^(eng|hin|mar)(\+(eng|hin|mar)){0,2}$/).default('eng'),
});

const analyticsEventSchema = z.object({
  type: z.enum(['pageview', 'visit', 'tool_run', 'tool_complete', 'tool_fail', 'download']),
  page: z.string().max(80).optional(),
  toolId: z.string().max(60).optional(),
  device: z.enum(['mobile', 'desktop']).optional(),
});

const adminConfigPatchSchema = z.object({
  branding: z
    .object({
      siteName: z.string().min(2).max(60).optional(),
      domain: z.string().max(120).optional(),
      tagline: z.string().max(140).optional(),
      supportEmail: z.string().max(120).optional(),
    })
    .optional(),
  tools: z.record(z.string(), z.boolean()).optional(),
  guides: z.record(z.string(), z.boolean()).optional(),
  ads: z
    .object({
      enabled: z.boolean().optional(),
      clientId: z.string().max(64).optional(),
      slotHome: z.string().max(40).optional(),
      slotTool: z.string().max(40).optional(),
      slotGuide: z.string().max(40).optional(),
      slotSidebar: z.string().max(40).optional(),
      autoAdsEnabled: z.boolean().optional(),
    })
    .optional(),
  limits: z
    .object({
      maxUploadMb: z.number().int().min(1).max(100).optional(),
      jobTtlMinutes: z.number().int().min(1).max(120).optional(),
      rateLimitPerMin: z.number().int().min(5).max(300).optional(),
      maxConcurrentJobs: z.number().int().min(1).max(12).optional(),
    })
    .optional(),
});

const PUBLIC_SITEMAP_PATHS = [
  '/',
  '/pdf-tools',
  '/word-tools',
  '/excel-tools',
  '/slides-tools',
  '/image-tools',
  '/sign-tools',
  '/ocr-tools',
  '/merge-pdf',
  '/split-pdf',
  '/compress-pdf',
  '/edit-pdf',
  '/organize-pdf',
  '/rotate-pdf',
  '/crop-pdf',
  '/extract-pages',
  '/remove-pages',
  '/page-numbers',
  '/watermark-pdf',
  '/sign-pdf',
  '/protect-pdf',
  '/unlock-pdf',
  '/redact-pdf',
  '/ocr-pdf',
  '/pdf-to-text',
  '/pdf-to-jpg',
  '/pdf-to-png',
  '/pdf-to-word',
  '/pdf-to-excel',
  '/pdf-to-powerpoint',
  '/word-editor',
  '/word-to-pdf',
  '/word-to-text',
  '/text-to-word',
  '/excel-to-pdf',
  '/csv-to-excel',
  '/excel-to-csv',
  '/spreadsheet-viewer',
  '/powerpoint-to-pdf',
  '/slide-preview',
  '/jpg-to-pdf',
  '/png-to-pdf',
  '/images-to-pdf',
  '/compress-image-to-kb',
  '/image-compressor',
  '/image-resizer',
  '/bulk-image-resizer',
  '/gst-calculator',
  '/sip-calculator',
  '/fd-calculator',
  '/discount-calculator',
  '/cgpa-to-percentage',
  '/days-calculator',
  '/unit-converter',
  '/number-to-words',
  '/typing-test',
  '/encoder-decoder',
  '/heic-to-jpg',
  '/svg-to-png',
  '/image-color-picker',
  '/qr-code-scanner',
  '/barcode-generator',
  '/crop-image',
  '/rotate-flip-image',
  '/watermark-image',
  '/passport-photo-maker',
  '/image-to-base64',
  '/html-to-pdf',
  '/markdown-to-pdf',
  '/compare-pdf',
  '/grayscale-pdf',
  '/flatten-pdf',
  '/pdf-metadata',
  '/qr-code-generator',
  '/invoice-generator',
  '/resume-builder',
  '/word-counter',
  '/password-generator',
  '/json-formatter',
  '/text-to-speech',
  '/age-calculator',
  '/emi-calculator',
  '/bmi-calculator',
  '/percentage-calculator',
  '/case-converter',
  '/text-diff-checker',
  '/jpg-to-png',
  '/png-to-jpg',
  '/webp-converter',
  '/tools',
  '/ai-summarizer',
  '/ai-ask-pdf',
  '/ai-writer',
  '/ai-resume-coach',
  '/ai-translator',
  '/ai-directory',
  '/google-workspace',
  '/guides',
  '/guides/how-to-merge-pdf',
  '/guides/how-to-compress-pdf',
  '/guides/how-to-split-pdf',
  '/guides/how-to-edit-pdf',
  '/guides/how-to-sign-pdf',
  '/guides/how-to-convert-word-to-pdf',
  '/guides/how-to-convert-pdf-to-word',
  '/guides/how-to-convert-images-to-pdf',
  '/guides/how-to-make-scanned-pdfs-searchable',
  '/guides/how-to-protect-pdf',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
];

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolvePublicOrigin(domain: string): string {
  const cleanDomain = domain.trim().replace(/[^a-zA-Z0-9.-]/g, '');
  if (cleanDomain) return `https://${cleanDomain}`;
  const envOrigin = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/\s]+$/.test(envOrigin)) return envOrigin;
  return 'https://amchi.novesta.online';
}

function trimSeoDescription(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= 160) return clean;
  return `${clean.slice(0, 157).replace(/\s+\S*$/, '')}...`;
}

function checkUploadSize(req: Request, res: Response): boolean {
  const maxMb = getConfig().limits.maxUploadMb || 25;
  if (req.file && req.file.size > maxMb * 1024 * 1024) {
    res.status(413).json({
      error: `The document exceeds the current ${maxMb} MB size limit.`,
      code: 'FILE_TOO_LARGE',
    });
    return false;
  }
  return true;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security & privacy headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // The QR scanner on this site may ask for the camera; embedded pages may not.
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

    const allowedOriginsRaw = process.env.AMCHIPDF_ALLOWED_ORIGINS || '';
    const allowedOrigins = allowedOriginsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Job-Token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }

    if (req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
      return res.status(204).end();
    }
    return next();
  });

  app.use(express.json({ limit: '512kb' }));

  const convertRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: Math.max(5, Math.min(300, getConfig().limits.rateLimitPerMin || 40)),
  });
  const analyticsRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    maxKeys: 25_000,
  });
  const adminLoginLimiter = createRateLimiter({ windowMs: 60_000, max: 15 });

  // Server-side AI Document Tools (Gemini Interactions API)
  app.use('/api/ai', createAiRouter());

  // Dynamic ads.txt reflecting real configured publisher ID only
  app.get('/ads.txt', (_req, res) => {
    const cfg = getConfig();
    const rawId = cfg.ads.clientId.trim();
    if (!/^ca-pub-\d{10,20}$/.test(rawId)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res
        .status(404)
        .send('# AmchiPDF ads.txt is not configured. Set ADSENSE_ENABLED=true and ADSENSE_CLIENT_ID=ca-pub-...\n');
    }
    const pubNum = rawId.replace(/^ca-/, '');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(`google.com, ${pubNum}, DIRECT, f08c47fec0942fa0\n`);
  });

  app.get('/robots.txt', (_req, res) => {
    const domain = (getConfig().branding.domain || 'amchi.novesta.online').replace(/[^a-zA-Z0-9.-]/g, '');
    const origin = resolvePublicOrigin(domain);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /account\nDisallow: /signin\nDisallow: /signup\nDisallow: /login\nDisallow: /diagnostics\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (_req, res) => {
    const domain = (getConfig().branding.domain || 'amchi.novesta.online').replace(/[^a-zA-Z0-9.-]/g, '');
    const origin = resolvePublicOrigin(domain);
    const today = new Date().toISOString().slice(0, 10);
    const SUITE_SET = new Set([
      '/pdf-tools', '/word-tools', '/excel-tools', '/slides-tools',
      '/image-tools', '/sign-tools', '/ocr-tools',
    ]);
    const urls = PUBLIC_SITEMAP_PATHS.map((p) => {
      const priority = p === '/' ? '1.0' : SUITE_SET.has(p) ? '0.9' : p.startsWith('/guides') ? '0.7' : '0.8';
      return `  <url><loc>${origin}${p}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${priority}</priority></url>`;
    }).join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
    );
  });

  // Health & public config
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const mem = process.memoryUsage();
    res.json({
      ok: true,
      service: 'AmchiPDF',
      uptimeSeconds: Math.floor(process.uptime()),
      memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
      activeJobs: getActiveJobCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/public-config', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(getPublicConfig());
  });

  app.get('/api/capabilities', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', req.query.refresh === '1' ? 'no-store' : 'public, max-age=60');
      const capabilities = await probeCapabilities(req.query.refresh === '1');
      // Public endpoint: keep install commands and server paths out of it.
      res.json(JSON.parse(JSON.stringify(capabilities, (key, value) => (key === 'installHint' || key === 'binary' ? undefined : value))));
    } catch (err) {
      next(err);
    }
  });

  // Privacy-safe analytics collector (aggregates counts only, never document content)
  app.post('/api/analytics/event', analyticsRateLimiter, (req, res) => {
    const parsed = analyticsEventSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid analytics event.' });
    }
    recordAnalyticsEvent(parsed.data);
    return res.status(204).end();
  });

  // --- Conversion endpoints ---
  const handleConversionError = (err: unknown, res: Response, next: NextFunction) => {
    if (err instanceof DependencyMissingError) {
      // Install instructions are for operators: log them, never send them to visitors.
      console.error(`[convert] missing dependency ${err.dependency}. To install: ${err.installHint}`);
      return res.status(503).json({
        error: err.message,
        code: err.code,
      });
    }
    if (err instanceof InvalidPasswordError) {
      return res.status(422).json({
        error: err.message,
        code: err.code,
      });
    }
    if (err instanceof DocumentProcessingError) {
      return res.status(422).json({
        error: err.message,
        code: err.code,
      });
    }
    if (err && typeof err === 'object' && 'code' in err && err.code === 'QUEUE_BUSY') {
      return res.status(429).json({
        error: 'The processing queue is temporarily busy. Please try again shortly.',
        code: 'QUEUE_BUSY',
      });
    }
    return next(err);
  };

  app.post('/api/convert/compress', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported. Only valid PDF files are accepted.', code: 'INVALID_MAGIC' });
      }
      const parsed = compressOptionsSchema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Invalid compression profile.', code: 'INVALID_OPTIONS' });

      const outputBuffer = await runWithConcurrencyLimit(() =>
        compressPdfWithGhostscript(req.file!.buffer, parsed.data.quality)
      );
      const outputFilename = sanitizeDownloadFilename(
        `${path.basename(req.file.originalname || 'document').replace(/\.pdf$/i, '')}-compressed`,
        'pdf'
      );
      const savedPct = req.file.size > 0
        ? Math.round(((req.file.size - outputBuffer.byteLength) / req.file.size) * 100)
        : 0;

      const { job, accessToken } = await createEphemeralJob({
        operation: 'compress',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/pdf',
        outputBuffer,
        inputBytes: req.file.size,
        metadata: { quality: parsed.data.quality, savedPercent: savedPct },
      });

      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        savedPercent: savedPct,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/pdf-to-docx', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported. Only valid PDF files are accepted.', code: 'INVALID_MAGIC' });
      }
      const parsed = docxOptionsSchema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Invalid export options.', code: 'INVALID_OPTIONS' });

      const result = await runWithConcurrencyLimit(() =>
        convertPdfToDocx(req.file!.buffer, { title: parsed.data.title || path.basename(req.file!.originalname || 'AmchiPDF Export') })
      );
      const outputFilename = sanitizeDownloadFilename(req.file.originalname, 'docx');
      const { job, accessToken } = await createEphemeralJob({
        operation: 'pdf-to-docx',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        outputBuffer: result.buffer,
        inputBytes: req.file.size,
        metadata: {
          pageCount: result.pageCount,
          paragraphCount: result.paragraphCount,
          extractedChars: result.extractedChars,
        },
      });

      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        pageCount: result.pageCount,
        paragraphCount: result.paragraphCount,
        extractedChars: result.extractedChars,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/pdf-to-excel', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported.', code: 'INVALID_MAGIC' });
      }
      const result = await runWithConcurrencyLimit(() => convertPdfToExcel(req.file!.buffer));
      const outputFilename = sanitizeDownloadFilename(req.file.originalname, 'xlsx');
      const { job, accessToken } = await createEphemeralJob({
        operation: 'pdf-to-excel',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        outputBuffer: result.buffer,
        inputBytes: req.file.size,
        metadata: { pageCount: result.pageCount, rowCount: result.rowCount },
      });

      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        pageCount: result.pageCount,
        rowCount: result.rowCount,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/pdf-to-pptx', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported.', code: 'INVALID_MAGIC' });
      }
      const result = await runWithConcurrencyLimit(() =>
        convertPdfToPptx(req.file!.buffer, path.basename(req.file!.originalname || 'AmchiSlides', '.pdf'))
      );
      const outputFilename = sanitizeDownloadFilename(req.file.originalname, 'pptx');
      const { job, accessToken } = await createEphemeralJob({
        operation: 'pdf-to-pptx',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        outputBuffer: result.buffer,
        inputBytes: req.file.size,
        metadata: { slideCount: result.slideCount },
      });

      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        slideCount: result.slideCount,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/office-to-pdf', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload an Office document.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (!ALLOWED_OFFICE_EXTENSIONS.has(ext)) {
        return res.status(415).json({ error: 'Unsupported file type. Upload DOCX, DOC, XLSX, XLS, PPTX, PPT, ODT, ODS, or ODP.', code: 'UNSUPPORTED_EXTENSION' });
      }
      const magic = detectFileMagic(req.file.buffer);
      if (magic !== 'zip' && magic !== 'ole') {
        return res.status(415).json({ error: 'File content does not match a valid Office document container.', code: 'INVALID_MAGIC' });
      }
      if (magic === 'zip') {
        const safety = inspectZipSafety(req.file.buffer);
        if (!safety.safe) {
          return res.status(400).json({ error: safety.reason || 'Document archive rejected for safety.', code: 'ZIP_BOMB_GUARD' });
        }
      }

      const converted = await runWithConcurrencyLimit(() =>
        convertOfficeToPdfWithFallback(req.file!.buffer, ext as '.docx' | '.doc' | '.xlsx' | '.xls' | '.pptx' | '.ppt' | '.odt' | '.ods' | '.odp')
      );
      const outputBuffer = converted.buffer;
      const outputFilename = sanitizeDownloadFilename(req.file.originalname, 'pdf');
      const { job, accessToken } = await createEphemeralJob({
        operation: 'office-to-pdf',
        originalFilename: path.basename(req.file.originalname || 'document'),
        outputFilename,
        mimeType: 'application/pdf',
        outputBuffer,
        inputBytes: req.file.size,
        metadata: { engine: converted.engine },
      });

      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        engine: converted.engine,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/ocr', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported.', code: 'INVALID_MAGIC' });
      }
      const parsed = ocrSchema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Choose English, Hindi or Marathi for text recognition.', code: 'INVALID_OPTIONS' });
      const outputBuffer = await runWithConcurrencyLimit(() =>
        ocrPdfWithOcrmypdf(req.file!.buffer, parsed.data.lang)
      );
      const outputFilename = sanitizeDownloadFilename(
        `${path.basename(req.file.originalname || 'document').replace(/\.pdf$/i, '')}-ocr`,
        'pdf'
      );
      const { job, accessToken } = await createEphemeralJob({
        operation: 'ocr',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/pdf',
        outputBuffer,
        inputBytes: req.file.size,
      });
      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/protect', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported.', code: 'INVALID_MAGIC' });
      }
      const parsed = passwordSchema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid password.', code: 'INVALID_PASSWORD' });
      const protectedResult = await runWithConcurrencyLimit(() =>
        protectPdfWithFallback(req.file!.buffer, parsed.data.password)
      );
      const outputBuffer = protectedResult.buffer;
      const outputFilename = sanitizeDownloadFilename(
        `${path.basename(req.file.originalname || 'document').replace(/\.pdf$/i, '')}-protected`,
        'pdf'
      );
      const { job, accessToken } = await createEphemeralJob({
        operation: 'protect',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/pdf',
        outputBuffer,
        inputBytes: req.file.size,
        metadata: { engine: protectedResult.engine },
      });
      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        engine: protectedResult.engine,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  app.post('/api/convert/unlock', convertRateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Please upload a PDF file.', code: 'NO_FILE' });
      if (!checkUploadSize(req, res)) return;
      if (detectFileMagic(req.file.buffer) !== 'pdf') {
        return res.status(415).json({ error: 'This file format is unsupported.', code: 'INVALID_MAGIC' });
      }
      const parsed = passwordSchema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Please enter the PDF password.', code: 'INVALID_PASSWORD' });
      const unlockedResult = await runWithConcurrencyLimit(() =>
        unlockPdfWithFallback(req.file!.buffer, parsed.data.password)
      );
      const outputBuffer = unlockedResult.buffer;
      const outputFilename = sanitizeDownloadFilename(
        `${path.basename(req.file.originalname || 'document').replace(/\.pdf$/i, '')}-unlocked`,
        'pdf'
      );
      const { job, accessToken } = await createEphemeralJob({
        operation: 'unlock',
        originalFilename: path.basename(req.file.originalname || 'document.pdf'),
        outputFilename,
        mimeType: 'application/pdf',
        outputBuffer,
        inputBytes: req.file.size,
        metadata: { engine: unlockedResult.engine },
      });
      return res.status(201).json({
        jobId: job.id,
        accessToken,
        state: job.state,
        operation: job.operation,
        outputFilename: job.outputFilename,
        mimeType: job.mimeType,
        inputBytes: job.inputBytes,
        outputBytes: job.outputBytes,
        engine: unlockedResult.engine,
        expiresAt: new Date(job.expiresAt).toISOString(),
        downloadUrl: `/api/jobs/${job.id}/download`,
      });
    } catch (err) {
      return handleConversionError(err, res, next);
    }
  });

  // --- Protected Job Endpoints ---
  app.get('/api/jobs/:jobId', (req, res) => {
    const auth = authorizeJob(String(req.params.jobId), extractBearerToken(req));
    if (auth.status === 'not_found') return res.status(404).json({ error: 'Your temporary download has expired.', code: 'NOT_FOUND' });
    if (auth.status === 'unauthorized') return res.status(401).json({ error: 'Unauthorized. A valid job access token is required.', code: 'UNAUTHORIZED' });
    const { job } = auth;
    return res.json({
      jobId: job.id,
      state: job.state,
      operation: job.operation,
      outputFilename: job.outputFilename,
      mimeType: job.mimeType,
      inputBytes: job.inputBytes,
      outputBytes: job.outputBytes,
      expiresAt: new Date(job.expiresAt).toISOString(),
      metadata: job.metadata || {},
    });
  });

  app.get('/api/jobs/:jobId/download', async (req, res, next) => {
    try {
      const auth = authorizeJob(String(req.params.jobId), extractBearerToken(req));
      if (auth.status === 'not_found') return res.status(404).json({ error: 'Your temporary download has expired.', code: 'NOT_FOUND' });
      if (auth.status === 'unauthorized') return res.status(401).json({ error: 'Unauthorized file access blocked.', code: 'UNAUTHORIZED' });
      const data = await readJobOutput(auth.job);
      res.setHeader('Content-Type', auth.job.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${auth.job.outputFilename.replace(/"/g, '')}"`);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Length', String(data.byteLength));
      return res.status(200).send(data);
    } catch (err) {
      return next(err);
    }
  });

  app.delete('/api/jobs/:jobId', async (req, res, next) => {
    try {
      const auth = authorizeJob(String(req.params.jobId), extractBearerToken(req));
      if (auth.status === 'not_found') return res.status(404).json({ error: 'Job not found or already deleted.', code: 'NOT_FOUND' });
      if (auth.status === 'unauthorized') return res.status(401).json({ error: 'Unauthorized.', code: 'UNAUTHORIZED' });
      await deleteJob(auth.job.id);
      return res.status(200).json({ deleted: true, jobId: auth.job.id });
    } catch (err) {
      return next(err);
    }
  });

  // --- Owner-only Admin Auth & Management APIs ---
  app.get('/api/admin/status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/setup', adminLoginLimiter, (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const outcome = claimFirstRunAdmin(password);
    if (!outcome.ok) return res.status(400).json({ error: outcome.error });
    return res.status(201).json({ token: outcome.token });
  });

  app.post('/api/admin/login', adminLoginLimiter, (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Invalid admin password.' });
    }
    const token = issueAdminSession();
    appendAuditLog('admin_login', 'Owner signed in to admin dashboard.');
    return res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    revokeAdminSession(extractAdminToken(req));
    return res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdminAuth, async (_req, res, next) => {
    try {
      const cfg = getConfig();
      const caps = await probeCapabilities(false);
      const processing = getJobSummaryList();
      const totalRevenue = cfg.revenue.reduce((sum, r) => sum + r.amountUsd, 0);
      const verifiedRevenue = cfg.revenue.filter((r) => r.verified).reduce((sum, r) => sum + r.amountUsd, 0);
      const estimatedRevenue = totalRevenue - verifiedRevenue;
      const totalCosts = cfg.costs.reduce((sum, c) => sum + c.amountUsd, 0);
      const pageRpm = cfg.analytics.pageviews > 0 ? (totalRevenue / cfg.analytics.pageviews) * 1000 : 0;

      res.json({
        config: {
          branding: cfg.branding,
          tools: cfg.tools,
          guides: cfg.guides,
          ads: cfg.ads,
          limits: cfg.limits,
        },
        analytics: cfg.analytics,
        finance: {
          totalRevenue,
          verifiedRevenue,
          estimatedRevenue,
          totalCosts,
          estimatedProfit: totalRevenue - totalCosts,
          pageRpm,
          revenue: cfg.revenue,
          costs: cfg.costs,
        },
        processing,
        capabilities: caps,
        auditLogs: cfg.auditLogs.slice(0, 60),
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/config', requireAdminAuth, (req, res) => {
    const parsed = adminConfigPatchSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid configuration update.' });
    }
    const cfg = getConfig();
    if (parsed.data.branding) cfg.branding = { ...cfg.branding, ...parsed.data.branding };
    if (parsed.data.tools) cfg.tools = { ...cfg.tools, ...parsed.data.tools };
    if (parsed.data.guides) cfg.guides = { ...cfg.guides, ...parsed.data.guides };
    if (parsed.data.ads) cfg.ads = { ...cfg.ads, ...parsed.data.ads };
    if (parsed.data.limits) cfg.limits = { ...cfg.limits, ...parsed.data.limits };
    saveConfig(cfg);
    appendAuditLog('config_updated', `Updated keys: ${Object.keys(parsed.data).join(', ')}`);
    return res.json({ ok: true, config: getPublicConfig() });
  });

  app.post('/api/admin/revenue', requireAdminAuth, (req, res) => {
    const schema = z.object({
      kind: z.enum(['revenue', 'cost']),
      period: z.string().min(4).max(20),
      amountUsd: z.number().min(0).max(1_000_000),
      label: z.string().min(1).max(100),
      verified: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid financial entry.' });

    const cfg = getConfig();
    if (parsed.data.kind === 'revenue') {
      cfg.revenue.unshift({
        id: crypto.randomUUID().slice(0, 8),
        period: parsed.data.period,
        source: 'manual',
        verified: Boolean(parsed.data.verified),
        amountUsd: parsed.data.amountUsd,
        note: parsed.data.label,
        createdAt: new Date().toISOString(),
      });
      appendAuditLog('revenue_added', `Added ${parsed.data.verified ? 'verified' : 'estimated'} revenue $${parsed.data.amountUsd.toFixed(2)} for ${parsed.data.period}`);
    } else {
      cfg.costs.unshift({
        id: crypto.randomUUID().slice(0, 8),
        period: parsed.data.period,
        label: parsed.data.label,
        amountUsd: parsed.data.amountUsd,
        createdAt: new Date().toISOString(),
      });
      appendAuditLog('cost_added', `Added cost $${parsed.data.amountUsd.toFixed(2)} (${parsed.data.label})`);
    }
    saveConfig(cfg);
    return res.status(201).json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'The uploaded file exceeds the server hard size limit.', code: 'FILE_TOO_LARGE' });
      }
      return res.status(400).json({ error: err.message, code: 'UPLOAD_ERROR' });
    }
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      return res.status(400).json({ error: 'Malformed JSON request body.', code: 'INVALID_JSON' });
    }
    console.error('[AmchiPDF API error]', err);
    return res.status(500).json({ error: 'The document could not be processed safely.', code: 'INTERNAL_ERROR' });
  });

  return app;
}

async function startServer() {
  assertAdminConfigured();
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=3600');
            }
          },
        })
      );
      const ADMIN_SPA_PATHS = new Set([
        '/admin',
        '/admin/analytics',
        '/admin/ads',
        '/admin/tools',
        '/admin/branding',
        '/admin/content',
        '/admin/processing',
        '/admin/settings',
        '/admin/logs',
      ]);
      const ACCOUNT_SPA_PATHS = new Set(['/account', '/signin', '/login', '/signup']);
      const SITEMAP_PATH_SET = new Set(PUBLIC_SITEMAP_PATHS);
      app.get('*', (req, res) => {
        const indexPath = path.join(distDir, 'index.html');
        if (!fs.existsSync(indexPath)) return res.status(404).send('Build missing');
        const cleanPath = (req.path || '/').replace(/\/+$/, '') || '/';
        const isKnown =
          SITEMAP_PATH_SET.has(cleanPath) ||
          ADMIN_SPA_PATHS.has(cleanPath) ||
          ACCOUNT_SPA_PATHS.has(cleanPath) ||
          cleanPath === '/diagnostics';
        const domain = (getConfig().branding.domain || 'amchi.novesta.online').replace(/[^a-zA-Z0-9.-]/g, '');
        const origin = resolvePublicOrigin(domain);
        let html = fs.readFileSync(indexPath, 'utf8');
        if (!isKnown) {
          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, '<title>Page Not Found (404) | AmchiPDF</title>')
            .replace(
              /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i,
              '<meta name="robots" content="noindex, follow" />'
            );
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.status(404).send(html);
        }
        if (ACCOUNT_SPA_PATHS.has(cleanPath) || cleanPath === '/diagnostics' || ADMIN_SPA_PATHS.has(cleanPath)) {
          const noIndexTitle =
            cleanPath === '/diagnostics'
              ? 'System Diagnostics | AmchiPDF'
              : ADMIN_SPA_PATHS.has(cleanPath)
              ? 'Owner Admin Console | AmchiPDF'
              : cleanPath === '/signup'
              ? 'Create Account | AmchiPDF'
              : 'Account &amp; Sign In | AmchiPDF';
          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${noIndexTitle}</title>`)
            .replace(
              /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i,
              '<meta name="robots" content="noindex, follow" />'
            );
        } else if (cleanPath !== '/' && SITEMAP_PATH_SET.has(cleanPath)) {
          const tool = TOOL_BY_SLUG.get(cleanPath);
          const productPage = PRODUCT_PAGE_BY_SLUG.get(cleanPath);
          const guide = GUIDE_BY_SLUG.get(cleanPath);
          const canonical = `${origin}${cleanPath}`;
          let pageTitle = 'AmchiPDF – Free Online Document Tools';
          let pageDesc = `Use ${TOOL_CATALOG.length} free online PDF, Office, Image, and AI document tools with zero watermarks.`;
          let routeLdGraph: Array<Record<string, unknown>> = [];

          if (tool) {
            pageTitle = `${tool.title} – Free Online Tool | AmchiPDF`;
            pageDesc = trimSeoDescription(`${tool.description} Free online, fast, and no watermarks.`);
            const suite = PRODUCT_PAGE_BY_SLUG.get(`/${tool.category}-tools`);
            const items: Array<Record<string, unknown>> = [
              { '@type': 'ListItem', position: 1, name: 'AmchiPDF', item: `${origin}/` },
            ];
            if (suite) {
              items.push({ '@type': 'ListItem', position: 2, name: suite.label, item: `${origin}${suite.slug}` });
            }
            items.push({ '@type': 'ListItem', position: suite ? 3 : 2, name: tool.title, item: canonical });
            routeLdGraph = [
              { '@type': 'BreadcrumbList', itemListElement: items },
              {
                '@type': 'SoftwareApplication',
                name: tool.title,
                description: tool.description,
                url: canonical,
                applicationCategory: 'UtilitiesApplication',
                operatingSystem: 'All',
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              },
              {
                '@type': 'FAQPage',
                mainEntity: [
                  {
                    '@type': 'Question',
                    name: `Is ${tool.title} free to use without watermarks?`,
                    acceptedAnswer: {
                      '@type': 'Answer',
                      text: `Yes. ${tool.title} is completely free on desktop and mobile with no watermarks, subscriptions, or paywalls.`,
                    },
                  },
                  {
                    '@type': 'Question',
                    name: `Are my documents kept private when using ${tool.title}?`,
                    acceptedAnswer: {
                      '@type': 'Answer',
                      text:
                        tool.execution === 'device'
                          ? `${tool.title} runs directly inside your browser memory. Your files are not uploaded to a remote server.`
                          : `${tool.title} processes files securely over HTTPS and removes temporary files automatically after you download your result.`,
                    },
                  },
                ],
              },
            ];
          } else if (productPage) {
            pageTitle = `${productPage.label} – Free Online Suite | AmchiPDF`;
            pageDesc = trimSeoDescription(productPage.description);
            routeLdGraph = [
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'AmchiPDF', item: `${origin}/` },
                  { '@type': 'ListItem', position: 2, name: productPage.label, item: canonical },
                ],
              },
            ];
          } else if (guide) {
            pageTitle = `${guide.title} | AmchiPDF Guides`;
            pageDesc = trimSeoDescription(guide.summary);
            routeLdGraph = [
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'AmchiPDF', item: `${origin}/` },
                  { '@type': 'ListItem', position: 2, name: 'Guides', item: `${origin}/guides` },
                  { '@type': 'ListItem', position: 3, name: guide.title, item: canonical },
                ],
              },
              {
                '@type': 'HowTo',
                name: guide.title,
                description: guide.summary,
                step: guide.steps.map((s, idx) => ({
                  '@type': 'HowToStep',
                  position: idx + 1,
                  name: s.heading,
                  text: s.body,
                })),
              },
              {
                '@type': 'FAQPage',
                mainEntity: guide.faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: { '@type': 'Answer', text: f.answer },
                })),
              },
            ];
          } else if (cleanPath === '/tools') {
            pageTitle = `All ${TOOL_CATALOG.length} Free PDF, AI & File Tools | AmchiPDF`;
            pageDesc = `Browse all ${TOOL_CATALOG.length} free AmchiPDF tools for PDF, Word, Excel, Slides, Images, OCR, Signatures, Resumes, Invoices, and AI.`;
          } else if (cleanPath === '/ai-directory') {
            pageTitle = 'AI Tools & Coding CLIs Directory | AmchiPDF';
            pageDesc = 'Compare top AI assistants, coding CLIs, image generators, and local AI models with verified links and best-for recommendations.';
          } else if (cleanPath === '/google-workspace') {
            pageTitle = 'Google Drive, Docs, Sheets & Slides Hub | AmchiPDF';
            pageDesc = 'Browse Google Drive files, preview Docs, Sheets, and Slides, convert to PDF or Office, and save back to Drive.';
          } else if (cleanPath === '/guides') {
            pageTitle = 'PDF & Document Guides & Tutorials | AmchiPDF';
            pageDesc = 'Step-by-step guides for merging, compressing, splitting, converting, signing, OCR, and securing PDFs.';
          } else if (cleanPath === '/about') {
            pageTitle = 'About Us | AmchiPDF';
            pageDesc = 'Learn about AmchiPDF, our mission to provide free, watermark-free document and utility tools, and our browser-first privacy approach.';
          } else if (cleanPath === '/contact') {
            pageTitle = 'Contact Us | AmchiPDF';
            pageDesc = 'Get in touch with AmchiPDF for tool feedback, bug reports, feature requests, or privacy and advertising inquiries.';
          } else if (cleanPath === '/terms') {
            pageTitle = 'Terms of Service | AmchiPDF';
            pageDesc = 'Terms governing your use of AmchiPDF free online document, office, image, and utility tools.';
          } else if (cleanPath === '/privacy') {
            pageTitle = 'Privacy & Security Policy | AmchiPDF';
            pageDesc = 'How AmchiPDF processes files locally, handles Google AdSense cookies and opt-out options, and automatically deletes temporary server files.';
          }

          const escTitle = escapeHtmlAttr(pageTitle);
          const escDesc = escapeHtmlAttr(pageDesc);
          const escCanonical = escapeHtmlAttr(canonical);
          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escTitle}</title>`)
            .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/i, `<meta name="description" content="${escDesc}" />`)
            .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i, `<meta property="og:title" content="${escTitle}" />`)
            .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i, `<meta property="og:description" content="${escDesc}" />`)
            .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i, `<meta property="og:url" content="${escCanonical}" />`)
            .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:title" content="${escTitle}" />`)
            .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:description" content="${escDesc}" />`)
            .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${escCanonical}" />`);

          if (tool && tool.keywords.length > 0) {
            const escKeywords = escapeHtmlAttr(
              [tool.title, ...tool.keywords, 'free online tool', 'AmchiPDF'].join(', ')
            );
            html = html.replace(
              /<meta\s+name="keywords"\s+content="[^"]*"\s*\/>/i,
              `<meta name="keywords" content="${escKeywords}" />`
            );
          }

          const heading = escapeHtmlAttr(pageTitle.split(/ [–|] /)[0]);
          html = html.replace(
            '<div id="root"></div>',
            () => `<div id="root"><main><h1>${heading}</h1><p>${escDesc}</p><a href="/tools">All tools</a></main></div>`
          );

          if (routeLdGraph.length > 0) {
            const safeLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': routeLdGraph }).replace(/</g, '\\u003c');
            html = html.replace(
              '</head>',
              `    <script id="amchi-route-ldjson" type="application/ld+json">${safeLd}</script>\n  </head>`
            );
          }
        }
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(html);
      });
    }
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`AmchiPDF server listening on http://localhost:${PORT}`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`Received ${signal}, flushing analytics and closing server...`);
    flushConfigNowSync();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]).endsWith(`${path.sep}server.ts`);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start AmchiPDF server:', err);
    process.exit(1);
  });
}
