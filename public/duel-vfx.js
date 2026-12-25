// คั่นกลางระหว่างกติกาในลาน (lounge-duel.js) กับเอฟเฟกต์ (vfx/) · ที่นี่ที่เดียวที่รู้ว่าอาชีพไหนใช้ภาพชุดไหน
// ห้าอาชีพที่เปิดใช้ = ชุดใหม่ · อาชีพที่พักไว้ (หอก โล่) ยังใช้ lounge-skillshow.js จนกว่าจะเปิดกลับมา
import { CHARGES, PLUNGE, SKILLS } from './arena-rules.js';
import { createSkillShow } from './lounge-skillshow.js';
import { createCombatVfx, VFX_KINDS } from './vfx/index.js';

const isNew = (kind) => VFX_KINDS.includes(kind);
const REFLECT_MS = 80; // ปัดลูกยิงกลับ: ท่า slice ฟันถึงจุดนี้พอดี
// จอสั่นของท่าที่กระแทกพื้น (วินาที) · ค่าเดิมทุกตัว เอฟเฟกต์ใหม่ไม่ได้ทำให้สั่นแรงขึ้น
const SHAKE = { quake: 0.4, leap: 0.35, icegrip: 0.15, meteor: 0.3, plunge: 0.2, slam: 0.12, slamHeavy: 0.2 };

// env = { alive() ยังวาดลานอยู่ไหม, shake(sec), calm() ลดการเคลื่อนไหว }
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
      vfx ??= createCombatVfx(scene, { detail, calm: env.calm });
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
      vfx.skill(entry, key, s, ry, { ms, at: ex.at });
      if (SHAKE[key]) shake(windup, SHAKE[key]);
    },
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
