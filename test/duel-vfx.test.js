// ตัวคั่นระหว่างลานประลองกับเอฟเฟกต์ (public/duel-vfx.js): เรียกครบทุกท่า ไม่ค้าง และไม่ปนกับชุดเดิม
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { attackSpec, CHARGES, CLASS_CHARGE, PLUNGES, plungeWindup, SKILL_POOL, SKILLS, SKILLS_OFF } from '../public/arena-rules.js';
import { createDuelVfx } from '../public/duel-vfx.js';
import { VFX_KINDS } from '../public/vfx/index.js';

function setup() {
  const oldCalls = [];
  // ชุดเดิมวาดผ่าน sfx/fx เท่านั้น จับที่นี่จึงรู้ว่ามีใครเรียกมันบ้าง
  const spy = () => new Proxy({}, { get: (_, name) => (...a) => { oldCalls.push(name); return a; } });
  const shakes = [];
  let alive = true;
  const vfx = createDuelVfx({ scene: new Scene(), sfx: spy(), fx: spy(), env: { alive: () => alive, shake: (sec) => shakes.push(sec), calm: () => false } });
  return { vfx, oldCalls, shakes, leave: () => { alive = false; } };
}
const fighter = (kind) => ({ pos: new Vector3(), viewY: 0, ry: 0, av: { held: () => kind } });
const run = (vfx, sec, each) => {
  let most = 0;
  for (let t = 0; t < sec; t += 1 / 60) {
    each?.();
    vfx.update(1 / 60);
    most = Math.max(most, vfx.stats().pieces);
  }
  return most;
};

for (const kind of VFX_KINDS) test(`${kind}: ทุกท่าที่เกมมีขึ้นภาพชุดใหม่ ไม่เรียกชุดเดิม และหายหมด`, (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { vfx, oldCalls } = setup();
  vfx.warm();
  const e = fighter(kind);
  const play = (name, fn) => {
    fn();
    mock.timers.tick(3000);
    assert.ok(run(vfx, 5) > 0, `${name} ไม่มีภาพ`);
    assert.equal(vfx.stats().pieces, 0, `${name} ภาพค้าง`);
  };
  for (const step of [0, 1, 2]) play(`ตี ${step}`, () => vfx.swing(e, kind, attackSpec(kind, step), 0));
  const charge = CLASS_CHARGE[kind];
  play('ชาร์จ', () => {
    vfx.chargeStart(e, kind, 0xffffff);
    for (const k of [0, 0.5, 1, 1]) vfx.charging(e, k);
    vfx.chargeStop(e);
    vfx.charge(e, charge, CHARGES[charge].windup, 0);
  });
  for (const skill of Object.values(SKILL_POOL[kind]).flat()) {
    assert.ok(!SKILLS_OFF.includes(skill), `${skill} เป็นท่าที่พักไว้`);
    play(`สกิล ${skill}`, () => vfx.skill(e, skill, SKILLS[skill].windup ?? 0, 0, 500, { at: { x: 0, z: 2 }, spots: [{ x: 0, z: 2 }] }));
    play(`โดน ${skill}`, () => vfx.impact(e, { weapon: skill, dmg: 9, kx: 0, kz: 1 }, true));
  }
  if (PLUNGES[kind]) play('ดิ่ง', () => vfx.plunge(e, kind, PLUNGES[kind], 0, { x: 0, z: 1 }, plungeWindup()));
  play('โดนตี', () => vfx.impact(e, { weapon: kind, dmg: 9, kx: 0, kz: 1 }, true));
  play('กันได้', () => vfx.block(e, { kx: 0, kz: 1, plunge: true }));
  play('ปัดพอดี', () => vfx.perfect(e, fighter('sword')));
  play('พิษ', () => vfx.poison(e));
  play('กลิ้ง', () => vfx.roll(e, 0, 480));
  play('น็อก', () => vfx.ko(e, { weapon: kind, kx: 0, kz: 1 }));
  assert.deepEqual(oldCalls, []);
});

test('อาชีพที่พักไว้ยังใช้ภาพเดิม ไม่ใช่ไม่มีภาพ', (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { vfx, oldCalls } = setup();
  vfx.warm();
  vfx.swing(fighter('spear'), 'spear', attackSpec('spear', 0), 0);
  mock.timers.tick(2000);
  assert.ok(oldCalls.length > 0);
});

test('ลูกยิงจบแล้วไม่ค้าง · อุกกาบาตสั่นจอเฉพาะตอนยังอยู่ในลาน', () => {
  const { vfx, shakes, leave } = setup();
  vfx.warm();
  const fire = (kind, size) => {
    const s = { kind, size, pos: new Vector3(0, 1, 0), vx: 0, vz: 8, venom: kind === 'knife' };
    const view = vfx.shot(s);
    run(vfx, 0.4, () => { s.pos.z += 8 / 60; view.move(1 / 60); });
    view.end();
    run(vfx, 4);
    assert.equal(vfx.stats().pieces, 0, kind);
  };
  for (const kind of ['bow', 'staff', 'knife', 'riftwave']) fire(kind, 1);
  assert.deepEqual(shakes, []);
  fire('staff', 1.8);
  assert.equal(shakes.length, 1);
  leave();
  fire('staff', 1.8);
  assert.equal(shakes.length, 1);
});

test('การ์ดหายเมื่อคนออกจากลาน แตกหายชั่วครู่ตอนปัดพอดี แล้วกลับมาถ้ายังยกอยู่', () => {
  const { vfx } = setup();
  vfx.warm();
  const e = fighter('sword');
  const hold = () => vfx.guards([{ entry: e, on: true }]);
  run(vfx, 1, hold);
  assert.equal(vfx.stats().pieces, 1);
  vfx.guards([]);
  run(vfx, 0.5);
  assert.equal(vfx.stats().pieces, 0);
  run(vfx, 0.2, hold);
  vfx.perfect(e, null);
  run(vfx, 3, hold);
  assert.equal(vfx.stats().pieces, 1);
});

test('ช่วงสวนได้มีประกายแล้วจบตามเวลา · ล้างลานแล้วไม่ค้างไปแมตช์หน้า', () => {
  const { vfx } = setup();
  vfx.warm();
  const e = fighter('sword');
  const rest = () => vfx.guards([{ entry: e, on: false }]);
  run(vfx, 20, rest);
  vfx.riposte(e, 600);
  assert.ok(run(vfx, 0.4, rest) > 0);
  run(vfx, 1.5, rest);
  assert.equal(vfx.stats().pieces, 0);
  vfx.riposte(e, 600);
  vfx.clear();
  assert.equal(run(vfx, 1, rest), 0);
});

test('ก่อนเข้าลานเรียกล้างกับตั้งระดับภาพได้ · ระดับต่ำปล่อยเศษน้อยกว่า', () => {
  const pieces = (detail) => {
    const { vfx } = setup();
    vfx.clear();
    vfx.setDetail(detail);
    assert.equal(vfx.stats(), null);
    vfx.warm();
    vfx.impact(fighter('sword'), { weapon: 'hammer', kx: 0, kz: 1 }, true);
    return run(vfx, 1);
  };
  assert.ok(pieces(0.25) < pieces(1));
});
