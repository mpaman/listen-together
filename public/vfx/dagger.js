// นักฆ่า: รอยสั้นคู่ไขว้ โผล่แล้วหายใน 1-2 เฟรม เงาดำม่วงขอบชมพู · อ่านว่า "ไว ลอบ"
import { STYLE } from './bands.js';
import { ahead, chestY, rad } from './kit.js';
import { PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';

const pal = PAL.dagger;
const venomPal = PAL.venom;
const LEAD = 0.03; // รอยแรกกางเต็มพอดีจุดโดน
const SHADE = { body: pal.deep, core: pal.body };

// มุมเอียงใบหลัก ไปทางเดียวกับมีดจริง (node tools/vfx-lab/blade.mjs) · ลบ = มีดขวาผ่าจากบนลงล่าง · ใบรองไขว้สวนกันแทนมีดอีกเล่ม
// ไม่เกิน 0.4 ไม่งั้นใบหันสันเข้ากล้องเกมจนหายจากบางทิศ (เหตุผลเดียวกับ LEAN ใน sword.js)
const LEAN = { jab: 0.4, dslice: 0.4, dchop: -0.4 };

export function createDagger(core, kit) {
  const { rand } = core;
  const both = (e, wait, sec) => ['r', 'l'].forEach((side) => core.trail({ entry: e, side, wait: Math.max(0, wait), sec, body: pal.body, core: pal.accent, keep: 0.09 }));
  const shade = (x, y, z, n, o) => kit.dust(x, z, { n, y, ring: 0.1, speed: 0.9, up: 0.5, size: 0.26, grow: 1.6, life: 0.45, alpha: 0.8, ...SHADE, ...o });
  // กากบาทเข็มบาง สองเส้นห่างกัน 40 ms ให้รู้สึกว่าเป็นมีดสองเล่ม
  function cross(x, y, z, ry, len, { wide = 0.055, wait = 0, life = 0.2, tint = pal.accent } = {}) {
    kit.cut(x, y, z, { pal, ry, a: 0.75, len, wide, wait, life, tint });
    kit.cut(x, y, z, { pal, ry, a: -0.75, len, wide, wait: wait + 0.04, life, tint });
  }
  function attack(e, spec, ry) {
    const hit = spec.windup / 1000;
    both(e, hit - 0.07, 0.14);
    core.after(hit - LEAD, () => {
      const arc = rad(spec.arc) * 1.15;
      const lean = LEAN[spec.anim] ?? LEAN.jab;
      const range = spec.range + 0.1;
      kit.crescent(e, ry, { pal, range, arc, tilt: lean, width: 0.36, style: STYLE.shadow, life: 0.2, sweep: 0.025, flip: spec.step === 1 });
      kit.crescent(e, ry, { pal, range: range * 0.9, arc: arc * 0.9, tilt: -lean * 0.7, width: 0.24, style: STYLE.shadow, life: 0.18, sweep: 0.025, wait: 0.045, flip: spec.step !== 1 });
      const p = ahead(e, ry, spec.range * 0.75);
      kit.shards(p.x, chestY(e), p.z, { pal, n: spec.heavy ? 10 : 4, speed: 3, size: 0.05, life: 0.22, gold: 0.6 });
      if (!spec.heavy) return;
      cross(p.x, chestY(e), p.z, ry, 1);
      shade(p.x, chestY(e) - 0.2, p.z, 5);
    });
  }

  function charging(e, k) {
    kit.paced(e, 'charge', 0.075 - k * 0.03, () => {
      const a = rand(0, Math.PI * 2);
      shade(e.pos.x + Math.sin(a) * 0.5, e.viewY + 0.12, e.pos.z + Math.cos(a) * 0.5, 1, { size: 0.2 + k * 0.1, up: 0.9 + k, life: 0.5 });
      // เกล็ดชมพูถูกดูดเป็นเกลียวเข้าตัว
      const r = 1.1;
      core.quad({ shape: SHAPE.shard, face: FACE.fly, x: e.pos.x + Math.sin(a) * r, y: e.viewY + rand(0.3, 1.5), z: e.pos.z + Math.cos(a) * r, vx: -Math.sin(a) * 3.4 + Math.cos(a) * 2.2, vy: 0.2, vz: -Math.cos(a) * 3.4 - Math.sin(a) * 2.2, size: [0.04 + k * 0.02, 0.02], stretch: 4, life: 0.26, body: pal.accent, core: pal.core });
    });
  }
  function chargeFull(e) {
    cross(e.pos.x, chestY(e) + 0.2, e.pos.z, e.ry, 0.8, { wide: 0.045, life: 0.26 });
    shade(e.pos.x, e.viewY + 0.3, e.pos.z, 8, { ring: 0.4, speed: 1.8 });
  }

  // แทงหลัง: ทิ้งเงาไว้ที่เดิม โผล่อีกทีตรงหน้า แล้วรอยกากบาทแตกซ้ำหลังผ่านไปแล้ว
  function backstab(e, c, ry) {
    const hit = c.windup / 1000;
    const from = { x: e.pos.x, z: e.pos.z };
    const y = chestY(e);
    shade(from.x, y - 0.3, from.z, 9, { ring: 0.2, speed: 1.3, size: 0.34, life: 0.6 });
    shade(from.x, y + 0.3, from.z, 5, { speed: 0.8, size: 0.28, life: 0.5 });
    for (const [side, h] of [[-0.3, 0.2], [0.05, -0.1], [0.32, 0.35]]) {
      kit.lance(from.x + Math.cos(ry) * side, y + h, from.z - Math.sin(ry) * side, { pal, ry, len: c.lunge + 0.4, width: 0.14, life: 0.24, tint: pal.deep, sweep: hit });
    }
    both(e, 0, hit + 0.08);
    core.after(hit, () => {
      const p = ahead(e, ry, c.range * 0.7);
      for (const tilt of [0.8, -0.8]) kit.crescent(e, ry, { pal, range: c.range + 0.25, arc: 1.7, tilt, flip: tilt > 0, width: 0.5, style: STYLE.shadow, life: 0.3, sweep: 0.03, wait: tilt < 0 ? 0.04 : 0 });
      kit.shards(p.x, y, p.z, { pal, n: 14, speed: 5, size: 0.06, gold: 0.7 });
      shade(p.x, y - 0.2, p.z, 7, { ring: 0.2, speed: 1.8 });
      cross(p.x, y, p.z, ry, 1.5, { wide: 0.075, wait: 0.11, life: 0.26 });
      core.after(0.12, () => kit.shards(p.x, y, p.z, { pal, n: 10, speed: 6, up: 2.5, size: 0.055, gold: 1 }));
    });
  }

  // มีดบิน/มีดพิษ: ตัวมีดเป็นผลึกแบน ท้ายเป็นเงาหรือหยดพิษ
  function toss(p, lookPal) {
    return (e, s, ry) => {
      const hit = s.windup / 1000;
      const y = chestY(e);
      core.trail({ entry: e, wait: Math.max(0, hit - 0.08), sec: 0.15, body: lookPal.body, core: lookPal.core });
      if (p === 'venom') for (let i = 0; i < core.amount(6); i += 1) bubble(e.pos.x + rand(-0.4, 0.4), e.viewY + rand(0.5, 1.2), e.pos.z + rand(-0.4, 0.4), i * 0.02);
      else shade(e.pos.x, y - 0.3, e.pos.z, 6, { ring: 0.3 });
      core.after(hit, () => {
        const at = ahead(e, ry, 0.6);
        kit.hoop(at.x, y, at.z, { pal: lookPal, ry, r: 0.42, style: STYLE.shadow, width: 0.2, life: 0.2 });
        kit.shards(at.x, y, at.z, { pal: lookPal, n: 6, speed: 2, dir: { x: Math.sin(ry), z: Math.cos(ry) }, push: 6, size: 0.05 });
      });
    };
  }
  const bubble = (x, y, z, wait = 0, size = 0.09) => core.quad({ shape: SHAPE.bubble, x, y, z, vx: rand(-0.2, 0.2), vy: rand(0.4, 1), vz: rand(-0.2, 0.2), size: [size * 0.4, size * rand(0.8, 1.3)], life: rand(0.35, 0.6), delay: wait, body: venomPal.body, core: venomPal.core });

  function shot(s) {
    const look = s.venom ? venomPal : pal;
    const ry = Math.atan2(s.vx, s.vz);
    const knife = core.solid('crystal', { mode: 'held', x: s.pos.x, y: s.pos.y, z: s.pos.z, ry, w: 0.2, d: 0.06, h: 0.6, spin: 16, life: 3, body: look.body, core: look.core, glow: -1 });
    const tail = kit.lance(s.pos.x, s.pos.y, s.pos.z, { pal: look, ry, len: 1.3, width: 0.24, life: 9, tint: s.venom ? look.deep : pal.deep });
    return {
      move() {
        const back = { x: s.pos.x - Math.sin(ry) * 1.2, z: s.pos.z - Math.cos(ry) * 1.2 };
        knife.move(s.pos.x - Math.sin(ry) * 0.3, s.pos.y, s.pos.z - Math.cos(ry) * 0.3);
        tail.move(back.x, s.pos.y, back.z);
        kit.paced(s, 'drip', 0.03, () => (s.venom ? bubble(back.x, s.pos.y, back.z, 0, 0.07) : shade(back.x, s.pos.y, back.z, 1, { size: 0.13, life: 0.35, speed: 0.3 })));
      },
      end() {
        knife.end(0.02);
        tail.end(0.08);
        kit.shards(s.pos.x, s.pos.y, s.pos.z, { pal: look, n: 9, speed: 4, size: 0.055 });
        if (!s.venom) shade(s.pos.x, s.pos.y - 0.1, s.pos.z, 5, { speed: 1.6 });
      },
    };
  }
  function impact(x, y, z, { ry, heavy, dir }) {
    cross(x, y, z, ry, heavy ? 1.05 : 0.62, { wide: heavy ? 0.07 : 0.045 });
    kit.shards(x, y, z, { pal, n: heavy ? 12 : 6, speed: 3, size: 0.05, dir, push: 4, gold: 0.6 });
    if (heavy) shade(x, y - 0.2, z, 5, { speed: 1.6 });
  }
  function venomHit(x, y, z, ev) {
    kit.burst(x, y, z, { pal: venomPal, size: 0.5, life: 0.18 });
    kit.stain(x, z, { pal: venomPal, r: 0.75, life: Math.min(3, (ev.poison ?? 1500) / 1000), tint: venomPal.body, alpha: 0.7 });
    for (let i = 0; i < core.amount(14); i += 1) bubble(x + rand(-0.4, 0.4), 0.2 + rand(0, 1.1), z + rand(-0.4, 0.4), i * 0.05, 0.11);
    kit.dust(x, z, { n: 5, y: 0.5, ring: 0.2, speed: 0.8, up: 0.8, size: 0.28, body: venomPal.body, core: venomPal.core, alpha: 0.7 });
  }
  // พิษกัดหนึ่งครั้ง: ฟองผุดจากตัว ไม่ทำตัวขาววาบเพราะพิษติดหลายครั้งต่อเนื่อง
  function poisonTick(e) {
    for (let i = 0; i < core.amount(6); i += 1) bubble(e.pos.x + rand(-0.35, 0.35), e.viewY + rand(0.4, 1.3), e.pos.z + rand(-0.35, 0.35), i * 0.02, 0.1);
  }
  return { attack, poisonTick, charging, chargeFull, charge: { backstab }, skill: { venom: toss('venom', venomPal), knife: toss('knife', pal) }, shot, impact, venomHit };
}
