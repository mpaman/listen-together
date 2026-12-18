// การตั้งค่าที่ตามบัญชีไป: ธีม ระดับเสียง อาชีพในเกม
// แต่ละโมดูลยังเก็บค่าใน localStorage ของตัวเองเหมือนเดิม ไฟล์นี้แค่อ่าน/เขียนชุดเดียวกันตอนซิงก์
import { VOLUME_KEY } from './volume.js';

const KEYS = ['listen-together:theme', VOLUME_KEY, 'duel-class'];
const SEASON_KEY = /^listen-together:season:[\w-]{1,30}:\d{13}$/;
export const PREFS_EVENT = 'chok:prefs';

export function readPrefs(storage = localStorage) {
  try {
    const keys = [...KEYS, ...Object.keys(storage).filter(key => SEASON_KEY.test(key))];
    return Object.fromEntries(keys.map(key => [key, storage.getItem(key)]).filter(([, value]) => value !== null));
  } catch {
    return {}; // โหมดส่วนตัว: ไม่มีค่าให้ซิงก์
  }
}

export function writePrefs(prefs, storage = localStorage) {
  const now = readPrefs(storage);
  const changed = Object.entries(prefs).filter(([key, value]) => now[key] !== value && (KEYS.includes(key) || SEASON_KEY.test(key)));
  if (!changed.length) return;
  try {
    for (const [key, value] of changed) storage.setItem(key, value);
  } catch {
    return; // เก็บไม่ได้ → ใช้ค่าเดิมของเครื่องต่อ
  }
  globalThis.dispatchEvent?.(new Event(PREFS_EVENT));
}
