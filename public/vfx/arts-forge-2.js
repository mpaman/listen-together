// ท่าชุดที่ 5 ของนักธนูและจอมเวท (กติกา: server/duel-forge.js) + ท่าเวทเดิมที่ได้กลไกใหม่ (นาฬิกาหยุดโลก หลุมดำ เหวี่ยงวงดาว)
import { drakeStep, SKILLS } from '../arena-rules.js';
import { around, down, inn, out, pop, TAU, TINT } from './arts-base.js';

const ms = (x) => x / 1000;
const WIND = { c1: [0.1, 0.95, 0.72], c2: [1.5, 1.8, 1.4], lit: [0.45, 1, 0.8], mark: 'gust' };
const LEAF = { c1: [0.3, 1.1, 0.35], c2: [1.5, 1.7, 0.7], lit: [0.45, 1, 0.6] };
const GOLD = TINT.gold;
const VOID = { c1: [0.45, 0.28, 1.25], c2: [1.45, 1.05, 0.75], lit: [0.55, 0.45, 1], mark: 'astral' };
const PLUME = [0.075, 0.06, 0.048];
const show = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);

export function forgeTwo({ core, stage, own, spot, world, boom, gather, hit, star, dust }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const hawks = new Map(); // เลขเหยี่ยว → { e, pos, dive, ends }
  const drakes = new Map(); // เลขมังกร → { x, z, ry, goal, trail, ends }

  // ---------- หัวใจพายุ ----------
  function galeheart(e, s, ry) {
    const g = own(e, ry);
    gather(g, WIND, [0, 1.1, 0], ms(s.windup), 14);
    g.put('omenWind', { c1: [0.06, 0.85, 0.6], c2: [1.1, 1.6, 1.3], real: true, at: [0, 0.04, 0], face: 'flat', size: 1.7, life: ms(s.windup) + 0.1, a: 0.8, order: 7 });
  }
  function galeOn({ e, ms: until }) {
    const life = ms(until);
    const w = world();
    const feet = (y = 0.05) => () => [e.pos.x, e.viewY + y, e.pos.z];
    const g = own(e, 0);
    stage.hit(0.4, WIND.lit);
    g.put('tornado', { ...WIND, at: [0, 0, 0], face: 'funnel', size: (k) => [0.6 + out(k) * 1.2, 2.8, 0.6 + out(k) * 1.2], life: 0.55, a: down });
    dust(g, [0, 0, 0], 6, { r: 0.4, size: 0.5, out: 1.4, life: 0.6 });
    w.put('timer', { ...WIND, real: true, move: feet(), face: 'flat', size: 0.8, life, a: 0.9, order: 9 });
    w.put('gust', { ...WIND, real: true, move: feet(0.04), face: 'flat', size: 1.15, life, hold: 0.12, a: (k) => 1.2 * show(6)(k), roll: (k) => -k * life * 7, order: 8 });
    // ริบบิ้นลมสามเส้นพันรอบตัวไต่ขึ้น
    for (let i = 0; i < 3; i += 1) {
      const at = (back) => { const t = core.clock() * 6.5 + (i / 3) * TAU - back; const y = 0.35 + i * 0.45 + 0.12 * Math.sin(t * 0.7); return [e.pos.x + Math.cos(t) * 0.55, e.viewY + y, e.pos.z + Math.sin(t) * 0.55]; };
      for (let n = 0; n < 3; n += 1) w.put('beam', { ...WIND, real: true, face: 'line', hold: 0.2, w: 0.13 - n * 0.035, life, a: (k) => (0.85 - n * 0.24) * show(8)(k), ends: () => [at(n * 0.38), at((n + 1) * 0.38)], order: 19 });
    }
    core.every(life, 0.09, () => w.burst(2, { ...LEAF, at: [e.pos.x, e.viewY + 0.5, e.pos.z], ring: [0.3, 0.7], speed: [0.2, 1.2], g: -1.2, orbit: 6, to: [e.pos.x, e.viewY + 1.4, e.pos.z], pull: 3, life: [0.4, 0.8] }));
  }

  // ---------- เหยี่ยวพายุ ----------
  const HIGH = 3.3;
  function hawkCall(e, s, ry, { at, again }) {
    const g = own(e, ry);
    if (again) { if (at) star(spot(at), WIND, [0, 0.4, 0], 0.9); return; }
    stage.dim(0.6, ms(s.windup) + 0.2, 5);
    gather(g, WIND, [0, 1.9, 0.2], ms(s.windup) * 0.9, 9);
    g.line('beam', [0, 1.7, 0.2], (k) => [0, 1.7 + 6 * out(k), 0.2 - 2 * k], { ...WIND, w: 0.3, life: ms(s.windup) + 0.1, a: 0.9 });
  }
  function hawk({ id, e, ms: until }) {
    if (hawks.has(id)) return;
    const life = ms(until) + 1.5;
    const w = world();
    const born = core.clock();
    const h = { e, dive: null, leave: 0, ends: [], yaw: e.ry ?? 0, pos: [e.pos.x - 5, 7, e.pos.z - 6], pitch: 0, bank: 0, tuck: 0 };
    hawks.set(id, h);
    const home = () => { const t = core.clock() * 1.15; return [e.pos.x + Math.cos(t) * 1.15, e.viewY + HIGH + Math.sin(t * 2.1) * 0.16, e.pos.z + Math.sin(t) * 1.15]; };
    core.follow(life, (_, dt) => {
      const now = core.clock();
      const from = [...h.pos];
      const d = h.dive;
      if (h.leave) { const t = now - h.leave; h.pos = h.pos.map((v, i) => v + [Math.sin(h.yaw) * 7, 5, Math.cos(h.yaw) * 7][i] * dt * Math.min(1, t * 3)); }
      else if (d) {
        const k = (now - d.at) / d.sec;
        // ดิ่งเข้าหาจุดแบบเร่ง ถึงพื้นตรงเวลาที่ server ตัดสิน แล้วเชิดขึ้น
        if (k < 1) { const q = k ** 2.1; h.pos = [0, 1, 2].map((i) => d.from[i] + (d.to[i] - d.from[i]) * q + (i === 1 ? Math.sin(k * Math.PI) * 0.5 : 0)); h.tuck = inn(0.1, 0.35, k) * (1 - inn(0.85, 1, k)); }
        else h.dive = null;
      } else { const goal = home(); const q = 1 - Math.exp(-(now - born < 0.8 ? 5 : 3.2) * dt); h.pos = h.pos.map((v, i) => v + (goal[i] - v) * q); h.tuck *= Math.exp(-6 * dt); }
      const v = h.pos.map((x, i) => (x - from[i]) / Math.max(dt, 1e-3));
      const flat = Math.hypot(v[0], v[2]);
      if (flat > 0.3) { const want = Math.atan2(v[0], v[2]); const off = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw)); h.yaw += off * (1 - Math.exp(-9 * dt)); h.bank += (-off * 1.4 - h.bank) * (1 - Math.exp(-6 * dt)); }
      h.pitch += (Math.atan2(-v[1], Math.max(1, flat)) - h.pitch) * (1 - Math.exp(-12 * dt));
      return hawks.has(id) || now - h.leave < 1;
    });
    h.ends.push(
      model(w, 0, 'hawk', { c: WIND, body: PLUME, life, seed: 3, at: () => h.pos, size: 1, turn: () => h.yaw, tip: () => [h.pitch, 0, h.bank], flap: (_, t) => (h.dive ? 0.3 : Math.sin(t * 8.5) * (0.55 + 0.45 * Math.sin(t * 1.3))), tuck: () => h.tuck, heat: 0.35, melt: (k) => (h.leave ? inn(0.35, 0.9, core.clock() - h.leave) : 0) }),
      w.put('gust', { ...WIND, real: true, move: () => [h.pos[0], 0.05, h.pos[2]], face: 'flat', size: 0.75, life, hold: 0.2, a: () => (h.leave ? 0 : 0.7), order: 8 }),
    );
    core.every(ms(until), 0.06, () => { if (hawks.has(id)) for (const side of [1, -1]) w.burst(1, { ...WIND, at: [h.pos[0] + Math.cos(h.yaw) * side * 1.6, h.pos[1], h.pos[2] - Math.sin(h.yaw) * side * 1.6], speed: [0.1, 0.5], g: 0.4, life: [0.3, 0.6] }); });
  }
  function hawkDive({ id, at, ms: wait }) {
    const h = hawks.get(id);
    const g = spot(at);
    const sec = ms(wait);
    const R = SKILLS.hawk.radius;
    g.put('omenWind', { c1: [0.06, 0.85, 0.6], c2: [1.1, 1.6, 1.3], real: true, at: [0, 0.035, 0], face: 'flat', size: R + 0.35, life: sec, a: 1, order: 7 });
    if (h) {
      h.dive = { at: core.clock(), sec, from: [...h.pos], to: [at.x, 0.7, at.z] };
      core.after(sec * 0.3, () => world().line('comet', () => [h.pos, [h.pos[0] - Math.sin(h.yaw) * 1.8, h.pos[1] + 1.5, h.pos[2] - Math.cos(h.yaw) * 1.8]], null, { ...WIND, real: true, w: 0.55, life: sec * 0.75, a: 0.9, order: 19 }));
    }
    core.after(sec, () => {
      const q = spot(at, h?.yaw ?? 0);
      hit(q, WIND, [0, 0.9, 0], 1.3, 34, 0.45);
      q.put('claw', { ...WIND, real: true, at: [0, 1.1, 0], size: [0.95, 1.05], roll: 0.4, life: 0.42, a: 1.1, order: 23 });
      dust(q, [0, 0, 0], 5, { r: 0.4, size: 0.5, out: 1, life: 0.55 });
      model(q, 0, 'petals', { c: { c1: [0.35, 0.3, 0.24], c2: [0.8, 0.75, 0.62] }, life: 0.9, n: 26, fly: ([a, b, c, d], k) => q.map([Math.cos(a * TAU) * (0.3 + out(k) * (0.7 + b)), 0.8 + d * 1.2 * Math.sin(k * 2.6) - k * 0.5, Math.sin(a * TAU) * (0.3 + out(k) * (0.7 + c))]).concat(0.8 * (1 - k)) });
    });
  }
  function hawkEnd({ id }) {
    const h = hawks.get(id);
    if (!h) return;
    h.leave = core.clock();
    core.after(0.95, () => { for (const p of h.ends) p.end(0.05); });
    hawks.delete(id);
  }

  // ---------- มังกรบัญชา ----------
  const LONG = 7.5;
  function winddrake(e, s, ry, { at, again }) {
    if (again) {
      if (!at) return;
      // จุดที่สั่ง: วงลมหดเข้าให้เห็นว่ามังกรจะหันไปทางไหน
      const t = spot(at);
      t.put('ring', { ...WIND, at: [0, 0.08, 0], face: 'flat', size: (k) => 1.3 - k, life: 0.4, a: show(3), order: 12 });
      star(t, WIND, [0, 0.4, 0], 0.8);
      return;
    }
    const g = own(e, ry);
    const first = ms(s.windup);
    stage.dim(0.45, first + 0.3, 4);
    gather(g, WIND, [0, 1.2, 0.6], first * 0.8, 12);
    g.put('spiral', { ...WIND, at: [0, 1.2, 0.7], size: 1.1, life: first, p: 2.4, a: (k) => k * 1.1, order: 19 });
    g.put('tornado', { ...WIND, at: [0, 0, 0.6], face: 'funnel', size: (k) => [0.8 + k * 0.7, 3, 0.8 + k * 0.7], life: first + 0.2, a: (k) => 0.5 * show(4)(k) });
  }
  function drake({ id, at, ry, goal, ms: until }) {
    if (drakes.has(id)) return drakeAt({ id, at, ry, goal });
    const s = SKILLS.winddrake;
    const life = ms(until) + 1.1;
    const w = world();
    const d = { x: at.x, z: at.z, ry, goal: goal ?? at, off: { x: 0, z: 0 }, trail: [], run: 0, leave: 0, ends: [] };
    drakes.set(id, d);
    stage.hit(0.6, WIND.lit);
    star(spot(at, ry), WIND, [0, 1.2, 0.3], 1.8);
    core.follow(life, (t, dt) => {
      const step = d.leave ? { ry: d.ry, x: d.x + Math.sin(d.ry) * s.speed * dt, z: d.z + Math.cos(d.ry) * s.speed * dt } : drakeStep(d, s, dt, Infinity);
      const fix = 1 - Math.exp(-8 * dt); // จุดจริงจาก server ค่อย ๆ ดึงเข้าหา ตัวไม่กระตุก
      const [ox, oz] = [d.off.x * fix, d.off.z * fix];
      Object.assign(d, { ry: step.ry, x: step.x + ox, z: step.z + oz });
      d.off = { x: d.off.x - ox, z: d.off.z - oz };
      d.run += s.speed * dt;
      const y = 1.15 + Math.sin(d.run * 0.95) * 0.32 + (d.leave ? (core.clock() - d.leave) ** 1.6 * 6 : 0);
      d.trail.unshift([d.x, y, d.z, d.run]);
      while (d.trail.length > 2 && d.trail.at(-1)[3] < d.run - LONG - 1) d.trail.pop();
    });
    // ตัวมังกรร้อยตามทางที่หัวเพิ่งผ่าน จึงเลื้อยตามโค้งจริง
    const sample = (q) => {
      const want = d.run - q * LONG;
      const { trail } = d;
      const i = trail.findIndex((p) => p[3] <= want);
      const tail = trail.at(-1) ?? [d.x, 1.1, d.z, 0];
      if (i < 0) return [tail[0] - Math.sin(ry) * (tail[3] - want) * 0.02, tail[1], tail[2] - Math.cos(ry) * (tail[3] - want) * 0.02, 0.02];
      if (!i) return [...trail[0].slice(0, 3), 1];
      const [a, b] = [trail[i - 1], trail[i]];
      const k = (a[3] - want) / Math.max(1e-4, a[3] - b[3]);
      const sway = Math.sin(want * 1.7) * 0.22 * q;
      return [a[0] + (b[0] - a[0]) * k + Math.cos(d.ry) * sway, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k - Math.sin(d.ry) * sway, Math.min(1, Math.max(0.02, (want - tail[3]) / 0.7))];
    };
    d.ends.push(
      model(w, 0, 'dragon', { c: WIND, body: [0.02, 0.17, 0.13], life, thick: 0.4, path: () => sample, heat: 0.5, jaw: () => 0.45 + 0.4 * Math.sin(core.clock() * 5), melt: () => (d.leave ? inn(0.3, 0.95, core.clock() - d.leave) : 0) }),
      w.put('omenWind', { c1: [0.06, 0.85, 0.6], c2: [1.1, 1.6, 1.3], real: true, move: () => [d.x, 0.045, d.z], face: 'flat', size: s.radius + 0.35, life, hold: 0.8, a: () => (d.leave ? 0 : 0.75), order: 8 }),
    );
    core.every(ms(until), 0.045, () => {
      if (!drakes.has(id) || d.trail.length < 2) return;
      const p = sample(core.rand(0, 0.8));
      w.burst(4, { ...WIND, at: [p[0], p[1], p[2]], speed: [0.3, 2], g: 0.5, life: [0.35, 0.8], spread: 0.35 });
      if (w.rnd() < 0.4) w.put('smoke', { c1: [0.35, 0.9, 0.75], c2: [0.12, 0.4, 0.34], at: [p[0], p[1] - 0.2, p[2]], size: (k) => 0.4 + k * 0.7, life: 0.7, a: 0.35, order: 16 });
      if (w.rnd() < 0.35) dust(w, [d.x, 0, d.z], 1, { r: 0.5, size: 0.5, out: 0.8, life: 0.6 });
    });
  }
  function drakeAt({ id, at, ry, goal }) {
    const d = drakes.get(id);
    if (!d) return;
    d.off = { x: at.x - d.x, z: at.z - d.z };
    if (Math.hypot(d.off.x, d.off.z) > 2.5) Object.assign(d, { x: at.x, z: at.z, off: { x: 0, z: 0 } });
    d.ry = ry;
    if (goal) d.goal = goal;
  }
  function drakeEnd({ id }) {
    const d = drakes.get(id);
    if (!d) return;
    d.leave = core.clock();
    drakes.delete(id);
    const g = spot(d);
    g.put('tornado', { ...WIND, at: [0, 0, 0], face: 'funnel', size: (k) => [0.7 + out(k), 4.2, 0.7 + out(k)], life: 0.9, a: down });
    core.after(1, () => { for (const p of d.ends) p.end(0.05); });
  }

  // ---------- หลุมดำ: ต้องรู้สึกว่ากำลังถูกดูด ----------
  function blackhole(e, s, ry, { at }) {
    if (!at) return;
    const start = ms(s.windup);
    const pull = ms(s.pull.ms);
    const g = spot(at, ry);
    const w = world();
    const R = s.pull.radius;
    const Y = 2.45; // ลอยเหนือหัว ตัวคนในวงต้องไม่ถูกบัง
    stage.dim(0.5, start + pull);
    gather(own(e, ry), VOID, [0, 1.5, 0.3], start * 0.75, 9);
    core.after(start * 0.6, () => w.put('comet', { ...VOID, face: 'line', w: 0.24, life: start * 0.4, a: 1.1, ends: (k) => [k, Math.max(0, k - 0.4)].map((t) => [e.pos.x + (at.x - e.pos.x) * t, 1.5 + t * 0.2, e.pos.z + (at.z - e.pos.z) * t]) }));
    core.after(start, () => {
      const grow = (k) => 1.35 * pop(inn(0, 0.14, k)) * (1 + 0.35 * k) * (1 - inn(0.93, 1, k) ** 2 * 0.95);
      g.put('hole', { ...VOID, at: [0, Y, 0], size: (k) => 1.35 * grow(k), life: pull, a: (k) => Math.min(1, k * 14), order: 21 });
      g.put('spiral', { ...VOID, at: [0, 0.06, 0], size: R, life: pull, face: 'flat', p: 3.4, a: (k) => 0.75 * Math.min(1, k * 8) * Math.min(1, (1 - k) * 6), order: 8 });
      // วงแหวนหดเข้ากลางซ้ำ ๆ ถี่ขึ้นตามแรงดูด: ตาอ่านทิศได้ทันทีว่าไหลเข้า ไม่ใช่ลอยอยู่เฉย ๆ
      for (let t = 0.02; t < pull - 0.15; t += 0.24 - 0.13 * (t / pull)) core.after(t, () => {
        g.put('ring', { ...VOID, at: [0, 0.07, 0], face: 'flat', size: (k) => R * (1 - k ** 1.6 * 0.95), life: 0.5, a: (k) => Math.min(1, k * 5) * 0.9, order: 12 });
      });
      // เส้นความเร็วพุ่งเข้ารู
      core.every(pull - 0.12, 0.03, (k) => {
        const a = g.rnd(0, TAU);
        const [y0, far] = [g.rnd(0.1, 2.9), R * g.rnd(0.85, 1.25)];
        g.line('comet', (q) => { const p = q ** 1.8; const r = far * (1 - p); const r2 = far * Math.min(1, 1 - p + 0.32 * (1 - q * 0.4)); const spin = a + p * 1.5; return [around(r, spin, y0 + (Y - y0) * p), around(r2, spin - 0.24, y0 + (Y - y0) * Math.max(0, p - 0.2))]; }, null, { ...VOID, w: 0.07 + k * 0.07, life: 0.42 - k * 0.14, a: 0.95, order: 19 });
      });
      for (let i = 0; i < 9; i += 1) core.after((i / 9) * pull * 0.65, () => model(g, ry, 'boulder', { c: VOID, life: 0.6, seed: i, size: (k) => (0.22 + (i % 3) * 0.12) * (1 - k ** 3), turn: (k) => k * 9, tip: (k) => [k * 7, 0, 0], heat: 0, at: (k) => { const p = k ** 1.9; return around((R + 0.4) * (1 - p), i * 2.4 + p * 2.2, 0.05 + (Y - 0.05) * p); } }));
      core.every(pull - 0.1, 0.09, () => dust(g, [0, 0, 0], 1, { r: R * 0.9, size: 0.45, up: 0.9, out: -R * 0.75, life: 0.5 }));
      g.light([0, 2, 0], VOID.lit, 20, pull);
    });
    core.after(start + pull, () => {
      boom(g, VOID, s.radius, { power: 0.95, rocks: 12, crack: 1.3, sparks: 120 });
      star(g, VOID, [0, Y, 0], 2.8);
      g.put('ring', { ...VOID, at: [0, Y, 0], size: (k) => 0.3 + out(k) * 3, life: 0.45, a: down, order: 22 });
    });
  }

  // ---------- นาฬิกาหยุดโลก: หยุด หมุนย้อน ลากกลับ แล้วระเบิดที่เดิม ----------
  function timestop(e, s, ry, { at }) {
    const g = spot(at ?? e.pos, ry);
    const start = ms(s.windup);
    const end = start + ms(s.undo.boom);
    const life = end + 0.15;
    const turnOff = (k) => Math.min(1, (1 - k) * 7);
    // เดินเร็วขึ้นเรื่อย ๆ → หยุดกึก → หมุนย้อนรวดเดียวตอนลากคู่กลับ
    const hand = (k) => { const t = k * life; const a = 6 * Math.min(start, t) ** 2; return a - 26 * inn(start + ms(s.undo.wait) - 0.1, start + ms(s.undo.wait + s.undo.ms), t) ** 1.6; };
    gather(own(e, ry), GOLD, [0, 1.7, 0.2], start * 0.8, 10);
    stage.dim(0.28, start, 4);
    g.put('clock', { ...GOLD, at: [0, 0.05, 0], size: (k) => (s.radius + 0.1) * out(inn(0, 0.1, k)), life, face: 'flat', p: hand, a: (k) => 0.9 * turnOff(k), order: 9 });
    g.put('clock', { ...GOLD, at: [0, 3.3, 3.6], size: (k) => 3 * out(inn(0, 0.14, k)), life, p: hand, a: turnOff, order: 6 });
    // เฟืองลอยซ้อนหน้าปัดใหญ่ ขบกันหมุนคนละทาง · ตัวเลขทองลอยล้อมวง
    for (const [x, y, n, v] of [[-3.1, 1.9, 1.05, 1], [3, 5, 0.85, -1], [3.3, 2, 0.7, 1.4], [-2.7, 4.9, 0.6, -1.6]]) g.put('clock', { ...GOLD, at: [x, y, 3.3], size: (k) => n * pop(inn(0, 0.12, k)), life, p: (k) => hand(k) * v, a: (k) => 0.75 * turnOff(k), order: 7 });
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      core.after(start * 0.25 + i * 0.035, () => g.line('hand', (k) => { const r = s.radius * 0.96; const y = 0.15 + 0.55 * pop(inn(0, 0.2, k)); return [around(r, a, 0.05), around(r, a, y + (i % 3 ? 0 : 0.45))]; }, null, { ...GOLD, real: true, w: i % 3 ? 0.13 : 0.24, life: life - start * 0.25 - i * 0.035, hold: 0.3, a: show(9), order: 18 }));
    }
    core.every(start, 0.05, () => g.burst(8, { ...GOLD, at: [0, 0.2, 0], ring: [1.2, s.radius], speed: [0.2, 1.4], g: -2.4, life: [0.8, 1.6], drag: 0.4, size: [0.014, 0.038] }));
    core.after(start, () => {
      stage.hit(0.9, GOLD.lit, true);
      stage.grey(0.9, ms(s.undo.wait + s.undo.ms));
      stage.dim(0.42, ms(s.undo.boom), 14);
      g.put('wave', { ...GOLD, at: [0, 0.06, 0], size: s.radius * 1.2, life: 0.5, face: 'flat', a: 1 });
      // เศษฝุ่นค้างกลางอากาศ: เวลาหยุดจริง
      for (let i = 0; i < core.amount(26); i += 1) { const p = around(s.radius * Math.sqrt(g.rnd(0, 1)), g.rnd(0, TAU), g.rnd(0.3, 2.8)); g.put('star', { ...GOLD, real: true, at: p, size: g.rnd(0.12, 0.3), life: ms(s.undo.boom), hold: 0.05, a: (k) => 0.8 * Math.min(1, (1 - k) * 8), order: 20 }); }
      for (let i = 0; i < 3; i += 1) { const a = 0.35 + i * 2.1; g.line('hand', around(-0.7, a, 0.35), around(s.radius - 0.1, a, 0.3), { ...GOLD, w: 0.4, life: 0.6, a: (k) => 1.1 * (1 - k) }); }
    });
  }
  // จุดที่จะถูกลากกลับไป: เงาตัวเองในอดีตยืนรออยู่ + เขตระเบิด
  function undo({ foe, at, from, wait, ms: run, boom: until }) {
    if (!at) return;
    const p = spot(at);
    const w = world();
    const R = SKILLS.timestop.undo.radius;
    p.put('omenStar', { c1: [0.2, 0.3, 1.25], c2: [1.25, 1.45, 2], real: true, at: [0, 0.035, 0], face: 'flat', size: R + 0.35, life: ms(until), a: 1, order: 7 });
    p.put('clock', { ...GOLD, real: true, at: [0, 0.07, 0], face: 'flat', size: 1.2, life: ms(until), p: (k) => -k * 22, a: show(9), order: 12 });
    p.put('echo', { ...GOLD, real: true, at: [0, 0.85, 0], size: [0.85, 0.95], life: ms(wait + run), a: show(6), order: 17 });
    if (from) w.line('thread', [from.x, 0.12, from.z], [at.x, 0.12, at.z], { ...GOLD, real: true, w: 0.16, life: ms(wait + run), p: (k) => inn(0, 0.4, k), a: 1, order: 11 });
    core.after(ms(wait), () => core.every(ms(run), 0.035, () => { w.put('echo', { ...GOLD, at: [foe.pos.x, foe.viewY + 0.85, foe.pos.z], size: [0.85, 0.95], life: 0.35, a: 0.7, order: 16 }); w.burst(6, { ...GOLD, at: [foe.pos.x, 1, foe.pos.z], speed: [0.4, 2] }); }));
    core.after(ms(until), () => {
      boom(p, GOLD, R, { power: 1.4, impact: true, rocks: 18, sparks: 150, cells: 6, crack: 1.7 });
      star(p, GOLD, [0, 1.6, 0], 3.6);
      for (let i = 0; i < 12; i += 1) p.line('hand', [0, 0.6, 0], (k) => around(R * 1.25 * out(k), (i / 12) * TAU, 0.6 + 0.5 * k), { ...GOLD, w: 0.24, life: 0.4, a: down, order: 22 });
    });
  }

  // ---------- เหวี่ยงวงดาว ----------
  function nova(e, s, { at }) {
    const g = spot(at ?? { x: e.pos.x, z: e.pos.z });
    const { outer, run } = s.nova;
    const life = ms(run);
    const r = (k) => s.radius + (outer - s.radius) * k;
    stage.hit(0.5, GOLD.lit);
    star(g, GOLD, [0, 1, 0], 1.8);
    g.put('ring', { ...GOLD, real: true, at: [0, 0.07, 0], face: 'flat', size: (k) => r(k) / 0.94, life, a: 1, order: 12 });
    g.put('tornado', { ...GOLD, real: true, at: [0, 0, 0], face: 'tube', size: (k) => [r(k), 1, r(k)], life, a: 0.5 });
    for (let i = 0; i < 8; i += 1) {
      const a = (k) => (i / 8) * TAU + k * 2.4;
      g.put('orb', { ...GOLD, real: true, move: (k) => around(r(k), a(k), 0.95), size: 0.36, life, a: 1, order: 21 });
      g.line('comet', (k) => [around(r(k), a(k), 0.95), around(r(k) * 0.86, a(k) - 0.4, 0.95)], null, { ...GOLD, real: true, w: 0.3, life, a: 1, order: 20 });
    }
    core.after(life, () => { for (let i = 0; i < 8; i += 1) star(g, GOLD, around(outer, (i / 8) * TAU + 2.4, 0.95), 0.8); });
  }

  return {
    skill: { galeheart, hawk: hawkCall, winddrake, blackhole, timestop },
    nova,
    steps: { 'galeheart.buff': galeOn, 'hawk.hawk': hawk, 'hawk.dive': hawkDive, 'hawk.hawkEnd': hawkEnd, 'winddrake.drake': drake, 'winddrake.drakeAt': drakeAt, 'winddrake.drakeEnd': drakeEnd, 'timestop.undo': undo },
    clear() { hawks.clear(); drakes.clear(); },

  };
}
