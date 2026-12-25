// ด่าน "โรงช่างปีกเหนือเมฆ" — ผังและพื้นรับเท้าที่ขยับตามเวลา (pure ไม่แตะ THREE/DOM)
// ภาพ ฟิสิกส์ บอททดสอบ และเซิร์ฟเวอร์ใช้ตัวเลขชุดนี้ชุดเดียว แท่นที่เห็นจึงตรงกับแท่นที่เหยียบเสมอ
//
// จังหวะด่าน: สอนทีละกลไกในที่ปลอดภัย → ฝึก → พลิก → จุดพัก แล้วช่วงสุดท้ายเอาทุกอย่างมาสอบรวม
// [ชนิด, เยื้องซ้ายขวา, ยกสูง, ช่องว่างระหว่างขอบ, รัศมี, ค่าพิเศษ]
const COURSE = [
  ['garden', 0, 0, 0, 2.35],
  // ลานหัดบิน: กระโดดล้วน ช่องค่อย ๆ กว้างขึ้น
  ['deck', 0.9, 0.35, 1.5, 1.25],
  ['deck', -1.7, 0.4, 1.9, 1.05],
  ['deck', 1.9, 0.4, 2.2, 1],
  ['garden', -1.1, 0.4, 1.8, 1.9],
  // สะพานลูกตุ้ม แล้วพื้นขนนกที่ร่วงหลังเหยียบ
  ['deck', 0, 0, 8, 1.4, { bridge: 0.65 }],
  ['feather', 1.9, 0.35, 2.3, 0.95, { fall: 2700 }],
  ['feather', -2.4, 0.4, 2.4, 0.9, { fall: 2300 }],
  ['feather', 2.3, 0.45, 2.5, 0.88, { fall: 2000 }],
  ['garden', -1.1, 0.35, 2, 1.8],
  // แผ่นเสียงหมุนกับก้านเข็มที่ต้องโดดข้าม แล้วแท่นกระเช้าที่ต้องกะจังหวะ
  ['record', 0, 0.1, 1.6, 2.3, { arms: 1, period: 3300, spin: 0.5 }],
  ['glider', 1, 0.35, 2, 1.05, { sway: [1.5, 0, 0], period: 5200 }],
  ['deck', -1.6, 0.35, 2.3, 0.9],
  ['glider', 0.6, 0.3, 2.3, 1.15, { sway: [0, 0, 1.5], period: 5600 }],
  ['garden', 0.9, 0.3, 2.3, 1.8],
  // บ่อลม: ใบพัดยกตัวขึ้นหน้าผา → คานลมขวาง → ช่องกว้างที่ข้ามได้เฉพาะตอนใบพัดหมุน
  ['deck', 0, 4.2, 3, 1.5, { fan: { r: 1.2 } }],
  ['deck', 0, 0, 7, 1.15, { bridge: 0.48, wind: true }],
  ['deck', -1.2, 0.6, 5.2, 1.2, { fan: { r: 1.75, period: 3800, on: 2400 } }],
  ['garden', 1.2, 0.3, 2.1, 1.8],
  // หอระฆัง: ปีนฝ่าบานเกล็ด → แท่นตามจังหวะเพลง → กลองดีดตัว
  ['deck', 0, 6.4, 0.8, 1.25, { climb: 0.78 }],
  ['beat', 1.7, 0.45, 2.3, 0.98, { phase: 0 }],
  ['beat', -2.1, 0.45, 2.3, 0.98, { phase: 0.5 }],
  ['beat', 2, 0.45, 2.3, 0.98, { phase: 0 }],
  ['drum', -1, 0.4, 2, 1.3],
  ['garden', 0, 3.7, 1.9, 1.8],
  // โรงประกอบ: สายพานพาถอยหลังหรือพาออกข้าง สลับกับเครื่องตอกที่ทุบกลางแท่น (ขอบแท่นปลอดภัย)
  ['belt', -1.3, 0.35, 1.9, 1.35, { belt: [0, 1.7] }],
  ['press', 1.7, 0.4, 2.2, 1.4, { period: 3400, phase: 0 }],
  ['belt', -1.5, 0.4, 2.1, 1.3, { belt: [-1.8, 0] }],
  ['press', 1.4, 0.45, 2.2, 1.35, { period: 2900, phase: 0.45 }],
  ['garden', -0.9, 0.4, 2.1, 1.8],
  // ข้อสอบ: ลิฟต์ + แผ่นเสียงสองก้าน + ขนนก + ใบพัดเป็นจังหวะ แล้วผ่อนก่อนถึงยอด
  ['glider', 1.4, 0.75, 2, 1, { sway: [0, 0.8, 0], period: 4600 }],
  ['record', -1.4, 0.75, 1.8, 2, { arms: 2, period: 5600, spin: -0.4 }],
  ['feather', 2, 0.4, 2.4, 0.88, { fall: 1900 }],
  ['deck', -1.4, 2.6, 4.6, 1.2, { fan: { r: 1.6, period: 3800, on: 2400 } }],
  ['deck', 0.7, 0.3, 1.6, 1.3],
  ['garden', -0.4, 0.4, 1.6, 2.95],
];

export const BEAT = { period: 2400, on: 1700 };
export const SAVES = [0, 4, 9, 14, 18, 19, 24, 29];
export const EDGE = 0.09; // เผื่อปลายเท้าเลยขอบนิดหน่อย ไม่ให้รู้สึกว่าตกทั้งที่เห็นว่าเหยียบอยู่
const VOID = -60;
const TAU = Math.PI * 2;

export const islands = COURSE.reduce((list, [kind, dx, dy, gap, r, more]) => {
  const prev = list.at(-1);
  if (!prev) return [{ kind, x: 0, y: 0, z: 0, r }];
  const reach = prev.r + r + gap;
  list.push({ kind, x: prev.x + dx, y: prev.y + dy, z: prev.z - Math.sqrt(reach * reach - dx * dx), r, ...more });
  return list;
}, []);

// นาฬิกาของด่าน: elapsed = เวลาตั้งแต่เริ่ม (แท่นขยับ/จังหวะ) · index+age = แท่นที่ยืนและนานเท่าไร (พื้นขนนก)
const clock = { elapsed: 0, index: 0, age: 0 };
export const setClock = (elapsed, index, age) => Object.assign(clock, { elapsed, index, age });

export function posOf(i, elapsed = clock.elapsed) {
  const p = islands[i];
  if (!p.sway) return p;
  const s = Math.sin(elapsed / p.period * TAU);
  return { x: p.x + p.sway[0] * s, y: p.y + p.sway[1] * s, z: p.z + p.sway[2] * s, r: p.r };
}

// เหลือเวลาอีกกี่ ms ก่อนแท่นจังหวะสลับสถานะ
export function beatOf(i, elapsed = clock.elapsed) {
  const t = (elapsed + BEAT.period * (1 - islands[i].phase)) % BEAT.period;
  return t < BEAT.on ? { on: true, left: BEAT.on - t } : { on: false, left: BEAT.period - t };
}

export function solid(i, { elapsed, index, age } = clock) {
  const p = islands[i];
  if (p.kind === 'beat') return beatOf(i, elapsed).on;
  if (p.kind === 'feather') return index !== i || age < p.fall;
  return true;
}

export function islandAt(x, z) {
  return islands.findIndex((_, i) => {
    const p = posOf(i);
    return Math.hypot(x - p.x, z - p.z) <= p.r + EDGE && solid(i);
  });
}

// สะพานเชื่อมแท่นก่อนหน้ากับแท่นนี้ · along = ระยะตามแนวสะพาน, side = เยื้องออกจากแกน
export const bridges = islands.flatMap((p, index) => {
  if (!p.bridge) return [];
  const a = islands[index - 1];
  const len = Math.hypot(p.x - a.x, p.z - a.z);
  return [{ index, a, b: p, len, half: p.bridge, ux: (p.x - a.x) / len, uz: (p.z - a.z) / len, wind: Boolean(p.wind) }];
});
export function onBridge(b, x, z) {
  const px = x - b.a.x, pz = z - b.a.z;
  return { along: px * b.ux + pz * b.uz, side: px * b.uz - pz * b.ux };
}
const bridgeAt = (x, z) => bridges.find(b => {
  const { along, side } = onBridge(b, x, z);
  return Math.abs(side) <= b.half && along > 0 && along < b.len;
});

// ใบพัดลม: ปล่องลมอยู่กลางช่องว่างก่อนถึงแท่น index
export const fans = islands.flatMap((p, index) => {
  if (!p.fan) return [];
  const a = islands[index - 1];
  const from = a.r + (Math.hypot(p.x - a.x, p.z - a.z) - a.r - p.r) / 2;
  const k = from / Math.hypot(p.x - a.x, p.z - a.z);
  return [{ index, x: a.x + (p.x - a.x) * k, z: a.z + (p.z - a.z) * k, bottom: a.y - 2.4, top: p.y + 1.15, period: 0, on: 0, ...p.fan }];
});
export function fanOf(f, elapsed = clock.elapsed) {
  if (!f.period) return { on: true, left: Infinity };
  const t = elapsed % f.period;
  return t < f.on ? { on: true, left: f.on - t } : { on: false, left: f.period - t };
}

// ทุกช่วงปีนหันไปทาง -Z ความชันและตำแหน่งซี่บันไดใช้พิกัดเดียวกับฟิสิกส์
export const climbs = islands.flatMap((high, index) => {
  if (!high.climb) return [];
  const low = islands[index - 1];
  const start = low.z - low.r + 0.16;
  const end = high.z + high.r - 0.16;
  return [{ index, x: low.x, bottom: low.y, top: high.y, start, end, width: high.climb, slope: (high.y - low.y) / (start - end), gap: (high.y - low.y) / Math.ceil((high.y - low.y) / 0.3) }];
});
export const ladderAt = (x, z) => climbs.find(c => Math.abs(x - c.x) <= c.width / 2 && z <= c.start && z >= c.end);

// กำลังเกาะบันไดอยู่ไหม: พ้นพื้นแล้วและยังไม่ถึงปากบันได ตัวละครจึงใช้ท่าปีนแทนท่าเดิน
export function ladderGrip(x, y, z) {
  const c = ladderAt(x, z);
  if (!c || y < c.bottom + 0.12 || y > c.top - 0.35) return null;
  return { up: y - c.bottom, gap: c.gap, slope: c.slope };
}

const CLIMB_SPEED = 3.2;
export function climbStep(pos, vx, vz, dt) {
  const dz = vz * dt;
  const c = ladderAt(pos.x, pos.z) ?? ladderAt(pos.x + vx * dt, pos.z + dz);
  if (!c || pos.y < c.bottom - 0.1 || pos.y > c.top + 0.1) return [vx * dt, dz];
  const limit = CLIMB_SPEED * dt / c.slope;
  return [vx * dt * 0.22, Math.max(-limit, Math.min(limit, dz))];
}

function floor(x, z) {
  const c = ladderAt(x, z);
  if (c) return c.bottom + (c.start - z) * c.slope;
  const i = islandAt(x, z);
  if (i >= 0) return posOf(i).y;
  return bridgeAt(x, z)?.a.y ?? VOID;
}

export const skyLand = {
  groundAt: floor, supportAt: floor, clampX: x => x, clampZ: z => z,
  push: (x, z) => [x, z], dust: 0xffd98a,
  blockedAt: (x, z, y, step) => floor(x, z) > y + step,
};

// กล้องอยู่ตรงนี้ได้ไหม: ห้ามจมในตัวแท่น (เกาะหนาลงไปใต้พื้น) หรือในหอที่มีบันไดปีน
export function cameraFree({ x, y, z }) {
  if (climbs.some(c => Math.abs(x - c.x) < 1.9 && z < c.start && z > c.end - 1.6 && y > c.bottom - 1 && y < c.top + 0.4)) return false;
  return !islands.some((_, i) => {
    const p = posOf(i);
    return y < p.y + 0.4 && y > p.y - 2.2 && Math.hypot(x - p.x, z - p.z) < p.r + 0.35;
  });
}

// จุดที่ควรมุ่งหน้าไปตอนนี้ (ปุ่ม "วิ่ง" บนมือถือและบอททดสอบใช้ตัวเดียวกัน)
export function aim(index, pos) {
  const next = posOf(index + 1);
  const bridge = bridges.find(b => b.index === index + 1);
  if (bridge) {
    const s = Math.min(bridge.len, Math.max(bridge.a.r - 0.2, onBridge(bridge, pos.x, pos.z).along + 0.9));
    return { x: bridge.a.x + bridge.ux * s, y: next.y, z: bridge.a.z + bridge.uz * s };
  }
  const c = climbs.find(q => q.index === index + 1);
  // ยังไม่ตรงบันได: ไปยืนหน้าบันไดก่อน ไม่งั้นชนผนังหอแล้วค้าง
  if (c && pos.z > c.start && Math.abs(pos.x - c.x) > c.width / 2 - 0.12) return { x: c.x, y: c.bottom, z: c.start + 0.35 };
  const fan = fans.find(f => f.index === index + 1);
  if (fan && pos.y < next.y + 0.2) return { x: fan.x, y: next.y, z: fan.z };
  return next;
}

// เวลาต่ำสุดที่คนจริงไปถึงแท่นถัดไปได้ (ms) เผื่อไว้หลวม ๆ เซิร์ฟเวอร์ใช้จับคนที่ส่งผลมาเร็วเกินไป
const RUN = 5.2;
export function minStepMs(i) {
  const a = islands[i - 1], b = islands[i];
  const slack = Math.hypot(...(a.sway ?? [0])) + Math.hypot(...(b.sway ?? [0]));
  const flat = Math.max(0, Math.hypot(b.x - a.x, b.z - a.z) - a.r - b.r - 0.4 - slack) / RUN;
  const lift = b.climb ? (b.y - a.y) / CLIMB_SPEED : b.fan ? (b.y - a.y) / 9 : 0;
  return Math.round(Math.max(flat, lift) * 800);
}
