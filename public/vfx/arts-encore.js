// สี่ท่าที่กลับมา: กระโจนอัสนี ค้อนเทพสายฟ้า ก้าวลม ฝนดาวตก · แกนเดียวกับ arts-*.js (คนออกท่ายืนที่ 0 หันไป +z)
import { SKILLS } from '../arena-rules.js';
import { around, down, EMBER, inn, out, pop, TAU, TINT } from './arts-base.js';

const VOLT = TINT.volt;
const GALE = TINT.gale;
const STAR = { c1: [1.35, 0.8, 0.18], c2: [2, 1.7, 0.95], lit: [1, 0.8, 0.4] };
const STORM = { c1: [0.12, 0.2, 0.42], c2: [0.4, 0.62, 1.1] };
const STEEL = [0.1, 0.13, 0.2];
const ms = (x) => x / 1000;
const FALL = 0.3; // ดาวใช้เวลาตกถึงพื้นกี่วินาที
const TILT = 0.6; // ประตูฟ้าเอียงเข้าหาคนยิง มองจากพื้นแล้วเห็นลาย ไม่ใช่เห็นแค่ขอบ
const HEAD = 3.4; // ระยะจากมือจับถึงหัวค้อนยักษ์ในโมเดล

export function encoreArts({ core, stage, own, spot, world, boom, gather, hit, star, omen, dust }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  // ฟ้าผ่าหนึ่งสาย: ลำหนาจากฟ้า + กิ่งแตก + แสงที่พื้น
  function thunder(g, at, { w = 0.22, life = 0.32, forks = 3 } = {}) {
    const top = [at[0] + g.rnd(-0.9, 0.9), 8.5, at[2] + g.rnd(-0.9, 0.9)];
    g.zap(top, at, { ...VOLT, w, life });
    g.zap(top, at, { ...VOLT, w: w * 0.45, life: life * 1.4 });
    for (let i = 0; i < forks; i += 1) {
      const y = g.rnd(1.6, 5);
      const k = y / 8.5;
      const from = [at[0] + (top[0] - at[0]) * k, y, at[2] + (top[2] - at[2]) * k];
      g.zap(from, [from[0] + g.rnd(-1.5, 1.5), y - g.rnd(0.8, 1.6), from[2] + g.rnd(-1.2, 1.2)], { ...VOLT, w: w * 0.4, life: life * 0.8 });
    }
    g.put('flare', { ...VOLT, at: [at[0], at[1] + 0.35, at[2]], size: 0.7 + w * 3, life: 0.24, a: down, order: 25 });
  }
  const crawl = (g, at, r, n, w = 0.06) => {
    for (let i = 0; i < n; i += 1) {
      const p = around(r, (i / n) * TAU + g.rnd(0, 0.5));
      g.zap([at[0], 0.12, at[2]], [at[0] + p[0], 0.1, at[2] + p[2]], { ...VOLT, w, life: 0.36 });
    }
  };

  // ---------- กระโจนอัสนี ----------
  function voltleap(e, s, ry, { at }) {
    if (!at) return;
    const land = ms(s.windup);
    const g = own(e, ry);
    const w = world();
    const body = (y) => [e.pos.x, e.viewY + y, e.pos.z];
    stage.dim(0.55, land + 0.15, 5);
    g.put('wave', { ...VOLT, at: [0, 0.05, 0], size: 1.8, life: 0.5, face: 'flat', a: 1 });
    crawl(g, [0, 0, 0], 1.3, 6, 0.05);
    g.rock(6, { at: [0, 0, 0], r: 0.4, speed: 2, up: 3.6 });
    w.put('orb', { ...VOLT, move: () => body(1.6), size: (k) => 0.35 + k * 0.55, life: land, a: (k) => 0.8 * Math.min(1, k * 4), order: 20 });
    core.every(land, 0.05, () => {
      const p = body(1.6);
      w.burst(7, { ...VOLT, at: p, speed: [0.3, 2.2], life: [0.2, 0.5] });
      w.zap(p, [p[0] + w.rnd(-1, 1), p[1] + w.rnd(-0.5, 0.9), p[2] + w.rnd(-0.8, 0.8)], { ...VOLT, w: 0.05, life: 0.12 });
    });
    core.after(land, () => {
      const p = spot(at, ry);
      thunder(p, [0, 0.05, 0], { w: 0.3 });
      boom(p, VOLT, s.radius + 0.2, { power: 1, rocks: 20, sparks: 90, crack: 1.5 });
      crawl(p, [0, 0, 0], s.radius + 0.5, 9);
      p.burst(40, { ...EMBER, at: [0, 0.2, 0], speed: [2, 8], up: [0.3, 1.6] });
    });
  }
  // ฟ้าผ่าตามไปหาคู่: พื้นร้าวบอกจุดก่อน แล้วสายฟ้าวิ่งจากคนออกท่าไปรวมที่จุดนั้น
  function chase({ e, at, ms: wait }) {
    const s = SKILLS.voltleap.chase;
    omen({ x: at.x, z: at.z, radius: s.radius + 0.35, ms: wait, cls: 'hammer' });
    const w = world();
    const goal = [at.x, 0.1, at.z];
    const from = () => [e.pos.x, 0.5, e.pos.z];
    core.every(ms(wait), 0.09, (k) => {
      const a = from();
      w.zap(a, a.map((v, i) => v + (goal[i] - v) * Math.min(1, k + 0.25)), { ...VOLT, w: 0.05 + k * 0.05, life: 0.13 });
      w.burst(4, { ...VOLT, at: goal, ring: [0.6, 1.2], speed: [0, 0.5], g: -3, life: [0.2, 0.4] });
    });
    core.after(ms(wait), () => {
      const g = spot(at);
      thunder(g, [0, 0.05, 0], { w: 0.26, forks: 4 });
      crawl(g, [0, 0, 0], s.radius + 0.4, 6);
      boom(g, VOLT, s.radius, { power: 0.6, rocks: 7, sparks: 50, crack: 0.8, cells: 4 });
    });
  }

  // ---------- ค้อนเทพสายฟ้า: เมฆรวม ค้อนยักษ์ก่อตัวกลางฟ้า แล้วทุบ ฟ้าผ่าขยายสามชั้น ----------
  function thundergod(e, s, ry, { at }) {
    if (!at) return;
    const first = ms(s.windup);
    const end = first + ms(s.hits.at(-1).at);
    const g = spot(at, ry);
    const me = own(e, ry);
    stage.dim(0.26, end + 0.25, 4);
    gather(me, VOLT, [0, 1.9, 0.1], first * 0.6, 9);
    me.put('rune', { ...VOLT, at: [0, 0.04, 0], size: 1.8, life: first, face: 'flat', a: (k) => Math.min(1, k * 6) * Math.min(1, (1 - k) * 5) });
    for (let i = 0; i < core.amount(10); i += 1) {
      const p = around(g.rnd(0.4, 3.6), i * 2.4, 5.6 + g.rnd(0, 0.9));
      g.put('smoke', { ...STORM, move: (k) => [p[0] * (1.25 - k * 0.3), p[1], p[2] * (1.25 - k * 0.3)], size: 1.5 + g.rnd(0, 1), life: end + 0.5, a: (k) => 0.7 * Math.min(1, k * 7) * Math.min(1, (1 - k) * 4), order: 8 });
    }
    core.every(first, 0.12, () => {
      const p = around(g.rnd(0.5, 3), g.rnd(0, TAU), 5.6);
      g.zap(p, [p[0] + g.rnd(-1.6, 1.6), 5.1, p[2] + g.rnd(-1.6, 1.6)], { ...VOLT, w: 0.06, life: 0.13 });
    });
    // ค้อนยักษ์: มือจับอยู่ฝั่งคนออกท่า หัวค้อนเหวี่ยงข้ามลงตรงกลางวงพอดีจังหวะแรก
    const born = first * 0.3;
    const size = 1.25;
    const life = end - born + 0.7;
    const when = (k) => born + k * life;
    const swing = (t) => 0.32 - 0.5 * out(inn(born, first - 0.24, t)) + (Math.PI / 2 + 0.18) * inn(first - 0.2, first, t) ** 2.2;
    core.after(born, () => {
      model(g, ry, 'warhammer', {
        c: VOLT, body: STEEL, life, at: [0, 0.62 * size, -HEAD * size], size: (k) => size * pop(inn(0, 0.16, k)),
        tip: (k) => [swing(when(k)), 0, 0], heat: (k) => 0.12 + 0.34 * inn(born, first, when(k)) - 0.3 * inn(first, first + 0.3, when(k)),
        flash: (k) => 0.45 * Math.max(0, 1 - Math.abs(when(k) - first * 0.62) * 9), melt: (k) => inn(end + 0.1, end + 0.65, when(k)),
      });
    });
    core.after(first * 0.62, () => {
      const top = [0, size * (0.62 + HEAD * 0.98), -HEAD * size * 0.95]; // หัวค้อนตอนยกตั้งเกือบตรง
      thunder(g, top, { w: 0.26, forks: 1 });
      g.light(top, VOLT.lit, 34, 0.5);
      stage.hit(0.5, VOLT.lit);
      g.burst(50, { ...VOLT, at: top, speed: [1, 6] });
    });
    s.hits.forEach((h, i) => core.after(first + ms(h.at), () => {
      const R = h.radius ?? s.radius;
      if (!i) {
        thunder(g, [0, 0.05, 0], { w: 0.46, life: 0.45, forks: 5 });
        boom(g, VOLT, R + 0.4, { power: 1.4, impact: true, rocks: 30, sparks: 130, crack: 2.4, cells: 6 });
        g.burst(90, { ...EMBER, at: [0, 0.2, 0], speed: [3, 11], up: [0.3, 1.8], life: [0.5, 1.4] });
        crawl(g, [0, 0, 0], R + 0.8, 10, 0.08);
        return;
      }
      // ชั้นถัดไป: สายฟ้าลงเรียงเป็นวงตรงขอบเขตจริงของชั้นนั้น
      const n = 4 + i * 3;
      stage.hit(0.75, VOLT.lit);
      g.light([0, 2, 0], VOLT.lit, 34, 0.35);
      g.put('wave', { ...VOLT, at: [0, 0.05, 0], size: R * 1.4, life: 0.5, face: 'flat', a: 1 });
      for (let j = 0; j < n; j += 1) {
        const p = around(R - 0.35, (j / n) * TAU + i, 0.05);
        thunder(g, p, { w: 0.17, life: 0.3, forks: 1 });
        g.burst(12, { ...EMBER, at: p, speed: [1.5, 6] });
      }
      crawl(g, [0, 0, 0], R, 6 + i * 3, 0.06);
    }));
    core.after(end, () => core.every(0.8, 0.13, () => crawl(g, around(g.rnd(0, 2.4), g.rnd(0, TAU)), 0.8, 2, 0.04)));
  }

  // ---------- ก้าวลม: ลมดีดตัวถอย ใบไม้หมุนตาม ลงพื้นแล้วลมวนใต้เท้า ----------
  function windstep(e, s, ry) {
    const land = ms(s.windup);
    const g = own(e, ry);
    const w = world();
    const body = (y) => [e.pos.x, e.viewY + y, e.pos.z];
    g.line('comet', (k) => [[0, 1.15 - 1.1 * k, 0.35 + 0.45 * k], [0, 1.3, 0.2]], null, { ...GALE, w: 0.4, life: 0.1, a: 1 });
    core.after(0.08, () => {
      const p = [0, 0.05, 0.8];
      stage.hit(0.5, GALE.lit);
      g.put('flare', { ...GALE, at: [0, 0.35, 0.8], size: 1.5, life: 0.16, a: down, order: 25 });
      g.put('gust', { ...GALE, at: p, size: s.blast.radius * 1.25, life: 1.3, face: 'flat', a: 1, order: 8 });
      g.put('ring', { ...GALE, at: p, face: 'flat', size: (k) => 0.4 + out(k) * s.blast.radius, life: 0.32, a: down, order: 12 });
      g.rock(9, { at: p, r: 0.4, speed: 3.4, up: 4 });
      dust(g, p, 9, { r: 0.3, size: 0.6, up: 0.6, out: s.blast.radius, life: 0.7 });
      g.burst(40, { ...GALE, at: p, dir: [0, 0.5, -1], cone: 0.8, speed: [2, 8] });
    });
    g.put('tornado', { ...GALE, at: [0, 0, 0], face: 'funnel', size: (k) => [0.8 + k * 0.7, 2.2, 0.8 + k * 0.7], life: 0.55, a: (k) => 0.8 * (1 - k) });
    stage.models.spawn('petals', { map: (p) => p, c: { c1: [0.3, 1.1, 0.35], c2: [1.5, 1.7, 0.7] }, life: land + 0.5, n: 60, fly: ([a, b, c, d], k, t) => {
      const q = a * TAU + t * 9;
      const r = 0.35 + b * 0.75 + k * 0.5;
      const p = body(0.3 + d * 1.6);
      return [p[0] + Math.cos(q) * r, p[1] + c * 0.4, p[2] + Math.sin(q) * r, 0.75 * Math.min(1, k * 8) * Math.min(1, (1 - k) * 4)];
    } });
    core.every(land, 0.045, () => {
      const p = body(0.8);
      w.burst(7, { ...GALE, at: p, speed: [0.3, 1.8], g: 0, spread: 0.4, life: [0.3, 0.7] });
      w.put('ring', { ...GALE, at: p, face: 'quad', rot: [0, ry, 0], size: (k) => 0.45 + k * 0.6, life: 0.32, a: (k) => 0.6 * (1 - k) });
    });
    core.after(land, () => {
      const p = own(e, ry);
      star(p, GALE, [0, 1.2, 0.6], 1.3);
      p.put('wave', { ...GALE, at: [0, 0.05, 0], size: 1.5, life: 0.4, face: 'flat', a: 0.9 });
      p.light([0, 1.1, 0.6], GALE.lit, 20, 0.3);
      // ลมส่งยังอยู่: ลมวนใต้เท้าตามตัวไป
      w.put('spiral', { ...GALE, move: () => body(0.05), size: 0.95, life: ms(s.tail), face: 'flat', p: 2.2, a: (k) => 0.55 * Math.min(1, k * 8) * Math.min(1, (1 - k) * 4) });
    });
  }

  // ---------- ฝนดาวตก ----------
  // ดาวหนึ่งดวง: ผลึกหมุนตกเฉียงลงมา มีหางไฟ · to = จุดตกในแกนของ g
  function meteor(g, to, { size = 0.34, tall = 6, wait = 0, w = 0.24, land } = {}) {
    core.after(wait, () => {
      const from = [to[0] - 1.5 * (tall / 6), tall, to[2] + 0.8 * (tall / 6)];
      const at = (k) => from.map((v, i) => v + (to[i] - v) * Math.min(1, Math.max(0, k)));
      model(g, 0, 'star', { c: STAR, body: [0.5, 0.32, 0.08], life: FALL, size, at, turn: (k) => k * 9, tip: (k) => [k * 5, 0, 0.5], heat: 1.3 });
      g.line('comet', (k) => [at(k), at(k - 0.42)], null, { ...STAR, w, life: FALL, a: 1.2, order: 21 });
      core.after(FALL, land);
    });
  }
  const splash = (g, p, r) => {
    g.put('flare', { ...STAR, at: [p[0], 0.3, p[2]], size: r * 1.3, life: 0.2, a: down, order: 25 });
    g.put('wave', { ...GALE, at: [p[0], 0.05, p[2]], size: r * 1.5, life: 0.4, face: 'flat', a: 1 });
    g.burst(12, { ...STAR, at: [p[0], 0.1, p[2]], speed: [1.5, 5.5], up: [0.6, 2], mix: 0.5 });
  };
  // วงบนพื้นบอกว่าดวงนี้จะลงตรงไหน หดเข้าหาจุดตก
  const mark = (g, p, r, sec, wait) => core.after(wait, () => g.put('ring', { ...STAR, at: [p[0], 0.045, p[2]], face: 'flat', size: (k) => r * (1.7 - 0.7 * k), life: sec, a: (k) => Math.min(1, k * 5), order: 9 }));
  function starfall(e, s, ry, { at, drops = [] }) {
    if (!at) return;
    const first = ms(s.windup);
    const last = first + ms((s.count - 1) * s.every);
    const end = last + ms(s.finale.wait);
    const g = spot(at);
    const me = own(e, ry);
    stage.dim(0.3, end + 0.15, 4);
    gather(me, GALE, [0, 1.3, 0.2], first * 0.45, 12);
    me.put('tornado', { ...GALE, at: [0, 0, 0], face: 'funnel', size: [1.05, 2.6, 1.05], life: first * 0.8, a: (k) => 0.5 * Math.min(1, k * 5) * Math.min(1, (1 - k) * 4) });
    // ศรขึ้นฟ้า แล้วฟ้าเปิดเป็นวงดาว
    const open = first * 0.66;
    const sky = [at.x, 6, at.z];
    core.after(first * 0.42, () => {
      const w = world();
      const from = [e.pos.x, e.viewY + 1.5, e.pos.z];
      const fly = (k) => from.map((v, i) => v + (sky[i] - v) * Math.min(1, Math.max(0, k)));
      w.line('comet', (k) => [fly(k), fly(k - 0.4)], null, { ...GALE, w: 0.42, life: first * 0.24, a: 1.3, order: 21 });
      star(me, GALE, [0, 1.4, 0.5], 1.5);
      me.put('wave', { ...GALE, at: [0, 0.05, 0], size: 2.2, life: 0.5, face: 'flat', a: 1 });
      stage.hit(0.4, GALE.lit);
    });
    core.after(open, () => {
      const life = end - open + 0.25;
      const gate = (k) => out(inn(0, 0.12, k)) * (1 - inn(0.92, 1, k));
      const gateway = spot(at, Math.atan2(at.x - e.pos.x, at.z - e.pos.z));
      gateway.put('rune', { ...GALE, at: [0, 6, 0], size: (k) => 3.4 * gate(k), life, face: 'flat', rot: (k) => [TILT, k * 1.6, 0], a: 1.1 });
      gateway.put('spiral', { ...STAR, at: [0, 6.1, 0], size: (k) => 3 * gate(k), life, face: 'flat', rot: [TILT, 0, 0], p: 2.6, a: 0.75 });
      g.put('star', { ...STAR, at: [0, 6, 0], size: 3, life: 0.5, a: down, order: 24 });
      g.put('rune', { ...GALE, at: [0, 0.04, 0], size: s.radius + 0.3, life, face: 'flat', roll: (k) => -k, a: (k) => 0.5 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 6) });
      g.light([0, 5, 0], STAR.lit, 22, 0.6);
    });
    drops.forEach((d, i) => {
      const p = [d.x - at.x, 0.1, d.z - at.z];
      const hitAt = first + ms(i * s.every);
      mark(g, p, s.star, FALL + 0.12, hitAt - FALL - 0.12);
      meteor(g, p, { wait: hitAt - FALL, land: () => {
        splash(g, p, s.star);
        if (i % 4 === 0) stage.hit(0.28, STAR.lit);
        if (i % 3 === 0) g.light([p[0], 1, p[2]], STAR.lit, 20, 0.25);
      } });
    });
    // ดวงใหญ่ปิดท้าย
    core.after(end - FALL, () => stage.dim(0.18, FALL, 14));
    meteor(g, [0, 0.4, 0], { wait: end - FALL, size: 1.35, tall: 7.5, w: 0.95, land: () => {
      const R = s.finale.radius;
      boom(g, STAR, R + 0.3, { power: 1.35, impact: true, rocks: 28, sparks: 150, crack: 1.9 });
      star(g, STAR, [0, 1.2, 0], 3.2);
      g.put('tornado', { ...GALE, at: [0, 0, 0], face: 'funnel', size: (k) => [1 + k * 2.2, 3.4 + k, 1 + k * 2.2], life: 0.9, a: (k) => 0.8 * (1 - k) });
      for (let i = 0; i < 8; i += 1) {
        const p = around(R * 0.75, (i / 8) * TAU, 0.4);
        g.line('beam', [p[0] * 0.2, 0.4, p[2] * 0.2], (k) => [p[0] * (0.4 + out(k) * 1.1), 0.4 + out(k) * 1.6, p[2] * (0.4 + out(k) * 1.1)], { ...STAR, w: 0.16, life: 0.45, a: down });
      }
    } });
  }
  // ธนูโดนตอนฟ้ายังเปิด: เรียกดาวเพิ่มอีกดวงลงตรงที่คู่ยืน
  function skyfire({ at, ms: wait }) {
    const s = SKILLS.starfall.skyfire;
    const g = spot(at);
    mark(g, [0, 0, 0], s.radius, ms(wait), 0);
    meteor(g, [0, 0.1, 0], { wait: Math.max(0, ms(wait) - FALL), size: 0.5, w: 0.36, land: () => {
      hit(g, STAR, [0, 0.4, 0], 1.3, 30, 0.35);
      splash(g, [0, 0, 0], s.radius);
    } });
  }

  return { skill: { voltleap, thundergod, windstep, starfall }, steps: { 'voltleap.chase': chase, 'starfall.skyfire': skyfire }, shot: {}, clear() {} };
}
