// คิว "เพลงถัดไป" ของ YouTube (วิทยุของเพลงนั้น) — ใช้ต่อเพลงแนวเดียวกัน
// ทำไมใช้ตัวนี้: YouTube Data API ปิด relatedToVideoId ไปแล้ว (2023) การค้นจากชื่อศิลปินเลยได้แต่ศิลปินเดิมวน
// ส่วนตัวนี้ได้คิวเดียวกับที่ YouTube ต่อให้จริง เพลงไทยก็ดี และไม่กินโควตา Data API
// ⚠️ เป็น API ภายใน (InnerTube) ไม่ใช่ทางการ — YouTube เปลี่ยนเมื่อไหร่ก็พังได้ → autofill.js ต้องถอยไป Last.fm / ค้นชื่อศิลปินเสมอ
//
// มี 2 แหล่ง: music.youtube.com (คิว YouTube Music) กับ www.youtube.com (Mix ของ YouTube)
// เหตุที่ต้องมีสำรอง: บน Render (2026-11-29) music.youtube.com ไม่ตอบภายใน 6 วิทุกครั้ง ทั้งที่บนเครื่องตอบใน 0.6 วิ
// แหล่งไหนพังจะสลับไปใช้อีกแหล่งเป็นตัวแรก จะได้ไม่ต้องรอ timeout ทุกครั้ง
import { isVideoId } from './youtube.js';

const TIMEOUT_MS = 6000;
const SONG_MIN_SEC = 60;
const SONG_MAX_SEC = 10 * 60;
// Node ส่ง User-Agent เป็น "node" — คำขอจาก IP ของ data center ที่ไม่มี UA แบบ browser มีโอกาสโดนหน่วง
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// "3:45" / "1:02:03" → วินาที · อ่านไม่ออก = 0
export function parseClock(text) {
  const parts = String(text ?? '').split(':').map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return 0;
  return parts.reduce((sum, n) => sum * 60 + n, 0);
}

const runsText = (runs) => (runs ?? []).map((run) => run.text ?? '').join('');
const textOf = (node) => node?.simpleText ?? runsText(node?.runs);

// บรรทัดรอง "Bedroom Audio • 115M views • 317K likes" → ท่อนแรกคือศิลปิน
export function artistFromByline(byline) {
  return String(byline ?? '').split(' • ')[0].trim();
}

// แถวในคิว → เพลง · คลิปสั้น/ยาวเกิน (ตัวอย่าง/คลิปรวม) ทิ้ง
function toSong(r, channel) {
  if (!r || !isVideoId(r.videoId)) return null;
  const sec = parseClock(textOf(r.lengthText));
  if (sec < SONG_MIN_SEC || sec > SONG_MAX_SEC) return null;
  return { videoId: r.videoId, title: textOf(r.title), channel, thumb: `https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg`, sec };
}

// JSON ของ music.youtube.com → [{ videoId, title, channel, thumb, sec }] (pure, test ได้)
// channel = ชื่อศิลปิน เพราะ taste.js ใช้ชื่อช่องเป็นตัวแทนศิลปิน
export function parseUpNext(json) {
  const tabs = json?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs;
  const rows = tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents ?? [];
  return rows
    .map((row) => row.playlistPanelVideoRenderer ?? row.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer)
    .map((r) => toSong(r, artistFromByline(runsText(r?.longBylineText?.runs))))
    .filter(Boolean);
}

// JSON ของ www.youtube.com (Mix) → รูปแบบเดียวกัน · channel = ช่องที่อัปโหลด (อาจเป็นช่องค่าย taste.js รู้จักอยู่แล้ว)
export function parseWebMix(json) {
  const rows = json?.contents?.twoColumnWatchNextResults?.playlist?.playlist?.contents ?? [];
  return rows
    .map((row) => row.playlistPanelVideoRenderer)
    .map((r) => toSong(r, runsText(r?.shortBylineText?.runs).replace(/\s*-\s*Topic$/i, '')))
    .filter(Boolean);
}

export const SOURCES = {
  music: {
    url: 'https://music.youtube.com/youtubei/v1/next?prettyPrint=false',
    origin: 'https://music.youtube.com',
    // เวอร์ชัน client เก่าไปบ้าง YouTube ยังรับ ถ้าวันหนึ่งได้ 400 ให้ลองเปลี่ยนเป็นเลขวันที่ใหม่
    body: (videoId) => ({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241127.01.00', hl: 'en', gl: 'TH' } },
      videoId,
      playlistId: `RDAMVM${videoId}`,
      isAudioOnly: true,
      enablePersistentPlaylistPanel: true,
      tunerSettingValue: 'AUTOMIX_SETTING_NORMAL',
    }),
    parse: parseUpNext,
  },
  web: {
    url: 'https://www.youtube.com/youtubei/v1/next?prettyPrint=false',
    origin: 'https://www.youtube.com',
    body: (videoId) => ({
      context: { client: { clientName: 'WEB', clientVersion: '2.20241126.01.00', hl: 'en', gl: 'TH' } },
      videoId,
      playlistId: `RD${videoId}`,
    }),
    parse: parseWebMix,
  },
};

async function fetchFrom(name, videoId, fetchImpl, { userAgent = true, timeoutMs = TIMEOUT_MS } = {}) {
  const src = SOURCES[name];
  const headers = { 'content-type': 'application/json', origin: src.origin };
  if (userAgent) headers['user-agent'] = BROWSER_UA;
  const res = await fetchImpl(src.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(src.body(videoId)),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const err = new Error(`${name} ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return src.parse(await res.json());
}

// error ของ fetch ซ่อนสาเหตุจริงไว้ใน cause (เช่น ECONNRESET / ENETUNREACH) → ดึงออกมาให้เห็นใน log
const reasonOf = (err) => [err?.name, err?.message, err?.cause?.code].filter(Boolean).join(' / ');

let order = ['music', 'web']; // แหล่งที่ใช้ได้ล่าสุดอยู่หน้า
// 403 = YouTube บล็อก IP ของเครื่องนี้ (เจอบน Render 2026-11-29 ทุกแหล่งทุกแบบ) ไม่ใช่พังชั่วคราว
// → พักแหล่งนั้นไว้ ไม่งั้นทุกรอบเติมคิวต้องเสีย ~12 วิรอ 403 ก่อนถอยไป Last.fm
// พักแค่ชั่วคราว เผื่อ Render ย้าย IP หรือ YouTube ปลดบล็อก จะกลับมาใช้ได้เอง
export const BLOCK_MS = 6 * 60 * 60 * 1000;
const BLOCKED_STATUS = 403;
// timeout ก็พักด้วยแต่สั้นกว่า: บน Render 403 บางทีตอบช้าเกิน 6 วิเลยกลายเป็น timeout (log 2026-12-05)
// ถ้าไม่พัก ทุกรอบเติมคิว/แถบแนะนำต้องรอ 6 วิฟรี · 429 ยังไม่พัก (โดนจำกัดชั่วคราว รอบหน้าอาจผ่าน)
export const TIMEOUT_PAUSE_MS = 30 * 60 * 1000;
let blockedUntil = {}; // ชื่อแหล่ง → เวลาที่พ้นช่วงพัก

function pause(name, err, at) {
  if (err.status === BLOCKED_STATUS) blockedUntil = { ...blockedUntil, [name]: at + BLOCK_MS };
  else if (err.name === 'TimeoutError') blockedUntil = { ...blockedUntil, [name]: at + TIMEOUT_PAUSE_MS };
}

// ลองทีละแหล่ง · ได้เพลงจากแหล่งไหนก็จบ · พังหมด → throw ให้ autofill ถอยไปขั้นถัดไป
export async function fetchUpNext(videoId, fetchImpl = fetch, log = () => {}, now = Date.now) {
  if (!isVideoId(videoId)) return [];
  const ready = order.filter((name) => !(blockedUntil[name] > now()));
  if (!ready.length) throw new Error('ทุกแหล่งพักอยู่ (โดนบล็อก 403 / timeout)');
  const errors = [];
  for (const name of ready) {
    const t0 = Date.now();
    try {
      const songs = await fetchFrom(name, videoId, fetchImpl);
      if (songs.length) {
        if (order[0] !== name) order = [name, ...order.filter((n) => n !== name)];
        return songs;
      }
      errors.push(`${name}: ว่าง`);
    } catch (err) {
      pause(name, err, now());
      errors.push(`${name}: ${reasonOf(err)} (${Date.now() - t0} ms)`);
      log(`[ytmusic] ${errors.at(-1)}`);
    }
  }
  throw new Error(`ไม่มีแหล่งไหนตอบ — ${errors.join(' · ')}`);
}

// เรียก endpoint อื่นของ YouTube Music (ค้นหา / เดาคำค้น) โดยใช้กติกาพักแหล่งเดียวกับคิวเพลงถัดไป
// ใช้ภาษาเดียวกับคิวเพลงถัดไป (hl: en) ไม่งั้นศิลปินคนเดียวได้สองชื่อ ("ทิลลี่ เบิร์ด" / "Tilly Birds") แล้วนับรสนิยมแยกกัน
// โดน 403 ที่ทางหนึ่ง = IP นี้โดนทั้งโดเมน ไม่ต้องให้อีกทางไปรอ 403 ซ้ำ
export async function callMusic(path, payload, fetchImpl = fetch, now = Date.now) {
  if (blockedUntil.music > now()) throw new Error('YouTube Music พักอยู่ (โดนบล็อก 403 / timeout)');
  const { origin, body } = SOURCES.music;
  try {
    const res = await fetchImpl(`${origin}/youtubei/v1/${path}?prettyPrint=false`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'user-agent': BROWSER_UA },
      body: JSON.stringify({ context: body('').context, ...payload }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw Object.assign(new Error(`music ${path} ${res.status}`), { status: res.status });
    return await res.json();
  } catch (err) {
    pause('music', err, now());
    throw err;
  }
}

export const resetSourceOrder = () => {
  order = ['music', 'web'];
  blockedUntil = {};
};

// ตอนเปิด server: ลองทุกแหล่ง ทั้งมีและไม่มี UA แบบ browser แล้วบันทึกเวลา → อ่านจาก log ของ Render ว่าแหล่งไหนใช้ได้จริงบนเครื่องนั้น
// timeout ยาวกว่าตอนใช้งานจริง เพื่อดูว่า "ช้า" หรือ "ไม่ตอบเลย"
export async function probeSources(log = console.log, fetchImpl = fetch) {
  const seed = 'dQw4w9WgXcQ';
  for (const name of Object.keys(SOURCES)) {
    for (const userAgent of [true, false]) {
      const t0 = Date.now();
      try {
        const songs = await fetchFrom(name, seed, fetchImpl, { userAgent, timeoutMs: 20_000 });
        log(`[ytmusic:probe] ${name} ua=${userAgent} ok ${songs.length} เพลง ${Date.now() - t0} ms`);
      } catch (err) {
        log(`[ytmusic:probe] ${name} ua=${userAgent} FAIL ${reasonOf(err)} ${Date.now() - t0} ms`);
      }
    }
  }
}
