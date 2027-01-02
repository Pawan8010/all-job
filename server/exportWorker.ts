// Runs one PDF export in its own process. Started by pdfExport.ts, never by hand.
import fs from 'node:fs/promises';
import { DocumentProcessingError } from './converters.ts';
import { runExport, type ExportKind } from './pdfExport.ts';

const [kind, inputPath, outputPath, title] = process.argv.slice(2);

try {
  const { buffer, ...info } = await runExport(kind as ExportKind, await fs.readFile(inputPath), title);
  await fs.writeFile(outputPath, buffer, { mode: 0o600 });
  process.stdout.write(JSON.stringify({ info }));
} catch (err) {
  if (!(err instanceof DocumentProcessingError)) throw err;
  process.stdout.write(JSON.stringify({ error: err.message }));
}
