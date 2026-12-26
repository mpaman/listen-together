// ท่าธีมภาพวาดหมึกของนักดาบ: วงหมึกผนึก และไม้ตายม้วนภาพหมึก · ขาวดำล้วน สีแดงมีแค่ตราประทับ
import { around, down, inn, out, pop, TAU } from './arts-base.js';

const ms = (x) => x / 1000;
const BLACK = { c1: [0.02, 0.02, 0.025], c2: [1.2, 1.15, 1.02], lit: [0.95, 0.92, 0.85] };
const DROP = { c1: [0.015, 0.015, 0.02], c2: [0.05, 0.05, 0.055] }; // หยดหมึก (ทึบ ไม่เรือง)
const SEAL = { c1: [0.95, 0.05, 0.03], c2: [1.6, 0.5, 0.3], lit: [1, 0.2, 0.1] };
const show = (n) => (k) => Math.min(1, k * 10) * Math.min(1, (1 - k) * n);

export function inkArts({ core, stage, own, spot, world, hit }) {
  const rings = new Map(); // เลขวง → ชิ้นหมึก
  const scrolls = new Map(); // คนกางภาพ → ชิ้นที่ติดตัว
  const drop = (map, key, tail) => { for (const p of map.get(key) ?? []) p.end(tail); map.delete(key); };
  // หยดหมึกกระเซ็นจากจุดหนึ่ง: ลอยโค้งแล้วตกเป็นจุดบนพื้น
  const spray = (g, at, n, far = 1.6, high = 1.1) => {
    for (let i = 0; i < core.amount(n); i += 1) {
      const a = g.rnd(0, TAU);
      const [d, up, size] = [far * g.rnd(0.3, 1), high * g.rnd(0.3, 1), g.rnd(0.05, 0.13)];
      const y = (k) => Math.max(0.05, at[1] * (1 - k) + up * 4 * k * (1 - k));
      g.put('smoke', { ...DROP, hold: 0.1, move: (k) => [at[0] + Math.cos(a) * d * out(k), y(k), at[2] + Math.sin(a) * d * out(k)], size, life: g.rnd(0.35, 0.6), a: 1, order: 19 });
    }
  };
  const blot = (g, at, size, life = 1.4) => g.put('splat', { ...DROP, at: [at[0], 0.035, at[2]], face: 'flat', size, life, a: (k) => Math.min(1, (1 - k) * 3), order: 8 });
  const stroke = (g, at, tilt, size, life = 0.34, turn = 0) => g.put('brush', { ...BLACK, at, face: 'arc', size, life, a: 1, rot: [0, turn, tilt], order: 21 });

  // ---------- วงหมึกผนึก ----------
  function inkring(e, s, ry, { at }) {
    const g = own(e, ry);
    stage.grey(0.6, ms(s.windup) + 0.25);
    stroke(g, [0, 1.05, 0.2], 0.2, 2.2);
    spray(g, [0, 1.1, 0.8], 8, 1.3);
    // หมึกพุ่งจากปลายดาบไปหาจุดที่จะวาด
    if (at) core.after(ms(s.windup) * 0.35, () => { const w = world(); const from = [e.pos.x, 1.1, e.pos.z]; w.line('ink', from, (k) => [from[0] + (at.x - from[0]) * out(k), 1.1 - out(k), from[2] + (at.z - from[2]) * out(k)], { ...BLACK, w: 0.3, life: ms(s.windup) * 0.65, p: 1.1, a: 1, order: 20 }); });
  }
  function ring({ id, at, radius, ms: until }) {
    const g = spot(at);
    const life = ms(until) + 0.3;
    const stay = (k) => Math.min(1, (1 - k) * 8);
    drop(rings, id, 0);
    stage.grey(0.45, life - 0.2);
    rings.set(id, [
      g.put('inkland', { ...BLACK, real: true, at: [0, 0.028, 0], face: 'flat', size: radius * 1.02, life, p: (k) => out(inn(0, 0.13, k)), a: stay, order: 6, seed: 5 }),
      g.put('brushring', { ...BLACK, real: true, at: [0, 0.05, 0], face: 'flat', size: radius / 0.86, life, p: (k) => out(inn(0, 0.1, k)), a: stay, order: 9, seed: 5 }),
      g.put('inkmist', { ...BLACK, real: true, at: [0, 0, 0], face: 'tube', size: (k) => [radius, 1.35 * out(inn(0.05, 0.2, k)), radius], life, a: (k) => 0.92 * stay(k), order: 16 }),
    ]);
    // ปลายพู่กันวิ่งลากรอบวง หมึกกระเซ็นตาม
    core.every(0.3, 0.03, (k) => { const p = around(radius, Math.PI / 2 - (k - 0.5) * TAU, 0.3); g.put('smoke', { ...DROP, hold: 0.1, at: p, size: 0.3, life: 0.25, a: 1, order: 19 }); spray(g, p, 2, 0.7, 0.6); });
    core.after(0.32, () => g.put('seal', { ...SEAL, real: true, at: [radius * 0.62, 0.055, radius * -0.42], face: 'flat', size: (k) => 0.3 * (1 + 1.4 * (1 - out(inn(0, 0.08, k)))), life: life - 0.32, a: stay, order: 11 }));
  }
  // มีคนข้ามเส้น: พู่กันฟันสวนตรงจุดที่ข้าม
  function inkCut({ foe, at }) {
    if (!at) return;
    const g = spot(at, foe ? Math.atan2(foe.pos.x - at.x, foe.pos.z - at.z) : 0);
    stage.hit(0.4, BLACK.lit);
    stroke(g, [0, 1.15, -0.4], 1.15, 1.7, 0.36);
    core.after(0.05, () => stroke(g, [0, 1.05, -0.4], -0.85, 1.5, 0.34));
    g.put('inksplash', { ...BLACK, at: [0, 1.1, 0.1], size: 1.35, life: 0.55, a: 1, order: 20 });
    spray(g, [0, 1, 0], 14, 1.8);
    blot(g, [0, 0, 0], 1.1, 1.6);
  }
  function ringEnd({ id, at, radius = 2.3, why }) {
    drop(rings, id, 0.05);
    if (why === 'gone' || !at) return;
    const g = spot(at);
    g.put('brushring', { ...BLACK, real: true, at: [0, 0.06, 0], face: 'flat', size: (k) => (radius / 0.86) * (1 - 0.92 * inn(0, 0.45, k) ** 2), life: 0.4, p: 1.1, a: 1, order: 10, seed: 5 });
    core.after(0.18, () => {
      stage.hit(0.5, BLACK.lit);
      for (let i = 0; i < 6; i += 1) stroke(g, [0, 0.7 + (i % 2) * 0.5, 0], 0.5 - (i % 3) * 0.5, 1.5, 0.4, (i / 6) * TAU);
      g.put('inksplash', { ...BLACK, at: [0, 1.1, 0], size: 2.1, life: 0.7, a: 1, order: 20 });
      spray(g, [0, 0.8, 0], 22, radius * 1.1, 1.6);
      blot(g, [0, 0, 0], radius, 1.8);
    });
  }

  // ---------- ไม้ตาย: ม้วนภาพหมึก ----------
  // กระดาษคลี่จากเท้าออกไปทางที่หัน พู่กันยักษ์ตวัดหนึ่งรอบ แล้วทั้งลานเป็นภาพวาด (ฉากอยู่ใน realm-shaders.js)
  function inkworld(e, s, ry, { again, at, ms: until }) {
    if (again) return stamp(at, ms(until ?? s.seal.wait), s.seal, e);
    const first = ms(s.windup);
    const g = own(e, ry);
    g.put('paper', { ...BLACK, at: [0, 0.02, 0], face: 'flat', size: 6.5, life: first + 0.7, p: (k) => 1.05 * out(inn(0, 0.75, k)), a: (k) => Math.min(1, (1 - k) * 4), order: 5, seed: 3 });
    g.put('brushring', { ...BLACK, at: [0, 0.05, 0], face: 'flat', size: (k) => 2.2 + 0.8 * k, life: first + 0.5, p: (k) => inn(0.05, 0.6, k), a: (k) => Math.min(1, (1 - k) * 5), order: 9, seed: 8 });
    for (let i = 0; i < 3; i += 1) core.after(first * (0.15 + i * 0.25), () => stroke(own(e, ry), [0, 0.8 + i * 0.45, 0], i % 2 ? -0.3 : 0.3, 1.7 + i * 0.5, 0.42, i * 2.1));
    core.every(first, 0.08, () => spray(own(e, ry), [0, 0.6, 0], 3, 2.4, 1.6));
  }
  function unroll({ e, ms: until }) {
    const life = ms(until);
    const w = world();
    const g = spot({ x: e.pos.x, z: e.pos.z });
    stage.hit(0.7, BLACK.lit, true);
    g.put('inksplash', { ...BLACK, at: [0, 1.2, 0], size: 3, life: 0.6, a: 0.95, order: 20 });
    for (let i = 0; i < 5; i += 1) stroke(g, [0, 0.35, 0], 0.08, 2.6 + i * 0.2, 0.5, (i / 5) * TAU);
    spray(g, [0, 0.8, 0], 30, 4, 2.2);
    const feet = () => [e.pos.x, e.viewY + 0.05, e.pos.z];
    drop(scrolls, e, 0);
    scrolls.set(e, [
      w.put('brushring', { ...BLACK, real: true, move: feet, face: 'flat', size: 0.95, life, p: 1.1, a: show(6), order: 9, seed: 2 }),
      w.put('timer', { ...SEAL, real: true, move: () => [e.pos.x, e.viewY + 0.06, e.pos.z], face: 'flat', size: 1.15, life, a: 0.9, order: 10 }),
    ]);
  }
  // เส้นหมึกที่พุ่งจากปลายดาบ (server เป็นคนเดินลูก)
  function inkStroke(s) {
    const w = world();
    const ry = Math.atan2(s.vx, s.vz);
    const at = () => [s.pos.x, s.pos.y - 0.15, s.pos.z];
    const tilt = w.rnd(0, 1) < 0.5 ? 0.9 : -0.9;
    const blades = [[tilt, 1.35], [-tilt * 0.4, 1.0]].map(([roll, size]) => w.put('brush', { ...BLACK, face: 'arc', move: at, size, life: 3, hold: 0.24, a: 1, rot: [0, ry, roll], order: 21 }));
    const v = Math.hypot(s.vx, s.vz) || 1;
    const tail = w.put('ink', { ...BLACK, face: 'line', ends: () => { const [x, y, z] = at(); return [[x, y, z], [x - (s.vx / v) * 1.5, y, z - (s.vz / v) * 1.5]]; }, w: 0.34, life: 3, p: 1.1, a: 0.9, order: 20 });
    let wait = 0;
    return {
      move(dt) {
        wait -= dt;
        if (wait > 0) return;
        wait = 0.05;
        const p = at();
        blot(w, p, w.rnd(0.22, 0.42), 1.1);
        spray(w, p, 1, 0.5, 0.5);
      },
      end() {
        for (const b of [...blades, tail]) b.end(0.06);
        const p = at();
        w.put('inksplash', { ...BLACK, at: p, size: 1.05, life: 0.5, a: 1, order: 20 });
        spray(w, p, 8, 1.2);
      },
    };
  }
  // ตราหยกแดงยักษ์ตกจากฟ้า ประทับลงพื้น
  function stamp(at, wait, s, e) {
    if (!at) return;
    const g = spot(at);
    const R = 1.9;
    drop(scrolls, e, 0.2);
    const fall = (k) => inn(0.1, wait / (wait + 0.75), k);
    stage.models.spawn('stamp', { map: g.map, c: SEAL, body: [0.42, 0.03, 0.025], at: (k) => [0, 7.5 * (1 - fall(k) ** 3) + 3.2 * inn(0.78, 1, k) ** 2, 0], size: R * 0.86, turn: 0.35, melt: (k) => inn(0.8, 1, k), heat: 0.1, life: wait + 0.75 });
    core.after(wait, () => {
      stage.hit(1.2, SEAL.lit, true);
      g.light([0, 1.2, 0], SEAL.lit, 24, 0.45);
      g.put('seal', { ...SEAL, at: [0, 0.05, 0], face: 'flat', rot: [0, 0.35, 0], size: R, life: 2.2, a: (k) => Math.min(1, (1 - k) * 3), order: 11 });
      for (let i = 0; i < 8; i += 1) stroke(g, [0, 0.3, 0], 0.12, R * (1.5 + (i % 2) * 0.35), 0.5, (i / 8) * TAU);
      g.put('inksplash', { ...BLACK, at: [0, 0.9, 0], size: (k) => 2.6 + pop(Math.min(1, k * 3)) * 0.5, life: 0.75, a: 1, order: 19 });
      spray(g, [0, 0.4, 0], 34, R * 1.7, 2.4);
      hit(g, SEAL, [0, 0.5, 0], 1.2, 20, 0.5);
    });
  }
  return {
    skill: { inkring, inkworld },
    steps: { 'inkring.ring': ring, 'inkring.cut': inkCut, 'inkring.ringEnd': ringEnd, 'inkworld.open': unroll },
    shot: { inkstroke: inkStroke },
    clear() { rings.clear(); scrolls.clear(); },
  };
}
