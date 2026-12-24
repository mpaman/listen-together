// ค้นเพลงและเดาคำค้นจาก YouTube Music (InnerTube ตัวเดียวกับ ytmusic.js)
// ทำไมไม่ใช้ Data API เป็นหลัก: ค้น 1 ครั้งกิน 100 หน่วย (วันละ ~100 ครั้งทั้งเว็บ) และผลปนคลิปที่ไม่ใช่เพลง
// ส่วนตัวนี้ได้เพลงจริงพร้อมชื่อศิลปินและความยาว ไม่กินโควตา · ไม่ใช่ API ทางการ ผู้เรียกต้องมีทางสำรองเสมอ
import { isVideoId, thumbnailFor } from './youtube.js';
import { callMusic, parseClock } from './ytmusic.js';
import { isJunk } from './taste.js';
import { createGoogleTerms } from './google-terms.js';

// ตัวกรองหน้าค้นหาของ YouTube Music: แท็บ "เพลง" กับแท็บ "วิดีโอ" (ไลฟ์/คัฟเวอร์ที่ไม่มีในแท็บเพลง)
const FILTER = { songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', videos: 'EgWKAQIQAWoKEAkQChAFEAMQBA==' };
const SONGS_MAX = 14;
const VIDEOS_MAX = 10;
const MV = 'MUSIC_VIDEO_TYPE_OMV'; // มิวสิกวิดีโอทางการ · แท็บเพลงเป็นคลิปเสียงล้วน (ATV) มีแค่ภาพปกนิ่ง
const TERMS_MAX = 7;
// บน Render กว่า 403 จะตอบใช้ 5-10 วิ คนพิมพ์ไม่รอขนาดนั้น เกินนี้ไปถามทางสำรองเลย
const TERMS_WAIT_MS = 1200;
const MAX_SEC = 3 * 60 * 60; // คนค้นเองอาจอยากได้คอนเสิร์ตยาว ๆ จึงไม่ตัดที่ 10 นาทีแบบเพลงที่ระบบเลือกให้
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 300;

const runsOf = (row, i) => row?.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
const textOf = (runs) => runs.map((run) => run.text ?? '').join('');

// แถวผลค้น → เพลง · คอลัมน์สอง = "ศิลปิน • อัลบั้ม • 3:45" (เพลง) หรือ "ช่อง • ยอดวิว • 3:45" (วิดีโอ)
export function parseRow(row) {
  const title = runsOf(row, 0);
  const videoId = row?.playlistItemData?.videoId ?? title[0]?.navigationEndpoint?.watchEndpoint?.videoId;
  const parts = textOf(runsOf(row, 1)).split(' • ').map((part) => part.trim());
  const sec = parseClock(parts.at(-1));
  if (!isVideoId(videoId) || !title.length || sec <= 0 || sec > MAX_SEC) return null;
  const type = title[0]?.navigationEndpoint?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType;
  return { videoId, title: textOf(title), channel: parts.length > 1 ? parts[0] : '', thumb: thumbnailFor(videoId), sec, ...(type === MV && { mv: true }) };
}

export function parseSearch(json) {
  const sections = json?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];
  return sections
    .flatMap((section) => section.musicShelfRenderer?.contents ?? [])
    .map((entry) => parseRow(entry.musicResponsiveListItemRenderer))
    .filter(Boolean);
}

export function parseTerms(json) {
  return (json?.contents ?? [])
    .flatMap((section) => section.searchSuggestionsSectionRenderer?.contents ?? [])
    .map((entry) => textOf(entry.searchSuggestionRenderer?.suggestion?.runs ?? []))
    .filter(Boolean)
    .slice(0, TERMS_MAX);
}

// เพลงจริงมาก่อน แล้วต่อด้วยวิดีโอที่ไม่ซ้ำ · ผู้ใช้ค้นคำว่า cover/karaoke เอง = อยากได้ของแบบนั้น จึงไม่กรอง
export function mergeResults(songs, videos, query) {
  const wantsAny = isJunk(query);
  const seen = new Set();
  const fresh = (item) => !seen.has(item.videoId) && Boolean(seen.add(item.videoId));
  const first = songs.filter(fresh).slice(0, SONGS_MAX);
  const rest = videos.filter((item) => fresh(item) && (wantsAny || !isJunk(item.title)));
  const extra = [...rest.filter((item) => item.mv), ...rest.filter((item) => !item.mv)].slice(0, VIDEOS_MAX);
  return [...first, ...extra];
}

const flat = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const bare = (title) => flat(String(title ?? '').replace(/[([].*$/, '')) || flat(title);

/** MV ของเพลงนี้ · ต้องตรงทั้งชื่อเพลงและศิลปิน ไม่มีก็คือไม่มี ดีกว่าเปิดเพลงอื่นให้ */
export function pickMv(videos, { title, artist }) {
  const name = bare(title);
  const who = flat(artist);
  if (!name || !who) return null;
  return videos.find((item) => {
    const by = flat(item.channel);
    return item.mv && flat(item.title).includes(name) && ((by && (by.includes(who) || who.includes(by))) || flat(item.title).includes(who));
  }) ?? null;
}

// รอไม่เกิน ms · ตัวงานเดิมวิ่งต่อจนจบ callMusic จึงยังจับ 403 แล้วพักแหล่งได้ตามปกติ
function within(promise, ms) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`ช้าเกิน ${ms} ms`)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

export function createMusicSearch({ call = callMusic, now = Date.now, log = console.error, backupTerms = createGoogleTerms({ log }), termsWaitMs = TERMS_WAIT_MS } = {}) {
  const cache = new Map();
  let termsOnBackup = false;

  // log เฉพาะตอนสลับแหล่ง ไม่งั้นขึ้นทุกตัวอักษรที่คนพิมพ์
  function noteTermsSource(onBackup, reason = '') {
    if (termsOnBackup === onBackup) return;
    termsOnBackup = onBackup;
    log(onBackup ? `[terms] ใช้คำแนะนำจาก Google แทน — ${reason}` : '[terms] กลับมาใช้ YouTube Music');
  }

  async function loadTerms(input) {
    try {
      const found = parseTerms(await within(call('music/get_search_suggestions', { input }), termsWaitMs));
      noteTermsSource(false);
      if (found.length) return found;
    } catch (err) {
      noteTermsSource(true, err.message);
    }
    return (await backupTerms(input)).slice(0, TERMS_MAX);
  }

  async function cached(key, load) {
    const hit = cache.get(key);
    if (hit && now() - hit.at < CACHE_TTL_MS) return hit.value;
    const value = await load();
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    if (value.length) cache.set(key, { at: now(), value });
    return value;
  }

  const find = async (query, filter) => parseSearch(await call('search', { query, params: FILTER[filter] }));

  return {
    songs: (query) => cached(`q:${query.toLowerCase()}`, async () => {
      // แท็บวิดีโอพังไม่ควรทำให้ผลเพลงหายไปด้วย
      const [songs, videos] = await Promise.all([find(query, 'songs'), find(query, 'videos').catch(() => [])]);
      return mergeResults(songs, videos, query);
    }),
    mv: async (song) => {
      const query = `${song.artist} ${song.title}`;
      return pickMv(await cached(`v:${query.toLowerCase()}`, () => find(query, 'videos')), song);
    },
    terms: (input) => cached(`t:${input.toLowerCase()}`, () => loadTerms(input)),
  };
}
