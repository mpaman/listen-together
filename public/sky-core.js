// คำนวณท้องฟ้าของลาน (pure ไม่แตะ THREE/DOM → test ใน node ได้)
// - ตำแหน่งดวงอาทิตย์คิดเองจากเวลา (ไม่พึ่ง API) → อากาศดึงไม่ได้ กลางวัน/กลางคืนก็ยังตรงเวลาจริง
// - อากาศจาก server (Open-Meteo) มาปรับสี/ความแรงแสงทับอีกชั้น
// ทุกคนใช้กรุงเทพฯ ที่เดียว: เห็นฟ้าเดียวกันทั้งห้อง และไม่ต้องขอตำแหน่งใคร
export const PLACE = { name: 'กรุงเทพฯ', lat: 13.75, lon: 100.5, tz: 'Asia/Bangkok' };

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);

// ชั่วโมงของกรุงเทพฯ (ทศนิยม) และเวลาจริงของวันนี้ที่ชั่วโมงนั้น · ไทยไม่มีเวลาออมแสง บวก 7 ตรง ๆ ได้
const ZONE_MS = 7 * 3_600_000;
export const hourOf = (now) => ((now + ZONE_MS) % DAY_MS) / 3_600_000;
export const atHour = (now, hour) => now - ((now + ZONE_MS) % DAY_MS) + hour * 3_600_000;

// มุมเงยดวงอาทิตย์ (องศา) + ด้านตะวันออก (+1 เช้า .. -1 เย็น) · สูตรย่อของ Astronomical Almanac คลาด < 0.1°
export function sunAt(now, { lat, lon } = PLACE) {
  const d = (now - J2000) / DAY_MS;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15 * RAD;
  const ha = gmst + lon * RAD - ra;
  const sinAlt = Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha);
  return { alt: Math.asin(sinAlt) / RAD, east: -Math.sin(ha) };
}

// ---------- อากาศ ----------
// รหัส WMO → ชนิด + ความแรงฝน (0..1) · รหัสหิมะไม่มีในไทย ให้เป็นเมฆครึ้ม
const RAIN = { 51: 0.2, 53: 0.3, 55: 0.4, 56: 0.2, 57: 0.4, 61: 0.45, 63: 0.7, 65: 1, 66: 0.45, 67: 1, 80: 0.5, 81: 0.75, 82: 1, 95: 0.85, 96: 0.9, 99: 1 };
export function readWeather(w) {
  if (!w) return { kind: null, cloud: 0.15, rain: 0, fog: 0, storm: false, wind: 0.2 };
  const rain = RAIN[w.code] ?? 0;
  const storm = w.code >= 95;
  const fog = w.code === 45 || w.code === 48 ? 1 : 0;
  // ฝนตกแต่ตัวเลขเมฆน้อย (ข้อมูลคนละแบบจำลอง) → ฟ้าต้องครึ้มตามฝน
  const cloud = Math.max(w.cloud, rain ? 0.6 + rain * 0.4 : 0, fog ? 0.7 : 0);
  let kind = 'clear';
  if (storm) kind = 'storm';
  else if (rain) kind = 'rain';
  else if (fog) kind = 'fog';
  else if (cloud > 0.7) kind = 'overcast';
  else if (cloud > 0.3) kind = 'cloudy';
  return { kind, cloud, rain, fog, storm, wind: Math.min(1, w.wind / 40) };
}

const KIND_LABEL = { clear: 'ฟ้าโปร่ง', cloudy: 'มีเมฆ', overcast: 'ฟ้าครึ้ม', fog: 'หมอก', rain: 'ฝนตก', storm: 'พายุฝน' };
export const weatherLabel = (kind, rain = 0) => (kind === 'rain' && rain < 0.45 ? 'ฝนปรอย' : KIND_LABEL[kind] ?? '');
// ชื่อไอคอนใน sprite ของ index.html
export function weatherIcon(kind, alt) {
  if (kind === 'storm') return 'w-storm';
  if (kind === 'rain') return 'w-rain';
  if (kind === 'overcast' || kind === 'cloudy' || kind === 'fog') return 'w-cloud';
  return alt > -0.8 ? 'sun' : 'moon';
}

// ---------- สีตามมุมเงยดวงอาทิตย์ ----------
// top = ฟ้าเหนือหัว · low = ขอบฟ้า/หมอก · key = แสงหลัก (แดดหรือจันทร์) · amb = แสงรอบตัว
// กลางคืนยังเห็นทางเดินชัด (amb ไม่ต่ำกว่า ~1.15) เพราะเป็นที่นั่งคุย ไม่ใช่เกมมืด
// แดดเช้าและกลางวันลดลงจาก 2 / 2.3 เพราะฉากสว่างจ้าและดูร้อน (Man 12-24)
const KEYS = [
  { alt: -18, top: 0x070b1e, low: 0x18203f, amb: 0x93a6e6, ambI: 1.15, key: 0x9fb6ff, keyI: 0.75, star: 1, lamp: 1 },
  { alt: -10, top: 0x10153a, low: 0x2b2747, amb: 0x9ba6e0, ambI: 1.15, key: 0x9fb6ff, keyI: 0.6, star: 0.8, lamp: 1 },
  { alt: -4, top: 0x27306b, low: 0x7a4a72, amb: 0xb4acd8, ambI: 1.18, key: 0x9fb6ff, keyI: 0, star: 0.2, lamp: 1 },
  { alt: -1, top: 0x3b4d92, low: 0xd9745f, amb: 0xcab4cc, ambI: 1.2, key: 0xff8f52, keyI: 0.2, star: 0, lamp: 0.8 },
  { alt: 3, top: 0x4b78bd, low: 0xf6a667, amb: 0xd8c6d0, ambI: 1.3, key: 0xff9f5c, keyI: 1.3, star: 0, lamp: 0.4 },
  { alt: 12, top: 0x4388d6, low: 0xf3d3a5, amb: 0xd6dcf6, ambI: 1.45, key: 0xffd9a8, keyI: 1.7, star: 0, lamp: 0.1 },
  { alt: 30, top: 0x3784dc, low: 0xb9dcf4, amb: 0xd8e8ff, ambI: 1.55, key: 0xfff0d2, keyI: 1.95, star: 0, lamp: 0 },
];
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const hexOf = (c) => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
const mix = (a, b, t) => a + (b - a) * t;
const mixC = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function baseSky(alt) {
  let i = KEYS.findIndex((k) => k.alt > alt);
  if (i === 0) i = 1;
  if (i < 0) i = KEYS.length - 1;
  const a = KEYS[i - 1];
  const b = KEYS[i];
  const t = clamp01((alt - a.alt) / (b.alt - a.alt));
  const out = {};
  for (const k of ['top', 'low', 'amb', 'key']) out[k] = mixC(rgb(a[k]), rgb(b[k]), t);
  for (const k of ['ambI', 'keyI', 'star', 'lamp']) out[k] = mix(a[k], b[k], t);
  return out;
}
// สีฟ้าตอนครึ้ม = เทาอมฟ้าที่สว่างเท่าสีเดิม × dim (กลางคืนครึ้มจึงยังมืด ไม่กลายเป็นเทาสว่าง)
function gray(c, dim) {
  const lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  return [lum * 0.9 * dim, lum * 0.96 * dim, lum * 1.04 * dim].map((v) => Math.min(255, v));
}

// รวมทุกอย่างเป็นค่าที่ lounge-sky.js เอาไปวาด
export function skyState(now, weather) {
  const sun = sunAt(now);
  const w = readWeather(weather);
  const base = baseSky(sun.alt);
  const over = clamp01((w.cloud - 0.35) / 0.65); // เมฆบางไม่ทำให้ฟ้าเทา
  const gloom = clamp01(over * 0.7 + w.rain * 0.3);
  const dim = 1 - 0.3 * w.rain;
  const low = mixC(base.low, gray(base.low, dim), gloom * 0.85);
  const night = sun.alt < -3; // คีย์สี key ไล่ถึง 0 ที่ -4 พอดี สลับแดด→จันทร์ตรงจุดที่แสงดับ จึงไม่เห็นกระโดด
  return {
    alt: sun.alt,
    east: sun.east,
    // อ้างจันทร์ดับ 6 ม.ค. 2000 แล้ววนตามคาบเฉลี่ยของเดือนจันทรคติ
    phase: ((now - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588853 % 1) * Math.PI * 2,
    top: mixC(base.top, gray(base.top, dim * 0.9), gloom * 0.85),
    low,
    amb: mixC(base.amb, gray(base.amb, 1), gloom * 0.6),
    ambI: base.ambI * (1 - 0.12 * gloom),
    key: mixC(base.key, gray(base.key, 1), gloom * 0.6),
    keyI: base.keyI * (1 - 0.7 * gloom),
    star: base.star * (1 - over),
    lamp: Math.max(base.lamp, gloom * 0.5),
    // ทิศแสง: ตะวันออก (+x) ตอนเช้า → ตะวันตกตอนเย็น · จันทร์ค้างไว้มุมเดียว
    light: night ? [-0.45, 0.8, 0.4] : lightDir(sun),
    disc: night ? [-0.35, 0.42, -0.84] : discDir(sun),
    moon: night,
    discI: (1 - over) * (1 - w.fog),
    cloud: w.cloud,
    rain: w.rain,
    storm: w.storm,
    wind: w.wind,
    fogNear: mix(mix(40, 30, w.rain), 10, w.fog),
    fogFar: mix(mix(190, 110, w.rain), 50, w.fog),
    kind: w.kind,
  };
}
// แสงไม่ต่ำกว่า ~28° (ต่ำกว่านั้นเงายาวล้นกรอบเงา) · ดวงบนฟ้าใช้มุมจริง
function lightDir({ alt, east }) {
  const up = Math.sin(Math.max(28, alt) * RAD);
  const flat = Math.sqrt(1 - up * up);
  return [east * flat, up, Math.sqrt(Math.max(0, 1 - east * east)) * flat || 0.01];
}
function discDir({ alt, east }) {
  const a = Math.max(-6, alt) * RAD;
  const flat = Math.cos(a);
  return [east * flat, Math.sin(a), -Math.sqrt(Math.max(0, 1 - east * east)) * flat];
}

// ในลานประลอง: โทนตามฟ้าจริง แต่คงความสว่างขั้นต่ำ ต้องเห็นคู่ต่อสู้ชัดทุกเวลา
export const ARENA_MIN = { ambI: 1.4, keyI: 1.5 };
