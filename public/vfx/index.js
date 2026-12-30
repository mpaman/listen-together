// เอฟเฟกต์ตอนสู้ของห้าอาชีพ · เกมเรียกผ่าน duel-vfx.js · เรียกตอนเริ่มท่า แล้วจัดจังหวะถึงจุดโดนเองจาก windup ของ arena-rules.js
// entry = { pos, viewY, ry, av } โครงเดียวกับที่ lounge-duel.js ใช้อยู่
import './shapes.js'; // เติมรูปทรงของท่าใหม่ก่อนตัววาดเตรียมวัสดุ
import './shapes-ground.js';
import './shapes-ink.js';
import { createArtFx } from './art-fx.js';
import { createArts } from './arts.js';
import { createBow } from './bow.js';
import { createVfxCore } from './core.js';
import { createDagger } from './dagger.js';
import { createGuard } from './guard.js';
import { createHammer } from './hammer.js';
import { createKit } from './kit.js';
import { createReachView } from './reach.js';
import { createRealmCues } from './realm-cues.js';
import { createShared } from './shared.js';
import { createVfxStage } from './stage.js';
import { createStaff } from './staff.js';
import { createSword } from './sword.js';

const OWNER = { thrust: 'sword', backstab: 'dagger', quake: 'hammer', snipe: 'bow', meteor: 'staff', parry: 'sword', storm: 'sword', venom: 'dagger', knife: 'dagger', leap: 'hammer', whirl: 'hammer', trap: 'bow', volley: 'bow', icegrip: 'staff', frost: 'staff' };
export const VFX_KINDS = ['sword', 'dagger', 'hammer', 'bow', 'staff'];
// ท่าที่ใช้ร่างเงา ต้องเตรียมโมเดลไว้กี่ตัว
import { createSix } from './arts-set6.js';
const GHOSTS = { blooddoll: 1, timeloop: 1, shadow: 2, redmoon: 4, nightline: 4, rewind: 1, riftstep: 2, deathmark: 4 };
// เงาที่ปล่อยไว้ยังยืนอยู่ตอนตราแตก จึงต้องมีร่างพอสำหรับทั้งสองท่า
export const ghostsFor = (keys) => keys.reduce((n, key) => Math.max(n, GHOSTS[key] ?? 0), 0) + (keys.includes('shadow') && keys.includes('deathmark') ? 1 : 0);
const SHOT_OWNER = { bow: 'bow', staff: 'staff', knife: 'dagger' };

export function createCombatVfx(scene, options = {}) {
  const core = createVfxCore(scene, options);
  const kit = createKit(core);
  const classes = { sword: createSword(core, kit), dagger: createDagger(core, kit), hammer: createHammer(core, kit), bow: createBow(core, kit), staff: createStaff(core, kit) };
  const shared = createShared(core, kit, classes, (...a) => arts.impact(...a));
  const guard = createGuard(core, kit);
  const stage = createVfxStage(scene, core, options);
  const artFx = createArtFx(scene, core, kit, stage);
  const arts = createArts(artFx, core, stage, kit);
  const reach = createReachView(scene);
  const cues = createRealmCues(stage.realms);
  const six = createSix(scene, core, stage);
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
    skill(e, key, s, ry, ex) {
      cues.skill(e, key, s, ry, ex);
      (arts.skill[key] ?? classes[OWNER[key]]?.skill[key])?.(e, s, ry, ex);
    },
    // ช่วงถัดไปของท่าที่ server ตัดสินแล้ว (ดู arts-wonders-*.js กับ arts-boost-2.js)
    art(key, step, ctx) {
      six.receive(key, step, ctx);
      cues.art(key, step, ctx?.e);
      return arts.art(key, step, ctx);
    },
    // เตรียมฉากของไม้ตายที่คนในลานใส่มา
    warmRealms(keys) { six.warm(keys); stage.realms.warm(keys); },
    // สัญญาณเตือนบนพื้น { x, z, radius, ms, cls, wait?, strip? { ry, length } } · คืน { end() }
    omen: arts.omen,
    // เขตของท่าตอนกดปุ่มค้าง { show(plan, o), hide() }
    reach,
    mimic: arts.mimic,
    rift: arts.rift,
    storm: arts.storm,
    warp: arts.warp,
    parried: arts.parried,
    // ร่างเงาของคนในลาน [{ e, kind, look, count }] เรียกตอนเข้าลาน/เปลี่ยนอาชีพ
    cast: stage.cast,
    castReady: stage.ready,
    // ฉากควรมืด/ซีด/เหลื่อมแค่ไหนในเฟรมนี้ (ดู lens.js)
    mood: stage.mood,
    // แยกตอนพุ่งลงกับตอนถึงพื้น ให้ตรงกับช่วงค้างกลางอากาศ (hang) ของเกม
    plunge(e, kind, p, ry, land, { hang, windup }) {
      core.after(hang / 1000, () => classes[kind]?.plungeFall?.(e, ry, land, e.viewY));
      core.after(windup / 1000, () => classes[kind]?.plungeLand?.(e, ry, land, p));
    },
    // s = { kind, size, pos, vx, vz, venom } · คืน { move(dt), end() } เรียก move ทุกเฟรมหลังขยับ s.pos
    shot: (s) => (arts.shot[s.kind]?.(s) ?? classes[SHOT_OWNER[s.kind]].shot(s)),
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
    update(dt) {
      core.update(dt);
      artFx.update();
      six.update();
      stage.update(dt);
      reach.tick();
    },
    clear() {
      reach.hide();
      for (const a of auras.values()) a.end();
      auras.clear();
      guard.clear();
      core.clear();
      artFx.clear();
      arts.clear();
      six.clear();
      stage.clear();
    },
    warm() {
      core.warm();
      artFx.warm();
      stage.warm();
    },
    setDetail: core.setDetail,
    stats() {
      const { pieces, draws } = core.stats();
      return { realms: stage.realms.alive(), pieces: pieces + artFx.alive() + stage.models.alive() + six.alive(), draws: draws + artFx.draws() };
    },
    dispose() {
      reach.dispose();
      six.dispose();
      stage.dispose();
      artFx.dispose();
      core.dispose();
    },
  };
}
