// ชื่อเพลงกับชื่อศิลปินที่โชว์ในเว็บ · ชื่อคลิป YouTube มักรวมศิลปิน ชื่อเพลง และคำประกอบคลิปไว้ด้วยกัน
// เดาไม่ออกว่าฝั่งไหนคือศิลปิน = โชว์ชื่อเต็ม ดีกว่าตัดชื่อเพลงทิ้ง
const NOISE = 'official|mv|m\\/v|music video|lyrics?|lyric video|audio|visuali[sz]er|4k|hd|remaster(?:ed)?|(?:orchestra )?live session|stripped';
// ตัดเฉพาะวงเล็บที่เป็นคำประกอบคลิป · วงเล็บที่เป็นส่วนของชื่อเพลง (เช่น "(feat. X)", "(Ost. ละคร)") คงไว้
const BRACKET_RE = new RegExp(`\\s*[(\\[【「《][^)\\]】」》]*\\b(?:${NOISE})\\b[^)\\]】」》]*[)\\]】」》]`, 'gi');
const TAIL_RE = new RegExp(`\\s*[|｜]\\s*(?:${NOISE})\\b[^|｜]*[|｜]?\\s*$`, 'i');
const TAGS_RE = /\s+#\S+/g;
const SPLIT_RE = /\s+[-–—]\s+|\s*[|｜]\s*/;
const FEAT_RE = /\s*[([]?\b(?:feat|ft)\b\.?.*$/i;
const CHANNEL_NOISE_RE = /\s*-\s*topic$|\b(?:official|band|channel|music|th|thailand)\b|vevo$/gi;
const THAI_RE = /[\u0E00-\u0E7F]/;
const MIN_MATCH = 2;

const tidy = (text) => text.replace(/\s{2,}/g, ' ').trim();
const flat = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/** ชื่อคลิปที่ตัดคำประกอบคลิปออกแล้ว ยังมีชื่อศิลปินอยู่ */
export function displayTitle(title) {
  const raw = String(title ?? '');
  return tidy(raw.replace(BRACKET_RE, ' ').replace(TAGS_RE, '').replace(TAIL_RE, '')) || raw;
}

const channelOf = (item) => String(item?.channel ?? '').replace(/\s*-\s*Topic$/i, '').trim();

// ชื่อช่องกับชื่อศิลปินในคลิปเขียนไม่เหมือนกันเป๊ะ ("PURPEECH feat. X" กับช่อง "PURPEECH Official")
function isArtist(part, channel) {
  const a = flat(part.replace(FEAT_RE, ''));
  const b = flat(channel.replace(CHANNEL_NOISE_RE, ''));
  return a.length >= MIN_MATCH && b.length >= MIN_MATCH && (a.includes(b) || b.includes(a));
}

function split(item) {
  const title = displayTitle(item?.title);
  const channel = channelOf(item);
  const parts = title.split(SPLIT_RE).map(tidy).filter(Boolean);
  if (parts.length < 2) return { name: title, artist: channel };
  const at = parts.findIndex((part) => isArtist(part, channel));
  if (at !== -1) return { name: parts.filter((_, i) => i !== at)[0], artist: parts[at] };
  // ช่องเป็นค่ายเพลง: ค่ายไทยเขียน "ชื่อเพลง - ศิลปิน" เกือบทั้งหมด
  if (parts.length === 2 && THAI_RE.test(parts[0])) return { name: parts[0], artist: parts[1] };
  return { name: title, artist: channel };
}

/** ชื่อเพลงล้วน ใช้คู่กับบรรทัดศิลปิน */
export const songName = (item) => split(item).name;
export const songArtist = (item) => split(item).artist || 'YouTube';
