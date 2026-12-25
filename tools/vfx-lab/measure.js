// วัดต้นทุนจริงของฉากสองคนออกท่าพร้อมกัน: ชิ้นวาด เวลาคิดของ CPU และเวลารวมจนการ์ดจอวาดเสร็จ
// เทียบสามแบบ: ไม่มีเอฟเฟกต์ / ชุดเดิม / ชุดใหม่ · เรียกจาก measure.mjs
import { setSurfaceDetail } from '/lounge-surface.js';
import { createView } from './view.js';

const none = () => new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : () => {}) });
const pick = (list, k) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * k))];
const round = (n) => Math.round(n * 100) / 100;

export async function measure({ set, cls, width = 1280, height = 720 }) {
  setSurfaceDetail(false);
  const make = set === 'none' ? none : set === 'old' ? (await import('./old-system.js')).createOldSystem : (await import('./new-system.js')).createNewSystem;
  const view = createView(document.createElement('canvas'), make, { calm: () => false });
  view.resize(width, height, 1);
  await view.setMove('duo', cls);
  const rows = [];
  // รอบแรกทิ้ง เพราะมีเวลาส่งข้อมูลเข้าการ์ดจอครั้งแรกปนอยู่ · รอบหลังเก็บจริง
  for (let round_ = 0; round_ < 4; round_ += 1) {
    view.start();
    view.draw();
    view.finish();
    while (view.time < view.length) {
      const a = performance.now();
      view.step(1 / 60);
      const b = performance.now();
      const info = view.draw();
      view.finish();
      const c = performance.now();
      if (round_) rows.push({ step: b - a, all: c - a, calls: info.calls, tris: info.triangles });
    }
  }
  const all = rows.map((r) => r.all);
  return { set, cls, frames: rows.length, callsAvg: round(rows.reduce((n, r) => n + r.calls, 0) / rows.length), callsMax: Math.max(...rows.map((r) => r.calls)), trisMax: Math.max(...rows.map((r) => r.tris)), stepAvg: round(rows.reduce((n, r) => n + r.step, 0) / rows.length), frameMid: round(pick(all, 0.5)), frameP95: round(pick(all, 0.95)), frameMax: round(Math.max(...all)) };
}
