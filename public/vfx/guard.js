// การ์ดของแต่ละอาชีพ: แผ่นโค้งกว้างเท่ามุมที่กันได้จริง (BLOCK_ARC) ผู้เล่นเห็นขอบเขตจากภาพได้เลย
import { Vector3 } from 'three';
import { BLOCK_ARC } from '../arena-rules.js';
import { FORM, STYLE } from './bands.js';
import { ahead, chestY, rad } from './kit.js';
import { EARTH, PAL } from './palette.js';

const LOOK = {
  sword: { style: STYLE.guardSword, r: 0.8, y: 0.28, h: 1.12 },
  hammer: { style: STYLE.guardHammer, r: 0.86, y: 0.02, h: 1.35, body: EARTH.rock, core: PAL.hammer.body },
  staff: { style: STYLE.guardStaff, r: 0.84, y: 0.22, h: 1.3 },
  bow: { style: STYLE.guardBow, r: 0.84, y: 0.12, h: 1.45 },
  dagger: { style: STYLE.guardDagger, r: 0.78, y: 0.3, h: 1.1 },
};
const FAR = 9999;
const BROKEN = 0.26; // ปัดได้แล้วแผ่นแตกหายไปเท่านี้ ก่อนกลับมาถ้ายังยกการ์ดอยู่

export function createGuard(core, kit) {
  const up = new Map(); // คน → แผ่นที่ยกอยู่
  const broken = new Map(); // คน → แผ่นกลับมาได้เมื่อไร
  const ready = new Map(); // คน → สวนได้ถึงเมื่อไร
  const hand = new Vector3();
  const kindOf = (e) => (LOOK[e.av.held()] ? e.av.held() : 'sword');
  const canRiposte = (e) => core.clock() < (ready.get(e) ?? 0);

  function panel(e, extra) {
    const kind = kindOf(e);
    const { body, core: line, style, r, y, h } = LOOK[kind];
    return core.band({ form: FORM.wall, style, x: e.pos.x, y: e.viewY + y, z: e.pos.z, ry: e.ry, r, h, arc: rad(BLOCK_ARC), seed: 0.37, body: body ?? PAL[kind].body, core: line ?? PAL[kind].core, life: FAR, alpha: 0.95, ...extra });
  }
  function drop(e, tail) {
    up.get(e)?.band.end(tail);
    up.delete(e);
  }
  function sparkle(e) {
    if (!e.av.handPos?.(hand)) hand.set(e.pos.x, chestY(e), e.pos.z);
    kit.shards(hand.x, hand.y, hand.z, { pal: PAL.steel, n: 2, speed: 1.6, size: 0.04, life: 0.3, gold: 1 });
  }
  function hold(e) {
    const gold = canRiposte(e);
    const key = `${kindOf(e)}${gold}`;
    if (up.get(e)?.key !== key) {
      drop(e, 0.05);
      up.set(e, { key, band: panel(e, gold ? { body: PAL.steel.accent, core: PAL.steel.core } : {}) });
    }
    const { band } = up.get(e);
    band.move(e.pos.x, e.viewY + LOOK[kindOf(e)].y, e.pos.z);
    band.turn(e.ry);
  }
  return {
    // list = [{ entry, on }] ทุกคนในลาน เรียกทุกเฟรม · คนที่หายจากรายการ = ออกจากลานแล้ว เก็บแผ่นด้วย
    tick(list) {
      const seen = new Set();
      for (const { entry, on } of list) {
        seen.add(entry);
        if (on && core.clock() >= (broken.get(entry) ?? 0)) hold(entry);
        else drop(entry, 0.12);
        if (canRiposte(entry)) kit.paced(entry, 'riposte', 0.05, () => sparkle(entry));
      }
      for (const e of [...up.keys()]) if (!seen.has(e)) drop(e, 0.05);
    },
    riposte: (e, sec) => ready.set(e, core.clock() + sec),
    // กันได้: แผ่นซ้อนขยายออกวูบเดียว + ประกายเหล็กตรงจุดปะทะ (ไม่ใช่สีของคนตี จะได้ไม่นึกว่าโดน)
    block(e, dir, hard) {
      const pal = PAL[kindOf(e)];
      const p = ahead(e, e.ry, 0.82);
      const y = chestY(e) + 0.05;
      panel(e, { life: 0.2, r: [LOOK[kindOf(e)].r, LOOK[kindOf(e)].r + 0.16], alpha: 0.6 });
      kit.burst(p.x, y, p.z, { pal: PAL.steel, size: 0.42, life: 0.15 });
      kit.hoop(p.x, y, p.z, { pal, ry: e.ry, r: 0.55, style: STYLE.shock, width: 0.16, life: 0.22 });
      kit.shards(p.x, y, p.z, { pal: PAL.steel, n: 8, speed: 4.5, size: 0.055, gold: 0.4 });
      // กันท่าดิ่งได้แต่ตัวไถล ฝุ่นจึงเยอะกว่า
      kit.dust(e.pos.x, e.pos.z, { n: hard ? 12 : 4, ring: 0.25, speed: 1.4, size: hard ? 0.26 : 0.18, life: hard ? 0.5 : 0.35, dir, push: hard ? 2.4 : 1.4 });
    },
    // ปัดพอดี: แผ่นแตกพุ่งใส่คนตี + ดาวทองดวงใหญ่ · ทองใช้กับจังหวะนี้ทุกอาชีพ จำง่าย
    perfect(e, foe) {
      broken.set(e, core.clock() + BROKEN);
      drop(e, 0.03);
      const pal = PAL[kindOf(e)];
      const p = ahead(e, e.ry, 0.82);
      const y = chestY(e) + 0.1;
      const ry = foe ? Math.atan2(foe.pos.x - e.pos.x, foe.pos.z - e.pos.z) : e.ry;
      const dir = { x: Math.sin(ry), z: Math.cos(ry) };
      kit.burst(p.x, y, p.z, { pal: PAL.steel, size: 0.95, tint: PAL.steel.accent, life: 0.26 });
      for (const a of [0, Math.PI / 2]) kit.cut(p.x, y, p.z, { pal: PAL.steel, ry, a, len: 1.25, wide: 0.055, tint: PAL.steel.accent, life: 0.34 });
      kit.hoop(p.x, y, p.z, { pal: PAL.steel, ry, r: 1.05, style: STYLE.shock, width: 0.2, life: 0.32, tint: PAL.steel.accent });
      kit.shards(p.x, y, p.z, { pal, n: 16, speed: 3.6, dir, push: 8, size: 0.085, gold: 0.3 });
      kit.stars(e.pos.x, y, e.pos.z, { pal: PAL.steel, n: 6, r: 0.6, wait: 0.12 });
    },
    clear() {
      for (const map of [up, broken, ready]) map.clear(); // นาฬิกาเริ่มนับใหม่ เวลาเก่าใช้ไม่ได้แล้ว
    },
  };
}
