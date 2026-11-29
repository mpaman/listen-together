// บล็อก/ปัด/สวน คุ้มไหม: ให้แต่ละอาชีพตีรัวใส่เป้า 20 วิ เทียบ 3 แบบ
// ยืนเฉย · ยกการ์ดค้าง · ปัดทุกครั้งที่ทัน (ยกการ์ด 150 ms ก่อนโดน) แล้วสวนกลับ
// ใช้: npm run sim:block -- [อาชีพของคนรับ=sword] [--json]
// "ปัดทุกครั้ง" คือเพดานของคนเล่นเก่งมาก · คนจริงอยู่ระหว่างยกการ์ดค้างกับปัด
import { act, attack, createArena, createMatch, setPose, stepDuel } from '../../server/duel.js';
import { CLASS_KINDS, CLASS_NAMES, COUNTDOWN_MS, PERFECT_BLOCK, WEAPONS } from '../../public/arena-rules.js';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
const defender = args[0] ?? 'sword';
const SECS = 20;
const LEAD_MS = 150; // ยกการ์ดก่อนโดนกี่ ms (ต้องน้อยกว่า PERFECT_BLOCK.window)
const STEP_MS = 10;

function run(attacker, mode) {
  const arena = createArena({ map: 'stone' });
  const match = createMatch(arena, [{ id: 'A', name: 'A', cls: attacker }, { id: 'B', name: 'B', cls: defender }], 0);
  const ranged = WEAPONS[attacker].type === 'shot';
  // ยืนห่างพอให้ท่าของคนตีโดน: ยิงไกล 6 m · ทุบพื้น 1.6 m · ประชิดในระยะอาวุธ
  const gap = ranged ? 6 : WEAPONS[attacker].type === 'slam' ? 1.6 : Math.min(1.4, WEAPONS[attacker].range - 0.3);
  let now = COUNTDOWN_MS;
  stepDuel(arena, now, 0.05);
  if (mode === 'block') act(match, 'B', 'block', now - 1000, true); // ยกไว้นานแล้ว = บล็อกธรรมดา ไม่ใช่ปัด
  const r = { taken: 0, dealt: 0, stunnedMs: 0, parried: 0 };
  const B = match.fighters.B;
  for (const end = now + SECS * 1000; now < end;) {
    now += STEP_MS;
    setPose(match, 'A', { x: 0, y: 0, z: 0, ry: 0 });
    setPose(match, 'B', { x: 0, y: 0, z: gap, ry: Math.PI });
    match.fighters.A.hp = 100; // ไม่ให้แมตช์จบกลางทาง นับดาเมจรวมแทน
    B.hp = 100;
    attack(match, 'A', 0, now);
    if (now < match.fighters.A.stunUntil) r.stunnedMs += STEP_MS;
    if (mode === 'parry') {
      // ท่าประชิดดูจากเวลาโดน (pending) · ลูกยิงดูจากเวลาลูกถึงตัว
      const soon = match.pending.some((p) => p.by === 'A' && !ranged && p.at > now && p.at - now <= LEAD_MS)
        || match.shots.some((s) => s.by === 'A' && ((gap - s.z) / Math.abs(s.vz)) * 1000 <= LEAD_MS);
      if (soon && !B.blocking) act(match, 'B', 'block', now, true);
      if (!soon && B.blocking && now > B.perfectReadyAt - PERFECT_BLOCK.rearm + 300) act(match, 'B', 'block', now, false);
      if (now < B.riposteUntil) {
        if (B.blocking) act(match, 'B', 'block', now, false);
        attack(match, 'B', Math.PI, now);
      }
    }
    for (const e of stepDuel(arena, now, STEP_MS / 1000)) {
      if (e.type !== 'hit') continue;
      if (e.target === 'B') {
        r.taken += e.dmg;
        if (e.perfect) r.parried += 1;
      } else if (e.by === 'B') r.dealt += e.dmg;
    }
  }
  return r;
}

const rows = CLASS_KINDS.map((cls) => {
  const none = run(cls, 'none');
  const block = run(cls, 'block');
  const parry = run(cls, 'parry');
  return {
    cls, name: CLASS_NAMES[cls] ?? cls, none: none.taken, block: block.taken, parry: parry.taken,
    blockSaves: Math.round((1 - block.taken / Math.max(1, none.taken)) * 100), parried: parry.parried,
    riposteDmg: parry.dealt, attackerStunnedSec: +(parry.stunnedMs / 1000).toFixed(1),
  };
});

if (asJson) console.log(JSON.stringify({ defender, secs: SECS, rows }));
else {
  console.log(`คนรับถือ ${CLASS_NAMES[defender] ?? defender} · โดนตีรัว ${SECS} วิ · ตัวเลข = เลือดที่เสียรวม`);
  console.log('  คนตี        ยืนเฉย  ยกการ์ด (ลด%)   ปัด  สวนคืน  คนตีมึน');
  for (const r of rows) {
    console.log(`  ${r.name.padEnd(10)} ${String(r.none).padStart(6)} ${String(r.block).padStart(8)} (${String(r.blockSaves).padStart(2)}%) ${String(r.parry).padStart(5)} ${String(r.riposteDmg).padStart(7)}   ${r.attackerStunnedSec} วิ`);
  }
}
