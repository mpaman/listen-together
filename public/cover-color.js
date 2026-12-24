// สีของหน้ากำลังเล่นตามปกเพลง · ไฟล์นี้หาแค่เฉดกับความสด ส่วนความสว่างล็อกไว้ใน shell.css ให้ตัวหนังสืออ่านออกทุกเพลง
const SIDE = 32;
const BINS = 24;
const MAX_SAT = 60;
const MIN_COLOR = 0.12; // จางกว่านี้ถือเป็นเทา

function toHsl(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const d = max - min;
  const light = (max + min) / 2;
  if (d === 0) return { hue: 0, sat: 0, light };
  const [R, G, B] = [r / 255, g / 255, b / 255];
  let hue = (R - G) / d + 4;
  if (max === R) hue = ((G - B) / d + 6) % 6;
  else if (max === G) hue = (B - R) / d + 2;
  return { hue: hue * 60, sat: d / (1 - Math.abs(2 * light - 1)), light };
}

/** เฉดที่กินพื้นที่มากสุดของปก · data = พิกเซล RGBA เรียงต่อกัน */
export function toneOf(data) {
  const bins = Array.from({ length: BINS }, () => ({ weight: 0, x: 0, y: 0 }));
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const { hue, sat, light } = toHsl(data[i], data[i + 1], data[i + 2]);
    // ขาวจัดดำจัดมีเฉดแต่ตามองไม่เห็นสี จึงแทบไม่นับ
    const weight = sat * (1 - Math.abs(2 * light - 1));
    total += weight;
    if (weight < MIN_COLOR) continue;
    const bin = bins[Math.floor((hue / 360) * BINS) % BINS];
    bin.weight += weight;
    bin.x += Math.cos((hue * Math.PI) / 180) * weight;
    bin.y += Math.sin((hue * Math.PI) / 180) * weight;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (!best.weight) return { hue: 0, sat: 0 };
  const hue = Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
  return { hue, sat: Math.round(Math.min(MAX_SAT, (total / (data.length / 4)) * 180)) };
}

async function readTone(videoId) {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // ytimg อนุญาตให้อ่านพิกเซล
  img.src = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(img, 0, 0, SIDE, SIDE);
  return toneOf(pen.getImageData(0, 0, SIDE, SIDE).data);
}

export function createCoverColor(root = document.body) {
  const known = new Map();
  let wanted = null;
  return async (videoId) => {
    if (videoId === wanted) return;
    wanted = videoId;
    if (!videoId) return root.removeAttribute('data-tint');
    try {
      if (!known.has(videoId)) known.set(videoId, await readTone(videoId));
    } catch {
      known.set(videoId, { hue: 0, sat: 0 }); // โหลดปกไม่ได้ ใช้เทา
    }
    if (wanted !== videoId) return; // เปลี่ยนเพลงไปแล้วระหว่างรอ
    const { hue, sat } = known.get(videoId);
    root.style.setProperty('--ch', hue);
    root.style.setProperty('--cs', `${sat}%`);
    root.style.setProperty('--ca', `${sat ? Math.max(sat, 30) : 0}%`); // ไอคอนต้องมีสีพอให้แยกจากตัวหนังสือ
    root.setAttribute('data-tint', '');
  };
}
