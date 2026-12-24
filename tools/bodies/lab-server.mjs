// เสิร์ฟหน้าแล็บตัวละครในเครื่อง: node tools/bodies/lab-server.mjs [port]
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MAP = [['/vendor/three-addons/', 'node_modules/three/examples/jsm/'], ['/vendor/three/', 'node_modules/three/build/'], ['/lab/', 'tools/bodies/'], ['/', 'public/']];
const TYPE = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = decodeURIComponent(url.pathname);
  const [prefix, dir] = MAP.find(([p]) => path.startsWith(p));
  const file = normalize(join(ROOT, dir, path.slice(prefix.length)));
  if (!file.startsWith(normalize(ROOT))) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(Number(process.argv[2]) || 3177, '127.0.0.1');
