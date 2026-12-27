// การตั้งค่าที่ตามบัญชีไป: ธีม สีเน้น ความโปร่ง ระดับเสียง อาชีพและชุดสกิลในเกม
// แต่ละโมดูลยังเก็บค่าใน localStorage ของตัวเองเหมือนเดิม ไฟล์นี้แค่อ่าน/เขียนชุดเดียวกันตอนซิงก์
import { ACCENT_KEY, GLASS_KEY } from './appearance.js';
import { LANG_KEY } from './i18n.js';
import { SKILLS_KEY } from './duel-loadout.js';
import { VOLUME_KEY } from './volume.js';

const KEYS = ['listen-together:theme', ACCENT_KEY, GLASS_KEY, LANG_KEY, VOLUME_KEY, 'duel-class', SKILLS_KEY];
export const PREFS_EVENT = 'chok:prefs';

export function readPrefs(storage = localStorage) {
  try {
    return Object.fromEntries(KEYS.map(key => [key, storage.getItem(key)]).filter(([, value]) => value !== null));
  } catch {
    return {}; // โหมดส่วนตัว: ไม่มีค่าให้ซิงก์
  }
}

export function writePrefs(prefs, storage = localStorage) {
  const now = readPrefs(storage);
  const changed = Object.entries(prefs).filter(([key, value]) => now[key] !== value && KEYS.includes(key));
  if (!changed.length) return;
  try {
    for (const [key, value] of changed) storage.setItem(key, value);
  } catch {
    return; // เก็บไม่ได้ → ใช้ค่าเดิมของเครื่องต่อ
  }
  globalThis.dispatchEvent?.(new Event(PREFS_EVENT));
}
