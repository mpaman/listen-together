// วาดหน้าลงภาพ แล้ว people-material.js ฉายลงบนผิวหัว · ภาพใช้ร่วมกันทุกคนที่หน้าเหมือนกัน
import * as T from 'three';

export const MOODS = ['ปกติ', 'ยิ้มกว้าง', 'หัวเราะ', 'ขยิบตาแลบลิ้น', 'เท่ ๆ', 'เขิน'];
const SIZE = 512, PX = SIZE / .6; // ภาพครอบหน้า .6 หน่วย
const INK = '#3a2430', LID = '#4a2c34';
// ท่าชั่วคราวเปลี่ยนสีหน้าให้เข้ากับอีโมต
const FACES = {
  0: { mouth: 'smile' }, 1: { mouth: 'grin' }, 2: { eyes: 'happy', mouth: 'laugh' }, 3: { left: 'wink', mouth: 'tongue' },
  4: { eyes: 'half', mouth: 'smirk', brow: -.10 }, 5: { mouth: 'small', blush: 1, brow: .12, look: -.12 },
  hurt: { eyes: 'squeeze', mouth: 'ouch', brow: .3 }, fight: { mouth: 'grit', brow: -.34 }, sad: { eyes: 'half', mouth: 'frown', brow: .34, tears: 1 },
  angry: { mouth: 'frown', brow: -.42 }, joy: { eyes: 'happy', mouth: 'laugh' }, love: { eyes: 'heart', mouth: 'grin', blush: 1 }, ko: { eyes: 'cross', mouth: 'ouch' }, sleep: { eyes: 'closed', mouth: 'small' }, wow: { mouth: 'ouch' },
};
export const FACE_KEYS = Object.keys(FACES);

function eye(c, side, kind, sex, iris, look) {
  c.save();
  c.scale(side * 1.22, 1.22);
  c.lineCap = c.lineJoin = 'round';
  const w = 31, h = sex === 'f' ? 47 : 42;
  const stroke = (width, path) => { c.lineWidth = width; c.strokeStyle = INK; c.beginPath(); path(); c.stroke(); };
  if (kind === 'happy') stroke(11, () => c.arc(0, 16, 30, Math.PI * 1.12, Math.PI * 1.88));
  else if (kind === 'closed' || kind === 'wink') stroke(10, () => c.arc(0, -14, 32, Math.PI * .16, Math.PI * .84));
  else if (kind === 'squeeze') stroke(10, () => { c.moveTo(24, -20); c.lineTo(-20, 2); c.lineTo(24, 22); });
  else if (kind === 'cross') stroke(10, () => { c.moveTo(-20, -20); c.lineTo(20, 20); c.moveTo(20, -20); c.lineTo(-20, 20); });
  else if (kind === 'heart') {
    c.fillStyle = '#e8375f'; c.beginPath(); c.moveTo(0, 34);
    c.bezierCurveTo(-58, -6, -34, -46, 0, -18); c.bezierCurveTo(34, -46, 58, -6, 0, 34); c.fill();
  } else {
    const cut = kind === 'half' ? -h * .28 : -h * 2;
    c.save();
    c.beginPath(); c.rect(-90, cut, 180, 200); c.clip();
    c.fillStyle = '#fffaf4'; c.beginPath(); c.ellipse(0, 0, w + 5, h, 0, 0, 7); c.fill();
    const g = c.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, '#1c1018'); g.addColorStop(.45, iris[0]); g.addColorStop(1, iris[1]);
    c.fillStyle = g; c.beginPath(); c.ellipse(-3 + look * 60 * side, 3, w - 3, h - 5, 0, 0, 7); c.fill();
    c.fillStyle = '#150c12'; c.beginPath(); c.ellipse(-3 + look * 60 * side, 1, 14, 20, 0, 0, 7); c.fill();
    c.restore();
    c.fillStyle = '#ffffff';
    const flip = side; // ประกายอยู่ฝั่งเดียวกันทั้งสองตา เหมือนรับแสงดวงเดียว
    c.beginPath(); c.ellipse(-10 * flip, Math.max(-17, cut + 13), 9.5, 12, 0, 0, 7); c.fill();
    c.globalAlpha = .8; c.beginPath(); c.arc(11 * flip, 20, 5.5, 0, 7); c.fill(); c.globalAlpha = 1;
    // เปลือกตาบน หางตาหนากว่าหัวตา
    c.fillStyle = INK; c.beginPath();
    if (kind === 'half') { c.moveTo(-w - 5, cut + 3); c.quadraticCurveTo(0, cut - 9, w + 11, cut + 1); c.quadraticCurveTo(0, cut + 7, -w - 5, cut + 3); } else {
      c.moveTo(-w - 4, -h * .30); c.bezierCurveTo(-w * .7, -h * 1.22, w * .7, -h * 1.26, w + 10, -h * .22);
      c.bezierCurveTo(w * .75, -h * .92, -w * .6, -h * .98, -w - 4, -h * .30);
    }
    c.fill();
    if (sex === 'f') {
      const y = kind === 'half' ? cut : -h * .34;
      for (const [x, dy, tx, ty] of [[w + 2, 4, w + 24, -8], [w - 5, -10, w + 15, -26]]) {
        c.lineWidth = 6.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(x, y + dy); c.quadraticCurveTo(x + 11, y + dy - 2, tx, y + ty); c.stroke();
      }
    }
  }
  c.restore();
}

function mouth(c, kind) {
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#7a3440'; c.lineWidth = 7;
  const open = (w, h, tongue = true) => {
    c.beginPath(); c.moveTo(-w, -4); c.quadraticCurveTo(0, 6, w, -4); c.bezierCurveTo(w * .9, h * 1.15, -w * .9, h * 1.15, -w, -4); c.closePath();
    c.fillStyle = '#7d2436'; c.fill();
    c.save(); c.clip(); c.fillStyle = '#fff8f0'; c.fillRect(-w, -8, w * 2, 15);
    if (tongue) { c.fillStyle = '#ef7a86'; c.beginPath(); c.ellipse(0, h * .92, w * .62, h * .42, 0, 0, 7); c.fill(); }
    c.restore(); c.lineWidth = 5; c.stroke();
  };
  const curve = (w, bend, dy = 0) => { c.beginPath(); c.moveTo(-w, dy); c.quadraticCurveTo(0, bend, w, dy); c.stroke(); };
  if (kind === 'smile') curve(25, 22);
  else if (kind === 'small') curve(12, 9);
  else if (kind === 'frown') curve(20, -16, 8);
  else if (kind === 'smirk') { c.beginPath(); c.moveTo(-20, 8); c.quadraticCurveTo(8, 16, 27, -6); c.stroke(); }
  else if (kind === 'grin') open(35, 29, false);
  else if (kind === 'laugh') open(38, 46);
  else if (kind === 'ouch') { c.fillStyle = '#7d2436'; c.beginPath(); c.ellipse(0, 10, 15, 19, 0, 0, 7); c.fill(); }
  else if (kind === 'grit') { c.fillStyle = '#fff8f0'; c.beginPath(); c.roundRect(-25, -5, 50, 20, 9); c.fill(); c.lineWidth = 5; c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(-22, 5); c.lineTo(22, 5); c.stroke(); }
  else if (kind === 'tongue') {
    c.fillStyle = '#ef7a86'; c.beginPath(); c.roundRect(-3, 9, 25, 27, 12); c.fill();
    curve(27, 22);
  }
}

const cache = new Map();
export function faceTexture({ mood = 0, sex = 'm', brow = '#4a2c24', iris = ['#5a3324', '#b87442'], blink = false }) {
  const key = [mood, sex, brow, iris, blink].join();
  if (cache.has(key)) return cache.get(key);
  const face = FACES[mood] ?? FACES[0];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d');
  const at = (x, y) => [SIZE / 2 + x * PX, SIZE - (y + .32) * PX]; // y เทียบกลางกะโหลก
  const put = (x, y, draw, turn = 0) => { c.save(); c.translate(...at(x, y)); c.rotate(turn); draw(); c.restore(); };
  const EX = .138, EY = -.060;
  if (face.blush) for (const s of [-1, 1]) put(s * .205, -.150, () => {
    const g = c.createRadialGradient(0, 0, 4, 0, 0, 46);
    g.addColorStop(0, 'rgba(240,84,96,.62)'); g.addColorStop(1, 'rgba(240,84,96,0)');
    c.fillStyle = g; c.fillRect(-50, -50, 100, 100);
  });
  for (const s of [-1, 1]) {
    let kind = (s > 0 && face.left) || face.eyes || 'open';
    if (blink && (kind === 'open' || kind === 'half')) kind = 'closed';
    put(s * EX, EY, () => eye(c, s, kind, sex, iris, face.look ?? 0));
    const lift = kind === 'happy' ? .018 : 0;
    put(s * (EX + .006), .076 + lift - Math.abs(Math.min(0, face.brow ?? 0)) * .04, () => {
      c.strokeStyle = brow; c.lineCap = 'round'; c.lineWidth = sex === 'f' ? 8 : 12;
      c.beginPath(); c.moveTo(-26 * s, 5); c.quadraticCurveTo(2 * s, -9, 28 * s, 3); c.stroke();
    }, s * (face.brow ?? 0) * -1);
    if (face.tears) put(s * (EX + .01), -.135, () => { c.fillStyle = '#8fd3f5'; c.beginPath(); c.moveTo(0, -16); c.quadraticCurveTo(13, 6, 0, 13); c.quadraticCurveTo(-13, 6, 0, -16); c.fill(); });
  }
  put(0, -.184, () => mouth(c, face.mouth));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace; texture.premultiplyAlpha = true; texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}
