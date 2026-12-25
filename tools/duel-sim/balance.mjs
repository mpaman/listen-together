// จำลองบอทสู้บอททุกคู่อาชีพ วัดอัตราชนะ (ไว้ปรับสมดุลตัวเลขใน public/arena-rules.js)
// ใช้: npm run sim:balance -- [ระดับ=normal] [แมตช์ต่อคู่=60] [--json] [--mix]
// --mix = สุ่มชุดสกิลจากคลังทุกเกม แล้วบอกอัตราชนะของแต่ละท่า (ไม่ใส่ = ทุกคนใช้ชุดเริ่มต้น)
// ระดับ: easy / normal / hard · ตั้ง PARRY=0 เพื่อปิดการปัดของบอท (ดูว่าความเอียงมาจากการปัดไหม)
// ⚠️ บอทเป็นตัวแทนคนเล่นได้แค่คร่าวๆ · ซีดสุ่มอย่างเดียวก็เอียงได้ ±10% → ใช้ 60 แมตช์ขึ้นไป
// ⚠️ เมนูเกมเปิดให้สู้แค่ระดับ normal → ยึด normal เป็นหลัก (11-29: hard เอียงสายยิงเพราะบอทถอยหลบเก่ง ไม่ใช่เพราะตัวเลข)
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createArena, createMatch, stepDuel } from '../../server/duel.js';
import { BOT_LEVELS, createBrain, stepBot } from '../../server/duel-bot.js';
import { CLASS_KINDS, CLASS_NAMES, cleanSkills, COUNTDOWN_MS, FIGHT_MS, poolFor, SLOTS } from '../../public/arena-rules.js';

// แบ่งคู่ให้หลายเธรดเล่นพร้อมกัน (แต่ละแมตช์ไม่เกี่ยวกัน ซีดเดิมได้ผลเดิม) · เหลือ 3 คอร์ไว้ให้เครื่อง
const THREADS = Math.max(1, availableParallelism() - 3);
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
const mix = process.argv.includes('--mix');
const level = args[0] ?? 'normal';
const games = Number(args[1] ?? 60);
if (!BOT_LEVELS[level] || level === 'dummy') throw new Error(`ไม่มีระดับ ${level}`);
if (process.env.PARRY) BOT_LEVELS[level].parry = Number(process.env.PARRY);

// สุ่มแบบกำหนดผลได้ รันซ้ำได้ผลเดิม
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// สู้ 1 แมตช์: บอท 2 ตัวใช้ match เดียวกัน สลับ brain/botId ก่อนเรียก stepBot ทีละฝั่ง (โค้ดบอทรองรับแค่บอทตัวเดียวต่อแมตช์)
function fight(clsA, clsB, seed) {
  const arena = createArena({ map: 'stone' });
  const pick = seeded(seed * 13 + 5);
  const kit = (cls) => (mix ? cleanSkills(cls, Object.fromEntries(SLOTS.map((slot) => [slot, poolFor(cls, slot)[Math.floor(pick() * poolFor(cls, slot).length)]]))) : undefined);
  const kits = { 'npc:A': kit(clsA), 'npc:B': kit(clsB) };
  const match = createMatch(arena, [{ id: 'npc:A', name: 'A', cls: clsA, skills: kits['npc:A'] }, { id: 'npc:B', name: 'B', cls: clsB, skills: kits['npc:B'] }], 0);
  const brains = { 'npc:A': createBrain(level, seeded(seed)), 'npc:B': createBrain(level, seeded(seed * 7 + 3)) };
  const dealt = { 'npc:A': 0, 'npc:B': 0 };
  const used = { 'npc:A': {}, 'npc:B': {} }; // ดาเมจแยกตามท่า ไว้ดูว่าท่าไหนแรงเกิน/ไม่มีใครโดน
  let now = 0;
  while (match.phase !== 'over' && now < COUNTDOWN_MS + FIGHT_MS + 2000) {
    now += 50;
    for (const id of ['npc:A', 'npc:B']) {
      match.brain = brains[id];
      match.botId = id;
      stepBot(match, id, now, 0.05);
    }
    for (const e of stepDuel(arena, now, 0.05)) {
      if (e.type !== 'hit') continue;
      dealt[e.by] += e.dmg;
      used[e.by][e.weapon] = (used[e.by][e.weapon] ?? 0) + e.dmg;
    }
  }
  return { winner: match.winnerId ?? null, dealt, used, kits, ms: now - COUNTDOWN_MS };
}

// คู่หนึ่งครบทุกเกม · สลับฝั่งเกิดทุกเกม กันได้เปรียบจากจุดเกิด
function playPair([a, b]) {
  const sum = { a, b, w: 0, d: 0, n: games, dmg: 0, ms: 0, used: {}, by: {} };
  for (let g = 0; g < games; g += 1) {
    const flip = g % 2 === 1;
    const r = flip ? fight(b, a, 1000 + g) : fight(a, b, 1000 + g);
    const mine = flip ? 'npc:B' : 'npc:A';
    if (r.winner === mine) sum.w += 1;
    else if (!r.winner) sum.d += 1;
    sum.dmg += r.dealt[mine];
    for (const key of Object.values(r.kits[mine] ?? {})) {
      sum.by[key] ??= [0, 0];
      sum.by[key][0] += r.winner === mine ? 1 : r.winner ? 0 : 0.5;
      sum.by[key][1] += 1;
    }
    sum.ms += r.ms;
    for (const [key, n] of Object.entries(r.used[mine])) sum.used[key] = (sum.used[key] ?? 0) + n;
  }
  return sum;
}
if (!isMainThread) {
  parentPort.on('message', (pair) => parentPort.postMessage(playPair(pair)));
  parentPort.postMessage(null); // พร้อมรับคู่แรก
  await new Promise(() => {});
}
const queue = CLASS_KINDS.flatMap((a) => CLASS_KINDS.filter((b) => b !== a).map((b) => [a, b]));
const results = [];
await Promise.all(Array.from({ length: Math.min(THREADS, queue.length) }, () => new Promise((done, fail) => {
  const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData });
  worker.on('error', fail);
  worker.on('message', (sum) => {
    if (sum) results.push(sum);
    const pair = queue.shift();
    if (pair) worker.postMessage(pair);
    else worker.terminate().then(done);
  });
})));
const stats = Object.fromEntries(CLASS_KINDS.map((k) => [k, { w: 0, d: 0, n: 0, dmg: 0, ms: 0, used: {} }]));
const grid = {};
for (const r of results) {
  const s = stats[r.a];
  for (const k of ['w', 'd', 'n', 'dmg', 'ms']) s[k] += r[k];
  for (const [key, n] of Object.entries(r.used)) s.used[key] = (s.used[key] ?? 0) + n;
  grid[`${r.a}>${r.b}`] = Math.round(((r.w + r.d / 2) / r.n) * 100);
}

const rows = CLASS_KINDS.map((k) => ({
  cls: k, name: CLASS_NAMES[k] ?? k, win: Math.round((stats[k].w / stats[k].n) * 100), draws: stats[k].d,
  dmgPerGame: Math.round(stats[k].dmg / stats[k].n), avgSec: Math.round(stats[k].ms / stats[k].n / 1000),
  used: Object.entries(stats[k].used).sort((x, y) => y[1] - x[1]).map(([key, n]) => `${key} ${(n / stats[k].n).toFixed(1)}`).join(' '),
})).sort((x, y) => y.win - x.win);

if (asJson) console.log(JSON.stringify({ level, games, rows, grid }));
else {
  console.log(`ระดับ ${level} · ${games} แมตช์ต่อคู่ · อัตราชนะรวม (เป้า 40–60%)`);
  for (const r of rows) {
    const flag = r.win > 60 || r.win < 40 ? '  <- เอียง' : '';
    console.log(`  ${r.name.padEnd(10)} ${String(r.win).padStart(3)}%  ดาเมจ/เกม ${String(r.dmgPerGame).padStart(3)}  เฉลี่ย ${r.avgSec} วิ${flag}\n             ${r.used}`);
  }
  if (mix) {
    const by = {};
    for (const r of results) for (const [key, [w, n]] of Object.entries(r.by)) by[key] = [(by[key]?.[0] ?? 0) + w, (by[key]?.[1] ?? 0) + n];
    for (const cls of CLASS_KINDS) console.log(`  ${cls.padEnd(8)}${SLOTS.slice(1).flatMap((slot) => poolFor(cls, slot)).map((key) => `${key} ${Math.round((by[key][0] / by[key][1]) * 100)}%`).join('  ')}`);
  }
  console.log('\nตาราง แถวชนะคอลัมน์กี่ % (50 = สูสี)');
  console.log('          ' + CLASS_KINDS.map((k) => k.slice(0, 6).padStart(7)).join(''));
  for (const a of CLASS_KINDS) console.log(a.padEnd(10) + CLASS_KINDS.map((b) => (a === b ? '-' : String(grid[`${a}>${b}`])).padStart(7)).join(''));
}
