// จอมเวท: วงเวทเรขาคณิตที่วาดตัวเอง แล้วธาตุระเบิดออกจากวง · ไฟกุหลาบแกนเหลือง และผลึกน้ำแข็งฟ้า
import { FORM, STYLE } from './bands.js';
import { ahead, chestY } from './kit.js';
import { EARTH, PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';
import { weaponTip } from './trails.js';
import { Vector3 } from 'three';

const fire = PAL.staff;
const ice = PAL.ice;
const tip = new Vector3();

export function createStaff(core, kit) {
  const { rand } = core;
  const flame = (x, y, z, o = {}) => core.quad({ shape: SHAPE.flame, x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0.8, vz: o.vz ?? 0, size: o.size ?? [0.22, 0.06], rot: o.rot ?? rand(-0.3, 0.3), life: o.life ?? 0.4, drag: 2.5, delay: o.wait ?? 0, body: rand() < 0.25 ? fire.accent : fire.body, core: fire.core });
  const snow = (x, y, z, o = {}) => core.quad({ shape: SHAPE.snow, x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0.4, vz: o.vz ?? 0, size: [0.03, (o.k ?? 1) * rand(0.07, 0.14)], rot: rand(0, 6), spin: rand(-2, 2), life: o.life ?? 0.9, g: o.g ?? 0, drag: 2, delay: o.wait ?? 0, body: ice.body, core: ice.core });
  const rune = (x, z, r, life, p, vary) => core.quad({ shape: SHAPE.rune, face: FACE.ground, x, y: 0.045, z, size: r, life, vary, body: p.body, core: p.core, glow: 0.85 });
  // วงเวทตั้งตรงหน้ามือ บอกทิศที่จะยิง
  const gate = (x, y, z, ry, r, life) => core.quad({ shape: SHAPE.rune, face: FACE.face, x, y, z, rot: ry, size: r, life, body: fire.body, core: fire.core, glow: 1.1 });

  function cast(e, ry, sec, k = 1) {
    rune(e.pos.x, e.pos.z, 0.95 * k, sec + 0.25, fire, 0);
    core.every(sec, 0.05, () => {
      if (!weaponTip(e, tip)) return;
      const a = rand(0, Math.PI * 2);
      core.quad({ shape: SHAPE.shard, face: FACE.fly, x: tip.x + Math.sin(a) * 0.6, y: tip.y + rand(-0.4, 0.4), z: tip.z + Math.cos(a) * 0.6, vx: -Math.sin(a) * 3, vz: -Math.cos(a) * 3, size: [0.05, 0.02], stretch: 3, life: 0.2, body: fire.accent, core: fire.core });
    });
    const p = ahead(e, ry, 0.75);
    core.after(sec * 0.35, () => gate(p.x, chestY(e) + 0.05, p.z, ry, 0.5 * k, sec * 0.65 + 0.2));
  }
  function attack(e, spec, ry) {
    const hit = spec.windup / 1000;
    cast(e, ry, hit);
    core.after(hit, () => muzzle(e, ry, 1));
  }
  function muzzle(e, ry, k) {
    const p = ahead(e, ry, 0.8);
    const y = chestY(e) + 0.05;
    kit.burst(p.x, y, p.z, { pal: fire, size: 0.5 * k, life: 0.16 });
    kit.hoop(p.x, y, p.z, { pal: fire, ry, r: 0.62 * k, style: STYLE.magic, width: 0.12, life: 0.28 });
    kit.shards(p.x, y, p.z, { pal: fire, n: 7 * k, speed: 2.6, dir: { x: Math.sin(ry), z: Math.cos(ry) }, push: 4, gold: 0.6 });
  }

  // ชาร์จ: วงเวทใต้เท้าวาดเสร็จพอดีตอนเต็ม ไฟโคจรรอบตัว
  function chargeStart(e) {
    const ring = core.band({ form: FORM.arc, style: STYLE.magic, x: e.pos.x, y: e.viewY + 0.05, z: e.pos.z, r: 1.35, width: 0.2, life: 9, sweep: 0.95, body: fire.body, core: fire.core });
    const mark = rune(e.pos.x, e.pos.z, 1.05, 9, fire, 0);
    return {
      move() {
        ring.move(e.pos.x, e.viewY + 0.05, e.pos.z);
        mark.move(e.pos.x, 0.045, e.pos.z);
      },
      end() {
        ring.end(0.2);
        mark.end(0.2);
      },
    };
  }
  function charging(e, k) {
    kit.paced(e, 'orbit', 0.035, () => {
      const a = core.time() * (4 + k * 5);
      for (const o of [0, 2.09, 4.19]) flame(e.pos.x + Math.sin(a + o) * 0.85, e.viewY + 0.25 + k * 0.85, e.pos.z + Math.cos(a + o) * 0.85, { vy: 0.5, size: [0.1 + k * 0.09, 0.03], life: 0.24 });
    });
    kit.paced(e, 'tip', 0.06, () => weaponTip(e, tip) && flame(tip.x, tip.y, tip.z, { size: [0.14 + k * 0.16, 0.05], life: 0.28 }));
  }
  function chargeFull(e) {
    if (weaponTip(e, tip)) kit.burst(tip.x, tip.y, tip.z, { pal: fire, size: 0.6, life: 0.22 });
    core.band({ form: FORM.wall, style: STYLE.burstWall, x: e.pos.x, y: 0, z: e.pos.z, r: 1.3, h: 0.7, life: 0.4, body: fire.body, core: fire.core });
  }
  function meteor(e, c, ry) {
    const hit = c.windup / 1000;
    rune(e.pos.x, e.pos.z, 1.45, hit + 0.45, fire, 0);
    const p = ahead(e, ry, 0.85);
    gate(p.x, chestY(e) + 0.05, p.z, ry, 0.85, hit + 0.3);
    core.after(hit, () => {
      muzzle(e, ry, 1.7);
      kit.dust(e.pos.x, e.pos.z, { n: 8, ring: 0.4, speed: 2.6, size: 0.24 });
    });
  }

  function shot(s) {
    const ry = Math.atan2(s.vx, s.vz);
    const dir = { x: Math.sin(ry), z: Math.cos(ry) };
    const big = s.size > 1;
    const r = 0.36 * s.size;
    const put = { x: s.pos.x, y: s.pos.y, z: s.pos.z, life: 9 };
    const orb = core.quad({ shape: SHAPE.orb, ...put, size: r * (big ? 1.55 : 1.25), body: fire.body, core: fire.core, glow: 1.25 });
    const ring = core.band({ form: FORM.arc, style: STYLE.magic, ...put, ry, pitch: 1.1, r: r * 1.75, width: 0.09, spin: 5, body: fire.body, core: fire.core });
    const rock = big ? core.solid('rock', { mode: 'held', ...put, w: r * 0.85, h: r * 1.15, spin: 4, life: 4, body: EARTH.rockDark, core: fire.accent, glow: 1, cool: 99 }) : null;
    return {
      move() {
        orb.move(s.pos.x, s.pos.y, s.pos.z);
        ring.move(s.pos.x, s.pos.y, s.pos.z);
        ring.turn(ry + core.time() * 2.5, 1.1, core.time() * 3);
        rock?.move(s.pos.x - dir.x * r * 0.45, s.pos.y, s.pos.z - dir.z * r * 0.45);
        kit.paced(s, 'wake', big ? 0.018 : 0.03, () => {
          const j = r * 0.5;
          core.quad({ shape: SHAPE.flame, face: FACE.fly, x: s.pos.x - dir.x * r * 0.6 + rand(-j, j), y: s.pos.y + rand(-j, j), z: s.pos.z - dir.z * r * 0.6 + rand(-j, j), vx: -dir.x * 1.6, vy: 0.35, vz: -dir.z * 1.6, size: [r * 0.75, r * 0.2], stretch: 1.5, life: big ? 0.5 : 0.36, body: rand() < 0.3 ? fire.accent : fire.body, core: fire.core });
        });
        if (big) kit.paced(s, 'smoke', 0.07, () => kit.dust(s.pos.x - dir.x * r, s.pos.z - dir.z * r, { n: 1, y: s.pos.y, ring: 0.1, speed: 0.4, size: 0.3, life: 0.6, body: fire.deep, core: fire.body, alpha: 0.75 }));
      },
      end() {
        orb.end(0.03);
        ring.end(0.05);
        rock?.end(0.02);
        blast(s.pos.x, s.pos.y, s.pos.z, big);
      },
    };
  }
  // ระเบิด: วาบแฉก → ลิ้นไฟเปิดออกเป็นดอก → วงเวทไหม้ค้างบนพื้น
  function blast(x, y, z, big) {
    const k = big ? 1.65 : 1;
    kit.burst(x, y, z, { pal: fire, size: 0.95 * k, life: 0.22 });
    const n = core.amount(big ? 18 : 11);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const v = rand(2.2, 4) * k;
      core.quad({ shape: SHAPE.flame, face: FACE.fly, x, y, z, vx: Math.sin(a) * v, vy: rand(-0.4, 2.2) * k, vz: Math.cos(a) * v, size: [0.3 * k, 0.1 * k], stretch: 1.6, life: rand(0.3, 0.5), drag: 4.5, body: i % 3 ? fire.body : fire.accent, core: fire.core });
    }
    kit.shock(x, z, { pal: fire, r: 1.25 * k, width: 0.2, life: 0.34, style: STYLE.magic, h: 0 });
    kit.stain(x, z, { pal: fire, r: 0.8 * k, life: 1.6 });
    kit.dust(x, z, { n: 6 * k, y: y * 0.7, ring: 0.3, speed: 2 * k, up: 1.2, size: 0.32 * k, body: fire.deep, core: fire.body, alpha: 0.7, wait: 0.05 });
    kit.stars(x, y, z, { pal: fire, n: 6 * k, r: 0.7 * k, wait: 0.15 });
    if (!big) return;
    kit.crack(x, z, { pal: fire, r: 1.7, life: 1.8 });
    core.band({ form: FORM.wall, style: STYLE.burstWall, x, y: 0, z, r: [0.5, 1.6], h: 1.2, width: 0.3, life: 0.5, body: fire.body, core: fire.core });
    kit.debris(x, z, { n: 9, r: 0.4, speed: 3, up: 4.5, body: EARTH.rockDark, hot: fire.accent, glow: 1 });
  }

  // วงน้ำแข็งก่อนระเบิด ใช้ร่วมกันสองท่า
  function frostSeal(e, r, hit) {
    rune(e.pos.x, e.pos.z, r, hit + 0.45, ice, 1);
    core.every(hit, 0.03, () => {
      const a = rand(0, Math.PI * 2);
      snow(e.pos.x + Math.sin(a) * r * 0.9, 0.1, e.pos.z + Math.cos(a) * r * 0.9, { vx: -Math.sin(a) * 2, vy: 1, vz: -Math.cos(a) * 2, life: 0.35, k: 0.8 });
    });
  }
  function frostFloor(x, z, r, life) {
    kit.stain(x, z, { pal: ice, r: r * 1.05, tint: ice.accent, life, alpha: 0.6, hot: 0.8 });
    kit.dust(x, z, { n: 10, ring: r * 0.5, speed: 2.2, up: 0.35, size: 0.34, life: 0.8, body: EARTH.snow, core: ice.core, alpha: 0.75 });
    for (let i = 0; i < core.amount(14); i += 1) snow(x + rand(-r, r) * 0.7, rand(0.2, 1.1), z + rand(-r, r) * 0.7, { wait: rand(0, 0.25), vy: rand(0.2, 0.7) });
  }
  // น้ำแข็งเกาะขา: ผลึกเลื้อยออกหกแขนตามเกล็ดหิมะบนพื้น
  function icegrip(e, s) {
    const hit = s.windup / 1000;
    const r = s.radius + 0.35;
    const { x, z } = e.pos;
    frostSeal(e, r, hit);
    core.after(hit, () => {
      kit.shock(x, z, { pal: ice, r, width: 0.3, life: 0.34, style: STYLE.magic, h: 0 });
      frostFloor(x, z, r, 1.5);
      for (let arm = 0; arm < 6; arm += 1) for (let i = 1; i <= 4; i += 1) {
        const a = (arm / 6) * Math.PI * 2 + rand(-0.06, 0.06);
        const d = (r * i) / 4.25;
        core.solid('crystal', { mode: 'rise', x: x + Math.sin(a) * d, y: -0.04, z: z + Math.cos(a) * d, a, lean: 0.55, spin: rand(0, 6), w: 0.2 + i * 0.02, h: 0.3 + i * 0.12, delay: i * 0.035, life: 1.25, body: ice.body, core: ice.core, glow: -0.85 });
      }
      kit.shards(x, 0.4, z, { pal: ice, n: 16, speed: 5, up: 2.5, gold: 0.4 });
    });
  }
  // วงน้ำแข็ง (ข้อเสนอปุ่ม R): กำแพงผลึกผลักออกเป็นวงเดียว ต่างจาก Q ที่เลื้อยเป็นแขน
  function frost(e, s) {
    const hit = s.windup / 1000;
    const r = s.radius + 0.35;
    const { x, z } = e.pos;
    frostSeal(e, r, hit);
    core.after(hit, () => {
      kit.burst(x, 0.8, z, { pal: ice, size: 0.9, life: 0.2 });
      core.band({ form: FORM.wall, style: STYLE.iceWall, x, y: 0, z, r: [0.6, r], h: 1.25, width: 0.25, life: 0.5, body: ice.body, core: ice.core });
      kit.shock(x, z, { pal: ice, r, width: 0.4, life: 0.36 });
      kit.crown('crystal', x, z, { n: 16, r: r * 0.92, h: 1, w: 0.27, leanOut: 0.6, body: ice.body, hot: ice.core, glow: -0.85, life: 1, wait: 0.05 });
      frostFloor(x, z, r, 1.6);
    });
  }

  function impact(x, y, z, { heavy }) {
    kit.shards(x, y, z, { pal: fire, n: heavy ? 12 : 7, speed: 4, gold: 0.6 });
    for (let i = 0; i < core.amount(5); i += 1) flame(x + rand(-0.3, 0.3), y + rand(-0.6, 0.3), z + rand(-0.3, 0.3), { wait: i * 0.06, size: [0.2, 0.05], life: 0.4 });
  }
  function iceHit(x, y, z, ev) {
    kit.burst(x, y, z, { pal: ice, size: 0.5, life: 0.18 });
    kit.shards(x, y, z, { pal: ice, n: 8, speed: 3.5 });
    // ขาติดน้ำแข็งค้างเท่าเวลาตรึงจริง
    if (ev.root) kit.crown('crystal', x, z, { n: 7, r: 0.4, h: 0.62, w: 0.2, leanOut: -0.25, body: ice.body, hot: ice.core, glow: -0.85, life: ev.root / 1000 });
  }
  return { attack, chargeStart, charging, chargeFull, charge: { meteor }, skill: { icegrip, frost }, shot, impact, iceHit };
}
