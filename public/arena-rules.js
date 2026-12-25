// กติกาลานประลอง 1v1 / 2v2 — ใช้ร่วมกันทั้ง server (ตัดสินดาเมจ) และหน้าเว็บ (วาดลาน/โชว์ค่าอาวุธ)
// ไฟล์เดียวกันสองฝั่ง → ตัวเลขไม่มีทางเพี้ยนกัน · ห้ามใช้ DOM/three ในไฟล์นี้ (server import ด้วย)
// พิกัดในไฟล์นี้เป็นพิกัด "ในลาน" (กลางลาน = 0,0) หน้าเว็บค่อยบวกตำแหน่งลานในโลก 3D เอง

export const ARENA_HALF = 9; // ลานสี่เหลี่ยม 18 × 18 m
export const HP_MAX = 100; // ค่ากลาง · เลือดเต็มจริงต่างกันตามอาชีพ ใช้ hpMaxOf(cls)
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
export const REVIVE = { range: 1.8, ms: 3000, hp: 35, safeMs: 1000 };
export const RESULT_MS = 5500; // โชว์ผลแพ้ชนะก่อนส่งกลับลานฟังเพลง (เผื่อท่าปิดเกม ~1.6 วิ ให้ดูจบก่อนป้ายผล)
export const BODY_RADIUS = 0.35;
export const BODY_HEIGHT = 1.9;

// ลานประลอง 3 แบบ สุ่มทุกแมตช์ (Man ขอ 11-28 ให้ไม่ซ้ำเดิม) · obstacles = กล่องที่เดินผ่านไม่ได้ + ลูกยิงชนแล้วหาย
// x, z = กลาง · sx, sz = ครึ่งความกว้าง/ลึก · h = ความสูง (ใช้แค่วาด · ชนกันดูแค่แนวราบ)
// จุดเกิด (0, ±6.5) กับกลางลานต้องว่างทุกแบบ (test เช็ค) · ต่างกันที่การเล่น:
//   ลานหิน = เสา 4 มุม หลบลูกยิงได้ · ซากปราสาท = ก้อนใหญ่กลางลานบังสายตา ต้องอ้อมเข้าหา · ทุ่งหิมะ = หินเตี้ยกระจาย ที่โล่งเยอะ ธนูได้เปรียบ
const box = (x, z, sx, sz, h) => ({ x, z, sx, sz, h });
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
export const pickMap = (rand = Math.random) => MAP_KINDS[Math.floor(rand() * MAP_KINDS.length)];
export const obstaclesOf = (map) => (ARENA_MAPS[map] ?? ARENA_MAPS.stone).obstacles;
// ลานหินเดิม (โค้ด/test ที่ยังไม่รู้จักหลายแผนที่ใช้ค่านี้)
export const PILLARS = ARENA_MAPS.stone.obstacles;

// ---------- ลูกแก้วกลางลาน (Man เลือก 2026-11-30 ให้มีแค่อย่างเดียว ถังระเบิด/ลังไม่เอา) ----------
// โผล่ทุก every ms หลังลูกก่อนถูกเก็บ · สลับ 2 แบบ: heal = เติมเลือด · cd = สกิล Q พร้อมใช้ทันที · ใครถึงก่อนได้ก่อน
export const ORB = { every: 25000, radius: 0.95, heal: 15, kinds: ['heal', 'cd'] };
// ซากปราสาทมีก้อนหินกลางลาน ลูกแก้วจึงสลับโผล่สองข้างก้อนหิน (ห่างจุดเกิดของสองฝั่งเท่ากัน)
const ORB_SPOTS = { stone: [{ x: 0, z: 0 }], ruins: [{ x: 2.6, z: 0 }, { x: -2.6, z: 0 }], snow: [{ x: 0, z: 0 }] };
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
    pro: 'สมดุล ทิ้งรอยแยกไว้ระเบิดทีหลัง', con: 'ต้องฟันโดนก่อน R ถึงใช้ได้',
  },
  dagger: {
    name: 'มีดคู่', type: 'melee', dmg: 6, range: 1.5, arc: 70, windup: 100, cooldown: 300, knock: 0.6, move: 1.15, anim: 'jab',
    guard: 0.5, hint: 'กดรัวๆ ตามติดตัว ใช้คู่กับการกลิ้ง',
    pro: 'ฟันรัวที่สุด วิ่งเร็วสุด สลับที่กับเงาได้', con: 'ระยะสั้น เลือดน้อย',
  },
  hammer: {
    name: 'ค้อนยักษ์', type: 'slam', dmg: 26, range: 1.5, radius: 1.9, windup: 520, cooldown: 1250, knock: 3.2, move: 0.75, anim: 'slam',
    guard: 0.8, hint: 'ทุบเป็นวงข้างหน้า พื้นร้าวเตือนอีกฝ่าย · ทะลุบล็อกครึ่งหนึ่ง', pierce: 0.5,
    pro: 'แรงสุด เลือดเยอะสุด กระโจนเข้าหาได้', con: 'เดินช้าสุด ง้างนาน ยังไม่มีไม้ตาย',
  },
  spear: {
    name: 'หอก', type: 'melee', dmg: 17, range: 3, arc: 36, windup: 220, cooldown: 680, knock: 2, move: 0.92, anim: 'stab',
    guard: 0.6, hint: 'แทงตรงไกล 3 m ยืนห่างแล้วจิ้ม',
    pro: 'แทงไกลที่สุด หอกผุดทำให้ล้ม', con: 'แนวแคบ เล็งพลาดง่าย',
  },
  bow: {
    name: 'ธนู', type: 'shot', dmg: 12, speed: 20, radius: 0.35, life: 1.2, windup: 280, cooldown: 850, knock: 0.8, move: 0.92, anim: 'shoot',
    guard: 0.3, hint: 'ยิงลูกเร็ว หลบหลังเสาได้ · กระโดดข้ามลูกได้',
    pro: 'ยิงไกล พายุกับกับดักคุมพื้นที่', con: 'เหยียบกับดักตัวเองได้ ยังไม่มีไม้ตาย',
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
export const CLASS_HP = { sword: 100, dagger: 101, hammer: 110, spear: 108, bow: 95, staff: 94, shield: 100 };
export const hpMaxOf = (cls) => CLASS_HP[cls] ?? HP_MAX;

// ---------- สถานะ (Man ขอ 2026-11-30 ให้เห็นผลชัด มีไอคอน + หลอดเวลา) ----------
// ลำดับนี้ = ลำดับไอคอนบนหน้าจอ (หนักไปเบา)
// มึน/ลอย = ทำอะไรไม่ได้ · ตรึง = เดิน กลิ้ง กระโดดไม่ได้ แต่ตีกับบล็อกได้ · ช้า = เดิน ×SLOW_MOVE · พิษ/เลือดไหล = เสียเลือดเรื่อยๆ
export const STATUS_KINDS = ['stun', 'launch', 'root', 'slow', 'poison', 'bleed'];
export const STATUSES = {
  stun: { name: 'มึน', hex: 0xfee761 },
  launch: { name: 'ลอย', hex: 0xf77622 },
  root: { name: 'ตรึง', hex: 0x8bd3e6 },
  slow: { name: 'ช้า', hex: 0x3b82f6 },
  poison: { name: 'พิษ', hex: 0x63c74d },
  bleed: { name: 'เลือดไหล', hex: 0xe43b44 },
};
// กันล็อกต่อเนื่อง: หมดมึน/ลอย/ตรึงแล้ว โดนสามอย่างนี้ซ้ำไม่ได้อีกพักหนึ่ง
export const CC_IMMUNE_MS = 2500;
// พิษ/เลือดไหล: ทุก every ms เสีย dmg · ไม่ฆ่า (เหลือ 1) จะได้ไม่จบเกมตอนยืนหนีอยู่เฉยๆ
export const DOT = { every: 1000, poison: 2, bleed: 2 };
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
  // ชุดที่ 3 (Man เลือก 2026-12-25 จากหน้าข้อเสนอ 15 ท่า) ----------
  riftwave: {
    cls: 'sword', name: 'คลื่นผ่ามิติ', type: 'shot', dmg: 10, speed: 15, radius: 0.6, life: 0.4, windup: 220, knock: 0.8, cd: 7000, anim: 'hslice', look: 'riftwave',
    hint: 'ฟันส่งคลื่นไกล 6 m ทิ้งรอยแยกตรงที่โดน · คลื่นเป็นเส้นตรง ก้าวข้างหลบได้',
  },
  riftburst: {
    cls: 'sword', slot: 'r', name: 'เก็บดาบ', type: 'burst', dmg: 8, radius: 1.3, windup: 500, every: 90, knock: 0.4, cd: 9000, anim: 'cast',
    hint: 'รอยแยกทุกรอยระเบิดไล่กัน รอยละ 8 · รอยสว่างขึ้นก่อน 0.5 วิ เดินออกทัน',
  },
  riftcut: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ผ่ามิติ', type: 'strip', dmg: 38, length: 15, radius: 0.9, windup: 1100, knock: 0.1, pierce: 0.4, cd: 1000, anim: 'slash',
    hits: [{ at: 0, dmg: 22 }, { at: 450, dmg: 16, knock: 2.4, heavy: true }],
    hint: 'ฟันเส้นเดียวข้ามลาน 22 แล้วรอยเปิดระเบิดซ้ำ 16 · ชาร์จ 1.1 วิ พื้นร้าวเป็นแนวบอกทาง สไลด์ออกข้าง',
  },
  daybreak: {
    cls: 'sword', slot: 'v', gauge: true, name: 'ดาบรุ่งอรุณ', type: 'area', dmg: 38, reach: 8, radius: 2.4, windup: 1100, knock: 0.2, cd: 1000, anim: 'slash',
    hits: [{ at: 0, dmg: 24 }, { at: 420, dmg: 14, radius: 3.3, knock: 2.4, heavy: true }],
    hint: 'ดาบแสงยักษ์ปักลงจากฟ้า 24 แล้วแสงแผ่ออก 14 · เตือน 1.1 วิ วิ่งออกจากวง 2.4 m แล้วถอยต่ออีกก้าว',
  },
  riftstep: {
    cls: 'sword', name: 'ก้าวผ่ามิติ', type: 'strip', dmg: 12, length: 5, radius: 0.8, windup: 320, knock: 0.3, cd: 9000, anim: 'hslice', dash: true,
    hint: 'พุ่งฟันทะลุไป 5 m โดนแล้วทิ้งรอยแยก · ใช้เข้าหาหรือหนีก็ได้ · พื้นร้าวเตือน 0.32 วิ',
  },
  shadow: {
    cls: 'dagger', name: 'สลับเงา', type: 'shadow', dmg: 12, reach: 5, range: 1.9, arc: 360, windup: 120, life: 2500, strike: 150, knock: 0.6, cd: 9000, anim: 'dslice',
    hint: 'ส่งเงาไป 5 m กดซ้ำใน 2.5 วิ สลับที่กับเงาแล้วฟันรอบตัว 12 · อีกฝ่ายเห็นเงาตลอด',
  },
  bloodrush: {
    cls: 'dagger', slot: 'r', name: 'ระบำเลือด', type: 'flurry', dmg: 20, combo: [3, 3, 4, 4, 6], every: 110, range: 2.2, arc: 120, windup: 180, knock: 0.2, perMark: 3, move: 0.6, cd: 9000, anim: 'dslice',
    hint: 'ฟันรัว 5 ครั้ง รวม 20 · ทีสุดท้ายแรงขึ้น 3 ต่อตราเลือด · ระยะสั้น 2.2 m บล็อกหรือถอยได้',
  },
  redmoon: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'จันทร์แดง', type: 'area', dmg: 39, reach: 7, radius: 3, windup: 1000, knock: 0.2, cd: 1000, anim: 'cast', vanish: true,
    hits: [{ at: 0, dmg: 5 }, { at: 190, dmg: 5 }, { at: 380, dmg: 5 }, { at: 570, dmg: 5 }, { at: 760, dmg: 5 }, { at: 1140, dmg: 14, knock: 2, heavy: true }],
    hint: 'หายตัว เงา 5 ร่างพุ่งผ่านครั้งละ 5 แล้วโผล่มาฟันไขว้ 14 · เตือน 1 วิ วิ่งออกจากวง 3 m',
  },
  bloodweb: {
    cls: 'dagger', name: 'ใยโลหิต', type: 'area', dmg: 12, reach: 5.5, radius: 1.7, windup: 450, knock: 0, cd: 11000, anim: 'dchop',
    hits: [{ at: 0, dmg: 4, root: 900 }, { at: 800, dmg: 8, knock: 0.4, heavy: true }],
    hint: 'ขึงใยเลือดเป็นวง โดนแล้วขาติด 0.9 วิ แล้วใยรัดซ้ำ 8 · เตือน 0.45 วิ บล็อกได้ = ขาไม่ติด',
  },
  bloodfan: {
    cls: 'dagger', name: 'พัดโลหิต', type: 'shot', dmg: 3, count: 5, spread: 0.17, speed: 17, radius: 0.28, life: 0.42, windup: 220, knock: 0.2, cd: 9000, anim: 'dslice', look: 'bloodknife',
    hint: 'ซัดมีดเลือด 5 เล่มเป็นพัดไกล 7 m เล่มละ 3 · ยิ่งใกล้ยิ่งโดนหลายเล่ม · บล็อกหรือหลบหลังเสาได้',
  },
  nightline: {
    cls: 'dagger', slot: 'v', gauge: true, name: 'ร้อยเงา', type: 'strip', dmg: 38, length: 8, radius: 0.95, windup: 1000, knock: 0.1, cd: 1000, anim: 'dslice', dash: true,
    hits: [{ at: 0, dmg: 8 }, { at: 280, dmg: 6 }, { at: 420, dmg: 6 }, { at: 560, dmg: 6 }, { at: 740, dmg: 12, knock: 2, heavy: true }],
    hint: 'พุ่งทะลุแนว 8 m ไปโผล่ปลายทาง แล้วเงาที่ทิ้งไว้ฟันตามทีละร่าง รวม 38 · พื้นร้าวเป็นแนวเตือน 1 วิ สไลด์ออกข้าง',
  },
  thrown: {
    cls: 'hammer', name: 'ขว้างค้อน', type: 'path', dmg: 8, reach: 6, radius: 0.8, windup: 260, out: 500, ret: 500, sway: 0.7, knock: 0.6, cd: 8000, anim: 'spinslam',
    hint: 'ค้อนหมุนไป 6 m แล้ววนกลับ โดนได้ทั้งขาไปและกลับ ครั้งละ 8 · ระหว่างค้อนลอยอยู่ตีไม่ได้',
  },
  faultline: {
    cls: 'hammer', name: 'แผ่นดินผุด', type: 'line', dmg: 13, points: [1.6, 3.1, 4.6, 6.1], every: 120, radius: 0.95, windup: 450, knock: 0.6, launch: 600, ground: true, cd: 9000, anim: 'slam',
    hint: 'ทุบพื้น หินแหลมผุดเป็นแนวตรงไกล 6 m โดนแล้วลอยล้ม 0.6 วิ · พื้นร้าวเตือน กระโดดหลบได้',
  },
  eruption: {
    cls: 'hammer', name: 'ภูเขาไฟปะทุ', type: 'area', dmg: 13, reach: 6.5, radius: 1.7, windup: 600, knock: 0.2, cd: 11000, anim: 'slam',
    hits: [{ at: 0, dmg: 4 }, { at: 260, dmg: 3 }, { at: 520, dmg: 6, knock: 1.4, heavy: true }],
    hint: 'ทุบให้ลาวาปะทุใต้เท้าคู่ไกล 6.5 m 3 ระลอก รวม 13 · พื้นร้าวเตือน 0.6 วิ เดินออกจากวงก็พ้น',
  },
  gravity: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'ภูผาถล่ม', type: 'area', dmg: 40, reach: 7, radius: 3.4, windup: 1000, knock: 0, cd: 1000, anim: 'slam',
    pull: { radius: 3.8, ms: 900, speed: 1.8 }, hits: [{ at: 0, dmg: 6 }, { at: 1000, dmg: 34, radius: 3, knock: 2, launch: 800, heavy: true }],
    hint: 'หินทั้งลานลอยไปรวมเป็นภูเขา ดูดเบา ๆ 1 วิ แล้วทุ่มลง 34 ลอยล้ม · วิ่งสวนแรงดูดออกจากวง 3 m',
  },
  firewheel: {
    cls: 'hammer', slot: 'v', gauge: true, name: 'วงล้อเพลิง', type: 'around', dmg: 5, radius: 2.2, windup: 1000, ticks: 7, every: 260, move: 1, knock: 0.2, cd: 1000, anim: 'spinslam',
    finish: { dmg: 12, radius: 2.7, knock: 3, heavy: true },
    hint: 'จุดไฟ 1 วิ แล้วหมุนค้อนไล่คนได้ 1.8 วิ ครั้งละ 5 ปิดด้วยคลื่นไฟ 12 · วงกว้าง 2.2 m วิ่งหนีหรือยิงจากไกล',
  },
  cyclone: {
    cls: 'bow', name: 'ธนูพายุหมุน', type: 'shot', dmg: 10, speed: 20, radius: 0.4, life: 0.45, windup: 300, knock: 0, cd: 10000, anim: 'shoot', look: 'bow', size: 1.3,
    pull: { radius: 2.4, ms: 1200, speed: 1.8 },
    hint: 'ธนูโดนหรือสุดระยะตรงไหน เกิดพายุดูดเข้ากลาง 1.2 วิ · แรงดูดเบา สไลด์ออกได้',
  },
  galepush: {
    cls: 'bow', name: 'คลื่นลมกรรโชก', type: 'strip', dmg: 9, length: 6.5, radius: 1.15, windup: 380, knock: 3.6, cd: 9000, anim: 'shoot',
    hint: 'ปล่อยคลื่นลมตรงไป 6.5 m ผลักคู่กระเด็นไกล · ไว้ไล่คนที่เข้ามาติดตัว · สไลด์ออกข้างหลบได้',
  },
  skybeam: {
    cls: 'bow', slot: 'v', gauge: true, name: 'ศรทะลวงนภา', type: 'strip', dmg: 40, length: 15, radius: 0.8, windup: 1100, knock: 0.1, cd: 1000, anim: 'shoot',
    hits: [{ at: 0, dmg: 10 }, { at: 150, dmg: 8 }, { at: 300, dmg: 8 }, { at: 450, dmg: 14, knock: 2.4, heavy: true }],
    hint: 'ง้าง 1.1 วิ แล้วลำแสงทะลุทั้งลาน 4 จังหวะ รวม 40 · พื้นร้าวเป็นแนวบอกทาง ก้าวออกกลางลำแสงก็รอดที่เหลือ',
  },
  stormbird: {
    cls: 'bow', slot: 'v', gauge: true, name: 'วิหควายุ', type: 'path', dmg: 20, reach: 9, radius: 1.4, windup: 1000, out: 850, ret: 850, sway: 1.8, knock: 1.2, cd: 1000, anim: 'shoot', free: true,
    hint: 'ปล่อยนกพายุยักษ์บินไป 9 m แล้วโฉบกลับคนละแนว ครั้งละ 20 · ระหว่างนกบินยิงต่อได้',
  },
  blackhole: {
    cls: 'staff', name: 'หลุมดำจิ๋ว', type: 'area', dmg: 16, reach: 7, radius: 2.2, edge: 0.5, windup: 400, knock: 1.6, cd: 10000, anim: 'cast',
    pull: { radius: 2.8, ms: 1500, speed: 2.4 }, hits: [{ at: 1500, dmg: 16, heavy: true }],
    hint: 'หลุมดำดูดเข้ากลาง 1.5 วิ แล้วแตก 16 · อยู่ขอบโดนครึ่งเดียว รีบเดินออก',
  },
  rewind: {
    cls: 'staff', slot: 'r', name: 'ย้อนเวลา', type: 'rewind', ago: 2500, share: 0.5, heal: 20, windup: 500, knock: 0, cd: 14000, anim: 'cast',
    hint: 'กลับไปจุดเมื่อ 2.5 วิก่อน คืนเลือดครึ่งหนึ่งที่เพิ่งเสีย (ไม่เกิน 20) · มีเงาบอกจุดที่จะกลับ',
  },
  sandglass: {
    cls: 'staff', name: 'ทรายเวลา', type: 'area', dmg: 14, reach: 7, radius: 2, windup: 500, knock: 0, cd: 11000, anim: 'cast',
    hits: [{ at: 0, dmg: 4, slow: 1400 }, { at: 1000, dmg: 10, knock: 0.8, heavy: true }],
    hint: 'นาฬิกาทรายลอยเหนือจุดที่เล็ง โดนแล้วเดินช้า 1.4 วิ แล้วแตกใส่ 10 · รีบสไลด์ออกก่อนทรายหมด',
  },
  timestop: {
    cls: 'staff', slot: 'v', gauge: true, name: 'นาฬิกาหยุดโลก', type: 'area', dmg: 40, reach: 7, radius: 4, windup: 1200, knock: 0, cd: 1000, anim: 'cast',
    hits: [{ at: 0, dmg: 6, stun: 900 }, { at: 300, dmg: 6 }, { at: 600, dmg: 6 }, { at: 1400, dmg: 22, radius: 3.2, knock: 3, heavy: true }],
    hint: 'หน้าปัดกาง 1.2 วิ แล้วเวลาหยุด เข็มฟัน 3 ครั้ง ปิดด้วยระเบิด 22 · วิ่งออกจากวง 4 m ก่อนหน้าปัดเต็ม',
  },
  orbit: {
    cls: 'staff', name: 'ดาราโคจร', type: 'around', dmg: 4, radius: 1.8, windup: 250, ticks: 6, every: 400, knock: 0.5, move: 1, cd: 12000, anim: 'cast', free: true,
    hint: 'ดาวสี่ดวงวนรอบตัว 2.4 วิ ใครเข้าใกล้ 1.8 m โดนครั้งละ 4 · ระหว่างนั้นยิงและเดินได้',
  },
  loom: {
    cls: 'staff', slot: 'v', gauge: true, name: 'ทอชะตา', type: 'loom', dmg: 11, reach: 7, radius: 0.5, length: 10, windup: 1000, strands: 5, every: 300, knock: 0.2, heavy: true, cd: 1000, anim: 'cast',
    hint: 'ด้ายทอง 5 เส้นพาดผ่านจุดที่เล็งทีละเส้น เส้นละ 11 · พื้นร้าวบอกแนวทุกเส้น ก้าวไปยืนช่องว่างระหว่างเส้น',
  },
  // ชุดที่ 2 (Man อนุมัติ 2026-11-30) ----------
  parry: {
    // ค่าเดิมก่อน 11-30: window 400, cd 8000, counter 15, stun 500, ลูกยิงแค่กันได้ไม่สวน
    cls: 'sword', name: 'กระจกมิติ', type: 'parry', window: 600, cd: 9000, counter: 18, stun: 1200, reflect: 0.6, whiff: 500, delay: 160, step: 1.1,
    hint: 'กางกระจก 0.6 วิ โดนฟันช่วงนี้ = ไม่เสียเลือด ก้าวสวนฟันกลับ 18 มึน 1.2 วิ · ลูกยิงตีกลับไปหาคนยิง · ไม่มีใครตี = เสียจังหวะ 0.5 วิ',
  },
  leap: {
    cls: 'hammer', slot: 'r', name: 'กระโจนถล่ม', type: 'leap', dmg: 16, reach: 5, radius: 1.9, windup: 600, knock: 1.2, launch: 700, ground: true, crack: 2000, recover: 600, cd: 10000, anim: 'slam',
    hint: 'กระโดดไกล 5 m ทุบลงพื้น โดนแล้วลอยล้ม 0.7 วิ · พื้นแตกทำให้เดินช้า 2 วิ · พื้นร้าวเตือน กระโดดหลบได้',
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
    cls: 'bow', slot: 'r', name: 'กับดัก', type: 'trap', dmg: 6, radius: 0.6, windup: 250, arm: 800, root: 1500, max: 6, knock: 0, cd: 6000, anim: 'chop',
    hint: 'วางกับดักที่เท้า (สูงสุด 6 อัน) เหยียบแล้วโดนตรึง 1.5 วิ · อยู่จนกว่าจะมีคนเหยียบ โดนได้ทั้งสองฝั่ง กระโดดข้ามได้',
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
    hint: 'ยิง 3 ดอกเป็นพัด ดอกละ 8 · โดนเสาบังเหมือนธนูปกติ',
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
export const SKILLS_OFF = ['bash', 'whirl', 'sweep', 'frost', 'knife', 'venom', 'icegrip'];

// ---------- เกจไม้ตาย + กลไกประจำอาชีพ (Man เลือก 2026-12-25) ----------
// ทำดาเมจได้ 1 ต่อหน่วย โดนตีได้ครึ่ง → คนกำลังแพ้ก็มีไม้ตายให้พลิก · โหมดลองอาวุธเกจเต็มตลอด
export const GAUGE = { max: 100, deal: 1, take: 0.5, perfect: 10 };
// max = จำนวนขีดที่โชว์ใต้ช่องสกิล · ขีดนับที่ server (f.stack) หน้าเว็บแค่วาด
export const PASSIVES = {
  sword: { name: 'รอยแยก', max: 3, ttl: 10000, gap: 0.7, text: 'ฟันโดนทิ้งรอยแยก ใช้เก็บดาบให้ระเบิด' },
  dagger: { name: 'ตราเลือด', max: 3, ttl: 6000, text: 'แทงโดนติดตรา ยิ่งเยอะระบำเลือดยิ่งแรง' },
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
    cls: 'dagger', name: 'แทงหลัง', type: 'melee', dmg: 14, range: 1.6, arc: 80, windup: 100, knock: 0.8, lunge: 1.6, back: 2, anim: 'dchop',
    hint: 'พุ่งแทงคู่ ถ้าอยู่ข้างหลังเขา ดาเมจ ×2 + เลือดไหล 3 วิ',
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

// ---------- คลังสกิล (Man ขอ 2026-12-26: อาชีพละ 5 ท่า เลือกวางลงช่องเอง) ----------
// skill = ลงช่อง Q หรือ R ก็ได้ ห้ามซ้ำกัน · ult = ลงช่อง V อย่างเดียว เพราะใช้เกจ · ตัวหน้าสุดคือชุดเริ่มต้น
export const SKILL_POOL = {
  sword: { skill: ['riftwave', 'riftburst', 'parry', 'riftstep'], ult: ['riftcut', 'daybreak'] },
  dagger: { skill: ['shadow', 'bloodrush', 'bloodweb', 'bloodfan'], ult: ['redmoon', 'nightline'] },
  hammer: { skill: ['thrown', 'leap', 'faultline', 'eruption'], ult: ['gravity', 'firewheel'] },
  bow: { skill: ['cyclone', 'trap', 'volley', 'galepush'], ult: ['skybeam', 'stormbird'] },
  staff: { skill: ['blackhole', 'rewind', 'orbit', 'sandglass'], ult: ['timestop', 'loom'] },
  // อาชีพที่พักไว้ มีท่าเดียว
  spear: { skill: ['spikes'], ult: [] },
  shield: { skill: ['bash'], ult: [] },
};
export const SLOTS = ['q', 'r', 'v'];
export const poolFor = (cls, slot) => SKILL_POOL[cls]?.[slot === 'v' ? 'ult' : 'skill'] ?? [];
// ชุดที่ผู้เล่นส่งมา → ชุดที่ใช้ได้จริง · ท่าผิดอาชีพ/ผิดช่อง/ซ้ำกัน = เติมด้วยท่าแรกที่ยังว่าง
export function cleanSkills(cls, raw) {
  const { skill, ult } = SKILL_POOL[cls];
  const asked = (slot) => (poolFor(cls, slot).includes(raw?.[slot]) ? raw[slot] : null);
  const q = asked('q') ?? skill.find((key) => key !== asked('r')) ?? null;
  const r = asked('r') && asked('r') !== q ? asked('r') : skill.find((key) => key !== q) ?? null;
  return { q, r, v: asked('v') ?? ult[0] ?? null };
}
// วางท่าลงช่อง: ท่านั้นอยู่อีกช่องอยู่แล้ว = สลับที่กัน · วางผิดช่อง = ชุดเดิม
export function placeSkill(cls, skills, slot, key) {
  if (!poolFor(cls, slot).includes(key)) return skills;
  const from = SLOTS.find((s) => skills[s] === key);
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
export const clampArena = (v) => clamp(v, -(ARENA_HALF - BODY_RADIUS), ARENA_HALF - BODY_RADIUS);

// จุด (x, z) อยู่ในสิ่งกีดขวางไหม (pad = เผื่อรัศมี เช่น ตัวคน/ลูกไฟ) · obstacles = ของแผนที่นั้น (obstaclesOf)
export function inPillar(x, z, pad = 0, obstacles = PILLARS) {
  return obstacles.some((p) => Math.abs(x - p.x) < p.sx + pad && Math.abs(z - p.z) < p.sz + pad);
}

// จุดลงของกระโจน: มีศัตรูอยู่ทางที่เล็งในระยะ = ลงตรงตัวเขา (ตำแหน่งตอนกด เดินออกก็พ้น) · ไม่มี = สุดระยะ · ติดเสาถอยเข้ามา
// ใช้ร่วมกันทั้ง server (ตัดสิน) และหน้าเว็บ (พุ่งทันทีตอนกด ไม่รอ server ตอบ) · foes = [{ x, z }]
const cm = (v) => Math.round(v * 100) / 100;
export function leapLanding(from, ry, s, foes, obstacles) {
  const fx = Math.sin(ry);
  const fz = Math.cos(ry);
  let d = s.reach;
  for (const foe of foes) {
    const dx = foe.x - from.x;
    const dz = foe.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < s.reach && dist > 0.3 && (dx * fx + dz * fz) / dist > 0.9) d = Math.min(d, Math.max(0.5, dist - 0.4));
  }
  for (; d > 0; d -= 0.3) {
    const x = clampArena(from.x + fx * d);
    const z = clampArena(from.z + fz * d);
    if (!inPillar(x, z, BODY_RADIUS, obstacles)) return { x: cm(x), z: cm(z) };
  }
  return { x: from.x, z: from.z };
}
// จุดผุดของแนวหอก (เรียงจากใกล้ไปไกล)
// จุดที่เลยขอบลานไม่ผุด (หอกโผล่กลางอากาศนอกลานแล้วดูพัง)
export const linePoints = (from, ry, s) => s.points.map((d) => ({ x: cm(from.x + Math.sin(ry) * d), z: cm(from.z + Math.cos(ry) * d) }))
  .filter((p) => Math.abs(p.x) <= ARENA_HALF && Math.abs(p.z) <= ARENA_HALF);

// ---------- จุดของสกิลชุดที่ 3 (server ตัดสิน · หน้าเว็บใช้วาดก่อน server ตอบ) ----------
const openSpot = (x, z, obstacles) => x === clampArena(x) && z === clampArena(z) && !inPillar(x, z, BODY_RADIUS, obstacles);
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
const POINT_CONE = Math.cos((60 * Math.PI) / 180);
export function castPoint(from, ry, s, foes) {
  const aimed = foes.map((f) => ({ x: f.x, z: f.z, d: Math.hypot(f.x - from.x, f.z - from.z) }))
    .filter((f) => f.d <= s.reach && (f.d < 0.5 || (Math.sin(ry) * (f.x - from.x) + Math.cos(ry) * (f.z - from.z)) / f.d >= POINT_CONE))
    .sort((a, b) => a.d - b.d)[0];
  if (aimed) return { x: aimed.x, z: aimed.z };
  return { x: clampArena(from.x + Math.sin(ry) * s.reach * 0.7), z: clampArena(from.z + Math.cos(ry) * s.reach * 0.7) };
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
// ค้อนที่ขว้าง: k 0..1 = ไปแล้ววนกลับจุดเดิม โค้งออกข้างให้ขากลับคนละแนวกับขาไป
export function throwPoint(from, ry, s, k) {
  const g = k < 0.5 ? 1 - (1 - k * 2) ** 2 : 1 - (k * 2 - 1) ** 2;
  const side = Math.sin(k * Math.PI * 2) * s.sway;
  return { x: from.x + Math.sin(ry) * (0.5 + g * (s.reach - 0.5)) + Math.cos(ry) * side, z: from.z + Math.cos(ry) * (0.5 + g * (s.reach - 0.5)) - Math.sin(ry) * side };
}
