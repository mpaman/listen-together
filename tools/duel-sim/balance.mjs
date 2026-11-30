// จำลองบอทสู้บอททุกคู่อาชีพ วัดอัตราชนะ (ไว้ปรับสมดุลตัวเลขใน public/arena-rules.js)
// ใช้: npm run sim:balance -- [ระดับ=normal] [แมตช์ต่อคู่=60] [--json]
// ระดับ: easy / normal / hard · ตั้ง PARRY=0 เพื่อปิดการปัดของบอท (ดูว่าความเอียงมาจากการปัดไหม)
// ⚠️ บอทเป็นตัวแทนคนเล่นได้แค่คร่าวๆ · ซีดสุ่มอย่างเดียวก็เอียงได้ ±10% → ใช้ 60 แมตช์ขึ้นไป
// ⚠️ เมนูเกมเปิดให้สู้แค่ระดับ normal → ยึด normal เป็นหลัก (11-29: hard เอียงสายยิงเพราะบอทถอยหลบเก่ง ไม่ใช่เพราะตัวเลข)
import { createArena, createMatch, stepDuel } from '../../server/duel.js';
import { BOT_LEVELS, createBrain, stepBot } from '../../server/duel-bot.js';
import { CLASS_KINDS, CLASS_NAMES, COUNTDOWN_MS, FIGHT_MS } from '../../public/arena-rules.js';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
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
  const match = createMatch(arena, [{ id: 'npc:A', name: 'A', cls: clsA }, { id: 'npc:B', name: 'B', cls: clsB }], 0);
  const brains = { 'npc:A': createBrain(level, seeded(seed)), 'npc:B': createBrain(level, seeded(seed * 7 + 3)) };
  const dealt = { 'npc:A': 0, 'npc:B': 0 };
  let now = 0;
  while (match.phase !== 'over' && now < COUNTDOWN_MS + FIGHT_MS + 2000) {
    now += 50;
    for (const id of ['npc:A', 'npc:B']) {
      match.brain = brains[id];
      match.botId = id;
      stepBot(match, id, now, 0.05);
    }
    for (const e of stepDuel(arena, now, 0.05)) if (e.type === 'hit') dealt[e.by] += e.dmg;
  }
  return { winner: match.winnerId ?? null, dealt, ms: now - COUNTDOWN_MS };
}

const stats = Object.fromEntries(CLASS_KINDS.map((k) => [k, { w: 0, d: 0, n: 0, dmg: 0, ms: 0 }]));
const grid = {};
for (const a of CLASS_KINDS) for (const b of CLASS_KINDS) {
  if (a === b) continue;
  let score = 0;
  for (let g = 0; g < games; g += 1) {
    // สลับฝั่งเกิดทุกเกม กันได้เปรียบจากจุดเกิด
    const flip = g % 2 === 1;
    const r = flip ? fight(b, a, 1000 + g) : fight(a, b, 1000 + g);
    const mine = flip ? 'npc:B' : 'npc:A';
    const s = stats[a];
    if (r.winner === mine) { score += 1; s.w += 1; } else if (!r.winner) { score += 0.5; s.d += 1; }
    s.n += 1;
    s.dmg += r.dealt[mine];
    s.ms += r.ms;
  }
  grid[`${a}>${b}`] = Math.round((score / games) * 100);
}

const rows = CLASS_KINDS.map((k) => ({
  cls: k, name: CLASS_NAMES[k] ?? k, win: Math.round((stats[k].w / stats[k].n) * 100), draws: stats[k].d,
  dmgPerGame: Math.round(stats[k].dmg / stats[k].n), avgSec: Math.round(stats[k].ms / stats[k].n / 1000),
})).sort((x, y) => y.win - x.win);

if (asJson) console.log(JSON.stringify({ level, games, rows, grid }));
else {
  console.log(`ระดับ ${level} · ${games} แมตช์ต่อคู่ · อัตราชนะรวม (เป้า 40–60%)`);
  for (const r of rows) {
    const flag = r.win > 60 || r.win < 40 ? '  <- เอียง' : '';
    console.log(`  ${r.name.padEnd(10)} ${String(r.win).padStart(3)}%  ดาเมจ/เกม ${String(r.dmgPerGame).padStart(3)}  เฉลี่ย ${r.avgSec} วิ${flag}`);
  }
  console.log('\nตาราง แถวชนะคอลัมน์กี่ % (50 = สูสี)');
  console.log('          ' + CLASS_KINDS.map((k) => k.slice(0, 6).padStart(7)).join(''));
  for (const a of CLASS_KINDS) console.log(a.padEnd(10) + CLASS_KINDS.map((b) => (a === b ? '-' : String(grid[`${a}>${b}`])).padStart(7)).join(''));
}
