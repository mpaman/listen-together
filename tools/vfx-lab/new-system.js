// ต่อเอฟเฟกต์ชุดใหม่เข้ากับบทในแล็บ · ลำดับการเรียกตรงนี้คือแบบเดียวกับที่ duel-vfx.js เรียกในเกม
import { createCombatVfx } from '/vfx/index.js';
import { PLUNGE } from '/arena-rules.js';

export function createNewSystem(scene, { calm }) {
  const vfx = createCombatVfx(scene, { calm, detail: new URLSearchParams(location.search).has('lite') ? 0.4 : 1 });
  vfx.warm();
  const api = {
    attack: vfx.attack,
    chargeStart: vfx.chargeStart,
    charging: vfx.charging,
    chargeFull: vfx.chargeFull,
    charge: vfx.charge,
    skill: vfx.skill,
    omen: vfx.omen,
    plunge: (e, kind, p, ry, at, windup) => vfx.plunge(e, kind, p, ry, at, { hang: PLUNGE.hang, windup }),
    shot(s) {
      s.view = vfx.shot(s);
      s.view.move(0);
    },
    shotMove: (s, dt) => s.view.move(dt),
    shotEnd: (s) => s.view.end(),
    hit: vfx.impact,
    block: vfx.block,
    perfect: (e, ev, foe) => vfx.perfect(e, foe),
    parried: vfx.parried,
    roll: vfx.roll,
    ko: vfx.ko,
    update(dt, now, actors) {
      vfx.guards(actors.map((a) => ({ entry: a, on: a.guard })));
      vfx.update(dt);
    },
    clear: vfx.clear,
    stats: vfx.stats,
  };
  return api;
}
