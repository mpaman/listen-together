// ท่าชุดที่ 4 ของนักดาบ นักฆ่า และคนเถื่อน · แกนเดียวกับ arts-*.js (คนออกท่ายืนที่ 0 หันไป +z)
// skill = ตอนกดปุ่ม · steps = ช่วงถัดไปตามที่ server ตัดสิน (คว้าติดหรือพลาด กดซ้ำหรือไม่) ภาพจึงไม่เล่นเรื่องที่ไม่ได้เกิด
import { SKILLS } from '../arena-rules.js';
import { down, EMBER, inn, out, pop, STONE, TAU, TINT } from './arts-base.js';

const PINK = TINT.pink;
const INK = { c1: [0.02, 0.02, 0.03], c2: [1.5, 1.35, 1.1], lit: [1, 0.95, 0.85] };
const SEAL = { c1: [0.95, 0.05, 0.03], c2: [1.6, 0.5, 0.3], lit: [1, 0.2, 0.1] };
const BLOOD = TINT.blood;
const ROCK = STONE; // กำแพงกับมือเป็นหินล้วน ไม่มีไฟ (Man: หินก็หินเลย)
const ms = (x) => x / 1000;
const quick = (k) => Math.min(1, k * 10);
const SEAL_AFTER = 0.12;

export function wondersOne({ core, stage, own, spot, world, boom, gather, slit, cut, smoke, hit, star, spikes, dust }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const inks = new Map(); // คนออกท่า → ชิ้นหมึกบนพื้นที่รอสาด
  const walls = new Map(); // เลขกำแพง → { pushAt, reach, gone, ends }
  const hands = new Map(); // คนออกท่า → จังหวะของมือหิน

  // ---------- พู่กันสังหาร ----------
  const midOf = ({ a, b }) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  const dirOf = ({ a, b }) => Math.atan2(b.x - a.x, b.z - a.z);
  const lenOf = ({ a, b }) => Math.hypot(b.x - a.x, b.z - a.z);
  function inkline(e, s, ry, { lines, ms: until = 1700, again }) {
    const from = { x: e.pos.x, z: e.pos.z };
    const line = lines?.at(-1) ?? { a: from, b: { x: from.x + Math.sin(ry) * s.dash, z: from.z + Math.cos(ry) * s.dash } };
    const wait = ms(until);
    if (!again) inks.set(e, []);
    const mine = inks.get(e) ?? [];
    inks.set(e, mine);
    const g = spot(midOf(line), dirOf(line));
    const len = lenOf(line);
    const life = wait + 1.8; // เผื่อกดเส้นที่สองช้าสุด · ถึงเวลาสาดจริง burst เป็นคนสั่งจาง
    stage.grey(0.7, wait);
    if (!again) mine.push(g.put('paper', { ...INK, at: [0, 0.018, 0], size: 5.2, life, face: 'flat', p: (k) => 1.05 * out(inn(0, 0.12, k)), a: (k) => Math.min(1, (1 - k) * 5), order: 5, seed: 3 }));
    core.after(ms(s.windup), () => {
      mine.push(g.put('ink', { ...INK, at: [0, 0.04 + mine.length * 0.004, 0], face: 'flat', size: [s.width * 1.25, 1, len * 0.56], rot: () => [0, Math.PI, 0], life, p: (k) => inn(0, 0.06, k) * 1.02, a: (k) => Math.min(1, (1 - k) * 4), order: 8 + mine.length, seed: 4 + mine.length * 5 }));
      cut(own(e, dirOf(line)), INK, [0, 1.05, 0.2], again ? -0.25 : 0.25, 2, 0.3);
      for (let n = 0; n < core.amount(9); n += 1) mine.push(g.put('smoke', { c1: [0.3, 0.3, 0.3], c2: [0, 0, 0], at: [g.rnd(-0.9, 0.9), 0.05, g.rnd(-0.5, 0.5) * len], size: g.rnd(0.12, 0.34), face: 'flat', life, hold: 0.1, a: (k) => Math.min(1, k * 20) * Math.min(1, (1 - k) * 5), order: 9 }));
    });
  }
  function inkBurst({ e, lines = [], cross }) {
    for (const p of inks.get(e) ?? []) p.end(0.7);
    inks.delete(e);
    const at = cross ?? { x: e.pos.x, z: e.pos.z };
    const c = spot(at);
    stage.hit(1, INK.lit, true);
    c.light([0, 1.4, 0], INK.lit, 26, 0.4);
    c.put('flare', { ...INK, at: [0, 1.1, 0], size: 2.3, life: 0.22, a: down, order: 25 });
    c.burst(50, { ...INK, at: [0, 0.6, 0], speed: [2, 8], up: [0.3, 1.6] });
    c.rock(8, { at: [0, 0, 0], r: 0.6, speed: 3, up: 5 });
    for (const line of lines) {
      const g = spot(midOf(line), dirOf(line));
      const len = lenOf(line);
      for (const [side, tall, wait] of [[0, 2.5, 0], [0.34, 1.7, 0.03], [-0.34, 1.7, 0.05]]) core.after(wait, () => g.put('inkwall', { ...INK, real: true, at: [side, tall * 0.5, 0], face: 'quad', size: [len * 0.56, tall * 0.5, 1], rot: () => [0, Math.PI / 2, 0], life: 0.62, a: 1.2, order: 20 }));
      g.line('beam', [0, 0.12, -len / 2], [0, 0.12, len / 2], { ...INK, w: 0.5, life: 0.3, a: 1 });
      slit(g, INK, [0, 1.1, 0], 0, len * 0.4, 0.4, 0.3);
    }
    core.after(SEAL_AFTER, () => c.put('seal', { ...SEAL, real: true, at: [0, 2.75, 0], size: (k) => 0.95 * (1 + 1.1 * (1 - out(inn(0, 0.13, k)))), life: 1.25, a: (k) => quick(k) * Math.min(1, (1 - k) * 4), order: 26, roll: 0.06 }));
  }

  // ---------- ซากุระพันกลีบ ----------
  function sakura(e, s, ry) {
    const g = own(e, ry);
    const start = ms(s.windup);
    const end = start + ms(s.hits.at(-1).at);
    const R = s.radius;
    stage.dim(0.2, end + 0.35, 4);
    g.put('moon', { c1: [1.25, 0.72, 0.72], c2: PINK.c2, real: true, move: (k) => [2.2, -1.4 + 5.4 * out(inn(0, 0.3, k)), 9.5], size: 5.5, life: end + 0.9, a: (k) => quick(k) * Math.min(1, (1 - k) * 5), order: 3 });
    // พายุกลีบสามช่วง: ลอยขึ้น → หมุนรอบวง → ระเบิดออก
    const total = end + 1.5;
    model(g, ry, 'petals', { c: PINK, life: total, fly: ([a, b, c, d, f], _, t) => {
      const spin = t * (1.4 + c * 1.6) * (t < start ? 0.6 : 1.5) + a * TAU;
      const near = 1 - out(inn(0, start, t));
      const pull = inn(end - 0.35, end, t) ** 2;
      const go = t < end ? 0 : out(Math.min(1, (t - end) / 1.3));
      const r = (0.6 + b * (R - 0.4)) * (1 + near * 0.9) * (1 - pull * 0.45) + go * (3 + f * 4.5);
      const y = 0.15 + d * 2.6 * inn(0, start, t) + Math.sin(t * 2 + a * 9) * 0.18 + go * (2.6 * f + 1.2) - Math.max(0, t - end) ** 2 * 1.5;
      return g.map([Math.cos(spin) * r, y, Math.sin(spin) * r]).concat(Math.min(1, t * 3) * Math.min(1, (total - t) * 2.2));
    } });
    gather(g, PINK, [0, 1.3, 0.3], start * 0.8, 10);
    g.put('ring', { ...PINK, at: [0, 0.05, 0], size: (k) => R * out(inn(0, 0.25, k)), life: end, face: 'flat', a: (k) => 0.75 * Math.min(1, (1 - k) * 8) });
    core.after(start, () => {
      g.put('tornado', { ...PINK, at: [0, 0, 0], size: [R * 0.95, 2.7, R * 0.95], life: end - start, face: 'tube', a: (k) => 0.42 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 5) });
      g.put('spiral', { ...PINK, at: [0, 0.06, 0], size: R, life: end - start, face: 'flat', p: 2.2, a: (k) => 0.55 * Math.min(1, (1 - k) * 4) });
    });
    s.hits.slice(0, -1).forEach((h, i) => core.after(start + ms(h.at), () => cut(g, PINK, [0, 0.7 + (i % 3) * 0.4, 0], (i % 2 ? 1 : -1) * (0.12 + (i % 3) * 0.12), R * (0.72 + (i % 2) * 0.2), 0.36, i * 2.1)));
    // เงียบแวบหนึ่งก่อนเก็บดาบ แล้วดอกบาน
    core.after(end - 0.16, () => g.put('flower', { ...PINK, real: true, at: [0, 0.07, 0], face: 'flat', size: R * 1.12, life: 1.75, p: (k) => 0.12 + 0.88 * pop(inn(0, 0.2, k)), a: (k) => 0.72 * quick(k) * Math.min(1, (1 - k) * 3), roll: (k) => k * 0.25, order: 12, seed: 2 }));
    core.after(end, () => {
      stage.hit(1.2, PINK.lit, true);
      g.light([0, 1.8, 0], PINK.lit, 34, 0.8);
      g.put('wave', { ...PINK, at: [0, 0.09, 0], size: R * 1.6, life: 0.7, face: 'flat', a: 0.7, order: 14 });
      g.put('pillar', { ...PINK, at: [0, 0, 0], size: (k) => [R * (0.5 + k * 0.4), 4.2, R * (0.5 + k * 0.4)], life: 0.8, face: 'tube', a: 0.6 });
      for (let i = 0; i < 5; i += 1) g.put('slash', { ...PINK, at: [0, 0.9 + i * 0.12, 0], face: 'arc', size: R * 0.95, life: 0.42, a: 0.55, rot: () => [0, (i / 5) * TAU, i % 2 ? 0.35 : -0.3] });
      g.burst(90, { ...PINK, at: [0, 0.4, 0], speed: [2, 9], up: [0.4, 2], spread: 1.6, life: [0.5, 1.3] });
    });
  }

  // ---------- โซ่ล่าวิญญาณ ----------
  const CHAIN = { c: BLOOD, body: [0.05, 0.02, 0.03], heat: 0.7 };
  const handOf = (e, ry) => own(e, ry).map([0.28, 1.15, 0.45]);
  const chestOf = (foe) => [foe.pos.x, foe.viewY + 1.05, foe.pos.z];
  // เส้นโซ่จากมือถึงปลาย · slack = หย่อน/สะบัดแค่ไหน · loops 0..1 = พันรอบตัวไปแล้วเท่าไหร่
  function chainLine(a, b, slack, loops) {
    const t = core.clock();
    const pts = Array.from({ length: 7 }, (_, i) => {
      const u = i / 6;
      const belly = Math.sin(u * Math.PI) * slack;
      return [a[0] + (b[0] - a[0]) * u + Math.sin(u * 16 - t * 30) * belly, a[1] + (b[1] - a[1]) * u - belly * 0.5, a[2] + (b[2] - a[2]) * u];
    });
    for (let i = 1; i <= Math.round(18 * loops); i += 1) {
      const q = (i / 9) * TAU - Math.PI / 2;
      pts.push([b[0] + Math.cos(q) * 0.4, b[1] - 0.35 + i * 0.045, b[2] + Math.sin(q) * 0.4]);
    }
    return { pts };
  }
  function shadowchain(e, s, ry) {
    const g = own(e, ry);
    stage.dim(0.55, 0.9, 8);
    gather(g, BLOOD, [0.28, 1.15, 0.45], ms(s.windup) * 0.9, 8);
    g.put('spiral', { ...BLOOD, at: [0, 0.05, 0], size: 1.3, life: ms(s.windup) + 0.25, face: 'flat', p: 2.4, a: (k) => 0.8 * Math.min(1, (1 - k) * 3) });
    core.after(ms(s.windup), () => star(own(e, ry), BLOOD, [0.28, 1.15, 0.5], 0.8));
  }
  // โซ่ตอนพุ่ง: ร้อยจากมือคนปาถึงปลายตะขอ
  function chainShot(s) {
    const ry = Math.atan2(s.vx, s.vz);
    const start = [s.pos.x, s.pos.y, s.pos.z];
    const w = world();
    const chain = model(w, 0, 'chain', { ...CHAIN, life: 2, line: () => chainLine(s.e ? handOf(s.e, ry) : start, [s.pos.x, s.pos.y + 0.05, s.pos.z + 1e-3], 0.3, 0) });
    return {
      move: () => w.burst(3, { ...BLOOD, at: [s.pos.x, s.pos.y, s.pos.z], speed: [0.3, 2], life: [0.15, 0.4] }),
      end: () => chain.end(0.06),
    };
  }
  function chainHook({ e, foe, ry, ms: until }) {
    const bind = ms(SKILLS.shadowchain.drag.bind);
    const end = ms(until);
    const life = end + 0.5;
    const w = world();
    model(w, 0, 'chain', { ...CHAIN, life, melt: (k) => inn(0.75, 1, k), line: (k) => {
      const t = k * life;
      return chainLine(handOf(e, ry), chestOf(foe), t < bind ? 0.28 * (1 - t / bind) : 0, Math.min(1, t / bind));
    } });
    const g = spot(foe.pos, ry);
    hit(g, BLOOD, [0, 1.05, -0.2], 1.5, 44, 0.6);
    slit(g, BLOOD, [0, 1.05, -0.2], 0.8, 1.6);
    g.put('dark', { ...BLOOD, at: [0, 0.05, 0], size: 1.5, life: 0.9, face: 'flat', a: 1, order: 6 });
    g.put('spiral', { ...BLOOD, at: [0, 0.06, 0], size: 1.3, life: 0.8, face: 'flat', p: 2.4, a: 0.8 });
    core.after(bind, () => core.every(end - bind, 0.04, () => {
      const p = chestOf(foe);
      w.burst(8, { ...BLOOD, at: [p[0], 0.15, p[2]], speed: [0.5, 3], up: [0.2, 1.3] });
      w.put('smoke', { ...BLOOD, at: [p[0], 0.35, p[2]], size: (k) => 0.35 + k * 0.5, life: 0.5, a: 0.9, order: 16 });
    }));
    // แทงซ้ำตอนมาถึงมือ
    core.after(end + ms(SKILLS.shadowchain.drag.after), () => {
      const p = spot(foe.pos, ry);
      stage.hit(0.8, BLOOD.lit, true);
      hit(p, BLOOD, [0, 1.1, 0], 1.9, 60, 0.7);
      for (const tilt of [0.7, -0.7]) cut(p, BLOOD, [0, 1.05, -0.4], tilt, 1.8, 0.36);
      smoke(p, [0, 0, 0], 6, 1);
    });
  }
  function chainMiss({ at, ry }) {
    const g = spot(at, ry);
    star(g, BLOOD, [0, 1.1, -0.4], 1.4);
    g.burst(40, { ...EMBER, at: [0, 1.1, -0.4], dir: [0, 0.4, -1], cone: 0.8, speed: [2, 7] });
  }

  // ---------- ราตรีอสูร ----------
  function nightbeast(e, s, ry, { at }) {
    if (!at) return;
    const c = BLOOD;
    const g = spot(at, ry);
    const times = s.hits.map((h) => ms(s.windup + h.at));
    const bite = times.at(-1);
    const open = 0.5;
    stage.dim(0.07, bite + 0.12, 5);
    smoke(own(e, ry), [0, 0, 0], 8, 1.1);
    g.put('dark', { ...c, at: [0, 0.04, 0], size: (k) => 7 * out(inn(0, 0.25, k)), life: bite + 0.3, face: 'flat', a: 1, order: 4 });
    // หัวอสูรลอยอยู่หลังเป้า ลืมตา แล้วโน้มลงมาตอนงับ
    const life = bite + 0.55;
    const dip = (k) => inn(bite - 0.4, bite, k * life) ** 2;
    const lids = (t) => (t < open ? 0 : pop(inn(open, open + 0.22, t)) * (Math.abs(t - open - 0.62) < 0.07 ? 0.12 : 1));
    g.put('beast', { ...c, real: true, move: (k) => [0, 3.5 + Math.sin(k * 14) * 0.08 - dip(k) * 0.5, 4.4 - dip(k) * 1.2], size: (k) => 3.7 * (0.8 + 0.2 * out(inn(0, 0.3, k))) * (1 + dip(k) * 0.2), life, p: (k) => lids(k * life), a: (k) => Math.min(1, k * 6) * Math.min(1, (1 - k) * 8), order: 15, seed: 5 });
    core.after(open, () => stage.hit(0.5, c.lit));
    s.hits.slice(0, -1).forEach(({ side }, i) => {
      core.after(times[i] - 0.1, () => {
        g.put('claw', { ...c, real: true, at: [side * 0.8, 1.65, -0.35], size: [2.1 * side, 2.2], roll: side * 0.5, life: 0.6, a: 1.25, order: 23 });
        for (let n = 0; n < 4; n += 1) g.put('slash', { ...c, at: [side * 0.5, 0.55 + n * 0.36, 0], face: 'arc', size: 2.3 - n * 0.12, life: 0.36, a: 0.8, rot: () => [0, side * 0.9, side * (0.5 + n * 0.05)] });
      });
      core.after(times[i], () => {
        hit(g, c, [side * 0.9, 1.1, 0], 1.6, 50, 0.8);
        g.put('splat', { ...c, at: [side * 1.1, 0.05, 0], size: 1.9, life: 1.2, face: 'flat', p: 3.5, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
        g.rock(8, { at: [side * 1.1, 0, 0], r: 0.6, speed: 3, up: 4 });
      });
    });
    const rise = times[1] + 0.35;
    core.after(rise, () => {
      const span = bite - rise + 0.55;
      // เขี้ยวโผล่ครึ่งหนึ่งให้เห็นก่อน แล้วค่อยงับรวดเดียว
      const shut = (k) => { const t = rise + k * span; return 0.42 * out(inn(rise, rise + 0.4, t)) + 0.58 * inn(bite - 0.1, bite, t) ** 2; };
      model(g, ry, 'jaws', { c, at: [0, 0, 0], life: span, radius: s.radius * 0.92, size: 1.12, shut, melt: (k) => inn(0.78, 1, k), flash: (k) => 0.35 * Math.max(0, 1 - Math.abs(rise + k * span - bite) * 9) });
      g.rock(16, { at: [0, 0, 0], r: s.radius, speed: 2, up: 4 });
    });
    core.after(bite, () => {
      boom(g, c, s.radius, { power: 1.3, rocks: 22, sparks: 100, impact: true });
      g.put('hole', { ...c, at: [0, 1.4, 0], size: (k) => 1.6 * (1 - k), life: 0.35, a: 1, order: 20 });
      for (let i = 0; i < 3; i += 1) slit(g, c, [0, 1.2, 0], i * 1.05, 3.2, 0.6, 0.35);
    });
  }
  // ควันมืดบังตาคนโดนเล็บ
  function blind({ foe, ms: until }) {
    core.every(ms(until), 0.09, () => world().put('smoke', { c1: [0.02, 0, 0.01], c2: [0.35, 0.02, 0.08], at: [foe.pos.x + core.rand(-0.25, 0.25), foe.viewY + 1.65 + core.rand(-0.15, 0.2), foe.pos.z + core.rand(-0.25, 0.25)], size: (k) => 0.4 + k * 0.3, life: 0.5, a: 0.95, order: 20 }));
  }

  // ---------- กำแพงภูผา ----------
  const TALL = [2.0, 2.55, 3.0, 2.45, 2.1];
  function rockwall(e, s, ry, { again, wall, reach }) {
    const g = own(e, ry);
    stage.dim(0.75, ms(s.windup) + 0.3);
    gather(g, ROCK, [0, 1.4, 0.2], ms(s.windup) * 0.7, 8);
    if (!again) return;
    const w = walls.get(wall);
    if (!w) return;
    Object.assign(w, { pushAt: core.clock() + ms(s.next), reach, run: ms(s.run) });
    core.after(ms(s.next), () => {
      const p = w.g;
      stage.hit(0.9, ROCK.lit);
      p.put('flare', { ...ROCK, at: [0, 1.2, -0.5], size: 2.2, life: 0.24, a: down, order: 25 });
        core.every(w.run, 0.045, (k) => {
        const z = reach * out(k);
        p.rock(4, { at: [p.rnd(-1.8, 1.8), 0, z], r: 0.3, speed: 2, up: 3 });
        p.burst(12, { ...EMBER, at: [p.rnd(-1.8, 1.8), 0.1, z], speed: [1, 4], up: [0.4, 1.6] });
        dust(p, [p.rnd(-1.7, 1.7), 0, z - 0.4], 2, { r: 0.4, size: 0.6, out: 0.4, life: 0.6 });
      });
      core.after(w.run, () => {
        const [x, , z] = p.map([0, 0, reach]);
        boom(spot({ x, z }, w.ry), ROCK, 2, { power: 0.9, rocks: 24 });
        dropSlabs(wall, 0.4);
      });
    });
  }
  function dropSlabs(id, tail) {
    const w = walls.get(id);
    if (!w || w.gone) return;
    w.gone = core.clock();
    w.tail = tail;
    for (const x of w.ends) x.end(tail);
    walls.delete(id);
  }
  function raise({ id, at, ry, ms: until }) {
    dropSlabs(id, 0);
    const g = spot(at, ry);
    const born = core.clock();
    const w = { g, ry, pushAt: 1e9, reach: 0, run: 1, gone: 0, tail: 1, ends: [] };
    walls.set(id, w);
    const life = ms(until) + 2;
    const slide = () => w.reach * out(inn(w.pushAt, w.pushAt + w.run, core.clock()));
    const melt = () => (w.gone ? inn(w.gone, w.gone + w.tail, core.clock()) : 0);
    TALL.forEach((tall, i) => {
      const x = (i - 2) * 0.84;
      const wait = Math.abs(i - 2) * 0.12;
      w.ends.push(model(g, ry, 'slab', { c: ROCK, life, seed: i * 3.7, at: () => [x, 0, Math.abs(i - 2) * -0.14 + slide()], turn: (i - 2) * -0.13, tip: () => [slide() > 0 ? 0.28 : -0.06, 0, (i - 2) * -0.05],
        size: () => [1.12, tall * pop(inn(wait, wait + 0.16, core.clock() - born)) * (1 - melt() * 0.5), 1.15], heat: 0, melt }));
      g.burst(16, { ...EMBER, at: [x, 0.1, 0], speed: [1, 5], up: [0.6, 2] });
    });
    stage.hit(0.6, ROCK.lit);
    g.light([0, 1, -0.8], ROCK.lit, 22, 0.4);
    g.rock(18, { at: [0, 0, 0], r: 1.7, speed: 2.4, up: 5 });
    g.put('crack', { ...ROCK, at: [0, 0.03, 0], size: 2.5, life: 1.8, face: 'flat', p: 5, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
  }
  function wallEnd({ id, why, at }) {
    if (why === 'push') return; // พุ่งออกไปแล้ว ภาพจบเองตอนสุดทาง
    if (walls.has(id)) spot(at).rock(16, { at: [0, 0.8, 0], r: 1.6, speed: 1.6, up: 2 });
    dropSlabs(id, 0.5);
  }

  // ---------- หัตถ์ปฐพี ----------
  // มือโผล่ตามเวลาปกติ แล้วรอคำตัดสินจาก server: คว้าติด = ยก บีบ ฟาด · พลาด = กำลมแล้วจมกลับ
  function titanhand(e, s, ry, { at, dir = ry }) {
    if (!at) return;
    const g = spot(at, dir);
    const [grab, squeeze, slam] = [ms(s.windup), ms(s.crushAt), ms(s.slamAt)];
    const h = { g, dir, s, from: 0, state: 'wait' }; // from = เวลาที่ server บอกว่าคว้าติด/พลาด
    hands.set(e, h);
    const life = slam - grab + 1.2;
    const born = core.clock() + grab - 0.09;
    // เวลาในบท (วินาทีนับจากกดปุ่ม) · ยังไม่รู้ผล = ค้างอยู่ตอนโผล่
    const when = () => (h.state === 'wait' ? Math.min(grab + 0.05, grab - 0.09 + core.clock() - born) : grab + core.clock() - h.from);
    const held = () => (h.state === 'held' ? 1 : 0);
    const sink = () => (h.state === 'miss' ? inn(0.35, 0.8, core.clock() - h.from) : 0);
    stage.dim(0.4, grab + 0.4, 4);
    gather(own(e, ry), ROCK, [0, 1.6, 0.2], grab * 0.7, 9);
    core.every(grab, 0.08, () => g.rock(2, { at: [0, 0, 0], r: 1.3, speed: 0.6, up: 2.5 }));
    core.after(grab - 0.09, () => {
      h.model = model(g, dir, 'hand', { c: ROCK, life, at: [0, 0, 0], size: 1.2, seed: 2,
        rise: () => -4.2 + 1.05 * out(inn(grab - 0.09, grab + 0.05, when())) + held() * 3.05 * out(inn(grab + 0.18, squeeze - 0.15, when())) - sink() * 2.4,
        grip: () => inn(grab, grab + 0.16, when()) * 0.82 + held() * (inn(squeeze - 0.1, squeeze, when()) * 0.42 - inn(slam, slam + 0.1, when()) * 0.6),
        tilt: () => held() * (-0.3 * out(inn(squeeze + 0.1, slam - 0.22, when())) + 1.92 * inn(slam - 0.22, slam, when()) ** 2.4),
        heat: () => held() * 0.16 * inn(squeeze - 0.35, squeeze + 0.1, when()) * (1 - inn(slam, slam + 0.3, when())), melt: () => (held() ? inn(slam + 0.55, slam + 1, when()) : sink()) });
      g.rock(26, { at: [0, 0, 0], r: 1.3, speed: 3.4, up: 6.5 });
      g.put('crack', { ...ROCK, at: [0, 0.03, 0], size: 2.7, life: life + 0.4, face: 'flat', p: 5, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
    });
  }
  function handGrab({ e }) {
    const h = hands.get(e);
    if (!h) return;
    const { g, s } = h;
    Object.assign(h, { state: 'held', from: core.clock() });
    const [squeeze, slam] = [ms(s.crushAt - s.windup), ms(s.slamAt - s.windup)];
    stage.dim(0.4, slam + 0.2, 4);
    hit(g, ROCK, [0, 0.7, 0], 2, 70, 0.9);
    const [x, , z] = g.map([0, 0, 0]);
    spikes({ x, z }, { n: 10, r: 1.5, h: 0.8, w: 0.3, lean: 0.7, life: 1.6, glow: 0.1 });
    core.after(squeeze, () => {
      const top = [0, 4.9, 0];
      hit(g, ROCK, top, 2.3, 80, 0.8);
      star(g, ROCK, top, 2.6);
      core.every(slam - squeeze - 0.2, 0.05, () => g.burst(9, { ...EMBER, at: [g.rnd(-0.7, 0.7), 4.2, g.rnd(-0.7, 0.7)], speed: [0.5, 2.4], up: [-1, 0.4] }));
    });
    core.after(slam, () => {
      const p = g.map([0, 0, s.out]);
      const q = spot({ x: p[0], z: p[2] }, h.dir);
      boom(q, ROCK, 3.1, { power: 1.5, rocks: 34, sparks: 120, impact: true, crack: 2.6, cells: 6 });
      dust(q, [0, 0, 0], 16, { r: 2.2, size: 1.1, up: 1.2, out: 2, life: 1.3 });
      g.line('beam', [0, 0.15, 0], [0, 0.15, 6], { ...ROCK, w: 1, life: 0.45 });
    });
  }
  function handMiss({ e }) {
    const h = hands.get(e);
    if (!h) return;
    Object.assign(h, { state: 'miss', from: core.clock() });
    h.g.rock(10, { at: [0, 0, 0], r: 0.8, speed: 2, up: 3 });
    core.after(0.8, () => h.model?.end(0.1));
  }

  return {
    skill: { inkline, sakura, shadowchain, nightbeast, rockwall, titanhand },
    steps: { 'inkline.burst': inkBurst, 'shadowchain.hook': chainHook, 'shadowchain.miss': chainMiss, 'nightbeast.blind': blind, 'rockwall.wall': raise, 'rockwall.wallEnd': wallEnd, 'titanhand.grab': handGrab, 'titanhand.miss': handMiss },
    shot: { chain: chainShot },
    clear() {
      for (const m of [inks, walls, hands]) m.clear();
    },
  };
}
