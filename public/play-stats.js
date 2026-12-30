// คิดเลขของหน้าสรุปการฟังจากแถวรายวัน (play-log.js) · ยอดรวม กราฟ อันดับ และปฏิทินมาจากชุดเดียวกัน จึงตรงกันเสมอ
import { songArtist } from './song-name.js';

const two = (n) => String(n).padStart(2, '0');

/** เลื่อนเดือน เช่น ('2026-01', -1) → '2025-12' */
export function shiftMonth(month, by) {
  const [year, index] = month.split('-').map(Number);
  const date = new Date(year, index - 1 + by, 1);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}`;
}
export function daysIn(month) {
  const [year, index] = month.split('-').map(Number);
  return new Date(year, index, 0).getDate();
}
/** ช่องว่างหน้าวันที่ 1 ในปฏิทินที่เริ่มวันอาทิตย์ */
export function firstWeekday(month) {
  const [year, index] = month.split('-').map(Number);
  return new Date(year, index - 1, 1).getDay();
}

const mostPlayed = (a, b) => b.rounds - a.rounds || b.heard - a.heard || b.at - a.at;
// song = แถวที่ฟังบ่อยสุดของกลุ่ม · อันดับศิลปินใช้เป็นรูปและทางเข้าหน้าศิลปิน
function rank(rows, keyOf) {
  const groups = new Map();
  for (const row of [...rows].sort(mostPlayed)) {
    const key = keyOf(row);
    const { song = row, rounds = 0, heard = 0, at = 0 } = groups.get(key) ?? {};
    groups.set(key, { song, rounds: rounds + row.rounds, heard: heard + row.heard, at: Math.max(at, row.at) });
  }
  return [...groups.values()].sort(mostPlayed);
}
const add = (rows) => rows.reduce((total, row) => total + row.heard, 0);
// ข้ามก่อนถึง 30 วินาทีมีแต่เวลา ไม่มี at จึงนับเข้าเวลารวมแต่ไม่นับว่าฟังเพลงนั้น
const songsOf = (rows) => rank(rows, (row) => row.videoId).filter((entry) => entry.at);
const artistsOf = (songs) => rank(songs.map(({ song, ...totals }) => ({ ...song, ...totals })), (row) => songArtist(row).toLowerCase());

export function monthStats(rows, month) {
  const days = Array.from({ length: daysIn(month) }, (_, index) => {
    const own = rows.filter((row) => row.day === `${month}-${two(index + 1)}`);
    return { date: index + 1, heard: add(own), songs: songsOf(own) };
  });
  const songs = songsOf(rows);
  const topSongs = songs.filter((entry) => entry.rounds);
  const counted = days.find((day) => day.heard)?.date ?? 0;
  const hasEarlier = days.some((day) => day.songs.length && (!counted || day.date < counted));
  return {
    heard: add(rows),
    days,
    songs,
    topSongs,
    topArtists: artistsOf(topSongs),
    activeDays: days.filter((day) => day.songs.length || day.heard).length,
    // ประวัติเก่ารู้แค่ว่าฟังวันไหน ไม่มีเวลาฟัง ต้องบอกว่ายอดเริ่มนับวันไหน
    countedFrom: hasEarlier && counted ? counted : null,
  };
}

/** ต่างจากเดือนก่อนกี่วินาที · until = วันที่ของวันนี้เมื่อดูเดือนปัจจุบัน จะได้เทียบช่วงเท่ากัน · เทียบไม่ได้ = null */
export function compareMonths(now, before, until = Infinity) {
  if (now.countedFrom || before.countedFrom || !before.heard) return null;
  return now.heard - add(before.days.filter((day) => day.date <= until));
}

export function durationParts(sec) {
  const minutes = Math.floor(sec / 60);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
export function durationText(sec) {
  const { hours, minutes } = durationParts(sec);
  if (hours) return minutes ? `${hours} ชม. ${minutes} นาที` : `${hours} ชม.`;
  return minutes ? `${minutes} นาที` : 'ไม่ถึง 1 นาที';
}
