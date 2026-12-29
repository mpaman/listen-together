// พื้นหลังหน้ากำลังเล่นแบบ Apple Music: ปกหลายชั้นหมุนวนคนละจังหวะ แล้วเบลอรวมกัน · ปกด้านหน้าอยู่นิ่ง
// วาดบน canvas จิ๋วแล้วให้ CSS ยืดเต็มจอ ภาพจึงฟุ้งเองและแทบไม่กินเครื่อง · หยุดวาดเมื่อไม่ได้อยู่หน้านี้
import { colorImage } from './cover.js';

const WIDTH = 192;
const TEXTURE = 48;
const BLUR = 13;
// ทางสำรองของ Safari: เบลอเองบนภาพครึ่งเดียว กล่องเฉลี่ยรัศมี 6 สามรอบฟุ้งเท่า blur 13px ของภาพเต็ม
const SOFT_WIDTH = WIDTH / 2;
const SOFT_RADIUS = 6;
const SOFT_PASSES = 3;
const FRAME_MS = 1000 / 12; // ภาพเบลอและไหลช้า ถี่กว่านี้ไม่เห็นต่าง แต่กระจกที่ทับอยู่ต้องเบลอใหม่ทุกเฟรม
const FADE_MS = 1200;
// size = เท่าของเส้นทแยงจอ · at = จุดกลาง (ส่วนของจอ) · swing = ระยะที่แกว่ง · spin = เรเดียนต่อวินาที
const LAYERS = [
  { size: 1.3, at: [0.5, 0.5], swing: 0, spin: 0.11, drift: 0 },
  { size: 0.72, at: [0.3, 0.35], swing: 0.16, spin: -0.19, drift: 0.13 },
  { size: 0.58, at: [0.72, 0.62], swing: 0.22, spin: 0.24, drift: -0.17 },
  { size: 0.4, at: [0.55, 0.3], swing: 0.3, spin: -0.3, drift: 0.21 },
];
// ล็อกความสว่างที่ตาเห็นจริง (luminance) ตามธีม ตัวหนังสือจึงอ่านออกทุกเพลง · [มืดสุด, สว่างสุด]
const LUMA = { light: [0.5, 0.94], dark: [0.01, 0.13] };
const BOOST_MAX = 4; // มืดเกือบดำแล้วคูณมากกว่านี้ จะเห็นสีเพี้ยนของ JPEG แทนสีปก
const VIVID = 1.55; // เร่งสีรอบค่าเทาของตัวเอง ปกที่เป็นเทาหรือขาวจึงยังเป็นเทา ไม่ถูกย้อมเป็นสีที่ไม่มีในปก

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toByte = (v) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
const clamp = (v) => Math.min(1, Math.max(0, v));
const lumaOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** ปรับพิกเซลให้อยู่ในช่วงความสว่างของธีม คงเฉดสีไว้ · แก้ข้อมูลในที่เดิมเพราะเป็นบัฟเฟอร์ของ canvas */
export function tame(data, theme) {
  const [low, high] = LUMA[theme] ?? LUMA.light;
  for (let i = 0; i < data.length; i += 4) {
    const raw = [data[i], data[i + 1], data[i + 2]].map((v) => toLinear(v / 255));
    const gray = lumaOf(raw);
    const vivid = raw.map((v) => clamp(gray + (v - gray) * VIVID));
    const goal = low + (high - low) * lumaOf(vivid);
    // คูณก่อนเพราะสียังเข้มเท่าเดิม คูณจนสุดแล้วยังมืดไปค่อยผสมขาว (ผสมขาวอย่างเดียวได้สีเทาหม่น)
    const room = Math.min(BOOST_MAX, 1 / Math.max(...vivid, 0.001));
    const scaled = vivid.map((v) => v * Math.min(room, goal / Math.max(lumaOf(vivid), 0.0001)));
    const now = lumaOf(scaled);
    const mix = Math.max(0, (goal - now) / (1 - now));
    scaled.forEach((v, k) => { data[i + k] = toByte(clamp(v + (1 - v) * mix)); });
  }
  return data;
}

/** Safari (iPad, iPhone) ไม่มี ctx.filter ตั้งค่าแล้วเงียบ ปกที่หมุนอยู่จึงคมชัดเหมือนมีวิดีโอซ่อนข้างหลัง */
export function canBlur(pen) {
  if (!('filter' in pen)) return false;
  const was = pen.filter;
  pen.filter = 'blur(1px)';
  const works = pen.filter === 'blur(1px)';
  pen.filter = was;
  return works;
}

// เฉลี่ยทีละเส้นด้วยผลรวมเลื่อน เวลาจึงไม่ขึ้นกับรัศมี · เลยขอบใช้สีขอบ ขอบจอจะได้ไม่มืด
function smear(data, line, start, step, count) {
  const at = (i) => start + Math.min(count - 1, Math.max(0, i)) * step;
  const span = SOFT_RADIUS * 2 + 1;
  for (let k = 0; k < 3; k += 1) {
    let sum = 0;
    for (let i = -SOFT_RADIUS; i <= SOFT_RADIUS; i += 1) sum += data[at(i) + k];
    for (let i = 0; i < count; i += 1) {
      line[i] = sum / span;
      sum += data[at(i + SOFT_RADIUS + 1) + k] - data[at(i - SOFT_RADIUS) + k];
    }
    for (let i = 0; i < count; i += 1) data[start + i * step + k] = line[i];
  }
}

/** เบลอพิกเซลเอง · แก้ข้อมูลในที่เดิมเพราะเป็นบัฟเฟอร์ของ canvas */
export function softBlur(data, width, height) {
  const line = new Float32Array(Math.max(width, height));
  for (let pass = 0; pass < SOFT_PASSES; pass += 1) {
    for (let y = 0; y < height; y += 1) smear(data, line, y * width * 4, 4, width);
    for (let x = 0; x < width; x += 1) smear(data, line, x * 4, width * 4, height);
  }
  return data;
}

function canvasOf(width, height = width) {
  const canvas = document.createElement('canvas');
  return Object.assign(canvas, { width, height });
}

function textureOf(img, theme) {
  const canvas = canvasOf(TEXTURE);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const side = Math.min(img.naturalWidth, img.naturalHeight); // เฟรมวิดีโอแนวนอนเอาแค่กลางภาพ
  pen.drawImage(img, (img.naturalWidth - side) / 2, 0, side, side, 0, 0, TEXTURE, TEXTURE);
  const pixels = pen.getImageData(0, 0, TEXTURE, TEXTURE);
  tame(pixels.data, theme);
  pen.putImageData(pixels, 0, 0);
  return canvas;
}

function drawScene(pen, texture, sec) {
  const { width, height } = pen.canvas;
  const diagonal = Math.hypot(width, height);
  LAYERS.forEach(({ size, at, swing, spin, drift }, i) => {
    const side = diagonal * size;
    const turn = sec * drift + i * 2.1;
    pen.save();
    pen.translate(width * (at[0] + Math.cos(turn) * swing), height * (at[1] + Math.sin(turn * 1.3) * swing));
    pen.rotate(sec * spin + i);
    pen.drawImage(texture, -side / 2, -side / 2, side, side);
    pen.restore();
  });
}

export function createCoverFlow(box) {
  const { body } = document;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const screen = canvasOf(WIDTH);
  const sharp = canvasOf(WIDTH);
  const [out, pen] = [screen.getContext('2d'), sharp.getContext('2d')];
  const blurs = canBlur(out);
  const soft = blurs ? null : canvasOf(SOFT_WIDTH);
  const softPen = soft?.getContext('2d', { willReadFrequently: true });
  box.append(screen);
  let wanted = null;
  let img = null;
  let now = null; // texture ของเพลงนี้
  let old = null; // ของเพลงก่อน ระหว่างค่อย ๆ เปลี่ยน
  let changedAt = 0;
  let frame = 0;
  let last = 0;

  function fit() {
    const height = Math.max(60, Math.round((WIDTH * innerHeight) / Math.max(1, innerWidth)));
    if (screen.height !== height) screen.height = sharp.height = height;
  }
  function paintSoft() {
    const height = Math.round(screen.height / 2);
    if (soft.height !== height) soft.height = height;
    softPen.drawImage(sharp, 0, 0, SOFT_WIDTH, height);
    const pixels = softPen.getImageData(0, 0, SOFT_WIDTH, height);
    softBlur(pixels.data, SOFT_WIDTH, height);
    softPen.putImageData(pixels, 0, 0);
    out.drawImage(soft, 0, 0, screen.width, screen.height);
  }
  function draw(time) {
    fit();
    const sec = time / 1000;
    const fade = old ? clamp((time - changedAt) / FADE_MS) : 1;
    if (old) drawScene(pen, old, sec);
    pen.globalAlpha = fade;
    drawScene(pen, now, sec);
    pen.globalAlpha = 1;
    if (fade === 1) old = null;
    if (!blurs) return paintSoft();
    // วาดล้นขอบ ไม่งั้นขอบที่เบลอแล้วจะโปร่ง
    out.filter = `blur(${BLUR}px)`;
    out.drawImage(sharp, -BLUR * 2, -BLUR * 2, screen.width + BLUR * 4, screen.height + BLUR * 4);
  }
  const visible = () => now && !document.hidden && body.dataset.page === 'play' && !body.classList.contains('is-gaming');
  function step(time) {
    frame = 0;
    if (!visible()) return;
    if (time - last >= FRAME_MS || old) {
      last = time;
      draw(time);
    }
    if (!still.matches || old) frame = requestAnimationFrame(step);
  }
  const wake = () => { frame ||= requestAnimationFrame(step); };

  function change() {
    old = now;
    now = textureOf(img, document.documentElement.dataset.theme);
    changedAt = performance.now();
    wake();
  }
  new MutationObserver(() => img && change()).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  new MutationObserver(wake).observe(body, { attributeFilter: ['data-page', 'class'] });
  document.addEventListener('visibilitychange', wake);

  return async (item) => {
    const videoId = item?.videoId ?? null;
    if (videoId === wanted) return;
    wanted = videoId;
    box.hidden = !videoId;
    if (!videoId) return;
    const next = await colorImage(item).catch(() => null);
    if (!next || wanted !== videoId) return;
    img = next;
    change();
  };
}
