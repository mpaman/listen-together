// จัดสกิลเอง: คลังอาชีพละ 5 ท่า วางลงช่อง Q R V จำในเครื่อง และ server ใช้ชุดที่ตรวจแล้วเท่านั้น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { acceptChallenge, createArena, createMatch, joinQueue, publicMatch, sendChallenge, setPracticeWeapon, stepDuel, useSkill } from '../server/duel.js';
import { cleanPrefs } from '../server/library.js';
import { CLASS_KINDS, cleanSkills, COUNTDOWN_MS, GAUGE, placeSkill, poolFor, poolTiles, sameSkill, SKILL_FORMS, SKILL_POOL, SKILLS, SKILLS_OFF, SLOTS, skillAt, skillOf, slotOf } from '../public/arena-rules.js';
import { formatSkills, parseSkills, readSkills, saveSkills, SKILLS_KEY } from '../public/duel-loadout.js';
import { SKILL_LINES, classRows } from '../public/duel-text.js';

const all = (cls) => Object.values(SKILL_POOL[cls]).flat();
const memory = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};

test('ทุกอาชีพมีธรรมดา 5 ไม้ตาย 3 (นักธนูมีท่าเสริมพลังเพิ่มอีก 1 · นับสกิลหลายรูปแบบเป็นหนึ่ง) · มีรูป คำบอก และป้ายครบ', () => {
  for (const cls of CLASS_KINDS) {
    const { skill, ult } = SKILL_POOL[cls];
    assert.deepEqual([poolTiles(skill).length, poolTiles(ult).length], [cls === 'bow' ? 6 : 5, cls === 'sword' ? 4 : 3], cls);
    for (const key of all(cls)) {
      assert.equal(SKILLS[key].cls, cls, key);
      assert.equal(Boolean(SKILLS[key].gauge), ult.includes(key), key);
      assert.ok(!SKILLS_OFF.includes(key), key);
      assert.ok(existsSync(new URL(`../public/img/skills/${key}.webp`, import.meta.url)), `ไม่มีรูป ${key}`);
      assert.ok(SKILL_LINES[key] && SKILL_LINES[key].length <= 28, key);
    }
  }
});

test('ชุดจากหน้าเว็บ: ท่าผิดอาชีพ ผิดช่อง หรือใส่ซ้ำ ถูกแทนด้วยท่าที่ใช้ได้', () => {
  assert.deepEqual(cleanSkills('sword', { q: 'parry', r: 'riftwave', v: 'daybreak' }), { q: 'parry', r: 'riftwave', v: 'daybreak' });
  for (const raw of [undefined, null, 7, 'x', {}, { q: 'blackhole', r: 'riftcut', v: 'parry' }, { q: 'parry', r: 'parry', v: 'parry' }, { q: ['parry'], r: {} }]) {
    const got = cleanSkills('sword', raw);
    assert.notEqual(got.q, got.r);
    for (const slot of SLOTS) assert.ok(poolFor('sword', slot).includes(got[slot]), JSON.stringify(raw));
  }
});

test('วางสกิล: ท่าที่อยู่อีกช่องสลับที่กัน · ไม้ตายลง Q/R ไม่ได้', () => {
  const base = cleanSkills('bow');
  assert.deepEqual(placeSkill('bow', base, 'q', base.r), { q: base.r, r: base.q, v: base.v });
  assert.equal(placeSkill('bow', base, 'q', 'volley').q, 'volley');
  assert.deepEqual(placeSkill('bow', base, 'q', 'hawk'), base);
  assert.equal(placeSkill('bow', base, 'v', 'hawk').v, 'hawk');
});

test('จำชุดแยกตามอาชีพ · ชุดยาวสุดของทุกอาชีพยังไม่เกินที่บัญชีเก็บได้', () => {
  const store = memory();
  const longest = (list) => [...list].sort((a, b) => b.length - a.length);
  for (const cls of CLASS_KINDS) {
    const [q, r] = longest(SKILL_POOL[cls].skill);
    assert.ok(saveSkills(cls, { q, r, v: longest(SKILL_POOL[cls].ult)[0] }, store));
  }
  assert.equal(readSkills('sword', store).r, longest(SKILL_POOL.sword.skill)[1]);
  const text = store.getItem(SKILLS_KEY);
  assert.equal(formatSkills(parseSkills(text)), text);
  assert.equal(cleanPrefs({ [SKILLS_KEY]: text })[SKILLS_KEY], text);
  assert.equal(readSkills('sword', { getItem: () => { throw new Error('ปิดที่เก็บ'); } }), undefined);
  for (const bad of ['', ':::;;', 'sword', 'sword:,,', null]) assert.ok(cleanSkills('sword', parseSkills(bad).sword).q);
});

test('server ใช้ชุดที่เลือก และบอกอีกฝ่ายว่าใส่อะไรมา', () => {
  const arena = createArena({ map: 'stone' });
  joinQueue(arena, 'a', 'A', 0, 'sword', { q: 'parry', r: 'riftwave', v: 'daybreak' });
  joinQueue(arena, 'b', 'B', 0, 'bow', { q: 'ไม่มีท่านี้' });
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  const { a, b } = match.fighters;
  assert.deepEqual(a.skills, { q: 'parry', r: 'riftwave', v: 'daybreak' });
  assert.equal(skillOf(b, 'q'), skillAt('bow', 'q'));
  assert.equal(slotOf(a, 'riftwave'), 'r');
  assert.equal(slotOf(a, 'riftburst'), null);
  const shown = publicMatch(match, COUNTDOWN_MS).fighters;
  assert.deepEqual((Array.isArray(shown) ? shown.find((f) => f.id === 'a') : shown.a).skills, a.skills);
  assert.equal(useSkill(match, 'a', 0, COUNTDOWN_MS + 50, 'r').skill, 'riftwave');
  a.gauge = GAUGE.max;
  assert.equal(useSkill(match, 'a', 0, COUNTDOWN_MS + 3000, 'v').skill, 'daybreak');
});

test('ท้ากันก็ใช้ชุดที่เลือกของทั้งคู่', () => {
  const room = createArena({ map: 'stone' });
  sendChallenge(room, { id: 'a', name: 'เอ', cls: 'hammer', skills: { q: 'faultline', r: 'thrown', v: 'stormpillar' } }, 'b', 0);
  const { match } = acceptChallenge(room, { id: 'b', name: 'บี', cls: 'staff', skills: { q: 'orbit', r: 'rewind', v: 'loom' } }, 'a', 10);
  assert.equal(match.fighters.a.skills.v, 'stormpillar');
  assert.equal(match.fighters.b.skills.q, 'orbit');
});

test('คำสอนปุ่มตรงกับท่าที่ใส่จริง', () => {
  const rows = classRows('staff', { hit: 'คลิก', q: 'Q', r: 'R', v: 'V' }, { q: 'orbit', r: 'blackhole', v: 'loom' });
  assert.deepEqual(rows.slice(-3), [['Q', SKILL_LINES.orbit], ['R', SKILL_LINES.blackhole], ['V', SKILL_LINES.loom]]);
});

test('ลานทดลอง: ใส่ได้ทุกท่าในคลังโดยไม่ต้องออก · ใส่แล้วกดได้ทันที คูลดาวน์เริ่มใหม่ · สู้จริงเปลี่ยนกลางแมตช์ไม่ได้', () => {
  const arena = createArena({ map: 'stone' });
  const match = createMatch(arena, [{ id: 'a', name: 'A', cls: 'sword' }, { id: 'npc:B', name: 'B', cls: 'sword' }], 0, { practice: true });
  stepDuel(arena, COUNTDOWN_MS);
  let now = COUNTDOWN_MS;
  for (const cls of CLASS_KINDS) {
    for (const key of all(cls)) {
      now += 9000;
      stepDuel(arena, now);
      const f = match.fighters.a;
      const slot = SKILLS[key].gauge ? 'v' : 'q';
      assert.deepEqual(setPracticeWeapon(match, 'a', cls, now, placeSkill(cls, cleanSkills(cls), slot, key)), { weapon: cls }, key);
      assert.equal(skillOf(f, slot), key);
      if (key === 'riftburst') continue; // ต้องมีรอยแยกก่อน
      Object.assign(match.fighters['npc:B'].pose, { x: 0, z: match.fighters.a.pose.z + 3 }); // ตราประหารต้องมีคู่อยู่ในระยะ
      assert.equal(useSkill(match, 'a', 0, now + 300, slot)?.skill, key, key);
    }
  }
  const real = createMatch(createArena({ map: 'stone' }), [{ id: 'a', name: 'A', cls: 'sword' }, { id: 'b', name: 'B', cls: 'sword' }], 0);
  assert.equal(setPracticeWeapon(real, 'a', 'sword', 99999, { q: 'riftstep' }), null);
});

test('สกิลหลายรูปแบบ: ใส่สองช่องพร้อมกันไม่ได้ · เปลี่ยนรูปแบบอยู่ช่องเดิม · ชุดที่จำท่าที่พักไว้ได้ท่าอื่นแทน', () => {
  for (const { keys, labels, name } of SKILL_FORMS) {
    const { cls } = SKILLS[keys[0]];
    assert.ok(name && labels.length === keys.length && keys.every((key) => SKILLS[key].cls === cls), name);
    const both = cleanSkills(cls, { q: keys[0], r: keys[1] });
    assert.equal(both.q, keys[0]);
    assert.ok(!sameSkill(both.q, both.r));
    assert.ok(!sameSkill(cleanSkills(cls).q, cleanSkills(cls).r), 'ชุดเริ่มต้นก็ห้ามซ้ำ');
    assert.deepEqual(placeSkill(cls, both, 'q', keys[1]), { ...both, q: keys[1] });
    const moved = placeSkill(cls, both, 'r', keys[1]);
    assert.deepEqual([moved.q, moved.r], [both.r, keys[1]]);
  }
  assert.equal(cleanSkills('hammer', { v: 'firewheel' }).v, SKILL_POOL.hammer.ult[0]);
  assert.equal(cleanSkills('bow', { v: 'starfall' }).v, SKILL_POOL.bow.ult[0]);
});
