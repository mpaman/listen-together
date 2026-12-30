// กดเปลี่ยนเพลงแล้วเปลี่ยนเลย ไม่รอ server ตอบ (ไปกลับราว 0.2 วิ)
// หน้าเว็บคิดผลเองด้วยกฎชุดเดียวกับ server แล้วแสดงก่อน พอสถานะจริงมาถึงจึงยึดตามนั้นเสมอ
//   base = สถานะล่าสุดที่ server บอก · pending = คำสั่งของเราที่ server ยังไม่ตอบ
//   ที่แสดงบนจอ = เอา pending มาทำต่อจาก base ทีละคำสั่ง
// คนอื่นในห้องกดพร้อมกันจึงไม่ทำให้เพลงเด้งกลับไปมา: base ขยับ แล้วคำสั่งของเราถูกคิดต่อจากของใหม่
import { coverOf } from './cover.js';
import { createRoomState, MAX_QUEUE, reduce } from './queue-rules.js';
import { soloStep, startList } from './solo-rules.js';

const CHANGES_SONG = new Set(['next', 'prev', 'jump', 'ended', 'playNow', 'replace']);
const SHUFFLED = new Set(['next', 'ended']);
const PENDING_MAX = 6; // server รับ 10 ครั้งต่อวิ กดค้างรัวกว่านี้ให้รอเหมือนเดิม จะได้ไม่ล้ำไปไกลแล้วโดนดึงกลับ
const GIVE_UP_MS = 8000; // นานเท่านี้ยังไม่ตอบ = server ไม่ได้รับ · สั้นไปแล้วเน็ตสะดุดนิดเดียวเพลงจะเด้งกลับ

// หน้าตาเดียวกับ makeQueueItem ของ server
const draftOf = ({ videoId, title, channel, sec, auto, why }, id) => ({
  id, videoId, title, channel, thumb: coverOf(videoId), addedBy: 'ฉัน', auto: auto === true, ...(sec && { sec }), ...(why && { why }),
});

/**
 * on = { isSolo(), now() → เวลา server, me() → socket id, newId() → รหัสแถวใหม่ หรือ undefined ถ้าเบราว์เซอร์ทำไม่ได้, giveUp(room) }
 */
export function createInstant(on, { rand = Math.random, wait = setTimeout } = {}) {
  let base = null;
  let pending = []; // { action, at, ref }
  let shown = null;
  let lastRef = 0;

  function replaceQueue(room, { queue, index, mode, shuffle = room.shuffle === true }, at) {
    const blank = { ...createRoomState(at), version: room.version + 1 };
    return startList(blank, { songs: queue.map((song) => draftOf(song, song.id)), videoId: queue[index]?.videoId, mode, shuffle, playing: true });
  }

  function step(room, { action, at }) {
    if (!on.isSolo()) return reduce(room, action, at);
    if (action.type === 'replace') return replaceQueue(room, action, at);
    const ready = action.type === 'playNow' ? { type: 'playNow', item: draftOf(action.item, action.item.id) } : action;
    return soloStep(room, ready, at, rand);
  }

  // คำสั่งที่ทำต่อจาก base ใหม่แล้วไม่มีผล server ก็จะเมินเหมือนกัน (เช่นเพื่อนแจ้งเพลงจบไปก่อนเรา) จึงเลิกรอ
  function replay() {
    let room = base;
    pending = pending.filter((entry) => {
      const next = step(room, entry);
      if (next === room) return false;
      // seq เดิม = ไม่ใช่เหตุการณ์จาก server จึงไม่เด้งข้อความ · type ใช้แยกว่าเพลงก่อนหน้าถูกข้ามหรือฟังจบ
      room = { ...next, event: { seq: base.event?.seq ?? 0, type: entry.action.type, bySocket: on.me() } };
      return true;
    });
    shown = room;
    return room;
  }

  // ใส่สิ่งที่ต้องสุ่มไว้ในคำสั่งเลย server จะได้ผลเดียวกับที่แสดงไปแล้ว
  function prepare(action) {
    if (action.type === 'replace') {
      if (action.playing !== true) return null;
      const queue = action.queue.slice(0, MAX_QUEUE).map((song) => ({ ...song, id: on.newId() }));
      return queue.length > 0 && queue[0].id ? { ...action, queue } : null;
    }
    if (action.type === 'playNow') {
      const id = on.newId();
      return id ? { ...action, item: { ...action.item, id } } : null;
    }
    if (!SHUFFLED.has(action.type) || !on.isSolo() || !shown.shuffle) return action;
    const next = step(shown, { action, at: on.now() });
    return next === shown ? action : { ...action, pick: next.currentId };
  }

  function giveUp(entry) {
    if (!pending.includes(entry)) return;
    pending = pending.filter((x) => x !== entry);
    on.giveUp(replay());
  }

  return {
    /** คืน { action ที่ต้องส่ง, room ที่ต้องแสดงเลย } · null = เดาไม่ได้ ให้ส่งไปแล้วรอตามเดิม */
    press(action) {
      if (!base || !CHANGES_SONG.has(action.type) || pending.length >= PENDING_MAX) return null;
      const ready = prepare(action);
      if (!ready) return null;
      lastRef += 1;
      const entry = { action: ready, at: on.now(), ref: lastRef };
      pending = [...pending, entry];
      const room = replay();
      if (!pending.includes(entry)) return null;
      wait(() => giveUp(entry), GIVE_UP_MS);
      return { action: { ...ready, ref: entry.ref }, room };
    },
    /**
     * สถานะจาก server · force = เพิ่งเข้าห้อง (ของเดิมไม่เกี่ยวแล้ว) · null = ข้อความเก่ามาช้า
     * isEcho = คำสั่งของเราถึงแล้วและได้ผลตรงกับที่แสดงอยู่ · isWrong = ที่แสดงไปก่อนไม่ตรงกับของจริง
     */
    receive(state, force = false) {
      if (!force && base && state.version <= base.version) return null;
      const guessed = pending.length > 0 && !force ? shown.currentId : null;
      base = state;
      const ref = state.event?.bySocket === on.me() ? state.event.ref : undefined;
      const mine = pending.findIndex((entry) => entry.ref === ref);
      if (force) pending = [];
      else if (mine >= 0) pending = pending.slice(mine + 1); // คำสั่งก่อนหน้านี้ที่ยังค้าง = server ไม่ได้รับ
      const room = replay();
      const isWrong = guessed !== null && guessed !== room.currentId;
      return { room, isEcho: guessed !== null && !isWrong, isWrong };
    },
  };
}
