// ถ่ายภาพหลายช่วงเวลาต่อกันเป็นแผ่นเดียว: ?set=old|new&jobs=sword:combo:0.3,0.4;...&theme=stone
import { createView } from './view.js';
import { setSurfaceDetail } from '/lounge-surface.js';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w')) || 400;
const H = Number(q.get('h')) || 300;

async function run() {
  setSurfaceDetail(false);
  const make = q.get('set') === 'old' ? (await import('./old-system.js')).createOldSystem : (await import('./new-system.js')).createNewSystem;
  const canvas = document.createElement('canvas');
  const view = createView(canvas, make, { calm: () => q.has('calm') });
  view.setBloom(q.get('bloom') !== '0');
  view.resize(W, H, 1);
  view.world.setTheme(q.get('theme') ?? 'stone');
  if (q.has('yaw')) view.cam.yaw = Number(q.get('yaw'));
  if (q.has('pitch')) view.cam.pitch = Number(q.get('pitch'));
  if (q.has('dist')) view.cam.dist = Number(q.get('dist'));
  const jobs = q.get('jobs').split(';').map((j) => j.split(':'));
  const per = Number(q.get('per')) || 0; // per = วางกี่ท่าต่อแถว (แต่ละท่ามีภาพเดียว)
  const cols = per || Math.max(...jobs.map((j) => j[2].split(',').length));
  const sheet = document.createElement('canvas');
  sheet.width = cols * W;
  sheet.height = (per ? Math.ceil(jobs.length / per) : jobs.length) * H;
  const pen = sheet.getContext('2d');
  pen.font = '600 15px sans-serif';
  const calls = [];
  for (const [n, [cls, move, times]] of jobs.entries()) {
    const row = per ? Math.floor(n / per) : n;
    await view.setMove(move, cls);
    for (const [k, t] of times.split(',').map(Number).entries()) {
      const col = per ? n % per : k;
      view.seek(t);
      const info = view.draw();
      calls.push(info.calls);
      pen.drawImage(canvas, col * W, row * H);
      pen.fillStyle = 'rgba(0,0,0,.55)';
      pen.fillRect(col * W, row * H, 170, 22);
      pen.fillStyle = '#fff';
      pen.fillText(`${cls} ${move} ${t}s`, col * W + 6, row * H + 16);
    }
  }
  document.body.dataset.calls = calls.join(',');
  document.body.dataset.shot = sheet.toDataURL('image/jpeg', 0.9);
}
if (q.has('jobs')) run().catch((e) => (document.body.dataset.error = `${e.message} ${e.stack}`));
