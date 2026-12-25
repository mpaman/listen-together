// คนเถื่อน: ของหนักจริง หินก้อนโตดันพื้นขึ้น รอยแตกเรืองส้ม ฝุ่นหนา · อ่านว่า "หนัก พื้นสะเทือน"
import { FORM, STYLE } from './bands.js';
import { ahead, rad } from './kit.js';
import { EARTH, PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';
import { weaponTip } from './trails.js';
import { Vector3 } from 'three';

const pal = PAL.hammer;
const tip = new Vector3();

export function createHammer(core, kit) {
  const { rand } = core;
  const trail = (e, wait, sec) => core.trail({ entry: e, wait: Math.max(0, wait), sec, body: pal.body, core: pal.core, keep: 0.15, alpha: 0.9 });

  // ทุบพื้น: วาบ → พื้นแตก → หินดันขึ้น → ฝุ่นไหลออก → หินจมกลับ
  // power 0 = ตีปกติ · 1 = จบคอมโบ/กระโจน · 2 = ท่าชาร์จ · r = ขอบที่โดนจริง
  function pound(x, z, r, power) {
    const big = power > 0;
    kit.burst(x, 0.4, z, { pal, size: 0.75 + power * 0.3, life: 0.2 });
    kit.crack(x, z, { pal, r: r * 1.12, life: 1.5 + power * 0.6 });
    kit.shock(x, z, { pal, r, life: 0.34 + power * 0.04, width: 0.6 + power * 0.12, tint: EARTH.dust });
    if (big) kit.shock(x, z, { pal, r: r * 0.7, life: 0.3, width: 0.3, wait: 0.07 });
    core.band({ form: FORM.wall, style: STYLE.burstWall, x, y: 0, z, r: [r * 0.3, r * 0.92], h: 0.55 + power * 0.35, width: 0.3, life: 0.42 + power * 0.08, body: pal.body, core: pal.core });
    kit.crown('rock', x, z, { n: 7 + power * 2, r: r * 0.82, h: 0.5 + power * 0.2, w: 0.34 + power * 0.05, leanOut: 0.5, body: EARTH.rock, hot: pal.body, life: 0.85 + power * 0.2, wait: 0.04 });
    if (power > 1) kit.crown('rock', x, z, { n: 6, r: r * 0.45, h: 0.75, w: 0.36, leanOut: 0.35, body: EARTH.rock, hot: pal.body, life: 1 });
    kit.debris(x, z, { n: 7 + power * 4, r: r * 0.3, speed: 2.4 + power, up: 4.6 + power, hot: pal.body, glow: 0.9 });
    kit.dust(x, z, { n: 10 + power * 5, ring: r * 0.62, up: 0.4, speed: 3.4 + power * 1.4, size: 0.34 + power * 0.07, life: 0.65 + power * 0.15, wait: 0.03 });
    kit.shards(x, 0.35, z, { pal, n: 10 + power * 6, speed: 3.5, up: 5, g: 10, life: 0.6, gold: 0.5 });
  }

  function attack(e, spec, ry) {
    const hit = spec.windup / 1000;
    // หินก้อนเล็กรอบเท้าสั่นลอยตอนง้าง บอกว่ากำลังจะหนัก
    core.every(hit * 0.6, 0.09, () => lift(e, 0.6));
    trail(e, hit - 0.16, 0.24);
    if (spec.heavy) core.after(hit * 0.35, () => sweep(e, ry, 1.5, 0.3));
    core.after(hit, () => {
      const c = ahead(e, ry, spec.range);
      pound(c.x, c.z, spec.radius, spec.heavy ? 1 : 0);
    });
  }
  function sweep(e, ry, range, life, extra) {
    return kit.crescent(e, ry, { pal, range, arc: rad(260), width: 0.62, style: STYLE.slab, from: 0.95, life, sweep: life * 0.35, y: 0.75, ...extra });
  }
  function lift(e, r) {
    const a = rand(0, Math.PI * 2);
    const x = e.pos.x + Math.sin(a) * r;
    const z = e.pos.z + Math.cos(a) * r;
    const w = rand(0.05, 0.1);
    core.solid('rock', { mode: 'toss', x, y: 0.05, z, vx: 0, vy: rand(1.4, 2.4), vz: 0, g: 5, spin: 3, w, h: w * 1.2, life: 0.55, body: EARTH.rock, core: pal.body, glow: 0.5 });
  }

  function chargeStart(e) {
    const crack = kit.crack(e.pos.x, e.pos.z, { pal, r: 1.15, life: 9, hot: 1 });
    return { move: () => {}, end: () => crack.end(0.2) };
  }
  function charging(e, k) {
    kit.paced(e, 'lift', 0.11 - k * 0.05, () => lift(e, 0.5 + k * 0.5));
    kit.paced(e, 'heat', 0.05, () => {
      if (!weaponTip(e, tip)) return;
      core.quad({ shape: SHAPE.flame, x: tip.x + rand(-0.12, 0.12), y: tip.y + rand(-0.1, 0.1), z: tip.z + rand(-0.12, 0.12), vy: 0.9, size: [0.12 + k * 0.14, 0.05], life: 0.32, body: pal.body, core: pal.core });
    });
  }
  function chargeFull(e) {
    if (weaponTip(e, tip)) kit.burst(tip.x, tip.y, tip.z, { pal, size: 0.6, life: 0.22 });
    kit.shock(e.pos.x, e.pos.z, { pal, r: 1.3, width: 0.3, life: 0.3 });
    kit.dust(e.pos.x, e.pos.z, { n: 8, ring: 0.5, speed: 2, size: 0.22 });
  }
  function quake(e, c) {
    const hit = c.windup / 1000;
    trail(e, 0, hit + 0.08);
    core.after(hit, () => pound(e.pos.x, e.pos.z, c.radius + 0.35, 2));
  }

  // กระโจน: ถีบพื้นแตก → หางไฟกับฝุ่นตามตัว → ลงแล้วหินล้อมเป็นมงกุฎ
  function leap(e, s, ry, ex) {
    const hit = s.windup / 1000;
    const { x, z } = e.pos;
    kit.crack(x, z, { pal, r: 0.8, life: 0.9, hot: 0.5 });
    kit.dust(x, z, { n: 12, ring: 0.3, speed: 2.8, size: 0.32 });
    kit.debris(x, z, { n: 5, speed: 1.6, up: 3.2, size: 0.1 });
    core.follow(hit, () => kit.paced(e, 'wake', 0.03, () => {
      core.quad({ shape: SHAPE.flame, face: FACE.view, x: e.pos.x + rand(-0.2, 0.2), y: e.viewY + 0.6 + rand(-0.2, 0.3), z: e.pos.z + rand(-0.2, 0.2), vy: 0.3, size: [0.24, 0.06], life: 0.34, body: pal.body, core: pal.core });
    }));
    trail(e, hit - 0.2, 0.28);
    core.after(hit, () => {
      pound(ex.at.x, ex.at.z, s.radius + 0.35, 1);
      kit.lance(ex.at.x, 2.2, ex.at.z, { pal, ry: 0, pitch: Math.PI / 2, len: 2.2, width: 1, life: 0.22, sweep: 0.03 });
    });
  }
  // หมุนค้อน (ข้อเสนอปุ่ม R): แผ่นหนักกวาดรอบตัวต่อเนื่อง หินถูกดูดหมุนตาม จบด้วยทุบ
  function whirl(e, s, ry, ex) {
    const start = s.windup / 1000;
    const total = ex.ms / 1000;
    const r = s.radius + 0.35;
    for (let n = 0; start + n * 0.15 < total; n += 1) {
      core.after(start + n * 0.15, () => {
        const band = sweep(e, ry + n * 2.35, r, 0.36, { y: 0.7 + (n % 2) * 0.22, tilt: n % 2 ? 0.1 : -0.1 });
        core.follow(0.36, () => band.move(e.pos.x, e.viewY + 0.7 + (n % 2) * 0.22, e.pos.z));
        kit.dust(e.pos.x, e.pos.z, { n: 4, ring: r * 0.8, speed: 1.4, up: 1, size: 0.3 });
      });
    }
    const orbit = Array.from({ length: 6 }, (_, i) => core.solid('rock', { mode: 'held', x: e.pos.x, y: 0.5, z: e.pos.z, pitch: 0.6, spin: 7, w: 0.2 + (i % 3) * 0.05, h: 0.3, life: total, body: EARTH.rock, core: pal.body, glow: 0.8 }));
    core.follow(total, (t) => orbit.forEach((o, i) => {
      const a = t * 11 + (i / 6) * Math.PI * 2;
      const d = r * (0.55 + 0.35 * Math.min(1, t / 0.4)) * (i % 2 ? 1 : 0.8);
      o.move(e.pos.x + Math.sin(a) * d, e.viewY + 0.35 + (i % 3) * 0.32, e.pos.z + Math.cos(a) * d);
    }));
    for (let i = 0; i < s.ticks; i += 1) core.after(start + (i * s.every) / 1000, () => kit.shock(e.pos.x, e.pos.z, { pal, r, from: 0.6, life: 0.26, width: 0.3 }));
    core.after(total, () => pound(e.pos.x, e.pos.z, r * 0.85, 1));
  }

  function plungeFall(e, ry, land, y) {
    kit.lance(land.x, y + 1.3, land.z, { pal, ry, pitch: Math.PI / 2, len: y + 1.3, width: 1.1, life: 0.28, sweep: 0.12, style: STYLE.wind });
    trail(e, 0, 0.22);
  }
  const plungeLand = (e, ry, land, p) => pound(land.x, land.z, p.radius + 0.2, 1);

  function impact(x, y, z, { heavy, dir }) {
    kit.burst(x, y, z, { pal, size: heavy ? 0.95 : 0.7, life: 0.22 });
    kit.dust(x, z, { n: heavy ? 8 : 5, y: y - 0.2, ring: 0.15, speed: 2.4, size: 0.22, life: 0.4, dir, push: 2 });
    kit.debris(x, z, { n: heavy ? 6 : 4, y, r: 0.1, speed: 2.4, up: 2.6, size: 0.08, hot: pal.body, glow: 0.9, life: 0.7 });
  }
  return { attack, chargeStart, charging, chargeFull, charge: { quake }, skill: { leap, whirl }, plungeFall, plungeLand, impact };
}
