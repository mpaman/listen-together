// เอฟเฟกต์ตอนสู้ของห้าอาชีพ · เกมเรียกผ่าน duel-vfx.js · เรียกตอนเริ่มท่า แล้วจัดจังหวะถึงจุดโดนเองจาก windup ของ arena-rules.js
// entry = { pos, viewY, ry, av } โครงเดียวกับที่ lounge-duel.js ใช้อยู่
import { createBow } from './bow.js';
import { createVfxCore } from './core.js';
import { createDagger } from './dagger.js';
import { createGuard } from './guard.js';
import { createHammer } from './hammer.js';
import { createKit } from './kit.js';
import { createShared } from './shared.js';
import { createStaff } from './staff.js';
import { createSword } from './sword.js';

const OWNER = { thrust: 'sword', backstab: 'dagger', quake: 'hammer', snipe: 'bow', meteor: 'staff', parry: 'sword', storm: 'sword', venom: 'dagger', knife: 'dagger', leap: 'hammer', whirl: 'hammer', trap: 'bow', volley: 'bow', icegrip: 'staff', frost: 'staff' };
export const VFX_KINDS = ['sword', 'dagger', 'hammer', 'bow', 'staff'];
const SHOT_OWNER = { bow: 'bow', staff: 'staff', knife: 'dagger' };

export function createCombatVfx(scene, options = {}) {
  const core = createVfxCore(scene, options);
  const kit = createKit(core);
  const classes = { sword: createSword(core, kit), dagger: createDagger(core, kit), hammer: createHammer(core, kit), bow: createBow(core, kit), staff: createStaff(core, kit) };
  const shared = createShared(core, kit, classes);
  const guard = createGuard(core, kit);
  const auras = new Map(); // คนที่กำลังชาร์จ → ของที่เกาะใต้เท้า

  function chargeStop(e) {
    auras.get(e)?.end();
    auras.delete(e);
  }
  return {
    attack: (e, kind, spec, ry) => classes[kind]?.attack(e, spec, ry),
    chargeStart(e, kind) {
      chargeStop(e);
      auras.set(e, classes[kind]?.chargeStart?.(e) ?? { move() {}, end() {} });
    },
    charging(e, kind, k) {
      auras.get(e)?.move();
      classes[kind]?.charging(e, k);
    },
    chargeFull: (e, kind) => classes[kind]?.chargeFull(e),
    chargeStop,
    charge(e, key, c, ry) {
      chargeStop(e);
      classes[OWNER[key]]?.charge[key](e, c, ry);
    },
    skill: (e, key, s, ry, ex) => classes[OWNER[key]]?.skill[key](e, s, ry, ex),
    parried: (e, ry, delay) => classes.sword.parried(e, ry, delay),
    // แยกตอนพุ่งลงกับตอนถึงพื้น ให้ตรงกับช่วงค้างกลางอากาศ (hang) ของเกม
    plunge(e, kind, p, ry, land, { hang, windup }) {
      core.after(hang / 1000, () => classes[kind]?.plungeFall?.(e, ry, land, e.viewY));
      core.after(windup / 1000, () => classes[kind]?.plungeLand?.(e, ry, land, p));
    },
    // s = { kind, size, pos, vx, vz, venom } · คืน { move(dt), end() } เรียก move ทุกเฟรมหลังขยับ s.pos
    shot: (s) => classes[SHOT_OWNER[s.kind]].shot(s),
    impact(e, ev, heavy) {
      shared.impact(e, ev, heavy);
      core.hold(heavy ? 0.1 : 0.04);
    },
    block: (e, ev) => guard.block(e, { x: ev.kx ?? 0, z: ev.kz ?? 0 }, ev.plunge),
    perfect(e, foe) {
      guard.perfect(e, foe);
      core.hold(0.1);
    },
    // ช่วงสวนได้หลังบล็อก: การ์ดเป็นสีทองกับประกายที่มือ · sec 0 = ใช้สิทธิ์ไปแล้ว
    riposte: guard.riposte,
    poison: classes.dagger.poisonTick,
    roll: shared.roll,
    ko(e, ev) {
      shared.ko(e, ev);
      core.hold(0.16);
    },
    guards: guard.tick,
    update: core.update,
    clear() {
      for (const a of auras.values()) a.end();
      auras.clear();
      guard.clear();
      core.clear();
    },
    warm: core.warm,
    setDetail: core.setDetail,
    stats: core.stats,
    dispose: core.dispose,
  };
}
