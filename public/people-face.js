// วาดหน้าลงภาพ แล้ว people-material.js ฉายลงบนผิวหัว · ภาพใช้ร่วมกันทุกคนที่หน้าเหมือนกัน
import * as T from 'three';

export const MOODS = ['ปกติ', 'ยิ้มกว้าง', 'หัวเราะ', 'ขยิบตาแลบลิ้น', 'เท่ ๆ', 'เขิน'];
const SIZE = 1024, UNIT = 512, PX = UNIT / .6; // ภาพครอบหน้า .6 หน่วย · ตัวเลขข้างล่างวาดบนผืน 512 แล้วขยาย
const KEEP = 16; // จำนวนภาพที่เก็บไว้ ภาพเก่าสุดถูกปล่อยจากการ์ดจอ ถ้ายังมีคนใช้ three จะส่งขึ้นใหม่เอง
const LINE = '#2c161f', LIP = '#c2505c';
// ท่าชั่วคราวเปลี่ยนสีหน้าให้เข้ากับอีโมต · brow บวก = หัวคิ้วยก (เศร้า) ลบ = ขมวด · lift = ยกทั้งเส้น
const FACES = {
  0: { mouth: 'smile' }, 1: { mouth: 'grin', lift: .006 }, 2: { eyes: 'happy', mouth: 'laugh', lift: .014 }, 3: { left: 'wink', mouth: 'tongue', lift: .008 },
  4: { eyes: 'half', mouth: 'smirk', brow: -.10 }, 5: { mouth: 'small', blush: 1, brow: .12, look: -.12 },
  hurt: { eyes: 'squeeze', mouth: 'ouch', brow: .3 }, fight: { eyes: 'fierce', mouth: 'grit', brow: -.34 }, sad: { eyes: 'half', mouth: 'frown', brow: .34, tears: 1 },
  angry: { eyes: 'fierce', mouth: 'frown', brow: -.42 }, joy: { eyes: 'happy', mouth: 'laugh', lift: .014 }, love: { eyes: 'heart', mouth: 'grin', blush: 1, lift: .014 },
  ko: { eyes: 'cross', mouth: 'ouch', brow: .15 }, sleep: { eyes: 'closed', mouth: 'small' }, wow: { eyes: 'wide', mouth: 'wow', lift: .026 },
};
export const FACE_KEYS = Object.keys(FACES);
const OPEN = new Set(['open', 'half', 'fierce', 'wide']); // แบบที่เห็นลูกตา กะพริบได้

// วาดเป็นค่าสีเชิงเส้น เพราะวัสดุผสมภาพกับสีผิวเชิงเส้น ขอบนุ่มและแก้มแดงจึงไม่หม่นเป็นสีน้ำตาล
const linear = new T.Color(), known = new Map(); // หน้าเดียวเรียกสีหลายร้อยครั้ง จำค่าที่แปลงแล้วไว้
function ink(hex, a = 1) {
  let rgb = known.get(hex);
  if (!rgb) { linear.set(hex); rgb = [linear.r, linear.g, linear.b].map((v) => (v * 255).toFixed(2)).join(); known.set(hex, rgb); }
  return `rgba(${rgb},${a})`;
}
const mixed = new Map();
function mix(a, b, k) {
  const key = a + b + k;
  if (!mixed.has(key)) mixed.set(key, `#${new T.Color(a).lerp(new T.Color(b), k).getHexString()}`);
  return mixed.get(key);
}

// เส้นพู่กันเรียวหัวท้าย: จุดคุมโค้งสี่จุด กว้างสุดที่ peak
function trace(c, [p0, p1, p2, p3], width, { peak = .5, start = .12, end = .12 } = {}) {
  const left = [], right = [], N = Math.min(26, 8 + Math.round(Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) / 3)); // เส้นสั้นใช้จุดน้อย
  for (let i = 0; i <= N; i += 1) {
    const t = i / N, u = 1 - t;
    const at = [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
    const go = [0, 1].map((k) => 3 * u * u * (p1[k] - p0[k]) + 6 * u * t * (p2[k] - p1[k]) + 3 * t * t * (p3[k] - p2[k]));
    const near = t < peak ? t / peak : (1 - t) / (1 - peak), floor = t < peak ? start : end;
    const r = width / 2 * (floor + (1 - floor) * Math.sin(near * Math.PI / 2)), len = Math.hypot(...go) || 1;
    left.push([at[0] - go[1] / len * r, at[1] + go[0] / len * r]); right.unshift([at[0] + go[1] / len * r, at[1] - go[0] / len * r]);
  }
  [...left, ...right].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
}
function brush(c, points, width, color, options = {}) {
  const [p0, , , p3] = points, { start = .12, end = .12 } = options;
  c.fillStyle = color; c.beginPath(); trace(c, points, width, options); c.fill();
  for (const [p, r] of [[p0, start], [p3, end]]) { c.beginPath(); c.arc(p[0], p[1], width / 2 * r, 0, 7); c.fill(); }
}
function glow(c, x, y, rx, ry, color, a) {
  c.save(); c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, ink(color, a)); g.addColorStop(.45, ink(color, a * .62)); g.addColorStop(1, ink(color, 0));
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
function oval(c, x, y, rx, ry, color, turn = 0) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); c.fill(); }

// ---------- ตา (x บวก = ไปทางหางตา) ----------
function lashes(c, list, width) { for (const [x, y, tx, ty, bend = 4] of list) brush(c, [[x, y], [x + (tx - x) * .4, y + (ty - y) * .3 + bend], [x + (tx - x) * .8, y + (ty - y) * .7 + bend * .6], [tx, ty]], width, ink(LINE), { peak: .12, start: .7, end: .04 }); }

function iris(c, x, y, rx, ry, [deep, bright], side, small) {
  c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.clip();
  const g = c.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, ink(mix(deep, '#120810', .62))); g.addColorStop(.42, ink(deep)); g.addColorStop(1, ink(bright));
  c.fillStyle = g; c.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  glow(c, x, y + ry * .74, rx * .92, ry * .56, mix(bright, '#ffe2a8', .45), .85); // แสงรวมใต้ม่านตา ตาจึงใสเหมือนลูกแก้ว
  for (const odd of [0, 1]) { // ริ้วม่านตา ยาวสั้นสลับกัน · รวมเส้นสีเดียวกันลากครั้งเดียว เพราะเวลาวาดขึ้นกับจำนวนครั้งที่ลาก
    c.strokeStyle = odd ? ink(mix(bright, '#ffd9a0', .4), .42) : ink('#1c0d12', .30); c.lineWidth = odd ? 1.5 : 1.2; c.beginPath();
    for (let i = odd; i < 30; i += 2) {
      const a = i / 30 * Math.PI * 2, from = odd ? .52 : .60, to = i % 3 ? .90 : .80;
      c.moveTo(x + Math.cos(a) * rx * from, y + Math.sin(a) * ry * from); c.lineTo(x + Math.cos(a) * rx * to, y + Math.sin(a) * ry * to);
    }
    c.stroke();
  }
  c.strokeStyle = ink(mix(deep, '#120810', .7), .95); c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, rx - 1.5, ry - 1.5, 0, 0, 7); c.stroke(); // วงขอบม่านตา
  const p = small ? .34 : .47;
  glow(c, x, y - 1, rx * (p + .20), ry * (p + .18), '#12070c', .8);
  oval(c, x, y - 1, rx * p, ry * p, ink('#0e060a'));
  c.restore();
  // ประกายอยู่ฝั่งเดียวกันทั้งสองตา เหมือนรับแสงดวงเดียว
  oval(c, x - rx * .36 * side, y - ry * .42, rx * .33, ry * .29, ink('#ffffff'), -.35 * side);
  oval(c, x + rx * .40 * side, y + ry * .44, rx * .165, ry * .14, ink('#ffffff', .92));
  oval(c, x - rx * .52 * side, y + ry * .06, rx * .08, ry * .07, ink('#ffffff', .75));
}

function openEye(c, side, kind, f, tones, look) {
  const w = f ? 34 : 34, h = f ? 48 : 41, wide = kind === 'wide' ? 1.10 : 1;
  const top = -h * wide * (kind === 'half' ? .20 : 1), inner = [-w - 2, f ? 7 : 6], outer = [w + 5, f ? -5 : 1], low = h * .93 * wide;
  // fierce: เปลือกตาเฉียงกดหัวตา · half: เปลือกตาตกครึ่งตา
  const t1 = kind === 'fierce' ? top * .30 : top * 1.24, t2 = top * 1.26;
  const lid = [inner, [-w * .82, t1], [w * .74, t2], outer];
  const shape = () => { c.beginPath(); c.moveTo(...inner); c.bezierCurveTo(...lid[1], ...lid[2], ...outer); c.bezierCurveTo(w * .92, low * 1.18, -w * .82, low * 1.22, ...inner); c.closePath(); };
  c.save(); shape(); c.clip();
  c.fillStyle = ink('#fffdf9'); c.fillRect(-60, -80, 120, 160);
  const x = -2 + look * 60 * side, rx = f ? 27.5 : 26, ry = f ? 36 : 31.5;
  iris(c, x, 3, rx * (kind === 'wide' ? .84 : 1), ry * (kind === 'wide' ? .82 : 1), tones, side, kind === 'wide');
  const s = c.createLinearGradient(0, top, 0, top + h * .72); // เงาเปลือกตาทาบลูกตา
  s.addColorStop(0, ink('#2a1428', .62)); s.addColorStop(.4, ink('#3a2038', .24)); s.addColorStop(1, ink('#3a2038', 0));
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = s; c.fillRect(-60, top - 20, 120, h * .92); c.globalCompositeOperation = 'source-over';
  oval(c, x - rx * .36 * side, (kind === 'half' ? 3 - ry * .10 : 3 - ry * .42), rx * .31, ry * (kind === 'half' ? .20 : .27), ink('#ffffff'), -.35 * side); // ประกายหลักอยู่เหนือเงา
  c.restore();
  brush(c, [[-w * .30, low * .945], [w * .15, low * 1.02], [w * .66, low * .78], [w * .99, low * .34]], f ? 3.4 : 3, ink('#4a2830', .72), { peak: .6, end: .3 });
  brush(c, lid, f ? 12.5 : 11, ink(LINE), { peak: .66, start: .16, end: .42 });
  const raise = kind === 'half' ? 15 : 12; // รอยพับเปลือกตา
  brush(c, [[-w * .66, lid[1][1] * .62 - raise * .8], [-w * .30, lid[1][1] * .92 - raise], [w * .52, t2 * .92 - raise], [w * .98, t2 * .42 - raise]], 3, ink('#5a2e30', .55), { peak: .5 });
  if (f) {
    lashes(c, [[outer[0] - 3, outer[1] - 1, w + 27, outer[1] - 13, 6], [w - 1, outer[1] + top * .20, w + 21, outer[1] + top * .20 - 19, 5], [w * .70, outer[1] + top * .46 + 2, w + 7, outer[1] + top * .46 - 20, 3]], 8.5);
    lashes(c, [[w * .72, low * .64, w * 1.06, low * .82, -1], [w * .42, low * .90, w * .66, low * 1.10, -1]], 3.6);
  } else lashes(c, [[outer[0] - 4, outer[1] - 1, w + 17, outer[1] - 7, 4]], 8);
}

function eye(c, side, kind, sex, tones, look) {
  const f = sex === 'f', dark = ink(LINE);
  c.save();
  c.scale(side * 1.2, 1.2);
  c.lineCap = c.lineJoin = 'round';
  if (OPEN.has(kind)) openEye(c, side, kind, f, tones, look);
  else if (kind === 'happy') {
    brush(c, [[-32, 16], [-20, -22], [18, -24], [34, 12]], 13, dark, { peak: .55, start: .3, end: .3 });
    brush(c, [[-17, -23], [-6, -31], [12, -31], [23, -21]], 3, ink('#5a2e30', .5));
    brush(c, [[-18, 25], [-6, 30], [10, 30], [21, 24]], 3, ink('#5a2e30', .42)); // ถุงใต้ตาตอนยิ้มจนตาหยี
    if (f) lashes(c, [[31, 7, 51, -2, 5], [26, -5, 44, -19, 4]], 8);
  } else if (kind === 'closed' || kind === 'wink') {
    brush(c, [[-33, 1], [-18, 24], [18, 25], [35, -1]], 12, dark, { peak: .55, start: .3, end: .35 });
    brush(c, [[-24, -16], [-8, -24], [14, -24], [27, -13]], 3, ink('#5a2e30', .5));
    if (f) lashes(c, [[32, 3, 51, 5, 5], [24, 13, 40, 24, 3], [11, 19, 20, 33, 1]], 7.5);
    else lashes(c, [[32, 3, 45, 6, 3]], 7);
  } else if (kind === 'squeeze') {
    brush(c, [[30, -23], [12, -14], [-6, -4], [-21, 3]], 11, dark, { peak: .6, start: .25, end: .9 }); brush(c, [[-21, 3], [-6, 7], [12, 14], [29, 24]], 11, dark, { peak: .4, start: .9, end: .25 });
    brush(c, [[-30, -12], [-33, -4], [-33, 6], [-30, 14]], 3.4, ink('#5a2e30', .55));
  } else if (kind === 'cross') {
    brush(c, [[-24, -24], [-8, -9], [8, 9], [24, 24]], 12, dark, { start: .45, end: .45 }); brush(c, [[24, -24], [8, -9], [-8, 9], [-24, 24]], 12, dark, { start: .45, end: .45 });
    brush(c, [[-22, 34], [-8, 38], [8, 38], [22, 34]], 3, ink('#5a2e30', .45));
  } else if (kind === 'heart') {
    const heart = () => { c.beginPath(); c.moveTo(0, 38); c.bezierCurveTo(-64, -4, -40, -52, 0, -20); c.bezierCurveTo(40, -52, 64, -4, 0, 38); c.closePath(); };
    const g = c.createLinearGradient(0, -36, 0, 38);
    g.addColorStop(0, ink('#ff6f92')); g.addColorStop(1, ink('#d81e4e'));
    heart(); c.fillStyle = g; c.fill(); c.strokeStyle = ink('#8f1036'); c.lineWidth = 4; c.stroke();
    oval(c, -17 * side, -17, 8, 6, ink('#ffffff', .95), -.6 * side); oval(c, 20 * side, 2, 3.4, 4, ink('#ffffff', .7));
  }
  c.restore();
}

// ---------- คิ้ว: พื้นเรียวไปหางคิ้ว ทับด้วยเส้นขนทีละเส้น ----------
function brows(c, side, sex, color, bold) {
  const f = sex === 'f', w = f ? 9 : 14.5, len = f ? 30 : 32, arch = f ? 13 : 10, dark = mix(color, '#140a0c', .30);
  c.save(); c.scale(side, 1);
  const p = [[-len, 7], [-len * .35, 7 - arch * 1.2], [len * .45, 7 - arch * 1.5], [len + 6, 6]];
  brush(c, p, w, ink(color, .92), { peak: .30, start: .5, end: .05 });
  const at = (t) => [0, 1].map((k) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k]);
  if (!bold) for (const odd of [0, 1]) { // เส้นขนมองไม่เห็นตอนไกล
    c.fillStyle = ink(odd ? dark : color, odd ? .75 : 1); c.beginPath();
    for (let i = odd; i < 13; i += 2) {
      const t = i / 13 * .88, [x, y] = at(t), r = w * (.62 - t * .42), s = 9 + 5 * (1 - t);
      trace(c, [[x, y + r * .8], [x + s * .22, y + r * .1], [x + s * .6, y - r * .5], [x + s, y - r * .55 + t * 5]], 2.4, { peak: .3, end: .05 });
    }
    c.fill();
  }
  c.restore();
}

// ---------- ปาก ----------
function cavity(c, path, w, h, { teeth = 13, tongue = true, low = false } = {}) {
  c.save(); path(); c.clip();
  const g = c.createLinearGradient(0, -8, 0, h);
  g.addColorStop(0, ink('#3c0c18')); g.addColorStop(1, ink('#7c2234'));
  c.fillStyle = g; c.fillRect(-w - 6, -20, w * 2 + 12, h + 40);
  if (tongue) {
    oval(c, 0, h * 1.02, w * .66, h * .46, ink('#e8697a')); oval(c, -w * .16, h * .82, w * .22, h * .09, ink('#ff9ba6', .8), -.12);
    brush(c, [[0, h * .72], [1, h * .82], [1, h * .9], [0, h]], 2.4, ink('#b8404f', .8));
  }
  if (teeth) {
    c.fillStyle = ink('#fffaf3'); c.beginPath(); c.moveTo(-w, -14); c.lineTo(w, -14); c.lineTo(w * .96, teeth * .3); c.quadraticCurveTo(0, teeth * 1.65, -w * .96, teeth * .3); c.closePath(); c.fill();
    c.strokeStyle = ink('#c9b3ae', .55); c.lineWidth = 1.2;
    for (const x of [-.52, -.26, 0, .26, .52]) { c.beginPath(); c.moveTo(w * x, -12); c.lineTo(w * x * .97, teeth * (1.0 - Math.abs(x) * .7)); c.stroke(); }
  }
  if (low) { c.fillStyle = ink('#f4e8e0'); c.beginPath(); c.ellipse(0, h * 1.12, w * .55, h * .22, 0, 0, 7); c.fill(); }
  c.restore();
}
function mouth(c, kind, sex) {
  const f = sex === 'f', line = ink('#5e1f2c'), corner = (x, y, s = 1) => brush(c, [[x - 1.5 * s, y - 5], [x + 2.5 * s, y - 2], [x + 2.5 * s, y + 2], [x - .5 * s, y + 5]], 3.2, ink('#6b2a30', .6));
  const under = (y, w, a = .30) => { glow(c, 0, y, w, 6.5, '#6b2028', a); }; // เงาใต้ริมฝีปากล่าง
  c.lineCap = c.lineJoin = 'round';
  // ริมฝีปากทาทับเส้นปากปิด: หยักบนและอิ่มล่าง · ชายจางกว่า
  const lips = (w, y, bend, a = f ? .62 : .26) => {
    c.fillStyle = ink(LIP, a); c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(-w * .45, y + bend * .35 - 7, -3, y + bend * .5 - 6.5); c.quadraticCurveTo(0, y + bend * .5 - 4, 3, y + bend * .5 - 6.5);
    c.quadraticCurveTo(w * .45, y + bend * .35 - 7, w, y); c.quadraticCurveTo(0, y + bend + 14, -w, y); c.closePath(); c.fill();
    if (f) oval(c, -w * .16, y + bend * .5 + 5.5, w * .22, 1.7, ink('#ffe3e0', .75), .06);
    under(y + bend * .5 + 14, w * .7, f ? .22 : .30);
  };
  const open = (w, h, options) => {
    const path = () => { c.beginPath(); c.moveTo(-w, -5); c.quadraticCurveTo(0, 7, w, -5); c.bezierCurveTo(w * .94, h * 1.18, -w * .94, h * 1.18, -w, -5); c.closePath(); };
    under(h + 8, w * .7); cavity(c, path, w, h, options);
    c.strokeStyle = ink(f ? LIP : '#a34a50'); c.lineWidth = f ? 5.5 : 4; path(); c.stroke();
    brush(c, [[-w - 1, -6], [-w * .4, 3], [w * .4, 3], [w + 1, -6]], 5.5, line, { start: .5, end: .5 });
    corner(-w - 4, -6, -1); corner(w + 4, -6);
  };
  const round = (w, h, y) => { const path = () => { c.beginPath(); c.ellipse(0, y, w, h, 0, 0, 7); }; under(y + h + 8, w * 1.1); cavity(c, path, w * 1.2, y + h * .92, { teeth: 0 }); c.strokeStyle = ink(f ? LIP : '#a34a50'); c.lineWidth = 5; path(); c.stroke(); c.strokeStyle = line; c.lineWidth = 2; path(); c.stroke(); };
  if (kind === 'smile') { lips(22, 3, 13); brush(c, [[-28, -1], [-13, 13], [13, 13], [28, -1]], 6, line, { start: .3, end: .3 }); corner(-31, -2, -1); corner(31, -2); }
  else if (kind === 'small') { lips(12, 3, 5); brush(c, [[-14, 2], [-6, 8], [6, 8], [14, 2]], 5.2, line, { start: .35, end: .35 }); }
  else if (kind === 'frown') { lips(19, 9, -7); brush(c, [[-23, 12], [-11, -2], [11, -2], [23, 12]], 6, line, { start: .3, end: .3 }); }
  else if (kind === 'smirk') { lips(20, 5, 7); brush(c, [[-22, 8], [-4, 15], [16, 11], [30, -7]], 6.4, line, { peak: .6, start: .3, end: .4 }); corner(33, -9); }
  else if (kind === 'grin') open(37, 27, { tongue: false, teeth: 14 });
  else if (kind === 'laugh') open(41, 46, { teeth: 13 });
  else if (kind === 'ouch') round(14, 17, 10);
  else if (kind === 'wow') round(19, 25, 14);
  else if (kind === 'grit') {
    const box = () => { c.beginPath(); c.roundRect(-30, -9, 60, 27, 11); };
    under(27, 24); c.save(); box(); c.clip(); c.fillStyle = ink('#fffaf3'); c.fillRect(-32, -12, 64, 34);
    c.strokeStyle = ink('#8d6a68', .75); c.lineWidth = 1.8; for (const x of [-20, -10, 0, 10, 20]) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 20); c.stroke(); }
    c.lineWidth = 2.6; c.beginPath(); c.moveTo(-30, 5); c.lineTo(30, 5); c.stroke(); c.restore();
    c.strokeStyle = line; c.lineWidth = 4.6; box(); c.stroke(); corner(-36, 3, -1); corner(36, 3);
  } else if (kind === 'tongue') {
    open(31, 20, { tongue: false, teeth: 11 });
    c.fillStyle = ink('#ee7181'); c.beginPath(); c.moveTo(-6, 7); c.bezierCurveTo(-8, 30, -6, 42, 7, 42); c.bezierCurveTo(21, 42, 22, 28, 20, 7); c.quadraticCurveTo(7, 12, -6, 7); c.fill();
    c.strokeStyle = ink('#a8384a'); c.lineWidth = 2.6; c.stroke(); brush(c, [[7, 14], [8, 20], [8, 26], [7, 32]], 2.8, ink('#b8404f', .8)); oval(c, 0, 31, 2.6, 5, ink('#ffc2c8', .9), .2);
  }
}

// ตัวละครไกล ๆ หน้าเหลือไม่กี่สิบพิกเซล เส้นบางกับตาขาวถูกเฉลี่ยจนตาซีดหาย
// ภาพย่อชั้นเล็กจึงวาดทับด้วยรูปง่าย เส้นหนา ตาเป็นก้อนเข้มมีประกายเดียว · bold 0 = ใกล้ 1 = ไกลสุด
function bolder(c, bold, draw) { draw(); if (bold) for (const d of [-1, 1]) { c.save(); c.translate(0, d * 5 * bold); draw(); c.restore(); } }
function farEye(c, side, kind, sex, tones, look, bold) {
  const h = (sex === 'f' ? 46 : 40) * (kind === 'half' ? .62 : kind === 'wide' ? 1.1 : 1), y = kind === 'half' ? 12 : 3, x = (-2 + look * 60 * side) * side;
  c.save(); c.scale(1.2, 1.2); c.globalAlpha = bold; oval(c, x, y, 38, h * 1.1, ink('#1d0d14')); glow(c, x, y + h * .56, 24, h * .40, tones[1], .55); oval(c, x - 11, y - h * .46, 9, 9, ink('#ffffff')); c.restore();
}

const cache = new Map();
export function faceTexture({ mood = 0, sex = 'm', brow = '#4a2c24', iris: tones = ['#5a3020', '#c07a40'], blink = false }) {
  const key = [mood, sex, brow, tones, blink].join();
  const old = cache.get(key);
  if (old) { cache.delete(key); cache.set(key, old); return old; } // เลื่อนมาเป็นตัวล่าสุด
  // วาดเต็มแค่สามชั้น ชั้นอื่นย่อจากชั้นก่อนหน้า ไม่งั้นเฟรมสะดุดตอนกะพริบครั้งแรก · ชั้น 128 กับ 64 เป็นรูปง่ายสำหรับมองไกล
  const levels = [];
  for (let size = SIZE; size >= 1; size /= 2) levels.push(size === SIZE || size === 128 || size === 64
    ? draw(size, { mood, sex, brow, tones, blink, bold: size === SIZE ? 0 : size === 128 ? .5 : 1 }) : half(levels.at(-1), size));
  const texture = new T.CanvasTexture(levels[0]);
  texture.mipmaps = levels; texture.generateMipmaps = false;
  texture.colorSpace = T.NoColorSpace; // สีในภาพเป็นเชิงเส้นอยู่แล้ว (ดู ink)
  texture.premultiplyAlpha = true; texture.anisotropy = 4;
  cache.set(key, texture);
  if (cache.size > KEEP) { const [first, gone] = cache.entries().next().value; cache.delete(first); gone.dispose(); }
  return texture;
}
function sheet(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}
function half(from, size) { const canvas = sheet(size), c = canvas.getContext('2d'); c.drawImage(from, 0, 0, size, size); return canvas; }
function draw(size, { mood, sex, brow, tones, blink, bold }) {
  const face = FACES[mood] ?? FACES[0];
  const canvas = sheet(size), c = canvas.getContext('2d');
  c.scale(size / UNIT, size / UNIT);
  const at = (x, y) => [UNIT / 2 + x * PX, UNIT - (y + .32) * PX]; // y เทียบกลางกะโหลก
  const put = (x, y, draw, turn = 0) => { c.save(); c.translate(...at(x, y)); c.rotate(turn); draw(); c.restore(); };
  const EX = .138, EY = -.060, frown = Math.abs(Math.min(0, face.brow ?? 0));
  if (face.blush) for (const s of [-1, 1]) put(s * .200, -.142, () => {
    glow(c, 0, 0, 46, 32, '#ff5468', .42);
    c.scale(s, 1); for (const x of [-15, -2, 11]) brush(c, [[x + 5, -9], [x + 2, -3], [x - 2, 4], [x - 5, 9]], 4.2, ink('#d63a52', .8), { start: .4, end: .4 });
  });
  put(0, -.118, () => { glow(c, 0, 0, 16, 6.5, '#6b2420', .30); }); // เงาใต้จมูก
  put(0, -.080, () => { glow(c, -5, 0, 8, 6, '#ffe2c4', .20); });
  if (frown > .2) for (const s of [-1, 1]) put(s * .020, .040, () => brush(c, [[0, -9], [-2 * s, -3], [-2 * s, 3], [1 * s, 9]], 3.6, ink('#5a2a28', .55)));
  for (const s of [-1, 1]) {
    let kind = (s > 0 && face.left) || face.eyes || 'open';
    if (blink && OPEN.has(kind)) kind = 'closed';
    put(s * EX, EY, () => (OPEN.has(kind) ? (eye(c, s, kind, sex, tones, face.look ?? 0), bold && farEye(c, s, kind, sex, tones, face.look ?? 0, bold)) : bolder(c, bold, () => eye(c, s, kind, sex, tones, 0))));
    const y = .078 + (face.lift ?? 0) + (s > 0 && face.left ? -.012 : 0) - frown * .05;
    put(s * (EX + .004 - frown * .03), y, () => bolder(c, bold * .5, () => brows(c, s, sex, brow, bold)), s * (face.brow ?? 0));
    if (face.tears) {
      put(s * (EX + .002), EY - .052, () => brush(c, [[-27, -2], [-12, 8], [14, 8], [28, -4]], 7, ink('#c8ecff', .85), { start: .3, end: .3 })); // น้ำตาคลอขอบล่าง
      put(s * (EX + .022), -.150, () => {
        const g = c.createLinearGradient(0, -18, 0, 16); g.addColorStop(0, ink('#dff5ff', .85)); g.addColorStop(1, ink('#5bb8ea'));
        c.fillStyle = g; c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(5, -8, 12, -2, 12, 6); c.arc(0, 6, 12, 0, Math.PI); c.bezierCurveTo(-12, -2, -5, -8, 0, -20); c.fill();
        c.strokeStyle = ink('#3a86b8', .7); c.lineWidth = 1.8; c.stroke(); oval(c, -4, 6, 3, 4.5, ink('#ffffff', .95));
      });
    }
  }
  put(0, -.186, () => bolder(c, bold * .7, () => mouth(c, face.mouth, sex)));
  return canvas;
}
