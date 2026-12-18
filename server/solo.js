import { createRoomState, MAX_QUEUE, reduce } from './room.js';
import { sanitizeAction } from './validate.js';

// รหัสห้องปกติใช้ : ไม่ได้ จึงไม่มีใครเข้าด้วยลิงก์ได้
export const soloRoom = id => id.startsWith(':solo:');
const cleanSong = item => sanitizeAction({ type: 'add', item }, 'ฉัน')?.item;

export function restoreSolo(raw, now, version = 0) {
  const state = createRoomState(now);
  const items = Array.isArray(raw?.queue) ? raw.queue.slice(0, MAX_QUEUE) : [];
  const songs = new Map();
  for (const song of items.map(cleanSong)) {
    if (song && !songs.has(song.videoId)) songs.set(song.videoId, song);
  }
  state.queue = [...songs.values()];
  // หาเพลงที่เล่นค้างด้วยรหัสคลิป เพราะตัดเพลงซ้ำออกแล้วลำดับเลื่อน
  state.currentId = (songs.get(items[raw?.index]?.videoId) ?? state.queue[0])?.id ?? null;
  state.position = sanitizeAction({ type: 'seek', position: raw?.position }, '')?.position ?? 0;
  state.whenEmpty = sanitizeAction({ type: 'mode', mode: raw?.mode }, '')?.mode ?? 'loop';
  state.isPlaying = Boolean(state.currentId && raw?.playing === true);
  state.version = version;
  return state;
}

export function soloAction(state, action, now) {
  if (action.type === 'replace') return restoreSolo(action, now, state.version + 1);
  const item = cleanSong(action.item);
  if (!item) return state;
  const after = queue => queue.findIndex(x => x.id === state.currentId) + 1;
  const existing = state.queue.slice(after(state.queue)).find(x => x.videoId === item.videoId);
  const next = existing ? state : reduce(state, { type: 'add', item }, now);
  if (!state.currentId || (!existing && next === state)) return next;
  return reduce(next, { type: 'move', id: (existing ?? item).id, to: after(next.queue) }, now);
}
