// เพลงที่ค้นเจอส่วนใหญ่เป็นคลิปเสียงล้วนของ YouTube Music เปิดโหมด MV จึงเห็นแค่ภาพปกนิ่ง
// อยู่โหมด MV แล้วเพลงเป็นเสียงล้วน → หา MV ทางการให้ แล้วให้ผู้ใช้กดเปลี่ยนเอง (ความยาวไม่เท่ากัน เริ่มต้นเพลงใหม่)
import { songArtist, songName } from './song-name.js';

const TOPIC_RE = /\s-\sTopic$/i; // ช่องที่ YouTube สร้างให้คลิปเสียงล้วน

/** author() = ชื่อช่องจากตัวเล่น ('' = ยังไม่รู้) · onPick(item) = ผู้ใช้กดดู MV */
export function createMvFinder({ button, note, author, search, onPick }) {
  const known = new Map(); // videoId → item หรือ null
  let wanted = null; // เพลงที่กำลังถามอยู่
  let found = null;

  function paint(item, text) {
    found = item;
    button.hidden = !item;
    note.hidden = !text;
    note.textContent = text;
  }

  async function update(song, isVideo) {
    if (!isVideo || !song || !TOPIC_RE.test(author())) {
      wanted = null;
      return paint(null, '');
    }
    if (wanted === song.videoId) return;
    wanted = song.videoId;
    paint(null, '');
    if (!known.has(song.videoId)) {
      try {
        known.set(song.videoId, await search({ title: songName(song), artist: songArtist(song) }));
      } catch {
        if (wanted === song.videoId) paint(null, 'หา MV ของเพลงนี้ไม่สำเร็จ');
        return;
      }
    }
    if (wanted !== song.videoId) return; // เปลี่ยนเพลงไปแล้วระหว่างรอ
    const item = known.get(song.videoId);
    paint(item, item ? '' : 'เพลงนี้ไม่มี MV');
  }

  button.addEventListener('click', () => found && onPick(found));
  return { update };
}
