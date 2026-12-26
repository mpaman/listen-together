// นักดาบ: เส้นโค้งยาวสะอาดหนึ่งเส้นต่อหนึ่งดาบ น้ำเงินเข้มคมขาว เศษทอง · อ่านว่า "คม แม่น"
import { FORM, STYLE } from './bands.js';
import { ahead, chestY, CHEST, rad } from './kit.js';
import { PAL } from './palette.js';
import { FACE, SHAPE } from './quads.js';

const pal = PAL.sword;
const LEAD = 0.04; // ใบเริ่มกวาดก่อนจุดโดนนิดเดียว พอถึงจุดโดนจึงกางเต็มพอดี
// มุมเอียงใบฟัน · ลบ = เริ่มจากบนขวาของคนฟันแล้วลงล่างซ้าย ทางเดียวกับดาบ
// ดาบจริงวัดได้ -0.79, 0, -1.34 (node tools/vfx-lab/blade.mjs) แต่กล้องเกมก้มราว 0.62 เรเดียน ใบที่เอียงใกล้ค่านั้นจะหันสันเข้ากล้องจนหายไป จึงลดความชันลง
const LEAN = { slash: -0.35, slice: 0, chop: -1.05 };

export function createSword(core, kit) {
  const { rand } = core;
  const trail = (e, wait, sec, extra) => core.trail({ entry: e, wait: Math.max(0, wait), sec, body: pal.body, core: pal.core, keep: 0.12, ...extra });

  function slashAt(e, spec, ry, big) {
    const y = chestY(e);
    const tilt = LEAN[spec.anim] ?? 0.2;
    const flip = spec.step === 1;
    const arc = rad(spec.arc) * 1.35;
    kit.crescent(e, ry, { pal, range: spec.range + 0.15, arc, tilt, flip, life: big ? 0.44 : 0.32 });
    // เส้นทองบางตามหลังใบหลัก ให้ปลายวงไม่ตัดห้วน
    kit.crescent(e, ry, { pal, range: spec.range * 0.8, arc: arc * 0.85, tilt: tilt * 1.1, flip, width: 0.1, life: big ? 0.36 : 0.26, wait: 0.03, tint: pal.accent });
    const tip = ahead(e, ry, spec.range * 0.8);
    kit.shards(tip.x, y, tip.z, { pal, n: big ? 12 : 5, speed: big ? 5 : 3.2, dir: { x: Math.sin(ry), z: Math.cos(ry) }, push: 3, gold: 0.7 });
    if (!big) return;
    kit.crescent(e, ry, { pal, range: spec.range + 0.55, arc: arc * 0.8, tilt, width: 0.24, from: 0.6, life: 0.36, wait: 0.05 });
    const mid = ahead(e, ry, spec.range * 0.75);
    kit.groundCut(mid.x, mid.z, { pal, ry, len: spec.range * 0.75 });
    kit.dust(mid.x, mid.z, { n: 6, ring: 0.3, speed: 1.6, size: 0.22, life: 0.45 });
  }
  function attack(e, spec, ry) {
    const hit = spec.windup / 1000;
    trail(e, hit - 0.1, 0.19);
    core.after(hit - LEAD, () => slashAt(e, spec, ry, spec.heavy));
  }

  // ชาร์จ: เส้นแสงตรงลอยขึ้นขนานใบดาบ วงบางใต้เท้า
  function chargeStart(e) {
    const ring = core.band({ form: FORM.arc, style: STYLE.magic, x: e.pos.x, y: e.viewY + 0.05, z: e.pos.z, r: 0.95, width: 0.13, life: 9, sweep: 0.95, body: pal.body, core: pal.core });
    return { move: () => ring.move(e.pos.x, e.viewY + 0.05, e.pos.z), end: () => ring.end(0.15) };
  }
  function charging(e, k) {
    kit.paced(e, 'charge', 0.09 - k * 0.05, () => {
      const a = rand(0, Math.PI * 2);
      const r = rand(0.55, 0.95);
      core.quad({ shape: SHAPE.needle, face: FACE.axis, x: e.pos.x + Math.sin(a) * r, y: e.viewY + rand(0.3, 1.1), z: e.pos.z + Math.cos(a) * r, vy: 1, size: 0.022 + k * 0.014, stretch: 13, life: 0.32, body: pal.body, core: pal.core });
    });
  }
  function chargeFull(e) {
    const y = chestY(e);
    kit.burst(e.pos.x, y + 0.5, e.pos.z, { pal, size: 0.55, tint: pal.accent, life: 0.22 });
    for (const a of [0, Math.PI / 2]) kit.cut(e.pos.x, y + 0.5, e.pos.z, { pal, ry: e.ry, a, len: 0.75, wide: 0.035, tint: pal.accent });
    kit.shock(e.pos.x, e.pos.z, { pal, r: 1.15, from: 0.5, width: 0.2, life: 0.3, tint: pal.accent, style: STYLE.magic, h: 0 });
  }

  // แทงพุ่ง: เส้นเดียวตรงที่สุดในเกม
  function thrust(e, c, ry) {
    const hit = c.windup / 1000;
    const from = { x: e.pos.x, z: e.pos.z };
    const y = chestY(e);
    kit.hoop(from.x, y, from.z, { pal, ry, r: 0.75, style: STYLE.shock, width: 0.2, life: 0.24 });
    kit.dust(from.x, from.z, { n: 6, arc: 2, from: ry + Math.PI - 1, speed: 2.8, size: 0.24, life: 0.45 });
    kit.lance(from.x, y, from.z, { pal, ry, len: c.lunge, width: 0.5, life: 0.3, style: STYLE.wind, sweep: hit });
    core.after(hit, () => {
      const a = ahead(e, ry, 0.35);
      const tip = ahead(e, ry, c.range);
      kit.lance(a.x, y, a.z, { pal, ry, len: c.range + 0.35, width: 0.72, life: 0.36, sweep: 0.03 });
      kit.lance(a.x, y, a.z, { pal, ry, len: c.range + 0.7, width: 0.2, life: 0.46, tint: pal.accent, sweep: 0.03 });
      [0.45, 0.72, 1].forEach((k, i) => {
        const p = ahead(e, ry, c.range * k);
        kit.hoop(p.x, y, p.z, { pal, ry, r: 0.85 - k * 0.45, life: 0.28, wait: i * 0.02, style: STYLE.shock, width: 0.14 });
      });
      kit.burst(tip.x, y, tip.z, { pal, size: 0.6, life: 0.18 });
      kit.shards(tip.x, y, tip.z, { pal, n: 16, speed: 4, dir: { x: Math.sin(ry), z: Math.cos(ry) }, push: 7, gold: 0.6 });
      const mid = ahead(e, ry, c.range * 0.55);
      kit.groundCut(mid.x, mid.z, { pal, ry, len: c.range * 0.75, life: 0.8 });
      kit.stars(tip.x, y, tip.z, { pal, n: 5, wait: 0.12 });
    });
  }

  // สวนกลับ: ดาบแสงหกเล่มตั้งล้อมตัว = "ฟันมาสิ" · โดนฟันแล้วพุ่งสวนไปทางเดียว
  const blades = new WeakMap();
  function parry(e, s) {
    const life = s.window / 1000;
    const list = Array.from({ length: 6 }, () => core.solid('crystal', { mode: 'held', x: e.pos.x, y: e.viewY + 0.35, z: e.pos.z, pitch: 0, w: 0.17, d: 0.05, h: 0.85, life, body: pal.body, core: pal.core, glow: -0.9 }));
    const ring = core.band({ form: FORM.arc, style: STYLE.magic, x: e.pos.x, y: e.viewY + 0.05, z: e.pos.z, r: 1.05, width: 0.16, life, sweep: 0.1, body: pal.accent, core: pal.core });
    const state = { on: true, list, ring };
    blades.set(e, state);
    core.follow(life, (t) => {
      if (!state.on) return false;
      list.forEach((b, i) => {
        const a = (i / 6) * Math.PI * 2 + t * 2.4;
        b.move(e.pos.x + Math.sin(a) * 0.88, e.viewY + 0.4 + Math.sin(t * 9 + i) * 0.04, e.pos.z + Math.cos(a) * 0.88);
      });
      ring.move(e.pos.x, e.viewY + 0.05, e.pos.z);
      return true;
    });
  }
  function parried(e, ry, delay) {
    const state = blades.get(e);
    if (state) {
      state.on = false;
      state.ring.end(0.1);
      for (const b of state.list) b.end(0.05);
    }
    const y = chestY(e) + 0.1;
    const p = ahead(e, ry, 0.6);
    kit.burst(p.x, y, p.z, { pal, size: 0.95, tint: pal.accent, life: 0.24 });
    for (const a of [0.12, Math.PI / 2]) kit.cut(p.x, y, p.z, { pal, ry, a, len: 1.15, wide: 0.05, tint: pal.accent, life: 0.3 });
    kit.shards(p.x, y, p.z, { pal, n: 14, speed: 6, gold: 1 });
    // ดาบแสงทั้งหกพุ่งตามทางสวน บอกว่าแรงกลับไปหาใคร
    for (let i = 0; i < 6; i += 1) {
      const side = (i - 2.5) * 0.3;
      const x = e.pos.x + Math.cos(ry) * side;
      const z = e.pos.z - Math.sin(ry) * side;
      kit.lance(x, y - 0.1 + (i % 2) * 0.25, z, { pal, ry, len: 1.9, width: 0.13, life: 0.24, wait: 0.03 + i * 0.012, sweep: 0.06 });
    }
    core.after(delay / 1000 - LEAD, () => slashAt(e, { anim: 'slash', range: 2.5, arc: 140, step: 0 }, ry, true));
  }

  // ฟันพายุ (ข้อเสนอปุ่ม R): สามใบใหญ่ขึ้นเรื่อย ๆ ใบสุดท้ายผ่าลงตรง
  function storm(e, spec, ry) {
    const hit = spec.windup / 1000;
    const last = spec.step === 2;
    trail(e, hit - 0.1, 0.2, { keep: 0.16 });
    core.after(hit - LEAD, () => {
      slashAt(e, spec, ry, last);
      const tilt = last ? -1.45 : (LEAN[spec.anim] ?? 0) * 0.5;
      kit.crescent(e, ry, { pal, range: spec.range + 0.3, arc: rad(last ? 150 : 215), tilt, flip: spec.step === 1, style: STYLE.wind, width: 0.75, life: 0.5, y: CHEST - 0.15 });
      if (!last) return;
      const p = ahead(e, ry, 1.5);
      for (const [turn, len] of [[-0.35, 1.1], [0, 1.7], [0.35, 1.1]]) kit.groundCut(p.x, p.z, { pal, ry: ry + turn, len, wide: 0.14, life: 1 });
      kit.dust(p.x, p.z, { n: 10, ring: 0.5, speed: 3, size: 0.3 });
      kit.stars(p.x, 1, p.z, { pal, n: 8, r: 0.9, wait: 0.15 });
    });
  }

  function plungeFall(e, ry, land, y) {
    const len = Math.hypot(land.x - e.pos.x, y, land.z - e.pos.z);
    kit.lance(e.pos.x, y + 0.7, e.pos.z, { pal, ry, pitch: Math.atan2(y + 0.5, Math.max(0.1, Math.hypot(land.x - e.pos.x, land.z - e.pos.z))), len: len + 0.3, width: 0.8, life: 0.26, sweep: 0.14 });
    trail(e, 0, 0.2);
  }
  function plungeLand(e, ry, land, p) {
    kit.crescent(e, ry, { pal, range: p.radius + 0.3, arc: 2.6, tilt: -Math.PI / 2, life: 0.4, at: { ...land, y: 0 }, y: 0.55 });
    kit.shock(land.x, land.z, { pal, r: p.radius + 0.35, width: 0.3, life: 0.34 });
    for (let i = 0; i < 5; i += 1) {
      const a = ry + (i - 2) * 0.62;
      kit.groundCut(land.x + Math.sin(a) * p.radius * 0.55, land.z + Math.cos(a) * p.radius * 0.55, { pal, ry: a, len: p.radius * 0.5, wide: 0.1, life: 0.9 });
    }
    kit.dust(land.x, land.z, { n: 12, ring: 0.4, speed: 3.4, size: 0.28 });
    kit.shards(land.x, 0.3, land.z, { pal, n: 14, speed: 4, up: 4, gold: 0.6 });
  }

  // โดนฟัน: เส้นเดียวพาดตัว
  function impact(x, y, z, { ry, heavy, dir }) {
    kit.cut(x, y, z, { pal, ry, a: heavy ? 1.2 : rand(0.25, 0.65) * (rand() < 0.5 ? -1 : 1), len: heavy ? 1.35 : 0.95, wide: heavy ? 0.1 : 0.065 });
    kit.burst(x, y, z, { pal, size: heavy ? 0.7 : 0.42, tint: pal.accent, life: 0.16 });
    kit.shards(x, y, z, { pal, n: heavy ? 14 : 7, speed: 3, dir, push: heavy ? 6 : 4, gold: 0.6 });
  }
  return { attack, chargeStart, charging, chargeFull, charge: { thrust }, skill: { parry, storm }, parried, plungeFall, plungeLand, impact };
}
