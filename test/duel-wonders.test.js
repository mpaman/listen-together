// สกิลชุดที่ 4 (ท่าหลายช่วง) และลูกเล่นประจำท่าของสกิลชุดแรก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, createArena, joinQueue, publicMatch, setPose, stepDuel, useSkill } from '../server/duel.js';
import { ARENA_HALF, CLASS_KINDS, COUNTDOWN_MS, GAUGE, hpMaxOf, inPillar, PASSIVES, poolTiles, SKILL_POOL, SKILLS } from '../public/arena-rules.js';

const TICK = 50;
function duel(key, gap, { foe = 'hammer', a = { x: 0, z: 0 } } = {}) {
  const { cls, gauge } = SKILLS[key];
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, cls, gauge ? { v: key } : { q: key });
  joinQueue(arena, 'b', 'B', 0, foe);
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  if (match.fighters.a.skills[gauge ? 'v' : 'q'] !== key) match.fighters.a.skills = { ...match.fighters.a.skills, [gauge ? 'v' : 'q']: key }; // ท่าที่พักไว้เลือกผ่านชุดสกิลไม่ได้
  setPose(match, 'a', { ...a, y: 0, ry: 0 });
  setPose(match, 'b', { x: a.x, y: 0, z: a.z + gap, ry: Math.PI });
  if (gauge) match.fighters.a.gauge = GAUGE.max;
  const d = { arena, match, now: COUNTDOWN_MS, a: match.fighters.a, b: match.fighters.b, slot: gauge ? 'v' : 'q', events: [] };
  d.press = (ry = 0) => useSkill(match, 'a', ry, d.now, d.slot);
  d.run = (ms, each) => {
    const from = d.events.length;
    for (const end = d.now + ms; d.now < end;) {
      d.now += TICK;
      each?.(d);
      d.events.push(...stepDuel(arena, d.now));
    }
    return d.events.slice(from);
  };
  return d;
}
const hits = (events, id = 'b') => events.filter((e) => e.type === 'hit' && e.target === id);
const sum = (events, id) => hits(events, id).reduce((n, e) => n + e.dmg, 0);
const arts = (events, step) => events.filter((e) => e.type === 'art' && e.step === step);
const still = (x, z, y = 0) => (d) => { d.b.pose = { ...d.b.pose, x, y, z }; };

test('คลังท่า: จำนวนช่องแยกตามอาชีพหลังเพิ่มชุด 6 (สกิลหลายรูปแบบนับเป็นช่องเดียว) · ไม่มีลูกเล่นซ้ำกันในชุดแรก', () => {
  const TRICKS = ['split', 'grow', 'shatter', 'glow', 'refund', 'gain', 'bomb', 'drain', 'brand', 'pin', 'execute', 'shock', 'tip', 'lava', 'shards', 'heat', 'quake', 'crash', 'far', 'ride', 'expose', 'bounce', 'swallow', 'cleanse', 'steal', 'tire', 'fling', 'snap', 'nova', 'undo', 'mimic', 'tether', 'recall', 'harvest', 'dives', 'blast', 'hop', 'stroke', 'seal'];
  for (const trick of TRICKS) assert.equal(Object.values(SKILLS).filter((s) => s[trick] !== undefined).length, 1, trick);
  for (const cls of CLASS_KINDS) assert.deepEqual(Object.values(SKILL_POOL[cls]).map((keys) => poolTiles(keys).length), {sword:[5,4], dagger:[6,4], hammer:[6,3], staff:[6,4], bow:[7,4]}[cls], cls);
});

// ---------- ท่าใหม่ ----------
test('พู่กันสังหาร: ไม่กดซ้ำ = สาดเส้นเดียว · กดซ้ำแล้วยืนตรงจุดตัดโดนสองเส้น · ก้าวออก = ไม่โดน', () => {
  const s = SKILLS.inkline;
  const one = duel('inkline', 2);
  assert.ok(one.press());
  assert.equal(sum(one.run(2600, still(0, 2))), s.dmg);
  const two = duel('inkline', 2.5);
  two.press();
  two.run(500);
  const again = two.press(Math.PI);
  assert.ok(again.again && again.lines.length === 2);
  const late = two.run(2600, still(0, 2.5));
  assert.equal(sum(late), s.dmg * 2);
  assert.equal(arts(late, 'burst').length, 1);
  assert.equal(two.press(), null, 'คูลดาวน์ต้องเริ่มตั้งแต่กดครั้งแรก');
  const out = duel('inkline', 2);
  out.press();
  assert.equal(sum(out.run(2600, still(3, 2))), 0);
});

test('ซากุระพันกลีบ: ยืนรับครบได้โบนัสกลีบ · สไลด์สลัดกลีบแล้วเจ็บน้อยลง · นอกวงไม่โดน', () => {
  const stay = duel('sakura', 2);
  stay.press();
  assert.equal(sum(stay.run(3000, still(0, 2))), 12 + 12 + 6 * SKILLS.sakura.petal);
  const roll = duel('sakura', 2);
  roll.press();
  const got = roll.run(3000, (d) => { still(0, 2)(d); if (d.now === COUNTDOWN_MS + 2000) act(d.match, 'b', 'roll', d.now); });
  assert.equal(hits(got).at(-1).dmg, 12, 'สไลด์แล้วดอกบานต้องไม่มีโบนัส');
  const far = duel('sakura', 5.5);
  far.press();
  assert.equal(sum(far.run(3000)), 0);
});

test('โซ่ล่าวิญญาณ: ลากมาหน้าตัวแล้วแทง · บล็อกได้ = คนปาเสียจังหวะ ไม่ถูกลาก', () => {
  const d = duel('shadowchain', 4.5);
  d.press();
  const ev = d.run(600);
  assert.equal(setPose(d.match, 'b', { x: 5, y: 0, z: 5, ry: 0 }, d.now), null, 'ระหว่างถูกลาก เครื่องคนโดนย้ายตัวเองไม่ได้');
  ev.push(...d.run(1200));
  assert.equal(sum(ev), 4 + SKILLS.shadowchain.drag.stab);
  assert.ok(Math.hypot(d.b.pose.x, d.b.pose.z) < 1.4, JSON.stringify(d.b.pose));
  assert.equal(d.b.carry, null);
  const g = duel('shadowchain', 4.5);
  act(g.match, 'b', 'block', g.now);
  g.run(400);
  g.press();
  const seen = g.run(450);
  assert.equal(arts(seen, 'miss').length, 1);
  assert.equal(arts(seen, 'carry').length, 0);
  assert.equal(attack(g.match, 'a', 0, g.now), null);
});

test('ราตรีอสูร: กรงเล็บโดนทีละฝั่ง + มองไม่เห็น · ออกจากวงก่อนงับ = รอดทีใหญ่', () => {
  const mid = duel('nightbeast', 4);
  mid.press();
  const all = mid.run(3500, still(0, 4));
  assert.equal(sum(all), SKILLS.nightbeast.dmg);
  assert.equal(arts(all, 'blind').length, 2);
  const side = duel('nightbeast', 4);
  side.press();
  const got = side.run(3500, (d) => still(d.now < COUNTDOWN_MS + 2000 ? 1.2 : 8, 4)(d));
  assert.equal(hits(got).length, 1, 'ยืนฝั่งเดียวต้องโดนเล็บเดียว');
});

test('กำแพงภูผา: กันลูกยิงและกันเดิน · ชกพุ่งไปโดน · กระโดดข้ามได้ · หมดเวลาแล้วหาย', () => {
  const s = SKILLS.rockwall;
  const d = duel('rockwall', 5, { foe: 'bow' });
  d.press();
  const up = d.run(500);
  assert.equal(arts(up, 'wall').length, 1);
  assert.equal(publicMatch(d.match, d.now).field.walls.length, 1);
  assert.equal(setPose(d.match, 'b', { x: 0, y: 0, z: s.ahead, ry: 0 }, d.now), null, 'เดินเข้าไปในกำแพงไม่ได้');
  attack(d.match, 'b', Math.PI, d.now);
  assert.equal(hits(d.run(900), 'a').length, 0, 'ธนูต้องติดกำแพง');
  assert.ok(d.press().again);
  const push = d.run(1200, still(0, 4));
  assert.equal(sum(push), s.dmg);
  assert.equal(d.match.field.walls.length, 0);
  assert.ok(!inPillar(0, s.ahead, 0, d.match.obstacles));
  const hop = duel('rockwall', 5);
  hop.press();
  hop.run(600);
  hop.press();
  assert.equal(sum(hop.run(1200, still(0, 4, 1))), 0);
  const old = duel('rockwall', 5);
  old.press();
  assert.equal(arts(old.run(4000), 'wallEnd')[0].why, 'time');
});

test('กำแพงผุดทับตัว: ถูกดันออก ไม่ติดในหิน', () => {
  const d = duel('rockwall', SKILLS.rockwall.ahead);
  d.press();
  d.run(700);
  assert.ok(!inPillar(d.b.pose.x, d.b.pose.z, 0.2, d.match.obstacles), JSON.stringify(d.b.pose));
});

test('หัตถ์ปฐพี: คว้า บีบ ฟาด ครบ 40 และพาไปไกล · พลาด = คนใช้โล่ง · บล็อก = คว้าไม่ติด', () => {
  const s = SKILLS.titanhand;
  const d = duel('titanhand', 3);
  const { dir } = d.press();
  const got = d.run(1700, (one) => { if (one.now < COUNTDOWN_MS + s.windup) still(0, 3)(one); });
  assert.ok(d.b.pose.y > 2.5, `ต้องถูกยกขึ้น ${d.b.pose.y}`);
  got.push(...d.run(1500));
  assert.equal(sum(got), s.grab + s.crush + s.slam);
  assert.ok(Math.hypot(d.b.pose.x - Math.sin(dir) * s.out, d.b.pose.z - 3 - Math.cos(dir) * s.out) < 0.5);
  assert.equal(d.b.pose.y, 0);
  const miss = duel('titanhand', 3);
  miss.press();
  assert.equal(arts(miss.run(1100, still(4, 3)), 'miss').length, 1);
  assert.equal(attack(miss.match, 'a', 0, miss.now), null);
  const guard = duel('titanhand', 3);
  act(guard.match, 'b', 'block', guard.now);
  guard.press();
  assert.equal(arts(guard.run(2600), 'grab').length, 0);
});

test('หัตถ์ปฐพี: ใกล้ขอบลานก็ฟาดลงในลาน', () => {
  for (const a of [{ x: 7.5, z: 3 }, { x: -7.5, z: 4 }, { x: 0, z: 5 }]) {
    const d = duel('titanhand', 3, { a });
    d.press();
    d.run(3000, (one) => { if (one.now < COUNTDOWN_MS + 950) still(a.x, a.z + 3)(one); });
    assert.ok(Math.abs(d.b.pose.x) < ARENA_HALF && Math.abs(d.b.pose.z) < ARENA_HALF);
    assert.ok(!inPillar(d.b.pose.x, d.b.pose.z, 0.2, d.match.obstacles), JSON.stringify(d.b.pose));
  }
});

test('ตราล่าเหยื่อ: ยิงปกติโดนอีกสองดอก ตราเต็มแทง 14 · ไม่ยิงต่อ = ตราหมดเอง', () => {
  const d = duel('huntmark', 4);
  d.press();
  const ev = d.run(5000, (one) => { still(0, 4)(one); attack(one.match, 'a', 0, one.now); });
  assert.ok(arts(ev, 'full').length >= 1);
  assert.ok(hits(ev).some((h) => h.weapon === 'huntmark' && h.dmg === SKILLS.huntmark.mark.dmg));
  const idle = duel('huntmark', 4);
  idle.press();
  idle.run(5000, still(0, 4));
  assert.equal(idle.b.mark, null);
  assert.equal(sum(idle.events), SKILLS.huntmark.dmg);
});

test('มังกรวายุ: พุ่งผ่านแล้วดิ่ง · ระหว่างรอดิ่งคนใช้ยิงต่อได้', () => {
  const d = duel('winddragon', 5);
  d.press();
  const ev = d.run(1400, still(0, 5));
  assert.ok(attack(d.match, 'a', 0, d.now));
  ev.push(...d.run(2000, still(0, 5)));
  assert.deepEqual(hits(ev).filter((h) => h.weapon === 'winddragon').map((h) => h.dmg), [10, 28]);
});

test('แมงกะพรุนดารา: ช็อต 3 ครั้ง ลอยตามคู่ · ฟันสองทีแตก · หมดเวลาหายเอง', () => {
  const s = SKILLS.starjelly;
  const d = duel('starjelly', 3);
  d.press();
  assert.equal(sum(d.run(4000, still(0, 3))), s.dmg * 3);
  assert.equal(d.match.field.jellies.length, 0);
  const pop = duel('starjelly', 2, { foe: 'dagger' });
  pop.press();
  const ev = pop.run(2600, (one) => { still(0, 2)(one); attack(one.match, 'b', Math.PI, one.now); });
  assert.equal(arts(ev, 'jellyEnd')[0]?.why, 'pop');
});

test('กระดานหมาก: ยืนนิ่งโดนครบ 44 · อ่านช่องแล้วก้าวออกไม่โดนเลย', () => {
  const d = duel('starchess', 4);
  d.press();
  const ev = d.run(4500, still(0, 4));
  assert.equal(sum(ev), 44);
  assert.deepEqual(arts(ev, 'piece').map((e) => e.kind), ['rook', 'knight', 'queen']);
  const dodge = duel('starchess', 4);
  dodge.press();
  let at = { x: 0, z: 4 };
  let read = 0;
  const out = dodge.run(4500, (one) => {
    const piece = arts(one.events, 'piece')[read];
    if (piece) {
      read += 1;
      // ช่องห่างจากหมาก (1,2) ปลอดภัยจากเรือกับควีน ช่อง (1,1) ปลอดภัยจากม้า
      const [dx, dz] = piece.kind === 'knight' ? [1, 1] : [1, 2];
      const { cell, board } = piece;
      const x = cell.x + (cell.x > 0 ? -dx : dx);
      const z = cell.z + (cell.z > 0 ? -dz : dz);
      at = { x: board.x + x * 1.1, z: board.z + z * 1.1 };
    }
    still(at.x, at.z)(one);
  });
  assert.equal(sum(out), 0, JSON.stringify(hits(out)));
});

// ---------- ลูกเล่นท่าเก่า ----------
test('นักดาบ: คลื่นแตกสอง · รอยถัดไปแรงขึ้น · การ์ดแตก · วงแสงฟื้นเลือด · คืนคูลดาวน์ · เกจจากกระจก', () => {
  const wave = duel('riftwave', 12);
  wave.press();
  assert.equal(wave.run(1500, still(5, -6)).filter((e) => e.type === 'shot').length, 3);
  const cut = duel('riftcut', 4);
  act(cut.match, 'b', 'block', cut.now);
  cut.press();
  assert.equal(arts(cut.run(1200, still(0, 4)), 'shatter').length, 1);
  assert.equal(act(cut.match, 'b', 'block', cut.now), null, 'การ์ดแตกแล้วยกทันทีไม่ได้');
  const glow = duel('daybreak', 3);
  glow.a.hp = 50;
  glow.press();
  glow.run(1400);
  glow.run(3200, (d) => { d.a.pose = { ...d.a.pose, x: 0, z: 3 }; still(8, 8)(d); });
  assert.ok(glow.a.hp >= 60 && glow.a.hp <= 62, String(glow.a.hp));
  const step = duel('riftstep', 3);
  step.press();
  assert.equal(arts(step.run(600, still(0, 3)), 'cd')[0].ms, -SKILLS.riftstep.refund);
  assert.ok(step.a.skillReadyAt - COUNTDOWN_MS === SKILLS.riftstep.cd - SKILLS.riftstep.refund);
  const mirror = duel('parry', 1.4, { foe: 'dagger' });
  mirror.press();
  attack(mirror.match, 'b', Math.PI, mirror.now);
  mirror.run(500);
  assert.ok(mirror.a.gauge >= SKILLS.parry.gain);
});

test('นักฆ่า: ระเบิดเงา · ดูดเลือด · ตราเต็ม · มีดครบสามเลือดไหล · ปิดฉากคนเลือดน้อย', () => {
  const bomb = duel('shadow', 1);
  bomb.press();
  bomb.run(200);
  bomb.press();
  assert.ok(hits(bomb.run(900, still(0, 0.8))).some((h) => h.dmg === SKILLS.shadow.bomb.dmg));
  const rush = duel('bloodrush', 1.2);
  rush.a.hp = 50;
  rush.press();
  const dealt = sum(rush.run(1800, still(0, 1.2)));
  assert.equal(rush.a.hp, 50 + Math.round(dealt * SKILLS.bloodrush.drain));
  const moon = duel('redmoon', 3);
  moon.press();
  moon.run(2500, still(0, 3));
  assert.equal(moon.a.stack, PASSIVES.dagger.max);
  const fan = duel('bloodfan', 1.2);
  fan.press();
  assert.ok(fan.run(700, still(0, 1.2)).some((e) => e.step === 'pin'));
  assert.ok(fan.b.bleedUntil > fan.now);
  const low = duel('nightline', 3);
  low.b.hp = 60;
  low.press();
  assert.ok(hits(low.run(2000, still(0, 3))).some((h) => h.executed && h.dmg === 18));
});

test('คนเถื่อน: ฟ้าผ่าขากลับ · แท่งปลายแรงสุด · ลาวาเผาแต่ไม่ฆ่า · หินกระเด็น · ไฟร้อนขึ้น · คลื่นดินลูกสอง', () => {
  const thrown = duel('thrown', 3);
  thrown.press();
  assert.ok(hits(thrown.run(1600, still(0, 3))).some((h) => h.stun));
  const tip = duel('faultline', 6);
  tip.press();
  assert.equal(hits(tip.run(1400, still(0, 6)))[0].dmg, SKILLS.faultline.dmg + SKILLS.faultline.tip);
  const lava = duel('eruption', 4);
  lava.press();
  lava.run(1500);
  lava.b.hp = 3;
  assert.ok(lava.run(3500, still(0, 4)).some((e) => e.type === 'dot'));
  assert.ok(lava.b.burnUntil > 0, 'เหยียบลาวาแล้วติดไฟ');
  assert.equal(lava.b.hp, 1);
  const rock = duel('gravity', 3);
  rock.press();
  assert.equal(rock.run(2500, still(8, 8)).filter((e) => e.type === 'shot').length, SKILLS.gravity.shards.count);
  const fire = duel('firewheel', 1.5);
  fire.press();
  const burnt = hits(fire.run(3500, still(0, 1.5))).map((h) => h.dmg);
  assert.ok(burnt[1] > burnt[0] && burnt[2] > burnt[1], burnt.join());
  const quake = duel('leap', 8);
  quake.press();
  const land = quake.a;
  const wave = hits(quake.run(1600, (d) => still(land.pose.x + 2.6, land.pose.z)(d)));
  assert.equal(wave.length, 1);
  assert.equal(wave[0].dmg, SKILLS.leap.quake.dmg);
});

test('นักธนู: พายุเคลื่อนที่ · ชนขอบมึน · ยิ่งไกลยิ่งแรง · ลมส่งตลอดที่นกบิน · ติดกับดักแล้วธนูแรงขึ้น · เด้งขอบ', () => {
  const storm = duel('cyclone', 4);
  storm.press();
  const pull = storm.run(700, still(0, 4)).find((e) => e.type === 'pull');
  assert.ok(pull.vz > 1);
  const push = duel('galepush', 3, { a: { x: 0, z: 4 } });
  push.press();
  const crash = hits(push.run(1200, still(0, 7)));
  assert.ok(crash.some((h) => h.dmg === SKILLS.galepush.crash.dmg && h.stun));
  const near = duel('skybeam', 2, { a: { x: 0, z: -7 } });
  near.press();
  const far = duel('skybeam', 11, { a: { x: 0, z: -7 } });
  far.press();
  assert.ok(sum(far.run(2000, still(0, 4))) > sum(near.run(2000, still(0, -5))) * 1.2);
  const bird = duel('stormbird', 5);
  bird.press();
  bird.run(300, still(8, 8));
  assert.ok(bird.a.windUntil > bird.now + 500);
  const trap = duel('trap', 6);
  trap.press();
  const at = { ...trap.a.pose };
  trap.run(300);
  trap.a.pose = { ...at, z: -4 }; // ถอยออกก่อนกับดักทำงาน ไม่งั้นเหยียบเอง
  trap.run(1300);
  trap.run(100, still(at.x, at.z));
  const plain = hits(trap.run(1500, (d) => { still(at.x, at.z)(d); attack(d.match, 'a', 0, d.now); })).filter((h) => h.weapon === 'bow');
  assert.ok(plain[0].exposed && plain[0].dmg > plain[1].dmg, JSON.stringify(plain));
  const bounce = duel('volley', 4, { a: { x: 0, z: 6 } });
  bounce.press(0);
  assert.equal(bounce.run(1500, still(-8, -8)).filter((e) => e.type === 'shot').length, 6);
});

test('จอมเวท: กลืนลูกยิง · ล้างสถานะ · ทรายถ่วงสกิล · หยุดเวลาหมดแรง · ดาวพุ่งใส่ · ด้ายขาด', () => {
  const hole = duel('blackhole', 4, { foe: 'bow' });
  hole.press();
  const ev = hole.run(2600, (d) => { still(0, 4)(d); attack(d.match, 'b', Math.PI, d.now); });
  assert.ok(ev.some((e) => e.type === 'shotEnd' && e.why === 'swallow'));
  assert.ok(hits(ev).some((h) => h.dmg > SKILLS.blackhole.dmg));
  const back = duel('rewind', 5);
  back.run(1000);
  Object.assign(back.a, { slowUntil: back.now + 5000, poisonUntil: back.now + 5000, dotAt: back.now + 900 });
  back.press();
  back.run(700);
  assert.equal(back.a.slowUntil + back.a.poisonUntil + back.a.dotAt, 0);
  const sand = duel('sandglass', 4);
  sand.press();
  const stolen = sand.run(2500, still(0, 4));
  assert.equal(arts(stolen, 'cd')[0].target, 'b');
  assert.ok(sand.b.skillReadyAt > COUNTDOWN_MS + SKILLS.sandglass.steal);
  const stop = duel('timestop', 3);
  stop.run(2600, still(0, 3)); // ยืนที่เดิมมานานพอ จุดที่ถูกลากกลับจึงเป็นที่เดิม
  stop.press();
  stop.run(3200, still(0, 3));
  assert.ok(stop.b.stamina < 90);
  const star = duel('orbit', 6);
  star.press();
  assert.equal(star.run(3600, still(3, 5)).filter((e) => e.type === 'shot' && e.kind === 'star').length, SKILLS.orbit.fling.count);
  const loom = duel('loom', 5);
  loom.press();
  const cuts = hits(loom.run(SKILLS.loom.windup + 4 * SKILLS.loom.every + SKILLS.loom.snap.wait + 200, still(0, 5)));
  assert.equal(cuts.at(-1).dmg, SKILLS.loom.snap.dmg);
});

test('ทุกท่าในคลังออกได้จริงและจบเองโดยไม่ทิ้งของค้าง', () => {
  for (const key of CLASS_KINDS.flatMap((cls) => Object.values(SKILL_POOL[cls]).flat())) {
    if (key === 'riftburst') continue; // ต้องมีรอยแยกก่อน
    const d = duel(key, 3);
    assert.ok(d.press(), key);
    d.run(9000);
    const { field } = d.match;
    assert.equal(d.match.pending.length + field.walls.length + field.jellies.length + field.patches.length + field.pulls.length, 0, key);
    assert.equal(d.b.carry, null, key);
    for (const f of [d.a, d.b]) assert.ok(Number.isFinite(f.hp) && f.hp >= 0 && f.hp <= hpMaxOf(f.cls), key);
  }
});

// ---------- สี่ท่าที่กลับมา (2026-12-26) ----------
test('กระโจนอัสนี: ฟ้าผ่าตามคู่ที่ยืนนิ่งและได้ประจุ · เดินออกหลังลงพื้นไม่โดนสายที่สอง', () => {
  const s = SKILLS.voltleap;
  const one = duel('voltleap', 4);
  assert.ok(one.press());
  const events = one.run(1600, still(0, 4));
  assert.equal(sum(events), s.dmg + s.chase.dmg);
  assert.equal(arts(events, 'chase').length, 1);
  const withoutBolt = duel('voltleap', 4);
  withoutBolt.press();
  const away = withoutBolt.run(1600, (d) => (d.now - COUNTDOWN_MS <= s.windup + 60 ? still(0, 4)(d) : still(0, 7.4)(d)));
  assert.equal(sum(away), s.dmg);
  assert.ok(one.a.stack >= withoutBolt.a.stack + s.chase.charge, 'สายที่สองต้องให้ประจุ');
});
test('กระโจนอัสนี: ไม่มีใครอยู่ในระยะ = ไม่มีฟ้าผ่าตาม', () => {
  const d = duel('voltleap', 8.5, { a: { x: 0, z: -8 } });
  d.press(Math.PI / 2);
  assert.equal(arts(d.run(1600, still(-8, 8)), 'chase').length, 0);
});
test('ค้อนเทพสายฟ้า: ยืนกลางวงโดนครบสามชั้น · ประจุถูกใช้หมดและเพิ่มแค่ทีแรก · ออกนอกวงแรกเหลือสองชั้น', () => {
  const s = SKILLS.thundergod;
  const base = s.hits.reduce((n, h) => n + h.dmg, 0);
  const plain = duel('thundergod', 3);
  plain.press();
  assert.equal(sum(plain.run(2600, still(0, 3))), base);
  const charged = duel('thundergod', 3);
  charged.a.stack = 3;
  charged.press();
  assert.equal(charged.a.stack, 0);
  assert.equal(sum(charged.run(2600, still(0, 3))), base + 3 * s.overload);
  const edge = duel('thundergod', 3);
  edge.press();
  assert.equal(sum(edge.run(2600, still(2.4, 3))), s.hits[1].dmg + s.hits[2].dmg);
});
test('ก้าวลม: ถอยไปจุดเดียวกับที่ทุกเครื่องคำนวณ ได้ลมส่ง · ขาถูกตรึงใช้ไม่ได้', () => {
  const s = SKILLS.windstep;
  const d = duel('windstep', 3);
  const res = d.press();
  assert.ok(res.hop && Math.abs(res.z + s.back) < 0.25, `ลงที่ ${res.z}`);
  setPose(d.match, 'a', { x: res.x, z: res.z, y: 0, ry: 0 });
  assert.ok(hits(d.run(900, still(0, 3))).length >= 1);
  assert.ok(d.a.windUntil > d.now);
  const stuck = duel('windstep', 3);
  stuck.a.rootUntil = stuck.now + 1000;
  assert.equal(stuck.press(), null);
});
test('ฝนดาวตก: อยู่กลางวงโดนทั้งดวงเล็กและดวงปิด · ออกจากวงก่อนไม่โดนเลย · ธนูที่โดนตอนฟ้าเปิดเรียกดาวเพิ่ม', () => {
  const s = SKILLS.starfall;
  const inside = duel('starfall', 4);
  const res = inside.press();
  assert.equal(res.drops.length, s.count);
  const total = sum(inside.run(4000, still(0, 4)));
  assert.ok(total >= s.finale.dmg + s.dmg && total <= 60, `ได้ ${total}`);
  const outside = duel('starfall', 4);
  outside.press();
  assert.equal(sum(outside.run(4000, (d) => { if (d.now - COUNTDOWN_MS > 400) still(6, 6)(d); })), 0);
  const more = duel('starfall', 3);
  more.press();
  more.run(s.windup + 700, still(0, 7.9));
  assert.ok(attack(more.match, 'a', 0, more.now));
  const after = more.run(1600, still(0, 7.9));
  assert.equal(arts(after, 'skyfire').length, 1);
  assert.ok(hits(after).some((h) => h.dmg === s.skyfire.dmg));
});
