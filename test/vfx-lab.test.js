// กันของที่เคยพังในเอฟเฟกต์สู้ชุดใหม่ (public/vfx) และหน้าแล็บ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { attackSpec, CHARGES, CLASS_CHARGE, SKILL_POOL, SKILLS } from '../public/arena-rules.js';
import { createCombatVfx } from '../public/vfx/index.js';
import { Group, Scene, Vector3 } from 'three';

const DIRS = ['../public/vfx/', '../tools/vfx-lab/'].map((d) => new URL(d, import.meta.url));
const files = DIRS.flatMap((dir) => readdirSync(dir).filter((f) => /\.(js|mjs|html|css)$/.test(f)).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));

test('shader ของเอฟเฟกต์ใหม่ไม่ใช้ pow() เลย · ฐานติดลบให้ค่า NaN แล้วแสงฟุ้งทำทั้งลานดำ', () => {
  const bad = files.filter(([, src]) => /(?<!Math\.)\bpow\(\s*[^)\s]/.test(src)).map(([f]) => f);
  assert.deepEqual(bad, []);
});
test('ไฟล์ไม่เกิน 400 บรรทัด และไม่มี emoji', () => {
  assert.deepEqual(files.filter(([, src]) => src.split('\n').length > 400).map(([f]) => f), []);
  assert.deepEqual(files.filter(([, src]) => /\p{Extended_Pictographic}/u.test(src)).map(([f]) => f), []);
});
test('เกมเรียกเอฟเฟกต์ผ่าน duel-vfx.js ที่เดียว · กันภาพเดิมกับใหม่ซ้อนกัน', () => {
  const dir = new URL('../public/', import.meta.url);
  // ยกเว้น lens/dim: ปรับสีทั้งจอ ไม่ได้วาดท่า ลานจึงเรียกตรงได้ · rock-geo = รูปทรงก้อนหินล้วน ๆ
  const users = readdirSync(dir).filter((f) => f.endsWith('.js') && /\/vfx\/(?!lens|dim|rock-geo)/.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(users, ['duel-vfx.js']);
  const duel = readFileSync(new URL('lounge-duel.js', dir), 'utf8');
  assert.doesNotMatch(duel, /lounge-(skillshow|guardfx)/);
});

const fighter = (kind, x = 0) => ({ pos: new Vector3(x, 0, 0), viewY: 0, ry: 0, av: { held: () => kind } });
const run = (vfx, sec) => {
  for (let t = 0; t < sec; t += 1 / 60) vfx.update(1 / 60);
};
for (const kind of ['sword', 'dagger', 'hammer', 'bow', 'staff']) {
  test(`${kind}: ทุกท่าเล่นจบแล้วไม่มีชิ้นภาพค้าง`, () => {
    const vfx = createCombatVfx(new Scene());
    const e = fighter(kind);
    const foe = fighter('sword', 1);
    const seen = [];
    const play = (fn, sec = 6) => {
      fn();
      let most = 0;
      for (let t = 0; t < sec; t += 1 / 60) {
        vfx.update(1 / 60);
        most = Math.max(most, vfx.stats().pieces);
      }
      seen.push(most);
      assert.equal(vfx.stats().pieces, 0);
    };
    for (const step of [0, 1, 2]) play(() => vfx.attack(e, kind, attackSpec(kind, step), 0));
    play(() => {
      vfx.chargeStart(e, kind);
      for (let k = 0; k < 1; k += 0.1) vfx.charging(e, kind, k);
      vfx.chargeFull(e, kind);
      vfx.charge(e, CLASS_CHARGE[kind], CHARGES[CLASS_CHARGE[kind]], 0);
    });
    for (const key of Object.values(SKILL_POOL[kind]).flat()) {
      const s = SKILLS[key];
      const ms = (s.windup ?? s.window) + (s.hits?.at(-1).at ?? 0);
      play(() => vfx.skill(e, key, s, 0, { ms, at: { x: 0, z: 3 }, spots: [{ x: 0, z: 3 }, { x: 1, z: 3 }, { x: 2, z: 3 }], reach: s.reach }));
    }
    play(() => vfx.impact(foe, { weapon: kind, dmg: 10, kx: 0, kz: 1 }, true));
    play(() => vfx.ko(foe, { weapon: kind, kx: 0, kz: 1 }));
    play(() => vfx.roll(e, 0, 450));
    assert.ok(seen.every((n) => n > 0 && n <= 900), `ชิ้นภาพต่อท่า ${seen}`);
    vfx.dispose();
  });
}
test('การ์ดค้างตลอดที่ยก แล้วหายเมื่อปล่อย · clear() ล้างของที่นัดเวลาไว้ด้วย', () => {
  const vfx = createCombatVfx(new Scene());
  const e = fighter('staff');
  vfx.guards([{ entry: e, on: true }]);
  run(vfx, 4);
  assert.equal(vfx.stats().pieces, 1);
  vfx.guards([{ entry: e, on: false }]);
  run(vfx, 0.5);
  assert.equal(vfx.stats().pieces, 0);
  vfx.attack(e, 'staff', attackSpec('staff', 0), 0);
  vfx.clear();
  run(vfx, 1);
  assert.equal(vfx.stats().pieces, 0);
});
test('สัญญาณเตือน: ขึ้นทันที อยู่จนถึงตอนโดน แล้วหาย · ตรงเวลาแม้ภาพกำลังค้าง · ยกเลิกได้', () => {
  const vfx = createCombatVfx(new Scene());
  vfx.omen({ x: 0, z: 0, radius: 2, ms: 1000, cls: 'hammer' });
  vfx.omen({ x: 0, z: 0, radius: 1, ms: 1000, cls: 'sword', strip: { ry: 0, length: 15 } });
  run(vfx, 0.9);
  assert.equal(vfx.stats().pieces, 2);
  vfx.impact(fighter('sword', 3), { weapon: 'sword', dmg: 30, kx: 0, kz: 1 }, true); // ภาพค้าง
  run(vfx, 0.2);
  const draws = vfx.stats().pieces;
  vfx.omen({ x: 0, z: 0, radius: 2, ms: 1000, cls: 'staff' }).end();
  vfx.omen({ x: 0, z: 0, radius: 2, ms: 2000, cls: 'staff', wait: 1000 }).end();
  run(vfx, 5);
  assert.ok(draws > 0);
  assert.equal(vfx.stats().pieces, 0);
});
test('รอยแยกค้างตามเวลาที่ server บอก · ถูกใช้ไปแล้วหายทันที · พายุ/ย้ายที่จบเอง', () => {
  const vfx = createCombatVfx(new Scene());
  const one = vfx.rift({ x: 0, z: 0, ms: 10000 });
  vfx.rift({ x: 1, z: 0, ms: 10000 });
  run(vfx, 5);
  assert.equal(vfx.stats().pieces, 4);
  one.end();
  run(vfx, 1);
  assert.equal(vfx.stats().pieces, 2);
  run(vfx, 5);
  assert.equal(vfx.stats().pieces, 0);
  vfx.storm({ x: 0, z: 0, radius: 2.4, ms: 1200 });
  for (const key of ['rewind', 'redmoon']) vfx.warp(fighter('staff'), key, { x: 0, z: 0 }, { x: 3, z: 3 });
  run(vfx, 0.2);
  assert.ok(vfx.stats().pieces > 0);
  run(vfx, 5);
  assert.equal(vfx.stats().pieces, 0);
});
test('dispose() คืนทุกอย่างออกจากฉาก', () => {
  const scene = new Scene();
  scene.add(new Group());
  createCombatVfx(scene).dispose();
  assert.equal(scene.children.length, 1);
});
