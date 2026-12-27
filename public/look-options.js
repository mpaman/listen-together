// ชื่อปุ่มใช้ตอนชี้เมาส์และอ่านออกเสียง ส่วนภาพสร้างล่วงหน้าจากโมเดลในเกม
import { FITS, GLASSES, HAIR_COLORS, HAIRS, MOODS, SEXES, SKINS, WING_COLORS } from './people-catalog.js';
import { canEquipWings, WARDROBE_WINGS } from './wing-options.js';

const namesOf = (list) => list.map((item) => item.name);
const hexesOf = (list) => list.map((item) => item.hex);
const palette = (key, label, list) => ({ key, label, names: namesOf(list), swatches: hexesOf(list) });

export const EDITOR_OPTIONS = [
  { key: 'fit', label: 'ชุด', names: namesOf(FITS), groups: FITS.map((fit) => fit.group) },
  { key: 'sex', label: 'เพศ', names: namesOf(SEXES) },
  { key: 'hair', label: 'ผม', names: namesOf(HAIRS), color: palette('hairColor', 'สีผม', HAIR_COLORS) },
  palette('skin', 'สีผิว', SKINS),
  { key: 'mood', label: 'สีหน้า', names: MOODS },
  { key: 'glasses', label: 'แว่น', names: GLASSES },
  ...(canEquipWings() ? [{
    key: 'wing', label: 'ปีก', names: ['ไม่สวม', ...namesOf(WARDROBE_WINGS)],
    color: palette('wingColor', 'สีปีก', WING_COLORS), hideColorAt: 0, showBack: true,
  }] : []),
];

export function choiceImage(key, index, sex = 0) {
  const suffix = key === 'fit' ? FITS[index].id + '-' + SEXES[sex].id : index;
  return '/img/wardrobe/' + key + '-' + suffix + '.webp';
}

export const chosen = (look, key) => look[key] ?? 0;
export const pick = (look, key, index) => ({ ...look, [key]: index });
