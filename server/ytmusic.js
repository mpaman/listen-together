// คิว "เพลงถัดไป" ของ YouTube Music (วิทยุของเพลงนั้น = playlist RDAMVM<videoId>)
// ทำไมใช้ตัวนี้: YouTube Data API ปิด relatedToVideoId ไปแล้ว (2023) การค้นจากชื่อศิลปินเลยได้แต่ศิลปินเดิมวน
// ส่วนตัวนี้ได้คิวเดียวกับที่ YouTube Music ต่อให้จริง เพลงไทยก็ดี และไม่กินโควตา Data API
// ⚠️ เป็น API ภายใน (InnerTube) ไม่ใช่ทางการ — YouTube เปลี่ยนเมื่อไหร่ก็พังได้ → autofill.js ต้องถอยไป Last.fm / ค้นชื่อศิลปินเสมอ
import { isVideoId } from './youtube.js';

const ENDPOINT = 'https://music.youtube.com/youtubei/v1/next?prettyPrint=false';
// เวอร์ชัน client เก่าไปบ้าง YouTube ยังรับ ถ้าวันหนึ่งได้ 400 ให้ลองเปลี่ยนเป็นเลขวันที่ใหม่
const CLIENT = { clientName: 'WEB_REMIX', clientVersion: '1.20241127.01.00', hl: 'en', gl: 'TH' };
const TIMEOUT_MS = 6000;
const SONG_MIN_SEC = 60;
const SONG_MAX_SEC = 10 * 60;

// "3:45" / "1:02:03" → วินาที · อ่านไม่ออก = 0
export function parseClock(text) {
  const parts = String(text ?? '').split(':').map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return 0;
  return parts.reduce((sum, n) => sum * 60 + n, 0);
}

const runsText = (runs) => (runs ?? []).map((run) => run.text ?? '').join('');

// บรรทัดรอง "Bedroom Audio • 115M views • 317K likes" → ท่อนแรกคือศิลปิน
export function artistFromByline(byline) {
  return String(byline ?? '').split(' • ')[0].trim();
}

// แกะ JSON ที่ได้จาก endpoint → [{ videoId, title, channel, thumb, sec }] (pure, test ได้)
// channel = ชื่อศิลปิน เพราะ taste.js ใช้ชื่อช่องเป็นตัวแทนศิลปิน
export function parseUpNext(json) {
  const tabs = json?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs;
  const rows = tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents ?? [];
  const songs = [];
  for (const row of rows) {
    // บางแถวห่อด้วย wrapper (เพลงที่มีทั้งแบบเสียงและแบบ MV)
    const r = row.playlistPanelVideoRenderer ?? row.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
    if (!r || !isVideoId(r.videoId)) continue;
    const sec = parseClock(runsText(r.lengthText?.runs));
    if (sec < SONG_MIN_SEC || sec > SONG_MAX_SEC) continue;
    songs.push({
      videoId: r.videoId,
      title: runsText(r.title?.runs),
      channel: artistFromByline(runsText(r.longBylineText?.runs)),
      thumb: `https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg`,
      sec,
    });
  }
  return songs;
}

// fetchImpl ส่งเข้ามาได้ จะได้ test ได้โดยไม่ยิงเน็ต
export async function fetchUpNext(videoId, fetchImpl = fetch) {
  if (!isVideoId(videoId)) return [];
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://music.youtube.com' },
    body: JSON.stringify({
      context: { client: CLIENT },
      videoId,
      playlistId: `RDAMVM${videoId}`,
      isAudioOnly: true,
      enablePersistentPlaylistPanel: true,
      tunerSettingValue: 'AUTOMIX_SETTING_NORMAL',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ytmusic next ${res.status}`);
  return parseUpNext(await res.json());
}
