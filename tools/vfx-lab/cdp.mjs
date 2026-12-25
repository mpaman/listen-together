// คุม Chrome แบบไม่มีหน้าต่างผ่าน CDP ใช้ตรวจหน้าแล็บจริง (จอมือถือ กดปุ่ม จับเวลา) · ไม่ใช้ไลบรารีเพิ่ม
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openPage(url, { width = 1440, height = 900, mobile = false, reduced = false, scale = 1 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'vfx-'));
  const chrome = spawn(CHROME, ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank']);
  const base = await new Promise((ok, no) => {
    chrome.stderr.on('data', (d) => {
      const m = /ws:\/\/([^/]+)\//.exec(d);
      if (m) ok(m[1]);
    });
    setTimeout(() => no(new Error('Chrome ไม่เปิด')), 15000);
  });
  const page = (await (await fetch(`http://${base}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  const waits = new Map();
  const logs = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) waits.get(m.id)?.(m);
    else if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description ?? 'exception');
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
  };
  const send = (method, params = {}) => new Promise((ok) => {
    waits.set(++id, ok);
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Page.navigate', { url });
  const run = async (code) => {
    const { result } = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  return {
    logs,
    run,
    send,
    ready: () => run(`const end = Date.now() + 20000; while (Date.now() < end) { const n = document.getElementById('note'); if (n && !n.textContent) return true; await new Promise(r => setTimeout(r, 100)); } return document.getElementById('note')?.textContent;`),
    async shot(path) {
      const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      await writeFile(path, Buffer.from(result.data, 'base64'));
    },
    async close() {
      ws.close();
      chrome.kill();
      await sleep(500);
      await rm(dir, { recursive: true, force: true }).catch(() => {}); // Chrome บางทียังจับไฟล์อยู่ ปล่อยให้ระบบเก็บเอง
    },
  };
}
