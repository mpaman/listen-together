// เสิร์ฟหน้าแล็บเอฟเฟกต์ในเครื่อง: node tools/vfx-lab/server.mjs [port]
// ผูกกับ 127.0.0.1 เท่านั้น เครื่องอื่นในเน็ตเวิร์กเข้าไม่ได้
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(fileURLToPath(new URL('../../', import.meta.url)));
const MAP = [
  ['/vendor/three-addons/', 'node_modules/three/examples/jsm/'],
  ['/vendor/three/', 'node_modules/three/build/'],
  ['/lab/', 'tools/vfx-lab/'],
  ['/', 'public/'],
];
const TYPE = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const PORT = Number(process.argv[2]) || 3188;

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') return res.writeHead(302, { location: '/lab/index.html' }).end();
  const [prefix, dir] = MAP.find(([p]) => path.startsWith(p));
  const file = normalize(join(ROOT, dir, path.slice(prefix.length)));
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORT, '127.0.0.1', () => console.log(`แล็บเอฟเฟกต์: http://127.0.0.1:${PORT}/`));
