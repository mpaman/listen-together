import { FASHION_NAMES, FASHION_START, GLASSES_NAMES, MOOD_NAMES } from './lounge-fashion-tones.js';

export const GEAR_SLOTS = ['helm', 'armor', 'arms', 'legs', 'mantle'];
export const GEAR_COLOR_STEPS = 11;
export const GEAR_COLOR_KEYS = { helm: 'helmColor', armor: 'body', arms: 'armsColor', legs: 'legsColor', mantle: 'outfit' };
export const OUTFIT_COLORS = Object.values(GEAR_COLOR_KEYS);
export const WARDROBE_COLOR_KEYS = [...OUTFIT_COLORS, 'wingColor'];

// ค่าในช่อง: 0 = ตามชุดอาชีพ · 1 = ถอดออก · 2 ขึ้นไป = ชุดที่ (ค่า - 2)
const BARE = 1;
export const FASHION_SLOTS = ['armor', 'arms', 'legs']; // หมวกและผ้าคลุมมีเฉพาะชุดอาชีพ
const TOP_COLORS = ['body', 'armsColor'];
export const gearCount = slot => FASHION_START + 2 + (FASHION_SLOTS.includes(slot) ? FASHION_NAMES.length : 0);
export const FACE_PARTS = { mood: MOOD_NAMES.length, glasses: GLASSES_NAMES.length };
export const hidesFace = helm => [0, 2, 4].includes(helm); // หมวกปิดหน้าทั้งใบ
const helmOf = look => (look.helm ? look.helm - 2 : look.cls ?? 0);

// ชุดลำลองทั้งตัวไม่มีช่องของตัวเอง อ่านจากสามช่องที่ใส่ตรงกัน
export function chosenGear(look, key) {
  if (key !== 'casual') return look[key] ?? 0;
  const style = look.armor ?? 0;
  const first = FASHION_START + 2;
  return style >= first && FASHION_SLOTS.every(slot => look[slot] === style) ? style - first + 1 : 0;
}

export function chosenColor(look, key) {
  if (key === 'topColor') return (look.body ?? 0) === (look.armsColor ?? 0) ? look.body ?? 0 : null;
  if (key !== 'setColor') return look[key] ?? 0;
  const color = look[OUTFIT_COLORS[0]] ?? 0;
  return OUTFIT_COLORS.every(slot => (look[slot] ?? 0) === color) ? color : null;
}

export function pickGear(look, key, index) {
  if (key === 'setColor') return { ...look, ...Object.fromEntries(OUTFIT_COLORS.map(slot => [slot, index])) };
  if (key === 'topColor') return { ...look, ...Object.fromEntries(TOP_COLORS.map(slot => [slot, index])) };
  if (key === 'casual') return pickCasual(look, index);
  const next = { ...look, [key]: index };
  if (key in FACE_PARTS && index && hidesFace(helmOf(look))) next.helm = BARE; // หมวกปิดหน้าอยู่ เลือกแล้วจะไม่เห็นอะไรเปลี่ยน
  if (key === 'cls') {
    for (const slot of GEAR_SLOTS) delete next[slot];
    for (const color of OUTFIT_COLORS) delete next[color];
    next.body = next.outfit = 0;
  }
  if (key === 'helm' || key === 'cls') next.hat = 0;
  if (key === 'mantle' || key === 'cls') next.back = 0;
  return next;
}

function pickCasual(look, index) {
  const next = { ...look, hat: 0, back: 0, body: 0, outfit: 0 };
  for (const slot of [...FASHION_SLOTS, 'helm', 'mantle', 'armsColor', 'legsColor']) delete next[slot];
  if (!index) return next;
  for (const slot of FASHION_SLOTS) next[slot] = FASHION_START + 1 + index;
  next.helm = next.mantle = BARE;
  return next;
}
