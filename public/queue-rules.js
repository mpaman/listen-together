// สถานะห้อง = "ความจริงหนึ่งเดียว" ที่ทุกเครื่องต้องตาม
// เป็น pure function: รับ state เดิม + action → คืน state ใหม่ (ไม่แก้ของเดิม) จึงเทสง่าย
//
// แนวคิดเรื่องเวลา: ไม่เก็บ "ตอนนี้เล่นถึงวินาทีไหน" ตรงๆ เพราะมันเปลี่ยนทุกมิลลิวินาที
// แต่เก็บ position ณ เวลาอ้างอิง refTime แล้วให้ทุกเครื่องคำนวณเอง:
//   ตำแหน่งตอนนี้ = position + (เวลาตอนนี้ - refTime)   (ถ้ากำลังเล่น)

export const MAX_QUEUE = 200;
const PREV_RESTART_THRESHOLD_SEC = 3;

// เมื่อคิวหมดให้ทำอะไร: หยุด / วนกลับเพลงแรก / ต่อเพลงแนวเดียวกัน (server ค้นมาเติมให้)
export const WHEN_EMPTY_MODES = Object.freeze(['stop', 'loop', 'similar']);

// โหมด "ฟังตาม host": เพลง/ตำแหน่งมาจาก YouTube Music ในเครื่อง host คนเดียว
// คำสั่งที่ทำให้ห้องเล่นต่างจาก host ต้องถูกเมินทั้งหมด ไม่งั้นห้องกับเครื่อง host จะเพี้ยนกัน
const HOST_LOCKED = new Set(['add', 'addMany', 'autofill', 'play', 'pause', 'seek', 'next', 'prev', 'jump', 'remove', 'removeMany', 'restore', 'move', 'mode', 'ended', 'seed', 'dislike']);
const BLOCKED_MAX = 30; // ศิลปินที่กด "ไม่เอาแนวนี้" จำได้สูงสุดเท่านี้ เกินแล้วลืมคนเก่าสุด
// host ส่งสถานะมาทุกวิ — broadcast ใหม่เฉพาะตอนคลาดจากที่ห้องคำนวณไว้เกินนี้ (กันส่งคิวทั้งก้อนให้ทุกคนทุกวินาที)
const HOST_RESYNC_SEC = 1;

export function createRoomState(now) {
  return {
    queue: [],
    currentId: null,
    isPlaying: false,
    position: 0,
    refTime: now,
    finished: false,
    whenEmpty: 'loop', // Man ขอ 2026-11-26: ไม่อยากให้ต่อเพลงเองอัตโนมัติ · อยากได้ก็กด "แนวเดียวกัน" เอง
    host: null, // { socketId, name } ตอนมีคนเป็น host
    seedId: null, // เพลงในคิวที่คนกด "ต่อแนวจากเพลงนี้" · null = ระบบเลือกเพลงตั้งต้นเอง
    blockedArtists: [], // { key, name } ที่คนกด "ไม่เอาแนวนี้" · ระบบเติมจะไม่หยิบศิลปินพวกนี้อีก
    version: 0,
  };
}

export function positionAt(state, now) {
  if (!state.isPlaying) return state.position;
  return state.position + (now - state.refTime) / 1000;
}

// ตั้งเพลงที่เล่นใหม่ เริ่มจาก 0
function startItem(state, id, now, isPlaying = true) {
  return { ...state, currentId: id, isPlaying, position: 0, refTime: now, finished: false };
}

function indexOfCurrent(state) {
  return state.queue.findIndex((item) => item.id === state.currentId);
}

// หาเพลงถัดไปที่เล่นได้ (ข้ามเพลงที่ YouTube ไม่ให้ฝัง)
function findPlayable(queue, fromIndex, step) {
  for (let i = fromIndex; i >= 0 && i < queue.length; i += step) {
    if (!queue[i].blocked) return queue[i];
  }
  return null;
}

function goNext(state, now) {
  const next = findPlayable(state.queue, indexOfCurrent(state) + 1, 1);
  if (next) return startItem(state, next.id, now);
  // หมดคิว: โหมด loop วนกลับเพลงแรก / similar ที่เติมเพลงไม่ทัน (ค้นพลาด/โควต้าหมด) ก็วนแทนการเงียบ
  const first = state.whenEmpty === 'stop' ? null : findPlayable(state.queue, 0, 1);
  if (first) return startItem(state, first.id, now);
  // โหมด stop: หยุดค้างไว้ที่เพลงสุดท้าย และจำไว้ว่าจบแล้ว (เพลงที่เพิ่มต่อจะเล่นทันที)
  return { ...state, isPlaying: false, position: 0, refTime: now, finished: true };
}

// เพลงที่กำลังเล่นเป็นเพลงสุดท้ายที่เล่นได้แล้ว และห้องตั้งให้ต่อเพลงแนวเดียวกัน → ถึงเวลาเติม
export function needsAutofill(state) {
  if (state.host || state.whenEmpty !== 'similar' || state.currentId === null) return false;
  return findPlayable(state.queue, indexOfCurrent(state) + 1, 1) === null;
}

// ต่อท้ายคิวหลายเพลง (เติมอัตโนมัติ / เพิ่มทั้ง playlist) · คิวเต็มก็รับเท่าที่ใส่ได้
// ยังไม่มีเพลงเล่น หรือคิวจบไปแล้ว → เริ่มเล่นเพลงแรกที่เพิ่งเพิ่ม
// videoId ของเพลงที่กำลังเล่น + ที่ยังรอเล่น · เพลงที่เล่นผ่านไปแล้วไม่นับ เพิ่มใหม่ได้โดยย้ายมาต่อท้าย (requeue)
// คิวจบแล้ว = ทุกเพลงเล่นผ่านหมด → ไม่มีอะไรนับว่าซ้ำ
function upcomingVideoIds(state) {
  if (state.finished) return new Set();
  const from = Math.max(0, indexOfCurrent(state));
  return new Set(state.queue.slice(from).map((item) => item.videoId));
}

// ตัดเพลงที่ซ้ำกับคิวรอเล่น และซ้ำกันเองในชุดเดียวกัน (กดเพิ่มสองครั้ง / playlist มีเพลงซ้ำ)
function withoutUpcoming(state, items) {
  const seen = upcomingVideoIds(state);
  return items.filter((item) => {
    if (seen.has(item.videoId)) return false;
    seen.add(item.videoId);
    return true;
  });
}

// เพิ่มต่อท้ายโดยเอาแถวเก่าที่เล่นผ่านไปแล้วของเพลงเดียวกันออก คิวจึงมีเพลงละหนึ่งแถวเสมอ
function requeue(state, items) {
  const newIds = new Map(items.map((item) => [item.videoId, item.id]));
  const seed = state.queue.find((item) => item.id === state.seedId);
  return {
    ...state,
    queue: [...state.queue.filter((item) => !newIds.has(item.videoId)), ...items],
    seedId: newIds.get(seed?.videoId) ?? state.seedId ?? null, // ล็อกแนวตามเพลงไปด้วย
  };
}

function appendItems(state, items, now) {
  const inQueue = new Set(state.queue.map((item) => item.videoId));
  let room = MAX_QUEUE - state.queue.length;
  // เพลงที่แค่ย้ายมาต่อท้ายไม่กินที่เพิ่ม
  const added = withoutUpcoming(state, items).filter((item) => inQueue.has(item.videoId) || room-- > 0);
  if (added.length === 0) return state;
  const next = requeue(state, added);
  return state.currentId === null || state.finished ? startItem(next, added[0].id, now) : next;
}

function goPrev(state, now) {
  if (positionAt(state, now) > PREV_RESTART_THRESHOLD_SEC) {
    return { ...state, position: 0, refTime: now };
  }
  const prev = findPlayable(state.queue, indexOfCurrent(state) - 1, -1);
  return prev ? startItem(state, prev.id, now) : { ...state, position: 0, refTime: now };
}

function removeItem(state, id, now) {
  const idx = state.queue.findIndex((item) => item.id === id);
  if (idx === -1) return state;
  // เอาเพลงที่ล็อกแนวไว้ออก = เลิกล็อก (ไม่งั้นระบบจะยึดเพลงที่ไม่อยู่ในคิวแล้ว)
  const rest = { ...state, queue: state.queue.filter((item) => item.id !== id), seedId: id === state.seedId ? null : state.seedId ?? null };
  if (id !== state.currentId) return rest;
  // ลบเพลงที่กำลังเล่น → ไปเพลงที่อยู่ตำแหน่งเดิม (ตัวถัดไปเลื่อนขึ้นมา)
  const replacement = findPlayable(rest.queue, idx, 1) ?? findPlayable(rest.queue, idx - 1, -1);
  if (!replacement) return { ...rest, currentId: null, isPlaying: false, position: 0, refTime: now };
  return startItem(rest, replacement.id, now, state.isPlaying);
}

// เอาออกหลายเพลงพร้อมกัน · เอาเพลงที่รอเล่นออกก่อน เพลงที่เล่นอยู่จึงไม่ข้ามไปหาเพลงที่กำลังจะหายไป
function removeMany(state, ids, now) {
  const drop = new Set(ids);
  const queue = state.queue.filter((item) => item.id === state.currentId || !drop.has(item.id));
  const rest = queue.length === state.queue.length ? state
    : { ...state, queue, seedId: drop.has(state.seedId) && state.seedId !== state.currentId ? null : state.seedId ?? null };
  return drop.has(state.currentId) ? removeItem(rest, state.currentId, now) : rest;
}

// ใส่กลับที่เดิม (entries เรียงตามตำแหน่งเดิม จาก queue-undo.js)
// เพลงที่ตอนนั้นยังไม่ได้เล่นต้องอยู่หลังเพลงปัจจุบันเสมอ ไม่งั้นเอากลับมาแล้วไม่ได้ฟัง
function restore(state, entries, now) {
  // ระหว่างนั้นระบบอาจเติมเพลงเดียวกันมาต่อแล้ว ใช้ของเดิมแทน ไม่งั้นลำดับที่เรียงไว้กลับมาไม่ครบ
  const back = new Set(entries.map(({ item }) => item.videoId));
  const playing = indexOfCurrent(state);
  const queue = state.queue.filter((item, i) => !(item.auto && i > playing && back.has(item.videoId)));
  const seen = new Set(queue.map((item) => item.videoId));
  let added = 0;
  for (const { item, index, ahead } of entries) {
    if (seen.has(item.videoId) || queue.length >= MAX_QUEUE) continue;
    seen.add(item.videoId);
    const after = ahead ? queue.findIndex((x) => x.id === state.currentId) + 1 : 0;
    queue.splice(Math.max(after, Math.min(index, queue.length)), 0, item);
    added += 1;
  }
  if (!added) return state;
  const next = { ...state, queue };
  const first = state.currentId === null && findPlayable(queue, 0, 1);
  return first ? startItem(next, first.id, now) : next;
}

// รับเฉพาะเพลงที่กำลังเล่น (ตัวเล่นเพิ่ง error จริง) — กัน client ป้าย blocked ใส่เพลงไหนก็ได้
// โหมด host: แค่ติดป้าย ไม่ข้ามเพลง เพราะคนเลือกเพลงถัดไปคือ host (ข้ามเองจะหลุดจากเครื่อง host)
function markBlocked(state, id, now) {
  if (id !== state.currentId) return state;
  if (state.queue.find((item) => item.id === id)?.blocked) return state;
  const queue = state.queue.map((item) => (item.id === id ? { ...item, blocked: true } : item));
  return state.host ? { ...state, queue } : goNext({ ...state, queue }, now);
}

function findLastByVideo(queue, videoId) {
  for (let i = queue.length - 1; i >= 0; i -= 1) {
    if (queue[i].videoId === videoId) return queue[i];
  }
  return null;
}

// สถานะจากเครื่อง host: เพลงใหม่ → ใช้รายการเดิมในคิวถ้าเคยเปิดแล้ว ไม่งั้นต่อท้าย (คิวกลายเป็นประวัติเพลงที่ host เปิด)
// เพลงเดิม → อัปเดตเฉพาะตอนเล่น/หยุดเปลี่ยน หรือตำแหน่งคลาดเกิน HOST_RESYNC_SEC
function hostSync(state, action) {
  const { videoId, position, isPlaying, refTime, item } = action;
  const current = state.queue.find((q) => q.id === state.currentId);
  let next = state;
  if (current?.videoId !== videoId) {
    const existing = findLastByVideo(state.queue, videoId);
    if (existing) {
      next = { ...state, currentId: existing.id };
    } else {
      // คิวเต็ม → ทิ้งเพลงเก่าสุด (เป็นแค่ประวัติ) แทนการไม่รับเพลงที่ host กำลังเปิด
      const base = state.queue.length >= MAX_QUEUE ? state.queue.slice(1) : state.queue;
      next = { ...state, queue: [...base, item], currentId: item.id };
    }
  } else {
    const drift = Math.abs(positionAt(state, refTime) - position);
    if (state.isPlaying === isPlaying && drift <= HOST_RESYNC_SEC) return state;
  }
  return { ...next, isPlaying, position, refTime, finished: false };
}

function hostStart(state, host) {
  if (state.host?.socketId === host.socketId) return state;
  return { ...state, host: { socketId: host.socketId, name: host.name } };
}

// socketId ระบุมา = หยุดเฉพาะถ้ายังเป็น host คนนั้นอยู่ (กัน timer ของ host เก่าไปหยุด host คนใหม่)
function hostStop(state, socketId) {
  if (!state.host || (socketId && state.host.socketId !== socketId)) return state;
  return { ...state, host: null };
}

// ย้ายเพลงไปลำดับ to (นับจาก 0 ในคิวหลังย้าย) — ไม่แตะเพลงที่กำลังเล่น/ตำแหน่งเพลง
function moveItem(state, id, to) {
  const from = state.queue.findIndex((item) => item.id === id);
  if (from === -1) return state;
  const target = Math.min(Math.max(0, to), state.queue.length - 1);
  if (target === from) return state;
  const rest = state.queue.filter((item) => item.id !== id);
  return { ...state, queue: [...rest.slice(0, target), state.queue[from], ...rest.slice(target)] };
}

// กดซ้ำเพลงเดิม = เลิกล็อก · id ที่ไม่มีในคิว = ไม่ทำอะไร
function setSeed(state, id) {
  if (id === null || id === state.seedId) return state.seedId === null ? state : { ...state, seedId: null };
  const item = state.queue.find((q) => q.id === id);
  return item && !item.blocked ? { ...state, seedId: id } : state;
}

// action มาจาก planDislike (server เติม artist/removeIds ให้แล้ว) · ถ้ากดเพลงที่กำลังเล่น = ข้ามไปเพลงถัดไปด้วย
function dislike(state, { id, artist, removeIds }, now) {
  if (!artist?.key || !state.queue.some((q) => q.id === id)) return state;
  const drop = new Set((removeIds ?? []).filter((rid) => rid !== state.currentId));
  const blockedArtists = [...(state.blockedArtists ?? []).filter((a) => a.key !== artist.key), artist].slice(-BLOCKED_MAX);
  let next = { ...state, queue: state.queue.filter((q) => !drop.has(q.id)), blockedArtists };
  if (drop.has(next.seedId)) next = { ...next, seedId: null };
  return id === next.currentId ? goNext(next, now) : next;
}

function jumpTo(state, id, now) {
  const item = state.queue.find((q) => q.id === id);
  if (!item || item.blocked) return state;
  // ข้ามไปเพลงไกลในคิว: ดึงเพลงนั้นขึ้นมาต่อจากเพลงนี้ เพลงระหว่างทางยังไม่ได้ฟังจึงต้องยังรออยู่
  const next = state.queue.findIndex((q) => q.id === state.currentId) + 1;
  const isFar = next > 0 && state.queue.indexOf(item) > next;
  return startItem(isFar ? moveItem(state, id, next) : state, id, now);
}

// คืน state ใหม่ ถ้า action ไม่มีผลจะคืน object เดิม (ใช้ === เช็คว่าต้อง broadcast ไหม)
function applyAction(state, action, now) {
  if (state.host && HOST_LOCKED.has(action.type)) return state;
  switch (action.type) {
    case 'add':
      return appendItems(state, [action.item], now);
    case 'play':
      if (state.currentId === null || state.isPlaying) return state;
      return { ...state, isPlaying: true, refTime: now, finished: false };
    case 'pause':
      if (!state.isPlaying) return state;
      return { ...state, isPlaying: false, position: positionAt(state, now), refTime: now };
    case 'seek':
      if (state.currentId === null) return state;
      return { ...state, position: Math.max(0, action.position), refTime: now };
    case 'next':
      return state.currentId === null ? state : goNext(state, now);
    case 'prev':
      return state.currentId === null ? state : goPrev(state, now);
    case 'jump':
      return jumpTo(state, action.id, now);
    case 'remove':
      return removeItem(state, action.id, now);
    case 'removeMany':
      return removeMany(state, action.ids, now);
    case 'restore':
      return restore(state, action.entries, now);
    case 'move':
      return moveItem(state, action.id, action.to);
    // 'ended'/'blocked' อาจถูกส่งมาจากหลายเครื่องพร้อมกัน → ทำเฉพาะเมื่อ id ตรงกับเพลงปัจจุบัน
    // เครื่องแรกที่ส่งมาจะเลื่อนเพลงไป เครื่องที่ส่งตามมาจะถูกเมิน (กันข้ามเพลงซ้ำ)
    case 'ended':
      return action.id === state.currentId ? goNext(state, now) : state;
    case 'blocked':
      return markBlocked(state, action.id, now);
    case 'seed':
      return setSeed(state, action.id);
    case 'dislike':
      return dislike(state, action, now);
    case 'mode':
      return state.whenEmpty === action.mode ? state : { ...state, whenEmpty: action.mode };
    // มาจาก server เท่านั้น (sanitizeAction ไม่ยอมให้ client ส่ง type นี้)
    case 'autofill':
    case 'addMany':
      return appendItems(state, action.items, now);
    // 3 ตัวนี้มาจาก server เท่านั้น (ผ่าน socket event host:* ที่ตรวจสิทธิ์แล้ว)
    case 'hostStart':
      return hostStart(state, action.host);
    case 'hostStop':
      return hostStop(state, action.socketId);
    case 'hostSync':
      return state.host ? hostSync(state, action) : state;
    default:
      return state;
  }
}

export function reduce(state, action, now) {
  const next = applyAction(state, action, now);
  return next === state ? state : { ...next, version: state.version + 1 };
}
