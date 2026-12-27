// นำเข้าประวัติจากแอปอื่น: ผู้ใช้เลือกไฟล์ข้อมูลของตัวเอง แล้วนับว่าฟังศิลปินไหนบ่อย (อ่านในเครื่อง ไฟล์ไม่ถูกส่งออกไปไหน)
// YouTube Takeout มีรหัสคลิปด้วย จึงได้รายเพลงลง "ฟังล่าสุด" · ไฟล์ของแอปอื่นไม่มีรหัสคลิป ได้แค่ศิลปิน
// รองรับ: ข้อมูลที่ขอจาก Spotify · ประวัติ YouTube จาก Google Takeout (JSON) · เพลย์ลิสต์ CSV ที่มีคอลัมน์ศิลปิน
import { track } from './heard.js';

export const OUTSIDE_LIMIT = 200;
export const OFTEN_NAME = 'ฟังบ่อยจาก YouTube Music';
export const OFTEN_LIMIT = 100;
const OFTEN_MIN_PLAYS = 2;
const LIST_MAX = 5000; // server/library.js รับเพลงต่อรายการเท่านี้
const WRAP_MIN_TITLES = 20; // น้อยกว่านี้ ชื่อเพลงอาจขึ้นต้นเหมือนกันโดยบังเอิญ
const MIN_PLAY_MS = 30_000; // ฟังไม่ถึงครึ่งนาที = กดข้าม ไม่นับว่าชอบ

const isMusicRow = (row) => /music\.youtube\.com|YouTube Music/.test(`${row?.titleUrl} ${row?.header}`);
const cleanArtist = (raw) => (typeof raw === 'string' ? raw.replace(/\s*-\s*Topic$/i, '').trim().slice(0, 100) : '');

function* fromJson(data) {
  if (Array.isArray(data?.tracks)) for (const t of data.tracks) yield t?.artist; // YourLibrary.json
  if (!Array.isArray(data)) return;
  for (const row of data) {
    const played = row?.ms_played ?? row?.msPlayed;
    if (played !== undefined) {
      if (played >= MIN_PLAY_MS) yield row.master_metadata_album_artist_name ?? row.artistName;
    } else if (isMusicRow(row)) {
      yield row.subtitles?.[0]?.name; // Takeout: เอาเฉพาะที่ฟังใน YouTube Music คลิปทั่วไปไม่เกี่ยวกับเพลง
    }
  }
}

function splitCsv(line) {
  return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(([, cell]) => cell.replace(/^"|"$/g, '').replaceAll('""', '"').trim());
}

function* fromCsv(text) {
  const [head, ...lines] = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const at = splitCsv(head).findIndex((name) => /artist|ศิลปิน/i.test(name));
  if (at < 0) return;
  for (const line of lines) if (line) yield splitCsv(line)[at]?.split(/[;,]/)[0];
}

/** ข้อความในไฟล์ → ข้อมูล JSON หรือข้อความเดิมถ้าไม่ใช่ JSON · แยกออกมาเพราะไฟล์ใหญ่ถึง 60 MB ควรแปลงครั้งเดียว */
export function openExport(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** ข้อความในไฟล์หรือผลของ openExport → Map ชื่อศิลปิน → จำนวนครั้ง */
export function countArtists(file, counts = new Map()) {
  const data = typeof file === 'string' ? openExport(file) : file;
  const names = typeof data === 'string' ? fromCsv(data) : fromJson(data);
  for (const raw of names) {
    const name = cleanArtist(raw);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

export const topArtists = (counts) =>
  [...counts].sort((a, b) => b[1] - a[1]).slice(0, OUTSIDE_LIMIT).map(([name, plays]) => ({ name, plays }));

// ---------- รายเพลงจาก Takeout ----------
function sharedStart(a, b) {
  let at = 0;
  while (at < a.length && a[at] === b[at]) at += 1;
  return a.slice(0, at);
}

// Takeout เขียนชื่อเป็นประโยคตามภาษาบัญชี ("Watched ชื่อเพลง") · ภาษาอื่นหาจากส่วนที่ทุกชื่อในไฟล์มีเหมือนกัน
function titleCleaner(titles) {
  const all = [...new Set(titles)].map((title) => [...title]);
  let [head, tail] = [0, 0];
  if (all.length >= WRAP_MIN_TITLES) {
    head = all.reduce(sharedStart).length;
    tail = all.map((title) => title.slice(head).reverse()).reduce(sharedStart).length;
  }
  return (title) => [...title].slice(head, tail ? -tail : undefined).join('').replace(/^Watched /, '').trim();
}

function listenOf(row, now) {
  const videoId = /[?&]v=([\w-]{11})(?:[&#]|$)/.exec(row?.titleUrl)?.[1];
  const channel = cleanArtist(row?.subtitles?.[0]?.name); // คลิปที่ถูกลบไม่มีชื่อช่อง เล่นไม่ได้แล้ว
  const at = Date.parse(row?.time);
  if (!videoId || !channel || !(at >= 0) || typeof row.title !== 'string') return null;
  return { videoId, title: row.title, channel, at: Math.min(at, now) };
}

/** ผลของ openExport หลายไฟล์ → เพลงละรายการ { videoId, title, channel, at ฟังล่าสุด, plays } */
export function heardSongs(files, now = Date.now()) {
  const listens = new Map(); // ไฟล์ที่ช่วงเวลาทับกันมีการฟังครั้งเดิมซ้ำ
  for (const row of files.filter(Array.isArray).flat()) {
    const listen = isMusicRow(row) && listenOf(row, now);
    if (listen) listens.set(`${listen.videoId} ${listen.at}`, listen);
  }
  const clean = titleCleaner([...listens.values()].map((x) => x.title));
  const songs = new Map();
  for (const listen of listens.values()) {
    const before = songs.get(listen.videoId);
    const latest = before?.at >= listen.at ? before : { ...listen, title: clean(listen.title) || listen.title };
    songs.set(listen.videoId, { ...latest, plays: (before?.plays ?? 0) + 1 });
  }
  return [...songs.values()];
}

/** ใส่หรืออัปเดตเพลย์ลิสต์ฟังบ่อย · เพลงเดิมในรายการที่ไม่ติดอันดับแล้วต่อท้าย เพราะผู้ใช้อาจเพิ่มเอง */
export function withOften(lists, songs) {
  const top = songs.filter((song) => song.plays >= OFTEN_MIN_PLAYS)
    .sort((a, b) => b.plays - a.plays || b.at - a.at).slice(0, OFTEN_LIMIT).map(track);
  if (!top.length) return lists;
  const ids = new Set(top.map((song) => song.videoId));
  const before = lists.find((list) => list.name === OFTEN_NAME)?.items ?? [];
  const often = { name: OFTEN_NAME, items: [...top, ...before.filter((song) => !ids.has(song.videoId))].slice(0, LIST_MAX) };
  return lists.some((list) => list.name === OFTEN_NAME)
    ? lists.map((list) => (list.name === OFTEN_NAME ? often : list)) : [...lists, often];
}
