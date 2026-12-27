import { createRoomState, MAX_QUEUE, reduce } from './room.js';
import { sanitizeAction } from './validate.js';

// รหัสห้องปกติใช้ : ไม่ได้ จึงไม่มีใครเข้าด้วยลิงก์ได้
export const soloRoom = id => id.startsWith(':solo:');
const cleanSong = item => sanitizeAction({ type: 'add', item }, 'ฉัน')?.item;
// เพลงที่ระบบเติมต้องยังเป็นของระบบหลังรีเฟรช ไม่งั้น "เปลี่ยนชุด" กับ "เล่นเพลงนี้เลย" จะไม่กล้าเอาออก
const restoreSong = raw => {
  const song = cleanSong(raw);
  if (!song || raw.auto !== true) return song;
  return { ...song, auto: true, ...((raw.why === 'new' || raw.why === 'known') && { why: raw.why }) };
};

export const SOLO_ACTIONS = new Set(['replace', 'playNext', 'playNow', 'reroll', 'shuffle', 'drift', 'swap']);
export const KEEP_PLAYED = 10; // เหลือไว้ให้ปุ่มย้อนเพลง ที่เก่ากว่านี้ดูได้ใน "ฟังล่าสุด"
export const SOLO_AHEAD = 4; // เพลงรอเล่นเหลือน้อยกว่านี้ค่อยเติม จะได้เห็นเพลงถัดไปเสมอ

export function restoreSolo(raw, now, version = 0) {
  const state = createRoomState(now);
  const items = Array.isArray(raw?.queue) ? raw.queue.slice(0, MAX_QUEUE) : [];
  const songs = new Map();
  for (const song of items.map(restoreSong)) {
    if (song && !songs.has(song.videoId)) songs.set(song.videoId, song);
  }
  state.queue = [...songs.values()];
  // หาเพลงที่เล่นค้างด้วยรหัสคลิป เพราะตัดเพลงซ้ำออกแล้วลำดับเลื่อน
  state.currentId = (songs.get(items[raw?.index]?.videoId) ?? state.queue[0])?.id ?? null;
  state.position = sanitizeAction({ type: 'seek', position: raw?.position }, '')?.position ?? 0;
  state.whenEmpty = sanitizeAction({ type: 'mode', mode: raw?.mode }, '')?.mode ?? 'similar';
  state.shuffle = raw?.shuffle === true;
  state.isPlaying = Boolean(state.currentId && raw?.playing === true);
  state.version = version;
  return trimPlayed(state);
}

const indexOfCurrent = state => state.queue.findIndex(x => x.id === state.currentId);
export const upcoming = state => state.queue.slice(indexOfCurrent(state) + 1);

// เพลงที่เล่นแล้วไปอยู่ใน "ฟังล่าสุด" แทนการกองอยู่ในคิว · โหมดวนคิวต้องเก็บครบ ไม่งั้นไม่มีอะไรให้วน
function trimPlayed(state) {
  const drop = indexOfCurrent(state) - KEEP_PLAYED;
  return state.whenEmpty === 'loop' || drop <= 0 ? state : { ...state, queue: state.queue.slice(drop) };
}

// เพลงที่คนเลือกเองมาก่อนเพลงที่ระบบเติมเสมอ (แบบ YouTube Music) ไม่งั้นกดเพิ่มแล้วต้องรอผ่านเพลงแนะนำทั้งชุด
function chosenFirst(state) {
  const next = upcoming(state);
  const sorted = [...next.filter(x => !x.auto), ...next.filter(x => x.auto)];
  if (sorted.every((x, i) => x === next[i])) return state;
  return { ...state, queue: [...state.queue.slice(0, indexOfCurrent(state) + 1), ...sorted] };
}

const withoutAuto = state => {
  const keep = new Set(upcoming(state).filter(x => x.auto).map(x => x.id));
  return keep.size ? { ...state, queue: state.queue.filter(x => !keep.has(x.id)) } : state;
};

function playNext(state, item, now) {
  const existing = upcoming(state).find(x => x.videoId === item.videoId);
  const next = existing ? state : reduce(state, { type: 'add', item }, now);
  if (!state.currentId || (!existing && next === state)) return next;
  return reduce(next, { type: 'move', id: (existing ?? item).id, to: indexOfCurrent(next) + 1 }, now);
}

// เปลี่ยนเพลงนี้เป็นอีกคลิปของเพลงเดียวกัน (เสียงล้วน → MV) โดยไม่แตะเพลงอื่นในคิว
function swap(state, item, now) {
  const at = indexOfCurrent(state);
  if (at < 0 || state.queue[at].videoId === item.videoId) return state;
  const queue = state.queue.filter((x, i) => i <= at || x.videoId !== item.videoId).with(at, item);
  return { ...state, queue, currentId: item.id, isPlaying: true, position: 0, refTime: now, finished: false };
}

// เลือกเพลงใหม่เอง = เปลี่ยนอารมณ์ → ทิ้งชุดที่ระบบเติมไว้ แล้วให้หาใหม่จากเพลงนี้
function playNow(state, item, now) {
  if (state.queue.some(x => x.id === state.currentId && x.videoId === item.videoId)) return state;
  const ready = playNext(withoutAuto(state), item, now);
  const target = upcoming(ready)[0];
  return state.currentId && target?.videoId === item.videoId ? reduce(ready, { type: 'jump', id: target.id }, now) : ready;
}

const playable = items => items.filter(x => !x.blocked);
const anyOf = (items, rand) => items[Math.floor(rand() * items.length)];

// สุ่มเปิดอยู่: หยิบเพลงไหนก็ได้ที่รออยู่มาเล่น คิวที่เห็นคงลำดับเดิม
function randomNext(state, now, rand) {
  const waiting = playable(upcoming(state));
  if (waiting.length) return reduce(state, { type: 'jump', id: anyOf(waiting, rand).id }, now);
  const others = playable(state.queue).filter(x => x.id !== state.currentId);
  if (state.whenEmpty !== 'loop' || !others.length) return reduce(state, { type: 'next' }, now);
  // วนรอบใหม่: เพลงที่สุ่มได้ขึ้นหัวคิว ที่เหลือจึงนับเป็นเพลงรอเล่นครบทุกเพลง
  const first = anyOf(others, rand);
  const queue = [first, ...state.queue.filter(x => x !== first)];
  return reduce({ ...state, queue }, { type: 'jump', id: first.id }, now);
}

// เพลงเปลี่ยนเองหรือกดถัดไป · คืน null เมื่อ action นี้ไม่ได้ขอเพลงถัดไป
function shuffledStep(state, action, now, rand) {
  if (!state.shuffle || state.currentId === null) return null;
  if (action.type === 'next' || (action.type === 'ended' && action.id === state.currentId)) return randomNext(state, now, rand);
  if (action.type !== 'blocked' || action.id !== state.currentId) return null;
  return randomNext({ ...state, queue: reduce(state, action, now).queue }, now, rand);
}

// ไม่มีใครให้ฟังพร้อม ตัวเล่นจึงเป็นความจริง: โหลดช้าหรือติดโฆษณาก็เลื่อนเวลาของห้องตาม แทนการกรอเพลง
function drift(state, action, now) {
  const clean = sanitizeAction({ type: 'seek', position: action.position }, '');
  return clean && action.id === state.currentId ? { ...state, position: clean.position, refTime: now } : state;
}

function apply(state, action, now, rand) {
  if (action.type === 'reroll') return withoutAuto(state);
  if (action.type === 'shuffle') return state.shuffle === (action.on !== false) ? state : { ...state, shuffle: action.on !== false };
  if (action.type === 'drift') return drift(state, action, now);
  if (action.type === 'playNext' || action.type === 'playNow' || action.type === 'swap') {
    const item = cleanSong(action.item);
    if (!item) return state;
    if (action.type === 'swap') return swap(state, item, now);
    return action.type === 'playNow' ? playNow(state, item, now) : playNext(state, item, now);
  }
  const next = shuffledStep(state, action, now, rand) ?? reduce(state, action, now);
  return action.type === 'add' || action.type === 'addMany' ? chosenFirst(next) : next;
}

/** reducer ของห้องฟังคนเดียว · ไม่มีผล = คืน object เดิม เหมือน reduce ของห้องปกติ */
export function soloAction(state, action, now, rand = Math.random) {
  // เปิดสุ่มไว้แล้วกดเล่นทั้งรายการ ปุ่มสุ่มต้องไม่ดับเอง
  if (action.type === 'replace') return restoreSolo({ ...action, shuffle: action.shuffle ?? state.shuffle }, now, state.version + 1);
  const next = apply(state, action, now, rand);
  return next === state ? state : { ...trimPlayed(next), version: state.version + 1 };
}

export const needsMix = state => state.currentId !== null && state.whenEmpty === 'similar'
  && upcoming(state).filter(x => !x.blocked).length < SOLO_AHEAD;
