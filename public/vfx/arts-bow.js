// นักธนู: ลมกับนกพายุ
import { throwPoint } from '../arena-rules.js';
import { around, down, hang, inn, out, TAU, TINT } from './arts-base.js';

const THORN = 7;

export function bowArts({ fx, core, stage, kit, own, spot, world, boom, gather, hit, star }) {
  const G = () => TINT.gale;
  const ringAhead = (g, z, size, life = 0.3) => g.put('ring', { ...G(), at: [0, 1.1, z], face: 'quad', size: (k) => size * (0.35 + out(k) * 0.65), life, a: down });

  function cyclone(e, s, ry) {
    const hitAt = s.windup / 1000;
    gather(own(e, ry), G(), [0, 1.1, 0.4], hitAt * 0.8, 10);
    core.after(hitAt, () => {
      const g = own(e, ry);
      ringAhead(g, 0.7, 1);
      g.light([0, 1.1, 0.7], G().lit, 16, 0.3);
    });
  }
  // vx, vz = พายุเคลื่อนไปทางไหน (ต้องไปพร้อมวงดูดที่ server คิด)
  function storm({ x, z, radius, ms, vx = 0, vz = 0 }) {
    const g = spot({ x, z });
    const from = core.clock();
    const go = (y = 0, dx = 0, dz = 0) => { const t = core.clock() - from; return [vx * t + dx, y, vz * t + dz]; };
    const life = ms / 1000 + 0.15;
    const grow = (k) => out(inn(0, 0.2, k));
    stage.hit(0.4, G().lit);
    g.light([0, 1.2, 0], G().lit, 20, life);
    for (const [w, h, a] of [[1.35, 3.3, 0.95], [0.75, 2.7, 0.8]]) g.put('tornado', { ...G(), move: () => go(), face: 'funnel', size: (k) => [w * grow(k), h * grow(k), w * grow(k)], life, a: (k) => a * Math.min(1, (1 - k) * 5) });
    g.put('spiral', { ...G(), move: () => go(0.05), size: radius, life, face: 'flat', p: 2.4, a: (k) => 0.85 * Math.min(1, (1 - k) * 4) });
    g.rock(12, { at: [0, 0, 0], r: 1.2, speed: 2, up: 6.5 });
    // ใบไม้ถูกหอบวนขึ้นไปในตัวพายุ
    stage.models.spawn('petals', { map: g.map, c: { c1: [0.3, 1.1, 0.35], c2: [1.5, 1.7, 0.7] }, life, n: 110, fly: ([a, b, c, d], k, t) => {
      const up = (d + t * (0.5 + c * 0.5)) % 1;
      const r = 0.35 + up * 1.5 * (0.6 + b * 0.6);
      const q = a * 6.28 + t * (7 - up * 3);
      return g.map(go(up * 3.3, Math.cos(q) * r, Math.sin(q) * r)).concat(0.8 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 5));
    } });
    core.every(ms / 1000, 0.06, () => g.burst(9, { ...G(), at: go(0.2), ring: [1, radius], speed: [0, 1], g: -5, to: go(1.6), pull: 9, orbit: 26, life: [0.4, 0.8], mix: 0.25 }));
  }

  // กับดัก: เถาหนามแทงขึ้นล้อมปากกับดัก แล้วมุดกลับ เหลือวงเวทบอกว่ากำลังจะพร้อม
  function trap(e, s, ry) {
    core.after(s.windup / 1000, () => {
      const g = own(e, ry);
      const R = s.radius + 0.35;
      const life = s.arm / 1000;
      g.put('wave', { ...G(), at: [0, 0.05, 0], size: R * 1.4, life: 0.45, face: 'flat', a: 1 });
      g.put('rune', { ...G(), at: [0, 0.05, 0], size: (k) => R * (1.35 - 0.35 * out(inn(0, 0.3, k))), life: life + 0.12, face: 'flat', a: hang(5) });
      kit.crown('crystal', e.pos.x, e.pos.z, { n: 9, r: s.radius * 0.95, h: 0.5, w: 0.13, leanOut: -0.55, body: kit.pal.bow.deep, hot: kit.pal.bow.accent, glow: -0.8, life: 0.8, step: 0.015 });
      for (let i = 0; i < THORN; i += 1) {
        const p = around(R, (i / THORN) * TAU, 0.05);
        const q = around(R * 0.75, ((i + 1.6) / THORN) * TAU, 0.5);
        g.line('thread', p, q, { ...G(), w: 0.06, life: 0.6, p: (k) => inn(0, 0.3, k), a: (k) => Math.min(1, (1 - k) * 4) });
      }
      g.burst(30, { ...G(), at: [0, 0.1, 0], ring: [0.3, R], speed: [0.4, 2], g: -2.4, life: [0.4, 0.9] });
      g.light([0, 0.6, 0], G().lit, 14, 0.35);
    });
  }

  function volley(e, s, ry) {
    const hitAt = s.windup / 1000;
    gather(own(e, ry), G(), [0, 1.1, 0.4], hitAt * 0.8, 10);
    core.after(hitAt, () => {
      const g = own(e, ry);
      g.light([0, 1.1, 0.8], G().lit, 20, 0.3);
      star(g, G(), [0, 1.15, 0.7], 1.2);
      for (let i = 0; i < s.count; i += 1) {
        const turn = (i - (s.count - 1) / 2) * s.spread;
        ringAhead(own(e, ry + turn), 0.9, 0.55, 0.32);
        ringAhead(own(e, ry + turn), 1.6, 0.36, 0.36);
      }
      g.put('slash', { ...G(), at: [0, 1.05, 0], face: 'arc', size: 1.7, life: 0.3, a: 0.8, rot: [0, 0, 0] });
    });
  }
  // ลูกศรแยกลม (server เป็นคนเดินลูก)
  function galeShot(s) {
    const w = world();
    const v = Math.hypot(s.vx, s.vz) || 1;
    const dir = [s.vx / v, s.vz / v];
    const at = (back) => [s.pos.x - dir[0] * back, s.pos.y, s.pos.z - dir[1] * back];
    const parts = [
      w.put('comet', { ...G(), face: 'line', ends: () => [at(-0.2), at(2.1)], w: 0.26, life: 3, hold: 0.2, a: 1.2, order: 21 }),
      w.put('orb', { ...G(), move: () => at(0), size: 0.26, life: 3, hold: 0.2, a: 0.9, order: 22 }),
    ];
    let wait = 0;
    return {
      move(dt) {
        wait -= dt;
        if (wait > 0) return;
        wait = 0.05;
        w.put('ring', { ...G(), at: at(0.3), face: 'quad', rot: [0, Math.atan2(s.vx, s.vz), 0], size: (k) => 0.12 + k * 0.3, life: 0.28, a: (k) => 0.7 * (1 - k) });
        w.burst(4, { ...G(), at: at(0.2), speed: [0.2, 1.4], g: 1, life: [0.2, 0.5] });
      },
      end() {
        for (const p of parts) p.end(0.05);
        hit(w, G(), at(0), 0.95, 22, 0.25);
      },
    };
  }

  // ---------- ศรทะลวงนภา: วงเวทซ้อนหน้าคันธนู แล้วลำแสงทะลุลาน ----------
  function skybeam(e, s, ry, { at }) {
    const c = G();
    const first = s.windup / 1000;
    const total = s.hits.at(-1).at / 1000 + 0.22;
    const g = spot(at ?? e.pos, ry);
    const L = s.length;
    const Y = 1.1;
    stage.dim(0.28, first + total, 4.5);
    const gate = (z, size, from) => core.after(from, () => {
      const life = first - from + total;
      const turn = g.rnd(0, 3);
      g.put('rune', { ...c, at: [0, Y, z], face: 'quad', rot: (k) => [0, 0, turn + k * 2.4], size: (k) => size * out(inn(0, 0.18, k)), life, a: (k) => Math.min(1, (1 - k) * 8), order: 20 });
    });
    gate(1, 1.05, 0.05);
    gate(1.7, 0.78, first * 0.32);
    gate(2.4, 0.52, first * 0.6);
    g.put('spiral', { ...c, at: [0, 0.05, 0], size: 1.7, life: first, face: 'flat', p: 2.4, a: (k) => 0.7 * Math.min(1, k * 4) });
    g.put('tornado', { ...c, at: [0, 0, 0], face: 'funnel', size: [1.15, 2.7, 1.15], life: first, a: (k) => 0.5 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 4) });
    gather(g, c, [0, Y, 0.5], first * 0.85, 14);
    // เส้นเล็งบาง ๆ ก่อนยิง: คนที่ยืนอยู่ในแนวเห็นว่าโดนเล็ง
    g.line('thread', [0, Y, 0.6], [0, Y, L], { ...c, w: 0.05, life: first, p: (k) => inn(0.3, 0.55, k), a: 0.6 });
    core.after(first, () => {
      stage.hit(1.2, c.lit, true);
      const w = (k) => (s.radius + 0.2) * (0.35 + 0.65 * out(inn(0, 0.12, k))) * (1 - inn(0.82, 1, k) * 0.95);
      const reach = (k) => L * out(inn(0, 0.14, k));
      g.put('laser', { ...c, face: 'line', w, life: total, p: L, a: 0.5, order: 21, ends: (k) => [[0, Y, 0.5], [0, Y, 0.6 + reach(k)]] });
      g.put('rift', { ...c, at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: (k) => [(L / 2) * out(inn(0, 0.14, k)), 1, 0.75], life: total + 0.5, a: (k) => Math.min(1, (1 - k) * 3), p: 0.02, order: 12 });
      star(g, c, [0, Y, 0.7], 1.8);
      g.light([0, 1.4, 2.5], c.lit, 13, total + 0.2);
      for (let i = 0; i < 7; i += 1) core.after(i * 0.035, () => {
        const z = 1.6 + i * 2;
        g.put('ring', { ...c, at: [0, Y, z], face: 'quad', size: (k) => 0.6 + out(k) * 1.4, life: 0.5, a: down });
        g.rock(4, { at: [0, 0, z], r: 0.6, speed: 3.4, up: 4.5 });
      });
      s.hits.forEach((h, i) => core.after(h.at / 1000, () => {
        stage.hit(0.45, c.lit);
        g.put('ring', { ...c, move: (k) => [0, Y, 1 + k * L * 0.9], face: 'quad', size: 1.15, life: 0.34, a: down });
        for (let z = 1.5 + (i % 2); z < L; z += 2.6) g.burst(9, { ...c, at: [0, Y, z], speed: [2, 6], dir: [g.rnd(-1, 1), 0.7, 0.8], cone: 0.8 });
      }));
    });
    core.after(first + total, () => core.every(0.3, 0.05, (k) => g.burst(12, { ...c, at: [0, Y, 1 + k * (L - 2)], speed: [0.4, 2.4], g: -1.6, life: [0.5, 1.1] })));
  }

  // ---------- วิหควายุ: นกแสงบินไปแล้วโฉบกลับ ----------
  function stormbird(e, s, ry, { at, reach = s.reach }) {
    const c = G();
    const first = s.windup / 1000;
    const sec = (s.out + s.ret) / 1000;
    const from = at ?? e.pos;
    const w = world();
    const start = core.clock() + first;
    const flown = () => Math.min(1, Math.max(0, (core.clock() - start) / sec));
    const height = (k) => 1.15 + 0.25 * Math.sin(k * 9) + 0.9 * inn(0.9, 1, k) + 0.7 * (1 - inn(0, 0.12, k));
    const path = (k) => {
      const p = throwPoint(from, ry, { ...s, reach }, k);
      return [p.x, height(k), p.z];
    };
    const heading = (k) => {
      const a = path(Math.max(0, k - 0.012));
      const b = path(Math.min(1, k + 0.012));
      return Math.atan2(b[0] - a[0], b[2] - a[2]);
    };
    const show = (k) => Math.min(1, k * 14) * Math.min(1, (1 - k) * 9);
    stage.dim(0.4, first, 4);
    core.after(first, () => stage.dim(0.62, sec));
    // ก่อนปล่อย: ปีกกางหลังคนยิง
    const g = own(e, ry);
    for (const side of [1, -1]) g.put('wing', { ...c, at: [side * 0.1, 1.35, -0.25], face: 'wing', size: (k) => [side * 1.7 * out(inn(0, 0.5, k)), 1, 0.95], rot: (k) => [-1.1, 0, side * (0.75 - 0.5 * k)], life: first + 0.05, a: (k) => 0.75 * Math.min(1, k * 3), order: 17 });
    gather(g, c, [0, 1.3, 0.3], first * 0.85, 13);
    g.put('spiral', { ...c, at: [0, 0.05, 0], size: 1.8, life: first, face: 'flat', p: 2.4, a: (k) => 0.8 * Math.min(1, k * 4) });
    core.after(first, () => {
      stage.hit(0.9, c.lit);
      star(g, c, [0, 1.3, 0.6], 2);
      const flap = () => 0.35 + 0.5 * Math.sin(core.clock() * 17);
      const o = { ...c, real: true, life: sec, order: 21 };
      for (const side of [1, -1]) {
        w.put('wing', { ...o, face: 'wing', move: () => path(flown()), size: [side * (s.radius + 0.7), 1, 1.15], rot: () => [0, heading(flown()), side * flap()], a: (k) => 0.95 * show(k) });
        w.put('wing', { ...o, face: 'wing', move: () => path(flown()), size: [side * 0.55, 1, 1.15], rot: () => { const h = heading(flown()); return [0, h + side * 2.75, side * 0.15]; }, a: (k) => 0.9 * show(k), order: 20 });
      }
      const nose = (d) => () => {
        const k = flown();
        const h = heading(k);
        const p = path(k);
        return [p[0] + Math.sin(h) * d, p[1], p[2] + Math.cos(h) * d];
      };
      w.put('comet', { ...o, face: 'line', w: 0.5, hold: 0.25, a: (k) => 1.2 * show(k), ends: () => [nose(1.15)(), nose(-1.5)()], order: 22 });
      w.put('spiral', { ...o, move: () => { const p = path(flown()); return [p[0], 0.05, p[2]]; }, size: s.radius + 0.1, face: 'flat', p: 2.2, a: (k) => 0.75 * show(k), order: 10 });
      core.every(sec, 0.045, () => {
        const k = flown();
        const p = path(k);
        const h = heading(k);
        for (const side of [1, -1]) w.burst(4, { ...c, at: [p[0] + Math.cos(h) * side * s.radius, p[1], p[2] - Math.sin(h) * side * s.radius], speed: [0.2, 1.4], g: 1, life: [0.35, 0.8] });
      });
      core.every(sec, 0.16, () => {
        const p = path(flown());
        w.put('tornado', { ...c, at: [p[0], 0, p[2]], face: 'funnel', size: (k) => [0.7 + k * 0.5, 1.5, 0.7 + k * 0.5], life: 0.45, a: (k) => 0.5 * (1 - k) });
      });
    });
    core.after(first + s.out / 1000, () => w.light(path(0.5), c.lit, 26, 0.5));
    core.after(first + sec, () => {
      const p = path(1);
      star(w, c, p, 1.8);
      w.burst(60, { ...c, at: p, speed: [0.6, 4], g: -1, life: [0.5, 1.2] });
    });
  }
  // ---------- คลื่นลมกรรโชก: เสี้ยวลมซ้อนกันกวาดออกไป ----------
  function galepush(e, s, ry, { at }) {
    const c = G();
    const first = s.windup / 1000;
    const L = s.length;
    const g = spot(at ?? e.pos, ry);
    stage.dim(0.66, first + 0.15);
    g.put('spiral', { ...c, at: [0, 0.05, 0], size: (k) => 1.9 - k * 0.6, life: first, face: 'flat', p: 2.2, a: (k) => 0.9 * Math.min(1, k * 5) });
    gather(g, c, [0, 1.1, 0.5], first * 0.85, 13);
    core.after(first, () => {
      stage.hit(0.75, c.lit);
      g.light([0, 1.2, 2.2], c.lit, 28, 0.45);
      star(g, c, [0, 1.15, 0.7], 1.6);
      // เสี้ยวลมสามชั้นวิ่งไล่กัน ยิ่งไกลยิ่งกว้าง
      for (let i = 0; i < 3; i += 1) core.after(i * 0.07, () => {
        const z = (k) => 0.2 + out(k) * (L - 1.4);
        g.put('slash', { ...c, face: 'arc', move: (k) => [0, 0.45 + i * 0.5, z(k)], size: (k) => (s.radius + 0.15) * (0.75 + 0.55 * out(k)), rot: [0, 0, (i - 1) * 0.22], life: 0.5, hold: 0.24, a: (k) => 1.15 * Math.min(1, (1 - k) * 2.5), order: 20 + i });
      });
      [1.4, 3.2, 5].forEach((z, i) => core.after(0.04 + i * 0.08, () => {
        g.put('tornado', { ...c, at: [0, 0, z], face: 'funnel', size: (k) => [0.8 + k * 0.6, 1.5, 0.8 + k * 0.6], life: 0.5, a: (k) => 0.7 * (1 - k) });
        g.put('wave', { ...c, at: [0, 0.05, z], size: s.radius + 0.5, life: 0.45, face: 'flat', a: 0.7 });
        g.rock(4, { at: [0, 0, z], r: 0.7, speed: 3, up: 3.4 });
        g.burst(26, { ...c, at: [0, 0.8, z], dir: [0, 0.2, 1], cone: 0.7, speed: [3, 9], life: [0.3, 0.7] });
      }));
    });
  }
  return { skill: { cyclone, trap, volley, galepush, skybeam, stormbird }, storm, galeShot, boom, fx };
}
