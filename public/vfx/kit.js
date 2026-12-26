// คำสั่งสำเร็จรูปที่ทุกอาชีพใช้ประกอบท่า · แต่ละชิ้นทำหน้าที่เดียว
import { FORM, STYLE } from './bands.js';
import { EARTH, PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';

export const CHEST = 0.95;
export const rad = (deg) => (deg * Math.PI) / 180;
export const ahead = (e, ry, d) => ({ x: e.pos.x + Math.sin(ry) * d, z: e.pos.z + Math.cos(ry) * d });
export const chestY = (e) => e.viewY + CHEST;

export function createKit(core) {
  const { rand, amount } = core;
  const last = new WeakMap();

  // เศษแสงแหลมพุ่งกระจาย · dir = เทไปทางแรงที่ตี
  function shards(x, y, z, { pal, n = 8, speed = 5, dir, push = 0, up = 1.5, size = 0.075, long = 3.4, life = 0.36, g = 9, gold = 0.3, spread = 1 }) {
    for (let i = 0; i < amount(n); i += 1) {
      const a = rand(0, Math.PI * 2);
      const v = speed * rand(0.45, 1);
      const tint = rand() < gold ? pal.accent : pal.body;
      core.quad({ shape: SHAPE.shard, face: FACE.fly, x, y, z, vx: Math.cos(a) * v * spread + (dir?.x ?? 0) * push, vy: rand(-0.4, 1) * up + rand(0, 1), vz: Math.sin(a) * v * spread + (dir?.z ?? 0) * push, size: [size * rand(0.7, 1.3), size * 0.4], stretch: long, life: life * rand(0.6, 1.2), g, drag: 3.2, body: tint, core: pal.core });
    }
  }
  // ประกายสี่แฉกลอยค้าง ปิดท้ายท่า
  function stars(x, y, z, { pal, n = 5, r = 0.5, up = 0.8, size = 0.13, life = 0.7, wait = 0, tint }) {
    for (let i = 0; i < amount(n); i += 1) {
      core.quad({ shape: SHAPE.star, x: x + rand(-r, r), y: y + rand(-r, r) * 0.7, z: z + rand(-r, r), vy: rand(0.3, 1) * up, size: [size * rand(0.6, 1.2), 0], life: life * rand(0.6, 1), delay: wait + rand(0, 0.12), spin: rand(-1, 1), body: tint ?? pal.accent, core: pal.core, drag: 1.5 });
    }
  }
  // ควันฝุ่นสองโทน · ring = เกิดเป็นวงแล้วไหลออก
  function dust(x, z, { n = 8, ring = 0.2, speed = 2.2, up = 0.7, size = 0.32, grow = 2, life = 0.6, dir, push = 0, y = 0.16, body = EARTH.dust, core: c = EARTH.dust, alpha = 0.9, arc = Math.PI * 2, from = 0, wait = 0 }) {
    const count = amount(n);
    for (let i = 0; i < count; i += 1) {
      const a = from + (i / count) * arc + rand(-0.2, 0.2);
      const v = speed * rand(0.6, 1.1);
      core.quad({ shape: SHAPE.puff, x: x + Math.sin(a) * ring, y: y + rand(0, 0.1), z: z + Math.cos(a) * ring, vx: Math.sin(a) * v + (dir?.x ?? 0) * push, vy: up * rand(0.5, 1.2), vz: Math.cos(a) * v + (dir?.z ?? 0) * push, size: [size * rand(0.6, 1), size * grow * rand(0.7, 1)], rot: rand(0, 6), life: life * rand(0.7, 1.15), drag: 4, body, core: c, alpha, glow: 0, delay: wait });
    }
  }
  // ดาวปะทะ: วาบเดียวที่จุดโดน เปิดรูตรงกลางทันที ไม่ค้างบังตัว
  function burst(x, y, z, { pal, size = 0.7, life = 0.2, tint, glow = 1.2, wait = 0 }) {
    core.quad({ shape: SHAPE.burst, x, y, z, size: [size * 0.65, size], rot: rand(0, 6), life, delay: wait, body: tint ?? pal.body, core: pal.core, glow });
  }
  // รอยกรีดตรง · a = มุมบนจอที่ขวางทิศตี
  function cut(x, y, z, { pal, ry, a, len = 1.2, wide = 0.075, life = 0.26, wait = 0, tint, glow = 1.3 }) {
    const s = Math.cos(a);
    core.quad({ shape: SHAPE.needle, face: FACE.axis, x, y, z, vx: Math.cos(ry) * s, vy: Math.sin(a), vz: -Math.sin(ry) * s, size: wide, stretch: len / wide, life, delay: wait, body: tint ?? pal.body, core: pal.core, glow });
  }
  // h = ใบโค้งเป็นกรวยตื้น ๆ มองจากด้านข้างจึงไม่บางจนหาย
  function crescent(e, ry, { pal, range, arc, tilt = 0, pitch = 0, y = CHEST, width, life = 0.34, sweep = 0.07, flip, style = STYLE.blade, from = 0.78, wait = 0, tint, alpha = 0.95, glow = 1.2, at }) {
    const p = at ?? e.pos;
    return core.band({ form: FORM.arc, style, x: p.x, y: (at?.y ?? e.viewY) + y, z: p.z, ry, tilt, pitch, r: [range * from, range], arc, width: width ?? range * 0.5, h: range * 0.2, taper: 1, sweep, flip, life, delay: wait, body: tint ?? pal.body, core: pal.core, alpha, glow });
  }
  // วงกระแทกบนพื้น · r = รัศมีที่โดนจริง วงหยุดตรงขอบนั้นพอดี
  function shock(x, z, { pal, r, from = 0.25, life = 0.36, width = 0.55, wait = 0, tint, style = STYLE.shock, h = 0.18, y = 0.05, alpha = 0.95 }) {
    core.band({ form: FORM.arc, style, x, y, z, r: [r * from, r], width, h, life, delay: wait, sweep: style === STYLE.magic ? 0.12 : 0, body: tint ?? pal.body, core: pal.core, alpha });
  }
  // วงตั้งขวางทิศพุ่ง (แรงดีด / แรงลม)
  function hoop(x, y, z, { pal, ry, r = 0.6, from = 0.35, life = 0.28, width = 0.16, wait = 0, style = STYLE.wind, tint }) {
    core.band({ form: FORM.arc, style, x, y, z, ry, pitch: Math.PI / 2, r: [r * from, r], width, life, sweep: 0.06, delay: wait, body: tint ?? pal.body, core: pal.core });
  }
  function lance(x, y, z, { pal, ry, len, width = 0.6, life = 0.3, pitch = 0, tint, wait = 0, style = STYLE.lance, alpha = 0.95, sweep = 0.05 }) {
    return core.band({ form: FORM.beam, style, x, y, z, ry, pitch, r: len, width, life, sweep, delay: wait, body: tint ?? pal.body, core: pal.core, alpha, glow: 1.3 });
  }
  const crack = (x, z, { pal, r, life = 1.6, hot = 1, wait = 0 }) => core.quad({ shape: SHAPE.crack, face: FACE.ground, x, y: 0.03, z, size: r, rot: rand(0, 6), life, vary: hot, delay: wait, body: EARTH.rockDark, core: pal.body, glow: 1.4 });
  const stain = (x, z, { pal, r, life = 1.2, tint, hot = 1, alpha = 0.75, wait = 0 }) => core.quad({ shape: SHAPE.splat, face: FACE.ground, x, y: 0.025, z, size: r, rot: rand(0, 6), life, vary: hot, delay: wait, body: tint ?? pal.deep, core: pal.body, alpha });
  const groundCut = (x, z, { pal, ry, len, wide = 0.12, life = 0.7, wait = 0, tint }) => core.quad({ shape: SHAPE.needle, face: FACE.ground, x, y: 0.035, z, size: wide, stretch: len / wide, rot: ry, life, delay: wait, body: tint ?? pal.deep, core: pal.core });

  // หินหรือผลึกแทงขึ้นเป็นวง เอนออกจากกลาง
  function crown(kind, x, z, { n, r, h = 0.8, w = 0.24, leanOut = 0.4, life = 1, body, hot, glow = 0.9, wait = 0, cool = 0.6, step = 0 }) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + rand(-0.12, 0.12);
      const d = r * rand(0.9, 1.05);
      core.solid(kind, { mode: 'rise', x: x + Math.sin(a) * d, y: -0.04, z: z + Math.cos(a) * d, a, lean: leanOut * rand(0.7, 1.2), spin: rand(0, 6), w: w * rand(0.75, 1.3), h: h * rand(0.65, 1.15), life: life * rand(0.85, 1.1), delay: wait + i * step, body, core: hot, glow, cool });
    }
  }
  function debris(x, z, { n = 8, r = 0.4, speed = 3, up = 4.6, size = 0.13, body = EARTH.rock, hot, glow = 0, life = 0.95, kind = 'rock', y = 0.15 }) {
    for (let i = 0; i < amount(n); i += 1) {
      const a = rand(0, Math.PI * 2);
      const v = speed * rand(0.4, 1);
      const w = size * rand(0.6, 1.4);
      core.solid(kind, { mode: 'toss', x: x + Math.sin(a) * r, y, z: z + Math.cos(a) * r, vx: Math.sin(a) * v, vy: up * rand(0.6, 1.1), vz: Math.cos(a) * v, g: 14, spin: rand(4, 9), w, h: w * 1.3, life: life * rand(0.8, 1.1), body, core: hot ?? body, glow, cool: 0.5 });
    }
  }
  // หลุมกระแทกจริง: แผ่นพื้นถูกงัดเอียงออกรอบหลุม เศษหินปลิวหนักเบาไม่เท่ากัน ฝุ่นพุ่งขึ้นแล้วไหลออก
  // power 0..2 = ความหนัก · hot = ร้อนในร่องแค่ไหน (0 = หินล้วน) · flat = วาดรอยแตกและฝุ่นให้ด้วย
  function crater(x, z, { r, power = 1, hot = 0.25, life = 1.3, ember = PAL.hammer.body, flat = true }) {
    if (flat) crack(x, z, { pal: PAL.hammer, r: r * 1.15, life: life + 0.7, hot: Math.min(1, hot * 1.4) });
    const plates = amount(7 + power * 3);
    for (let i = 0; i < plates; i += 1) {
      const a = (i / plates) * Math.PI * 2 + rand(-0.2, 0.2);
      const d = r * rand(0.68, 0.96);
      const w = r * rand(0.3, 0.5);
      core.solid('rock', { mode: 'rise', x: x + Math.sin(a) * d, y: -0.1, z: z + Math.cos(a) * d, a, lean: rand(0.55, 1.05), spin: rand(0, 6), w, d: w * rand(0.5, 0.9), h: rand(0.45, 0.8) * (0.85 + power * 0.4), life: life * rand(0.8, 1.15), delay: d * 0.03, body: i % 3 ? EARTH.rockDark : EARTH.rock, core: ember, glow: hot * rand(0.4, 1.2), cool: 0.9 });
    }
    // เศษใหญ่ลอยช้า เศษเล็กพุ่งแรง น้ำหนักจึงดูต่างกัน
    debris(x, z, { n: 4 + power * 3, r: r * 0.35, speed: 1.8 + power * 0.7, up: 4.2 + power * 1.1, size: 0.24, hot: ember, glow: hot, life: 1.15 });
    debris(x, z, { n: 10 + power * 8, r: r * 0.5, speed: 3.6 + power * 1.3, up: 5.4 + power * 1.3, size: 0.09, hot: ember, glow: hot, life: 0.95 });
    if (!flat) return; // ผู้เรียกมีฝุ่นแบบนุ่มของตัวเอง
    // ฝุ่นบางและจางไว ห้ามบังตัวคน (ยังต้องเห็นว่าคู่อยู่ไหน)
    dust(x, z, { n: 7 + power * 2, ring: r * 0.8, up: 0.35, speed: 2.8 + power, size: 0.24 + power * 0.05, life: 0.5 + power * 0.1, body: EARTH.dust, core: EARTH.dustDark, alpha: 0.5 });
    dust(x, z, { n: 3 + power * 2, ring: r * 0.3, up: 2.6 + power, speed: 0.7, size: 0.2 + power * 0.05, life: 0.5 + power * 0.1, body: EARTH.dust, core: EARTH.dustDark, alpha: 0.42 });
  }
  // เรียกทุกเฟรมได้ แต่ทำจริงห่างกัน gap วินาที (จำนวนไม่ขึ้นกับความเร็วเครื่อง)
  function paced(key, name, gap, fn) {
    const mine = last.get(key) ?? {};
    last.set(key, mine);
    const now = core.time();
    if (mine[name] !== undefined && now >= mine[name] && now - mine[name] < gap) return;
    mine[name] = now;
    fn();
  }
  return { shards, stars, dust, burst, cut, crescent, shock, hoop, lance, crack, stain, groundCut, crown, debris, crater, paced, pal: PAL };
}
