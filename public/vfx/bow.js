// นักธนู: ลมหมุนเกลียวกับใบไม้ เส้นยาวตรงตามทางลูก · อ่านว่า "เร็ว ไกล เบา"
import { FORM, STYLE } from './bands.js';
import { ahead, chestY } from './kit.js';
import { PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';
import { Color } from 'three';

const pal = PAL.bow;
const WOOD = new Color(0x9a6238);
const THORN = new Color(0x2f7a35);

export function createBow(core, kit) {
  const { rand } = core;
  const leaf = (x, y, z, o = {}) => core.quad({ shape: SHAPE.leaf, x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0, size: [0.12 * (o.k ?? 1), 0.1 * (o.k ?? 1)], rot: rand(0, 6), spin: rand(-5, 5), life: o.life ?? 0.6, g: o.g ?? 1.2, drag: o.drag ?? 2.5, delay: o.wait ?? 0, body: rand() < 0.4 ? pal.accent : pal.body, core: pal.core, glow: 0.9 });
  function leaves(x, y, z, n, speed, dir, push = 0) {
    for (let i = 0; i < core.amount(n); i += 1) {
      const a = rand(0, Math.PI * 2);
      leaf(x, y, z, { vx: Math.sin(a) * speed * rand(0.4, 1) + (dir?.x ?? 0) * push, vy: rand(0.2, 1.2) * speed * 0.6, vz: Math.cos(a) * speed * rand(0.4, 1) + (dir?.z ?? 0) * push, life: rand(0.5, 0.95) });
    }
  }
  // เกลียวลมรอบลูกธนู · from → to = รัศมีโคนถึงปลาย
  const coil = (p, y, ry, { from = 0.5, to = 0.08, len = 1.1, turns = 1.6, life = 0.35, spin = 9, width = 0.16, wait = 0 }) => core.band({ form: FORM.helix, style: STYLE.wind, x: p.x, y, z: p.z, ry, r: [from, to], arc: turns * Math.PI * 2, h: len, width, taper: 1, life, spin, sweep: life * 0.35, delay: wait, body: pal.body, core: pal.core });

  function draw(e, ry, sec) {
    const y = chestY(e) + 0.1;
    coil(ahead(e, ry, 0.3), y, ry, { life: sec + 0.08 });
    core.every(sec, 0.06, () => {
      const p = ahead(e, ry, 0.7);
      const a = rand(0, Math.PI * 2);
      leaf(p.x + Math.sin(a) * 0.8, y + rand(-0.4, 0.5), p.z + Math.cos(a) * 0.8, { vx: -Math.sin(a) * 3.2, vz: -Math.cos(a) * 3.2, g: 0, life: 0.26, k: 0.7 });
    });
  }
  function release(e, ry, k = 1) {
    const y = chestY(e) + 0.1;
    const p = ahead(e, ry, 0.75);
    const dir = { x: Math.sin(ry), z: Math.cos(ry) };
    kit.hoop(p.x, y, p.z, { pal, ry, r: 0.5 * k, life: 0.26, width: 0.2 * k });
    kit.burst(p.x, y, p.z, { pal, size: 0.32 * k, life: 0.13 });
    kit.shards(p.x, y, p.z, { pal, n: 5 * k, speed: 1.2, dir, push: 8, size: 0.05, long: 5, life: 0.24 });
    leaves(p.x, y, p.z, 4 * k, 1.8, dir, 2);
  }
  function attack(e, spec, ry) {
    const hit = spec.windup / 1000;
    draw(e, ry, hit);
    core.after(hit, () => release(e, ry));
  }

  function charging(e, k) {
    const y = chestY(e) + 0.1;
    kit.paced(e, 'coil', 0.24, () => coil(ahead(e, e.ry, 0.25), y, e.ry, { from: 0.45 + k * 0.4, to: 0.06, len: 1.1 + k * 0.7, turns: 1.4 + k, life: 0.42, spin: 9 + k * 6, width: 0.14 + k * 0.1 }));
    kit.paced(e, 'leaf', 0.08 - k * 0.04, () => {
      const a = rand(0, Math.PI * 2);
      const r = 1 + k * 0.4;
      leaf(e.pos.x + Math.sin(a) * r, e.viewY + rand(0.1, 0.4), e.pos.z + Math.cos(a) * r, { vx: Math.cos(a) * 3 - Math.sin(a) * 1.4, vy: 1.6, vz: -Math.sin(a) * 3 - Math.cos(a) * 1.4, g: 0, life: 0.5 });
    });
  }
  function chargeFull(e) {
    const p = ahead(e, e.ry, 0.95);
    kit.burst(p.x, chestY(e) + 0.1, p.z, { pal, size: 0.42, life: 0.2, tint: pal.accent });
    kit.shock(e.pos.x, e.pos.z, { pal, r: 1.2, style: STYLE.wind, width: 0.4, life: 0.35 });
    leaves(e.pos.x, 0.5, e.pos.z, 6, 2.4);
  }
  // ธนูทะลวง: ลำลมยาวกับวงดีดสามชั้น
  function snipe(e, c, ry) {
    const hit = c.windup / 1000;
    const y = chestY(e) + 0.1;
    core.after(hit, () => {
      release(e, ry, 1.8);
      const p = ahead(e, ry, 0.5);
      kit.lance(p.x, y, p.z, { pal, ry, len: 4.6, width: 0.5, life: 0.34, sweep: 0.08 });
      coil(p, y, ry, { from: 0.55, to: 0.3, len: 3.8, turns: 3, life: 0.5, spin: 6, width: 0.24 });
      [0.9, 1.9, 3].forEach((d, i) => {
        const q = ahead(e, ry, d);
        kit.hoop(q.x, y, q.z, { pal, ry, r: 0.95 - i * 0.2, life: 0.32, wait: i * 0.03, width: 0.24 });
      });
      kit.dust(e.pos.x, e.pos.z, { n: 9, arc: 2.6, from: ry + Math.PI - 1.3, speed: 3, size: 0.24, life: 0.5 });
    });
  }
  // กับดัก: หนามเถาแทงขึ้นล้อมปากกับดัก แล้วมุดกลับ เหลือวงใบไม้บอกตำแหน่งระหว่างรอพร้อม
  function trap(e, s) {
    const hit = s.windup / 1000;
    core.after(hit, () => {
      const { x, z } = e.pos;
      kit.shock(x, z, { pal, r: s.radius + 0.35, width: 0.22, life: 0.32, style: STYLE.wind });
      kit.crown('crystal', x, z, { n: 9, r: s.radius * 0.95, h: 0.42, w: 0.13, leanOut: -0.55, body: THORN, hot: pal.accent, glow: -0.8, life: 0.8, step: 0.015 });
      core.band({ form: FORM.arc, style: STYLE.magic, x, y: 0.05, z, r: s.radius + 0.12, width: 0.12, sweep: s.arm / 1000, life: s.arm / 1000 + 0.12, body: pal.body, core: pal.core });
      leaves(x, 0.2, z, 8, 2.2);
      kit.dust(x, z, { n: 6, ring: s.radius * 0.6, speed: 1.4, size: 0.2, life: 0.4 });
    });
  }
  function volley(e, s, ry) {
    const hit = s.windup / 1000;
    draw(e, ry, hit);
    core.after(hit, () => {
      const y = chestY(e) + 0.1;
      release(e, ry, 1.3);
      for (let i = 0; i < s.count; i += 1) {
        const turn = ry + (i - (s.count - 1) / 2) * s.spread;
        const p = ahead(e, turn, 0.6);
        kit.lance(p.x, y, p.z, { pal, ry: turn, len: 2.4, width: 0.26, life: 0.28, sweep: 0.06 });
        const q = ahead(e, turn, 1.3);
        kit.hoop(q.x, y, q.z, { pal, ry: turn, r: 0.42, life: 0.26, wait: 0.02 });
      }
    });
  }

  function shot(s) {
    const ry = Math.atan2(s.vx, s.vz);
    const dir = { x: Math.sin(ry), z: Math.cos(ry) };
    const big = s.size > 1;
    const k = s.size * 1.12; // ขยายจากของจริงนิดหน่อย กล้องในเกมอยู่ไกล
    const shaft = core.solid('crystal', { mode: 'held', x: 0, y: -9, z: 0, ry, w: 0.05 * k, h: 0.72 * k, life: 3, body: WOOD, core: WOOD, glow: 0 });
    const head = core.solid('crystal', { mode: 'held', x: 0, y: -9, z: 0, ry, w: 0.17 * k, d: 0.07 * k, h: 0.34 * k, life: 3, body: pal.body, core: pal.core, glow: -1 });
    const len = big ? 2.6 : 1.5;
    const tail = kit.lance(s.pos.x, s.pos.y, s.pos.z, { pal, ry, len, width: big ? 0.36 : 0.26, life: 9 });
    let flown = 0;
    return {
      move(dt) {
        const at = (d) => [s.pos.x + dir.x * d, s.pos.y, s.pos.z + dir.z * d];
        shaft.move(...at(-0.72 * k));
        head.move(...at(-0.06));
        tail.move(...at(-len));
        flown += Math.hypot(s.vx, s.vz) * dt;
        if (flown < (big ? 0.9 : 1.1)) return;
        flown = 0;
        leaf(...at(-0.6), { vx: rand(-0.6, 0.6), vy: 0.5, vz: rand(-0.6, 0.6), life: 0.55, k: 0.9 });
        if (big) kit.hoop(...at(-0.4), { pal, ry, r: 0.5, life: 0.3, width: 0.18 });
      },
      end() {
        shaft.end(0.02);
        head.end(0.02);
        tail.end(0.1);
        leaves(s.pos.x, s.pos.y, s.pos.z, big ? 12 : 5, 2.6);
      },
    };
  }
  // โดนยิง: หัวลูกศรลมทะลุไปข้างหลัง + ใบไม้แตก
  function impact(x, y, z, { ry, heavy, dir }) {
    const k = heavy ? 1.5 : 1;
    kit.burst(x, y, z, { pal, size: 0.45 * k, life: 0.15 });
    kit.hoop(x, y, z, { pal, ry, r: 0.5 * k, life: 0.24, width: 0.18 });
    kit.lance(x, y, z, { pal, ry, len: 1.1 * k, width: 0.24 * k, life: 0.24, sweep: 0.04 });
    leaves(x, y, z, 6 * k, 2.4, dir, 2);
  }
  return { attack, charging, chargeFull, charge: { snipe }, skill: { trap, volley }, shot, impact, FACE };
}
