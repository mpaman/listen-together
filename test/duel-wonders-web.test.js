// สกิลชุดที่ 4 ฝั่งหน้าเว็บ: เล่นบอทสู้บอทจริงแล้วส่งเหตุการณ์จาก server เข้าหน้าเว็บทั้งหมด
// จับกรณีที่สองฝั่งพูดไม่ตรงกัน (ชื่อช่วงใหม่ พิกัดไม่มา ภาพค้างหลังจบ)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { aheadOf, ARENA_HALF, CLASS_KINDS, cleanSkills, COUNTDOWN_MS, graspAt, SKILL_POOL, SKILLS } from '../public/arena-rules.js';
import { createDuelVfx } from '../public/duel-vfx.js';
import { carryAt, createDuelWonders } from '../public/lounge-duelwonders.js';
import { createArena, createMatch, stepDuel } from '../server/duel.js';
import { createBrain, stepBot } from '../server/duel-bot.js';
import { carriedAt } from '../server/duel-wonders.js';

const DT = 0.05;
const seeded = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const silent = () => new Proxy({}, { get: () => () => {} });
const actor = (kind) => ({ pos: new Vector3(), viewY: 0, ry: 0, target: null, av: { held: () => kind, play() {} } });

// เล่นหนึ่งแมตช์ คืนชื่อช่วงของท่าที่หน้าเว็บได้รับ
function playMatch(a, b, seed) {
  const ids = ['npc:A', 'npc:B'];
  const arena = createArena({ map: 'stone' });
  const match = createMatch(arena, [{ id: ids[0], name: 'A', cls: a.cls, skills: a.skills }, { id: ids[1], name: 'B', cls: b.cls, skills: b.skills }], 0);
  const brains = ids.map((_, i) => createBrain('normal', seeded(seed + i * 77)));
  const avatars = new Map([[ids[0], actor(a.cls)], [ids[1], actor(b.cls)]]);
  const vfx = createDuelVfx({ scene: new Scene(), sfx: silent(), fx: silent(), env: { alive: () => true, shake() {}, calm: () => false } });
  vfx.warm();
  let walls = [];
  const got = { miss: 0 };
  const count = (k) => () => { got[k] = (got[k] ?? 0) + 1; };
  const wonders = createDuelWonders({
    avatars, myId: () => ids[0], vfx, toWorld: (x, z) => ({ x, z }), viewing: () => true, setWalls: (boxes) => { walls = boxes; },
    text: (entry, word) => assert.ok(entry && word, 'ข้อความต้องมีเจ้าของ'),
    on: { carried: count('carried'), miss: count('miss'), busy: count('busy'), shatter: count('shatter'), blind: count('blind'), cd: count('cd') },
  });
  const seen = new Set();
  let now = 0;
  while (match.phase !== 'over' && now < COUNTDOWN_MS + 45000) {
    now += DT * 1000;
    const events = [...stepDuel(arena, now)];
    ids.forEach((id, i) => {
      match.brain = brains[i];
      match.botId = id;
      events.push(...stepBot(match, id, now, DT));
      const e = avatars.get(id);
      const { pose } = match.fighters[id];
      Object.assign(e.pos, { x: pose.x, y: pose.y, z: pose.z });
      e.ry = pose.ry;
    });
    for (const ev of events) {
      if (ev.type !== 'art') continue;
      seen.add(`${ev.skill}.${ev.step}`);
      wonders.art(ev);
    }
    assert.equal(walls.length, match.field.walls.length, 'กำแพงสองฝั่งต้องเท่ากัน');
    vfx.update(DT);
  }
  wonders.clear();
  vfx.clear();
  for (let t = 0; t < 1; t += DT) vfx.update(DT);
  assert.equal(vfx.stats().pieces, 0, 'ล้างแล้วต้องไม่เหลือภาพ');
  return seen;
}

const allSeen = new Set();
for (const [i, cls] of CLASS_KINDS.entries()) test(`${cls}: เหตุการณ์จาก server ทุกช่วงเล่นบนหน้าเว็บได้`, () => {
  const foeCls = CLASS_KINDS[(i + 1) % CLASS_KINDS.length];
  const { skill, ult } = SKILL_POOL[cls];
  // จับคู่ให้ทุกท่าของอาชีพนี้ได้ลงสนาม
  for (let n = 0; n < skill.length; n += 1) {
    const skills = cleanSkills(cls, { q: skill[n], r: skill[(n + 1) % skill.length], v: ult[n % ult.length] });
    for (const s of playMatch({ cls, skills }, { cls: foeCls }, 11 + n * 5 + i * 101)) allSeen.add(s);
  }
});

test('แมตช์ข้างบนได้เจอช่วงของท่าหลายแบบจริง ไม่ใช่ผ่านเพราะไม่มีอะไรเกิด', () => {
  assert.ok(allSeen.size >= 10, [...allSeen].join(' '));
});

test('คนถูกลากหรือถูกยก อยู่จุดเดียวกันทั้ง server กับหน้าเว็บตลอดทาง', () => {
  const s = SKILLS.titanhand;
  const from = { x: 0.4, z: 3 };
  const mid = { x: 0, z: 3 };
  const cases = [
    { from, to: { x: 0, z: 1 }, ms: 420 },
    { from, to: aheadOf(mid, 0.6, graspAt(s, s.slamAt).out), ms: s.slamAt - s.windup, hold: { ...mid, ry: 0.6, at: s.windup } },
  ];
  for (const c of cases) for (let t = 0; t < c.ms; t += 40) {
    const web = carryAt({ ...c, wait: 200 }, 200 + t);
    const srv = carriedAt({ ...c, start: 1000 }, 1000 + t);
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(web[k] - srv[k]) < 1e-6, `${k} ที่ ${t} ms`);
    assert.ok(Math.abs(web.x) < ARENA_HALF, 'ไม่หลุดลาน');
  }
});
