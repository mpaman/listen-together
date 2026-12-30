// กฎของคิวตอนฟังคนเดียว · server ใช้ตัดสิน หน้าเว็บใช้คิดผลล่วงหน้า (instant.js) จึงต้องเป็นชุดเดียวกัน
// เพลงที่รับเข้ามาต้องผ่านการตรวจแล้ว (server/solo.js)
import { MAX_QUEUE, reduce } from './queue-rules.js';

export const KEEP_PLAYED = 10; // เหลือไว้ให้ปุ่มย้อนเพลง ที่เก่ากว่านี้ดูได้ใน "ฟังล่าสุด"
export const SOLO_AHEAD = 4; // เพลงรอเล่นเหลือน้อยกว่านี้ค่อยเติม จะได้เห็นเพลงถัดไปเสมอ

const indexOfCurrent = state => state.queue.findIndex(x => x.id === state.currentId);
export const upcoming = state => state.queue.slice(indexOfCurrent(state) + 1);

// เพลงที่เล่นแล้วไปอยู่ใน "ฟังล่าสุด" แทนการกองอยู่ในคิว · โหมดวนคิวต้องเก็บครบ ไม่งั้นไม่มีอะไรให้วน
export function trimPlayed(state) {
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

// เริ่มคิวใหม่ทั้งชุด · เพลงซ้ำตัดออกก่อน จึงหาเพลงแรกด้วยรหัสคลิป ไม่ใช่ลำดับที่เลื่อนไปแล้ว
export function startList(blank, { songs, videoId, position = 0, mode = 'similar', shuffle = false, playing = false }) {
  const queue = songs.filter((x, i) => songs.findIndex(y => y.videoId === x.videoId) === i);
  const current = queue.find(x => x.videoId === videoId) ?? queue[0];
  return trimPlayed({
    ...blank, queue, currentId: current?.id ?? null, position, whenEmpty: mode, shuffle, isPlaying: Boolean(current && playing),
  });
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
// หน้าเว็บสุ่มไว้แล้วบอกมาว่าได้เพลงไหน (pick) ใช้ตามนั้น ไม่งั้นเพลงที่เปลี่ยนให้ทันทีจะโดนสลับเป็นอีกเพลง
const choose = (items, rand, pick) => items.find(x => x.id === pick) ?? items[Math.floor(rand() * items.length)];

// สุ่มเปิดอยู่: หยิบเพลงไหนก็ได้ที่รออยู่มาเล่น คิวที่เห็นคงลำดับเดิม
function randomNext(state, now, rand, pick) {
  const waiting = playable(upcoming(state));
  if (waiting.length) return reduce(state, { type: 'jump', id: choose(waiting, rand, pick).id }, now);
  const others = playable(state.queue).filter(x => x.id !== state.currentId);
  if (state.whenEmpty !== 'loop' || !others.length) return reduce(state, { type: 'next' }, now);
  // วนรอบใหม่: เพลงที่สุ่มได้ขึ้นหัวคิว ที่เหลือจึงนับเป็นเพลงรอเล่นครบทุกเพลง
  const first = choose(others, rand, pick);
  const queue = [first, ...state.queue.filter(x => x !== first)];
  return reduce({ ...state, queue }, { type: 'jump', id: first.id }, now);
}

// เพลงเปลี่ยนเองหรือกดถัดไป · คืน null เมื่อ action นี้ไม่ได้ขอเพลงถัดไป
function shuffledStep(state, action, now, rand) {
  if (!state.shuffle || state.currentId === null) return null;
  if (action.type === 'next' || (action.type === 'ended' && action.id === state.currentId)) return randomNext(state, now, rand, action.pick);
  if (action.type !== 'blocked' || action.id !== state.currentId) return null;
  return randomNext({ ...state, queue: reduce(state, action, now).queue }, now, rand);
}

function apply(state, action, now, rand) {
  switch (action.type) {
    case 'reroll':
      return withoutAuto(state);
    case 'shuffle':
      return state.shuffle === (action.on !== false) ? state : { ...state, shuffle: action.on !== false };
    case 'playNow':
      return playNow(state, action.item, now);
    case 'playNext':
      return playNext(state, action.item, now);
    case 'swap':
      return swap(state, action.item, now);
    default: {
      const next = shuffledStep(state, action, now, rand) ?? reduce(state, action, now);
      return action.type === 'add' || action.type === 'addMany' ? chosenFirst(next) : next;
    }
  }
}

/** ไม่มีผล = คืน object เดิม เหมือน reduce ของห้องปกติ */
export function soloStep(state, action, now, rand = Math.random) {
  const next = apply(state, action, now, rand);
  return next === state ? state : { ...trimPlayed(next), version: state.version + 1 };
}

export const needsMix = state => state.currentId !== null && state.whenEmpty === 'similar'
  && upcoming(state).filter(x => !x.blocked).length < SOLO_AHEAD;
