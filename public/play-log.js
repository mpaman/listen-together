// ประวัติการฟังรายวัน: เพลงละหนึ่งแถวต่อวัน ใช้เวลาของรอบล่าสุดในวันนั้น
// คลังที่ซิงก์เก็บเพลงละแถวเดียว จึงจดวันเก่าแยกไว้ในเครื่องนี้ (Man 2026-12-30: ยังไม่แตะการซิงก์)
import { heardOnly, track } from './heard.js';

const KEY = 'chok.plays.v1';
export const LOG_MAX = 1000;

const newestFirst = (a, b) => (b.at ?? 0) - (a.at ?? 0);
const dayOf = (at) => (at ? new Date(at).toDateString() : '');
const row = (song) => ({ ...track(song), at: song.at });
const valid = (song) => typeof song?.title === 'string' && /^[\w-]{11}$/.test(song.videoId) && Number.isSafeInteger(song.at) && song.at > 0;

// เรียงใหม่สุดก่อนแล้วเก็บแถวแรกที่เจอ จึงได้รอบล่าสุดของแต่ละวันเสมอ
export function byDay(songs) {
  const first = new Map();
  for (const song of [...songs].sort(newestFirst)) {
    const id = `${dayOf(song.at)} ${song.videoId}`;
    if (!first.has(id)) first.set(id, song);
  }
  return [...first.values()].slice(0, LOG_MAX);
}

/** open(รหัสบัญชี) · '' = เซิร์ฟเวอร์ไม่ได้เปิดระบบบัญชี · ยังไม่ open = ไม่จดอะไรเลย */
export function createPlayLog(storage) {
  let key = null;
  let rows = [];
  let isLeaving = false; // กำลังออกจากระบบ ห้ามเขียนประวัติของบัญชีกลับลงเครื่อง

  function read() {
    try {
      const saved = JSON.parse(storage.getItem(key));
      return Array.isArray(saved) ? saved.filter(valid) : [];
    } catch { return []; } // ข้อมูลเสีย = เริ่มใหม่ ดีกว่าหน้าประวัติพัง
  }
  function write() {
    if (isLeaving) return;
    try { storage.setItem(key, JSON.stringify(rows)); } catch { /* โหมดส่วนตัวหรือที่เก็บเต็ม: จำได้แค่รอบนี้ */ }
  }

  return {
    open(owner) {
      key = [KEY, owner].filter(Boolean).join(':');
      rows = byDay(read());
    },
    rows: () => rows,
    // อ่านจากเครื่องซ้ำก่อนเขียน อีกแท็บอาจเพิ่งจดเพลงอื่นไป
    add(history) {
      if (key === null) return;
      rows = byDay([...heardOnly(history).filter(valid).map(row), ...rows, ...read()]);
      write();
    },
    // กู้คืนจากไฟล์สำรอง · ไฟล์รุ่นก่อนไม่มีส่วนนี้
    replace(saved) {
      if (key === null) return;
      rows = byDay((Array.isArray(saved) ? saved : []).filter(valid).map(row));
      write();
    },
    // รวมกับคลังเสมอ จะได้เห็นเพลงที่ฟังจากเครื่องอื่นและเพลงเก่าที่ไม่มีเวลา
    list: (history) => byDay([...heardOnly(history).map(row), ...rows]),
    // ลบจากเครื่อง แต่ยังถือไว้ในหน้านี้เผื่อออกจากระบบไม่สำเร็จ
    leave() {
      isLeaving = true;
      try { if (key !== null) storage.removeItem(key); } catch { /* อ่านเขียนไม่ได้ = ไม่มีอะไรให้ลบ */ }
    },
    stay() {
      isLeaving = false;
      if (key !== null) write();
    },
  };
}
