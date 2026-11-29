// เนื้อเพลงแบบมีเวลากำกับ (LRC) จาก LRCLIB — ฟรี ไม่ต้องมี key
// docs: https://lrclib.net/docs
// ทำฝั่ง server (ไม่ให้ browser ยิงตรง) เพราะ: cache ร่วมกันทั้งห้อง คนในห้องขอเพลงเดียวกันยิงจริงแค่ครั้งเดียว
// และตั้ง User-Agent ตามที่ LRCLIB ขอได้ (browser ตั้งเองไม่ได้)
const LRCLIB_URL = 'https://lrclib.net/api/search';
const USER_AGENT = 'listen-together/0.1 (personal project)';
const FETCH_TIMEOUT_MS = 6000;
const CACHE_MAX = 300;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
// ความยาวต่างกันเกินนี้ = น่าจะเป็นคนละเวอร์ชัน (live/remix) → ไม่ใช้เนื้อแบบซิงค์ เพราะเวลาจะคลาดทั้งเพลง
// เผื่อไว้กว้างหน่อย เพราะ MV มักมีฉากเปิด/ปิดยาวกว่าเพลงในอัลบั้ม
const MAX_DURATION_GAP_SEC = 45;
const MAX_LINES = 400;

const TOPIC_RE = /\s*-\s*Topic$/i;
const TIMESTAMP_RE = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
// LRCLIB ค้นแบบ "ต้องเจอทุกคำ" → คำเกินมาคำเดียวก็ได้ 0 ผล (ลองจริง 2026-11-26: "ปลายทาง Visualizer" = 0, "ปลายทาง" = 11)
// cleanTitle ล้างคำพวก official/mv ไปแล้ว ที่นี่ล้างเพิ่มเฉพาะคำที่ทำให้ค้นเนื้อพลาด (ไม่แตะ cleanTitle เพราะใช้กับ dedupe ด้วย)
const LYRIC_NOISE_RE = /\b(?:m\/v|visuali[sz]er|teaser|performance|special clip)\b/gi;
// ไม่ใช้ cleanTitle ของ youtube.js เพราะมันตัดคำว่า audio/music ทิ้งทุกที่ → "Bedroom Audio" เหลือ "Bedroom"
// แล้วไปเจอเนื้อของวงฝรั่งชื่อ Bedroom (เจอจริง 2026-11-29) ที่นี่เลยตัดเฉพาะวงเล็บ + วลี "official ..." + คำที่ไม่มีทางเป็นชื่อเพลง
const BRACKETS_RE = /[(\[【「《][^)\]】」》]*[)\]】」》]/g;
const OFFICIAL_RE = /\bofficial(?:\s+(?:music\s+video|lyrics?\s+video|lyrics?|mv|m\/v|audio|video|visuali[sz]er))?\b/gi;
const SAFE_NOISE_RE = /\b(?:mv|4k|hd|remaster(?:ed)?|live)\b/gi;
// "ไม่บอกเธอ Ost.Hormones" → ชื่อละคร/หนังไม่อยู่ในชื่อเพลงของ LRCLIB
const OST_RE = /\s+o\.?s\.?t\b\.?[^-–|]*/gi;
// "feat. X" / "ft. X" ไปจนจบท่อน — ศิลปินรับเชิญมักไม่อยู่ในชื่อเพลงของ LRCLIB
const FEAT_RE = /\s(?:feat\.?|ft\.?)\s[^-–|]*/gi;
const PART_SPLIT_RE = /\s[-–|]\s/;
const MAX_QUERIES = 3;

const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s\-–|]+|[\s\-–|]+$/g, '').trim();
const songOnly = (title) =>
  tidy(
    String(title ?? '')
      .replace(BRACKETS_RE, ' ')
      .replace(OFFICIAL_RE, ' ')
      .replace(SAFE_NOISE_RE, ' ')
      .replace(LYRIC_NOISE_RE, ' ')
      .replace(FEAT_RE, ' ')
      .replace(OST_RE, ' '),
  );

// คำค้นหลัก: ช่อง "<ศิลปิน> - Topic" ของ YouTube Music ชื่อเพลงมักไม่มีศิลปิน → ต่อชื่อศิลปินเข้าไป
// ช่องอื่น (ค่าย/คนอัปโหลด) ชื่อคลิปมักมีศิลปินอยู่แล้ว ส่วนชื่อช่องมักไม่ใช่ศิลปิน → ใช้แค่ชื่อเพลงที่ล้างแล้ว
export function lyricsQuery(title, channel) {
  const song = songOnly(title);
  const ch = String(channel ?? '');
  if (TOPIC_RE.test(ch)) return `${song} ${ch.replace(TOPIC_RE, '').trim()}`.trim();
  return song;
}

// คำค้นสำรองเรียงตามลำดับที่ลอง: คำหลัก → แต่ละท่อนของ "ศิลปิน - เพลง" → ชื่อเพลงล้วน
// ใช้ตอนคำหลักไม่เจอ เช่น LRCLIB สะกดชื่อศิลปินคนละแบบ ("บอดี้สแลม") หรือชื่อคลิปมีท่อนเกิน
export function lyricsQueries(title, channel) {
  const song = songOnly(title);
  const parts = song.split(PART_SPLIT_RE).map(tidy).filter(Boolean);
  const all = [lyricsQuery(title, channel), ...(parts.length > 1 ? parts : []), song].filter(Boolean);
  return [...new Set(all)].slice(0, MAX_QUERIES);
}

// "[00:14.60][01:20.10] ข้อความ" → [{ t: 14.6, text }, { t: 80.1, text }] เรียงตามเวลา
// บรรทัดว่าง (ช่วงดนตรี) เก็บไว้เป็น text '' — หน้าเว็บโชว์เป็นจุด ♪ ให้รู้ว่ากำลังอยู่ช่วงไม่มีเนื้อ
export function parseLrc(lrc) {
  const lines = [];
  for (const raw of String(lrc ?? '').split(/\r?\n/)) {
    const stamps = [...raw.matchAll(TIMESTAMP_RE)];
    if (!stamps.length) continue; // บรรทัด metadata เช่น [ar:...] ไม่ใช่เวลา → ข้าม
    const text = raw.replace(TIMESTAMP_RE, '').trim();
    for (const [, min, sec] of stamps) {
      lines.push({ t: Number(min) * 60 + Number(sec.replace(':', '.')), text });
    }
  }
  lines.sort((a, b) => a.t - b.t);
  return lines.slice(0, MAX_LINES);
}

const gapOf = (row, duration) => (duration > 0 && row.duration > 0 ? Math.abs(row.duration - duration) : 0);

// เทียบชื่อแบบไม่สนตัวพิมพ์/ช่องว่าง/เครื่องหมาย · \p{M} = สระ/วรรณยุกต์ไทย ต้องเก็บไว้
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const MIN_MATCH_LEN = 2;

// ชื่อเพลงในผล LRCLIB ตรงกับคลิปไหม — LRCLIB คืนผลเมื่อเจอคำครบ ไม่สนว่าคำนั้นเป็นชื่อศิลปินหรือชื่อเพลง
// เลยได้เนื้อคนละเพลงของศิลปินเดียวกัน (หรือวงชื่อคล้ายกัน) มาได้ → ต้องมีท่อนที่ไม่ใช่ชื่อศิลปินตรงกับชื่อเพลงจริง
// ไม่ได้ส่ง want มา = ไม่กรอง (คงพฤติกรรมเดิม)
function titleMatches(row, want) {
  if (!want?.title) return true;
  const artist = norm(row.artistName);
  const track = artist ? norm(row.trackName).replace(artist, '') : norm(row.trackName);
  if (track.length < MIN_MATCH_LEN) return false;
  return songOnly(want.title)
    .split(PART_SPLIT_RE)
    .map(norm)
    .filter((part) => part.length >= MIN_MATCH_LEN && part !== artist)
    .some((part) => track.includes(part) || part.includes(track));
}

// เวลาบรรทัดแรกที่มีเนื้อ — ใช้ดูว่าแต่ละชุดบน LRCLIB จับเวลาตรงกันไหม
function firstVocalAt(row) {
  const line = parseLrc(row.syncedLyrics).find((l) => l.text);
  return line ? line.t : null;
}
const AGREE_SEC = 1;

const result = (row, synced) => ({
  synced,
  plain: synced ? null : String(row.plainLyrics).slice(0, 8000),
  track: row.trackName,
  artist: row.artistName,
  duration: row.duration || 0, // หน้าเว็บใช้เทียบกับความยาวคลิป → เตือนว่า MV มีฉากเปิดยาว
});

// เลือกผลที่ดีที่สุด: ชื่อตรง + มีเนื้อแบบซิงค์ + เวลาตรงกับชุดส่วนใหญ่ + ความยาวใกล้เพลงที่เล่นอยู่
// ทำไมดูเสียงข้างมาก: เพลงเดียวกันมีคนอัป LRC หลายชุด บางชุดจับเวลาเพี้ยนไป 10 วิทั้งเพลง (แพ้ทาง: 3 ชุดเริ่ม 19.7 วิ · 2 ชุดเริ่ม 9.9 วิ)
// ไม่มีแบบซิงค์ที่ความยาวใกล้พอ → ถอยไปใช้เนื้อธรรมดา (โชว์ได้แต่ไม่วิ่งตาม)
export function pickLyrics(rows, duration, want) {
  const list = Array.isArray(rows) ? rows.filter((row) => row && !row.instrumental && titleMatches(row, want)) : [];
  const synced = list
    .filter((row) => row.syncedLyrics && gapOf(row, duration) <= MAX_DURATION_GAP_SEC)
    .map((row) => ({ row, at: firstVocalAt(row) }));
  const agreeing = ({ at }) =>
    at === null ? 0 : synced.filter((o) => o.at !== null && Math.abs(o.at - at) <= AGREE_SEC).length;
  synced.sort((a, b) => agreeing(b) - agreeing(a) || gapOf(a.row, duration) - gapOf(b.row, duration));
  if (synced.length) return result(synced[0].row, parseLrc(synced[0].row.syncedLyrics));
  const plain = list.find((row) => row.plainLyrics);
  return plain ? result(plain, null) : null;
}

const cache = new Map(); // key → { at, value }

function readCache(key, now) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (now - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function writeCache(key, value, now) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { at: now, value });
}

// คืน { synced, plain, track, artist } หรือ null (หาไม่เจอ — cache ผล null ด้วย กันยิงซ้ำเพลงที่ไม่มีเนื้อ)
async function searchLrclib(query, fetchImpl) {
  const res = await fetchImpl(`${LRCLIB_URL}?${new URLSearchParams({ q: query })}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`LRCLIB ตอบกลับ ${res.status}`);
    err.status = res.status;
    throw err; // พังชั่วคราว → ไม่ cache จะได้ลองใหม่ได้
  }
  return res.json();
}

export async function findLyrics({ videoId, title, channel, duration }, fetchImpl = fetch) {
  const queries = lyricsQueries(title, channel);
  if (!queries.length) return null;
  // ความยาวปัดเป็นช่วง 10 วิ ให้ทุกเครื่องในห้องได้ key เดียวกัน (แต่ละเครื่องอ่าน duration ต่างกันเศษวินาที)
  const key = `${videoId}:${Math.round(duration / 10)}`;
  const now = Date.now();
  const cached = readCache(key, now);
  if (cached !== undefined) return cached;

  // ลองทีละคำค้น หยุดที่อันแรกที่ได้เนื้อ · ไม่เจอเลยก็ cache null (ยิงมากสุด MAX_QUERIES ครั้งต่อเพลงต่อ 6 ชม.)
  let value = null;
  for (const query of queries) {
    value = pickLyrics(await searchLrclib(query, fetchImpl), duration, { title, channel });
    if (value) break;
  }
  writeCache(key, value, now);
  return value;
}
