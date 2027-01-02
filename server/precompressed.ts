import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { RequestHandler } from 'express';

/** Sends the .br copy that vite.config.ts made next to a file, when the browser accepts Brotli. */
export function servePrecompressed(distDir: string): RequestHandler {
  // Listed once at the start, so an address can only ever reach these files.
  const copies = new Set<string>();
  for (const folder of ['assets', 'ocr']) {
    const root = path.join(distDir, folder);
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (name.endsWith('.br')) copies.add(`/${folder}/${name.split(path.sep).join('/')}`);
    }
  }

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const copy = `${req.path}.br`;
    if (!copies.has(copy) || !req.acceptsEncodings('br')) return next();
    res.type(path.extname(req.path));
    res.setHeader('Content-Encoding', 'br');
    res.vary('Accept-Encoding');
    return res.sendFile(path.join(distDir, copy), {
      acceptRanges: false,
      cacheControl: false,
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  };
}
