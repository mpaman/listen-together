import assert from 'node:assert/strict';
import test from 'node:test';
import { CLASS_KINDS, SKILLS, SLOTS, skillAt, slotsOf } from '../public/arena-rules.js';
import { CLASS_LINES, classRows, hitLabel, missTipForHit, MISS_TIPS, resetTips, shouldTip, skillChips, TIP_TIMES } from '../public/duel-text.js';

const memory = (data = {}) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } });

test('ทุกอาชีพมีคำแนะนำสั้นครบทุกปุ่มที่มีจริง', () => {
  for (const kind of CLASS_KINDS) {
    const rows = classRows(kind, { hit: 'คลิก', q: 'Q', r: 'R', v: 'V' });
    assert.deepEqual(rows.map((r) => r[0]), ['คลิก', 'ค้าง', ...slotsOf(kind).map((slot) => slot.toUpperCase())], kind);
    for (const [, text] of rows) assert.ok(text && text.length <= 28, `${kind}: "${text}" ยาวไป`);
  }
  assert.deepEqual(classRows('ไม่มี', { hit: 'a', skill: 'b' }), []);
});

test('ป้ายสกิลตรงกับตัวเลขในกติกา', () => {
  for (const key of CLASS_KINDS.flatMap((kind) => SLOTS.map((slot) => skillAt(kind, slot))).filter(Boolean)) {
    const chips = skillChips(key);
    const dmg = SKILLS[key].dmg ?? SKILLS[key].counter;
    if (dmg) assert.equal(chips[0].text, `${dmg} ดาเมจ`, key);
    assert.ok(chips.length > 0, key);
    for (const c of chips.filter((x) => x.kind)) assert.equal(c.text, `${SKILLS[key][c.kind] / 1000} วิ`);
  }
  assert.ok(skillChips('venom').some((c) => c.kind === 'poison'));
  assert.deepEqual(skillChips('ไม่มี'), []);
});

test('คำเตือนตอนพลาด: กับดักตัวเอง/คนอื่น · ท่าพื้น · บล็อกได้หรือโดนคนอื่นไม่เตือน', () => {
  const hit = (weapon, extra = {}) => missTipForHit({ target: 'me', by: 'foe', weapon, ...extra }, 'me');
  assert.equal(hit('trap'), 'trap');
  assert.equal(hit('trap', { by: 'me' }), 'ownTrap');
  for (const key of ['leap', 'spikes', 'icegrip', 'quake', 'hammer']) assert.equal(hit(key), 'jump', key);
  assert.equal(hit('sword'), null);
  assert.equal(hit('venom'), null);
  for (const key of ['riftburst', 'riftcut', 'redmoon', 'blackhole', 'timestop']) assert.equal(hit(key), 'omen', key);
  assert.equal(hit('leap', { blocked: true }), null);
  assert.equal(hit('leap', { target: 'foe' }), null);
  for (const key of ['trap', 'ownTrap', 'jump', 'whiff', 'early', 'omen']) assert.ok(MISS_TIPS[key].text);
});

test('ขึ้นคำแนะนำแค่ 3 ครั้งต่ออาชีพ · ค่าเสีย/เก็บไม่ได้ไม่พัง', () => {
  const store = memory();
  for (let i = 0; i < TIP_TIMES; i += 1) assert.equal(shouldTip('sword', store), true);
  assert.equal(shouldTip('sword', store), false);
  assert.equal(shouldTip('bow', store), true, 'นับแยกอาชีพ');
  assert.equal(shouldTip('bow', memory({ 'duel-tip-seen': 'null' })), true);
  assert.equal(shouldTip('bow', memory({ 'duel-tip-seen': '{พัง' })), true);
  assert.equal(shouldTip('bow', { getItem() { throw new Error('ปิด'); } }), true);
});

test('เปิดการสอนกลับ = นับใหม่ · เก็บไม่ได้ไม่พัง', () => {
  const store = memory();
  store.removeItem = (k) => delete store.data[k];
  for (let i = 0; i < TIP_TIMES; i += 1) shouldTip('sword', store);
  assert.equal(shouldTip('sword', store), false);
  resetTips(store);
  assert.equal(shouldTip('sword', store), true);
  resetTips({ removeItem() { throw new Error('ปิด'); } });
});

test('ปุ่มตีที่บอก: จอสัมผัส / ไม่ล็อกเมาส์ใช้คีย์บอร์ด / สลับเมาส์', () => {
  const base = { touch: false, drag: false, swapped: false, key: 'F' };
  assert.equal(hitLabel(base), 'คลิก');
  assert.equal(hitLabel({ ...base, swapped: true }), 'คลิกขวา');
  assert.equal(hitLabel({ ...base, swapped: true, drag: true }), 'F');
  assert.equal(hitLabel({ ...base, touch: true, drag: true }), 'ตี');
});

test('ทุกชื่อใน CLASS_LINES เป็นอาชีพจริง', () => {
  for (const kind of Object.keys(CLASS_LINES)) assert.ok(Object.values(SKILLS).some((s) => s.cls === kind), kind);
});
