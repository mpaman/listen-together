// เอฟเฟกต์ชุดที่ใช้ในเกมตอนนี้ เรียกด้วยลำดับและค่าเดียวกับ lounge-duel.js ไว้เทียบกับชุดใหม่
import * as THREE from 'three';
import { createSkillFx } from '/lounge-skillfx.js';
import { createSkillShow, SKILL_HEX } from '/lounge-skillshow.js';
import { createFx } from '/lounge-fx.js';
import { createGuardFx } from '/lounge-guardfx.js';
import { BODY_RADIUS, PLUNGE } from '/arena-rules.js';

const CLASS_HEX = { sword: 0xc0cbdc, hammer: 0xf97316 };

// ลูกธนูกับมีดในเกมเป็นฟังก์ชันภายใน lounge-duel.js ดึงมาใช้ไม่ได้ จึงปั้นขนาดเดียวกันไว้เทียบ
function buildShaft(kind) {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc0cbdc });
  const wood = new THREE.MeshLambertMaterial({ color: 0x8f563b });
  const add = (geo, mat, z) => {
    const m = new THREE.Mesh(geo.rotateX(Math.PI / 2), mat);
    m.position.z = z;
    g.add(m);
  };
  if (kind === 'knife') {
    add(new THREE.ConeGeometry(0.07, 0.42, 4), steel, 0.2);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), wood, -0.1);
  } else {
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), wood, 0);
    add(new THREE.ConeGeometry(0.045, 0.14, 8), steel, 0.38);
  }
  return g;
}

export function createOldSystem(scene, { clock, shake, calm }) {
  const sfx = createSkillFx(scene, { calm });
  const fx = createFx(scene);
  const guard = createGuardFx({ scene, fx, calm });
  const show = createSkillShow(sfx, fx, { alive: () => true, shake });
  const later = clock.after;
  const shots = new Set();
  const front = (e, d) => ({ x: e.pos.x + Math.sin(e.ry) * d, z: e.pos.z + Math.cos(e.ry) * d });
  const wrap = (fn) => (...args) => clock.run(() => fn(...args));

  const api = {
    attack(e, kind, spec, ry) {
      if (spec.type === 'slam') {
        const at = front(e, spec.range);
        later(spec.windup, () => show.slam(at.x, at.z, spec.radius, spec.heavy));
      } else if (spec.type === 'melee') later(spec.windup, () => show.swing(e, spec, kind, ry, spec.heavy, spec.step));
      else show.shootWindup(e, kind, spec.windup, ry);
    },
    chargeStart(e, kind) {
      sfx.decal('rune', e.pos.x, e.pos.z, { hex: SKILL_HEX[kind], radius: 1.3, life: 1.2, at: e, gain: 0.6 });
    },
    charging: (e, kind, k) => show.chargingTick(e, k, SKILL_HEX[kind]),
    chargeFull: (e, kind) => show.chargeFull(e, SKILL_HEX[kind]),
    charge: (e, key, c, ry) => show.charge(e, key, c, c.windup, ry),
    skill: (e, key, s, ry, ex) => show.skill(e, key, s, s.windup ?? 0, ry, ex?.ms, ex),
    plunge(e, kind, p, ry, at, windup) {
      const hex = CLASS_HEX[kind];
      later(PLUNGE.hang, () => {
        const dist = Math.hypot(at.x - e.pos.x, at.z - e.pos.z);
        if (dist > 0.2) sfx.beam(e.pos.x, e.viewY + 0.9, e.pos.z, Math.atan2(at.x - e.pos.x, at.z - e.pos.z), dist, { hex, width: 0.35, life: PLUNGE.fall / 1000 + 0.1 });
      });
      later(windup, () => {
        show.slam(at.x, at.z, p.radius, true);
        show.swing(e, { anim: p.anim, range: p.radius, arc: 140 }, kind, ry, true);
        fx.ring(at.x, 0.06, at.z, { hex: 0xfff1b0, radius: p.radius + BODY_RADIUS, life: 0.3 });
      });
    },
    shot(s) {
      const isFire = s.kind === 'staff';
      s.mesh = isFire ? sfx.flameOrb() : buildShaft(s.kind);
      s.mesh.scale.setScalar(s.size);
      s.mesh.rotation.y = Math.atan2(s.vx, s.vz);
      s.mesh.position.copy(s.pos);
      s.big = s.size > 1;
      scene.add(s.mesh);
      shots.add(s);
    },
    shotMove(s, dt, now) {
      s.mesh.position.copy(s.pos);
      if (s.kind === 'staff') for (const m of s.mesh.userData.mats) m.uniforms.uT.value = now / 1000;
      if (s.kind === 'knife') s.mesh.rotateX(dt * 22);
      show.shotTick(s, dt);
    },
    shotEnd(s) {
      s.mesh.position.copy(s.pos);
      scene.remove(s.mesh);
      sfx.disposeOrb(s.mesh);
      shots.delete(s);
      show.shotBurst(s);
    },
    hit(e, ev, heavy) {
      fx.puff(e.pos.x, e.viewY + 1, e.pos.z, { n: 6, spread: 2, up: 1.5, hex: 0xe43b44 });
      show.impact(e, ev, heavy);
    },
    block(e) {
      const p = front(e, 0.5);
      guard.ripple(e.id);
      fx.puff(p.x, e.viewY + 1.1, p.z, { n: 10, spread: 2.4, up: 1.2, hex: 0xc0cbdc });
      fx.spark(p.x, e.viewY + 1.1, p.z, { n: 16, speed: 7, hex: 0x9fdcff });
      fx.ring(p.x, e.viewY + 1.1, p.z, { hex: 0x9fdcff, radius: 0.7, life: 0.18 });
    },
    perfect(e, ev, foe) {
      const p = front(e, 0.5);
      guard.shatter(e.id);
      const d = Math.hypot(foe.pos.x - e.pos.x, foe.pos.z - e.pos.z) || 1;
      sfx.embers(p.x, e.viewY + 1.1, p.z, { n: 18, speed: 4, up: 1.2, hex: 0xffffff, hex2: 0x9fdcff, dir: { x: (foe.pos.x - e.pos.x) / d, z: (foe.pos.z - e.pos.z) / d }, push: 7, g: 8, life: 0.45 });
      fx.ring(p.x, e.viewY + 1.1, p.z, { hex: 0xffffff, radius: 1.4, life: 0.28 });
      fx.spark(p.x, e.viewY + 1.1, p.z, { n: 30, speed: 11, hex: 0xffffff, size: 1.3, life: 0.3 });
      fx.spark(p.x, e.viewY + 1.1, p.z, { n: 12, speed: 6, hex: 0x9fdcff });
      guard.gold(e.id, 800);
    },
    parried(e, ry, delay) {
      show.parried(e);
      later(delay, () => show.swing(e, { anim: 'slash', range: 2.5, arc: 150 }, 'sword', ry, true));
    },
    roll() {}, // ในเกมตอนนี้การกลิ้งไม่มีเอฟเฟกต์
    ko(e) {
      const { x, z } = e.pos;
      fx.puff(x, e.viewY + 0.4, z, { n: 26, spread: 4, up: 2.4, hex: 0xfeae34 });
      fx.puff(x, e.viewY + 0.1, z, { n: 14, spread: 3, up: 0.8, hex: 0xc0cbdc });
      fx.spark(x, e.viewY + 1, z, { n: 40, speed: 11, hex: 0xffd27a, size: 1.4, life: 0.35 });
      fx.rise(x, e.viewY + 0.3, z, { n: 24, radius: 0.4, up: 2.2, hex: 0xdfe8ff, life: 1.4 });
      fx.ring(x, e.viewY, z, { hex: 0xfeae34, radius: 3.2, life: 0.7 });
    },
    update(dt, now, actors, animDt) {
      guard.tick(dt, now, actors.map((a) => ({ id: a.id, entry: a, on: a.guard })));
      sfx.update(dt);
      fx.update(animDt);
    },
    clear() {
      for (const s of shots) {
        scene.remove(s.mesh);
        sfx.disposeOrb(s.mesh);
      }
      shots.clear();
      sfx.clear();
      guard.clear();
      fx.update(100); // ไม่มีคำสั่งล้างในไฟล์เดิม เดินเวลาให้เศษเก่าหมดอายุแทน
    },
  };
  return { ...Object.fromEntries(Object.entries(api).map(([k, fn]) => [k, wrap(fn)])), whiteFlash: true };
}
