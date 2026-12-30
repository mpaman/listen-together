// ท่าที่เพิ่มเข้าคลัง 2026-12-26: ดาเมจ จังหวะ และทางหลบของแต่ละท่า + สัญญาณเตือนต้องตรงกับที่ server ตัดสิน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createArena, joinQueue, setPose, stepDuel, useSkill } from '../server/duel.js';
import { CLASS_KINDS, COUNTDOWN_MS, GAUGE, loomLines, SKILL_POOL, SKILLS } from '../public/arena-rules.js';
import { skillOmens } from '../public/duel-omens.js';
import { createSkillDemo } from '../public/skill-preview/demo.js';
import { createCombatVfx } from '../public/vfx/index.js';

const TICK = 50;
function duel(key, gap) {
  const { cls, gauge } = SKILLS[key];
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, cls, gauge ? { v: key } : { q: key });
  joinQueue(arena, 'b', 'B', 0, 'hammer');
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  if (match.fighters.a.skills[gauge ? 'v' : 'q'] !== key) match.fighters.a.skills = { ...match.fighters.a.skills, [gauge ? 'v' : 'q']: key }; // ท่าที่พักไว้เลือกผ่านชุดสกิลไม่ได้
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  if (gauge) match.fighters.a.gauge = GAUGE.max;
  return { arena, match, t: COUNTDOWN_MS, a: match.fighters.a, b: match.fighters.b, slot: gauge ? 'v' : 'q' };
}
// ออกท่าแล้วเดินเวลา · hold = ยืนอยู่กับที่ทุก tick (ไม่ให้แรงดูด/กระเด็นพาออก)
function cast(key, gap, { ms = 4000, move } = {}) {
  const d = duel(key, gap);
  const res = useSkill(d.match, 'a', 0, d.t, d.slot);
  assert.ok(res, `${key} ออกท่าไม่ได้`);
  const hits = [];
  for (let now = d.t + TICK; now <= d.t + ms; now += TICK) {
    move?.(d, now - d.t);
    for (const e of stepDuel(d.arena, now)) if (e.type === 'hit' && e.target === 'b') hits.push({ ...e, at: now - d.t });
  }
  return { ...d, res, hits, total: hits.reduce((sum, e) => sum + e.dmg, 0) };
}
const still = (gap) => (d) => { d.b.pose = { ...d.b.pose, x: 0, y: 0, z: gap }; };

test('ท่าหลายจังหวะ: ยืนนิ่งโดนครบตามตัวเลข · ทีแรกไม่มาก่อนง้างครบ', () => {
  for (const [key, gap] of [['daybreak', 3], ['bloodweb', 3], ['nightline', 3], ['gravity', 3], ['skybeam', 5], ['riftcut', 5], ['firewheel', 1.6], ['eruption', 4], ['sandglass', 4], ['riftstep', 3], ['galepush', 3]]) {
    const s = SKILLS[key];
    const { hits, total } = cast(key, gap, { move: still(gap) });
    const spun = s.finish ? (s.ticks - 1) * s.dmg + s.finish.dmg : s.dmg;
    const want = s.hits ? s.hits.reduce((n, h) => n + h.dmg, 0) : spun;
    // ศรทะลวงแรงขึ้นตามระยะ พายุเพลิงร้อนขึ้นทุกที จึงได้มากกว่าตัวเลขฐาน (แต่มีเพดาน)
    const bonus = (s.far ? want * (s.far.mult - 1) : 0) + (s.heat ? s.ticks * s.heat.max : 0);
    assert.ok(total >= want - 2 && total <= want + bonus + 2, `${key} ได้ ${total} ควรได้ ${want}`);
    assert.ok(hits[0].at >= s.windup, key);
  }
});

test('ก้าวออกก่อนทีแรก = ไม่โดนเลย', () => {
  for (const [key, gap] of [['daybreak', 3], ['bloodweb', 3], ['nightline', 3], ['skybeam', 5], ['stormbird', 5], ['faultline', 3], ['eruption', 4], ['sandglass', 4], ['riftstep', 3], ['galepush', 3]]) {
    const { hits } = cast(key, gap, { move: (d, at) => { if (at > 200) d.b.pose = { ...d.b.pose, x: 6, y: 0, z: gap }; } });
    assert.equal(hits.length, 0, key);
  }
});

test('ร้อยเงา: ไปโผล่ปลายแนว · วิหควายุ: โดนได้สองขา · ดาราโคจร: ตีได้ระหว่างดาวหมุน', () => {
  const dash = cast('nightline', 3);
  assert.ok(dash.a.pose.z > 5 && dash.res.to.z > 5);
  // กลับคนละแนวกับขาไป ยืนใกล้คนยิงโดนทั้งสองขา
  assert.ok(cast('stormbird', 8.6, { move: still(8.6) }).hits.length >= 1);
  const star = cast('orbit', 1.5, { ms: 600 });
  assert.ok(star.a.readyAt <= star.t + 700, 'ดาวหมุนอยู่ต้องตีต่อได้');
});

test('แผ่นดินผุด: ลอย · กระโดดหลบได้', () => {
  assert.ok(cast('faultline', 3, { move: still(3) }).hits.some((h) => h.launch));
  assert.equal(cast('faultline', 3, { move: (d) => { d.b.pose = { ...d.b.pose, z: 3, y: 1 }; } }).hits.length, 0);
});

test('ทอชะตา: ทุกเส้นผ่านจุดที่เล็ง · ระหว่างเส้นมีช่องให้ยืน', () => {
  const s = SKILLS.loom;
  assert.equal(loomLines({ x: 0, z: 0 }, 0, s).length, s.strands);
  const { hits } = cast('loom', 5, { move: still(5) });
  assert.ok(hits.length >= 1 && hits.length <= s.strands + 1); // +1 = ตอนด้ายขาดพร้อมกัน
});

test('สัญญาณเตือนจบตรงเวลาที่ server ตัดสิน ทุกท่าที่มีเขตบนพื้น', () => {
  const at = { x: 0, z: 3 };
  for (const cls of CLASS_KINDS) {
    for (const key of Object.values(SKILL_POOL[cls]).flat()) {
      const s = SKILLS[key];
      const omens = skillOmens(s, { x: 0, z: 0 }, { windup: s.windup, ry: 0, at, points: [at, at], spots: [at, at], lines: [{ a: at, b: { x: 0, z: 8 } }] });
      const zoned = ['around', 'leap', 'line', 'burst', 'loom', 'strip', 'area', 'grab', 'ink', 'stars', 'inkring', 'pillar', 'seesaw', 'stillair', 'bloodtrail', 'blooddoll', 'timeloop', 'windstag'].includes(s.type);
      assert.equal(omens.length > 0, zoned, key);
      for (const o of omens) assert.ok(o.radius > 0 && (o.wait ?? 0) < o.ms && o.cls === cls, key);
      if (s.hits) assert.equal(omens[0].ms, s.windup + s.hits[0].at, key);
      if (key === 'seesaw') assert.equal(omens[0].ms, s.windup + s.warn);
      if (key === 'stillair') assert.equal(omens[0].ms, s.windup + s.readyMs + s.warn);
    }
  }
});

test('ตัวอย่างสกิล: เล่นจบเองทุกท่า ไม่เหลือภาพหรือค้อนค้าง', () => {
  const av = () => new Proxy({}, { get: (_, name) => (name === 'held' ? () => 'sword' : () => {}) });
  const actor = (z) => ({ pos: new Vector3(0, 0, z), ry: 0, viewY: 0, av: av(), motion: null });
  let thrown = 0;
  for (const cls of CLASS_KINDS) {
    for (const key of Object.values(SKILL_POOL[cls]).flat()) {
      const vfx = createCombatVfx(new Scene());
      const actors = [actor(0), actor(3)];
      const demo = createSkillDemo({ actors, vfx, feel: { stop() {}, shake() {} }, throwWeapon: () => { thrown += 1; return { place() {}, remove() { thrown -= 1; } }; } });
      actors[1].pos.z = demo.gap(key);
      const sec = demo.play(key);
      assert.ok(sec > 1 && sec < 8, `${key} ยาว ${sec}`);
      let most = 0;
      for (let t = 0; t < sec + 4; t += 1 / 60) {
        demo.tick(1 / 60);
        vfx.update(1 / 60);
        most = Math.max(most, vfx.stats().pieces);
      }
      assert.ok(most > 0, `${key} ไม่มีภาพ`);
      assert.equal(vfx.stats().pieces, 0, `${key} ภาพค้าง`);
      assert.equal(thrown, 0, `${key} ค้อนค้าง`);
      vfx.dispose();
    }
  }
});

test('โดนข้างหลัง: มีแต่ท่าแทงหลังที่แรงขึ้น · ขว้างค้อนกับวิหควายุไม่เอาเวลาขากลับมาคูณดาเมจ', () => {
  for (const [key, gap] of [['thrown', 3], ['stormbird', 5]]) {
    const { hits } = cast(key, gap, { move: (d) => { d.b.pose = { ...d.b.pose, x: 0, z: gap, ry: 0 }; } });
    assert.ok(hits.length > 0, key);
    for (const h of hits) assert.ok(h.dmg <= SKILLS[key].dmg && !h.backstab, `${key} ได้ ${h.dmg}`);
  }
});

test('ท่าธรรมดาที่ 4: ก้าวผ่ามิติทะลุตัวคู่และทิ้งรอย · พัดโลหิตยิ่งใกล้ยิ่งโดนหลายเล่ม · ลมผลักไกล · ทรายทำให้ช้า', () => {
  const step = cast('riftstep', 3);
  assert.ok(step.a.pose.z > 4, 'ต้องโผล่อีกฝั่งของคู่');
  assert.equal(step.match.field.rifts.length, 1);
  const near = cast('bloodfan', 1.6, { move: still(1.6) }).hits.length;
  const far = cast('bloodfan', 5.5, { move: still(5.5) }).hits.length;
  assert.ok(near >= 3 && near > far, `ใกล้ ${near} ไกล ${far}`);
  const { hits } = cast('galepush', 2.5, { move: still(2.5) });
  assert.ok(Math.hypot(hits[0].kx ?? 0, hits[0].kz ?? 0) > 0 && hits[0].knock > 2, JSON.stringify(hits[0]));
  assert.ok(cast('sandglass', 4, { move: still(4) }).hits[0].slow > 0);
});
