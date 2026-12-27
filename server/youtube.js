// คุยกับ YouTube ฝั่ง server เท่านั้น (API key ห้ามหลุดไปหน้าเว็บ)
//  - search(): ค้นผ่าน YouTube Data API v3 (ต้องมี YOUTUBE_API_KEY, โควต้าฟรี ~100 ครั้ง/วัน)
//  - resolveLink(): แปลงลิงก์ YouTube / YouTube Music เป็นข้อมูลเพลง ผ่าน oEmbed (ไม่ต้องใช้ key)

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
const SEARCH_CACHE_MAX = 300;
const FETCH_TIMEOUT_MS = 8000;
const SEARCH_MAX = 50; // ค้นหนึ่งครั้งกิน 100 หน่วยเท่ากันไม่ว่าขอกี่ผล จึงขอเต็มที่ API ให้

export const isVideoId = (value) => typeof value === 'string' && VIDEO_ID_RE.test(value);

// ---------- playlist ----------
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;
export const PLAYLIST_MAX = 100; // ดึงสูงสุดต่อครั้ง (2 หน้า × 50 = 2 หน่วยโควต้า)
const PLAYLIST_PAGE = 50;

// คืน id จากลิงก์ที่มี ?list= (youtube.com/playlist, watch?v=..&list=.., music.youtube.com) หรือ null
export function parsePlaylistId(input) {
  let url;
  try {
    const text = String(input ?? '').trim();
    url = new URL(text.startsWith('http') ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!YT_HOSTS.has(url.hostname.toLowerCase())) return null;
  const id = url.searchParams.get('list');
  return PLAYLIST_ID_RE.test(id ?? '') ? id : null;
}

// Mix ที่ YouTube สร้างให้อัตโนมัติ (RD...) API ไม่ยอมให้ดึงรายการ → บอกผู้ใช้แทนการ error งงๆ
export const isAutoMix = (playlistId) => playlistId.startsWith('RD');

// แปลงผลจาก playlistItems → รายการเพลง · ตัดคลิปที่ถูกลบ/ส่วนตัว (ไม่มีชื่อช่องเจ้าของ) และ id ซ้ำ
export function mapPlaylistItems(items) {
  const seen = new Set();
  const songs = [];
  for (const item of items ?? []) {
    const snippet = item?.snippet ?? {};
    const videoId = snippet.resourceId?.videoId;
    if (!isVideoId(videoId) || !snippet.videoOwnerChannelTitle || seen.has(videoId)) continue;
    seen.add(videoId);
    songs.push({
      videoId,
      title: decodeEntities(snippet.title),
      channel: decodeEntities(snippet.videoOwnerChannelTitle),
      thumb: thumbnailFor(videoId),
    });
  }
  return songs;
}

export async function fetchPlaylist(playlistId, apiKey) {
  const raw = [];
  let pageToken = '';
  while (raw.length < PLAYLIST_MAX) {
    const params = new URLSearchParams({ part: 'snippet', playlistId, maxResults: String(PLAYLIST_PAGE), key: apiKey });
    if (pageToken) params.set('pageToken', pageToken);
    const data = await fetchJson(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`);
    raw.push(...(data.items ?? []));
    pageToken = data.nextPageToken ?? '';
    if (!pageToken) break;
  }
  return mapPlaylistItems(raw).slice(0, PLAYLIST_MAX);
}

export const thumbnailFor = (videoId) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

// รับได้ทั้ง id ล้วน, youtube.com/watch?v=, music.youtube.com/watch?v=, youtu.be/, /shorts/, /embed/
export function parseVideoId(input) {
  const text = String(input ?? '').trim();
  if (isVideoId(text)) return text;
  let url;
  try {
    url = new URL(text.startsWith('http') ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    return isVideoId(id) ? id : null;
  }
  if (!YT_HOSTS.has(host)) return null;
  const v = url.searchParams.get('v');
  if (isVideoId(v)) return v;
  const match = url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

// Data API ส่ง title มาแบบ HTML-escaped (เช่น &#39;) ต้องถอดก่อนส่งให้หน้าเว็บ
function decodeEntities(text) {
  return String(text ?? '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) {
    const err = new Error(`YouTube ตอบกลับ ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function resolveLink(input) {
  const videoId = parseVideoId(input);
  if (!videoId) return null;
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const data = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`);
  return {
    videoId,
    title: String(data.title ?? videoId),
    channel: String(data.author_name ?? ''),
    thumb: thumbnailFor(videoId),
  };
}

// cache ผลค้นในหน่วยความจำ — คำค้นซ้ำไม่กินโควต้า
const searchCache = new Map();

function readCache(key, now) {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (now - hit.at > SEARCH_CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  return hit.results;
}

function writeCache(key, results, now) {
  if (searchCache.size >= SEARCH_CACHE_MAX) searchCache.delete(searchCache.keys().next().value);
  searchCache.set(key, { at: now, results });
}

// ---------- ต่อเพลงแนวเดียวกัน ----------
// YouTube ปิด relatedToVideoId ไปแล้ว (2023) จึงค้นจากชื่อศิลปิน/เพลงตั้งต้นแทน (taste.js เลือกเพลงตั้งต้นจากรสนิยมห้อง)
const SONG_MIN_SEC = 60;
const SONG_MAX_SEC = 10 * 60; // ยาวกว่านี้มักเป็นคลิปรวมเพลง/LONGPLAY

// "PT3M45S" → 225
export function parseIsoDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(iso ?? ''));
  if (!m) return 0;
  const [, h = 0, min = 0, s = 0] = m;
  return Number(h) * 3600 + Number(min) * 60 + Number(s);
}

const BRACKETS_RE = /[(\[【「《][^)\]】」》]*[)\]】」》]/g;
const NOISE_RE = /\b(official|music|video|mv|lyrics?|audio|live|4k|remaster(ed)?|hd)\b/gi;

// ตัดวงเล็บ/คำประกอบออก: "ปลายทาง (ร้องสด) - Bodyslam【Official MV】" → "ปลายทาง - Bodyslam"
export function cleanTitle(title) {
  return String(title ?? '')
    .replace(BRACKETS_RE, ' ')
    .replace(NOISE_RE, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–|]+|[\s\-–|]+$/g, '')
    .trim();
}

export async function videoLengths(videoIds, apiKey) {
  const params = new URLSearchParams({ part: 'contentDetails', id: videoIds.join(','), key: apiKey });
  const data = await fetchJson(`https://www.googleapis.com/youtube/v3/videos?${params}`);
  return new Map((data.items ?? []).map((v) => [v.id, parseIsoDuration(v.contentDetails?.duration)]));
}

// ผลค้นของ query ที่ยังไม่อยู่ใน excludeVideoIds และยาวแบบเพลงปกติ (ไม่ใช่คลิปรวม/คลิปสั้น)
// คำค้น (taste.searchQueryFor) / การกรองของปลอม / ให้คะแนน / เลือกเพลง อยู่ที่ taste.js — ไฟล์นี้แค่คุยกับ YouTube
export async function suggestCandidates(query, excludeVideoIds, apiKey) {
  const fresh = (await search(query, apiKey)).filter((r) => !excludeVideoIds.has(r.videoId));
  return keepSongLength(fresh, apiKey);
}

// เหลือเฉพาะคลิปที่ยาวแบบเพลงปกติ (ถามความยาวทีเดียวทั้งชุด = 1 หน่วยโควตา)
export async function keepSongLength(items, apiKey) {
  if (items.length === 0) return [];
  const durations = await videoLengths(items.map((r) => r.videoId), apiKey);
  return items
    .map((r) => ({ ...r, sec: durations.get(r.videoId) ?? 0 }))
    .filter(({ sec }) => sec >= SONG_MIN_SEC && sec <= SONG_MAX_SEC);
}

export async function search(query, apiKey) {
  const key = query.trim().toLowerCase();
  const cached = readCache(key, Date.now());
  if (cached) return cached;

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoCategoryId: '10', // หมวด Music
    videoEmbeddable: 'true', // เอาเฉพาะเพลงที่ยอมให้ฝังในเว็บอื่น
    maxResults: String(SEARCH_MAX),
    q: query,
    key: apiKey,
  });
  const data = await fetchJson(`https://www.googleapis.com/youtube/v3/search?${params}`);
  const results = (data.items ?? [])
    .filter((item) => isVideoId(item?.id?.videoId))
    .map((item) => ({
      videoId: item.id.videoId,
      title: decodeEntities(item.snippet?.title),
      channel: decodeEntities(item.snippet?.channelTitle),
      thumb: thumbnailFor(item.id.videoId),
    }));
  writeCache(key, results, Date.now());
  return results;
}

// ---------- ชาร์ตเพลงยอดนิยม (Top 50) ----------
// videos?chart=mostPopular หมวดเพลง = "กำลังมาแรงบน YouTube" ของประเทศนั้น (ไม่ใช่ยอดสตรีมแบบ Spotify)
// เรียก 1 ครั้ง = 1 หน่วยโควตา ได้สูงสุด 50 คลิป (เอามากกว่านี้ต้องเปิดหน้าถัดไป หน้าละ 1 หน่วย) · API บังคับระบุประเทศ ไม่มีชาร์ตทั่วโลก
// TW = แทนชาร์ตจีน (Man 12-04): YouTube ใช้ในจีนแผ่นดินใหญ่ไม่ได้ ไม่มีชาร์ต CN · ไต้หวันได้เพลงจีนกลางเป็นหลัก
export const CHART_REGIONS = ['TH', 'US', 'KR', 'TW'];
const CHART_MAX = 50;
const CHART_TTL_MS = 3 * 60 * 60 * 1000; // ชาร์ตเปลี่ยนช้า ดึงใหม่ทุก 3 ชม. พอ (วันละไม่เกิน 8 หน่วยต่อประเทศ)
const chartCache = new Map(); // region → { at, items }
const chartInflight = new Map(); // region → Promise (หลายคนเปิดพร้อมกันยิง API ครั้งเดียว)

// คลิปที่เปิดในเว็บไม่ได้ / ยาวหรือสั้นผิดปกติ / ของปลอม (isJunk ส่งมาจาก taste.js กัน import วน)
export function mapChartItems(items, isJunk = () => false) {
  const songs = [];
  for (const v of items ?? []) {
    const sec = parseIsoDuration(v?.contentDetails?.duration);
    const title = decodeEntities(v?.snippet?.title);
    if (!isVideoId(v?.id) || v?.status?.embeddable === false) continue;
    if (sec < SONG_MIN_SEC || sec > SONG_MAX_SEC || isJunk(title)) continue;
    songs.push({ videoId: v.id, title, channel: decodeEntities(v.snippet?.channelTitle), thumb: thumbnailFor(v.id), sec });
  }
  return songs;
}

// รหัสคลิป (ไม่เกิน 50) → เพลงพร้อมชื่อ เรียงตามที่ขอ · 1 หน่วยต่อครั้ง
export async function describeVideos(videoIds, apiKey, isJunk) {
  const params = new URLSearchParams({ part: 'snippet,contentDetails,status', id: videoIds.join(','), maxResults: '50', key: apiKey });
  const data = await fetchJson(`https://www.googleapis.com/youtube/v3/videos?${params}`);
  const byId = new Map(mapChartItems(data.items, isJunk).map((song) => [song.videoId, song]));
  return videoIds.map((id) => byId.get(id)).filter(Boolean);
}

async function loadChart(region, apiKey, isJunk) {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,status',
    chart: 'mostPopular',
    videoCategoryId: '10',
    regionCode: region,
    maxResults: String(CHART_MAX),
    key: apiKey,
  });
  const data = await fetchJson(`https://www.googleapis.com/youtube/v3/videos?${params}`);
  return mapChartItems(data.items, isJunk);
}

// คืน { items, updatedAt } · ดึงไม่สำเร็จแต่มีของเก่า → ส่งของเก่า (ชาร์ตเก่าไม่กี่ชั่วโมงดีกว่าว่าง)
export async function fetchTopChart(region, apiKey, { isJunk, now = Date.now() } = {}) {
  const hit = chartCache.get(region);
  if (hit && now - hit.at < CHART_TTL_MS) return { items: hit.items, updatedAt: hit.at };
  if (!chartInflight.has(region)) {
    const job = loadChart(region, apiKey, isJunk)
      .then((items) => {
        chartCache.set(region, { at: now, items });
        return { items, updatedAt: now };
      })
      .finally(() => chartInflight.delete(region));
    chartInflight.set(region, job);
  }
  try {
    return await chartInflight.get(region);
  } catch (err) {
    if (hit) return { items: hit.items, updatedAt: hit.at };
    throw err;
  }
}
