// นำเข้ารสนิยมจากแอปอื่น: ผู้ใช้เลือกไฟล์ข้อมูลของตัวเอง แล้วนับว่าฟังศิลปินไหนบ่อย (อ่านในเครื่อง ไฟล์ไม่ถูกส่งออกไปไหน)
// รองรับ: ข้อมูลที่ขอจาก Spotify · ประวัติ YouTube จาก Google Takeout (JSON) · เพลย์ลิสต์ CSV ที่มีคอลัมน์ศิลปิน
export const OUTSIDE_LIMIT = 200;
const MIN_PLAY_MS = 30_000; // ฟังไม่ถึงครึ่งนาที = กดข้าม ไม่นับว่าชอบ

function* fromJson(data) {
  if (Array.isArray(data?.tracks)) for (const t of data.tracks) yield t?.artist; // YourLibrary.json
  if (!Array.isArray(data)) return;
  for (const row of data) {
    const played = row?.ms_played ?? row?.msPlayed;
    if (played !== undefined) {
      if (played >= MIN_PLAY_MS) yield row.master_metadata_album_artist_name ?? row.artistName;
    } else if (/music\.youtube\.com|YouTube Music/.test(`${row?.titleUrl} ${row?.header}`)) {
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

/** ข้อความในไฟล์ → Map ชื่อศิลปิน → จำนวนครั้ง */
export function countArtists(text, counts = new Map()) {
  let names;
  try {
    names = fromJson(JSON.parse(text));
  } catch {
    names = fromCsv(text);
  }
  for (const raw of names) {
    const name = typeof raw === 'string' ? raw.replace(/\s*-\s*Topic$/i, '').trim().slice(0, 100) : '';
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

export const topArtists = (counts) =>
  [...counts].sort((a, b) => b[1] - a[1]).slice(0, OUTSIDE_LIMIT).map(([name, plays]) => ({ name, plays }));
