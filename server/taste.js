// "รสนิยมของห้อง" สำหรับโหมดต่อเพลงแนวเดียวกัน — pure function ทั้งหมด (test ได้ ไม่ยิงเน็ต)
//
// ปัญหาเดิม: ค้นจากเพลงล่าสุดเพลงเดียว แล้วสุ่ม → ได้ศิลปินเดิมวน, ได้ cover/คาราโอเกะ, เพลงที่เล่นไปแล้วกลับมาซ้ำ
// แนวทางใหม่ (ยังค้น YouTube 1 ครั้งต่อการเติม เท่าเดิม):
//   1) จำประวัติห้อง: เพลงไหนฟังจนจบ (ชอบ) / ถูกข้ามเร็ว (ไม่ชอบ)
//   2) เลือกเพลงตั้งต้นจากเพลงที่ห้องชอบหลายเพลง สลับศิลปินกันไป ไม่ยึดเพลงล่าสุดเพลงเดียว
//   3) กรองของปลอมทิ้ง แล้วให้คะแนนผลค้น (ช่องศิลปินจริงได้ก่อน ศิลปินที่ห้องข้ามบ่อยโดนหัก)
import { positionAt } from './room.js';
import { cleanTitle } from './youtube.js';

export const HISTORY_MAX = 60;
export const SKIP_UNDER_SEC = 30; // ฟังไม่ถึงนี้แล้วกดข้าม = ไม่ชอบ
const SEED_POOL = 6; // เลือกเพลงตั้งต้นจากศิลปินที่ห้องชอบล่าสุดกี่คน
const MAX_PER_ARTIST = 2; // ในชุดที่เติมแต่ละครั้ง ศิลปินเดียวกันไม่เกินนี้
const JITTER = 1.5; // สุ่มบวกคะแนนเล็กน้อย → เติมแต่ละครั้งไม่ได้ลำดับเดิมเป๊ะ

const TOPIC_RE = /\s*-\s*Topic$/i;
const CHANNEL_NOISE_RE = /\s*(vevo|official|channel|music)\s*$/i;

// ของปลอมที่ไม่ใช่เพลงต้นฉบับ → ทิ้งเลย
// คำอังกฤษใช้ \b · คำไทยไม่มีช่องว่างคั่นคำ เลยจับเป็นคำตรงๆ
// ไม่ใส่คำที่เป็นชื่อเพลงจริงได้บ่อย เช่น loop / react / "ชั่วโมง" เดี่ยวๆ (เพลง "24 ชั่วโมง" มีจริง)
const JUNK_EN_RE = /\b(cover(ed)? by|covers?|karaoke|reaction|instrumental|nightcore|8d audio|sped ?up|slowed|\d+ ?hours?|tutorial|lesson|chords|guitar tab|shorts)\b/i;
const JUNK_TH_RE = /คาราโอเกะ|คัฟเวอร์|โคฟเวอร์|แปลไทย|ซับไทย|สอนเล่น|คอร์ดเพลง|คอร์ดกีตาร์|ฟังยาว|ฟังต่อเนื่อง|รวมเพลง|[1-9]\s*ชั่วโมงเต็ม/;
// คลิปเนื้อเพลงที่คนทั่วไปอัปโหลด / รีมิกซ์ → ยังใช้ได้ แต่ให้ช่องศิลปินจริงมาก่อน
const LYRIC_RE = /\b(lyrics?|lyric video)\b|เนื้อเพลง/i;
const REMIX_RE = /\b(remix|mashup|edit|version)\b|รีมิกซ์/i;
const OFFICIAL_RE = /\bofficial\b|ออฟฟิเชียล/i;

const SPLIT_RE = /\s[-–|]\s/;
const partsOf = (title) =>
  cleanTitle(title)
    .split(SPLIT_RE)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
const lowerParts = (title) => partsOf(title).map((part) => part.toLowerCase());
// ท่อนศิลปินอาจมีหลายคน: "PUN, THE TOYS" / "PUN x THE TOYS" / "A feat. B" → แยกเป็นรายชื่อ
const NAMES_SPLIT_RE = /\s*(?:,|&|\+)\s*|\s+(?:x|×|feat\.?|ft\.?|with|vs\.?)\s+/i;
const namesIn = (part) =>
  String(part)
    .split(NAMES_SPLIT_RE)
    .map((name) => name.trim())
    .filter(Boolean);
const lowerNames = (part) => namesIn(part).map((name) => name.toLowerCase());
const isArtistPart = (part, artists) => lowerNames(part).some((name) => artists.has(name));

// ตัวแทนศิลปิน = ชื่อช่อง (ตัด " - Topic" / VEVO / Official ออก) · เดาจากชื่อเพลงไม่ได้ เพราะไทยกับอังกฤษวางชื่อศิลปินคนละฝั่ง
export function artistKey(item) {
  return String(item?.channel ?? '')
    .replace(TOPIC_RE, '')
    .replace(CHANNEL_NOISE_RE, '')
    .trim()
    .toLowerCase();
}

// ---------- ช่องค่ายเพลง / ช่องเนื้อเพลง (ชื่อช่องไม่ใช่ศิลปิน) ----------
// ช่องอื่นนอกจากนี้ถือว่าเป็นช่องของศิลปิน → ใช้ชื่อช่องเป็นศิลปินได้เลย แม้ชื่อคลิปไม่มีชื่อศิลปิน (Man ขอ 11-24)
// เทียบแบบตัดช่องว่าง ("SpicyDisc" = "Spicy Disc") · เจอค่ายใหม่ที่หลุด → เพิ่มชื่อที่นี่
const LABEL_NAMES = [
  'gmm', 'grammy', 'rsiam', 'rsmusic', 'warner', 'sonymusic', 'universalmusic', 'umg', 'genierecords', 'smallroom',
  'whattheduck', 'spicydisc', 'muzikmove', 'kamikaze', 'heartrocker', 'boxxmusic', 'merecords', 'bananarecord', 'teromusic', 'chindarecords',
];
const LABEL_WORDS_RE = /records?\b|entertainment|lyrics?|\blabel\b|karaoke|เนื้อเพลง|ซับไทย|แปลไทย|คาราโอเกะ|เพลงฮิต|รวมเพลง|playlist/i;

export function isLabelChannel(channel) {
  const raw = String(channel ?? '');
  if (TOPIC_RE.test(raw)) return false;
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  return LABEL_NAMES.some((name) => compact.includes(name)) || LABEL_WORDS_RE.test(raw);
}

// ชื่อช่องเชื่อเป็นศิลปินได้ไหม: ไม่ใช่ค่าย/ช่องเนื้อเพลง และคลิปไม่ใช่คลิปเนื้อเพลงที่คนอื่นอัป (ช่องชื่อคนทั่วไปมักอัปแบบนี้)
const trustsChannel = (item) => !isLabelChannel(item?.channel) && !LYRIC_RE.test(String(item?.title ?? ''));
const channelName = (item) => String(item?.channel ?? '').replace(TOPIC_RE, '').replace(CHANNEL_NOISE_RE, '').trim();

// ---------- แยก "ชื่อศิลปิน" กับ "ชื่อเพลง" ในชื่อคลิป ----------
// ชื่อคลิปมีทั้ง "ศิลปิน - เพลง" (ฝรั่ง) และ "เพลง - ศิลปิน" (ไทย) → เดาจากตำแหน่งไม่ได้ (bug 11-24: เคยถือท่อนแรกเป็นชื่อเพลงเสมอ
// ฝรั่งเลยกันเพลงเดิมไม่อยู่ และกลับไปกันเพลงอื่นของศิลปินเดียวกันทิ้ง)
// ท่อนที่ถือว่าเป็นศิลปิน (เก็บเป็นรายชื่อทีละคน):
//  1) มีชื่อช่องอยู่ในท่อน → ทุกชื่อในท่อนนั้น (ช่อง "PUN" + ท่อน "PUN, THE TOYS" → pun, the toys) · ช่อง Topic = ชื่อช่อง
//  2) ท่อนที่โผล่คู่กับชื่อเพลงอื่นตั้งแต่ 2 เพลง · นับคู่โดยรวมท่อนที่รู้แล้วว่าเป็นศิลปินเป็นคู่เดียว
//     (bug 11-24: "PUN, THE TOYS" กับ "PUN x THE TOYS" ถูกนับเป็น 2 คู่ → ชื่อเพลงถูกเดาว่าเป็นศิลปิน)
export function learnArtists(items) {
  const artists = new Set();
  const titles = items.map((item) => lowerParts(item?.title));
  items.forEach((item, i) => {
    const channel = artistKey(item);
    if (!channel) return;
    const hit = titles[i].find((part) => lowerNames(part).includes(channel));
    if (hit) for (const name of lowerNames(hit)) artists.add(name);
    else if (TOPIC_RE.test(item?.channel ?? '') || trustsChannel(item)) artists.add(channel);
  });
  const partnerId = (part) => (isArtistPart(part, artists) ? '@artist' : lowerNames(part).sort().join('|'));
  const partners = new Map();
  for (const parts of titles) {
    if (parts.length < 2) continue;
    for (const part of parts) {
      const id = partnerId(part);
      const set = partners.get(id) ?? new Set();
      for (const other of parts) if (other !== part) set.add(partnerId(other));
      partners.set(id, set);
    }
  }
  for (const [id, set] of partners) if (id !== '@artist' && set.size >= 2) for (const name of id.split('|')) artists.add(name);
  return artists;
}

// ชื่อเพลงของคลิป (ตัดท่อนที่เป็นศิลปินออก) · ไม่รู้ว่าท่อนไหนเป็นศิลปิน → คืนทุกท่อน
export function songKeys(title, artists = new Set()) {
  const parts = lowerParts(title);
  const tracks = parts.filter((part) => !isArtistPart(part, artists));
  // ชื่อผู้ร่วมร้องและเลขครบรอบทำให้คลิปทางการกับ Topic ของเพลงเดียวกันไม่ตรงกัน
  const keys = tracks.length ? tracks : parts;
  return keys.map(part => part.split(/\s+(?:ft|feat|featuring)\.?\s+/i, 1)[0]
    .replace(/\s+\d{1,3}(?:st|nd|rd|th)(?: anniversary)?$/i, '').trim() || part);
}
export const songCore = (title, artists) => songKeys(title, artists)[0] ?? '';
const sharesKey = (keys, set) => keys.some((key) => set.has(key));

// คำค้นหาเพลงต่อ: รู้ชื่อศิลปิน → ค้นชื่อศิลปิน (ค้นชื่อเพลงได้แต่เพลงเดิมคนละคลิป) · ไม่รู้ → ชื่อเพลงเต็มที่ล้างแล้ว
export function searchQueryFor(item, artists) {
  const channel = String(item?.channel ?? '');
  if (TOPIC_RE.test(channel)) return channel.replace(TOPIC_RE, '').trim();
  // ชอบชื่อช่องก่อน (ช่อง PUN ค้น "PUN" ไม่ใช่ "PUN, THE TOYS" ซึ่งได้แต่เพลงที่ร้องร่วมกัน)
  const own = artistKey(item);
  const names = partsOf(item?.title).flatMap(namesIn);
  const inTitle = names.find((name) => name.toLowerCase() === own);
  if (inTitle) return inTitle;
  if (own && trustsChannel(item)) return channelName(item);
  return names.find((name) => artists.has(name.toLowerCase())) ?? (cleanTitle(item?.title) || channel);
}

export const isJunk = (title) => JUNK_EN_RE.test(title) || JUNK_TH_RE.test(title);

// บันทึกผลของเพลงที่เพิ่งเปลี่ยนไป · คืน array ใหม่ (ไม่แก้ของเดิม) · ยาวเกิน → ทิ้งเก่าสุด
// ended = เล่นจนจบ · ไม่จบแต่ฟังเกิน SKIP_UNDER_SEC ถือว่าชอบพอใช้ · ไม่ถึง = ข้าม
export function recordOutcome(history, item, playedSec, ended) {
  if (!item?.videoId) return history;
  const outcome = ended || playedSec >= SKIP_UNDER_SEC ? 'played' : 'skipped';
  const entry = { videoId: item.videoId, title: item.title, channel: item.channel ?? '', outcome, ...(item.why && { why: item.why }) };
  return [...history, entry].slice(-HISTORY_MAX);
}

// action นี้ทำให้เพลงที่เล่นอยู่ "จบรอบ" ไหม · คืน { item, playedSec, ended } หรือ null (ไม่ต้องบันทึก)
// นับเฉพาะ: เล่นจนจบ / กดข้าม / กดเลือกเพลงอื่น / ลบเพลงที่เล่นอยู่
// ไม่นับ: กดย้อนกลับ (ไม่ได้แปลว่าไม่ชอบ) · เพลงเล่นไม่ได้ (blocked) · โหมด host (host เลือกเอง ไม่ใช่ห้อง)
const LEAVE_ACTIONS = new Set(['next', 'jump', 'remove', 'removeMany', 'playNow']);
export function outcomeOf(prev, next, action, now) {
  if (prev.host || prev.currentId === null) return null;
  const item = prev.queue.find((q) => q.id === prev.currentId);
  if (!item) return null;
  if (action.type === 'ended' && action.id === prev.currentId) return { item, playedSec: positionAt(prev, now), ended: true };
  if (LEAVE_ACTIONS.has(action.type) && next.currentId !== prev.currentId) {
    return { item, playedSec: positionAt(prev, now), ended: false };
  }
  return null;
}

// ศิลปินที่ห้องข้ามมากกว่าฟังจบ
export function skippedArtists(history, blocked = []) {
  const score = new Map();
  for (const h of history) {
    const key = artistKey(h);
    if (!key) continue;
    score.set(key, (score.get(key) ?? 0) + (h.outcome === 'skipped' ? 1 : -1));
  }
  // blocked = ศิลปินที่มีคนกด "ไม่เอาแนวนี้" (Man 12-04) → ตัดทิ้งเสมอ ไม่สนว่าเคยฟังจบกี่เพลง
  return new Set([...[...score].filter(([, n]) => n > 0).map(([key]) => key), ...blocked]);
}

// เลือกเพลงตั้งต้นสำหรับค้น:
//  - กองตัวเลือก = เพลงที่ห้องฟังจบล่าสุด ศิลปินละ 1 เพลง (ไม่เกิน SEED_POOL คน) + เพลงที่เล่นอยู่
//  - ตัดศิลปินที่ห้องข้ามบ่อยออก · ไม่ใช้ศิลปินเดียวกับรอบที่แล้ว (สลับกันไป ไม่วนคนเดียว)
//  - ห้องยังไม่มีประวัติ → ใช้เพลงที่เล่นอยู่ (พฤติกรรมเดิม)
export function pickSeed(history, current, lastSeedArtist, rand = Math.random, blocked = []) {
  const disliked = skippedArtists(history, blocked);
  const pool = [];
  const seen = new Set();
  const consider = (item) => {
    const key = artistKey(item);
    if (!item?.title || seen.has(key) || disliked.has(key)) return;
    seen.add(key);
    pool.push(item);
  };
  if (current) consider(current);
  for (let i = history.length - 1; i >= 0 && pool.length < SEED_POOL; i -= 1) {
    if (history[i].outcome === 'played') consider(history[i]);
  }
  const fresh = pool.filter((item) => artistKey(item) !== lastSeedArtist);
  const choices = fresh.length ? fresh : pool;
  if (!choices.length) return current;
  // เพลงที่เล่นอยู่ได้โอกาสมากกว่า (ตรงกับอารมณ์ตอนนี้ที่สุด) ที่เหลือสุ่มเท่ากัน
  if (choices[0] === current && rand() < 0.5) return current;
  return choices[Math.floor(rand() * choices.length)];
}

// คะแนนผลค้น 1 รายการ · null = ทิ้ง
export function scoreCandidate(cand, ctx) {
  const { excludeVideoIds, excludeCores, disliked, seedArtist, artists } = ctx;
  if (excludeVideoIds.has(cand.videoId) || isJunk(cand.title)) return null;
  if (sharesKey(songKeys(cand.title, artists), excludeCores)) return null;
  const key = artistKey(cand);
  // ศิลปินที่ห้องข้ามบ่อย → ไม่เอาเลย (แค่หักคะแนน ยังหลุดมาตอนผลค้นมีตัวเลือกน้อย)
  if (key && disliked.has(key)) return null;
  let score = 0;
  if (TOPIC_RE.test(cand.channel ?? '')) score += 3; // ช่องศิลปินของ YouTube Music = เพลงต้นฉบับแน่ๆ
  if (key && key === seedArtist) score += 2;
  if (OFFICIAL_RE.test(cand.title) || OFFICIAL_RE.test(cand.channel ?? '')) score += 1;
  if (LYRIC_RE.test(cand.title) && !TOPIC_RE.test(cand.channel ?? '')) score -= 1;
  if (REMIX_RE.test(cand.title)) score -= 1;
  return score;
}

// เรียงตามคะแนน (+สุ่มนิดหน่อย) แล้วเลือก count เพลง · ศิลปินเดียวกันไม่เกิน MAX_PER_ARTIST · ชื่อเพลงซ้ำกันเอาตัวเดียว
export function rankCandidates(cands, baseCtx, count, rand = Math.random) {
  const ctx = withCandidates(baseCtx, cands);
  const scored = [];
  for (const cand of cands) {
    const score = scoreCandidate(cand, ctx);
    if (score !== null) scored.push({ cand, rank: score + rand() * JITTER });
  }
  scored.sort((a, b) => b.rank - a.rank);
  return selectRanked(scored, ctx, count);
}

// เลือกตามลำดับที่ได้มาเลย ไม่ให้คะแนนใหม่ — ใช้กับคิวของ YouTube Music ที่เรียงมาดีแล้ว
// (ถ้าให้คะแนนแบบผลค้น ช่อง Topic/ศิลปินตั้งต้นจะได้แต้ม แล้วดึงกลับไปศิลปินเดิมอีก) · ยังกรองของปลอม/ซ้ำ/ศิลปินที่ห้องข้ามเหมือนเดิม
export function pickInOrder(cands, baseCtx, count) {
  const ctx = withCandidates(baseCtx, cands);
  const scored = cands.filter((cand) => scoreCandidate(cand, ctx) !== null).map((cand) => ({ cand }));
  return selectRanked(scored, ctx, count);
}

function selectRanked(scored, ctx, count) {
  const picked = [];
  const perArtist = new Map();
  const cores = new Set();
  // รอบแรกจำกัดศิลปินละ MAX_PER_ARTIST · ยังไม่ครบ → รอบสองไม่จำกัด (ศิลปินเดิมเพิ่มดีกว่าเติมไม่ครบ)
  // held = เพลงที่รอบแรกข้ามเพราะศิลปินเต็มโควต้า → ห้ามเอาเวอร์ชันอื่นของเพลงนั้น (เช่นคลิปเนื้อเพลงที่แฟนอัป) มาแทนต้นฉบับ
  const held = new Set();
  for (const cap of [MAX_PER_ARTIST, Infinity]) {
    for (const { cand } of scored) {
      if (picked.length >= count) return picked;
      const key = artistKey(cand);
      const keys = songKeys(cand.title, ctx.artists);
      if (picked.includes(cand) || sharesKey(keys, cores)) continue;
      if (cap !== Infinity && sharesKey(keys, held)) continue;
      if ((perArtist.get(key) ?? 0) >= cap) {
        for (const k of keys) held.add(k);
        continue;
      }
      perArtist.set(key, (perArtist.get(key) ?? 0) + 1);
      for (const k of keys) cores.add(k);
      picked.push(cand);
    }
  }
  return picked;
}

// ของที่ห้ามแนะนำซ้ำ: ทุกเพลงในคิว + ทุกเพลงที่เคยเล่นในห้อง (ทั้ง id และชื่อเพลงหลัก)
// excludeCores = ชื่อเพลง (songKeys) ของทุกเพลงพวกนี้ · artists = ท่อนที่รู้ว่าเป็นศิลปิน (ใช้แยกชื่อเพลง)
export function buildContext(history, queue, seed, blocked = []) {
  const seen = [...history, ...queue];
  return withCandidates(
    { seen, excludeVideoIds: new Set(seen.map((item) => item.videoId)), disliked: skippedArtists(history, blocked), seedArtist: artistKey(seed) },
    [],
  );
}

// เรียนชื่อศิลปินเพิ่มจากผลค้นด้วย (เช่นผลค้นมีช่อง Topic ของศิลปิน) แล้วคำนวณชื่อเพลงที่ห้ามซ้ำใหม่ · คืน ctx ใหม่ ไม่แก้ของเดิม
export function withCandidates(ctx, cands) {
  const seen = ctx.seen ?? [];
  const artists = learnArtists([...seen, ...cands]);
  const excludeCores = new Set(ctx.extraCores ?? []); // extraCores = ชื่อเพลงที่ห้ามซ้ำที่ไม่มีคลิป (เช่นส่งมาจาก test)
  for (const item of seen) for (const key of songKeys(item.title, artists)) excludeCores.add(key);
  return { ...ctx, artists, excludeCores };
}

// ---------- ปุ่ม "ไม่เอาแนวนี้" บนเพลงที่ระบบเติมให้ (Man 12-04) ----------
// เดิมห้องจะรู้ว่าไม่ชอบศิลปินไหนก็ต่อเมื่อกดข้ามเร็ว (ไม่ถึง SKIP_UNDER_SEC) ซึ่งไม่มีใครรู้ → ให้บอกตรงๆ ได้
// ชื่อศิลปินไว้โชว์ (ไม่ใช่ตัวพิมพ์เล็กแบบ artistKey)
export const artistLabel = (item) => String(item?.channel ?? '').replace(TOPIC_RE, '').replace(CHANNEL_NOISE_RE, '').trim();

// แปลงคำขอจาก client ({ id }) เป็น action ที่ reducer ใช้ได้เลย · คืน null = ไม่ทำอะไร
// รับเฉพาะเพลงที่ระบบเติม (auto) ที่ยังไม่เล่นผ่านไป — เพลงที่คนเพิ่มเองไม่ใช่ "แนวที่ระบบเดา"
// เอาเพลงที่ระบบเติมของศิลปินนี้ที่ยังรอเล่นออกด้วย · เพลงที่เล่นไปแล้วเก็บไว้ (เป็นแค่ประวัติ)
export function planDislike(state, id) {
  const current = state.queue.findIndex((item) => item.id === state.currentId);
  const index = state.queue.findIndex((item) => item.id === id);
  const item = state.queue[index];
  if (!item?.auto || index < current) return null;
  const key = artistKey(item);
  if (!key) return null;
  const removeIds = state.queue
    .filter((q, i) => i > current && q.id !== state.currentId && q.auto && artistKey(q) === key)
    .map((q) => q.id);
  return { type: 'dislike', id, artist: { key, name: artistLabel(item) || key }, removeIds };
}
