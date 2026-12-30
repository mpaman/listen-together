// กติกาลานประลอง 1v1 / 2v2 — ใช้ร่วมกันทั้ง server (ตัดสินดาเมจ) และหน้าเว็บ (วาดลาน/โชว์ค่าอาวุธ)
// ไฟล์เดียวกันสองฝั่ง → ตัวเลขไม่มีทางเพี้ยนกัน · ห้ามใช้ DOM/three ในไฟล์นี้ (server import ด้วย)
// พิกัดในไฟล์นี้เป็นพิกัด "ในลาน" (กลางลาน = 0,0) หน้าเว็บค่อยบวกตำแหน่งลานในโลก 3D เอง

export const ARENA_HALF = 9; // ลานสี่เหลี่ยม 18 × 18 m · ลานใหญ่มีขนาดของตัวเอง ใช้ halfOf(obstacles)
export const HP_MAX = 126; // Man ขอเพิ่มเลือด 2026-12-26 (เดิม 100) · ค่ากลาง · เลือดเต็มจริงต่างกันตามอาชีพ ใช้ hpMaxOf(cls)
export const COUNTDOWN_MS = 3000;
export const FIGHT_MS = 120_000; // 1v1
export const TEAM_FIGHT_MS = 180_000; // 2v2 ยาวกว่า เพราะมีล้มแล้วชุบ
export const TEAM_SIZE = 2;
// ลำดับตรงกับ fighter.team · banner = ข้อความป้ายผลกลางจอ
export const TEAMS = [
  { name: 'ทีมแดง', color: 'แดง', banner: 'RED TEAM', hex: 0xe43b44 },
  { name: 'ทีมน้ำเงิน', color: 'น้ำเงิน', banner: 'BLUE TEAM', hex: 0x3b82f6 },
];
// ชุบเพื่อน (2v2): ยืนในระยะ range โดยไม่ออกท่า ครบ ms → ลุกด้วยเลือด hp และกันดาเมจอีก safeMs
export const REVIVE = { range: 1.8, ms: 3000, hp: 45, safeMs: 1000 };
// เหลือคนสุดท้าย: min–max = จำนวนคนรวม NPC · heal/gauge = รางวัลตอนล้มคน · hurt = ตัวคูณดาเมจ (โดนหลายคนรุมจึงลดลง · ยิงไกลลดมากกว่า เพราะยืนห่างแล้วเก็บตกได้) · guard = รับดาเมจกี่เท่าตามอาชีพ (คนเข้าประชิดโดนหลายคนรุมมากกว่าคนยืนยิงห่าง ๆ) · heat = ช่วงเดือดหลังสู้กันนาน
export const FFA = { min: 3, max: 6, heal: 30, gauge: 35, hurt: { near: 0.72, far: 0.48 }, guard: { sword: 0.8, dagger: 0.9, staff: 0.92, hammer: 1, bow: 1.12 }, heatAt: 120_000, heatEvery: 1000, heatDmg: 3 };
// วงพายุของลานใหญ่: เริ่มบีบที่ at เหลือรัศมี to ตอน until · อยู่นอกวงเสีย dmg ทุก every ms · ลานกว้างขึ้นเท่าตัว ถ้าไม่บีบคนจะหนีกันจนหมดเวลา
export const STORM = { at: 30_000, until: 100_000, to: 5, every: 1000, dmg: 5 };
// รัศมีวงหลังสู้มาแล้ว ms · เริ่มที่มุมลาน จึงยังไม่มีใครอยู่นอกวงตอนต้นแมตช์
export function stormRadius(half, ms) {
  const k = Math.min(1, Math.max(0, (ms - STORM.at) / (STORM.until - STORM.at)));
  return half * 1.42 + (STORM.to - half * 1.42) * k;
}
export const RESULT_MS = 5500; // โชว์ผลแพ้ชนะก่อนส่งกลับลานฟังเพลง (เผื่อท่าปิดเกม ~1.6 วิ ให้ดูจบก่อนป้ายผล)
export const BODY_RADIUS = 0.35;
export const BODY_HEIGHT = 1.9;

// ลานประลอง 3 แบบ สุ่มทุกแมตช์ (Man ขอ 11-28 ให้ไม่ซ้ำเดิม) · obstacles = กล่องที่เดินผ่านไม่ได้ + ลูกยิงชนแล้วหาย
// x, z = กลาง · sx, sz = ครึ่งความกว้าง/ลึก · h = ความสูง (ใช้แค่วาด · ชนกันดูแค่แนวราบ)
// จุดเกิด (0, ±6.5) กับกลางลานต้องว่างทุกแบบ (test เช็ค) · ต่างกันที่การเล่น:
//   ลานหิน = เสา 4 มุม หลบลูกยิงได้ · ซากปราสาท = ก้อนใหญ่กลางลานบังสายตา ต้องอ้อมเข้าหา · ทุ่งหิมะ = หินเตี้ยกระจาย ที่โล่งเยอะ ธนูได้เปรียบ
const box = (x, z, sx, sz, h) => ({ x, z, sx, sz, h });
// ขนาดลานติดไปกับชุดสิ่งกีดขวาง ทุกฟังก์ชันที่รับ obstacles จึงรู้ขอบลานเอง · ไม่ได้ผูกไว้ = ลานปกติ
const HALVES = new WeakMap();
const sized = (half, obstacles) => { HALVES.set(obstacles, half); return obstacles; };
export const halfOf = (obstacles) => HALVES.get(obstacles) ?? ARENA_HALF;
// เพิ่มกำแพงของผู้เล่นเข้าไป โดยขนาดลานยังเดิม
export const withWalls = (obstacles, boxes) => (boxes.length ? sized(halfOf(obstacles), [...obstacles, ...boxes]) : obstacles);
// look = หน้าตาที่หน้าเว็บวาด (ไม่มี = ก้อนหินตามธีม) · การชนยังเป็นกล่องเหมือนกันหมด
const prop = (look, ...args) => ({ ...box(...args), look });
const around = (list) => list.flatMap(([x, z, ...rest]) => [[x, z, ...rest], [-z, x, ...[rest[1], rest[0]], ...rest.slice(2)], [-x, -z, ...rest], [z, -x, ...[rest[1], rest[0]], ...rest.slice(2)]]);
export const ARENA_MAPS = {
  stone: {
    name: 'ลานหิน',
    obstacles: [box(-4.5, -4.5, 0.7, 0.7, 2.6), box(4.5, -4.5, 0.7, 0.7, 2.6), box(-4.5, 4.5, 0.7, 0.7, 2.6), box(4.5, 4.5, 0.7, 0.7, 2.6)],
  },
  ruins: {
    name: 'ซากปราสาท',
    obstacles: [box(0, 0, 1.3, 1.3, 2.4), box(-5.5, 0, 0.45, 2.4, 1.8), box(5.5, 0, 0.45, 2.4, 1.8), box(-2.6, -4.2, 0.9, 0.35, 1.2), box(2.6, 4.2, 0.9, 0.35, 1.2)],
  },
  snow: {
    name: 'ทุ่งหิมะ',
    obstacles: [box(-3, -2.5, 0.6, 0.6, 1.3), box(3, 2.5, 0.6, 0.6, 1.3), box(-6, 3, 0.8, 0.5, 1.1), box(6, -3, 0.8, 0.5, 1.1), box(2.8, -5.2, 0.5, 0.5, 1.2), box(-2.8, 5.2, 0.5, 0.5, 1.2)],
  },
};
export const MAP_KINDS = Object.keys(ARENA_MAPS);
// ลานใหญ่ 28 × 28 m ของโหมดเหลือคนสุดท้าย (Man ขอ 2026-12-26) · ของวางสมมาตรสี่ทิศ ทุกจุดเกิดได้เปรียบเท่ากัน
//   โคลอสเซียมร้าง = เสาหินเป็นวงรอบอนุสาวรีย์ ยิงลอดได้แต่ต้องหามุม · สวนศาลเจ้า = กลางโล่ง มีประตูกับพุ่มไม้ให้ซ่อนและดักรอ
const BIG = 14;
Object.assign(ARENA_MAPS, {
  colosseum: {
    name: 'โคลอสเซียมร้าง',
    obstacles: sized(BIG, [
      prop('monument', 0, 0, 1.3, 1.3, 3.6),
      ...around([[2.7, 6.4, 0.55, 0.55, 3.2], [-2.7, 6.4, 0.55, 0.55, 1.3]]).map((p) => prop('column', ...p)),
      ...around([[0, 9.7, 2.1, 0.45, 1.9]]).map((p) => prop('ruin', ...p)),
      ...around([[10.3, 10.3, 0.9, 0.9, 1.2]]).map((p) => prop('rubble', ...p)),
    ]),
  },
  shrine: {
    name: 'สวนศาลเจ้า',
    obstacles: sized(BIG, [
      ...around([[1.8, 6, 0.28, 0.28, 3.3], [-1.8, 6, 0.28, 0.28, 3.3]]).map((p) => prop('gate', ...p)),
      ...around([[6.6, 6.6, 1.8, 0.5, 1.3]]).map((p) => prop('hedge', ...p)),
      ...around([[0, 10.2, 1.1, 0.75, 1.5]]).map((p) => prop('boulder', ...p)),
      ...around([[10, 10, 0.4, 0.4, 1.7]]).map((p) => prop('lantern', ...p)),
    ]),
  },
});
export const BIG_MAPS = ['colosseum', 'shrine'];
export const isBigMap = (map) => BIG_MAPS.includes(map);
export const pickMap = (rand = Math.random, kinds = MAP_KINDS) => kinds[Math.floor(rand() * kinds.length)];
export const obstaclesOf = (map) => (ARENA_MAPS[map] ?? ARENA_MAPS.stone).obstacles;
// ลานหินเดิม (โค้ด/test ที่ยังไม่รู้จักหลายแผนที่ใช้ค่านี้)
export const PILLARS = ARENA_MAPS.stone.obstacles;

// ---------- ลูกแก้วกลางลาน (Man เลือก 2026-11-30 ให้มีแค่อย่างเดียว ถังระเบิด/ลังไม่เอา) ----------
// โผล่ทุก every ms หลังลูกก่อนถูกเก็บ · สลับ 2 แบบ: heal = เติมเลือด · cd = สกิล Q พร้อมใช้ทันที · ใครถึงก่อนได้ก่อน
export const ORB = { every: 25000, radius: 0.95, heal: 15, kinds: ['heal', 'cd'] };
// ซากปราสาทมีก้อนหินกลางลาน ลูกแก้วจึงสลับโผล่สองข้างก้อนหิน (ห่างจุดเกิดของสองฝั่งเท่ากัน)
const ORB_SPOTS = { stone: [{ x: 0, z: 0 }], ruins: [{ x: 2.6, z: 0 }, { x: -2.6, z: 0 }], snow: [{ x: 0, z: 0 }],
  colosseum: [{ x: 4.2, z: 0 }, { x: -8, z: 8 }, { x: -4.2, z: 0 }, { x: 8, z: -8 }], shrine: [{ x: 0, z: 0 }, { x: 9, z: 3.5 }, { x: 0, z: 0 }, { x: -9, z: -3.5 }] };
export const BIG_ORB_EVERY = 12_000; // ลานใหญ่คนเยอะ ลูกแก้วมาถี่กว่า
export const orbSpot = (map, n) => {
  const spots = ORB_SPOTS[map] ?? ORB_SPOTS.stone;
  return spots[n % spots.length];
};

// คนแรกเกิดฝั่ง +z หันเข้ากลาง (ry = π) · คนที่สองฝั่ง -z (ry = 0)
export const SPAWNS = [
  { x: 0, z: 6.5, ry: Math.PI },
  { x: 0, z: -6.5, ry: 0 },
];

// 2v2: สองคนแรก (ทีมแดง) ฝั่ง +z · สองคนหลัง (ทีมน้ำเงิน) ฝั่ง -z · เรียงตามลำดับใน match.order
export const TEAM_SPAWNS = SPAWNS.flatMap((s) => [-1.8, 1.8].map((x) => ({ ...s, x })));

// type: melee = ฟันเป็นรูปพัดตรงหน้า · slam = ทุบพื้นเป็นวงข้างหน้า (กระโดดหลบได้) · shot = ยิงลูกบิน
// windup = เวลาง้างก่อนโดนจริง (คู่ต่อสู้เห็นท่าแล้วหลบได้) · cooldown = นับจากกด
// move = ตัวคูณความเร็วเดินตอนถือ · knock = ระยะกระเด็น (m)
// guard = บล็อกด้วยอาวุธนี้ลดดาเมจได้กี่ส่วน (0–1) · pierce = ทะลุการบล็อกของอีกฝ่ายกี่ส่วน
// wall = โล่ใหญ่: บล็อกแล้วโดนแค่ SHIELD.chip ทุกท่า แต่เสียสตามินาต่อครั้งที่รับ (สตามินาไม่พอ = กันได้แค่ guard ปกติ)
// ตีกับบล็อกไม่ใช้สตามินา (Man ตั้ง 2026-11-27) — สตามินามีไว้คุมการกลิ้งอย่างเดียว
// hint = ประโยคสั้นบอกวิธีใช้ (โชว์ตอนเอาเมาส์ชี้การ์ดอาวุธ)
// ค่าตัวเลขปรับ 2026-11-28 จากจำลองบอทชนบอท (ระดับ normal ทุกคู่อาวุธ 150 แมตช์):
// ก่อนปรับ มีดคู่ชนะ 90% · ดาบ 81% · โล่ 8% → หลังปรับทุกอาวุธอยู่ช่วง 34–52% (หมัด ~20% เพราะเป็นของติดตัวสำรอง)
// มีดคู่ง้างเดิม 50 ms เร็วกว่าที่ใครจะหลบทัน → เพิ่มเป็น 100 ms · ค้อนดาเมจ 32 = ต้องโดน 4 ที (34 = 3 ที แรงเกิน)
// ปรับ 2026-11-29 หลังมีปัด/สวน (จำลองระดับ normal 60 แมตช์/คู่): ค้อนชนะ 65% → ค้อน 32→26 + คอมโบที่ 2 ×1.3→×1.15 (เดิมทีเดียว 42)
// หอกจังหวะ 3 ×1.5→×1.35 · ท่าสวนมีเพดาน +8 → ทุกอาชีพอยู่ช่วง 39–56%
export const WEAPONS = {
  fists: {
    name: 'หมัด', type: 'melee', dmg: 5, range: 1.4, arc: 70, windup: 80, cooldown: 380, knock: 1, move: 1.05, anim: 'jab',
    guard: 0.4, hint: 'ติดตัวเสมอ ใช้ตอนอาวุธยังไม่พร้อม',
    pro: 'ออกหมัดไว', con: 'เบามาก ต้องเข้าประชิด',
  },
  sword: {
    name: 'ดาบ', type: 'melee', dmg: 12, range: 2, arc: 80, windup: 160, cooldown: 600, knock: 1.6, move: 1, anim: 'slash',
    guard: 0.7, hint: 'ฟันเป็นพัดข้างหน้า บล็อกได้ดีพอใช้',
    pro: 'สมดุล ทิ้งรอยแยกไว้ระเบิดทีหลัง', con: 'ต้องสะสมรอยแยกก่อนถึงจะระเบิดแรง',
  },
  dagger: {
    name: 'มีดคู่', type: 'melee', dmg: 5, range: 1.7, arc: 95, windup: 110, cooldown: 330, knock: 0.3, move: 1.15, anim: 'jab',
    guard: 0.5, hint: 'กดรัวๆ ตามติดตัว ใช้คู่กับการกลิ้ง',
    pro: 'ฟันรัว วิ่งเร็วสุด เงาตีตาม แปะเลือดไหลเรื่อย ๆ', con: 'ตีทีละน้อย ระยะสั้น',
  },
  hammer: {
    name: 'ค้อนยักษ์', type: 'slam', dmg: 26, range: 1.5, radius: 1.9, windup: 520, cooldown: 1250, knock: 3.2, move: 0.75, anim: 'slam',
    guard: 0.8, hint: 'ทุบเป็นวงข้างหน้า พื้นร้าวเตือนอีกฝ่าย · ทะลุบล็อกครึ่งหนึ่ง', pierce: 0.5,
    pro: 'แรงสุด เลือดเยอะสุด เปลี่ยนพื้นเป็นหินกับลาวา', con: 'เดินช้าสุด ง้างนาน',
  },
  spear: {
    name: 'หอก', type: 'melee', dmg: 17, range: 3, arc: 36, windup: 220, cooldown: 680, knock: 2, move: 0.92, anim: 'stab',
    guard: 0.6, hint: 'แทงตรงไกล 3 m ยืนห่างแล้วจิ้ม',
    pro: 'แทงไกลที่สุด หอกผุดทำให้ล้ม', con: 'แนวแคบ เล็งพลาดง่าย',
  },
  bow: {
    name: 'ธนู', type: 'shot', dmg: 12, speed: 20, radius: 0.35, life: 1.2, windup: 280, cooldown: 850, knock: 0.8, move: 0.92, anim: 'shoot',
    guard: 0.3, hint: 'ยิงลูกเร็ว หลบหลังเสาได้ · กระโดดข้ามลูกได้',
    pro: 'ยิงไกล เสริมพลังตัวเอง มีเหยี่ยวกับมังกรช่วย', con: 'โดนประชิดแล้วลำบาก',
  },
  shield: {
    name: 'โล่ใหญ่', type: 'melee', dmg: 11, range: 1.5, arc: 90, windup: 140, cooldown: 520, knock: 2.2, move: 0.85, anim: 'jab',
    guard: 0.5, wall: true, hint: 'ค้างบล็อกไว้ โดนแค่ 1 ดาเมจ แต่รับแต่ละครั้งเสียสตามินา · กระแทกโล่ผลักกระเด็น',
    pro: 'บล็อกแทบไม่เข้า (1 ดาเมจ)', con: 'ตีเบา เดินช้า สตามินาหมดโล่ก็กันไม่อยู่',
  },
  staff: {
    name: 'คทาไฟ', type: 'shot', dmg: 20, speed: 9, radius: 0.85, life: 2, windup: 380, cooldown: 1700, knock: 2.4, move: 0.88, anim: 'cast',
    guard: 0.4, hint: 'ลูกไฟใหญ่ช้า ยิงดักทางที่อีกฝ่ายจะเดินไป',
    pro: 'หลุมดำดูด หยุดเวลา ย้อนที่เดิมได้', con: 'เลือดน้อย ยิงช้า เดินช้า',
  },
};
// อาชีพที่พักไว้ก่อน (Man ขอ 2026-11-30 เอาผู้พิทักษ์ออก): เลือกไม่ได้ บอทไม่สุ่ม เครื่องที่เคยเลือกไว้ = กลับไปนักดาบ
// ค่า/โมเดล/โค้ดโล่ยังอยู่ครบ เอากลับ = ลบชื่อออกจากบรรทัดนี้
export const CLASSES_OFF = ['shield', 'spear'];
export const WEAPON_KINDS = Object.keys(WEAPONS).filter((kind) => kind !== 'fists' && !CLASSES_OFF.includes(kind));

// ---------- อาชีพ (Man ขอ 2026-11-29) ----------
// เดิมเลือกอาวุธหลัก+รองแล้วสลับไปมา Man ว่าเล่นยาก → เลือกอาวุธเดียว แล้วอาวุธนั้นเป็นตัวกำหนดอาชีพ
// ชื่อคีย์อาชีพ = ชื่อคีย์อาวุธ (sword = นักดาบ) จะได้ไม่ต้องมีสองชุดที่ต้องจับคู่กันเอง · โมเดล/ชุดใช้อะไรก็ได้ ไม่ผูกกับอาชีพ
// Phase 1 = สกิล Q อาชีพละ 1 ท่า · R กับค่าติดตัวรอ Phase 2
export const CLASS_KINDS = WEAPON_KINDS;
export const DEFAULT_CLASS = 'sword';

// เลือดเต็มของแต่ละอาชีพ (Man ขอ 2026-11-30 ให้มีจุดเด่นจุดด้อยชัดขึ้น) · ตัวช้าเลือดเยอะ ตัวไว/ยิงไกลเลือดน้อย · ค่าจูนจาก sim:balance
export const CLASS_HP = { sword: 126, dagger: 126, hammer: 143, spear: 136, bow: 129, staff: 130, shield: 126 };
export const hpMaxOf = (cls) => CLASS_HP[cls] ?? HP_MAX;

// ---------- สถานะ (Man ขอ 2026-11-30 ให้เห็นผลชัด มีไอคอน + หลอดเวลา) ----------
// ลำดับนี้ = ลำดับไอคอนบนหน้าจอ (หนักไปเบา)
// มึน/ลอย = ทำอะไรไม่ได้ · ตรึง = เดิน กลิ้ง กระโดดไม่ได้ แต่ตีกับบล็อกได้ · ช้า = เดิน ×SLOW_MOVE · พิษ/เลือดไหล = เสียเลือดเรื่อยๆ
// หนืด = ช้าแบบเบา (หมึก ทราย เศษหิน) · ไฟไหม้ = เสียเลือดเรื่อยๆ สไลด์ดับได้
// ตราล่า/เปราะ/ตราประหาร = คู่หมายไว้ ต้องโชว์เวลาให้เห็นทั้งสองฝั่ง · สองตัวท้าย = พลังเสริมของตัวเอง
export const STATUS_KINDS = ['stun', 'launch', 'root', 'slow', 'mire', 'burn', 'poison', 'bleed', 'hunt', 'expose', 'doom', 'moon', 'gale', 'scroll', 'debt', 'loop', 'quiver', 'rider'];
export const STATUSES = {
  debt: { name: 'หนี้เวลา', hex: 0xe2ae56, buff: true },
  loop: { name: 'วงเวลาซ้อน', hex: 0xe2ae56, buff: true },
  quiver: { name: 'ศรค้างฟ้า', hex: 0x62e1aa, buff: true },
  rider: { name: 'ขี่กวาง', hex: 0x62e1aa, buff: true },
  stun: { name: 'มึน', hex: 0xfee761 },
  launch: { name: 'ลอย', hex: 0xf77622 },
  root: { name: 'ตรึง', hex: 0x8bd3e6 },
  slow: { name: 'ช้า', hex: 0x3b82f6 },
  poison: { name: 'พิษ', hex: 0x63c74d },
  bleed: { name: 'เลือดไหล', hex: 0xe43b44 },
  mire: { name: 'หนืด', hex: 0xa08a72 },
  burn: { name: 'ไฟไหม้', hex: 0xff7a1a },
  hunt: { name: 'ตราล่า', hex: 0x3ddc97 },
  expose: { name: 'เปราะ', hex: 0xb8e35a },
  doom: { name: 'ตราประหาร', hex: 0xff2d78 },
  moon: { name: 'คืนจันทร์เลือด', hex: 0xff5a6e, buff: true },
  gale: { name: 'หัวใจพายุ', hex: 0x5df2c0, buff: true },
  scroll: { name: 'ม้วนภาพหมึก', hex: 0xe9e2d0, buff: true },
};
// กันล็อกต่อเนื่อง: หมดมึน/ลอย/ตรึงแล้ว โดนสามอย่างนี้ซ้ำไม่ได้อีกพักหนึ่ง
export const CC_IMMUNE_MS = 2500;
// พิษ/เลือดไหล: ทุก every ms เสีย dmg · ไม่ฆ่า (เหลือ 1) จะได้ไม่จบเกมตอนยืนหนีอยู่เฉยๆ
export const DOT = { every: 1000, poison: 2, bleed: 2, burn: 3 };
export const MIRE_MOVE = 0.72;
export const BACKSTAB_BLEED = 3000;

// type ของสกิล: parry = ตั้งท่ารับ (ไม่มีท่าตี) · melee = ฟันพัดข้างหน้าเหมือนอาวุธ · around = รอบตัวเป็นวง · shot = ยิงลูก
// leap = กระโจนไปลงจุดหมาย · line = ผุดเป็นแนวทีละจุด · trap = วางกับดักที่เท้า
// ค่ากลางที่ใช้เหมือน WEAPONS: dmg / range / arc / windup / knock / pierce · cd = cooldown (ms)
// stun / launch / root / slow / poison = คนโดนติดสถานะกี่ ms
// ทุกท่าที่แรงต้องมีสัญญาณให้หลบได้ (Man: "ต้องหลบได้") → มี windup เสมอ ยกเว้นสวนกลับซึ่งเป็นท่ารับ
// slot = ปุ่มของท่านั้น (ไม่ใส่ = q) · gauge = ไม้ตาย ใช้เกจเต็มแทนคูลดาวน์ · hits = ตีหลายจังหวะ at นับจากง้างเสร็จ
// pull = แรงดูดเข้ากลาง (speed m/s ต้องช้ากว่าเดินปกติ จะได้เดินสวนออกได้)
// free = ระหว่างท่ายังทำงานอยู่ คนใช้ตี/เดินได้ตามปกติ · dash = คนใช้ไปโผล่ปลายแนว · finish = ค่าของทีสุดท้ายในท่าหมุน
export const SKILLS = {
  bloodtrail: {
    cls: 'dagger', name: 'ตามรอยเลือด', type: 'bloodtrail', dmg: 5, range: 3.1, arc: 120, knock: 0, windup: 160, cd: 8200, anim: 'jab',
    life: 2700, gatherMs: 650, spacing: 0.5, prints: 9, speed: 22, warn: 350, pauseMs: 60, finish: 6,
    hint: 'แทงแล้วทิ้งรอยเลือด ก่อนพุ่งตามไปแทงซ้ำเอง · เห็นรอยเรืองให้ยกการ์ดหรือสไลด์หลบ',
  },
  blooddoll: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'ตุ๊กตาเลือดสาป', type: 'blooddoll', dmg: 4, reach: 7, radius: 0.65, knock: 0, windup: 650, cd: 1000, anim: 'dchop',
    life: 2400, tugMs: 1050, drag: 3, tugDamage: 10, wallDamage: 4, claim: 500, selfStun: 800,
    hint: 'ปาเข็มสร้างหุ่น แล้วหุ่นลากตัวจริงพร้อมทำแผลเอง · กันเข็ม สไลด์ตอนหุ่นตึง หรือเข้าไปชิงหุ่น',
  },
  seesaw: {
    cls: 'hammer', name: 'กระดานหกศิลา', type: 'seesaw', dmg: 9, reach: 5.8, width: 1.5, radius: 1.45, knock: 0, recover: 0, windup: 400, cd: 12000, anim: 'slam',
    life: 1600, warn: 350, launch: 700, followMs: 490, extra: 7, max: 20,
    hint: 'ปักกระดานแล้วปลายไกลดีดคู่ขึ้นเอง · จะตีซ้ำตอนคู่ลอยก็ได้ · ฝั่งรับกระโดดหรือออกจากปลายที่ปริ',
  },
  stillair: {
    cls: 'bow', name: 'ศรค้างฟ้า', type: 'stillair', dmg: 4, reach: 12, radius: 0.32, knock: 0, windup: 250, cd: 11000, anim: 'cast',
    life: 1950, readyMs: 440, count: 4, warn: 330, gap: 80, speed: 21, look: 'bow',
    hint: 'เรียกศรค้างแล้วทุกดอกพุ่งไปยังจุดเล็งเอง · ตีศรให้ร่วงหรือหลบเมื่อหัวศรหัน',
  },
  windstag: {
    cls: 'bow', slot: 'v', gauge: true, name: 'ขี่กวางพายุ', type: 'windstag', dmg: 10, reach: 9, radius: 1, knock: 0.55, windup: 700, cd: 1000, anim: 'wave',
    life: 2800, rideMs: 1950, speed: 6.5, turn: 2.8, run: 0.8, rushDamage: 18, dashMs: 760, branches: 3, selfStun: 800,
    hint: 'กวางพาวิ่งแล้วพุ่งปิดท้ายเอง · ใช้ปุ่มเดินเลือกทิศหรือยิงระหว่างขี่ได้ · หลบแนววิ่งหรือตีกวางจากข้าง',
  },
  timedebt: {
    cls: 'staff', name: 'หนี้เวลา', type: 'timedebt', windup: 200, cd: 14000, knock: 0, anim: 'cast',
    life: 4400, deferMs: 2200, repay: 2200, max: 45, share: 0.5, cap: 15,
    hint: 'พักแผลช่วงสั้น ๆ แล้วส่งคืนบางส่วนให้คนที่ตีล่าสุดเอง · ส่วนที่เหลือเราทยอยจ่าย · ฝั่งรับรอให้นาฬิกาเริ่มเดินก่อนตี',
  },
  timeloop: {
    cls: 'staff', slot: 'v', gauge: true, name: 'วงเวลาซ้อน', type: 'timeloop', dmg: 12, radius: 2.2, knock: 0.6, windup: 600, cd: 1000, anim: 'cast',
    life: 4400, lap: 2200, warn: 400, share: 0.5, echo: 8, max: 26, selfStun: 600,
    hint: 'เรียกร่างอดีตหนึ่งร่าง · ร่างยิงซ้ำตามเรา หรือยิงเองถ้าเราไม่ได้ยิง · วงระเบิดตรงจุดที่เริ่ม · ออกจากวงหรือตีร่างสองครั้ง',
  },
  // ชุดที่ 3 (Man เลือก 2026-12-25 จากหน้าข้อเสนอ 15 ท่า) ----------
  riftwave: {
    cls: 'sword', name: 'คลื่นผ่ามิติ', type: 'shot', dmg: 11, speed: 15, radius: 0.6, life: 0.4, windup: 220, knock: 0.8, cd: 7000, anim: 'hslice', look: 'riftwave',
    split: { dmg: 4, turn: 0.85, speed: 13, life: 0.24 },
    hint: 'ฟันส่งคลื่นไกล 6 m ทิ้งรอยแยกตรงที่โดน · สุดทางแล้วแตกเป็นคลื่นเล็กสองลูก ลูกละ 4 · เป็นเส้นตรง ก้าวข้างหลบได้',
  },
  riftburst: {
    cls: 'sword', slot: 'r', name: 'เก็บดาบ', type: 'burst', dmg: 8, radius: 1.3, windup: 500, every: 90, knock: 0.4, cd: 9000, anim: 'cast',
    grow: 2,
    hint: 'รอยแยกทุกรอยระเบิดไล่กัน รอยแรก 8 รอยถัดไปแรงขึ้นทีละ 2 · รอยสว่างขึ้นก่อน 0.5 วิ เดินออกทัน',
  },
  riftcut: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ผ่ามิติ', type: 'strip', dmg: 38, length: 15, radius: 0.9, windup: 1100, knock: 0.1, pierce: 0.4, cd: 1000, anim: 'slash',
    hits: [{ at: 0, dmg: 22 }, { at: 450, dmg: 16, knock: 2.4, heavy: true }],
    shatter: 1500,
    hint: 'ฟันเส้นเดียวข้ามลาน 22 แล้วรอยเปิดระเบิดซ้ำ 16 · ใครยกการ์ดรับ การ์ดแตก ยกไม่ได้ 1.5 วิ · ชาร์จ 1.1 วิ สไลด์ออกข้าง',
  },
  daybreak: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ดาบรุ่งอรุณ', type: 'area', dmg: 36, reach: 8, radius: 2.4, windup: 1100, knock: 0.2, cd: 1000, anim: 'slash',
    hits: [{ at: 0, dmg: 22, burn: 2500 }, { at: 420, dmg: 14, radius: 3.3, knock: 2.4, heavy: true }],
    glow: { heal: 2, every: 500, ms: 3000, radius: 2.4 },
    hint: 'ดาบแสงยักษ์ปักลงจากฟ้า 22 ติดไฟ 2.5 วิ แล้วแสงแผ่ออก 14 · ทิ้งวงแสงไว้ 3 วิ ยืนข้างในแล้วเลือดฟื้น · เตือน 1.1 วิ วิ่งออกจากวง 2.4 m',
  },
  riftstep: {
    cls: 'sword', name: 'ก้าวผ่ามิติ', type: 'strip', dmg: 12, length: 5, radius: 0.8, windup: 320, knock: 0.3, cd: 9000, anim: 'hslice', dash: true,
    refund: 4000,
    hint: 'พุ่งฟันทะลุไป 5 m ทิ้งรอยแยก · โดนแล้วได้คูลดาวน์ท่านี้คืน 4 วิ · ใช้เข้าหาหรือหนีก็ได้ พื้นร้าวเตือน 0.32 วิ',
  },
  shadow: {
    cls: 'dagger', name: 'สลับเงา', type: 'shadow', dmg: 12, reach: 5, range: 1.9, arc: 360, windup: 120, life: 4000, strike: 150, knock: 0.6, cd: 10000, anim: 'dslice',
    mimic: 0.5,
    bomb: { wait: 600, dmg: 6, radius: 1.6 },
    hint: 'ส่งเงาไปยืน 5 m อยู่ 4 วิ เราตี ชาร์จ หรือซัดมีด เงาทำตามแรงครึ่งหนึ่ง · กดซ้ำสลับที่กับเงาแล้วฟันรอบตัว 12 จุดเดิมทิ้งระเบิดเงา 6',
  },
  bloodrush: {
    cls: 'dagger', slot: 'r', name: 'ระบำเลือด', type: 'flurry', dmg: 20, combo: [3, 3, 4, 4, 6], every: 110, range: 2.2, arc: 120, windup: 180, knock: 0.2, perMark: 3, move: 0.6, cd: 9000, anim: 'dslice',
    drain: 0.3, gash: 3000,
    hint: 'ฟันรัว 5 ครั้ง รวม 20 ดูดเลือดคืน 30% ทีสุดท้ายเลือดไหล 3 วิ · ทีสุดท้ายแรงขึ้น 3 ต่อตราเลือด · ระยะสั้น 2.2 m บล็อกหรือถอยได้',
  },
  redmoon: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'จันทร์แดง', type: 'area', dmg: 39, reach: 7, radius: 3, windup: 1000, knock: 0.2, cd: 1000, anim: 'cast', vanish: true,
    hits: [{ at: 0, dmg: 5 }, { at: 190, dmg: 5 }, { at: 380, dmg: 5 }, { at: 570, dmg: 5 }, { at: 760, dmg: 5 }, { at: 1140, dmg: 14, knock: 2, heavy: true }],
    brand: true,
    hint: 'หายตัว เงา 5 ร่างพุ่งผ่านครั้งละ 5 แล้วโผล่มาฟันไขว้ 14 · ฟันไขว้โดน ตราเลือดเต็มทันที · เตือน 1 วิ วิ่งออกจากวง 3 m',
  },
  bloodweb: {
    cls: 'dagger', name: 'ใยโลหิต', type: 'area', dmg: 12, reach: 5.5, radius: 1.7, windup: 450, knock: 0, cd: 11000, anim: 'dchop',
    hits: [{ at: 0, dmg: 4, root: 900, poison: 3000 }, { at: 800, dmg: 8, knock: 0.4, heavy: true }],
    hint: 'ขึงใยเลือดเป็นวง โดนแล้วขาติด 0.9 วิ พร้อมติดพิษ 3 วิ แล้วใยรัดซ้ำ 8 · เตือน 0.45 วิ บล็อกได้ = ไม่ติดอะไร',
  },
  bloodfan: {
    cls: 'dagger', name: 'พัดโลหิต', type: 'shot', dmg: 3, count: 5, spread: 0.17, speed: 17, radius: 0.28, life: 0.42, windup: 220, knock: 0.2, cd: 9000, anim: 'dslice', look: 'bloodknife',
    pin: { count: 3, bleed: 4000 },
    hint: 'ซัดมีดเลือด 5 เล่มเป็นพัดไกล 7 m เล่มละ 3 · ปักคนเดียวครบ 3 เล่ม เลือดไหล 4 วิ · บล็อกหรือหลบหลังเสาได้',
  },
  nightline: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'ร้อยเงา', type: 'strip', dmg: 38, length: 8, radius: 0.95, windup: 1000, knock: 0.1, cd: 1000, anim: 'dslice', dash: true,
    hits: [{ at: 0, dmg: 8 }, { at: 280, dmg: 6 }, { at: 420, dmg: 6 }, { at: 560, dmg: 6 }, { at: 740, dmg: 12, knock: 2, heavy: true }],
    execute: { below: 0.35, mult: 1.5 },
    hint: 'พุ่งทะลุแนว 8 m แล้วเงาฟันตามทีละร่าง รวม 38 · ทีปิดแรงขึ้นครึ่งเท่ากับคนที่เลือดต่ำกว่า 35% · พื้นร้าวเตือน 1 วิ สไลด์ออกข้าง',
  },
  thrown: {
    cls: 'hammer', name: 'ขว้างค้อน', type: 'path', dmg: 8, reach: 6, radius: 0.8, windup: 260, out: 500, ret: 500, sway: 0.7, knock: 0.6, cd: 8000, anim: 'spinslam',
    shock: { stun: 600 },
    hint: 'ค้อนหมุนไป 6 m แล้ววนกลับ ครั้งละ 8 · โดนทั้งขาไปและขากลับ ฟ้าผ่ามึน 0.6 วิ · ระหว่างค้อนลอยอยู่ตีไม่ได้',
  },
  faultline: {
    cls: 'hammer', name: 'แผ่นดินผุด', type: 'line', dmg: 13, points: [1.6, 3.1, 4.6, 6.1], every: 120, radius: 0.95, windup: 450, knock: 0.6, launch: 600, ground: true, cd: 9000, anim: 'slam',
    tip: 6,
    hint: 'ทุบพื้น หินแหลมผุดเป็นแนวตรงไกล 6 m โดนแล้วลอยล้ม 0.6 วิ · แท่งปลายแนวใหญ่สุด แรงขึ้นอีก 6 · พื้นร้าวเตือน กระโดดหลบได้',
  },
  eruption: {
    cls: 'hammer', name: 'ภูเขาไฟปะทุ', type: 'area', dmg: 13, reach: 6.5, radius: 1.7, windup: 600, knock: 0.2, cd: 11000, anim: 'slam', burn: 2500,
    hits: [{ at: 0, dmg: 4 }, { at: 260, dmg: 3 }, { at: 520, dmg: 6, knock: 1.4, heavy: true }],
    lava: { dmg: 1, burn: 2500, every: 500, ms: 3000, radius: 1.5 },
    hint: 'ลาวาปะทุใต้เท้าคู่ 3 ระลอก รวม 13 โดนแล้วไฟไหม้ 2.5 วิ · แอ่งลาวาค้าง 3 วิ เหยียบเมื่อไหร่ติดไฟเมื่อนั้น · สไลด์ดับไฟได้ เตือน 0.6 วิ',
  },
  gravity: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'ภูผาถล่ม', type: 'area', dmg: 36, reach: 7, radius: 3.4, windup: 1000, knock: 0, cd: 1000, anim: 'slam',
    pull: { radius: 3.8, ms: 900, speed: 1.8 }, hits: [{ at: 0, dmg: 6 }, { at: 1000, dmg: 30, radius: 3, knock: 2, stun: 900, burn: 3000, heavy: true }],
    shards: { count: 8, dmg: 4, speed: 10, life: 0.42 },
    hint: 'หินทั้งลานรวมเป็นภูเขา ดูดเบา ๆ 1 วิ แล้วทุ่มลง 30 มึน 0.9 วิ ติดไฟ · แตกเป็นหิน 8 ก้อน ก้อนละ 4 · วิ่งสวนแรงดูดออกจากวง 3 m',
  },
  firewheel: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'วงล้อเพลิง', type: 'around', dmg: 5, radius: 2.2, windup: 1000, ticks: 7, every: 260, move: 1, knock: 0.2, cd: 1000, anim: 'spinslam',
    finish: { dmg: 12, radius: 2.7, knock: 3, heavy: true },
    heat: { add: 1, max: 3 },
    hint: 'จุดไฟ 1 วิ แล้วหมุนค้อนไล่คนได้ 1.8 วิ ครั้งละ 5 ปิดด้วยคลื่นไฟ 12 · โดนติดกันยิ่งร้อน แรงขึ้นทีละ 1 (ไม่เกิน 3) · วงกว้าง 2.2 m วิ่งหนีได้',
  },
  cyclone: {
    cls: 'bow', name: 'ธนูพายุหมุน', type: 'shot', dmg: 10, speed: 20, radius: 0.4, life: 0.45, windup: 300, knock: 0, cd: 10000, anim: 'shoot', look: 'bow', size: 1.3,
    pull: { radius: 2.4, ms: 1200, speed: 1.8, drift: 1.2 },
    hint: 'ธนูโดนหรือสุดระยะตรงไหน เกิดพายุดูดเข้ากลาง 1.2 วิ · พายุเคลื่อนไปข้างหน้าช้า ๆ ด้วย · แรงดูดเบา สไลด์ออกได้',
  },
  galepush: {
    cls: 'bow', name: 'คลื่นลมกรรโชก', type: 'strip', dmg: 9, length: 6.5, radius: 1.15, windup: 380, knock: 3.6, cd: 9000, anim: 'shoot',
    crash: { dmg: 5, stun: 800 },
    hint: 'ปล่อยคลื่นลมตรงไป 6.5 m ผลักคู่กระเด็นไกล · กระเด็นไปชนเสาหรือขอบลาน เพิ่ม 5 มึน 0.8 วิ · สไลด์ออกข้างหลบได้',
  },
  skybeam: {
    cls: 'bow', slot: 'v', gauge: true, name: 'ศรทะลวงนภา', type: 'strip', dmg: 36, length: 15, radius: 0.8, windup: 1100, knock: 0.1, cd: 1000, anim: 'shoot',
    hits: [{ at: 0, dmg: 8 }, { at: 150, dmg: 7 }, { at: 300, dmg: 7 }, { at: 450, dmg: 14, knock: 2.4, heavy: true }],
    far: { from: 3, to: 9, mult: 1.3 },
    hint: 'ง้าง 1.1 วิ แล้วลำแสงทะลุทั้งลาน 4 จังหวะ รวม 36 · ยิ่งไกลยิ่งแรง เกิน 9 m แรงขึ้น 30% · พื้นร้าวเป็นแนวบอกทาง',
  },
  stormbird: {
    cls: 'bow', slot: 'v', gauge: true, name: 'วิหควายุ', type: 'path', dmg: 20, reach: 9, radius: 1.4, windup: 1000, out: 850, ret: 850, sway: 1.8, knock: 1.2, cd: 1000, anim: 'shoot', free: true,
    ride: true,
    hint: 'ปล่อยนกพายุยักษ์บินไป 9 m แล้วโฉบกลับคนละแนว ครั้งละ 20 · ตลอดที่นกบิน คนยิงได้ลมส่ง วิ่งและยิงเร็วขึ้น',
  },
  blackhole: {
    cls: 'staff', name: 'หลุมดำจิ๋ว', type: 'area', dmg: 16, reach: 7, radius: 2.2, edge: 0.5, windup: 400, knock: 1.6, cd: 10000, anim: 'cast',
    pull: { radius: 3, ms: 1500, speed: 1.9, ramp: 1.7 }, hits: [{ at: 1500, dmg: 16, heavy: true }],
    swallow: { max: 3, dmg: 3 },
    hint: 'หลุมดำดูดเข้ากลาง 1.5 วิ ยิ่งนานยิ่งแรง แล้วแตก 16 · กลืนลูกยิงที่บินผ่าน แรงขึ้นลูกละ 3 · อยู่ขอบโดนครึ่งเดียว รีบเดินออก',
  },
  rewind: {
    cls: 'staff', slot: 'r', name: 'ย้อนเวลา', type: 'rewind', ago: 2500, share: 0.5, heal: 20, windup: 500, knock: 0, cd: 14000, anim: 'cast',
    cleanse: true,
    hint: 'กลับไปจุดเมื่อ 2.5 วิก่อน คืนเลือดครึ่งหนึ่งที่เพิ่งเสีย (ไม่เกิน 20) · ล้างช้า พิษ และตรึงออกหมด · มีเงาบอกจุดที่จะกลับ',
  },
  sandglass: {
    cls: 'staff', name: 'ทรายเวลา', type: 'area', dmg: 14, reach: 7, radius: 2, windup: 500, knock: 0, cd: 11000, anim: 'cast',
    hits: [{ at: 0, dmg: 4, slow: 1400 }, { at: 1000, dmg: 10, knock: 0.8, heavy: true }],
    steal: 2000,
    hint: 'นาฬิกาทรายลอยเหนือจุดที่เล็ง โดนแล้วเดินช้า 1.4 วิ แล้วแตกใส่ 10 · โดนตอนแตก สกิลคู่ช้าลงอีก 2 วิ · สไลด์ออกก่อนทรายหมด',
  },
  timestop: {
    cls: 'staff', slot: 'v', gauge: true, name: 'นาฬิกาหยุดโลก', type: 'area', dmg: 38, reach: 7, radius: 3.6, windup: 1200, knock: 0, cd: 1000, anim: 'cast',
    hits: [{ at: 0, dmg: 8, stun: 1250 }],
    undo: { ago: 2500, wait: 550, ms: 450, boom: 1550, dmg: 30, radius: 2.2, knock: 2.6 },
    tire: 50,
    hint: 'หน้าปัดกาง 1.2 วิ แล้วเวลาของคนในวงหยุด · เข็มหมุนย้อน ลากเขากลับไปยืนที่เดิมเมื่อ 2.5 วิก่อน แล้วระเบิดตรงนั้น 30 · เห็นจุดที่จะโดนลากไปก่อน วางท่าอื่นรอได้ · สไลด์ออกก่อนระเบิด',
  },
  orbit: {
    cls: 'staff', name: 'ดาราโคจร', type: 'around', dmg: 4, radius: 1.8, windup: 250, ticks: 6, every: 400, knock: 0.5, move: 1, cd: 12000, anim: 'cast', free: true,
    fling: { count: 4, dmg: 3, speed: 13, spread: 0.16, life: 0.6 },
    nova: { outer: 5.2, dmg: 9, run: 480, mire: 1500 },
    hint: 'ดาวสี่ดวงวนรอบตัว 2.4 วิ ใครเข้าใกล้ 1.8 m โดนครั้งละ 4 · กดซ้ำ เหวี่ยงวงดาวขยายออกไป 5 m โดน 9 หนืด 1.5 วิ · ไม่กดซ้ำ ดาวพุ่งใส่คู่เอง ดวงละ 3',
  },
  loom: {
    cls: 'staff', slot: 'v', gauge: true, name: 'ทอชะตา', type: 'loom', dmg: 9, reach: 7, radius: 0.32, length: 10, windup: 1000, strands: 5, every: 260, knock: 0, heavy: true, mire: 900, cd: 1000, anim: 'cast',
    snap: { wait: 1900, dmg: 10 },
    hint: 'ขึงด้ายทอง 5 เส้นเป็นกรงค้างไว้ 1.9 วิ แตะเส้นไหนเมื่อไหร่โดน 9 และหนืด เส้นละครั้ง · แล้วทุกเส้นขาดพร้อมกัน ใครทับเส้นอยู่โดนอีก 10 · กระโดดหรือสไลด์ข้ามเส้นได้',
  },
  // ชุดที่ 4 (Man สั่ง 2026-12-26 เอาทั้ง 10 ท่าจากหน้าเสนอลงเกม) ----------
  // again = กดปุ่มเดิมซ้ำได้อีกครั้งภายในกี่ ms · เวลาอื่นที่ไม่ใช่ hits นับจากกดปุ่ม
  inkline: {
    cls: 'sword', name: 'พู่กันสังหาร', type: 'ink', dmg: 9, dash: 5.4, width: 0.75, windup: 200, next: 120, again: 1500, burst: 550, knock: 0.6, mire: 1500, cd: 10000, anim: 'dslice',
    hint: 'พุ่งลากเส้นหมึก กดซ้ำใน 1.5 วิ ลากเส้นที่สอง แล้วหมึกสาดขึ้นตามเส้น เส้นละ 9 หมึกเหนียวเดินหนืด · ยืนตรงจุดตัดโดนทั้งสองเส้น · ก้าวออกจากเส้นหมึกก่อนมันสาด',
  },
  sakura: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ซากุระพันกลีบ', type: 'area', self: true, hold: true, dmg: 24, radius: 4.2, windup: 800, knock: 0, cd: 1000, anim: 'dchop', petal: 3,
    hits: [{ at: 0, dmg: 2 }, { at: 200, dmg: 2 }, { at: 400, dmg: 2 }, { at: 600, dmg: 2 }, { at: 800, dmg: 2 }, { at: 1000, dmg: 2 }, { at: 1650, dmg: 12, knock: 2.4, heavy: true }],
    hint: 'พายุกลีบรอบตัว 4.2 m โดนครั้งละ 2 และติดกลีบ 1 กลีบ แล้วดอกบานปิด 12 บวกกลีบละ 3 · เตือน 0.8 วิ วิ่งออกจากวง หรือสไลด์เพื่อสลัดกลีบ',
  },
  shadowchain: {
    cls: 'dagger', name: 'โซ่ล่าวิญญาณ', type: 'shot', dmg: 4, speed: 34, radius: 0.35, life: 0.18, windup: 260, knock: 0, cd: 11000, anim: 'shoot', look: 'chain',
    drag: { bind: 260, ms: 340, to: 1.15, stab: 9, after: 180, whiff: 500 },
    hint: 'ปาโซ่ไกล 6 m เกี่ยวโดนแล้วลากคู่มาหน้าตัว แทงซ้ำ 9 · โดนบล็อก โซ่เด้ง คนปาเสียจังหวะ 0.5 วิ · เป็นเส้นตรง ก้าวข้างหลบได้',
  },
  nightbeast: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'ราตรีอสูร', type: 'area', dmg: 34, reach: 7, radius: 2.5, windup: 1250, knock: 0.2, cd: 1000, anim: 'cast', blind: 1500,
    hits: [{ at: 0, dmg: 7, side: -1, bleed: 4000 }, { at: 500, dmg: 7, side: 1, bleed: 4000 }, { at: 1600, dmg: 20, knock: 2, heavy: true }],
    hint: 'อสูรในความมืดตะปบซ้าย แล้วตะปบขวา ครั้งละ 7 เลือดไหล 4 วิ และมองไม่เห็น 1.5 วิ ปิดด้วยงับ 20 · กรงเล็บโดนทีละฝั่ง หลบไปอีกฝั่ง แล้วออกจากวง 2.5 m ก่อนงับ',
  },
  rockwall: {
    cls: 'hammer', name: 'กำแพงภูผา', type: 'wall', dmg: 12, windup: 350, ahead: 1.7, half: 1.9, thick: 0.35, again: 3000, next: 260, run: 520, reach: 5, knock: 2.6, stun: 500, cd: 12000, anim: 'slam',
    reflect: 0.7, recoil: 400,
    hint: 'ยกกำแพงหิน 3 วิ ลูกยิงของคู่เด้งกลับไปหาเขาแรง 70% · ฟันใส่กำแพง คนฟันมือชาเสียจังหวะ 0.4 วิ · กดซ้ำ ชกกำแพงพุ่งใส่ 12 มึน 0.5 วิ กระโดดข้ามได้',
  },
  titanhand: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'หัตถ์ปฐพี', type: 'grab', dmg: 40, grab: 8, crush: 6, slam: 26, reach: 6.5, radius: 1.5, windup: 950, crushAt: 1650, slamAt: 2300, out: 4.1, knock: 1.5, cd: 1000, anim: 'slam', whiff: 1000,
    hint: 'มือหินยักษ์คว้าคนในวง 1.5 m ยกขึ้น บีบ 6 แล้วฟาดลงพื้น 26 · บล็อกได้ = คว้าไม่ติด · คว้าพลาด คนใช้เสียจังหวะ 1 วิ · เตือน 0.95 วิ วงเล็ก เดินออกก็พ้น',
  },
  huntmark: {
    cls: 'bow', name: 'ตราล่าเหยื่อ', type: 'shot', dmg: 3, speed: 24, radius: 0.35, life: 0.6, windup: 250, knock: 0.2, cd: 10000, anim: 'shoot', look: 'huntshot',
    mark: { need: 3, ms: 3500, wait: 600, dmg: 14 },
    hint: 'ยิงติดตรา แล้วยิงโดนอีกสองดอกใน 3.5 วิ ตราเต็ม ศรวิญญาณแปดดอกแทงพร้อมกัน 14 · บล็อกธนูไม่ให้ตราเต็ม หรือสไลด์ตอนศรล้อมครบ',
  },
  winddragon: {
    cls: 'bow', slot: 'v', gauge: true, name: 'มังกรวายุ', type: 'area', dmg: 38, reach: 8, radius: 2.4, windup: 750, knock: 0, cd: 1000, anim: 'shoot',
    hits: [{ at: 580, dmg: 10, radius: 1.3, slow: 1200 }, { at: 1950, dmg: 28, knock: 2.4, heavy: true }],
    hint: 'มังกรลมพุ่งผ่าน 10 ทำให้เดินช้า วนรอบเป้าไต่ขึ้นฟ้า แล้วดิ่งลง 28 · ปล่อยแล้วยิงต่อได้ · วิ่งออกจากวง 2.4 m ก่อนมังกรดิ่ง',
  },
  starjelly: {
    cls: 'staff', name: 'แมงกะพรุนดารา', type: 'jelly', dmg: 4, slow: 700, windup: 420, zaps: [1100, 1800, 2500], life: 3300, radius: 2.2, speed: 2, hop: 900, hp: 2, knock: 0, cd: 12000, anim: 'cast', free: true,
    hint: 'แมงกะพรุนลอยตามคู่ ช็อตใน 2.2 m 3 ครั้ง ครั้งละ 4 เดินช้าลง · เรายิงโดนคู่เมื่อไหร่ มันวาร์ปไปหาเขาทันที · ตีหรือยิงโดนมันสองทีก็แตก',
  },
  starchess: {
    cls: 'staff', slot: 'v', gauge: true, name: 'หมากสวรรค์', type: 'chess', dmg: 44, reach: 7, windup: 800, cell: 1.1, falls: [1700, 2650, 3650], pieces: ['rook', 'knight', 'queen'], hit: [10, 10, 24], warn: 700, tar: 300, knock: 0.6, cd: 1000, anim: 'cast',
    hint: 'กางกระดาน 9×9 ช่อง หมากยักษ์ตกทีละตัว: เรือโดนแนวกากบาท ม้าโดนตัวแอล ตัวละ 10 ควีนโดนแปดทิศ 24 · คู่ที่ยืนบนกระดานเดินหนืด · ช่องที่จะโดนสว่างก่อน 0.7 วิ ก้าวไปช่องมืด',
  },
  // ชุดที่ 5 (Man ติ 2026-12-26: หลายท่ากลไกซ้ำกัน ต่างแค่ภาพ) · แต่ละท่าต้องมีวิธีเล่นที่อาชีพอื่นไม่มี ----------
  inkring: {
    cls: 'sword', name: 'วงหมึกผนึก', type: 'inkring', dmg: 10, reach: 6, radius: 2.3, windup: 420, life: 2800, gap: 700, mire: 1200, close: 7, knock: 0, cd: 12000, anim: 'hslice',
    hint: 'พู่กันตวัดวงหมึกล้อมคู่ 2.8 วิ ใครก้าวข้ามเส้นโดนหมึกบาด 10 หนืด และทิ้งรอยแยกตรงที่ข้าม · หมดเวลาวงหุบ คนข้างในโดน 7 · สไลด์ข้ามเส้นได้ไม่โดน',
  },
  inkworld: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ม้วนภาพหมึก', type: 'scroll', status: 'scroll', dmg: 20, reach: 8, radius: 1.9, windup: 700, life: 5000, knock: 0, cd: 1000, anim: 'cast', free: true,
    stroke: { dmg: 5, speed: 17, radius: 0.5, life: 0.4, knock: 0.3 }, seal: { from: 500, wait: 650, dmg: 20, knock: 2, mire: 1200 },
    hint: 'คลี่ม้วนภาพ ทั้งลานกลายเป็นภาพวาดหมึก 5 วิ ดาบเป็นพู่กัน ทุกครั้งที่ฟันมีเส้นหมึกพุ่งไปไกล 7 m โดนอีก 5 · กดซ้ำ ประทับตราแดงลงจุดที่เล็ง 20 แล้วม้วนภาพปิด · เส้นหมึกหลบข้างหรือบล็อกได้ ตราแดงมีเงาบอกก่อน 0.65 วิ',
  },
  bloodmoon: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'คืนจันทร์เลือด', type: 'buff', status: 'moon', dmg: 26, windup: 500, life: 6000, move: 1.15, bleed: 3000, sip: 1, harvest: { base: 8, perSec: 5, max: 26, reach: 20 }, knock: 0, cd: 1000, anim: 'cast', free: true,
    hint: 'จันทร์แดงขึ้น 6 วิ เราวิ่งเร็วขึ้น ทุกครั้งที่ตีโดน คู่เลือดไหล 3 วิ และเลือดที่ไหลกลับมาหาเรา · จันทร์ดับ เลือดที่ยังไหลอยู่ระเบิดพร้อมกันสูงสุด 26 · หนีให้ห่างจนเลือดหยุดก่อนจันทร์ดับ',
  },
  deathmark: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'ตราประหาร', type: 'doom', dmg: 34, stab: 6, reach: 6.5, windup: 450, wait: 3500, base: 10, share: 0.5, max: 34, knock: 0, cd: 1000, anim: 'dslice',
    hint: 'หายตัวไปโผล่ข้างหลังคู่ แทง 6 แล้วฝังตรา 3.5 วิ · ช่วงนั้นทำดาเมจใส่เขาเท่าไหร่ ตราเก็บไว้ครึ่งหนึ่ง แล้วเงาสี่ร่างฟันพร้อมกัน 10 บวกที่เก็บไว้ (ไม่เกิน 34) · สไลด์ตอนตราแตกหลบได้',
  },
  stormpillar: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'เสาอัสนี', type: 'pillar', dmg: 36, reach: 6.5, radius: 1.7, windup: 1000, slam: 14, life: 4500, knock: 0.8, cd: 1000, anim: 'slam',
    tether: { every: 450, dmg: 4, radius: 0.45, max: 10 }, recall: { dmg: 18, radius: 0.8, windup: 250, run: 450, stun: 600 }, overload: 1,
    hint: 'ค้อนสายฟ้ายักษ์ปักลง 14 (+1 ต่อประจุ) แล้วเป็นเสาอยู่ 4.5 วิ มีสายฟ้าโยงจากเสามาหาเรา ใครขวางสายโดนช็อตครั้งละ 4 · เดินให้สายกวาดผ่านคู่ · กดซ้ำ เรียกค้อนพุ่งกลับตามสาย 18 มึน 0.6 วิ',
  },
  galeheart: {
    cls: 'bow', name: 'หัวใจพายุ', type: 'buff', status: 'gale', windup: 250, life: 5000, move: 1.25, haste: 0.7, knock: 0, cd: 15000, anim: 'cast', free: true,
    hint: 'ดูดลมเข้าตัว 5 วิ วิ่งเร็วขึ้น 25% ยิงถี่ขึ้น 30% และหลุดจากหนืดกับช้าทันที · ไม่ทำดาเมจเอง ใช้ตอนตั้งหลักยิงหรือวิ่งหนี',
  },
  hawk: {
    cls: 'bow', slot: 'v', gauge: true, name: 'เหยี่ยวพายุ', type: 'hawk', dmg: 9, windup: 600, life: 9000, dives: 5, gap: 900, wait: 420, radius: 1.05, mire: 900, knock: 0.4, reach: 9, cd: 1000, anim: 'shoot', free: true,
    hint: 'เรียกเหยี่ยวมาบินเหนือหัว 9 วิ ธนูโดนใคร เหยี่ยวโฉบใส่คนนั้นอีก 9 และหนืด รวม 5 ครั้ง · กดซ้ำ สั่งโฉบจุดที่เล็งเอง · เงาเหยี่ยวบอกจุดก่อน 0.4 วิ ก้าวออกหรือบล็อกได้',
  },
  winddrake: {
    cls: 'bow', slot: 'v', gauge: true, name: 'มังกรบัญชา', type: 'drake', dmg: 11, windup: 650, life: 4200, speed: 7, turn: 2.7, radius: 1.05, every: 800, gap: 400, knock: 1, reach: 8, cd: 1000, anim: 'shoot', free: true,
    hint: 'ปล่อยมังกรลมออกไปเลื้อยเองทั่วลาน 4.2 วิ ชนใครโดน 11 · กดซ้ำกี่ครั้งก็ได้ มังกรหักเลี้ยวไปหาจุดที่เล็ง (แตะเร็ว = หันหาคู่) · มังกรเลี้ยววงกว้าง วิ่งตัดเข้าในโค้งหลบได้',
  },
  // สี่ท่าที่เคยพักไว้ (Man ขอกลับมา 2026-12-26 ให้คนเล่นเลือกใส่เอง) ----------
  voltleap: {
    cls: 'hammer', name: 'กระโจนอัสนี', type: 'leap', dmg: 13, reach: 5.5, radius: 1.7, windup: 650, knock: 0.5, ground: true, recover: 450, cd: 10000, anim: 'slam',
    chase: { wait: 500, dmg: 6, radius: 1, reach: 4.5, charge: 2 },
    hint: 'กระโดดไกล 5.5 m ทุบ 13 · ลงพื้นแล้วฟ้าผ่าตามไปที่คู่ใกล้สุดใน 4.5 m อีก 6 · ฟ้าผ่าโดน ได้ประจุ 2 ขีด · พื้นร้าวเตือน 0.5 วิ เดินออกทัน',
  },
  thundergod: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'ค้อนเทพสายฟ้า', type: 'area', dmg: 38, reach: 6.5, radius: 1.8, windup: 1100, knock: 0, cd: 1000, anim: 'slam',
    hits: [{ at: 0, dmg: 20 }, { at: 400, dmg: 8, radius: 2.8 }, { at: 800, dmg: 10, radius: 3.8, knock: 2.2, heavy: true }],
    overload: 2,
    hint: 'ฟ้าผ่าลงค้อนแล้วทุบ 20 สายฟ้าขยายออกอีกสองชั้น 8 กับ 10 · ใช้ประจุที่สะสมไว้ทั้งหมด ทีแรกแรงขึ้นขีดละ 2 · เตือน 1.1 วิ ยิ่งออกไกลเร็วยิ่งโดนน้อยชั้น',
  },
  windstep: {
    cls: 'bow', name: 'ก้าวลม', type: 'hop', dmg: 6, back: 3, count: 3, spread: 0.2, speed: 20, radius: 0.32, life: 0.5, windup: 380, knock: 0.4, cd: 9000, anim: 'shoot', look: 'galeshot',
    tail: 2500, blast: { radius: 1.8, dmg: 4, push: 2.4 },
    hint: 'ยิงศรลมใส่พื้นหน้าเท้า แรงระเบิดดีดเราถอย 3 m และผลักคนที่ประชิดออก 4 · กลางอากาศยิงพัดอีก 3 ดอก ดอกละ 6 · ลงพื้นแล้ววิ่งและยิงเร็วขึ้น 2.5 วิ',
  },
  starfall: {
    cls: 'bow', slot: 'v', gauge: true, name: 'ฝนดาวตก', type: 'stars', dmg: 5, reach: 8, radius: 3, windup: 900, count: 20, every: 90, star: 0.7, knock: 0, cd: 1000, anim: 'shoot',
    finale: { wait: 450, dmg: 20, radius: 2.4, knock: 2.2, heavy: true },
    skyfire: { dmg: 5, radius: 0.9, wait: 350, gap: 400 },
    hint: 'ดาวตก 20 ดวงทั่ววง 3 m ดวงละ 5 ปิดด้วยดวงใหญ่ 20 · ระหว่างฟ้าเปิดยิงต่อได้ ธนูที่โดนเรียกดาวตกเพิ่มอีก 5 · เตือน 0.9 วิ เดินระหว่างดวงหรือออกจากวง',
  },
  // ชุดที่ 2 (Man อนุมัติ 2026-11-30) ----------
  parry: {
    // ค่าเดิมก่อน 11-30: window 400, cd 8000, counter 15, stun 500, ลูกยิงแค่กันได้ไม่สวน
    cls: 'sword', name: 'กระจกมิติ', type: 'parry', window: 600, cd: 9000, counter: 18, stun: 1200, reflect: 0.6, whiff: 500, delay: 160, step: 1.1,
    gain: 20,
    hint: 'กางกระจก 0.6 วิ โดนฟันช่วงนี้ = ไม่เสียเลือด ก้าวสวนฟันกลับ 18 มึน 1.2 วิ ได้เกจ 20 · ลูกยิงตีกลับไปหาคนยิง · ไม่มีใครตี = เสียจังหวะ 0.5 วิ',
  },
  leap: {
    cls: 'hammer', slot: 'r', name: 'กระโจนถล่ม', type: 'leap', dmg: 16, reach: 5, radius: 1.9, windup: 600, knock: 1.2, stun: 600, ground: true, crack: 2000, recover: 600, cd: 10000, anim: 'slam',
    quake: { wait: 550, dmg: 5, inner: 1.7, outer: 3.5 },
    hint: 'กระโดดไกล 5 m ทุบ 16 หินฟาดหัวมึน 0.6 วิ · อีกครึ่งวิคลื่นหินผุดไล่ออกนอกวง 5 · เศษหินค้าง 2 วิ เดินผ่านแล้วหนืด · กระโดดหลบได้',
  },
  venom: {
    cls: 'dagger', name: 'มีดพิษ', type: 'shot', dmg: 8, speed: 16, radius: 0.3, life: 1, windup: 140, knock: 0.4, slow: 2000, poison: 4000, cd: 9000, anim: 'jab', look: 'knife',
    hint: 'ปามีด 8 เดินช้า 2 วิ + ติดพิษเลือดไหล 4 วิ · บล็อกได้ = ไม่ติดพิษ · แทงหลัง (ท่าชาร์จ) ทำให้เลือดไหล',
  },
  spikes: {
    cls: 'spear', name: 'แนวหอกผุด', type: 'line', dmg: 16, points: [1.7, 3.6, 5.5], every: 110, radius: 0.95, windup: 450, knock: 0.6, launch: 700, ground: true, cd: 9000, anim: 'slam',
    hint: 'ปักหอกลงพื้น หอกผุดเป็นแนวตรง 3 จุดไกล 5.5 m โดนแล้วลอยล้ม · พื้นร้าวเตือน กระโดดหลบได้',
  },
  trap: {
    cls: 'bow', slot: 'r', name: 'กับดักเถาวัลย์', type: 'trap', dmg: 6, radius: 0.6, windup: 250, arm: 800, root: 1300, max: 4, sight: 2.6, knock: 0, cd: 6000, anim: 'chop',
    expose: { dmg: 6, ms: 4000 },
    hint: 'ซ่อนกับดักที่เท้า (สูงสุด 4 อัน) คู่มองไม่เห็นจนกว่าจะเข้าใกล้ 2.6 m · เหยียบแล้วเถาวัลย์รัดขา 1.3 วิ และเปราะ โดนธนูดอกถัดไปแรงขึ้น 6 · โดนได้ทั้งสองฝั่ง กระโดดข้ามได้',
  },
  icegrip: {
    cls: 'staff', name: 'น้ำแข็งเกาะขา', type: 'around', dmg: 6, radius: 2.4, windup: 350, knock: 0, root: 1500, ground: true, cd: 11000, anim: 'cast',
    hint: 'น้ำแข็งแผ่รอบตัว 2.4 m เกาะขาให้ขยับไม่ได้ 1.5 วิ · กระโดดหลบได้',
  },
  // ชุดเดิม (พักไว้ใน SKILLS_OFF · เอากลับ = ลบชื่อออกจากรายการนั้น แล้วใส่ตัวใหม่แทน) ----------
  bash: {
    cls: 'shield', name: 'กระแทกโล่', type: 'melee', dmg: 8, range: 2, arc: 80, windup: 200, knock: 1.4, lunge: 1.5, stun: 500, cd: 8000, anim: 'jab',
    // พุ่งแค่ 1.5 m (แดชเดิม 3 m ที่ Man ปิดเพราะโกง) และต้องง้างก่อน อีกฝ่ายเห็นแล้วกลิ้งหลบได้
    hint: 'พุ่งไปข้างหน้า 1.5 m กระแทกให้มึน 0.5 วิ',
  },
  whirl: {
    cls: 'hammer', name: 'หมุนค้อน', type: 'around', dmg: 6, radius: 2, windup: 150, ticks: 5, every: 300, knock: 0.6, move: 0.6, cd: 10000, anim: 'slam',
    hint: 'หมุนตีรอบตัว 1.5 วิ ครั้งละ 6 · ระหว่างหมุนเดินช้า ตีปกติไม่ได้',
  },
  sweep: {
    cls: 'spear', name: 'กวาดหอก', type: 'melee', dmg: 9, range: 2.5, arc: 180, windup: 220, knock: 2.6, cd: 8000, anim: 'slash',
    // แก้จุดอ่อนหอกที่แทงได้แนวแคบ: คนที่เข้ามาด้านข้างก็กวาดออกได้
    hint: 'ฟาดครึ่งวงกลมข้างหน้า 2.5 m กระเด็นไกล',
  },
  volley: {
    cls: 'bow', name: 'ศรแยกลม', type: 'shot', dmg: 8, count: 3, spread: 0.26, speed: 20, radius: 0.35, life: 1.2, windup: 280, knock: 0.6, cd: 7000, anim: 'shoot', look: 'galeshot',
    bounce: 0.6,
    hint: 'ยิง 3 ดอกเป็นพัด ดอกละ 8 · ชนเสาหรือขอบลานแล้วเด้งต่อได้หนึ่งครั้ง',
  },
  frost: {
    cls: 'staff', name: 'วงน้ำแข็ง', type: 'around', dmg: 6, radius: 2.5, windup: 180, knock: 1.2, slow: 2000, cd: 9000, anim: 'cast',
    // ไว้หนีสายประชิดที่เข้ามาติดตัว (จอมเวทเลือดน้อย ยิงช้า)
    hint: 'ระเบิดน้ำแข็งรอบตัว 2.5 m อีกฝ่ายเดินช้าลงครึ่งหนึ่ง 2 วิ',
  },
  knife: {
    cls: 'dagger', name: 'มีดบิน', type: 'shot', dmg: 10, speed: 16, radius: 0.3, life: 1, windup: 140, knock: 0.4, slow: 1200, cd: 10000, anim: 'jab', look: 'knife',
    // ไว้ตามคนที่ยืนยิงจากไกล (มีดคู่ระยะสั้นมาก)
    hint: 'ปามีด 10 ดาเมจ อีกฝ่ายเดินช้า 1.2 วิ',
  },
};
// สกิลที่พักไว้ (Man: "สกินเก่าไม่ต้องลบก็ได้ เผื่อได้กลับมาใช้") · กติกา/effect/เทสยังอยู่ครบ
// มีดพิษ น้ำแข็งเกาะขา พัก 2026-12-25 (ชุดที่ 3 มาแทน) · สวนกลับกับยิงกระจายกลับมา 2026-12-26 หน้าตาใหม่
// firewheel, starfall: พักไว้ในคลังตามที่ Man สั่ง 2026-12-26 ภาพและกติกายังอยู่ครบ จะหยิบไปปรับใช้ทีหลัง
// ก้าวผ่ามิติ จันทร์แดง ร้อยเงา ค้อนเทพสายฟ้า วิหควายุ มังกรวายุ: กลไกซ้ำกับท่าอื่น ชุดที่ 5 มาแทน 2026-12-26
export const SKILLS_OFF = ['riftstep', 'redmoon', 'nightline', 'thundergod', 'stormbird', 'winddragon', 'firewheel', 'starfall', 'bash', 'whirl', 'sweep', 'frost', 'knife', 'venom', 'icegrip'];

// ---------- เกจไม้ตาย + กลไกประจำอาชีพ (Man เลือก 2026-12-25) ----------
// ทำดาเมจได้ 1 ต่อหน่วย โดนตีได้ครึ่ง → คนกำลังแพ้ก็มีไม้ตายให้พลิก · โหมดลองอาวุธเกจเต็มตลอด
export const GAUGE = { max: 100, deal: 1, take: 0.5, perfect: 10 };
// max = จำนวนขีดที่โชว์ใต้ช่องสกิล · ขีดนับที่ server (f.stack) หน้าเว็บแค่วาด
export const PASSIVES = {
  sword: { name: 'รอยแยก', max: 3, ttl: 10000, gap: 0.7, text: 'ฟันโดนทิ้งรอยแยก ใช้เก็บดาบให้ระเบิด' },
  dagger: { name: 'ตราเลือด', max: 3, ttl: 6000, bleed: 3000, text: 'แทงโดนติดตรา ครบ 3 ขีด คู่เลือดไหล' },
  hammer: { name: 'ประจุ', max: 5, stun: 700, text: 'ตี โดนตี หรือบล็อก ครบ 5 สกิลถัดไปมึน' },
  bow: { name: 'ลมส่ง', max: 1, range: 6, ms: 2500, move: 1.2, haste: 0.8, text: 'ยิงโดนจากไกล วิ่งและยิงเร็วขึ้น' },
  staff: { name: 'เข็มเวลา', max: 3, boost: 1.2, refund: 2500, text: 'ร่ายครั้งที่ 4 แรงขึ้น คืนคูลดาวน์' },
};
// ---------- คอมโบ 1-2-3 (Man ขอ 2026-11-29) ----------
// ตีโดน/วืดแล้วกดต่อภายใน COMBO_WINDOW ms หลังพร้อมตี = จังหวะถัดไป · ช้ากว่านั้น/โดนตี/กลิ้ง/ใช้สกิล = กลับจังหวะ 1
// แต่ละจังหวะทับค่าอาวุธเฉพาะที่ระบุ: anim = ท่า · mult = คูณดาเมจ · windup/cooldown = บวกเพิ่ม (ms) · knock = คูณระยะกระเด็น
// range/radius = บวกระยะ · arc = มุมใหม่ · heavy = จังหวะปิดคอมโบ (หน้าเว็บโชว์ effect แรงกว่า)
// จังหวะสุดท้ายแรงขึ้นแต่ง้างนานขึ้น → อีกฝ่ายเห็นแล้วหลบ/บล็อกทัน (Man: "ต้องหลบได้")
// ธนู/คทาไม่มีคอมโบ (ยิงไกลใช้ท่าชาร์จแทน)
export const COMBO_WINDOW = 450;
export const COMBOS = {
  fists: [{}, { anim: 'punchb' }, { anim: 'kick', mult: 1.6, windup: 60, cooldown: 120, knock: 1.8, heavy: true }],
  sword: [{}, { anim: 'slice' }, { anim: 'chop', mult: 1.6, windup: 90, cooldown: 150, knock: 1.8, heavy: true }],
  dagger: [{}, { anim: 'dslice' }, { anim: 'dchop', mult: 1.7, windup: 60, cooldown: 120, knock: 2.2, heavy: true }],
  spear: [{}, { anim: 'hslice', arc: 90, range: -0.6, mult: 0.8 }, { mult: 1.35, range: 1, windup: 100, cooldown: 150, knock: 1.5, heavy: true }],
  shield: [{}, { anim: 'kick' }, { mult: 1.5, windup: 80, cooldown: 150, knock: 2, heavy: true }],
  hammer: [{}, { anim: 'spinslam', mult: 1.15, radius: 0.6, windup: 120, cooldown: 200, knock: 1.3, heavy: true }],
};

// จังหวะถัดไป: ยังอยู่ในช่วงต่อคอมโบ (comboUntil) และยังไม่ครบชุด = +1 · นอกนั้นเริ่มจังหวะแรก (0)
export function nextComboStep(kind, prevStep, now, comboUntil) {
  const chain = COMBOS[kind];
  if (!chain || now > comboUntil) return 0;
  return prevStep + 1 < chain.length ? prevStep + 1 : 0;
}

// ค่าท่าตีปกติของอาวุธในจังหวะ step (server ใช้ตัดสินดาเมจ · หน้าเว็บใช้เล่นท่า/วาดรอยฟัน → ตรงกันเสมอ)
export function attackSpec(kind, step = 0) {
  const w = WEAPONS[kind];
  const s = COMBOS[kind]?.[step];
  if (!s) return { ...w, key: kind, step: 0 };
  return {
    ...w,
    key: kind,
    step,
    anim: s.anim ?? w.anim,
    dmg: Math.round(w.dmg * (s.mult ?? 1)),
    windup: w.windup + (s.windup ?? 0),
    cooldown: w.cooldown + (s.cooldown ?? 0),
    knock: w.knock * (s.knock ?? 1),
    arc: s.arc ?? w.arc,
    ...(w.range === undefined ? {} : { range: w.range + (s.range ?? 0) }),
    ...(w.radius === undefined ? {} : { radius: w.radius + (s.radius ?? 0) }),
    heavy: Boolean(s.heavy),
  };
}

// ---------- ท่าชาร์จ: กดโจมตีค้างแล้วปล่อย (Man ขอ 2026-11-29 · ใช้แทนสกิล R ที่วางไว้ Phase 2 จะได้ไม่ต้องเพิ่มปุ่ม) ----------
// start = กดค้างนานเท่านี้ (ms) หน้าเว็บถึงเริ่มชาร์จ (กดสั้น = ตีปกติ) · min = ชาร์จอย่างน้อยเท่านี้ถึงปล่อยออกท่าได้ (น้อยกว่า = ยกเลิก)
// full = ชาร์จเต็มที่เวลานี้ · minMult = ดาเมจตอนชาร์จน้อยสุดเทียบกับเต็ม · move = เดินช้าระหว่างชาร์จ · recover = รอหลังจบท่า
// โดนตีเข้า (ไม่ได้บล็อก) ระหว่างชาร์จ = หลุด ต้องเริ่มใหม่ (ความเสี่ยงที่แลกกับท่าแรง)
export const CHARGE = { start: 300, min: 400, full: 1000, minMult: 0.6, move: 0.5, recover: 400 };
// type/ค่ากลางเหมือนสกิล · lunge = พุ่ง (m) · back = คูณดาเมจถ้าอยู่ข้างหลังคู่ · ground = วงบนพื้น กระโดดหลบได้ · size = ขนาดลูกยิงที่วาด
export const CHARGES = {
  thrust: {
    cls: 'sword', name: 'แทงพุ่ง', type: 'melee', dmg: 26, range: 2.4, arc: 40, windup: 120, knock: 2.6, lunge: 2.4, anim: 'jab',
    hint: 'พุ่งแทงไปข้างหน้า 2.4 m แรงสุด 26',
  },
  backstab: {
    cls: 'dagger', name: 'ย่องแทง', type: 'melee', dmg: 12, range: 1.9, arc: 110, windup: 120, knock: 0.3, lunge: 2.8, back: 2, bleed: 2000, anim: 'dchop',
    hint: 'พุ่งเข้าหาคู่ 2.8 m แทงแล้วเลือดไหล 2 วิ · แทงจากข้างหลัง ดาเมจ ×2',
  },
  quake: {
    cls: 'hammer', name: 'ทุบแผ่นดิน', type: 'around', ground: true, dmg: 28, radius: 3, windup: 220, knock: 3, stun: 900, anim: 'slam',
    hint: 'ทุบพื้นเป็นวงรอบตัว 3 m โดนแล้วมึน · กระโดดหลบได้',
  },
  pierce: {
    cls: 'spear', name: 'แทงทะลวง', type: 'melee', dmg: 24, range: 4.5, arc: 24, windup: 160, knock: 3, pierce: 1, anim: 'stab',
    hint: 'แทงไกล 4.5 m ทะลุการบล็อก',
  },
  push: {
    cls: 'shield', name: 'ดันโล่', type: 'melee', dmg: 10, range: 2, arc: 110, windup: 120, knock: 5.5, lunge: 1.2, stun: 300, anim: 'jab',
    hint: 'ดันโล่ผลักคู่กระเด็นไกลมาก + มึนสั้นๆ',
  },
  snipe: {
    cls: 'bow', name: 'ธนูทะลวง', type: 'shot', dmg: 24, speed: 32, radius: 0.3, life: 1.3, windup: 120, knock: 1.6, pierce: 0.6, anim: 'shoot', look: 'bow', size: 1.5,
    hint: 'ลูกธนูเร็วมาก แรงสุด 24 ทะลุบล็อกบางส่วน',
  },
  meteor: {
    cls: 'staff', name: 'อุกกาบาต', type: 'shot', dmg: 28, speed: 8, radius: 1.25, life: 2.2, windup: 200, knock: 3, anim: 'cast', look: 'staff', size: 1.7,
    hint: 'ลูกไฟยักษ์ช้า ลูกใหญ่หลบยาก แรงสุด 28',
  },
};
export const CLASS_CHARGE = Object.fromEntries(Object.entries(CHARGES).map(([key, c]) => [c.cls, key]));

// ชาร์จไว้นานเท่าไหร่ → พลัง 0..1 (null = สั้นเกิน ไม่ออกท่า)
export function chargePower(heldMs) {
  if (!(heldMs >= CHARGE.min)) return null;
  return Math.min(1, (heldMs - CHARGE.min) / (CHARGE.full - CHARGE.min));
}
// ค่าท่าชาร์จตามพลัง: ดาเมจไล่จาก minMult → เต็ม · ระยะกระเด็นตามด้วย
export function chargeSpec(key, power) {
  const c = CHARGES[key];
  const k = CHARGE.minMult + (1 - CHARGE.minMult) * power;
  return { ...c, key, dmg: Math.round(c.dmg * k), knock: c.knock * k, heavy: true, power };
}

// ---------- คลังสกิล (Man ขอ 2026-12-26: เลือกวางลงช่องเอง · ตอนนี้อาชีพละ 8 ท่า ธรรมดา 5 ไม้ตาย 3) ----------
// skill = ลงช่อง Q หรือ R ก็ได้ ห้ามซ้ำกัน · ult = ลงช่อง V อย่างเดียว เพราะใช้เกจ · ตัวหน้าสุดคือชุดเริ่มต้น
export const SKILL_POOL = {
  sword: { skill: ['riftwave', 'riftburst', 'parry', 'inkring', 'inkline'], ult: ['riftcut', 'daybreak', 'sakura', 'inkworld'] },
  dagger: { skill: ['shadow', 'bloodrush', 'bloodweb', 'bloodfan', 'shadowchain', 'bloodtrail'], ult: ['bloodmoon', 'deathmark', 'nightbeast', 'blooddoll'] },
  hammer: { skill: ['thrown', 'leap', 'voltleap', 'faultline', 'eruption', 'rockwall', 'seesaw'], ult: ['gravity', 'stormpillar', 'titanhand'] },
  bow: { skill: ['cyclone', 'windstep', 'trap', 'volley', 'galepush', 'huntmark', 'galeheart', 'stillair'], ult: ['skybeam', 'hawk', 'winddrake', 'windstag'] },
  staff: { skill: ['blackhole', 'rewind', 'orbit', 'sandglass', 'starjelly', 'timedebt'], ult: ['timestop', 'loom', 'starchess', 'timeloop'] },
  // อาชีพที่พักไว้ มีท่าเดียว
  spear: { skill: ['spikes'], ult: [] },
  shield: { skill: ['bash'], ult: [] },
};
// สกิลเดียวที่มีหลายรูปแบบ (Man ขอ 2026-12-26 เพราะท่าคล้ายกัน): เลือกรูปแบบตอนจัดชุด ใส่พร้อมกันสองช่องไม่ได้
// ตัวแรกคือรูปแบบเริ่มต้น · labels เรียงตรงกับ keys
export const SKILL_FORMS = [
  { name: 'กระโจนทุบ', keys: ['leap', 'voltleap'], labels: ['แผ่นดินไหว', 'สายฟ้า'] },
  { name: 'ธนูลม', keys: ['cyclone', 'windstep'], labels: ['พายุดูด', 'ถอยยิงพัด'] },
];
export const formOf = (key) => SKILL_FORMS.find((f) => f.keys.includes(key)) ?? null;
export const sameSkill = (a, b) => a === b || Boolean(formOf(a)?.keys.includes(b));
// คลังแบบที่คนเห็น: สกิลหลายรูปแบบนับเป็นช่องเดียว (ใช้ตัวแรกเป็นตัวแทน)
export const poolTiles = (keys) => keys.filter((key) => (formOf(key)?.keys[0] ?? key) === key);
export const SLOTS = ['q', 'r', 'v'];
export const poolFor = (cls, slot) => SKILL_POOL[cls]?.[slot === 'v' ? 'ult' : 'skill'] ?? [];
// ชุดที่ผู้เล่นส่งมา → ชุดที่ใช้ได้จริง · ท่าผิดอาชีพ/ผิดช่อง/ซ้ำกัน = เติมด้วยท่าแรกที่ยังว่าง
export function cleanSkills(cls, raw) {
  const { skill, ult } = SKILL_POOL[cls];
  const asked = (slot) => (poolFor(cls, slot).includes(raw?.[slot]) ? raw[slot] : null);
  const q = asked('q') ?? skill.find((key) => !sameSkill(key, asked('r'))) ?? null;
  const r = asked('r') && !sameSkill(asked('r'), q) ? asked('r') : skill.find((key) => !sameSkill(key, q)) ?? null;
  return { q, r, v: asked('v') ?? ult[0] ?? null };
}
// วางท่าลงช่อง: ท่านั้น (หรืออีกรูปแบบของมัน) อยู่อีกช่องอยู่แล้ว = สลับที่กัน · วางผิดช่อง = ชุดเดิม
export function placeSkill(cls, skills, slot, key) {
  if (!poolFor(cls, slot).includes(key)) return skills;
  const from = SLOTS.find((s) => sameSkill(skills[s], key));
  return cleanSkills(cls, { ...skills, ...(from ? { [from]: skills[slot] } : {}), [slot]: key });
}
const DEFAULT_SKILLS = Object.fromEntries(Object.keys(SKILL_POOL).map((cls) => [cls, cleanSkills(cls)]));
// อาชีพ → สกิลของชุดเริ่มต้น · skillOf = ของคนสู้คนนั้นจริง ๆ
export const skillAt = (cls, slot = 'q') => DEFAULT_SKILLS[cls]?.[slot] ?? null;
// สกิลนี้อยู่ช่องไหนของคนนี้ (null = ไม่ได้ใส่มา)
export const slotOf = (f, key) => SLOTS.find((slot) => skillOf(f, slot) === key) ?? null;
export function skillOf(f, slot = 'q') {
  const key = f?.skills?.[slot];
  return key && SKILLS[key]?.cls === f.cls ? key : skillAt(f?.cls, slot);
}
export const CLASS_SKILL = Object.fromEntries(Object.keys(SKILL_POOL).map((cls) => [cls, skillAt(cls, 'q')]));
export const slotsOf = (cls) => SLOTS.filter((slot) => skillAt(cls, slot));
// ชื่ออาชีพ (โชว์ในเมนู/หน้าชื่อ)
export const CLASS_NAMES = { sword: 'นักดาบ', shield: 'ผู้พิทักษ์', hammer: 'คนเถื่อน', spear: 'ทหารหอก', bow: 'นักธนู', staff: 'จอมเวท', dagger: 'นักฆ่า' };
export const SLOW_MOVE = 0.5; // โดนทำให้ช้า = เดินเร็วเท่านี้

// อาชีพที่ส่งมาจากหน้าเว็บ · รับชุดอาวุธแบบเก่า ([หลัก, รอง]) ด้วย ใช้อาวุธหลักเป็นอาชีพ (เครื่องที่ยังเปิดหน้าเก่าค้างไว้)
// ผิดรูป → อาชีพเริ่มต้น
export function cleanClass(raw) {
  const kind = Array.isArray(raw) ? raw[0] : raw;
  return CLASS_KINDS.includes(kind) ? kind : DEFAULT_CLASS;
}

// ---------- สตามินา / ท่าหลบ ----------
// ใช้แค่ตอนกลิ้ง (กันกลิ้งรัวจนอมตะตลอด) · ไม่ได้กลิ้งสักพัก = ฟื้นเอง
export const STAMINA = {
  max: 100,
  regen: 30, // ต่อวินาที
  regenDelay: 650, // กลิ้งแล้วพักนานเท่านี้ก่อนเริ่มฟื้น (ms)
  roll: 30,
  // dash: 20, // ปิดไว้ก่อน: แดชพุ่งไกลเร็วเกินไป เล่นแล้วโกง (Man ขอ 2026-11-27) · เปิดกลับ = ใส่ค่านี้ + DASH_ENABLED = true
};
export const DASH_ENABLED = false;
// โล่ใหญ่: บล็อกได้ = โดน chip ดาเมจ · เสียสตามินา cost ต่อครั้ง (ท่าที่ทะลุบล็อก เช่น ค้อน เสียเพิ่มตาม pierce)
export const SHIELD = { chip: 1, cost: 15 };
// ยาเติมเลือด: แมตช์ละ 2 ขวด · ดื่มนาน (ระหว่างดื่มเดินช้า ตี/กลิ้ง/บล็อกไม่ได้) → ต้องหาจังหวะปลอดภัยก่อนดื่ม
// เลือดเข้าตอนดื่มเสร็จ · โดนตีระหว่างดื่มไม่ยกเลิก (ขวดหมดไปแล้วตั้งแต่ยกดื่ม) · Man ขอ 11-28
// ยาไม่จำกัดขวด แต่ดื่มแล้วต้องรอ cd (นับจากตอนยกดื่ม) · Man 11-29: เดิม 2 ขวด/แมตช์ → ไม่จำกัด + cd 15 วิ
// 15 วิ = แมตช์ 1v1 120 วิ ดื่มได้ราว 7 ครั้ง · ตีเข้าเฉลี่ยเร็วกว่าเลือดที่ได้คืน เลยยังต้องสู้ ไม่ใช่วิ่งหนีดื่มยาจนหมดเวลา
export const POTION = { heal: 35, ms: 1600, move: 0.35, cd: 15000 };
export const ROLL_MS = 480; // กลิ้งทั้งท่า (ตีไม่ได้)
export const ROLL_IFRAME_MS = 330; // ช่วงแรกของการกลิ้ง = โดนอะไรไม่เข้า
export const ROLL_DIST = 3.4;
// ความเร็วลดลงตามแรงเสียดทาน ระยะรวมกับช่วงหลบยังเท่ากติกาเดิม
export function slideSpeed(elapsed) {
  const t = Math.max(0, Math.min(1, elapsed / ROLL_MS));
  return ROLL_DIST / (ROLL_MS / 1000) * (1.55 - 1.10 * t);
}
export const DASH_MS = 170;
export const DASH_DIST = 3;
export const SWAP_MS = 350; // โหมดลองอาวุธ: เปลี่ยนอาวุธแล้วต้องรอแป๊บนึงก่อนตี
export const SKILL_RECOVER_MS = 250; // ใช้สกิลแล้วต้องรอเท่านี้หลังจบท่าถึงตีปกติได้ (กันกดสกิล+ตีซ้อนกันในจังหวะเดียว)
export const BLOCK_ARC = 150; // บล็อกได้เฉพาะที่มาจากด้านหน้า (องศารวม)
export const BLOCK_MOVE = 0.5; // ยกการ์ดอยู่เดินช้าลง
// ปัดจังหวะพอดี (Man 11-29 อยากให้บล็อกน่ากด): ยกการ์ดไม่เกิน window ms ก่อนโดน = ไม่เสียเลือด + คนตีเสียหลัก stun ms
// rearm = ยกการ์ดซ้ำเร็วกว่านี้ไม่ได้ช่วงปัด (กันกดบล็อกรัวๆ ให้ติดช่วงปัดตลอด ต้องอ่านจังหวะจริง)
// ทำไม 220: ปุ่มกดจากเครื่องถึง server มีหน่วง ช่วงแคบกว่านี้คนเน็ตช้าจะปัดไม่ติดเลย
export const PERFECT_BLOCK = { window: 220, rearm: 700, stun: 700 };
// สวนกลับหลังบล็อก: บล็อกโดน (แบบไหนก็ได้) แล้วตีภายใน window ms = ดาเมจ ×mult และง้างเร็วขึ้น (windup ×speed)
// ให้คนที่ตั้งรับได้เปลี่ยนเป็นฝ่ายรุก ไม่ใช่แค่ลดดาเมจแล้วยืนเฉย
// ท่าสวนเป็นจังหวะ 1 ของคอมโบเสมอ + ดาเมจเพิ่ม ×mult แต่เพิ่มไม่เกิน cap (11-29 จำลองแล้ว: ค้อนสวน ×1.5 ไม่มีเพดาน = 63 ทีเดียวเกือบตาย)
export const RIPOSTE = { window: 800, mult: 1.5, cap: 8, speed: 0.5 };
export const riposteDmg = (dmg) => dmg + Math.min(Math.round(dmg * (RIPOSTE.mult - 1)), RIPOSTE.cap);

// ลูกยิงลอยที่ความสูงอก (ตีนยืน + 1 m) · ตีนคนโดนต้องอยู่ต่ำกว่าลูก และหัวสูงกว่า → กระโดดข้ามลูกธนูได้
export const SHOT_HEIGHT = 1;
// ค้อนทุบพื้น: ลอยสูงจากพื้นที่คนทุบยืนเกินเท่านี้ = รอด
export const SLAM_DODGE_Y = 0.6;

// ---------- กระโดดฟัน (Man อนุมัติ 2026-12-04 แบบ ก) ----------
// กดตีตอนลอยสูงจากพื้นตั้งแต่ minY = ค้างกลางอากาศ hang ms แล้วพุ่งลงไปข้างหน้า fall ms ฟันเป็นวงตรงจุดลง
// ลงแล้วชะงัก recover ms (ช่องให้อีกฝ่ายสวน) · มีพื้นร้าวเตือนตั้งแต่กด ให้กลิ้งหลบทัน (Man: "ต้องหลบได้")
// บล็อกได้ตามปกติ แต่คนบล็อกกระเด็นไกล blockKnock (แบบ ก: ไม่ทะลุการ์ด กันคนกระโดดรัวอย่างเดียว)
// ปัดได้ = คนกระโดดเสียหลัก stagger ms (นานกว่าตีปกติ เพราะท่านี้เสี่ยงกว่า)
// serverMinY = เกณฑ์ที่ server ใช้ (ต่ำกว่าหน้าเว็บ) เผื่อตำแหน่งที่ส่งมาช้ากว่าภาพนิดหน่อย
export const PLUNGE = { minY: 0.4, serverMinY: 0.2, hang: 120, fall: 160, recover: 450, stagger: 800, blockKnock: 2.4 };
// ธนู/คทาไม่มี (ยิงกลางอากาศได้ตามเดิม) · reach = พุ่งไปข้างหน้าไกลสุด (เจอคู่ก่อนก็ลงตรงคู่)
// มีดคู่ไม่มี: จำลองบอทชนบอท 12-04 แบบฟันลง 2 ครั้ง ชนะเหลือ 35–38% ทุกค่าที่ลอง (ดาเมจ 8/10, ชะงัก 450/200)
// ถอดท่าออก = กลับมา 44% → มีดคู่เป็นสายรัว/กลิ้ง ท่าที่ต้องเสี่ยงลอยทำให้เสียเปรียบ
export const PLUNGES = {
  sword: { name: 'ฟันดิ่ง', dmg: 16, reach: 1.5, radius: 1.6, knock: 1.8, anim: 'chop' },
  hammer: { name: 'ทุบดิ่ง', dmg: 22, reach: 1.5, radius: 2.2, knock: 2, anim: 'slam' },
  spear: { name: 'แทงดิ่ง', dmg: 18, reach: 2.5, radius: 1.2, knock: 1.6, anim: 'stab' },
  shield: { name: 'ทุบโล่ลง', dmg: 12, reach: 1.5, radius: 1.6, knock: 2.2, anim: 'chop' },
};
export const canPlunge = (kind) => Boolean(PLUNGES[kind]);
export const plungeWindup = () => PLUNGE.hang + PLUNGE.fall;
// ตีต่อได้อีกครั้งหลังกดกระโดดฟันกี่ ms (ง้าง + ชะงักหลังลง) · server กับหน้าเว็บใช้ตัวเดียวกัน
export const plungeBusy = () => plungeWindup() + PLUNGE.recover;
// ค่าท่าที่ server ใช้ตัดสิน (โครงเดียวกับสกิล: type/dmg/radius/knock) · heavy = เอฟเฟกต์ระดับท่าหนัก
export function plungeSpec(kind) {
  const p = PLUNGES[kind];
  if (!p) return null;
  return { ...p, key: 'plunge', weapon: kind, type: 'plunge', heavy: true, blockKnock: PLUNGE.blockKnock, stagger: PLUNGE.stagger };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clampArena = (v, half = ARENA_HALF) => clamp(v, -(half - BODY_RADIUS), half - BODY_RADIUS);

// จุด (x, z) อยู่ในสิ่งกีดขวางไหม (pad = เผื่อรัศมี เช่น ตัวคน/ลูกไฟ) · obstacles = ของแผนที่นั้น (obstaclesOf)
export function inPillar(x, z, pad = 0, obstacles = PILLARS) {
  return obstacles.some((p) => {
    let [dx, dz] = [x - p.x, z - p.z];
    // กำแพงของกำแพงภูผาวางเฉียงได้ ต้องหมุนจุดเข้าแกนของกำแพงก่อนเทียบ
    if (p.ry) [dx, dz] = [dx * Math.cos(p.ry) - dz * Math.sin(p.ry), dx * Math.sin(p.ry) + dz * Math.cos(p.ry)];
    return Math.abs(dx) < p.sx + pad && Math.abs(dz) < p.sz + pad;
  });
}

// จุดลงของกระโจน: มีศัตรูอยู่ทางที่เล็งในระยะ = ลงตรงตัวเขา (ตำแหน่งตอนกด เดินออกก็พ้น) · ไม่มี = สุดระยะ · ติดเสาถอยเข้ามา
// ใช้ร่วมกันทั้ง server (ตัดสิน) และหน้าเว็บ (พุ่งทันทีตอนกด ไม่รอ server ตอบ) · foes = [{ x, z }]
const cm = (v) => Math.round(v * 100) / 100;
// ท่าที่เล็งเองได้ว่าจะลงใกล้หรือไกล · s.put = จุดลงห่างกี่เมตร (ไม่มี = ล็อกคู่ให้เอง)
const PLACED = new Set(['leap', 'shadow', 'loom', 'grab', 'stars', 'chess', 'inkring', 'pillar', 'hawk', 'drake', 'scroll', 'seesaw', 'stillair']);
export const placeReach = (s) => (PLACED.has(s?.type) || (s?.type === 'area' && !s.self) ? s.reach : 0);
// ค่าที่หน้าเว็บส่งมา → สเปกของครั้งนี้ · ห้ามเกินระยะของท่า
export function aimedSpec(s, put) {
  const far = placeReach(s);
  return far && Number.isFinite(put) ? { ...s, put: Math.min(far, Math.max(0.5, put)) } : s;
}
export function leapLanding(from, ry, s, foes, obstacles) {
  const fx = Math.sin(ry);
  const fz = Math.cos(ry);
  let d = s.put ?? s.reach;
  for (const foe of s.put ? [] : foes) {
    const dx = foe.x - from.x;
    const dz = foe.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < s.reach && dist > 0.3 && (dx * fx + dz * fz) / dist > 0.9) d = Math.min(d, Math.max(0.5, dist - 0.4));
  }
  for (; d > 0; d -= 0.3) {
    const x = clampArena(from.x + fx * d, halfOf(obstacles));
    const z = clampArena(from.z + fz * d, halfOf(obstacles));
    if (!inPillar(x, z, BODY_RADIUS, obstacles)) return { x: cm(x), z: cm(z) };
  }
  return { x: from.x, z: from.z };
}
// จุดผุดของแนวหอก (เรียงจากใกล้ไปไกล)
// จุดที่เลยขอบลานไม่ผุด (หอกโผล่กลางอากาศนอกลานแล้วดูพัง)
export const linePoints = (from, ry, s, obstacles) => s.points.map((d) => ({ x: cm(from.x + Math.sin(ry) * d), z: cm(from.z + Math.cos(ry) * d) }))
  .filter((p) => Math.abs(p.x) <= halfOf(obstacles) && Math.abs(p.z) <= halfOf(obstacles));

// ---------- จุดของสกิลชุดที่ 3 (server ตัดสิน · หน้าเว็บใช้วาดก่อน server ตอบ) ----------
const openSpot = (x, z, obstacles) => x === clampArena(x, halfOf(obstacles)) && z === clampArena(z, halfOf(obstacles)) && !inPillar(x, z, BODY_RADIUS, obstacles);
// จุดไกลสุดที่ยืนได้ในแนวที่หัน (เงาข้ามเสาได้ แต่ไม่ไปโผล่ในเสา/นอกลาน)
export function farthestSpot(from, ry, reach, obstacles) {
  for (let d = reach; d > 0; d -= 0.2) {
    const x = from.x + Math.sin(ry) * d;
    const z = from.z + Math.cos(ry) * d;
    if (openSpot(x, z, obstacles)) return { x, z };
  }
  return { x: from.x, z: from.z };
}
// ศูนย์กลางท่าวง: ใส่คู่ที่ใกล้สุดในระยะและอยู่แถวทิศที่เล็ง · ไม่มี = ข้างหน้า
export const POINT_CONE = Math.cos((60 * Math.PI) / 180);
export function castPoint(from, ry, s, foes, obstacles) {
  const half = halfOf(obstacles);
  if (s.put) return { x: clampArena(from.x + Math.sin(ry) * s.put, half), z: clampArena(from.z + Math.cos(ry) * s.put, half) };
  const aimed = foes.map((f) => ({ x: f.x, z: f.z, d: Math.hypot(f.x - from.x, f.z - from.z) }))
    .filter((f) => f.d <= s.reach && (f.d < 0.5 || (Math.sin(ry) * (f.x - from.x) + Math.cos(ry) * (f.z - from.z)) / f.d >= POINT_CONE))
    .sort((a, b) => a.d - b.d)[0];
  if (aimed) return { x: aimed.x, z: aimed.z };
  return { x: clampArena(from.x + Math.sin(ry) * s.reach * 0.7, half), z: clampArena(from.z + Math.cos(ry) * s.reach * 0.7, half) };
}
// ด้ายทองของทอชะตา: แต่ละเส้นพาดคนละมุม เฉียดจุดกลางสลับซ้ายขวา จึงมีช่องว่างให้ยืนหลบ
// คืน [{ x, z, ry }] = จุดเริ่มของเส้นกับทิศ (ยาว s.length)
const STRAND_TURN = 2.2;
const STRAND_SIDE = [0, 0.7, -0.7, 0.35, -0.35];
export function loomLines(center, ry, s) {
  return Array.from({ length: s.strands }, (_, i) => {
    const a = ry + 0.6 + i * STRAND_TURN;
    const side = STRAND_SIDE[i % STRAND_SIDE.length];
    return { x: cm(center.x + Math.cos(a) * side - Math.sin(a) * (s.length / 2)), z: cm(center.z - Math.sin(a) * side - Math.cos(a) * (s.length / 2)), ry: a };
  });
}
// ดาวตกแต่ละดวงลงตรงไหน: กระจายทั่ววงเท่า ๆ กัน (ไม่กองกลาง) แต่ลำดับสลับไปมา เดาดวงถัดไปไม่ได้ · seed = มุมเริ่ม
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
export function starDrops(center, s, seed) {
  return Array.from({ length: s.count }, (_, i) => {
    const j = (i * 7) % s.count;
    const r = s.radius * Math.sqrt((j + 0.5) / s.count);
    const a = seed + j * GOLDEN;
    return { x: cm(center.x + Math.cos(a) * r), z: cm(center.z + Math.sin(a) * r) };
  });
}
// ค้อนที่ขว้าง: k 0..1 = ไปแล้ววนกลับจุดเดิม โค้งออกข้างให้ขากลับคนละแนวกับขาไป
export function throwPoint(from, ry, s, k) {
  const g = k < 0.5 ? 1 - (1 - k * 2) ** 2 : 1 - (k * 2 - 1) ** 2;
  const side = Math.sin(k * Math.PI * 2) * s.sway;
  return { x: from.x + Math.sin(ry) * (0.5 + g * (s.reach - 0.5)) + Math.cos(ry) * side, z: from.z + Math.cos(ry) * (0.5 + g * (s.reach - 0.5)) - Math.sin(ry) * side };
}

// ---------- สกิลชุดที่ 4 ----------
// จุด p เทียบกับคนยืนที่ from หันไป ry · along = ข้างหน้า, side = ข้างขวา (แกนเดียวกับภาพเอฟเฟกต์)
export function localOf(from, ry, p) {
  const [dx, dz] = [p.x - from.x, p.z - from.z];
  return { along: dx * Math.sin(ry) + dz * Math.cos(ry), side: dx * Math.cos(ry) - dz * Math.sin(ry) };
}
export const aheadOf = (from, ry, along, side = 0) => ({ x: from.x + Math.sin(ry) * along + Math.cos(ry) * side, z: from.z + Math.cos(ry) * along - Math.sin(ry) * side });
// กล่องกันเดิน/กันลูกยิงของกำแพง (โครงเดียวกับ obstacles ของแผนที่)
export const wallBox = (from, ry, s) => ({ ...aheadOf(from, ry, s.ahead), sx: s.half, sz: s.thick, h: 2.6, ry });
// จุดตัดของสองเส้น (ไม่ตัดกัน = กลางเส้นล่าสุด) · ใช้วางตราประทับของพู่กันสังหาร
export function crossOf([one, two]) {
  const mid = (l) => ({ x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2 });
  if (!two) return mid(one);
  const [ax, az] = [one.b.x - one.a.x, one.b.z - one.a.z];
  const [bx, bz] = [two.b.x - two.a.x, two.b.z - two.a.z];
  const det = ax * bz - az * bx;
  if (Math.abs(det) < 1e-3) return mid(two);
  const t = ((two.a.x - one.a.x) * bz - (two.a.z - one.a.z) * bx) / det;
  return t >= 0 && t <= 1 ? { x: one.a.x + ax * t, z: one.a.z + az * t } : mid(two);
}
// คนในกำมือหินอยู่ตรงไหน ณ t ms หลังกดท่า · y = สูงจากพื้น, out = เลยจุดที่โดนคว้าไปข้างหน้า
// ภาพมือ (vfx) กับตำแหน่งตัวคน (server และทุกเครื่อง) ใช้สูตรเดียวกัน คนจึงไม่หลุดจากมือ
export function graspAt(s, t) {
  const k = (from, to) => clamp((t - from) / (to - from), 0, 1);
  const HIGH = 4;
  const rise = 0.55 * k(s.windup, s.windup + 60) + (HIGH - 0.55) * (1 - (1 - k(s.windup + 190, s.crushAt - 150)) ** 3);
  if (t < s.crushAt + 100) return { y: rise, out: 0 };
  const lean = -0.3 * (1 - (1 - k(s.crushAt + 100, s.slamAt - 220)) ** 3) + 1.92 * k(s.slamAt - 220, s.slamAt) ** 2.4;
  return { y: Math.max(0, HIGH * Math.cos(lean)), out: HIGH * Math.sin(lean) };
}
// ---------- หมากสวรรค์ ----------
export const CHESS_HALF = 4; // 9 ช่อง นับจากช่องกลางออกไปข้างละ 4
export const chessHits = (kind, dx, dz) => {
  const [a, b] = [Math.abs(dx), Math.abs(dz)];
  if (!a && !b) return true; // ใต้ตัวหมาก
  if (kind === 'knight') return a + b === 3 && a > 0 && b > 0;
  return !a || !b || (kind === 'queen' && a === b);
};
export function chessCell(board, p) {
  const { along, side } = localOf(board, board.ry, p);
  return { x: Math.round(side / board.cell), z: Math.round(along / board.cell) };
}
export const onBoard = (c) => Math.abs(c.x) <= CHESS_HALF && Math.abs(c.z) <= CHESS_HALF;
// ---------- สกิลชุดที่ 5 ----------
// แรงดูดตอนผ่านไป k (0..1) ของเวลาดูด · ramp = ตอนจบแรงกี่เท่าของตอนเริ่ม (server กับหน้าเว็บใช้สูตรเดียวกัน)
export const pullSpeed = (z, k) => z.speed * (1 + ((z.ramp ?? 1) - 1) * clamp(k, 0, 1));
// จุด p ห่างจากเส้น a→b เท่าไหร่ (สายฟ้าโยง)
export function lineGap(a, b, p) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const k = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k);
}
// มังกรบัญชาเดินหนึ่งก้าว: หันเข้าหาจุดหมายได้ทีละนิด วงเลี้ยวจึงกว้าง · ถึงแล้วเลยไปแล้ววนกลับเอง
// edge = ขอบที่บินไปถึง (หน้าเว็บใช้พิกัดทั้งฉาก จึงไม่ตัดขอบเอง รอจุดจริงจาก server)
export function drakeStep(d, s, dt, edge = ARENA_HALF) {
  const want = Math.atan2(d.goal.x - d.x, d.goal.z - d.z);
  const off = Math.atan2(Math.sin(want - d.ry), Math.cos(want - d.ry));
  const ry = d.ry + clamp(off, -s.turn * dt, s.turn * dt);
  const x = clamp(d.x + Math.sin(ry) * s.speed * dt, -edge, edge);
  const z = clamp(d.z + Math.cos(ry) * s.speed * dt, -edge, edge);
  return { ry, x, z };
}
