// จอมเวท: กาลอวกาศ
import { loomLines } from '../arena-rules.js';
import { around, down, inn, out, pop, TAU, TINT } from './arts-base.js';

export function staffArts({ core, stage, own, spot, world, boom, gather, slit, hit, star }) {
  const C = () => TINT.gold;

  function hole(g, y, size, life, n = 8) {
    const at = [0, y, 0];
    g.put('hole', { ...C(), at, size: (k) => size * pop(inn(0, 0.18, k)) * (1 - inn(0.9, 1, k) ** 2 * 0.92), life, a: (k) => Math.min(1, k * 14), order: 19 });
    core.every(Math.max(0.1, life - 0.2), 0.05, () => g.burst(n, { ...C(), at, ring: [size * 0.9, size * 1.5], tall: 0.5, speed: [0, 0.8], g: 0, drag: 0.7, to: at, pull: 11, orbit: 19, life: [0.35, 0.75], size: [0.014, 0.038] }));
  }
  function blackhole(e, s, ry, { at }) {
    const start = s.windup / 1000;
    const pull = s.pull.ms / 1000;
    const g = spot(at, ry);
    const w = world();
    stage.dim(0.55, start + pull);
    gather(own(e, ry), C(), [0, 1.5, 0.3], start * 0.75, 9);
    core.after(start * 0.6, () => w.put('comet', { ...C(), face: 'line', w: 0.24, life: start * 0.4, a: 1.1, ends: (k) => [k, Math.max(0, k - 0.4)].map((t) => [e.pos.x + (at.x - e.pos.x) * t, 1.5 + t * 0.7, e.pos.z + (at.z - e.pos.z) * t]) }));
    core.after(start, () => {
      hole(g, 2.35, 1.75, pull);
      g.light([0, 2, 0], C().lit, 18, pull);
      g.put('spiral', { ...C(), at: [0, 0.05, 0], size: s.pull.radius, life: pull, face: 'flat', p: 2.6, a: (k) => 0.65 * Math.min(1, (1 - k) * 4) });
      g.rock(14, { at: [0, 0, 0], r: 1.6, speed: 1.5, up: 6 });
    });
    core.after(start + pull, () => {
      boom(g, C(), s.radius, { power: 0.8, rocks: 12, crack: 1.3 });
      star(g, C(), [0, 1.9, 0], 2.6);
    });
  }

  function rewind(e, s, ry, { at }) {
    const life = s.windup / 1000;
    if (!at) return;
    const g = spot(at, ry);
    stage.dim(0.5, life, 12);
    stage.grey(0.75, life);
    g.ghost(e, { at: [0, 0, 0], c: C(), anim: 'cast', sec: life + 0.3, life: life + 0.12, glow: 0.8 });
    g.put('clock', { ...C(), at: [0, 0.04, 0], size: 1.1, life: life + 0.45, face: 'flat', p: (k) => -k * 9, a: (k) => Math.min(1, (1 - k) * 4) });
    own(e, ry).put('clock', { ...C(), at: [0, 1.1, 0.35], size: 1.25, life, p: (k) => -k * 14, a: (k) => 0.9 * Math.min(1, (1 - k) * 4), order: 21 });
  }
  // ถึงจุดเดิมแล้ว (server ย้ายตัว) · from, to พิกัดในฉาก
  function arrive(from, to) {
    const g = spot(to);
    const w = world();
    stage.hit(0.4, C().lit);
    w.line('beam', [from.x, 0.9, from.z], [to.x, 0.9, to.z], { ...C(), w: 0.5, life: 0.4, a: 1 });
    for (let i = 0; i < 5; i += 1) w.put('ring', { ...C(), at: [from.x + ((to.x - from.x) * i) / 4, 1, from.z + ((to.z - from.z) * i) / 4], size: 0.75, life: 0.25 + i * 0.07, a: down });
    star(g, C(), [0, 1, 0], 1.9);
    g.light([0, 1.2, 0], C().lit, 30, 0.6);
    g.put('wave', { ...C(), at: [0, 0.05, 0], size: 1.9, life: 0.5, face: 'flat', a: 1 });
    g.burst(70, { ...C(), at: [0, 0.6, 0], speed: [0.6, 3], g: -2, life: [0.5, 1.1] });
  }

  function timestop(e, s, ry, { at }) {
    const start = s.windup / 1000;
    const end = start + s.hits.at(-1).at / 1000;
    const g = spot(at, ry);
    gather(own(e, ry), C(), [0, 1.7, 0.2], start * 0.8, 10);
    stage.dim(0.28, start, 4);
    // เข็มวิ่งเร็วขึ้น แล้วหยุดกึกตอนเวลาหยุด
    const hand = (k) => 6 * Math.min(start, k * (end + 0.1)) ** 2;
    const turnOff = (k) => Math.min(1, (1 - k) * 7);
    const life = end + 0.1;
    g.put('clock', { ...C(), at: [0, 0.05, 0], size: (k) => (s.radius + 0.1) * out(inn(0, 0.1, k)), life, face: 'flat', p: hand, a: (k) => 0.9 * turnOff(k) });
    g.put('clock', { ...C(), at: [0, 3.1, 3.8], size: (k) => 3.2 * out(inn(0, 0.14, k)), life, p: hand, a: turnOff, order: 6 });
    for (const [x, y, n] of [[-3.3, 1.8, 0.9], [3.2, 4.8, 0.75], [3.6, 1.9, 0.6]]) g.put('clock', { ...C(), at: [x, y, 3.4], size: n, life, p: (k) => k * 20, a: (k) => 0.7 * Math.min(1, k * 6) * turnOff(k), order: 7 });
    core.every(start, 0.05, () => g.burst(9, { ...C(), at: [0, 0.2, 0], ring: [1.2, s.radius], speed: [0.2, 1.4], g: -2.4, life: [0.8, 1.6], drag: 0.4, size: [0.014, 0.038] }));
    core.after(start, () => {
      stage.hit(0.8, C().lit, true);
      stage.grey(0.85, end - start - 0.55);
      stage.dim(0.4, end - start - 0.55, 14);
      core.after(end - start - 0.55, () => stage.dim(0.18, 0.55, 14));
    });
    s.hits.slice(0, -1).forEach((h, i) => core.after(start + h.at / 1000, () => {
      const a = 0.35 + i * 2.1;
      stage.hit(0.65, C().lit);
      g.line('hand', around(-0.7, a, 0.35), around(s.radius - 0.1, a, 0.3), { ...C(), w: 0.46, life: 0.75, a: (k) => 1.2 * (1 - k) });
      slit(g, C(), [0, 1.2, 0], a, 4.4, 0.7, 0.35);
      if (!i) g.put('wave', { ...C(), at: [0, 0.06, 0], size: s.radius * 1.2, life: 0.5, face: 'flat', a: 1 });
      g.burst(45, { ...C(), at: [0, 0.8, 0], dir: [Math.cos(a), 0.4, Math.sin(a)], cone: 0.5, speed: [2, 9] });
      g.light([0, 1.4, 0], C().lit, 34, 0.3);
    }));
    core.after(end - 0.75, () => hole(g, 2.75, 2.5, 0.75, 15));
    core.after(end, () => {
      boom(g, C(), s.radius * 0.85, { power: 1.4, impact: true, rocks: 26, sparks: 160, cells: 6, crack: 1.7 });
      star(g, C(), [0, 1.6, 0], 4);
    });
  }

  // ---------- ดาราโคจร: ดาวสี่ดวงวนรอบตัว ----------
  function orbit(e, s, ry, { ms }) {
    const wait = s.windup / 1000;
    const life = ms / 1000 - wait;
    const w = world();
    const show = (k) => Math.min(1, k * 9) * Math.min(1, (1 - k) * 8);
    const STARS = 4;
    const SPIN = 5.2;
    gather(own(e, ry), C(), [0, 1.2, 0], wait, 9);
    core.after(wait, () => {
      const from = core.clock();
      const pos = (i, back = 0) => {
        const t = core.clock() - from;
        const a = (i / STARS) * TAU + (t - back) * SPIN;
        const r = s.radius * 0.88 * out(Math.min(1, t / 0.3));
        return [e.pos.x + Math.cos(a) * r, e.viewY + 0.95 + Math.sin(a * 2 + i) * 0.22, e.pos.z + Math.sin(a) * r];
      };
      const o = { ...C(), real: true, life };
      const foot = () => [e.pos.x, e.viewY + 0.06, e.pos.z];
      w.put('clock', { ...o, move: foot, size: s.radius, face: 'flat', p: (k) => k * 26, a: (k) => 0.55 * show(k) });
      w.put('ring', { ...o, move: foot, size: s.radius + 0.12, face: 'flat', a: (k) => 0.8 * show(k) });
      for (let i = 0; i < STARS; i += 1) {
        w.put('orb', { ...o, move: () => pos(i), size: 0.36, a: show, order: 21 });
        w.put('star', { ...o, move: () => pos(i), size: 0.62, hold: 0.15, a: (k) => 0.75 * show(k), order: 22 });
        // หางโค้งตามวง: ต่อเส้นสั้นสามท่อน
        for (let n = 0; n < 3; n += 1) w.put('beam', { ...o, face: 'line', hold: 0.2, w: 0.2 - n * 0.055, a: (k) => (0.95 - n * 0.27) * show(k), ends: () => [pos(i, n * 0.09), pos(i, (n + 1) * 0.09 + 0.01)], order: 20 });
      }
      core.every(life, 0.06, (k) => w.burst(3, { ...C(), at: pos(Math.floor(k * 97) % STARS), speed: [0.2, 1.2], g: 1.5, life: [0.3, 0.7] }));
      core.every(life, s.every / 1000, () => w.light([e.pos.x, e.viewY + 1, e.pos.z], C().lit, 12, 0.35));
    });
  }

  // ---------- ทอชะตา: ด้ายทองพาดทีละเส้น เส้นที่พาดแล้วค้างเป็นลาย จนขาดพร้อมกัน ----------
  function loom(e, s, ry, { at }) {
    const c = C();
    const first = s.windup / 1000;
    const step = s.every / 1000;
    const end = first + (s.strands - 1) * step;
    const g = spot(at, ry);
    const L = s.length;
    const lines = loomLines(at, ry, s).map((l) => spot(l, l.ry));
    stage.dim(0.3, end + 0.3, 4.5);
    gather(own(e, ry), c, [0, 1.7, 0.2], first * 0.8, 10);
    // กงทอหมุนเหนือจุดเล็ง
    g.put('rune', { ...c, at: [0, 4.2, 0], size: (k) => 2.6 * out(inn(0, 0.2, k)), life: end + 0.4, face: 'flat', a: (k) => 0.95 * Math.min(1, (1 - k) * 7) });
    g.put('clock', { ...c, at: [0, 4.3, 0], size: (k) => 1.8 * out(inn(0, 0.25, k)), life: end + 0.4, face: 'flat', p: (k) => k * 18, a: (k) => 0.8 * Math.min(1, (1 - k) * 7) });
    lines.forEach((line, i) => {
      const hitAt = first + i * step;
      const slope = i % 2 ? [2.7, 0.35] : [0.35, 2.7];
      const A = [0, slope[0], 0];
      const Z = [0, slope[1], L];
      // เส้นนำบาง ๆ ลากมาก่อน แล้วเข็มพุ่งตามตอนโดนจริง
      core.after(hitAt - Math.min(first, 0.55), () => line.line('thread', A, Z, { ...c, w: 0.03, life: Math.min(first, 0.55), p: (k) => out(k), a: 0.6 }));
      core.after(hitAt, () => {
        line.line('thread', A, Z, { ...c, w: 0.085, life: end - hitAt + 0.34, p: 1, a: (k) => 1.1 * Math.min(1, (1 - k) * 9) });
        line.line('beam', [0, 0.95, 0], [0, 0.95, L], { ...c, w: 0.32, life: 0.4, a: 1 });
        line.put('comet', { ...c, face: 'line', w: 0.34, life: 0.22, a: 1.1, order: 22, ends: (k) => [out(k), Math.max(0, out(k) - 0.4)].map((t) => [0, 0.95, t * L]) });
        line.put('rift', { ...c, at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: (k) => [L / 2, 1, s.radius * (1.4 - k * 0.8)], life: 0.5, a: (k) => 1.2 * (1 - k), p: 0, order: 12 });
        line.burst(34, { ...c, at: [0, 0.9, L / 2], ring: [0, 1.6], speed: [1, 6] });
        stage.hit(0.45, c.lit);
        g.light([0, 1.4, 0], c.lit, 26, 0.28);
      });
    });
    core.after(end + 0.3, () => {
      stage.hit(0.9, c.lit);
      for (const line of lines) slit(line, c, [0, 1.2, L / 2], g.rnd(0, 3), 3.2, 0.6, 0.4);
      star(g, c, [0, 1.6, 0], 3);
      g.put('wave', { ...c, at: [0, 0.05, 0], size: 4, life: 0.6, face: 'flat', a: 1 });
      g.burst(110, { ...c, at: [0, 1.2, 0], ring: [0, 2], speed: [1.5, 6], g: 1.5, life: [0.6, 1.4] });
    });
  }
  // ---------- ทรายเวลา: นาฬิกาทรายลอยเหนือจุด ทรายหมดเมื่อไหร่แตกเมื่อนั้น ----------
  function sandglass(e, s, ry, { at }) {
    if (!at) return;
    const c = C();
    const first = s.windup / 1000;
    const run = s.hits.at(-1).at / 1000;
    const total = first + run;
    const g = spot(at, ry);
    const [LOW, MID, TOP] = [1.55, 2.4, 3.25];
    const show = (k) => out(inn(0, 0.16, k));
    stage.dim(0.5, total, 5);
    gather(own(e, ry), c, [0, 1.5, 0.3], first * 0.8, 9);
    // แก้วสองกรวยชนกันตรงคอ + ฝาบนล่าง
    const glass = { ...c, face: 'funnel', life: total, order: 19 };
    g.put('tornado', { ...glass, at: [0, MID, 0], size: (k) => [0.62 * show(k), TOP - MID, 0.62 * show(k)], a: (k) => 0.95 - 0.6 * inn(first / total, 1, k) });
    g.put('tornado', { ...glass, at: [0, MID, 0], size: (k) => [0.62 * show(k), LOW - MID, 0.62 * show(k)], a: (k) => 0.4 + 0.75 * inn(first / total, 1, k) });
    for (const y of [LOW, TOP]) {
      g.put('rune', { ...c, at: [0, y, 0], face: 'flat', size: (k) => 0.8 * show(k), life: total, a: 1.1, order: 20 });
      g.put('ring', { ...c, at: [0, y, 0], face: 'flat', size: (k) => 0.86 * show(k), life: total, a: 1.2, order: 21 });
    }
    for (let i = 0; i < 3; i += 1) {
      const p = around(0.74, (i / 3) * TAU + 0.5);
      g.line('beam', [p[0], LOW, p[2]], [p[0], TOP, p[2]], { ...c, w: 0.06, life: total, a: (k) => 0.9 * show(k), order: 21 });
    }
    g.put('clock', { ...c, at: [0, 0.05, 0], face: 'flat', size: (k) => s.radius * out(inn(0, 0.3, k)), life: total, p: (k) => k * 5, a: (k) => 0.75 * Math.min(1, (1 - k) * 8), order: 9 });
    core.after(first, () => {
      stage.hit(0.4, c.lit);
      g.light([0, 2, 0], c.lit, 16, run);
      g.put('wave', { ...c, at: [0, 0.06, 0], size: s.radius * 1.3, life: 0.5, face: 'flat', a: 0.9 });
      // ทรายไหลผ่านคอแล้วหมุนวนถ่วงคนในวง
      g.line('thread', [0, MID, 0], [0, 0.1, 0], { ...c, w: 0.09, life: run, p: (k) => inn(0, 0.15, k), a: 1 });
      g.put('spiral', { ...c, at: [0, 0.07, 0], size: s.radius, life: run, face: 'flat', p: 1.4, a: (k) => 0.7 * Math.min(1, k * 6) });
      core.every(run, 0.05, () => {
        g.burst(6, { ...c, at: [0, LOW, 0], dir: [0, -1, 0], cone: 0.2, speed: [1.5, 3.5], life: [0.35, 0.6] });
        g.burst(4, { ...c, at: [0, 0.35, 0], ring: [s.radius * 0.4, s.radius * 0.95], speed: [0, 0.4], g: 0, orbit: 5, life: [0.4, 0.8] });
      });
    });
    core.after(total, () => {
      boom(g, c, s.radius, { power: 0.8, rocks: 8, crack: 1.2, sparks: 70 });
      star(g, c, [0, MID, 0], 2.4);
      for (const a of [0.5, 1.7, 2.8]) slit(g, c, [0, 1.9, 0], a, 2.6, 0.5, 0.32);
      g.burst(60, { ...c, at: [0, MID, 0], speed: [2, 7], life: [0.4, 1] });
    });
  }
  return { skill: { blackhole, rewind, orbit, sandglass, timestop, loom }, arrive, hit };
}
