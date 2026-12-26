// นักฆ่า: เงาโลหิต · ร่างเงาทุกตัวเป็นโมเดลของคนออกท่าเอง (Man ขอ 2026-12-26)
import { around, inn, out, TAU, TINT } from './arts-base.js';

export function daggerArts({ fx, core, stage, own, spot, world, boom, gather, slit, cut, smoke, hit, star }) {
  const shadows = new WeakMap(); // นักฆ่า → เงาที่ปล่อยไว้ (จบเมื่อสลับ)
  const B = () => TINT.blood;

  function shadow(e, s, ry, { at, from, swap, ms }) {
    if (!at) return;
    const w = world();
    if (swap) {
      const start = from ?? e.pos;
      const there = spot(at, ry);
      shadows.get(e)?.end();
      shadows.delete(e);
      smoke(spot(start), [0, 0, 0], 7, 1.1);
      smoke(there, [0, 0, 0], 6, 1.1);
      // ร่างเดิมค้างเป็นเงาแวบหนึ่ง ให้อ่านออกว่าสลับที่กัน
      spot(start, ry).ghost(e, { at: [0, 0, 0], c: B(), anim: 'dslice', sec: 0.4, hitAt: 0.1, life: 0.4 });
      w.line('beam', [start.x, 0.8, start.z], [at.x, 0.8, at.z], { ...B(), w: 0.5, life: 0.3, a: 1 });
      core.after(s.strike / 1000, () => {
        for (const [turn, tilt] of [[0, 0.5], [Math.PI, -0.5]]) cut(there, B(), [0, 1, 0], tilt, s.range + 0.25, 0.36, turn);
        there.put('wave', { ...B(), at: [0, 0.05, 0], size: s.range * 1.2, life: 0.45, face: 'flat', a: 1 });
        hit(there, B(), [0, 1, 0.5], 1.5, 60, 0.6);
      });
      return;
    }
    smoke(own(e, ry), [0, 0, 0], 4);
    core.after(s.windup / 1000, () => {
      const there = spot(at, ry);
      const life = ms / 1000;
      const mine = { alive: true };
      const slow = (k) => Math.min(1, k * life * 6) * Math.min(1, (1 - k) * life * 3);
      // เงาไหลไปตามพื้นก่อน แล้วลุกขึ้นยืน
      w.line('ink', [e.pos.x, 0.05, e.pos.z], [at.x, 0.05, at.z], { ...B(), c2: [0.5, 0.05, 0.15], w: 0.5, life: 0.55, p: (k) => out(inn(0, 0.5, k)), a: (k) => 1 - k * k, order: 9 });
      const body = there.ghost(e, { at: [0, 0, 0], c: { ...B(), lit: [0.85, 0.05, 0.3] }, anim: 'dchop', sec: 0.7, hitAt: 0.25, life, glow: 1 });
      const parts = [
        body,
        there.put('dark', { ...B(), real: true, at: [0, 0.03, 0], size: 1.15, life, face: 'flat', a: (k) => slow(k), order: 6 }),
        there.put('timer', { ...B(), real: true, at: [0, 0.05, 0], size: 0.78, life, face: 'flat', a: 0.85, order: 9 }),
        // ด้ายเงาโยงถึงเจ้าของ: รู้ว่าเงาตัวนี้ของใคร และสลับไปหาได้
        w.put('thread', { ...B(), real: true, face: 'line', ends: () => [[e.pos.x, 0.05, e.pos.z], [at.x, 0.05, at.z]], w: 0.07, life, p: 1, a: (k) => 0.5 * slow(k), order: 8 }),
      ];
      // เปลวเงาลุกจากตัวตลอดเวลาที่ยืน
      core.every(life - 0.2, 0.06, () => {
        if (!mine.alive) return;
        const a = there.rnd(0, TAU);
        const y = there.rnd(0.1, 1.5);
        there.put('smoke', { ...B(), c1: [0.75, 0.03, 0.2], move: (k) => [Math.cos(a) * 0.3, y + k * 0.75, Math.sin(a) * 0.3], size: (k) => 0.3 * (1 - k * 0.4), life: 0.55, a: 0.85, order: 15 });
      });
      shadows.get(e)?.end();
      shadows.set(e, { body, end: () => { mine.alive = false; parts.forEach((p) => p.end(0.12)); } });
      smoke(there, [0, 0, 0], 4);
    });
  }
  // เงาออกท่าตามเจ้าของ (ภาพรอยฟันอยู่ arts-forge-1.js)
  const shadowAct = (e, anim, o) => shadows.get(e)?.body.play?.(anim, o);

  function bloodrush(e, s, ry) {
    const first = s.windup / 1000;
    const step = s.every / 1000;
    const last = s.combo.length - 1;
    stage.dim(0.6, first + last * step + 0.15);
    smoke(own(e, ry), [0, 0, 0], 5);
    [0.6, -0.7, 0.15, -0.25].forEach((tilt, i) => core.after(first + i * step, () => {
      const g = own(e, ry);
      cut(g, B(), [0, 1, 0.1], tilt, 1.75 + i * 0.12, 0.34, g.rnd(-0.3, 0.3));
      slit(g, B(), [0, 1.05, 1.3], tilt + 0.5, 1.5 + i * 0.2, 0.4, 0.22);
      stage.hit(0.25 + i * 0.05, B().lit);
      g.burst(26, { ...B(), at: [0, 1, 1.3], speed: [1, 5.5], dir: [g.rnd(-1, 1), 0.5, 0.7], cone: 0.7 });
    }));
    core.after(first + last * step, () => {
      const g = own(e, ry);
      cut(g, B(), [0, 1, 0.1], 0.75, 2.6, 0.45);
      cut(g, B(), [0, 1, 0.1], -0.75, 2.6, 0.45);
      g.put('wave', { ...B(), at: [0, 0.05, 1.3], size: 2.2, life: 0.55, face: 'flat', a: 1 });
      hit(g, B(), [0, 1.05, 1.4], 2.3, 110, 0.9);
    });
  }

  // ขึงใยเลือด: เส้นพุ่งจากมือไปปักรอบวง ใยกางบนพื้น แล้วรัดเข้ากลาง
  function bloodweb(e, s, ry, { at }) {
    const c = B();
    const first = s.windup / 1000;
    const snap = first + s.hits.at(-1).at / 1000;
    const g = spot(at, ry);
    const w = world();
    const PEGS = 7;
    const R = s.radius;
    const pegs = Array.from({ length: PEGS }, (_, i) => around(R, (i / PEGS) * TAU + 0.3, 0.05));
    stage.dim(0.62, snap + 0.1);
    const hand = () => [e.pos.x, e.viewY + 1.15, e.pos.z];
    pegs.forEach((p, i) => core.after(first * 0.35 + i * 0.012, () => {
      const to = g.map(p);
      w.put('comet', { ...c, face: 'line', w: 0.16, life: first * 0.6, a: 1.1, ends: (k) => {
        const from = hand();
        const mix = (t) => from.map((v, j) => v + (to[j] - v) * t);
        return [mix(out(k)), mix(Math.max(0, out(k) - 0.35))];
      } });
    }));
    core.after(first, () => {
      const life = snap - first + 0.25;
      const pull = (k) => 1 - 0.86 * inn(0.76, 0.9, k) ** 2;
      const show = (k) => Math.min(1, (1 - k) * 7);
      g.put('web', { ...c, at: [0, 0.06, 0], size: (k) => R * 1.08 * pull(k), life, face: 'flat', p: (k) => out(inn(0, 0.2, k)), a: show, order: 12 });
      pegs.forEach((p, i) => {
        const next = pegs[(i + 2) % PEGS];
        g.put('thread', { ...c, face: 'line', w: 0.07, life, p: 1, a: show, ends: (k) => [[p[0] * pull(k), 0.05, p[2] * pull(k)], [0, 1.75, 0]] });
        g.put('thread', { ...c, face: 'line', w: 0.045, life, p: 1, a: (k) => 0.8 * show(k), ends: (k) => [[p[0] * pull(k), 0.35, p[2] * pull(k)], [next[0] * pull(k) * 0.8, 1.15, next[2] * pull(k) * 0.8]] });
      });
      g.put('wave', { ...c, at: [0, 0.05, 0], size: R * 1.2, life: 0.45, face: 'flat', a: 1 });
      hit(g, c, [0, 0.9, 0], 1.2, 34, 0.4);
    });
    core.after(snap, () => {
      [0.4, 1.5, 2.6].forEach((a) => slit(g, c, [0, 1, 0], a, 2.6, 0.6, 0.34));
      g.put('splat', { ...c, at: [0, 0.03, 0], size: R, life: 1.1, face: 'flat', p: 4, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
      hit(g, c, [0, 1, 0], 1.9, 84, 0.7);
    });
  }

  function redmoon(e, s, ry, { at }) {
    const g = spot(at, ry);
    const first = s.windup / 1000;
    const end = first + s.hits.at(-1).at / 1000;
    const E = [0, 1, 0];
    stage.dim(0.26, end - 0.3, 4);
    core.after(end - 0.3, () => stage.dim(0.16, 0.4, 14));
    g.put('moon', { c1: [1.0, 0.05, 0.07], c2: [1.6, 0.4, 0.3], at: [2.2, 4.4, 8.6], size: (k) => 4.4 * (0.7 + 0.3 * out(inn(0, 0.25, k))), life: end + 0.8, a: (k) => Math.min(1, k * 7) * Math.min(1, (1 - k) * 6), order: 6 });
    g.put('spiral', { ...B(), at: [0, 0.05, 0], size: s.radius, life: end, face: 'flat', p: 2.2, a: (k) => 0.55 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 4) });
    const here = own(e, ry);
    smoke(here, [0, 0, 0], 9, 1.3);
    here.burst(50, { ...B(), at: [0, 0.8, 0], speed: [1, 4], g: 1 });
    // เงาพุ่งผ่านจากคนละมุม แต่ละร่างคือการฟันหนึ่งที
    s.hits.slice(0, -1).forEach((h, i) => core.after(first + h.at / 1000, () => {
      const a = 0.5 + i * 2.51;
      const from = around(3.3, a, 0.9);
      const to = around(3, a + Math.PI, 1.1);
      const turn = Math.atan2(to[0] - from[0], to[2] - from[2]);
      const lane = g.map([from[0] * 0.55, 0, from[2] * 0.55]);
      const stop = g.map([to[0] * 0.8, 0, to[2] * 0.8]);
      g.ghost(e, { at: [to[0] * 0.8, 0, to[2] * 0.8], turn, c: B(), anim: i % 2 ? 'dslice' : 'dchop', sec: 0.4, hitAt: 0.06, life: 0.46, glow: 0.9, move: (k) => lane.map((v, j) => v + (stop[j] - v) * out(inn(0, 0.35, k))) });
      smoke(g, from, 3);
      g.line('beam', from, to, { ...B(), w: (k) => 0.42 * (1 - k * 0.6), life: 0.45, a: 1.1 });
      slit(g, B(), E, g.rnd(0, 3), 2.6, 0.55, 0.3);
      stage.hit(0.4, B().lit);
      g.light(E, B().lit, 24, 0.25);
      g.burst(34, { ...B(), at: E, speed: [1.5, 7], dir: [to[0] - from[0], 1.5, to[2] - from[2]], cone: 0.5 });
    }));
    core.after(end - 0.24, () => star(own(e, ry), B(), [0.25, 1.2, 0.2], 1.1));
    core.after(end, () => {
      boom(g, B(), s.radius * 0.9, { power: 1.3, impact: true, rocks: 14, sparks: 150, crack: 1.9, cells: 4 });
      for (const t of [0.75, -0.75]) {
        cut(g, B(), [0, 1.1, -0.8], t, 3.4, 0.55);
        slit(g, B(), [0, 1.3, 0], t, 5, 1, 0.5);
      }
      for (let i = 0; i < 6; i += 1) smoke(g, around(1.8, i), 1, 1.2);
    });
  }

  // ร้อยเงา: พุ่งทะลุแนวไปโผล่ปลายทาง เงาที่ทิ้งไว้ตามทางฟันไล่กันทีละร่าง แล้วด้ายเลือดทั้งแนวขาดพร้อมกัน
  function nightline(e, s, ry, { at, to }) {
    const c = B();
    const first = s.windup / 1000;
    const end = first + s.hits.at(-1).at / 1000;
    const g = spot(at ?? e.pos, ry);
    const L = to ? Math.hypot(to.x - at.x, to.z - at.z) : s.length;
    stage.dim(0.24, end + 0.05, 5);
    g.put('moon', { c1: [1.0, 0.05, 0.07], c2: [1.6, 0.4, 0.3], at: [-3.4, 4.6, L + 5], size: (k) => 2.6 * (0.7 + 0.3 * out(inn(0, 0.25, k))), life: end + 0.6, a: (k) => Math.min(1, k * 7) * Math.min(1, (1 - k) * 6), order: 6 });
    core.every(first * 0.8, 0.09, () => smoke(g, [0, 0, 0], 1, 0.9));
    g.put('spiral', { ...c, at: [0, 0.05, 0], size: (k) => 1.9 - k * 0.8, life: first, face: 'flat', p: 2.4, a: (k) => 0.7 * Math.min(1, k * 4) });
    core.after(first, () => {
      stage.hit(0.8, c.lit);
      g.line('beam', [0, 0.95, 0], [0, 0.95, L], { ...c, w: 0.5, life: 0.45, a: 1.2 });
      smoke(g, [0, 0, 0], 6, 1.2);
      // ด้ายพาดไขว้ตลอดแนว ค้างไว้จนทีปิด
      const life = end - first + 0.12;
      for (let i = 0; i < 9; i += 1) {
        const z = (i / 8) * L;
        const side = i % 2 ? 1 : -1;
        core.after(i * 0.018, () => g.line('thread', [side * s.radius, 0.25, z], [-side * s.radius, 1.7, Math.min(L, z + 1.5)], { ...c, w: 0.055, life: life - i * 0.018, p: (k) => inn(0, 0.12, k), a: (k) => Math.min(1, (1 - k) * 9) }));
      }
    });
    const inner = s.hits.slice(0, -1);
    inner.forEach((h, i) => core.after(first + h.at / 1000 + 0.02, () => {
      const z = ((i + 0.7) / inner.length) * L;
      const side = i % 2 ? 1 : -1;
      g.ghost(e, { at: [side * 0.55, 0, z], turn: side > 0 ? -1.9 : 1.9, c, anim: i % 2 ? 'dslice' : 'dchop', sec: 0.42, hitAt: 0.05, life: 0.55, glow: 0.9 });
      cut(g, c, [0, 1, z], side * 0.5, 1.9, 0.36, side > 0 ? -1.6 : 1.6);
      slit(g, c, [0, 1.1, z], side * 0.8, 2.4, 0.5, 0.3);
      stage.hit(0.35, c.lit);
      g.light([0, 1, z], c.lit, 22, 0.25);
      g.burst(26, { ...c, at: [0, 1, z], speed: [1, 6] });
    }));
    core.after(end, () => {
      stage.hit(1.2, c.lit, true);
      g.light([0, 1.4, L / 2], c.lit, 34, 0.6);
      g.put('rift', { ...c, at: [0, 0.07, L / 2], face: 'flat', roll: -Math.PI / 2, size: (k) => [L / 2, 1, 1.3 * (1 - k * 0.5)], life: 0.8, a: (k) => 1.3 * (1 - k), p: 0.03, order: 12 });
      for (let i = 0; i < 4; i += 1) {
        const z = ((i + 0.5) / 4) * L;
        slit(g, c, [0, 1.1, z], 0.75, 3.4, 0.7, 0.45);
        slit(g, c, [0, 1.1, z], -0.75, 3.4, 0.7, 0.45);
        g.put('wave', { ...c, at: [0, 0.05, z], size: 1.7, life: 0.5, face: 'flat', a: 0.9 });
        g.burst(34, { ...c, at: [0, 1, z], speed: [2, 8] });
      }
      star(g, c, [0, 1.2, L], 2);
    });
  }
  // ---------- พัดโลหิต: ซัดมีดเลือดเป็นพัด ----------
  function bloodfan(e, s, ry) {
    const c = B();
    const first = s.windup / 1000;
    gather(own(e, ry), c, [0, 1.05, 0.2], first * 0.8, 10);
    core.after(first, () => {
      const g = own(e, ry);
      g.light([0, 1.1, 0.8], c.lit, 22, 0.3);
      stage.hit(0.3, c.lit);
      cut(g, c, [0, 1.05, 0.1], 0.12, 2.3, 0.4);
      cut(g, c, [0, 1, 0.1], -0.2, 1.7, 0.34);
      for (let i = 0; i < s.count; i += 1) {
        const a = (i - (s.count - 1) / 2) * s.spread;
        g.line('thread', [0, 1.05, 0.4], [Math.sin(a) * 3.4, 1.05, Math.cos(a) * 3.4], { ...c, w: 0.05, life: 0.3, p: (k) => inn(0, 0.3, k), a: (k) => 1 - k });
      }
      g.burst(24, { ...c, at: [0, 1.05, 0.6], dir: [0, 0.15, 1], cone: 0.9, speed: [2, 7] });
    });
  }
  // มีดเลือดหนึ่งเล่ม (server เป็นคนเดินลูก) · แสงดวงเดียวใช้ร่วมกันทั้งฉาก มีดจึงไม่มีไฟของตัวเอง
  function bloodKnife(s) {
    const w = world();
    const v = Math.hypot(s.vx, s.vz) || 1;
    const dir = [s.vx / v, s.vz / v];
    const at = (back) => [s.pos.x - dir[0] * back, s.pos.y, s.pos.z - dir[1] * back];
    const o = { ...B(), life: 3, hold: 0.2 };
    const parts = [
      w.put('comet', { ...o, face: 'line', ends: () => [at(-0.45), at(1.7)], w: 0.32, a: 1.35, order: 21 }),
      w.put('star', { ...o, move: () => at(-0.25), size: 0.5, a: 0.9, order: 22 }),
    ];
    let wait = 0;
    return {
      move(dt) {
        wait -= dt;
        if (wait > 0) return;
        wait = 0.06;
        w.burst(4, { ...B(), at: at(0.2), speed: [0.2, 1.2], g: 2, life: [0.2, 0.45] });
      },
      end() {
        for (const p of parts) p.end(0.05);
        w.put('flare', { ...B(), at: at(0), size: 0.9, life: 0.2, a: (k) => 1 - k, order: 25 });
        w.burst(16, { ...B(), at: at(0), speed: [1, 5], life: [0.2, 0.5] });
      },
    };
  }
  return { skill: { shadow, bloodrush, bloodweb, redmoon, nightline, bloodfan }, bloodKnife, shadowAct };
}
