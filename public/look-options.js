import { GEAR_SLOTS, GEAR_COLOR_KEYS } from './gear-slots.js';
import { BODY_COLORS } from './lounge-avatar.js';
import { CLASSES } from './lounge-model.js';
import { canEquipWings, WARDROBE_WINGS } from './wing-options.js';

export const COLOR_NAMES = ['สีเดิม', 'แดง', 'ฟ้า', 'เขียว', 'เหลืองทอง', 'ม่วงชมพู', 'ฟ้าอ่อน', 'ส้ม', 'เทา', 'เขียวเข้ม', 'ม่วงเข้ม'];
export const colorSwatch = index => index ? '#' + BODY_COLORS[index - 1].toString(16).padStart(6, '0') : null;
const classNames = CLASSES.map(c => c.name);
const tabLabels = { helm: 'หมวก', armor: 'เสื้อเกราะ', arms: 'แขน', legs: 'ขาและเท้า', mantle: 'ผ้าคลุม' };
const labels = { ...tabLabels, arms: 'ปลอกแขนและถุงมือ', legs: 'กางเกงและรองเท้า' };

export const GEAR_OPTIONS = GEAR_SLOTS.map(key => ({
  key, label: labels[key], tab: tabLabels[key], names: ['ตามชุด', 'ถอดออก', ...classNames],
  color: GEAR_COLOR_KEYS[key], hideColorAt: 1, showBack: key === 'mantle',
}));
export const EDITOR_OPTIONS = [
  { key: 'cls', label: 'ชุดเต็ม', color: 'setColor', names: classNames },
  ...GEAR_OPTIONS,
  ...(canEquipWings() ? [{
    key: 'wing', label: 'ปีก', names: ['ไม่สวม', ...WARDROBE_WINGS.map(wing => wing.name)],
    color: 'wingColor', hideColorAt: 0, showBack: true,
  }] : []),
];
