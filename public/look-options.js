import { chosenGear, FASHION_SLOTS, GEAR_SLOTS, GEAR_COLOR_KEYS } from './gear-slots.js';
import { FASHION_NAMES, FASHION_START, GLASSES_NAMES, MOOD_NAMES } from './lounge-fashion-tones.js';
import { BODY_COLORS } from './lounge-avatar.js';
import { CLASSES } from './lounge-model.js';
import { colorway, swatchTones } from './lounge-palette.js';
import { canEquipWings, WARDROBE_WINGS } from './wing-options.js';

export const COLOR_NAMES = ['สีเดิม', 'แดง', 'ฟ้า', 'เขียว', 'เหลืองทอง', 'ม่วงชมพู', 'ฟ้าอ่อน', 'ส้ม', 'เทา', 'เขียวเข้ม', 'ม่วงเข้ม'];
export const colorSwatch = index => index ? '#' + BODY_COLORS[index - 1].toString(16).padStart(6, '0') : null;
// แต่ละสีคือโครงสีทั้งชุด ปุ่มจึงโชว์สามสีที่จะได้จริงของชิ้นและอาชีพนั้น ไม่ใช่สีเดียวทาทับ
const KIND = { setColor: 'armor', cls: 'armor', casual: 'armor' };
const styleOf = (look, key) => { // -1 = ถอดออก
  if (key === 'cls') return look.cls ?? 0;
  if (key === 'casual') return FASHION_START - 1 + chosenGear(look, key);
  return look[key] ? look[key] - 2 : look.cls ?? 0;
};
export function colorPreview(option, look, index) {
  if (!index) return null;
  const id = option.key === 'wing' ? 0 : styleOf(look, option.key);
  const tones = swatchTones(KIND[option.key] ?? option.key, id, index) ?? swatchTones('armor', 0, index);
  const [a, b, c] = tones.map(hex => '#' + hex.toString(16).padStart(6, '0'));
  return `linear-gradient(135deg, ${a} 0 46%, ${b} 46% 76%, ${c} 76%)`;
}
export function colorTitle(option, look, index) {
  const base = COLOR_NAMES[index];
  if (!index || !base) return base ?? null;
  if (option.key === 'wing' || option.key === 'mantle') return base;
  const id = styleOf(look, option.key);
  const way = option.key === 'helm' && id === 3 ? null : colorway(id, index, option.key);
  return way ? `${way.name} (${base})` : base;
}
const classNames = CLASSES.map(c => c.name);
const tabLabels = { helm: 'หมวก', armor: 'เสื้อ', arms: 'แขน', legs: 'ขาและเท้า', mantle: 'ผ้าคลุม' };
const labels = { ...tabLabels, arms: 'ปลอกแขนและถุงมือ', legs: 'กางเกงและรองเท้า' };

export const GEAR_OPTIONS = GEAR_SLOTS.map(key => ({
  key, label: labels[key], tab: tabLabels[key], names: ['ตามชุด', 'ถอดออก', ...classNames, ...(FASHION_SLOTS.includes(key) ? FASHION_NAMES : [])],
  color: GEAR_COLOR_KEYS[key], hideColorAt: 1, showBack: key === 'mantle',
}));
export const EDITOR_OPTIONS = [
  { key: 'cls', label: 'ชุดเต็ม', color: 'setColor', names: classNames },
  { key: 'casual', label: 'ชุดลำลอง', color: 'topColor', names: ['ไม่ใส่', ...FASHION_NAMES], hideColorAt: 0 },
  { key: 'mood', label: 'สีหน้า', names: MOOD_NAMES },
  { key: 'glasses', label: 'แว่น', names: GLASSES_NAMES },
  ...GEAR_OPTIONS,
  ...(canEquipWings() ? [{
    key: 'wing', label: 'ปีก', names: ['ไม่สวม', ...WARDROBE_WINGS.map(wing => wing.name)],
    color: 'wingColor', hideColorAt: 0, showBack: true,
  }] : []),
];
