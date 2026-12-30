// คั่นกลางระหว่างกติกาในลาน (lounge-duel.js) กับเอฟเฟกต์ (vfx/) · ที่นี่ที่เดียวที่รู้ว่าอาชีพไหนใช้ภาพชุดไหน
// ห้าอาชีพที่เปิดใช้ = ชุดใหม่ · อาชีพที่พักไว้ (หอก โล่) ยังใช้ lounge-skillshow.js จนกว่าจะเปิดกลับมา
import { CHARGES, PLUNGE, SKILLS } from './arena-rules.js';
import { createSkillShow } from './lounge-skillshow.js';
import { createCombatVfx, ghostsFor, VFX_KINDS } from './vfx/index.js';
export { createStorm } from './vfx/storm.js'; // วงพายุของลานใหญ่

const isNew = (kind) => VFX_KINDS.includes(kind);
const REFLECT_MS = 80; // ปัดลูกยิงกลับ: ท่า slice ฟันถึงจุดนี้พอดี
// จอสั่นของท่าที่กระแทกพื้น (วินาที) · ค่าเดิมทุกตัว เอฟเฟกต์ใหม่ไม่ได้ทำให้สั่นแรงขึ้น
export { ridingPose } from './vfx/arts-set6-bow.js';
const SHAKE = { bloodtrail: 0.1, blooddoll: 0.15, seesaw: 0.2, windstag: 0.12, quake: 0.4, leap: 0.35, icegrip: 0.15, meteor: 0.3, plunge: 0.2, slam: 0.12, slamHeavy: 0.2, riftburst: 0.2, riftcut: 0.4, redmoon: 0.35, blackhole: 0.3, timestop: 0.45,
  daybreak: 0.45, nightline: 0.4, bloodweb: 0.15, faultline: 0.25, gravity: 0.55, firewheel: 0.35, skybeam: 0.45, loom: 0.3, riftstep: 0.12, eruption: 0.22, galepush: 0.18,
  sakura: 0.45, nightbeast: 0.5, winddragon: 0.45, voltleap: 0.35, thundergod: 0.55, stormpillar: 0.5 };
// ช่วงที่กระแทกของท่าใหม่ [รอกี่ ms, สั่นกี่วินาที] · รู้จังหวะจริงตอน server ส่งช่วงนั้นมา
const STEP_SHAKE = {
  'blooddoll.kick': () => [0, 0.16], 'seesaw.flip': () => [0, 0.22], 'windstag.gore': () => [0, 0.17],
  'timeloop.end': ev => [0, ev.reason === 'burst' ? 0.38 : 0.1], 'stillair.drop': () => [0, 0.07],
  'timedebt.transfer': () => [0, 0.06], 'bloodtrail.end': () => [0, 0.12],
  'inkline.burst': () => [0, 0.35], 'inkworld.open': () => [0, 0.15], 'rockwall.wall': () => [0, 0.2], 'shadowchain.hook': (ev) => [ev.ms, 0.15], 'huntmark.full': (ev) => [ev.ms, 0.3], 'starchess.piece': (ev) => [ev.ms, ev.last ? 0.5 : 0.25],
  'titanhand.grab': () => [SKILLS.titanhand.slamAt - SKILLS.titanhand.windup, 0.5], 'galepush.crash': () => [0, 0.2], 'inkring.cut': () => [0, 0.12], 'inkring.ringEnd': () => [180, 0.2], 'bloodmoon.harvest': (ev) => [ev.ms, 0.4], 'deathmark.pop': (ev) => [ev.ms, 0.45], 'hawk.dive': (ev) => [ev.ms, 0.14], 'timestop.undo': (ev) => [ev.boom, 0.5], 'rockwall.wallHit': () => [0, 0.12], 'leap.quake': () => [0, 0.2], 'voltleap.chase': (ev) => [ev.ms, 0.18], 'starfall.skyfire': (ev) => [ev.ms, 0.12],
};

const GHOST_CAP = 8; // ร่างเงาทั้งลานรวมกัน (2v2 นักฆ่าหลายคน = แบ่งกันคนละน้อยลง)

// env = { alive() ยังวาดลานอยู่ไหม, shake(sec), calm() ลดการเคลื่อนไหว, makeAvatar(look) สร้างโมเดลร่างเงา }
export function createDuelVfx({ scene, sfx, fx, env }) {
  const old = createSkillShow(sfx, fx, env);
  let vfx = null; // สร้างตอนเข้าลานครั้งแรก คนที่ไม่เคยประลองไม่ต้องจองหน่วยความจำ
  let detail = 1;
  const auras = new Map(); // คนที่กำลังชาร์จ → { kind, full, stop }
  const later = (ms, fn) => setTimeout(() => env.alive() && fn(), ms);

  function shake(ms, sec) {
    later(ms, () => env.shake(sec));
  }
  // ชาร์จของอาชีพที่พักไว้: วงเวทเดิมค่อย ๆ วาดตามแรงที่สะสม
  function oldAura(entry, hex) {
    const aura = { k: 0 };
    const rune = sfx.decal('rune', entry.pos.x, entry.pos.z, { hex, radius: 1.35, at: entry, hold: () => 0.04 + aura.k * 0.5 });
    return { set: (k) => { aura.k = k; }, stop: () => sfx.stop(rune) };
  }

  const api = {
    warm() {
      vfx ??= createCombatVfx(scene, { detail, calm: env.calm, makeAvatar: env.makeAvatar, light: Boolean(env.makeAvatar) });
      vfx.warm();
    },
    swing(entry, kind, spec, ry) {
      if (isNew(kind)) vfx.attack(entry, kind, spec, ry);
      else if (spec.type === 'melee') later(spec.windup, () => old.swing(entry, spec, kind, ry, spec.heavy, spec.step));
      if (spec.type === 'slam') shake(spec.windup, spec.heavy ? SHAKE.slamHeavy : SHAKE.slam);
    },
    plunge(entry, kind, p, ry, at, windup) {
      if (isNew(kind)) {
        vfx.plunge(entry, kind, p, ry, at, { hang: PLUNGE.hang, windup });
        shake(windup, SHAKE.plunge);
        return;
      }
      later(windup, () => {
        old.slam(at.x, at.z, p.radius, true);
        old.swing(entry, { anim: p.anim, range: p.radius, arc: 140 }, kind, ry, true);
      });
    },
    chargeStart(entry, kind, hex) {
      if (auras.has(entry)) return;
      if (isNew(kind)) vfx.chargeStart(entry, kind);
      auras.set(entry, { kind, hex, full: false, ...(isNew(kind) ? { set() {}, stop: () => vfx.chargeStop(entry) } : oldAura(entry, hex)) });
    },
    charging(entry, k) {
      const a = auras.get(entry);
      if (!a) return;
      a.set(k);
      const full = k >= 1 && !a.full;
      a.full ||= full;
      if (isNew(a.kind)) {
        vfx.charging(entry, a.kind, k);
        if (full) vfx.chargeFull(entry, a.kind);
        return;
      }
      old.chargingTick(entry, k, a.hex);
      if (full) old.chargeFull(entry, a.hex);
    },
    chargeStop(entry) {
      auras.get(entry)?.stop();
      auras.delete(entry);
    },
    charge(entry, key, windup, ry) {
      const c = { ...CHARGES[key], windup };
      if (!isNew(c.cls)) return old.charge(entry, key, c, windup, ry);
      vfx.charge(entry, key, c, ry);
      if (key === 'quake') shake(windup, SHAKE.quake);
    },
    skill(entry, key, windup, ry, ms, ex) {
      const s = { ...SKILLS[key], windup };
      if (!isNew(s.cls)) return old.skill(entry, key, s, windup, ry, ms, ex);
      vfx.skill(entry, key, s, ry, { ...ex, ms });
      if (s.finale) shake(ms, 0.5); // ดวงใหญ่ปิดท้าย
      if (!ex?.again && SHAKE[key]) shake(windup + (s.hits?.at(-1).at ?? 0), SHAKE[key]); // ท่าหลายจังหวะ สั่นตอนทีปิด
    },
    // ช่วงถัดไปของท่าตามที่ server ตัดสิน · ctx = คน จุด และเวลาในพิกัดฉาก
    art(key, step, ctx) {
      vfx.art(key, step, ctx);
      const [wait, sec] = STEP_SHAKE[`${key}.${step}`]?.(ctx) ?? [];
      if (sec) shake(wait, sec);
    },
    // คนในลานตอนนี้ [{ e, kind, look, keys }] → เตรียมร่างเงาเฉพาะคนที่ใส่ท่าร่างเงามา
    cast(list) {
      vfx?.warmRealms(list.flatMap((x) => x.keys));
      const doll = list.some(x => x.keys.includes('blooddoll'));
      const want = list.map((x) => ({ ...x, count: Math.max(doll ? 1 : 0, ghostsFor(x.keys)) })).filter((x) => x.count);
      const total = want.reduce((sum, x) => sum + x.count, 0);
      const share = Math.floor(GHOST_CAP / Math.max(1, want.length));
      vfx?.cast(total > GHOST_CAP ? want.map((x) => ({ ...x, count: Math.min(x.count, share) })) : want);
    },
    mood: () => vfx?.mood() ?? null,
    omen: (o) => vfx.omen(o),
    reach: { show: (plan, o) => vfx?.reach.show(plan, o), hide: () => vfx?.reach.hide() },
    mimic: (entry, o) => vfx.mimic(entry, o),
    rift: (o) => vfx.rift(o),
    storm: (o) => vfx.storm(o),
    warp: (entry, key, from, to) => vfx.warp(entry, key, from, to),
    // สวนกลับสำเร็จ · delay = อีกกี่ ms ดาบสวนถึงตัว
    parried: (entry, ry, delay) => vfx.parried(entry, ry, delay ?? REFLECT_MS),
    shot(s) {
      const view = vfx.shot(s);
      view.move(0);
      return {
        move: view.move,
        end() {
          view.end();
          if (s.kind === 'staff' && s.size > 1 && env.alive()) env.shake(SHAKE.meteor);
        },
      };
    },
    impact: (entry, ev, heavy) => vfx.impact(entry, ev, heavy),
    // โดนบล็อก: แขนรับแรงกระแทกไปพร้อมกับแผ่นการ์ด
    block(entry, ev) {
      vfx.block(entry, ev);
      entry.av.brace?.(1);
    },
    perfect(entry, foe) {
      vfx.perfect(entry, foe);
      entry.av.brace?.(0.5);
    },
    poison: (entry) => vfx.poison(entry),
    riposte: (entry, ms) => vfx?.riposte(entry, ms / 1000),
    roll: (entry, ry, ms) => vfx.roll(entry, ry, ms),
    ko: (entry, ev) => vfx.ko(entry, ev),
    guards: (list) => vfx.guards(list),
    update: (dt) => vfx.update(dt),
    clear() {
      for (const entry of [...auras.keys()]) api.chargeStop(entry);
      vfx?.clear();
    },
    setDetail(next) {
      detail = next;
      vfx?.setDetail(next);
    },
    stats: () => vfx?.stats() ?? null,
  };
  return api;
}
