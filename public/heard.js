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
