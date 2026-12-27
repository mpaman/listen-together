// "ฟังล่าสุด": จดเมื่อฟังจริง ไม่ใช่ตอนเพลงเริ่ม ไม่งั้นกดข้ามรัว ๆ แล้วเพลงที่ยังไม่ได้ฟังไปกองอยู่ในนั้น
// plays = จำนวนครั้งที่เริ่มเล่น (รวมที่ข้าม) · skips = ครั้งที่ข้ามก่อนฟังถึงเกณฑ์ · ใช้เดารสนิยมทั้งคู่
import { uniqueSongs } from './library-sync.js';

export const HEARD_SEC = 30;
const HISTORY_MAX = 500;

export const track = ({ videoId, title, channel, sec }) => ({ videoId, title, channel, ...(sec && { sec }) });

export const wasHeard = (song) => (song.plays ?? 1) > (song.skips ?? 0);
export const heardOnly = (history) => history.filter(wasHeard);

const countStart = (song, before) => ({
  ...track(song),
  plays: (before ? before.plays ?? 1 : 0) + 1,
  ...(before?.skips && { skips: before.skips }),
});
const find = (history, song) => history.find((x) => x.videoId === song.videoId);

export function addHeard(history, song, at) {
  return uniqueSongs([{ ...countStart(song, find(history, song)), at }, ...history]).slice(0, HISTORY_MAX);
}

// เคยฟังมาก่อนแล้วรอบนี้ข้าม = อยู่ที่เดิม ไม่ขึ้นบนสุด · ไม่เคยฟังเลย = จดไว้ใช้เดารสนิยม แต่ wasHeard กันไม่ให้โชว์
export function addSkip(history, song, at) {
  const before = find(history, song);
  const skipped = { ...countStart(song, before), at: before?.at ?? at, skips: (before?.skips ?? 0) + 1 };
  if (before) return history.map((x) => (x === before ? skipped : x));
  return [skipped, ...history].slice(0, HISTORY_MAX);
}

// ไฟล์จาก YouTube Music มีประวัติทั้งหมดทุกครั้งที่ขอ จึงใช้จำนวนครั้งที่มากกว่าแทนการบวก นำเข้าซ้ำแล้วยอดไม่บวม
export function addImported(history, songs) {
  const merged = new Map(history.map((song) => [song.videoId, song]));
  for (const song of songs) {
    const before = merged.get(song.videoId);
    merged.set(song.videoId, before
      ? { ...before, at: Math.max(before.at ?? 0, song.at), plays: Math.max(before.plays ?? 1, song.plays) } : song);
  }
  return [...merged.values()].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, HISTORY_MAX);
}
