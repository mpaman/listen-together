// วัดว่า "คนจริง" ตีโดนกี่ % เมื่อคู่เดินหลบไปมา (จำลองหน่วงเน็ต + ตัวคู่ที่ลื่นตามหลังในจอคนตี)
// ใช้: node tools/duel-sim/hitrate.mjs [หน่วงเน็ตขาเดียว ms=40] [ความเร็วคู่ m/s=4.2] [ตีกี่ที=400]
// คนตี: เดินเข้าหา "ภาพที่ตัวเองเห็น" แล้วตีเมื่อเห็นว่าเข้าระยะ · คู่: วิ่งซ้ายขวา/เข้าออกสุ่ม ไม่กลิ้งไม่บล็อก
import { attack, createArena, createMatch, setPose, stepDuel } from '../../server/duel.js';
import { CLASS_KINDS, clampArena, COUNTDOWN_MS, WEAPONS } from '../../public/arena-rules.js';

const [ping = 40, speed = 4.2, swings = 400] = process.argv.slice(2).map(Number);
const DT = 10;
const SEND = 75;
const SMOOTH = Number(process.env.SMOOTH ?? 16); // ตัวคูณความไวที่ภาพคู่ตามทัน (updateOthers)

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function run(cls, seed) {
  const rand = seeded(seed);
  const arena = createArena({ map: 'stone' });
  const m = createMatch(arena, [{ id: 'A', name: 'A', cls }, { id: 'B', name: 'B', cls: 'sword' }], 0, { practice: true });
  stepDuel(arena, COUNTDOWN_MS, 0.05);
  m.obstacles = []; // ไม่ให้เสาบังปนกับผลที่อยากวัด
  const w = WEAPONS[cls];
  const want = w.type === 'shot' ? 5.5 : w.type === 'slam' ? w.range : w.range * 0.75;
  const A = { x: 0, z: 3 };
  const B = { x: 0, z: 0 };
  const seen = { ...B, tx: 0, tz: 0 }; // ภาพคู่ในจอ A
  const wire = []; // ข้อความกลางทาง { at, fn }
  let now = COUNTDOWN_MS;
  let dir = 0;
  let turnAt = 0;
  let readyAt = now;
  let done = 0;
  let hits = 0;
  let sentA = 0;
  let sentB = 0;
  let kb = null;
  const move = (p, dx, dz) => {
    const x = clampArena(p.x + dx);
    const z = clampArena(p.z + dz);
    p.x = x;
    p.z = z;
  };
  while (done < swings && now < 900_000) {
    now += DT;
    const dt = DT / 1000;
    if (now >= turnAt) { dir = rand() * Math.PI * 2; turnAt = now + 350 + rand() * 600; if (Math.hypot(B.x, B.z) > 4.5) dir = Math.atan2(-B.x, -B.z); }
    move(B, Math.sin(dir) * speed * dt, Math.cos(dir) * speed * dt);
    if (kb) { const k = kb; wire.push({ at: now + ping, fn: () => move(B, k.kx * k.knock, k.kz * k.knock) }); kb = null; }
    // ภาพคู่ลื่นตามหลัง
    const k = 1 - Math.exp(-dt * SMOOTH);
    seen.x += (seen.tx - seen.x) * k;
    seen.z += (seen.tz - seen.z) * k;
    const dx = seen.x - A.x;
    const dz = seen.z - A.z;
    const d = Math.hypot(dx, dz) || 1;
    const ry = Math.atan2(dx, dz);
    const step = d > want + 0.1 ? 1 : d < want - 0.4 ? -1 : 0;
    move(A, (dx / d) * step * 4.2 * w.move * dt, (dz / d) * step * 4.2 * w.move * dt);
    if (now >= sentA + SEND) { sentA = now; const p = { x: A.x, y: 0, z: A.z, ry }; wire.push({ at: now + ping, fn: () => setPose(m, 'A', p, now) }); }
    if (now >= sentB + SEND) { sentB = now; const p = { x: B.x, y: 0, z: B.z, ry: 0 }; wire.push({ at: now + ping, fn: () => setPose(m, 'B', p, now) }, { at: now + ping * 2, fn: () => { seen.tx = p.x; seen.tz = p.z; } }); }
    const reach = w.type === 'shot' ? d < 9 : w.type === 'slam' ? Math.abs(d - w.range) < w.radius * 0.7 : d < w.range;
    if (reach && now >= readyAt) {
      readyAt = now + w.cooldown + 60;
      wire.push({ at: now + ping, fn: () => { if (attack(m, 'A', ry, now)) done += 1; } });
    }
    for (let i = 0; i < wire.length; i += 1) if (wire[i].at <= now) { wire[i].fn(); wire.splice(i, 1); i -= 1; }
    if (now % 50 === 0) for (const e of stepDuel(arena, now, 0.05)) if (e.type === 'hit' && e.by === 'A') { hits += 1; kb = e; }
  }
  return Math.round((hits / done) * 100);
}

console.log(`หน่วง ${ping} ms · คู่เดิน ${speed} m/s`);
for (const cls of CLASS_KINDS) console.log(cls.padEnd(8), `${Math.round([11, 222, 3333].reduce((s, x) => s + run(cls, x), 0) / 3)}%`);
