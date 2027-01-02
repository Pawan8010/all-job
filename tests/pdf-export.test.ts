import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import JSZip from 'jszip';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { exportPdf } from '../server/pdfExport.ts';
import { runCommand } from '../server/runCommand.ts';
import { createSamplePdf } from '../src/lib/pdfEngine.ts';

// Inside node_modules so the built worker finds its packages.
const outdir = path.resolve('node_modules/.cache/pdf-export-test');
const worker = path.join(outdir, 'exportWorker.js');

describe('PDF exports in a separate process', () => {
  let pdf: Buffer;
  beforeAll(async () => {
    await build({
      entryPoints: ['server/exportWorker.ts'],
      outdir,
      bundle: true,
      platform: 'node',
      format: 'esm',
      packages: 'external',
    });
    pdf = Buffer.from(await createSamplePdf('Export'));
  }, 30_000);
  afterAll(() => fs.rmSync(outdir, { recursive: true, force: true }));

  it('gives the same results as converting in this process', async () => {
    for (const [kind, entry] of [
      ['docx', 'word/document.xml'],
      ['excel', 'xl/workbook.xml'],
      ['pptx', 'ppt/presentation.xml'],
    ] as const) {
      const apart = await exportPdf(kind, pdf, 'Title', { worker });
      const here = await exportPdf(kind, pdf, 'Title', { worker: 'missing' });
      expect({ ...apart, buffer: null }, kind).toEqual({ ...here, buffer: null });
      expect((await JSZip.loadAsync(apart.buffer)).file(entry), kind).toBeTruthy();
    }
  }, 60_000);

  it('explains damaged files, and files that need too much time or memory', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(exportPdf('docx', Buffer.from('%PDF-1.7\ngarbage'), '', { worker })).rejects.toThrow(/corrupted/);
    await expect(exportPdf('docx', pdf, '', { worker, timeout: 1 })).rejects.toThrow(/too large or complex/);
    await expect(exportPdf('docx', pdf, '', { worker, heapMb: 8 })).rejects.toThrow(/too large or complex/);
    log.mockRestore();
  }, 60_000);
});

describe('runCommand', () => {
  const node = (code: string, timeout = 10_000) => runCommand(process.execPath, ['-e', code], { timeout });

  it('returns output, exit codes and missing programs like execFile', async () => {
    expect((await node('console.log("hi")')).stdout.trim()).toBe('hi');
    await expect(node('process.exit(3)')).rejects.toMatchObject({ code: 3, killed: false });
    await expect(runCommand('no-such-program', [], { timeout: 1000 })).rejects.toMatchObject({ code: 'ENOENT' });
  });

  // Process groups do not exist on Windows.
  it.skipIf(process.platform === 'win32')('a timeout also stops programs the command started', async () => {
    const err = await node(
      `const c = require('child_process').spawn('sleep', ['60']); console.log(c.pid); setInterval(() => {}, 1000)`,
      1500
    ).catch((e: unknown) => e as { killed: boolean; stdout: string });
    expect(err).toMatchObject({ killed: true });
    const pid = Number((err as { stdout: string }).stdout);
    await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow(), 3000);
  });
});
