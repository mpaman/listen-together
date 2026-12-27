// ปกอัลบั้มจาก iTunes Search (ฟรี ไม่ใช้คีย์) · ใช้เมื่อ YouTube Music ให้ปกไม่ได้
// เรียกจากเบราว์เซอร์ของคนฟัง ไม่ใช่ server เพราะ Apple จำกัดราวนาทีละ 20 ครั้งต่อ IP และ IP ของ Render โดนบล็อกบ่อย
const TIMEOUT_MS = 6000;
const LIMIT = 15;
const COVER_RE = /\bcover(?:ed)?\b|คัฟเวอร์/i; // คนอื่นเอามาร้อง ห้ามใช้ปกของต้นฉบับ
const VERSION_RE = /\b(?:live|remix|karaoke|instrumental|acoustic|sped up|slowed)\b|แสดงสด|คาราโอเกะ/i;
const ARTWORK_RE = /^(https:\/\/[\w-]+\.mzstatic\.com\/image\/thumb\/.+)\/\d+x\d+bb\.\w+$/;
const THAI_RE = /[\u0E00-\u0E7F]/;

const flat = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const withoutBrackets = (text) => String(text ?? '').replace(/\s*[([].*$/, '') || String(text ?? '');

const sameArtist = (a, b) => Boolean(a && b) && (a.includes(b) || b.includes(a));
// ไทยกับอังกฤษเขียนชื่อเดียวกันคนละตัวอักษร ("ไหมไทย" กับ "Maithai") เทียบกันไม่ได้
// ใช้เฉพาะเมื่อไม่มีใครชื่อตรงเลย และเชื่อได้เพราะคำค้นใส่ชื่อศิลปินไปแล้ว
const otherScript = (a, b) => Boolean(a && b) && THAI_RE.test(a) !== THAI_RE.test(b);

/** ที่อยู่ปก (ยังไม่มีขนาดต่อท้าย) ของเพลงที่ชื่อและศิลปินตรง · ไม่มั่นใจ = null ดีกว่าได้ปกเพลงอื่น */
export function pickArtwork(results, { title, artist }) {
  if (COVER_RE.test(`${title} ${artist}`)) return null;
  const named = results.filter((x) => flat(withoutBrackets(x.trackName)) === flat(withoutBrackets(title)));
  const byName = named.filter((x) => sameArtist(flat(x.artistName), flat(artist)));
  const same = byName.length ? byName : named.filter((x) => otherScript(x.artistName, artist));
  const best = same.find((x) => flat(x.trackName) === flat(title)) ?? same.find((x) => VERSION_RE.test(x.trackName) === VERSION_RE.test(title));
  return ARTWORK_RE.exec(best?.artworkUrl100 ?? '')?.[1] ?? null;
}

export async function findArtwork(song, fetchImpl = fetch) {
  const query = new URLSearchParams({ term: `${song.artist} ${withoutBrackets(song.title)}`, entity: 'song', limit: String(LIMIT), country: 'TH' });
  const res = await fetchImpl(`https://itunes.apple.com/search?${query}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`iTunes ${res.status}`);
  return pickArtwork((await res.json()).results ?? [], song);
}
