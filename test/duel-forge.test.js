// สกิลชุดที่ 5 และกลไกที่ Man ขอ 2026-12-26: แต่ละท่าต้องมีวิธีเล่นของตัวเอง และต้องมีทางหลบ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, createArena, joinQueue, publicMatch, setPose, setPracticeWeapon, createMatch, stepDuel, useSkill } from '../server/duel.js';
import { COUNTDOWN_MS, DOT, drakeStep, GAUGE, lineGap, pullSpeed, SKILL_POOL, SKILLS, WEAPONS } from '../public/arena-rules.js';
import { SKILL_GUIDE, skillCardHtml } from '../public/duel-guide.js';
import { EFFECTS, skillEffects, STARS } from '../public/duel-effects.js';
import { REALMS } from '../public/vfx/realm-shaders-2.js';
import { createCombatVfx } from '../public/vfx/index.js';
import { Scene, Vector3 } from 'three';

const TICK = 50;
function duel(key, gap, { foe = 'hammer', more = {} } = {}) {
  const { cls, gauge } = SKILLS[key];
  const slot = gauge ? 'v' : 'q';
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, cls, { [slot]: key, ...more });
  joinQueue(arena, 'b', 'B', 0, foe);
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  match.fighters.a.gauge = GAUGE.max;
  const d = { arena, match, now: COUNTDOWN_MS, a: match.fighters.a, b: match.fighters.b };
  d.press = (aim = {}, ry = 0) => useSkill(match, 'a', ry, d.now, slot, aim);
  d.run = (ms, each) => {
    const out = [];
    for (const end = d.now + ms; d.now < end;) { d.now += TICK; each?.(d); out.push(...stepDuel(arena, d.now)); }
    return out;
  };
  d.to = (x, z) => { d.b.pose = { ...d.b.pose, x, y: 0, z }; };
  return d;
}
const hits = (ev, id = 'b') => ev.filter((e) => e.type === 'hit' && e.target === id);
const arts = (ev, step) => ev.filter((e) => e.type === 'art' && e.step === step);

test('วงหมึก: ข้ามเส้นโดนและทิ้งรอยแยก · สไลด์ข้ามไม่โดน · อยู่ข้างในจนหุบโดนเบา', () => {
  const s = SKILLS.inkring;
  const cross = duel('inkring', 3);
  cross.press();
  cross.run(s.windup + 100, () => cross.to(0, 3));
  const got = cross.run(300, () => cross.to(0, 3 + s.radius + 0.6));
  assert.deepEqual(hits(got).map((h) => h.dmg), [s.dmg]);
  assert.ok(hits(got)[0].mire && got.some((e) => e.type === 'rift'));
  const slide = duel('inkring', 3);
  slide.press();
  slide.run(s.windup + 100, () => slide.to(0, 3));
  assert.ok(act(slide.match, 'b', 'roll', slide.now));
  assert.equal(hits(slide.run(200, () => slide.to(0, 3 + s.radius + 0.6))).length, 0);
  const stay = duel('inkring', 3);
  stay.press();
  assert.deepEqual(hits(stay.run(s.windup + s.life + 200, () => stay.to(0, 3))).map((h) => h.dmg), [s.close]);
});

test('สลับเงา: เงาตีตามจากจุดที่ยืน แรงครึ่งหนึ่ง · ไม่มีเงา = ตีเดี่ยว · สลับที่ได้เหมือนเดิม', () => {
  const d = duel('shadow', 4.2);
  d.press();
  d.run(400, () => d.to(0, 4.2));
  const swing = attack(d.match, 'a', 0, d.now); // ตัวจริงอยู่ไกล ตีลม
  assert.ok(swing.mimic);
  assert.deepEqual(hits(d.run(400, () => d.to(0, 4.2))).map((h) => h.dmg), [Math.round(WEAPONS.dagger.dmg * SKILLS.shadow.mimic)]);
  assert.ok(d.press().swap);
  d.run(600);
  assert.equal(attack(d.match, 'a', 0, d.now).mimic, undefined);
});

test('คืนจันทร์เลือด: ตีแล้วเลือดไหลคืนเรา · จันทร์ดับ เลือดที่เหลือระเบิด · เลือดหยุดก่อน = ไม่ระเบิด', () => {
  const s = SKILLS.bloodmoon;
  const d = duel('bloodmoon', 1.2);
  d.press();
  d.a.hp = 40;
  const ev = d.run(s.windup + s.life + 600, () => { d.b.hp = 100; d.to(0, 1.2); attack(d.match, 'a', 0, d.now); });
  assert.ok(ev.some((e) => e.type === 'healed' && e.id === 'a'));
  const boom = hits(ev).filter((h) => h.weapon === 'bloodmoon');
  assert.equal(boom.length, 1);
  assert.ok(boom[0].dmg >= s.harvest.base && boom[0].dmg <= s.harvest.max);
  const away = duel('bloodmoon', 1.2);
  away.press();
  assert.equal(hits(away.run(s.windup + s.life + 600, () => away.to(8, 8))).length, 0);
});

test('ตราประหาร: โผล่หลังคู่ เก็บดาเมจแล้วระเบิด · ไม่มีใครในระยะ = ไม่เสียเกจ · สไลด์ตอนแตกหลบได้', () => {
  const s = SKILLS.deathmark;
  const far = duel('deathmark', 8.5);
  assert.equal(far.press(), null);
  assert.equal(far.a.gauge, GAUGE.max);
  const run = (roll) => {
    const d = duel('deathmark', 4);
    d.press();
    const first = d.run(s.windup + 100, () => d.to(0, 4));
    assert.ok(d.a.pose.z > 4.5, 'ต้องอยู่ข้างหลัง');
    assert.equal(arts(first, 'mark').length, 1);
    d.b.hp = 100;
    return d.run(s.wait + 500, () => { d.to(0, 4); if (d.now < COUNTDOWN_MS + 2500) attack(d.match, 'a', Math.PI, d.now); if (roll && d.now >= COUNTDOWN_MS + s.windup + s.wait + 150) act(d.match, 'b', 'roll', d.now); });
  };
  const ev = run(false);
  const pop = hits(ev).find((h) => h.weapon === 'deathmark');
  const dealt = hits(ev).filter((h) => h.weapon === 'dagger').reduce((n, h) => n + h.dmg, 0);
  assert.equal(pop.dmg, Math.min(s.max, Math.round(s.base + dealt * s.share)));
  assert.equal(hits(run(true)).filter((h) => h.weapon === 'deathmark').length, 0);
});

test('เสาอัสนี: สายฟ้าโดนเฉพาะคนที่ขวางสาย · กดซ้ำเรียกค้อนกลับมาตามสายและมึน', () => {
  const s = SKILLS.stormpillar;
  const d = duel('stormpillar', 5);
  d.press();
  d.run(s.windup + 100, () => d.to(5, 5));
  assert.equal(hits(d.run(1000, () => d.to(4, 2.5))).length, 0, 'ยืนข้างสายไม่โดน');
  assert.ok(hits(d.run(1000, () => d.to(0, 2.5))).every((h) => h.dmg === s.tether.dmg));
  assert.ok(d.press().again);
  const back = hits(d.run(900, () => d.to(0, 2.5)));
  assert.equal(back.filter((h) => h.dmg === s.recall.dmg && h.stun).length, 1);
  assert.equal(d.match.field.pillars.length, 0);
});

test('หัวใจพายุ: ยิงถี่ขึ้น หลุดจากช้า · หมดเวลาแล้วกลับเท่าเดิม', () => {
  const s = SKILLS.galeheart;
  const d = duel('galeheart', 8);
  d.b.pose = { ...d.b.pose, x: 7, z: 7 };
  d.a.slowUntil = d.now + 9000;
  d.press();
  d.run(s.windup + 50);
  assert.equal(d.a.slowUntil, 0);
  const count = (ms) => { let n = 0; d.run(ms, () => { if (attack(d.match, 'a', Math.PI, d.now)) n += 1; }); return n; };
  const fast = count(3400);
  d.run(3000);
  const slow = count(3400);
  assert.ok(fast > slow, `${fast} ต้องมากกว่า ${slow}`);
  assert.equal(publicMatch(d.match, d.now).fighters[0].status.gale, undefined);
});

test('เหยี่ยวพายุ: โฉบตามธนูที่โดน · รวมไม่เกินที่บอก · ก้าวออกจากเงาทัน = ไม่โดน', () => {
  const s = SKILLS.hawk;
  const d = duel('hawk', 5);
  d.press();
  const ev = d.run(s.windup + s.life, () => { d.b.hp = 100; d.to(0, 5); attack(d.match, 'a', 0, d.now); });
  assert.equal(hits(ev).filter((h) => h.weapon === 'hawk').length, s.dives);
  assert.equal(d.match.field.hawks.length, 0);
  const dodge = duel('hawk', 5);
  dodge.press();
  assert.equal(hits(dodge.run(2000, () => dodge.to(dodge.now > COUNTDOWN_MS + s.windup + 150 ? 3 : 0, 5))).length, 0);
});

test('มังกรบัญชา: กดซ้ำแล้วหักเลี้ยวไปจุดที่เล็ง · เลี้ยวได้ไม่เกินที่กำหนด', () => {
  const s = SKILLS.winddrake;
  const d = duel('winddrake', 6);
  d.press();
  d.run(s.windup + s.gap + 200, () => d.to(8, -8));
  const before = d.match.field.drakes[0].ry;
  assert.ok(useSkill(d.match, 'a', Math.PI / 2, d.now, 'v', { put: 6 }).again);
  d.run(600, () => d.to(8, -8));
  assert.ok(d.match.field.drakes[0].ry > before + 0.8, 'ต้องหันไปทางขวา');
  const one = drakeStep({ x: 0, z: 0, ry: 0, goal: { x: 5, z: 0 } }, s, 0.05);
  assert.ok(Math.abs(one.ry - s.turn * 0.05) < 1e-9);
  const hit = duel('winddrake', 5);
  hit.press();
  assert.ok(hits(hit.run(s.windup + s.life, () => { hit.b.hp = 100; hit.to(0, 5); })).length >= 2);
});

test('กำแพงภูผา: ลูกยิงของคู่เด้งกลับไปหาเขา · ฟันใส่กำแพงแล้วมือชา', () => {
  const s = SKILLS.rockwall;
  const d = duel('rockwall', 6, { foe: 'bow' });
  d.press();
  d.run(500, () => d.to(0, 6));
  attack(d.match, 'b', Math.PI, d.now);
  const ev = d.run(1500, () => d.to(0, 6));
  assert.equal(arts(ev, 'wallHit').length, 1);
  assert.deepEqual(hits(ev, 'b').map((h) => [h.by, h.dmg]), [['a', Math.round(WEAPONS.bow.dmg * s.reflect)]]);
  assert.equal(hits(ev, 'a').length, 0);
  const near = duel('rockwall', 3, { foe: 'sword' });
  near.press();
  near.run(500, () => near.to(0, 3));
  attack(near.match, 'b', Math.PI, near.now);
  near.run(300, () => near.to(0, 3));
  assert.ok(near.b.stunUntil > near.now - 300);
});

test('นาฬิกาหยุดโลก: ลากกลับจุดเมื่อก่อนหน้า แล้วระเบิดตรงนั้น · สไลด์ออกก่อนระเบิดไม่โดนซ้ำ', () => {
  const s = SKILLS.timestop;
  const d = duel('timestop', 4);
  d.run(1500, () => d.to(-4, 4));
  d.press({ put: 4 });
  // เดินจาก x = -4 มาถึงกลางวงพอดีตอนเวลาหยุด
  const [t0, from] = [d.now, d.now + s.windup];
  const ev = d.run(s.windup + s.undo.wait + s.undo.ms + 100, () => { if (d.now <= from) d.to(-4 + 4 * Math.min(1, (d.now - t0) / 1000), 4); });
  const [mark] = arts(ev, 'undo');
  assert.ok(mark.x < -1, `จุดเดิม ${mark.x}`);
  assert.ok(Math.abs(d.b.pose.x - mark.x) < 0.1, 'ถูกลากกลับไปถึงจุดนั้น');
  assert.equal(hits(d.run(900, () => d.to(6, -6))).length, 0);
});

test('ดาราโคจร: กดซ้ำเหวี่ยงวงออก โดนคนละครั้ง และไม่เหลือดาววน', () => {
  const s = SKILLS.orbit;
  const d = duel('orbit', 4);
  d.press();
  d.run(500, () => d.to(0, 4));
  assert.ok(d.press().again);
  const ev = d.run(3000, () => d.to(0, 4));
  assert.deepEqual(hits(ev).map((h) => h.dmg), [s.nova.dmg]);
  assert.equal(ev.filter((e) => e.type === 'shot').length, 0);
});

test('ไฟไหม้: เสียเลือดเรื่อย ๆ · สไลด์ดับได้ · ไม่ฆ่า', () => {
  const d = duel('eruption', 4);
  d.press();
  d.run(700, () => d.to(0, 4));
  assert.ok(d.b.burnUntil > d.now);
  const dots = d.run(1200, () => d.to(7, 7)).filter((e) => e.type === 'dot' && e.kinds.includes('burn'));
  assert.equal(dots[0].dmg, DOT.burn);
  assert.ok(act(d.match, 'b', 'roll', d.now));
  assert.equal(d.b.burnUntil, 0);
});

test('กับดัก: วางได้ไม่เกินที่กำหนด · แมงกะพรุนวาร์ปตามเวทที่โดน · กระดานหมากหนืด', () => {
  assert.equal(SKILLS.trap.max, 4);
  const j = duel('starjelly', 5);
  j.press();
  j.run(750, () => j.to(0, 5));
  attack(j.match, 'a', 0, j.now);
  assert.equal(arts(j.run(1600, () => j.to(0, 5)), 'jellyHop').length, 1);
  const c = duel('starchess', 4);
  c.press();
  c.run(1200, () => c.to(0, 4));
  assert.ok(c.b.mireUntil > c.now && !(c.b.slowUntil > c.now));
});

test('แรงดูดหลุมดำแรงขึ้นตามเวลาแต่ยังเดินสวนออกได้ · ระยะถึงเส้น', () => {
  const { pull } = SKILLS.blackhole;
  assert.ok(pullSpeed(pull, 1) > pullSpeed(pull, 0));
  assert.ok(pullSpeed(pull, 1) < 4.2 * 0.85, 'ต้องช้ากว่าคนเดินช้าสุดที่ไม่ใช่คนเถื่อน');
  assert.ok(Math.abs(lineGap({ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 1.5, z: 2 }) - 1.5) < 1e-9);
});

test('ลานทดลอง: เปลี่ยนสกิลได้แม้ท่าก่อนยังไม่จบ แล้วกดท่าใหม่ออกทันที ทุกท่าทุกรูปแบบ', () => {
  const arena = createArena({ map: 'snow' });
  const match = createMatch(arena, [{ id: 'a', name: 'A', cls: 'hammer' }, { id: 'npc:B', name: 'B', cls: 'sword' }], 0, { practice: true });
  let now = COUNTDOWN_MS;
  stepDuel(arena, now);
  for (const cls of ['hammer', 'bow', 'dagger', 'staff', 'sword']) for (const key of Object.values(SKILL_POOL[cls]).flat()) {
    if (key === 'riftburst') continue;
    now += 100; // ท่าก่อนหน้ายังค้างอยู่แน่นอน
    stepDuel(arena, now);
    match.fighters.a.carry = null;
    Object.assign(match.fighters.a, { stunUntil: 0, pose: { x: 0, y: 0, z: 0, ry: 0 } });
    Object.assign(match.fighters['npc:B'], { pose: { x: 0, y: 0, z: 3, ry: 0 } });
    const slot = SKILLS[key].gauge ? 'v' : 'q';
    assert.ok(setPracticeWeapon(match, 'a', cls, now, { [slot]: key }), key);
    assert.equal(useSkill(match, 'a', 0, now, slot)?.skill, key, key);
  }
});

test('คำอธิบาย: ทุกสกิลในคลังบอกครบว่าใช้ตอนไหน ต่อกับอะไร แก้ทางยังไง', () => {
  for (const [cls, pool] of Object.entries(SKILL_POOL)) {
    if (['spear', 'shield'].includes(cls)) continue;
    for (const key of Object.values(pool).flat()) {
      const x = SKILL_GUIDE[key];
      assert.ok(x?.use && x.combo && x.counter, key);
      assert.ok(skillCardHtml(key).includes(SKILLS[key].name), key);
    }
  }
});

test('ม้วนภาพหมึก: ฟันแล้วมีเส้นหมึกพุ่งไปโดนไกล · กดซ้ำประทับตราตรงที่เล็ง · หลบได้ · ปิดภาพแล้วไม่มีเส้นอีก', () => {
  const s = SKILLS.inkworld;
  const d = duel('inkworld', 5.5);
  attack(d.match, 'a', 0, d.now);
  assert.equal(d.run(900, () => d.to(0, 5.5)).filter((e) => e.type === 'shot').length, 0, 'ยังไม่กางภาพต้องไม่มีเส้นหมึก');
  d.press();
  assert.equal(arts(d.run(s.windup + 400, () => d.to(0, 5.5)), 'open').length, 1);
  assert.ok(attack(d.match, 'a', 0, d.now));
  assert.deepEqual(hits(d.run(700, () => d.to(0, 5.5))).map((h) => h.dmg), [s.stroke.dmg], 'ยืนไกลโดนแค่เส้นหมึก');
  const seal = d.press({ put: 5.5, own: true });
  assert.ok(seal.again && Math.abs(seal.z - 5.5) < 0.1);
  assert.deepEqual(hits(d.run(s.seal.wait + 100, () => d.to(0, 5.5))).map((h) => h.dmg), [s.seal.dmg]);
  attack(d.match, 'a', 0, d.now);
  assert.equal(d.run(900, () => d.to(0, 5.5)).filter((e) => e.type === 'shot').length, 0);
  const dodge = duel('inkworld', 5.5);
  dodge.press();
  dodge.run(s.windup + s.seal.from + 50, () => dodge.to(0, 5.5));
  dodge.press({ put: 5.5, own: true });
  assert.equal(hits(dodge.run(s.seal.wait + 100, () => dodge.to(s.radius + 1, 5.5))).length, 0);
});

const FIVE = ['sword', 'dagger', 'hammer', 'bow', 'staff'];
const poolOf = (slot) => FIVE.flatMap((cls) => SKILL_POOL[cls][slot]);
test('คำบอกสกิล: ทุกท่ามีจุดเด่น · สถานะที่ทำได้จริงขึ้นป้ายครบ ไม่ว่าจะซ่อนอยู่จังหวะไหน · การ์ดไม่ทาสีข้อความ', () => {
  const deep = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? deep(v) : v > 0 && EFFECTS[k] ? [k] : []));
  for (const key of [...poolOf('skill'), ...poolOf('ult')]) {
    assert.ok(STARS[key]?.length <= 40, key);
    const { foe, self } = skillEffects(key);
    const shown = [...foe, ...self].map((x) => x.kind);
    for (const kind of ['stun', 'root', 'slow', 'mire', 'burn', 'poison', 'bleed', 'launch']) if (deep(SKILLS[key]).includes(kind)) assert.ok(shown.includes(kind), `${key} ไม่บอก ${kind}`);
    for (const x of [...foe, ...self]) assert.ok(x.name && !/undefined|NaN/.test(`${x.name}${x.note}`), `${key} ${x.note}`);
  }
  assert.deepEqual(skillEffects('bloodrush').self.map((x) => x.kind), ['drain']);
  assert.ok(skillEffects('galeheart').self.some((x) => x.kind === 'speed' && x.note === '+25%'));
  assert.doesNotMatch(skillCardHtml('galeheart'), /fx-word|undefined/, 'ข้อความต้องสีเดียว ไม่ทาสีทีละคำ');
});
test('ไม้ตายทุกท่าเปลี่ยนฉาก แล้วฉากคืนเองเมื่อท่าหมดฤทธิ์', () => {
  for (const key of poolOf('ult')) {
    assert.ok(REALMS[key], `${key} ยังไม่มีฉาก`);
    const s = SKILLS[key];
    const vfx = createCombatVfx(new Scene());
    vfx.skill({ pos: new Vector3(), viewY: 0, ry: 0, av: { held: () => s.cls } }, key, s, 0, { ms: s.windup, at: { x: 0, z: 3 }, reach: s.reach });
    const run = (sec) => { for (let t = 0; t < sec; t += 1 / 30) vfx.update(1 / 30); };
    run(s.windup / 1000 + 0.3);
    assert.equal(vfx.stats().realms, 1, key);
    assert.ok(vfx.mood().tint.r !== 1 || vfx.mood().tint.b !== 1, `${key} แสงไม่เปลี่ยน`);
    run(12);
    assert.equal(vfx.stats().realms, 0, `${key} ฉากค้าง`);
    const { r, g, b } = vfx.mood().tint;
    assert.deepEqual([r, g, b], [1, 1, 1]);
  }
});
test('ไม้ตายชนกัน: แมพแบ่งคนละฝั่ง แนวเดียวกันพอดี · ฝั่งที่หมดก่อนหายก่อน อีกฝั่งได้ทั้งลาน', () => {
  const scene = new Scene();
  const vfx = createCombatVfx(scene);
  const body = (cls, x) => ({ pos: new Vector3(x, 0, 150), viewY: 0, ry: 0, av: { held: () => cls } });
  const [a, b] = [body('dagger', -3), body('sword', 3)];
  const run = (sec) => { for (let t = 0; t < sec; t += 1 / 30) vfx.update(1 / 30); };
  const cuts = () => scene.children.filter((o) => o.isGroup && o.visible && o.children[2]?.isPoints).map((o) => o.children[0].material.uniforms.uCut.value.filter((c) => c.w > 0).map((c) => c.toArray()));
  const cast = (e, key) => vfx.skill(e, key, SKILLS[key], 0, { ms: SKILLS[key].windup, at: { x: 0, z: 150 } });
  cast(a, 'bloodmoon'); // 6 วิ
  cast(b, 'riftcut'); // ราว 2 วิ
  run(1.9);
  const [[ca], [cb]] = cuts();
  for (let i = 0; i < 3; i += 1) assert.ok(Math.abs(ca[i] + cb[i]) < 1e-6, 'สองฝั่งต้องใช้แนวเดียวกันแต่กลับด้าน');
  const inside = (c, p) => p.x * c[0] + p.z * c[1] - c[2] > 0;
  assert.ok(inside(ca, a.pos) && !inside(ca, b.pos) && inside(cb, b.pos), 'แต่ละคนยืนในแมพของตัวเอง');
  run(2.5);
  assert.equal(vfx.stats().realms, 1);
  assert.deepEqual(cuts(), [[]], 'เหลือแมพเดียวต้องไม่มีแนวตัด');
  cast(b, 'bloodmoon'); // ท่าเดียวกันพร้อมกันก็ต้องแยกฝั่ง
  run(1);
  assert.equal(cuts().filter((c) => c.length === 1).length, 2);
  run(12);
  assert.equal(vfx.stats().realms, 0);
});
