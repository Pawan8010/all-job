import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {promisify} from 'util';
import zlib from 'zlib';
import {defineConfig} from 'vite';

/** What the text reader (OCR) needs, by its address on this site. Keep the folder equal to OCR_FILES in src/lib/ocrBrowser.ts. */
const modules = path.resolve(import.meta.dirname, 'node_modules');
const OCR_FOLDER = '/ocr/v7/';
const OCR_FILES: Record<string, string> = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  ...Object.fromEntries(
    ['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map((kind) => [`tesseract-core-${kind}.wasm.js`, `tesseract.js-core/tesseract-core-${kind}.wasm.js`])
  ),
  ...Object.fromEntries(
    ['eng', 'hin', 'mar'].map((lang) => [`${lang}.traineddata.gz`, `@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`])
  ),
};

/** Writes .br copies, so the server does not compress the same files for every visitor. */
async function compressFolder(folder: string): Promise<void> {
  const compress = promisify<Buffer, zlib.BrotliOptions, Buffer>(zlib.brotliCompress);
  const files = fs.readdirSync(folder, {recursive: true, encoding: 'utf8'}).filter((name) => /\.(js|mjs|css|svg)$/.test(name));
  await Promise.all(
    files.map(async (name) => {
      const file = path.join(folder, name);
      const data = fs.readFileSync(file);
      if (data.length < 1024) return;
      const quality = data.length > 1_000_000 ? 9 : 11;
      fs.writeFileSync(`${file}.br`, await compress(data, {params: {[zlib.constants.BROTLI_PARAM_QUALITY]: quality}}));
    })
  );
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'ocr-files-while-developing',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const source = OCR_FILES[(req.url || '').split('?')[0].replace(OCR_FOLDER, '')];
            if (!source || !req.url?.startsWith(OCR_FOLDER)) return next();
            res.setHeader('Content-Type', source.endsWith('.js') ? 'text/javascript' : 'application/gzip');
            fs.createReadStream(path.join(modules, source)).pipe(res);
          });
        },
      },
      {
        name: 'ocr-files-and-compression',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (error || !fs.existsSync(path.join(distDir, 'assets'))) return;
          const ocrDir = path.join(distDir, OCR_FOLDER);
          fs.mkdirSync(ocrDir, {recursive: true});
          for (const [name, source] of Object.entries(OCR_FILES)) fs.copyFileSync(path.join(modules, source), path.join(ocrDir, name));
          await compressFolder(path.join(distDir, 'assets'));
          await compressFolder(ocrDir);
        },
      },
    ],
    // Pre-bundle React, JSX runtime, UI/chart, and Firebase libraries at boot so
    // lazy route discovery with HMR disabled cannot split React across .vite/deps hashes.
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'recharts',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'docx',
        'jszip',
        'mammoth',
        'pdf-lib',
        'pdfjs-dist',
        'qrcode',
        'xlsx',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
