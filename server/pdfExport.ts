import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertPdfToDocx, convertPdfToExcel, convertPdfToPptx, DocumentProcessingError } from './converters.ts';
import { runCommand } from './runCommand.ts';

const EXPORTS = {
  docx: (pdf: Buffer, title: string) => convertPdfToDocx(pdf, { title }),
  excel: (pdf: Buffer) => convertPdfToExcel(pdf),
  pptx: (pdf: Buffer, title: string) => convertPdfToPptx(pdf, title),
};

export type ExportKind = keyof typeof EXPORTS;
type ExportResult<K extends ExportKind> = Awaited<ReturnType<(typeof EXPORTS)[K]>>;

export function runExport<K extends ExportKind>(kind: K, pdf: Buffer, title = ''): Promise<ExportResult<K>> {
  return EXPORTS[kind](pdf, title) as Promise<ExportResult<K>>;
}

// Exists only next to the built server (npm run build:server).
const BUILT_WORKER = fileURLToPath(new URL('./exportWorker.js', import.meta.url));

/**
 * Converts a PDF in a separate process, so its memory is returned when it finishes and a file
 * that is too big fails alone instead of taking the website down. In development and unit
 * tests there is no built worker, and it runs in this process.
 */
export async function exportPdf<K extends ExportKind>(
  kind: K,
  pdf: Buffer,
  title = '',
  { worker = BUILT_WORKER, timeout = 90_000, heapMb = 256 } = {}
): Promise<ExportResult<K>> {
  if (!existsSync(worker)) return runExport(kind, pdf, title);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-export-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'output.bin');
  try {
    await fs.writeFile(inputPath, pdf, { mode: 0o600 });
    // The worker reads untrusted files, so it gets no passwords or API keys.
    const { ADMIN_PASSWORD: _a, GEMINI_API_KEY: _g, OPENAI_API_KEY: _o, GIPHY_API_KEY: _y, ...env } = process.env;
    let stdout: string;
    try {
      ({ stdout } = await runCommand(
        process.execPath,
        [`--max-old-space-size=${heapMb}`, worker, kind, inputPath, outputPath, title],
        {
          timeout,
          env: { ...env, NODE_OPTIONS: '', NODE_COMPILE_CACHE: path.join(os.tmpdir(), 'amchipdf-node-cache') },
        }
      ));
    } catch (err) {
      const { code, killed } = err as { code?: number | string; killed?: boolean };
      console.error(`[convert] ${kind} export ${killed ? 'timed out' : `stopped (${code})`}`);
      throw new DocumentProcessingError(
        'This PDF is too large or complex to convert here. Split it into smaller parts and try again.'
      );
    }
    const reply = JSON.parse(stdout) as { error?: string; info?: object };
    if (reply.error) throw new DocumentProcessingError(reply.error);
    return { ...reply.info, buffer: await fs.readFile(outputPath) } as ExportResult<K>;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
