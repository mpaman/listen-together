// ลายผิวของลาน 4 แบบในภาพเดียว (ช่องละแบบ) คิดด้วยโค้ดล้วน ไม่โหลดไฟล์รูป · pure ไม่แตะ THREE/DOM → test ใน node ได้
//   R = ใบหญ้า · G = หิน (ด่าง + รอยแตก) · B = ลายไม้ (เส้นวิ่งตามแกน u) · A = เม็ด/ใบไม้ซ้อน (กรวด พุ่มไม้)
// ทุกช่องต่อขอบกันได้ และปรับให้ค่าเฉลี่ยราวครึ่งหนึ่ง → แปะแล้วสี/ความสว่างรวมของแมพไม่เปลี่ยน
export const SURF_SIZE = 512;

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const wrap = (v, n) => ((v % n) + n) % n;
const ease = (t) => t * t * (3 - 2 * t);

// noise ที่วนครบรอบทุก nx × ny ช่อง (u, v = 0..1)
export function tileNoise(u, v, nx, ny, salt) {
  const x = u * nx;
  const y = v * ny;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = ease(x - x0);
  const fy = ease(y - y0);
  const at = (i, j) => hash(wrap(x0 + i, nx), wrap(y0 + j, ny), salt);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const low = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return top + (low - top) * fy;
}

// จุดกระจายในตาราง n × n: ระยะถึงจุดใกล้สุด/รองลงมา (หน่วยช่อง) + เลขประจำช่องของจุดใกล้สุด
function cells(u, v, n, salt) {
  const x = u * n;
  const y = v * n;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const gx = wrap(cx + i, n);
      const gy = wrap(cy + j, n);
      const dx = cx + i + 0.15 + 0.7 * hash(gx, gy, salt) - x;
      const dy = cy + j + 0.15 + 0.7 * hash(gx, gy, salt + 1) - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(gx, gy, salt + 2);
      } else if (d < d2) d2 = d;
    }
  }
  return { d1, d2, id };
}

// ใบหญ้า: ขีดเรียวสั้นๆ ซ้อนกันหลายชั้น โคนมืดปลายสว่าง (ใบหลังทับใบก่อน = ดูเป็นชั้น)
function grassLayer(n) {
  const out = new Float32Array(n * n).fill(0.35);
  const blades = Math.round((n * n) / 42);
  for (let k = 0; k < blades; k += 1) {
    const x = hash(k, 1, 11) * n;
    const y = hash(k, 2, 12) * n;
    const ang = hash(k, 3, 13) * Math.PI * 2;
    const len = (0.02 + 0.025 * hash(k, 4, 14)) * n;
    const tone = 0.3 + 0.5 * hash(k, 5, 15);
    const steps = Math.ceil(len * 1.4);
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const half = t > 0.55 ? 0 : 1; // โคนกว้าง 3 พิกเซล ปลายเหลือ 1
      const px = x + Math.cos(ang + t * 0.5) * len * t;
      const py = y + Math.sin(ang + t * 0.5) * len * t;
      for (let w = -half; w <= half; w += 1) {
        const ix = wrap(Math.round(px - Math.sin(ang) * w), n);
        const iy = wrap(Math.round(py + Math.cos(ang) * w), n);
        out[iy * n + ix] = tone * (0.55 + 0.6 * t) * (w === 0 ? 1 : 0.85);
      }
    }
  }
  return out;
}

function stoneAt(u, v) {
  const blot = tileNoise(u, v, 5, 5, 21) * 0.5 + tileNoise(u, v, 13, 13, 22) * 0.3 + tileNoise(u, v, 47, 47, 23) * 0.2;
  // บิดพิกัดก่อนหารอยแตก เส้นจะได้ไม่ตรงเหมือนรังผึ้ง
  const wu = u + (tileNoise(u, v, 8, 8, 24) - 0.5) * 0.09;
  const wv = v + (tileNoise(u, v, 8, 8, 25) - 0.5) * 0.09;
  const c = cells(wu, wv, 5, 26);
  const crack = 1 - Math.min(1, (c.d2 - c.d1) / 0.07);
  const broken = tileNoise(u, v, 6, 6, 29) > 0.52 ? 1 : 0.15; // รอยแตกขาดเป็นช่วงๆ ไม่ล้อมครบทุกก้อน
  return 0.25 + blot * 0.6 - crack * 0.3 * broken + (tileNoise(u, v, 150, 150, 30) - 0.5) * 0.12;
}

function woodAt(u, v) {
  const bend = (tileNoise(u, v, 3, 6, 31) - 0.5) * 0.06;
  const grain = tileNoise(u, v + bend, 4, 40, 32) * 0.5 + tileNoise(u, v + bend, 9, 120, 33) * 0.35 + tileNoise(u, v, 60, 170, 34) * 0.15;
  return grain - Math.max(0, tileNoise(u, v + bend, 2, 22, 35) - 0.72) * 0.9; // เส้นเข้มห่างๆ
}

function grainAt(u, v) {
  const c = cells(u, v, 22, 41);
  return 0.25 + c.id * 0.35 + Math.max(0, 0.75 - c.d1) * 0.5 - Math.max(0, 0.12 - (c.d2 - c.d1)) * 2.2;
}

// ดันค่าเฉลี่ยไปที่ 0.5 และให้การกระจายเท่ากันทุกช่อง (ตัวคูณใน shader จึงแปลว่าแรงเท่ากัน)
export function normalize(layer, spread = 0.16) {
  let sum = 0;
  for (const v of layer) sum += v;
  const mean = sum / layer.length;
  let sq = 0;
  for (const v of layer) sq += (v - mean) ** 2;
  const k = spread / Math.sqrt(sq / layer.length);
  return layer.map((v) => Math.min(1, Math.max(0, 0.5 + (v - mean) * k)));
}

// เขียนลงอาร์เรย์ RGBA ที่ให้มา · เป็น generator หยุดพักทุกไม่กี่แถว (ทั้งภาพใช้ ~0.5 วิ ทำรวดเดียวจอค้าง)
export function* surfaceSteps(px, n = SURF_SIZE) {
  const put = (layer, channel) => normalize(layer).forEach((v, i) => { px[i * 4 + channel] = Math.round(v * 255); });
  put(grassLayer(n), 0);
  yield;
  for (const [channel, fn] of [[1, stoneAt], [2, woodAt], [3, grainAt]]) {
    const out = new Float32Array(n * n);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) out[y * n + x] = fn((x + 0.5) / n, (y + 0.5) / n);
      if (y % 4 === 3) yield;
    }
    put(out, channel);
    yield;
  }
}
