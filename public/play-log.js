// บันทึกการฟังรายวัน: แถวละ วัน + เพลง มีเวลารอบล่าสุด (at) จำนวนรอบ (rounds) และวินาทีที่ฟังจริง (heard)
// เครื่องนี้เขียนเฉพาะยอดของตัวเอง ยอดจากเครื่องอื่นในบัญชีเดียวกันเก็บแยก แล้วค่อยบวกกันตอนแสดง
// ส่งซ้ำหรือดึงซ้ำกี่ครั้งยอดจึงไม่บวม
import { heardOnly, track } from './heard.js';

const KEY = 'chok.plays.v2';
const OLD_KEY = 'chok.plays.v1'; // รุ่นแรกมีแค่เวลารอบล่าสุดของแต่ละวัน
export const LOG_MAX = 3000;
export const LIST_MAX = 1000; // หน้าประวัติวาดทุกแถว มากกว่านี้มือถือหน่วง
const SAVE_SEC = 15; // เวลาฟังเพิ่มทุกวินาที รวมเป็นก้อนก่อนเขียนลงเครื่อง
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const two = (n) => String(n).padStart(2, '0');
/** วันตามเวลาเครื่อง เช่น 2026-12-30 */
export function dayOf(at) {
  const date = new Date(at);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
const randomId = () => crypto.randomUUID();

const idOf = (row) => `${row.day} ${row.videoId}`;
const newestFirst = (a, b) => b.day.localeCompare(a.day) || b.at - a.at;
const countOf = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);

function clean(raw) {
  if (typeof raw?.title !== 'string' || !/^[\w-]{11}$/.test(raw.videoId)) return null;
  const at = countOf(raw.at);
  const heard = countOf(raw.heard);
  const day = DAY.test(raw.day) ? raw.day : at && dayOf(at);
  if (!day || !(at || heard)) return null;
  return { ...track(raw), day, at, rounds: countOf(raw.rounds), heard, ...(raw.dirty && { dirty: true }) };
}
const cleanAll = (rows) => (Array.isArray(rows) ? rows : []).map(clean).filter(Boolean);
// รู้แค่ว่าฟังวันนั้น ไม่รู้กี่รอบ จึงไม่ใส่ยอด · ใส่ 1 ไว้แล้วสองเครื่องจะบวกกันเป็น 2
const atOnly = (song) => ({ ...track(song), at: song.at });
const seenRow = (song) => clean(atOnly(song));

const joinRows = (count) => (a, b) => {
  if (!a || !b) return a ?? b;
  const latest = b.at > a.at ? b : a;
  return { ...a, ...b, ...track(latest), at: latest.at, rounds: count(a.rounds, b.rounds), heard: count(a.heard, b.heard) };
};
// เครื่องเดียวกัน: ยอดมีแต่เพิ่ม ค่าที่มากกว่าคือค่าล่าสุด · คนละเครื่อง: บวกกัน
const most = joinRows(Math.max);
const sum = joinRows((a, b) => a + b);
function collect(join, rows, into = new Map()) {
  for (const row of rows) into.set(idOf(row), join(into.get(idOf(row)), row));
  return into;
}

// เพลงละหนึ่งแถวต่อวัน เรียงใหม่สุดก่อนแล้วเก็บแถวแรกที่เจอ จึงได้รอบล่าสุดของแต่ละวันเสมอ
export function byDay(songs) {
  const first = new Map();
  for (const song of [...songs].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))) {
    const id = `${song.at ? dayOf(song.at) : ''} ${song.videoId}`;
    if (!first.has(id)) first.set(id, song);
  }
  return [...first.values()].slice(0, LIST_MAX);
}

/** open(รหัสบัญชี) · '' = เซิร์ฟเวอร์ไม่ได้เปิดระบบบัญชี · ยังไม่ open = ไม่จดอะไรเลย */
export function createPlayLog(storage, { now = Date.now, newId = randomId } = {}) {
  let owner = null;
  let device = '';
  let mine = new Map();
  let others = new Map();
  let since = ''; // วันแรกที่บัญชีมีข้อมูล ตามที่เซิร์ฟเวอร์บอก
  let hold = null; // เวลาฟังที่ยังไม่ได้เขียนลงเครื่อง
  let isLeaving = false; // กำลังออกจากระบบ ห้ามเขียนประวัติของบัญชีกลับลงเครื่อง
  const keyOf = (name) => [name, owner].filter(Boolean).join(':');

  function parse(name) {
    try {
      return JSON.parse(storage.getItem(keyOf(name)));
    } catch { return null; } // ข้อมูลเสีย = เริ่มใหม่ ดีกว่าหน้าประวัติพัง
  }
  function write() {
    if (isLeaving) return false;
    mine = new Map([...mine].sort((a, b) => newestFirst(a[1], b[1])).slice(0, LOG_MAX));
    try {
      storage.setItem(keyOf(KEY), JSON.stringify({ device, rows: [...mine.values()] }));
      return true;
    } catch { return false; } // โหมดส่วนตัวหรือที่เก็บเต็ม: จำได้แค่รอบนี้
  }
  function remove(name) {
    try { storage.removeItem(keyOf(name)); } catch { /* อ่านเขียนไม่ได้ = ไม่มีอะไรให้ลบ */ }
  }
  // อีกแท็บอาจเพิ่งจดไป อ่านซ้ำก่อนบวกทุกครั้ง ไม่งั้นรอบของแท็บนั้นหาย
  function pull() {
    const saved = parse(KEY);
    if (!saved?.device) return;
    device = saved.device;
    mine = collect(most, cleanAll(saved.rows), mine);
  }
  function put(join, rows) {
    pull();
    for (const row of rows) mine.set(idOf(row), { ...join(mine.get(idOf(row)), row), dirty: true });
    write();
  }
  function settle() {
    if (!hold) return;
    const { song, at, sec } = hold;
    const heard = Math.floor(sec);
    hold = { song, at, sec: sec - heard };
    if (heard) put(sum, [{ ...track(song), day: dayOf(at), at: 0, rounds: 0, heard }]);
  }
  function keep(songs) {
    if (owner === null) return;
    const rows = heardOnly(songs).map(seenRow).filter((row) => row && !(mine.get(idOf(row))?.at >= row.at));
    if (rows.length) put(most, rows);
  }
  const total = () => collect(sum, others.values(), new Map(mine));

  return {
    open(next) {
      [owner, hold, others, since] = [next, null, new Map(), ''];
      const saved = parse(KEY);
      device = saved?.device ?? newId();
      mine = collect(most, cleanAll(saved?.rows));
      if (saved?.device) return;
      const old = cleanAll(parse(OLD_KEY)).map((row) => ({ ...row, dirty: true }));
      mine = collect(most, old, mine);
      if (write()) remove(OLD_KEY);
    },
    device: () => device,
    settle,
    /** เวลาที่ฟังจริงของเพลงที่เล่นอยู่ เรียกทุกวินาที */
    addTime(song, sec) {
      if (owner === null || !(sec > 0)) return;
      const at = now();
      if (hold && (hold.song.videoId !== song.videoId || dayOf(hold.at) !== dayOf(at))) {
        settle();
        hold = null;
      }
      hold = { song, at, sec: (hold?.sec ?? 0) + sec };
      if (hold.sec >= SAVE_SEC) settle();
    },
    /** ฟังครบหนึ่งรอบ · before = แถวเดิมในคลัง ซึ่งเก็บแค่เวลาล่าสุด วันก่อนหน้าจะหายถ้าไม่จดไว้ก่อน */
    addRound(song, at = now(), before = null) {
      if (owner === null) return;
      if (before) keep([before]);
      put(sum, [{ ...track(song), day: dayOf(at), at, rounds: 1, heard: 0 }]);
    },
    keep,
    // ไฟล์สำรอง: ยอดรวมทุกเครื่องเท่าที่รู้
    rows() {
      settle();
      return [...total().values()].map(({ dirty, ...row }) => row).sort(newestFirst);
    },
    /** กู้คืนจากไฟล์ ใช้เฉพาะตอนไม่มีบัญชี · มีบัญชีแล้วยอดอยู่ในบัญชี ใส่ซ้ำจะนับสองเท่า */
    replace(saved) {
      if (owner === null) return;
      mine = collect(most, cleanAll(saved));
      hold = null;
      write();
    },
    // รวมกับคลังเสมอ จะได้เห็นเพลงเก่าที่ไม่มีเวลาด้วย
    list: (history) => byDay([...[...total().values()].filter((row) => row.at), ...heardOnly(history)].map(atOnly)),
    /** ทุกแถวของเดือน เช่น '2026-12' · รวมวันที่รู้แค่ว่าฟัง แต่ยังไม่มียอด */
    month(name, history = []) {
      settle();
      const rows = [...total().values(), ...heardOnly(history).map(seenRow).filter(Boolean)];
      return [...collect(most, rows.filter((row) => row.day.startsWith(name))).values()];
    },
    /** เดือนแรกที่มีข้อมูล */
    firstMonth(history = []) {
      const days = [...mine.values(), ...others.values(), ...heardOnly(history).map(seenRow).filter(Boolean)].map((row) => row.day);
      return [since, dayOf(now()), ...days].filter(Boolean).reduce((a, b) => (b < a ? b : a)).slice(0, 7);
    },

    // ---------- ซิงก์กับบัญชี (play-sync.js) ----------
    pending(limit) {
      settle();
      pull();
      return [...mine.values()].filter((row) => row.dirty).slice(0, limit).map(({ dirty, ...row }) => row);
    },
    // ฟังเพิ่มระหว่างส่ง = ยอดไม่ตรงกับที่ส่งไป ต้องส่งใหม่
    sent(rows) {
      pull();
      for (const row of rows) {
        const { dirty, ...current } = mine.get(idOf(row)) ?? {};
        if (['at', 'rounds', 'heard'].every((name) => current[name] === row[name])) mine.set(idOf(row), current);
      }
      write();
    },
    absorb(found, from, to) {
      const inRange = (row) => row.day.slice(0, 7) >= from && row.day.slice(0, 7) <= to;
      mine = collect(most, cleanAll(found.mine), mine);
      others = collect(sum, cleanAll(found.others), new Map([...others].filter(([, row]) => !inRange(row))));
      since = found.since || since;
      write();
    },

    // ลบจากเครื่อง แต่ยังถือไว้ในหน้านี้เผื่อออกจากระบบไม่สำเร็จ
    leave() {
      settle();
      isLeaving = true;
      if (owner === null) return;
      remove(KEY);
      remove(OLD_KEY);
    },
    stay() {
      isLeaving = false;
      if (owner !== null) write();
    },
  };
}
