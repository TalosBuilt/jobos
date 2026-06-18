/**
 * Minimal static file server for the docs/ dashboard.
 * Usage: npm run preview   → http://localhost:3000
 */

import { createServer }          from 'node:http';
import { readFile }              from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath }         from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const DOCS  = join(__dir, '..', 'docs');
const PORT  = 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico':  'image/x-icon',
  '.png':  'image/png',
};

createServer(async (req, res) => {
  const url      = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = join(DOCS, url);

  // Basic path traversal guard
  if (!filePath.startsWith(DOCS)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'text/plain' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found: ' + url);
  }
}).listen(PORT, () => {
  console.log('');
  console.log('  JobOS dashboard →  http://localhost:' + PORT);
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
