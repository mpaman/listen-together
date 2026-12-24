// "เพลงถัดไป" ของโหมดฟังคนเดียว: ผสมเพลงที่คนนี้ชอบกับเพลงใหม่ในแนวที่ฟังบ่อย (pure function ทั้งหมด ยกเว้น pickMix ที่รับ deps)
//
// ต่างจาก taste.js ตรงที่ taste.js จำแค่ในห้องนั้น (หายเมื่อปิดห้อง) ส่วนนี่ใช้คลังของบัญชี: ถูกใจ จำนวนครั้งที่ฟัง และเพลงที่ข้าม
// ขั้นตอน: เดาศิลปินที่ชอบ → ขอวิทยุของเพลงที่เล่นอยู่ + ของเพลงโปรดอีกเพลง → ให้คะแนน → สลับเพลงใหม่กับเพลงคุ้น
import { artistKey, buildContext, scoreCandidate, songKeys, withCandidates } from './taste.js';
import { thumbnailFor } from './youtube.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_LIFE_DAYS = 21; // เพลงที่ฟังเมื่อ 3 สัปดาห์ก่อนมีน้ำหนักครึ่งเดียว รสนิยมเปลี่ยนตามได้
const LIKE_WEIGHT = 2;
const SKIP_WEIGHT = 1.2;
const REST_MS = 2 * DAY_MS; // เพลงคุ้นที่เพิ่งฟังไป พักก่อนค่อยวนกลับมา
const MAX_PER_ARTIST = 2;
const SECOND_SEED_SHARE = 0.55; // เพลงโปรดช่วยเปิดแนว แต่อารมณ์ของเพลงที่เล่นอยู่ต้องนำ
const LIKING_WEIGHT = 2.5; // ศิลปินโปรดที่โผล่กลางวิทยุต้องแซงคนแปลกหน้าที่อยู่หัวรายการได้
const KNOWN_BONUS = 0.5; // เพลงในคลังที่ไม่ได้มาจากวิทยุ แต่ศิลปินเข้าแนวตอนนี้
const TASTE_MAX = 300;
const OUTSIDE_MAX = 200;
const EXPLORE = { base: 0.6, min: 0.3, max: 0.75 };

const isId = (v) => typeof v === 'string' && /^[\w-]{11}$/.test(v);
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 9999) : 0);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanTrack(raw) {
  if (!isId(raw?.videoId) || typeof raw.title !== 'string') return null;
  const at = Number.isSafeInteger(raw.at) ? raw.at : 0;
  return { videoId: raw.videoId, title: str(raw.title, 200), channel: str(raw.channel, 100), at, plays: count(raw.plays), skips: count(raw.skips) };
}
const cleanTracks = (raw) => (Array.isArray(raw) ? raw.slice(0, TASTE_MAX).map(cleanTrack).filter(Boolean) : []);

// หน้าเว็บส่งคลังมาให้ตอนเข้าโหมดฟังคนเดียว · อยู่ในหน่วยความจำของห้องนั้น ไม่ส่งต่อให้ใคร
export function cleanTaste(raw) {
  const outside = Array.isArray(raw?.outside) ? raw.outside.slice(0, OUTSIDE_MAX) : [];
  return {
    liked: cleanTracks(raw?.liked),
    history: cleanTracks(raw?.history),
    outside: outside.map((a) => ({ name: str(a?.name, 100).trim(), plays: count(a?.plays) })).filter((a) => a.name && a.plays),
  };
}

const decay = (at, now) => (at > 0 ? 0.5 ** (Math.max(0, now - at) / DAY_MS / HALF_LIFE_DAYS) : 0.5);

// ศิลปิน → ความชอบ -1..1 · บีบด้วย x/(|x|+3) กันศิลปินที่ฟังซ้ำร้อยรอบกลบคนอื่นหมด
export function artistAffinity(taste, now) {
  const raw = new Map();
  const add = (key, n) => key && raw.set(key, (raw.get(key) ?? 0) + n);
  for (const song of taste.liked) add(artistKey(song), LIKE_WEIGHT);
  for (const song of taste.history) {
    add(artistKey(song), Math.log2(1 + (song.plays || 1)) * decay(song.at, now) - song.skips * SKIP_WEIGHT);
  }
  for (const { name, plays } of taste.outside) add(artistKey({ channel: name }), Math.log2(1 + plays) / 2);
  return new Map([...raw].map(([key, n]) => [key, n / (Math.abs(n) + 3)]));
}

// สัดส่วนเพลงใหม่: ข้ามเพลงใหม่บ่อย = ขอเพลงคุ้นมากขึ้น · ฟังจบ = กล้าเสนอของใหม่เพิ่ม
export function exploreShare(roomHistory) {
  const tried = roomHistory.filter((h) => h.why === 'new').slice(-12);
  if (tried.length < 3) return EXPLORE.base;
  const skipped = tried.filter((h) => h.outcome === 'skipped').length / tried.length;
  return Math.min(EXPLORE.max, Math.max(EXPLORE.min, EXPLORE.max - skipped * 0.6));
}

// เพลงโปรดอีกหนึ่งเพลงไว้เปิดแนว: คนละศิลปินกับที่เล่นอยู่ สุ่มถ่วงน้ำหนักตามความชอบ
export function secondSeed(taste, current, affinity, rand = Math.random) {
  const own = artistKey(current);
  const pool = [...new Map([...taste.history, ...taste.liked].map((s) => [s.videoId, s])).values()]
    .map((song) => ({ song, w: affinity.get(artistKey(song)) ?? 0 }))
    .filter(({ song, w }) => w > 0.1 && artistKey(song) !== own && song.skips <= song.plays);
  let at = rand() * pool.reduce((sum, { w }) => sum + w, 0);
  for (const { song, w } of pool) {
    at -= w;
    if (at <= 0) return song;
  }
  return pool.at(-1)?.song ?? null;
}

// รวมวิทยุหลายชุด: อยู่ต้นรายการได้คะแนนสูง · โผล่หลายชุดได้คะแนนบวกกัน (เข้าทั้งอารมณ์ตอนนี้และแนวที่ชอบ)
function poolOf(radios, known, current) {
  const pool = new Map();
  for (const { songs, share } of radios) {
    songs.forEach((song, i) => {
      const score = 2 * share * (1 - i / songs.length);
      const had = pool.get(song.videoId);
      pool.set(song.videoId, { song, score: (had?.score ?? 0) + score });
    });
  }
  const near = new Set([artistKey(current), ...[...pool.values()].map(({ song }) => artistKey(song))]);
  for (const song of known) {
    if (!pool.has(song.videoId) && (!radios.length || near.has(artistKey(song)))) {
      pool.set(song.videoId, { song: { ...song, thumb: thumbnailFor(song.videoId) }, score: KNOWN_BONUS });
    }
  }
  return [...pool.values()];
}

/** เลือก want เพลง · คืน [{ videoId, title, channel, thumb, sec, why: 'new' | 'known' }] */
export function blend({ current, taste, roomHistory = [], queue = [], blocked = [], avoid = new Set(), radios, want, now }, rand = Math.random) {
  const affinity = artistAffinity(taste, now);
  const library = new Map([...taste.liked, ...taste.history].map((s) => [s.videoId, s])); // history ทับ liked เพราะมีเวลาและจำนวนครั้ง
  const songs = poolOf(radios, [...library.values()], current);
  const base = buildContext(roomHistory, queue, current, blocked);
  const ctx = withCandidates(base, songs.map(({ song }) => song));
  const knownCores = new Set([...library.values()].flatMap((s) => songKeys(s.title, ctx.artists)));
  const scored = [];
  for (const { song, score } of songs) {
    const heard = library.get(song.videoId);
    if (song.videoId === current.videoId || scoreCandidate(song, ctx) === null) continue;
    if (heard && (heard.skips > Math.max(1, heard.plays) || now - heard.at < REST_MS)) continue;
    const why = heard || songKeys(song.title, ctx.artists).some((key) => knownCores.has(key)) ? 'known' : 'new';
    const liking = affinity.get(artistKey(song)) ?? 0;
    const rank = score + liking * LIKING_WEIGHT - (avoid.has(song.videoId) ? 3 : 0) + rand() * 0.4;
    scored.push({ song, why, rank, keys: songKeys(song.title, ctx.artists) });
  }
  scored.sort((a, b) => b.rank - a.rank);
  return arrange(scored, want, exploreShare(roomHistory));
}

// หยิบทีละเพลงให้สัดส่วนใหม่:คุ้นใกล้เป้าเสมอ · ศิลปินเดียวกันไม่ติดกันและไม่เกิน MAX_PER_ARTIST จนกว่าจะไม่เหลือตัวเลือก
function arrange(scored, want, share) {
  const rest = [...scored];
  const picked = [];
  const cores = new Set();
  const perArtist = new Map();
  let fresh = 0;
  const allowed = (c, strict) => !c.keys.some((key) => cores.has(key))
    && (!strict || ((perArtist.get(artistKey(c.song)) ?? 0) < MAX_PER_ARTIST && artistKey(c.song) !== artistKey(picked.at(-1))));
  while (picked.length < want) {
    const wantWhy = fresh < share * (picked.length + 1) ? 'new' : 'known';
    const next = rest.find((c) => c.why === wantWhy && allowed(c, true)) ?? rest.find((c) => allowed(c, true)) ?? rest.find((c) => allowed(c, false));
    if (!next) break;
    rest.splice(rest.indexOf(next), 1);
    for (const key of next.keys) cores.add(key);
    const key = artistKey(next.song);
    perArtist.set(key, (perArtist.get(key) ?? 0) + 1);
    if (next.why === 'new') fresh += 1;
    const { videoId, title, channel, thumb, sec } = next.song;
    picked.push({ videoId, title, channel, thumb, sec, why: next.why });
  }
  return picked;
}

// ศิลปินจากแอปอื่น (ไฟล์ที่ผู้ใช้นำเข้าเอง) ยังไม่มีคลิป → ค้นหนึ่งเพลงมาเป็นตัวเปิดแนว ใช้ตอนคลังในเว็บยังบาง
async function outsideSeed(taste, findSongs, rand) {
  const top = taste.outside.slice(0, 30);
  if (!top.length || !findSongs) return null;
  const { name } = top[Math.floor(rand() * top.length)];
  return (await findSongs(name)).find((song) => artistKey(song) === artistKey({ channel: name })) ?? null;
}

/** deps: radio(videoId) → เพลง[] · findSongs(คำค้น) → เพลง[] · วิทยุพังทุกชุดยังได้เพลงคุ้นจากคลัง */
export async function pickMix(input, { radio, findSongs, onError = () => {}, rand = Math.random }) {
  const { current, taste, now } = input;
  const favourite = secondSeed(taste, current, artistAffinity(taste, now), rand);
  const useOutside = taste.outside.length > 0 && (!favourite || rand() < 0.35);
  const attempt = (job) => job.catch((err) => {
    onError(err);
    return [];
  });
  const other = async () => {
    const seed = (useOutside && await outsideSeed(taste, findSongs, rand)) || favourite;
    return seed ? radio(seed.videoId) : [];
  };
  const [main, side] = await Promise.all([attempt(radio(current.videoId)), attempt(other())]);
  const radios = [{ songs: main, share: 1 }, { songs: side, share: SECOND_SEED_SHARE }].filter(({ songs }) => songs.length);
  return blend({ ...input, radios }, rand);
}
