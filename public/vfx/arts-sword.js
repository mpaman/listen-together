// นักดาบ: รอยแยกมิติ · ไม้ตายที่สองเป็นแสงรุ่งอรุณ
import { down, inn, out, pop, TAU, TINT } from './arts-base.js';

export function swordArts({ fx, core, stage, own, spot, boom, gather, slit, cut, hit, star, flames }) {
  const V = () => TINT.void;
  const mirrors = new WeakMap(); // คนตั้งท่ากระจก → กระจกที่กางอยู่

  function riftwave(e, s, ry) {
    const hitAt = s.windup / 1000;
    gather(own(e, ry), V(), [0.3, 1, 0.2], hitAt * 0.7, 9);
    core.after(hitAt, () => {
      const g = own(e, ry);
      cut(g, V(), [0, 0.95, 0.2], 0.35, 2.1, 0.36);
      g.light([0, 1, 1], V().lit, 22, 0.4);
    });
  }
  // รอยแยกระเบิดไล่กันทีละรอยตามจังหวะที่ server นับ (s.every)
  function riftburst(e, s, ry, { spots = [] }) {
    const first = s.windup / 1000;
    const step = (s.every ?? 0) / 1000;
    stage.dim(0.55, first + step * spots.length + 0.15);
    gather(own(e, ry), V(), [0, 0.95, 0.2], first * 0.8, 10);
    core.after(first * 0.8, () => star(own(e, ry), V(), [0.2, 1.05, 0.3], 0.9));
    spots.forEach((p, i) => {
      const at = spot(p);
      const roll = 0.9 - i * 1.3;
      const hitAt = first + i * step;
      at.put('rift', { ...V(), at: [0, 1.05, 0], roll, size: (k) => 0.95 + k * 0.5, life: hitAt, a: (k) => Math.min(1, k * 9), p: (k) => 0.18 + k * 0.18, order: 19 });
      core.after(hitAt, () => {
        for (const a of [0, 1.1, 2.1]) slit(at, V(), [0, 1.1, 0], roll + a, 2.6, 0.6, 0.36);
        at.put('wave', { ...V(), at: [0, 0.05, 0], size: s.radius * 1.4, life: 0.5, face: 'flat', a: 1 });
        at.put('crack', { ...V(), at: [0, 0.03, 0], size: s.radius, life: 1.1, face: 'flat', p: 4, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
        hit(at, V(), [0, 1.05, 0], 2, 60, 0.55);
      });
    });
  }
  // เส้นฟันเส้นเดียว → เงียบ → รอยเปิดออกระเบิด → รอยย่อยฟันซ้ำ → ปิดวาบ
  function riftcut(e, s, ry) {
    const first = s.windup / 1000;
    const open = first + s.hits.at(-1).at / 1000;
    const g = own(e, ry);
    const L = s.length;
    stage.dim(0.3, first, 4);
    g.put('rune', { ...V(), at: [0, 0.04, 0], size: 1.7, life: first + 0.15, face: 'flat', a: (k) => 0.9 * Math.min(1, (1 - k) * 5) });
    g.put('spiral', { ...V(), at: [0, 0.05, 0], size: (k) => 2.3 - k, life: first, face: 'flat', p: 2.6, a: (k) => Math.min(1, k * 4) * 0.5 });
    gather(g, V(), [0.3, 1.2, 0], first * 0.85, 14);
    core.after(first, () => {
      stage.dim(0.18, open - first, 16);
      stage.hit(1.1, V().lit, true);
      g.light([0, 1.3, 3], V().lit, 40, 0.5);
      cut(g, V(), [0, 1, 0.3], 0.42, 3, 0.45);
      g.line('beam', [0, 1.1, 0.2], [0, 1.1, L], { ...V(), w: 0.34, life: 0.5, a: 1.2, order: 22 });
      g.put('rift', { ...V(), at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: (k) => [(L / 2) * out(inn(0, 0.2, k)), 1, 0.5], life: open - first, a: 1.1, p: 0.02, order: 12 });
      [2.6, 6.4, 10.2].forEach((d) => slit(g, V(), [0, 1.25, d], 0.42, 3.4, 0.5, 0.5));
    });
    core.after(open, () => {
      stage.dim(0.4, 0.95, 9);
      const life = 1.15;
      const gape = (w) => (k) => w * pop(inn(0, 0.16, k)) * (1 - inn(0.78, 0.98, k));
      const hold = (k) => Math.min(1, (1 - k) * 6);
      // รอยบนพื้นทั้งแนว + กำแพงมิติตั้งขึ้น · มองจากหลังคนฟันกำแพงจะบาง จึงมีรอยหันหากล้องซ้อนเป็นช่วง
      g.put('rift', { ...V(), at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: [L / 2, 1, 1.5], life, a: (k) => 0.75 * hold(k), p: gape(0.44), order: 12 });
      g.put('rift', { ...V(), at: [0, 1.2, L / 2], face: 'quad', rot: [0, -Math.PI / 2, 0], size: [L / 2, 1.5], life, a: (k) => 0.6 * hold(k), p: gape(0.32), order: 19 });
      stage.hit(1.2, V().lit);
      g.light([0, 1.5, 3.5], V().lit, 32, 0.6);
      [2.4, 5.4, 8.6, 11.8].forEach((d, i) => core.after(i * 0.03, () => {
        const at = fx.frame(...flatOf(g, d), ry);
        if (i % 2) at.put('rift', { ...V(), at: [0, 1.25, 0], roll: 0.42 + i * 0.5, size: [1.9, 1.4], life, a: (k) => 0.7 * hold(k), p: gape(0.36), order: 18 });
        at.put('wave', { ...V(), at: [0, 0.05, 0], size: 2, life: 0.5, face: 'flat', a: 0.9 });
        at.rock(7, { at: [0, 0, 0], r: 0.6, speed: 3.5, up: 5.5 });
        at.burst(34, { ...V(), at: [0, 0.9, 0], speed: [2, 7] });
      }));
      core.every(0.8, 0.07, (k) => g.burst(10, { ...V(), at: [0, 1.2, 1.5 + ((k * 7) % 1) * (L - 3)], ring: [1.4, 2.4], tall: 1.2, speed: [0, 1], g: 0, drag: 0.5, to: [0, 1.2, 1.5 + ((k * 7) % 1) * (L - 3)], pull: 20, orbit: 10, life: [0.3, 0.55] }));
      [[0.3, -0.7, 3], [0.42, 1.3, 6.4], [0.54, 0.1, 9.6], [0.66, 2.2, 4.6]].forEach(([t, roll, d]) => core.after(t, () => slit(g, V(), [0, 1.2, d], roll, 3.8, 0.7, 0.32)));
      core.after(life - 0.12, () => {
        stage.hit(0.7, V().lit);
        g.line('beam', [0, 1.2, 0.4], [0, 1.2, L], { ...V(), w: 0.5, life: 0.35, a: 1.3, order: 22 });
        [2.6, 7.2, 11.6].forEach((d) => star(g, V(), [0, 1.2, d], 1.7));
        core.every(0.12, 0.03, (k) => g.burst(20, { ...V(), at: [0, 1, 1 + k * (L - 2)], speed: [1, 6], life: [0.4, 1.1], g: 3 }));
      });
    });
  }
  const flatOf = (g, d) => {
    const [x, , z] = g.map([0, 0, d]);
    return [x, z];
  };

  // ดาบแสงยักษ์ลอยเหนือจุดที่เล็ง โตขึ้นเรื่อย ๆ แล้วปักลง แสงแผ่ออกเป็นวง
  function daybreak(e, s, ry, { at }) {
    const c = TINT.dawn;
    const first = s.windup / 1000;
    const spread = first + s.hits.at(-1).at / 1000;
    const g = spot(at, ry);
    const wide = s.hits.at(-1).radius;
    stage.dim(0.34, spread + 0.25, 5);
    // แสงไหลจากตัวคนฟันขึ้นไปรวมที่ดาบ
    gather(own(e, ry), c, [0, 1.7, 0.2], first * 0.8, 10);
    core.every(first * 0.75, 0.05, () => g.burst(8, { ...c, at: [0, 4.6, 0], ring: [1.4, 3], tall: 1.4, speed: [0, 0.8], g: 0, drag: 0.6, to: [0, 4.8, 0], pull: 13, orbit: 12, life: [0.35, 0.65] }));
    g.put('rune', { ...c, at: [0, 0.05, 0], size: s.radius, life: first, face: 'flat', a: (k) => 0.55 * Math.min(1, k * 4) });
    g.put('ring', { ...c, at: [0, 6.6, 0], size: (k) => 2.6 - k * 1.2, life: first, face: 'flat', a: (k) => 0.8 * Math.min(1, k * 5) });
    const DROP = 0.13;
    const lift = (k) => 0.35 * Math.sin(k * 5);
    g.put('sword', { ...c, face: 'line', w: (k) => 0.75 + 0.75 * out(k), life: first - DROP, a: (k) => 0.8 * Math.min(1, k * 4), order: 21, ends: (k) => [[0, 6.9 + lift(k), -0.4], [0, 6.9 + lift(k) - 4.6 * (0.55 + 0.45 * out(k)), 0]] });
    core.after(first - DROP, () => {
      g.put('sword', { ...c, face: 'line', w: 1.5, life: DROP + 0.55, a: (k) => 0.8 * Math.min(1, (1 - k) * 3), order: 21, ends: (k) => {
        const fall = Math.min(1, (k * (DROP + 0.55)) / DROP) ** 2;
        return [[0, 6.9 - fall * 2.4, -0.4], [0, 2.3 - fall * 2.4, 0]];
      } });
      g.line('beam', [0, 9, -0.4], [0, 0.1, 0], { ...c, w: 0.8, life: 0.3, a: 0.9 });
    });
    core.after(first, () => {
      boom(g, c, s.radius, { power: 1.1, impact: true, rocks: 20, sparks: 110, crack: 2.4, cells: 5 });
      flames(g, c, [0, 0, 0], 12, { r: s.radius * 0.7, size: 0.8, life: 0.6 });
    });
    core.after(spread, () => {
      stage.hit(0.9, c.lit);
      g.light([0, 2, 0], c.lit, 40, 0.7);
      g.put('wave', { ...c, at: [0, 0.06, 0], size: wide * 1.25, life: 0.65, face: 'flat', a: 1.2 });
      g.put('pillar', { ...c, at: [0, 0, 0], size: (k) => [wide * (0.5 + out(k) * 0.5), 3.6, wide * (0.5 + out(k) * 0.5)], life: 0.65, face: 'tube', a: 1 });
      for (let i = 0; i < 8; i += 1) g.put('rift', { ...c, at: [0, 0.08, 0], face: 'flat', roll: (i / 8) * TAU, size: (k) => [wide * out(inn(0, 0.4, k)), 1, 0.35], life: 0.6, a: (k) => 1.3 * (1 - k), p: 0, order: 12 });
      for (let i = 0; i < 9; i += 1) flames(g, c, [Math.cos((i / 9) * TAU) * wide * 0.8, 0, Math.sin((i / 9) * TAU) * wide * 0.8], 1, { r: 0.2, size: 1, life: 0.6 });
      star(g, c, [0, 1.6, 0], 3.2);
      g.burst(90, { ...c, at: [0, 0.6, 0], speed: [2, 9], up: [0.1, 1.2], life: [0.5, 1.3], g: 2 });
    });
  }

  // กระจกมิติ: บานใหญ่บังหน้า บานเล็กลอยสองข้าง · โดนตีแล้วแตกพุ่งใส่คนตี
  function parry(e, s, ry) {
    const life = s.window / 1000;
    const front = (side, h, d) => () => [e.pos.x + Math.sin(ry) * d + Math.cos(ry) * side, e.viewY + h, e.pos.z + Math.cos(ry) * d - Math.sin(ry) * side];
    const w = fx.frame(0, 0);
    const grow = (n) => (k) => [n * 0.82 * pop(inn(0, 0.22, k)), n * pop(inn(0, 0.22, k))];
    const show = (k) => Math.min(1, k * 9) * Math.min(1, (1 - k) * 7);
    const list = [[0, 1.1, 0.75, 0.95], [-0.95, 1.25, 0.35, 0.5], [0.95, 0.95, 0.35, 0.5], [0, 1.2, -0.8, 0.6]]
      .map(([side, h, d, n], i) => w.put('mirror', { ...V(), move: front(side, h, d), size: grow(n), life, roll: i * 0.4, p: 0.12, a: show, order: 20 }));
    list.push(w.put('rune', { ...V(), move: front(0, 0.05, 0), size: 1.15, life, face: 'flat', a: show }));
    mirrors.get(e)?.end();
    mirrors.set(e, { end: () => list.forEach((p) => p.end(0.05)) });
  }
  function parried(e, ry, delay) {
    mirrors.get(e)?.end();
    mirrors.delete(e);
    const g = own(e, ry);
    stage.hit(0.8, V().lit);
    stage.dim(0.6, 0.3, 14);
    g.light([0, 1.2, 0.8], V().lit, 34, 0.4);
    g.put('mirror', { ...V(), at: [0, 1.1, 0.75], size: (k) => [0.85 + k * 0.5, 1 + k * 0.6], life: 0.24, p: (k) => 0.4 + k * 0.6, a: down, order: 21 });
    star(g, V(), [0, 1.15, 0.8], 1.8);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU + g.rnd(0, 0.5);
      const from = [Math.cos(a) * 0.5, 1.1 + Math.sin(a) * 0.55, 0.8];
      g.put('mirror', { ...V(), move: (k) => [from[0] * (1 + k * 1.6), from[1] + (Math.sin(a) * 0.9 - k * 1.2) * k, 0.8 + out(k) * 2.2], size: g.rnd(0.2, 0.4), roll: (k) => a + k * 6, life: 0.55, p: 0.5, a: down, order: 21 });
    }
    g.burst(46, { ...V(), at: [0, 1.1, 0.8], dir: [0, 0.2, 1], cone: 0.7, speed: [2, 8] });
    core.after(delay / 1000 - 0.03, () => {
      const p = own(e, ry);
      cut(p, V(), [0, 1, 0.2], 0.5, 2.6, 0.4);
      slit(p, V(), [0, 1.1, 1.4], 0.5, 3, 0.6, 0.34);
    });
  }

  // รอยแยกที่ค้างบนลาน (server บอกตำแหน่ง) · เตี้ยและเล็ก ไม่บังตัวคน
  function rift({ x, z, ms }) {
    const g = spot({ x, z });
    const roll = g.rnd(-0.9, 0.9);
    const life = ms / 1000;
    const slow = (k) => Math.min(1, k * life * 5) * Math.min(1, (1 - k) * life * 2.5);
    const parts = [
      g.put('rift', { ...V(), at: [0, 0.75, 0], roll, size: 0.72, life, a: slow, p: (k) => 0.2 * slow(k), order: 18 }),
      g.put('crack', { ...V(), at: [0, 0.03, 0], size: 0.75, life, face: 'flat', p: 3.4, hold: 0.22, a: (k) => 0.8 * slow(k), order: 8 }),
    ];
    return { end: () => parts.forEach((p) => p.end(0.2)) };
  }
  // ลูกคลื่นที่วิ่งออกไป (server เป็นคนเดินลูก)
  function waveShot(s) {
    const ry = Math.atan2(s.vx, s.vz);
    const g = fx.frame(0, 0, ry);
    const c = Math.cos(ry);
    const n = Math.sin(ry);
    const at = () => [s.pos.x * c - s.pos.z * n, s.pos.y - 0.1, s.pos.x * n + s.pos.z * c]; // ฉาก → แกนของลูก
    const blade = g.put('slash', { ...V(), face: 'arc', size: [1.45, 1, 0.85], life: 3, hold: 0.24, a: 1.15, rot: [0, 0, 1.15], move: at, order: 21 });
    const back = g.put('slash', { ...V(), face: 'arc', size: [1.05, 1, 0.55], life: 3, hold: 0.24, a: 0.8, rot: [0, 0, -0.9], move: at, order: 20 });
    let wait = 0;
    return {
      move(dt) {
        wait -= dt;
        if (wait > 0) return;
        wait = 0.045;
        g.burst(9, { ...V(), at: at(), speed: [0.5, 2.6], g: 3, spread: 0.4, life: [0.25, 0.6] });
      },
      end() {
        blade.end(0.05);
        back.end(0.05);
        const p = at();
        hit(g, V(), p, 1.3, 40, 0.45);
        g.put('rift', { ...V(), at: p, roll: 0.75, size: 1.35, life: 0.8, a: (k) => Math.min(1, (1 - k) * 5), p: (k) => 0.24 * pop(inn(0, 0.2, k)) * (1 - inn(0.7, 1, k)), order: 19 });
      },
    };
  }
  // ---------- ก้าวผ่ามิติ: ร่างค้างไว้ที่เดิม ตัวจริงโผล่ปลายรอย ----------
  function riftstep(e, s, ry, { at, to }) {
    const first = s.windup / 1000;
    const from = at ?? e.pos;
    const g = spot(from, ry);
    const L = to ? Math.hypot(to.x - from.x, to.z - from.z) : s.length;
    stage.dim(0.6, first + 0.2);
    g.put('spiral', { ...V(), at: [0, 0.05, 0], size: (k) => 1.7 - k * 0.7, life: first, face: 'flat', p: 2.4, a: (k) => Math.min(1, k * 5) });
    gather(g, V(), [0, 1, 0.2], first * 0.85, 12);
    core.after(first, () => {
      const c = V();
      stage.hit(0.7, c.lit);
      g.light([0, 1.1, L / 2], c.lit, 28, 0.4);
      // ร่างที่ทิ้งไว้ต้นทาง + ร่างกลางทางกำลังฟัน อ่านออกว่าพุ่งไปทางไหน
      g.ghost(e, { at: [0, 0, 0], c, anim: 'hslice', sec: 0.5, hitAt: 0.05, life: 0.5, glow: 0.8 });
      g.ghost(e, { at: [0, 0, L * 0.5], c, anim: 'slash', sec: 0.45, hitAt: 0.08, life: 0.4, glow: 0.9 });
      g.line('beam', [0, 1.05, 0], [0, 1.05, L], { ...c, w: 0.4, life: 0.34, a: 1.2, order: 22 });
      g.put('rift', { ...c, at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: (k) => [(L / 2) * out(inn(0, 0.25, k)), 1, 0.8], life: 0.75, a: (k) => Math.min(1, (1 - k) * 3), p: 0.05, order: 12 });
      [0.3, 0.62].forEach((d, i) => core.after(i * 0.05, () => cut(g, c, [0, 1, L * d], i ? -0.5 : 0.45, 2, 0.34)));
      slit(g, c, [0, 1.15, L * 0.5], 0.5, 3, 0.5, 0.34);
      for (let i = 0; i < 4; i += 1) g.burst(16, { ...c, at: [0, 0.9, (i / 3) * L], speed: [0.6, 3.6] });
    });
    core.after(first + 0.05, () => {
      const c = V();
      const end = fx.frame(...flatOf(g, L), ry);
      end.put('rift', { ...c, at: [0, 1.1, 0], roll: Math.PI / 2, size: 1.3, life: 0.45, a: (k) => 1 - k, p: (k) => 0.4 * pop(inn(0, 0.2, k)) * (1 - inn(0.5, 1, k)), order: 17 });
      end.put('wave', { ...c, at: [0, 0.05, 0], size: 1.5, life: 0.45, face: 'flat', a: 0.9 });
      star(end, c, [0, 1.2, 0], 1.1);
    });
  }
  return { skill: { riftwave, riftburst, riftcut, daybreak, parry, riftstep }, parried, rift, waveShot };
}
