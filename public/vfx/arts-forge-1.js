// ท่าชุดที่ 5 ของนักดาบ นักฆ่า คนเถื่อน (กติกา: server/duel-forge.js) · skill = ตอนกดปุ่ม, steps = ตามที่ server ตัดสิน
import { around, down, inn, out, pop, STONE, TAU, TINT } from './arts-base.js';

const ms = (x) => x / 1000;
const BLOOD = TINT.blood;
const VOLT = TINT.volt;
const STEEL = [0.1, 0.13, 0.2];
const show = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);

export function forgeOne({ core, stage, own, spot, world, boom, gather, slit, cut, smoke, hit, star }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const pillars = new Map(); // เลขเสา → { at, ends, on, e }
  const dooms = new Map(); // คนโดนตรา → ชิ้นของตรา
  const drop = (map, key, tail) => { for (const p of map.get(key)?.ends ?? map.get(key) ?? []) p.end(tail); map.delete(key); };

  // ---------- เงาตีตาม ----------
  // เงาฟันพร้อมเจ้าของ: เสี้ยวดำขอบแดงจากจุดที่เงายืน · range = ระยะของท่าที่เลียนแบบ
  function mimic({ at, ry, range = 1.8, windup = 0.1, heavy = false }) {
    const g = spot(at, ry);
    core.after(windup, () => {
      for (const [tilt, wait] of [[0.5, 0], [-0.4, 0.05]]) core.after(wait, () => cut(g, { ...BLOOD, c1: [0.5, 0.02, 0.12] }, [0, 1, 0.1], tilt, range + 0.35, 0.26));
      g.put('smoke', { ...BLOOD, at: [0, 0.9, 0.7], size: (k) => 0.5 + k * 0.7, life: 0.4, a: 0.9, order: 16 });
      if (heavy) slit(g, BLOOD, [0, 1, 1], 0.7, 2.2, 0.45, 0.28);
    });
  }

  // ---------- คืนจันทร์เลือด ----------
  function bloodmoon(e, s, ry) {
    const g = own(e, ry);
    stage.dim(0.45, ms(s.windup) + 0.3, 5);
    smoke(g, [0, 0, 0], 6, 1);
    gather(g, BLOOD, [0, 1.2, 0], ms(s.windup) * 0.9, 14);
    g.line('beam', [0, 1.4, 0], (k) => [0, 1.4 + 6 * out(k), 0], { ...BLOOD, w: 0.35, life: ms(s.windup) + 0.15, a: 1 });
  }
  function moonrise({ e, ms: until }) {
    const life = ms(until);
    const w = world();
    const at = [e.pos.x, 0, e.pos.z];
    stage.dim(0.68, life, 3);
    stage.hit(0.6, BLOOD.lit);
    const feet = () => [e.pos.x, e.viewY + 0.05, e.pos.z];
    w.put('timer', { ...BLOOD, real: true, move: feet, face: 'flat', size: 0.85, life, a: 0.9, order: 9 });
    w.put('spiral', { ...BLOOD, real: true, move: feet, face: 'flat', size: 1.1, life, p: 2.6, a: (k) => 0.5 * show(6)(k), order: 8 });
    core.every(life, 0.07, () => {
      w.put('smoke', { ...BLOOD, at: [e.pos.x + w.rnd(-0.3, 0.3), e.viewY + w.rnd(0.2, 1.2), e.pos.z + w.rnd(-0.3, 0.3)], size: (k) => 0.24 + k * 0.4, life: 0.5, a: 0.7, order: 15 });
      w.burst(2, { ...BLOOD, at: [e.pos.x, e.viewY + 0.9, e.pos.z], spread: 0.4, speed: [0.1, 0.8], g: -2.2, life: [0.4, 0.9] });
    });
  }
  function harvest({ e, foe, ms: wait }) {
    const g = spot(foe.pos);
    const sec = ms(wait);
    stage.dim(0.3, sec + 0.1, 12);
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; g.line('thread', [0, 1, 0], (k) => { const p = around(1.6 * out(inn(0, 0.5, k)), a, 1 + 1.6 * out(inn(0, 0.5, k))); return p; }, { ...BLOOD, w: 0.08, life: sec + 0.1, p: 1, a: 1, order: 20 }); }
    core.after(sec, () => {
      stage.hit(1, BLOOD.lit, true);
      hit(g, BLOOD, [0, 1.1, 0], 2, 100, 0.9);
      for (let i = 0; i < 4; i += 1) slit(g, BLOOD, [0, 1.1, 0], (i / 4) * Math.PI + 0.3, 3, 0.55, 0.38);
      g.put('splat', { ...BLOOD, at: [0, 0.04, 0], face: 'flat', size: 1.9, life: 2, a: 1, order: 8 });
      if (!e) return;
      // เลือดบินกลับไปหาเจ้าของ
      world().line('comet', (k) => { const t = out(k); const mix = (q) => [foe.pos.x + (e.pos.x - foe.pos.x) * q, 1.1 + Math.sin(q * Math.PI) * 0.8, foe.pos.z + (e.pos.z - foe.pos.z) * q]; return [mix(t), mix(Math.max(0, t - 0.35))]; }, null, { ...BLOOD, w: 0.4, life: 0.4, a: 1 });
    });
  }

  // ---------- ตราประหาร ----------
  function deathmark(e, s, ry, { at }) {
    const g = own(e, ry);
    stage.dim(0.4, ms(s.windup) + 0.2, 8);
    smoke(g, [0, 0, 0], 9, 1.2);
    if (!at) return;
    const t = spot(at);
    t.put('omenShade', { c1: [1.15, 0.08, 0.62], c2: [1.7, 0.9, 1.4], real: true, at: [0, 0.035, 0], face: 'flat', size: 1, life: ms(s.windup), a: 1, order: 7 });
    core.every(ms(s.windup), 0.05, () => t.put('smoke', { ...BLOOD, at: around(t.rnd(0.3, 0.9), t.rnd(0, TAU), 0.2), size: (k) => 0.3 + k * 0.5, life: 0.5, a: 0.9, order: 15 }));
  }
  function doomMark({ foe, ms: until }) {
    drop(dooms, foe, 0);
    const w = world();
    const life = ms(until);
    stage.hit(0.6, BLOOD.lit);
    star(spot(foe.pos), BLOOD, [0, 1.2, 0], 1.6);
    dooms.set(foe, [
      w.put('doom', { ...BLOOD, real: true, move: () => [foe.pos.x, foe.viewY + 2.45, foe.pos.z], size: (k) => 0.62 * pop(inn(0, 0.07, k)) * (1 + 0.25 * inn(0.8, 1, k)), life, a: 1, order: 24 }),
      w.put('timer', { ...BLOOD, real: true, move: () => [foe.pos.x, foe.viewY + 0.05, foe.pos.z], face: 'flat', size: 0.95, life, a: 0.95, order: 9 }),
    ]);
  }
  function doomPop({ e, foe, ms: wait }) {
    drop(dooms, foe, 0.1);
    const g = spot(foe.pos);
    const sec = ms(wait);
    stage.dim(0.2, sec + 0.12, 14);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + 0.4;
      const [from, to] = [around(3, a), around(1.2, a + Math.PI)];
      core.after(i * 0.03, () => {
        g.ghost(e, { at: from, turn: Math.PI / 2 - a + Math.PI, c: BLOOD, anim: i % 2 ? 'dslice' : 'dchop', sec: sec + 0.2, hitAt: sec - i * 0.03, life: sec + 0.3, glow: 1, move: (k) => { const q = inn(0.25, 0.7, k) ** 2; const [x, , z] = g.map(from.map((v, n) => v + (to[n] - v) * q)); return [x, 0, z]; } });
        smoke(g, from, 3, 0.8);
      });
    }
    core.after(sec, () => {
      stage.hit(1.3, BLOOD.lit, true);
      hit(g, BLOOD, [0, 1.1, 0], 2.4, 110, 1);
      for (let i = 0; i < 4; i += 1) { slit(g, BLOOD, [0, 1.1, 0], (i / 4) * Math.PI + 0.4, 4, 0.7, 0.45); g.line('beam', around(2.6, (i / 4) * TAU + 0.4, 1), around(2.6, (i / 4) * TAU + 0.4 + Math.PI, 1.1), { ...BLOOD, w: 0.35, life: 0.35, a: 1 }); }
      g.put('splat', { ...BLOOD, at: [0, 0.04, 0], face: 'flat', size: 2.1, life: 2.2, a: 1, order: 8 });
    });
  }

  // ---------- เสาอัสนี ----------
  const HEAD = 3.4; // จากมือจับถึงหัวค้อนในโมเดล
  const SIZE = 1.05;
  const thunder = (g, at, w = 0.24) => {
    const top = [at[0] + g.rnd(-0.9, 0.9), 8.5, at[2] + g.rnd(-0.9, 0.9)];
    g.zap(top, at, { ...VOLT, w, life: 0.34 });
    g.zap(top, at, { ...VOLT, w: w * 0.45, life: 0.45 });
    for (let i = 0; i < 3; i += 1) { const y = g.rnd(1.6, 5); g.zap([at[0], y, at[2]], [at[0] + g.rnd(-1.5, 1.5), y - g.rnd(0.8, 1.6), at[2] + g.rnd(-1.2, 1.2)], { ...VOLT, w: w * 0.4, life: 0.26 }); }
  };
  function stormpillar(e, s, ry, { at, to, again }) {
    if (!at) return;
    if (again) return recall(e, s, { at, to });
    const g = spot(at, ry);
    const first = ms(s.windup);
    const FALL = 0.22;
    stage.dim(0.4, first + 0.3, 4);
    gather(own(e, ry), VOLT, [0, 1.8, 0.1], first * 0.7, 10);
    core.every(first * 0.9, 0.14, () => { const p = around(g.rnd(0.3, 2.4), g.rnd(0, TAU), 6); g.zap(p, [p[0] + g.rnd(-1.4, 1.4), 5.4, p[2] + g.rnd(-1.4, 1.4)], { ...VOLT, w: 0.07, life: 0.14 }); });
    core.after(first - FALL, () => {
      model(g, ry, 'warhammer', { c: VOLT, body: STEEL, life: FALL + 0.08, at: (k) => [0, (HEAD + 0.55) * SIZE + 7 * (1 - inn(0, FALL / (FALL + 0.08), k) ** 2), 0], size: SIZE, tip: () => [Math.PI, 0, 0], heat: 0.5 });
      g.line('comet', (k) => [[0, 7 * (1 - k * k), 0], [0, 7 * (1 - k * k) + 4, 0]], null, { ...VOLT, w: 1.1, life: FALL, a: 1 });
    });
    core.after(first, () => {
      thunder(g, [0, 0.1, 0], 0.42);
      boom(g, STONE, s.radius + 0.35, { power: 1.4, crack: 2, sparks: 40 });
      g.put('scorch', { ...VOLT, at: [0, 0.045, 0], face: 'flat', size: s.radius * 1.5, life: 2.4, a: 1, order: 9 });
      g.burst(90, { ...VOLT, at: [0, 0.4, 0], speed: [2, 9], up: [0.2, 1.6] });
      stage.hit(1, VOLT.lit, true);
    });
  }
  function pillar({ id, e, at, ms: until }) {
    drop(pillars, id, 0);
    const g = spot(at);
    const w = world();
    const life = ms(until) + 0.4;
    const top = [at.x, 2.2, at.z];
    const chest = () => [e.pos.x, e.viewY + 1.15, e.pos.z];
    const p = { linked: true, ends: [] };
    pillars.set(id, p);
    p.ends.push(
      model(g, 0, 'warhammer', { c: VOLT, body: STEEL, life, seed: 3, at: (k) => [0, (HEAD + 0.55) * SIZE + Math.sin(k * life * 9) * 0.015, 0], size: SIZE, tip: () => [Math.PI - 0.05, 0, 0.07], heat: () => 0.35 + 0.3 * Math.sin(core.clock() * 9), melt: (k) => inn(0.93, 1, k) }),
      w.put('bolt', { ...VOLT, real: true, face: 'zig', ends: () => [top, chest()], w: 0.17, life, a: () => (p.linked ? 1 : 0.12), order: 20 }),
      w.put('bolt', { ...VOLT, real: true, face: 'zig', ends: () => [top, chest()], w: 0.08, life, a: () => (p.linked ? 0.8 : 0), order: 20 }),
      // เงาของสายบนพื้น: เขตที่โดนจริง มองจากบนก็รู้ว่าสายพาดตรงไหน
      w.put('thread', { ...VOLT, real: true, face: 'line', ends: () => [[at.x, 0.06, at.z], [e.pos.x, 0.06, e.pos.z]], w: 0.3, life, p: 1, a: () => (p.linked ? 0.7 : 0.08), order: 9 }),
      g.put('timer', { ...VOLT, real: true, at: [0, 0.06, 0], face: 'flat', size: 1.25, life: ms(until), a: 0.9, order: 9 }),
    );
    core.every(ms(until), 0.13, () => pillars.has(id) && g.zap([0, g.rnd(1, 3.6), 0], around(g.rnd(0.6, 1.3), g.rnd(0, TAU), 0.05), { ...VOLT, w: 0.05, life: 0.14 }));
  }
  function shock({ id, e, linked, foes = [] }) {
    const p = pillars.get(id);
    if (p) p.linked = linked;
    const w = world();
    for (const foe of foes) {
      hit(spot(foe.pos), VOLT, [0, 1.05, 0], 1.3, 34, 0.45);
      for (let i = 0; i < 3; i += 1) w.zap([foe.pos.x, foe.viewY + 1.1, foe.pos.z], [foe.pos.x + w.rnd(-1.1, 1.1), 0.05, foe.pos.z + w.rnd(-1.1, 1.1)], { ...VOLT, w: 0.08, life: 0.24 });
    }
    if (linked && e) w.burst(6, { ...VOLT, at: [e.pos.x, e.viewY + 1.1, e.pos.z], speed: [0.5, 2.5] });
  }
  function recall(e, s, { at, to }) {
    const { windup, run, radius } = s.recall;
    const goal = to ?? { x: e.pos.x, z: e.pos.z };
    const ry = Math.atan2(goal.x - at.x, goal.z - at.z);
    const L = Math.hypot(goal.x - at.x, goal.z - at.z);
    const g = spot(at, ry);
    star(own(e, ry), VOLT, [0, 1.6, 0], 1.2);
    core.after(ms(windup), () => {
      const life = ms(run);
      const z = (k) => k * L;
      boom(g, STONE, 0.9, { power: 0.7, crack: 1, sparks: 20 });
      model(g, ry, 'warhammer', { c: VOLT, body: STEEL, life, at: (k) => [0, 1.1, z(k)], size: 0.8, tip: (k) => [k * 17, 0, 0], heat: 0.9 });
      g.line('comet', (k) => [[0, 1.1, z(k) + 0.6], [0, 1.1, Math.max(-0.5, z(k) - 3)]], null, { ...VOLT, real: true, w: radius * 1.5, life, a: 1, order: 19 });
      core.every(life, 0.035, (k) => { const p = [0, 1.1, z(k)]; g.zap(p, [g.rnd(-1.1, 1.1), 0.05, z(k) + g.rnd(-0.4, 0.4)], { ...VOLT, w: 0.1, life: 0.2 }); g.burst(8, { ...VOLT, at: p, speed: [1, 5] }); g.put('scorch', { ...VOLT, at: [0, 0.035, z(k)], face: 'flat', size: 0.8, life: 0.9, a: down, order: 8 }); });
      core.after(life, () => { const q = own(e, ry); star(q, VOLT, [0, 1.3, 0], 2); thunder(q, [0, 1.2, 0], 0.22); });
    });
  }
  const pillarEnd = ({ id, at, why }) => {
    drop(pillars, id, why === 'time' ? 0.35 : 0.03);
    if (why === 'time' && at) spot(at).burst(40, { ...VOLT, at: [0, 1.4, 0], speed: [1, 5], tall: 1.6 });
  };

  // ---------- กำแพงภูผารับแรง ----------
  function wallHit({ at, ry, back, foe }) {
    if (!at) return;
    const g = spot(at, ry);
    g.rock(7, { at: [0, 0.8, 0], r: 0.3, speed: 2.6, up: 3 });
    g.put('flare', { ...STONE, c1: [1, 0.85, 0.65], c2: [1.6, 1.5, 1.3], at: [0, 1.05, 0], size: 1.1, life: 0.16, a: down, order: 25 });
    g.put('ring', { ...STONE, c1: [0.7, 0.62, 0.5], c2: [1.2, 1.1, 0.95], at: [0, 1.05, 0], face: 'quad', size: (k) => 0.3 + out(k) * 1.1, life: 0.3, a: down, order: 22 });
    stage.hit(0.3, STONE.lit);
    if (back) star(g, STONE, [0, 1.05, 0], 1.2);
    if (foe) g.burst(16, { c1: [1.2, 1, 0.7], c2: [2, 1.8, 1.4], at: [0, 1.05, 0], speed: [1.5, 5] });
  }

  return {
    skill: { bloodmoon, deathmark, stormpillar },
    steps: {
      'bloodmoon.buff': moonrise, 'bloodmoon.harvest': harvest,
      'deathmark.mark': doomMark, 'deathmark.pop': doomPop, 'stormpillar.pillar': pillar, 'stormpillar.shock': shock, 'stormpillar.pillarEnd': pillarEnd, 'rockwall.wallHit': wallHit,
    },
    mimic,
    clear() { for (const m of [pillars, dooms]) m.clear(); },
  };
}
