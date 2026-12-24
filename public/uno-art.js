// ภาพไพ่ UNO: หน้าไพ่ หลังไพ่ และโลโก้ · วาดจากเส้นชุดเดียว บนโต๊ะ 3D กับบนจอจึงเป็นลายเดียวกัน
import * as THREE from 'three';

export const SUIT_NAME = { r: 'แดง', b: 'น้ำเงิน', g: 'เขียว', y: 'เหลือง' };
export const INK = { r: '#d9202c', b: '#0a63c4', g: '#23873a', y: '#f7cb16', '*': '#0b0a10' };
const MARKS = { S: '⊘', R: '⇄', '+': '+2', '*4': '+4', '*W': 'เลือกสี' };
export const label = (c) => MARKS[c] ?? MARKS[c[1]] ?? c[1];

export const CARD_W = 256, CARD_H = 368;
const BLACK = '#0b0a10';

// ---------- โลโก้ (ลอกเส้นจากภาพที่ Man ส่งมา ผืนภาพ 1999 x 1401) ----------
const LOGO_W = 1999, LOGO_H = 1401;
const LOGO = {
  red: 'M288 548C400 380 560 235 780 125C1030 -5 1330 -40 1580 57L1697 875C1540 1085 1400 1210 1180 1310C860 1435 560 1420 387 1321Z',
  body: 'M31 717L108 638L280 575L416 940C440 1000 485 1031 528 1031C555 1031 562 1015 562 1002C562 975 555 950 550 940L412 575L491 495L809 379L1027 520L971 367L1048 288L1217 225L1258 333C1300 260 1370 190 1455 133C1510 100 1570 84 1627 84C1820 84 1972 260 1972 456C1972 520 1955 575 1928 625C1870 730 1800 800 1720 835C1620 880 1530 875 1451 848L1460 873L1381 951L1241 1002L1009 849L1071 1018L993 1095L823 1159L790 1071C760 1120 720 1155 682 1192C610 1265 510 1295 425 1295C310 1295 220 1220 165 1075ZM1480 385C1490 350 1520 338 1545 338C1640 338 1710 460 1710 535C1710 590 1680 607 1645 607C1625 607 1605 602 1582 593C1520 560 1480 470 1480 410Z',
  shine: 'M194 868L133 931L168 1022L228 961ZM241 992L180 1053L193 1088L255 1026ZM498 518L438 580L472 672L533 610ZM544 641L483 703L496 738L557 676ZM1056 309L996 371L1030 463L1091 401ZM1102 432L1041 494L1054 529L1115 467ZM1710 290Q1745 318 1765 363L1703 423Q1682 380 1648 351ZM1776 393L1786 431L1728 490L1717 453Z',
  letters: 'M158 661L257 625L378 945C405 1015 450 1069 525 1069C610 1069 677 1000 677 925C677 900 672 875 664 852L540 519L638 483L762 812C780 860 788 900 788 942C788 1050 720 1118 620 1158C580 1172 540 1179 507 1179C400 1179 325 1110 275 985ZM710 456L803 421L1245 709L1098 310L1194 274L1410 851L1325 882L868 579L1023 995L925 1031ZM1627 122C1800 122 1936 290 1936 458C1936 630 1820 751 1643 751C1460 751 1336 580 1336 415C1336 240 1460 122 1627 122ZM1622 221C1520 225 1441 300 1441 410C1441 520 1520 645 1643 645C1760 645 1826 560 1826 462C1826 350 1740 221 1622 221Z',
};
export function drawLogo(pen, x, y, width) {
  const k = width / LOGO_W;
  pen.save();
  pen.translate(x - width / 2, y - LOGO_H * k / 2);
  pen.scale(k, k);
  pen.lineJoin = 'round';
  const body = new Path2D(LOGO.body), letters = new Path2D(LOGO.letters);
  pen.fillStyle = '#ed1c24';
  pen.fill(new Path2D(LOGO.red));
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = 58;
  pen.stroke(body);
  pen.fillStyle = '#000000';
  pen.fill(body, 'evenodd');
  pen.fillStyle = '#58585b';
  pen.fill(new Path2D(LOGO.shine));
  pen.lineJoin = 'miter';
  pen.lineWidth = 34;
  pen.stroke(letters);
  pen.fillStyle = '#f9dc2a';
  pen.fill(letters, 'evenodd');
  pen.restore();
}

function sheet(w, h, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'));
  return c;
}
function once(make) {
  let value;
  return () => value ??= make();
}

// หลังไพ่: พื้นดำล้วน มุมเหลี่ยม โลโก้เต็มใบ (Man 12-24)
export const backSheet = once(() => sheet(CARD_W, CARD_H, (pen) => {
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, CARD_W, CARD_H);
  pen.fillStyle = BLACK;
  pen.fillRect(7, 7, CARD_W - 14, CARD_H - 14);
  pen.translate(CARD_W / 2, CARD_H / 2);
  pen.rotate(-0.42); // ตั้งโลโก้ตามแนวยาวของใบ จึงใหญ่ได้เกือบเต็มไพ่
  drawLogo(pen, 0, 0, 262);
}));
export const logoSheet = once(() => sheet(1024, 718, (pen) => drawLogo(pen, 512, 359, 1010)));

// ---------- หน้าไพ่ ----------
function symbol(pen, card, size, color) {
  const kind = card[1];
  pen.save();
  pen.scale(size / 100, size / 100);
  pen.lineJoin = 'round';
  const both = (path, width) => { // ขอบดำก่อนแล้วทับด้วยสี ให้อ่านออกบนทุกพื้น
    pen.lineCap = 'butt';
    pen.strokeStyle = '#000000';
    pen.lineWidth = width + 12;
    pen.stroke(path);
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke(path);
  };
  if (kind === 'S') {
    const ring = new Path2D();
    ring.arc(0, 0, 38, 0, Math.PI * 2);
    ring.moveTo(-26, 26);
    ring.lineTo(26, -26);
    both(ring, 14);
  } else if (kind === 'R') {
    for (const turn of [0, Math.PI]) {
      pen.save();
      pen.rotate(turn - 0.7);
      const arrow = new Path2D('M-34 -4V-14A8 8 0 0 1 -26 -22H12V-40L44 -13L12 14V-4Z');
      pen.strokeStyle = '#000000';
      pen.lineWidth = 12;
      pen.stroke(arrow);
      pen.fillStyle = color;
      pen.fill(arrow);
      pen.restore();
    }
  } else {
    const text = label(card);
    pen.font = `italic 900 ${text.length > 1 ? 88 : 116}px Arial, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.strokeStyle = '#000000';
    pen.lineWidth = 14;
    pen.strokeText(text, -4, 6);
    pen.fillStyle = color;
    pen.fillText(text, -4, 6);
  }
  pen.restore();
}
function wheel(pen, rx, ry) {
  ['r', 'b', 'g', 'y'].forEach((suit, i) => {
    pen.fillStyle = INK[suit];
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.ellipse(0, 0, rx, ry, 0, (i + 2) * Math.PI / 2, (i + 3) * Math.PI / 2);
    pen.fill();
  });
}

const faces = new Map();
// suit = สีที่ใช้อยู่ตอนนี้ · ไพ่ดำที่เลือกสีแล้วจะล้อมกรอบด้วยสีนั้น
export function cardSheet(card, suit = card?.[0]) {
  if (!card) return backSheet();
  const key = card + ':' + suit;
  if (faces.has(key)) return faces.get(key);
  const wild = card[0] === '*', chosen = wild && suit !== '*' ? INK[suit] : null;
  const made = sheet(CARD_W, CARD_H, (pen) => {
    pen.fillStyle = '#ffffff';
    pen.fillRect(0, 0, CARD_W, CARD_H);
    pen.fillStyle = BLACK;
    pen.fillRect(7, 7, CARD_W - 14, CARD_H - 14);
    pen.fillStyle = chosen ?? INK[card[0]];
    pen.fillRect(20, 20, CARD_W - 40, CARD_H - 40);
    if (chosen) {
      pen.fillStyle = BLACK;
      pen.fillRect(38, 38, CARD_W - 76, CARD_H - 76);
    }
    pen.save();
    pen.translate(CARD_W / 2, CARD_H / 2);
    pen.save();
    pen.rotate(0.5);
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.ellipse(0, 0, 88, 146, 0, 0, Math.PI * 2);
    pen.fill();
    if (wild) wheel(pen, 80, 138);
    pen.restore();
    if (card !== '*W') symbol(pen, card, wild ? 118 : 128, wild ? '#ffffff' : INK[card[0]]);
    pen.restore();
    for (const turn of [0, Math.PI]) {
      pen.save();
      pen.translate(CARD_W / 2, CARD_H / 2);
      pen.rotate(turn);
      pen.translate(-CARD_W / 2 + 54, -CARD_H / 2 + 56);
      if (card === '*W') wheel(pen, 17, 24);
      else symbol(pen, card, 46, '#ffffff');
      pen.restore();
    }
  });
  faces.set(key, made);
  return made;
}

export function texture(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export const backTexture = once(() => texture(backSheet()));
export const urlOf = (canvas) => canvas.dataset.src ??= canvas.toDataURL();
