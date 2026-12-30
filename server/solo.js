import { createRoomState, MAX_QUEUE } from './room.js';
import { sanitizeAction } from './validate.js';
import { soloStep, startList } from '../public/solo-rules.js';

export { KEEP_PLAYED, needsMix, SOLO_AHEAD, upcoming } from '../public/solo-rules.js';

// รหัสห้องปกติใช้ : ไม่ได้ จึงไม่มีใครเข้าด้วยลิงก์ได้
export const soloRoom = id => id.startsWith(':solo:');
const cleanSong = item => sanitizeAction({ type: 'add', item }, 'ฉัน')?.item;
// เพลงที่ระบบเติมต้องยังเป็นของระบบหลังรีเฟรช ไม่งั้น "เปลี่ยนชุด" กับ "เล่นเพลงนี้เลย" จะไม่กล้าเอาออก
const restoreSong = (raw, taken) => {
  const song = withOwnId(cleanSong(raw), raw?.id, taken);
  if (!song || raw.auto !== true) return song;
  return { ...song, auto: true, ...((raw.why === 'new' || raw.why === 'known') && { why: raw.why }) };
};

export const SOLO_ACTIONS = new Set(['replace', 'playNext', 'playNow', 'reroll', 'shuffle', 'drift', 'swap']);
const TAKES_SONG = new Set(['playNow', 'playNext', 'swap']);

// หน้าเว็บเปลี่ยนเพลงไปก่อนแล้วโดยตั้งรหัสแถวเอง ใช้รหัสเดียวกันเพลงจะได้ไม่ถูกโหลดซ้ำ · ห้องนี้มีคนเดียว รหัสจึงไม่ชนของใคร
const ITEM_ID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function withOwnId(song, id, taken) {
  if (!song || typeof id !== 'string' || !ITEM_ID_RE.test(id) || taken.has(id)) return song;
  taken.add(id);
  return { ...song, id };
}

export function restoreSolo(raw, now, version = 0) {
  const items = Array.isArray(raw?.queue) ? raw.queue.slice(0, MAX_QUEUE) : [];
  const taken = new Set();
  return startList({ ...createRoomState(now), version }, {
    songs: items.map(item => restoreSong(item, taken)).filter(Boolean),
    videoId: items[raw?.index]?.videoId,
    position: sanitizeAction({ type: 'seek', position: raw?.position }, '')?.position,
    mode: sanitizeAction({ type: 'mode', mode: raw?.mode }, '')?.mode,
    shuffle: raw?.shuffle === true,
    playing: raw?.playing === true,
  });
}

// ไม่มีใครให้ฟังพร้อม ตัวเล่นจึงเป็นความจริง: โหลดช้าหรือติดโฆษณาก็เลื่อนเวลาของห้องตาม แทนการกรอเพลง
function drift(state, action, now) {
  const clean = sanitizeAction({ type: 'seek', position: action.position }, '');
  if (!clean || action.id !== state.currentId) return state;
  return { ...state, position: clean.position, refTime: now, version: state.version + 1 };
}

function withSong(state, action) {
  const song = cleanSong(action.item);
  if (!song) return null;
  return { type: action.type, item: withOwnId(song, action.item.id, new Set(state.queue.map(x => x.id))) };
}

/** reducer ของห้องฟังคนเดียว · ไม่มีผล = คืน object เดิม เหมือน reduce ของห้องปกติ */
export function soloAction(state, action, now, rand = Math.random) {
  // เปิดสุ่มไว้แล้วกดเล่นทั้งรายการ ปุ่มสุ่มต้องไม่ดับเอง
  if (action.type === 'replace') return restoreSolo({ ...action, shuffle: action.shuffle ?? state.shuffle }, now, state.version + 1);
  if (action.type === 'drift') return drift(state, action, now);
  const ready = TAKES_SONG.has(action.type) ? withSong(state, action) : action;
  return ready ? soloStep(state, ready, now, rand) : state;
}
