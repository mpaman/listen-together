import { equippedWing } from '../public/wing-options.js';
// server ตัวเดียว: เสิร์ฟหน้าเว็บ (public/) + API ค้นเพลง + Socket.IO คุมสถานะห้อง
import express from 'express';
import { installAccounts } from './accounts.js';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { cleanGesture, cleanLook, cleanPose, createPerSecondLimiter, randomLook, spawnPose } from './avatar.js';
import { slotIn } from './duel-arts.js';
import { startBotMatch, startFfaMatch, tickBot } from './duel-bot.js';
import { SLOTS } from '../public/arena-rules.js';
import { DEFAULT_MAP, isMap } from '../public/lounge-maps.js';
import { createItemState, drop, groundList, pickUp } from './items.js';
import {
  act as duelAct, allWins, ffaView, joinFfa, attack as duelAttack, charge as duelCharge, createArena, forfeit, isFighter, joinQueue, leaveQueue, matchOf, setPracticeWeapon, useSkill,
  championOf, publicMatch, queueNames, setPose as setDuelPose, stepDuel, winsOf, audienceOf, watchRoom, watchTarget,
  acceptChallenge, cancelChallenge, declineChallenge, sendChallenge, CHALLENGE_TTL_MS, joinTeam, leaveTeam, lobbyView,
} from './duel.js';
import { appendChat, cleanChatText, createChatLimiter } from './chat.js';
import { createTypingGate } from './typing.js';
import { appendVoice, cleanVoice, VOICE_BURST, VOICE_WINDOW_MS } from './voice.js';
import { createRoomState, needsAutofill, reduce } from './room.js';
import { cooldownLeftSec, decideHostStart, HOST_GRACE_MS } from './host.js';
import { cleanHostState, cleanName, isRoomId, makeQueueItem, normalizeRoomId, sanitizeAction } from './validate.js';
import { zipFolder } from './zip.js';
import { CHART_REGIONS, describeVideos, fetchPlaylist, fetchTopChart, isAutoMix, isVideoId, keepSongLength, parsePlaylistId, resolveLink, search, suggestCandidates, videoLengths } from './youtube.js';
import { createLengths } from './lengths.js';
import { isJunk, outcomeOf, planDislike, recordOutcome } from './taste.js';
import { findSimilar, lastfmUsable } from './lastfm.js';
import { estimateUnits, pickAutofill, UNITS_LENGTH, UNITS_SEARCH } from './autofill.js';
import { callMusic, fetchUpNext, probeSources } from './ytmusic.js';
import { createMusicSearch } from './ytm-search.js';
import { createArtists } from './artist.js';
import { cleanTaste, pickMix } from './mix.js';
import { createSuggestCache, pickNameSuggestions, pickSuggestions, resolveNamed, suggestSearchQuery } from './suggest.js';
import { findLyrics } from './lyrics.js';
import { translateLines } from './translate.js';
import { createWeather } from './weather.js';

import { bindTracks } from './tracks.js';
import { createWingPasses, wornLook } from './parkour.js';
import { createChains } from './chain.js';
const wingPasses = createWingPasses();
const chains = createChains();
const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY ?? '';
// ไม่บังคับ: มี key = ต่อเพลงด้วยเพลงคล้ายจาก Last.fm (ขั้น 2) · ไม่มี = ค้นจากชื่อศิลปินอย่างเดียว (ขั้น 1)
const LASTFM_KEY = process.env.LASTFM_API_KEY ?? '';
const MAX_ROOMS = 100;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const MAX_QUERY_LEN = 100;
const RATE_LIMIT_PER_SEC = 10;

const HTTP_LIMIT_PER_MIN = 30;
const MAX_SOCKETS_PER_IP = 10;

import { createUndo, takenOut } from './queue-undo.js';
import { needsMix, SOLO_ACTIONS, soloRoom, restoreSolo, soloAction, upcoming } from './solo.js';
const app = express();
app.disable('x-powered-by');

// บน Render ทุก request ผ่าน proxy 1 ชั้น → IP ที่เห็นตรงๆ เป็นของ proxy (ทุกคนจะดูเป็นคนเดียวกัน)
// TRUST_PROXY=1 = เชื่อ X-Forwarded-For ตัวขวาสุด (ตัวที่ proxy ของ Render เติมเอง ปลอมไม่ได้)
// รันในเครื่องไม่ต้องตั้ง — ไม่งั้นใครก็ส่ง header ปลอมมาหลบ rate limit ได้
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
if (TRUST_PROXY) app.set('trust proxy', 1);

function socketIp(socket) {
  if (!TRUST_PROXY) return socket.handshake.address;
  const forwarded = String(socket.handshake.headers['x-forwarded-for'] ?? '').split(',');
  return forwarded.at(-1).trim() || socket.handshake.address;
}
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
// Three.js (ห้อง 3D) เสิร์ฟจาก node_modules เอง — ไม่พึ่ง CDN ภายนอก
app.use('/vendor/three', express.static(fileURLToPath(new URL('../node_modules/three/build', import.meta.url)), { maxAge: '7d' }));
// ส่วนเสริมของ Three.js (bloom, ตัวโหลดโมเดล .glb) อยู่คนละโฟลเดอร์กับตัวหลัก
app.use('/vendor/three-addons', express.static(fileURLToPath(new URL('../node_modules/three/examples/jsm', import.meta.url)), { maxAge: '7d' }));

// แจก extension "host" ให้คนที่อยากกด "ฟังตามผม" (zip สร้างครั้งแรกที่มีคนขอ แล้วเก็บไว้ในหน่วยความจำ)
let extensionZip = null;
app.get('/extension.zip', (_req, res) => {
  try {
    extensionZip ??= zipFolder(fileURLToPath(new URL('../extension', import.meta.url)), 'listen-with-chok-host');
  } catch (err) {
    console.error('[extension.zip]', err.message);
    return res.status(500).send('สร้างไฟล์ไม่สำเร็จ');
  }
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="listen-with-chok-host.zip"' });
  return res.send(extensionZip);
});

// จำกัด /api/* ต่อ IP (กันยิงค้นจนโควต้า YouTube ทั้งวันหมด)
// แยกงานบัญชีจากโควตาเพลง เพื่อให้ยังดูโปรไฟล์และออกจากระบบได้เมื่อค้นเพลงครบโควตา
const accountLimits = new Map([
  ['/auth/me', 90], ['/auth/challenge', 30], ['/auth/google', 30],
  ['/auth/logout', 30], ['/auth/profile', 90], ['/auth/library', 60],
  ['/lengths', 60], // หน้าเว็บถามเองตอนวาดรายการ ต้องไม่กินโควตาของการค้นจริง
  ['/cover', 90], // หน้าเว็บถามเองทุกครั้งที่เปลี่ยนเพลง
  ['/artist', 30],
  ['/terms', 120], // เดาคำค้นยิงระหว่างพิมพ์ ต้องไม่กินโควตาของการค้นจริง
]);
const httpHits = new Map();
setInterval(() => httpHits.clear(), 10 * 60 * 1000).unref();
app.use('/api', (req, res, next) => {
  const now = Date.now();
  const group = accountLimits.has(req.path) ? req.path : 'music';
  const key = group + ':' + req.ip;
  const hit = httpHits.get(key);
  if (!hit || now - hit.windowStart >= 60_000) {
    httpHits.set(key, { windowStart: now, count: 1 });
    return next();
  }
  hit.count += 1;
  const limit = accountLimits.get(group) ?? HTTP_LIMIT_PER_MIN;
  if (hit.count <= limit) return next();
  return res.status(429).json({ error: group === 'music' ? 'ค้นถี่เกินไป รอสักครู่' : 'ใช้งานบัญชีถี่เกินไป รอสักครู่' });
});

// ค้นเพลงได้เสมอผ่าน YouTube Music · ชาร์ตกับทางสำรองของการค้นยังต้องมี key
app.get('/api/config', (_req, res) => res.json({ searchEnabled: true, chartEnabled: Boolean(API_KEY) }));

const music = createMusicSearch();

// YouTube Music ก่อน (ไม่กินโควตา ได้เพลงจริง) · พังหรือไม่เจอค่อยใช้ Data API
async function findSongs(q) {
  try {
    const found = await music.songs(q);
    if (found.length || !API_KEY) return found;
  } catch (err) {
    console.error('[search:music]', err.message);
    if (!API_KEY) throw err;
  }
  return search(q, API_KEY);
}

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (!q || q.length > MAX_QUERY_LEN) return res.status(400).json({ error: 'คำค้นว่างหรือยาวเกินไป' });
  try {
    return res.json({ results: await findSongs(q) });
  } catch (err) {
    console.error('[search]', err.message);
    const quota = Boolean(API_KEY) && err.status === 403;
    return res.status(quota ? 429 : 502).json({ error: quota ? 'โควต้าค้นหาวันนี้หมดแล้ว — วางลิงก์เพลงแทนได้' : 'ค้นหาไม่สำเร็จ วางลิงก์เพลงแทนได้' });
  }
});

// MV ของเพลงที่กำลังเล่น · null = ไม่มี MV ทางการ
app.get('/api/mv', async (req, res) => {
  const [title, artist] = [req.query.title, req.query.artist].map((text) => String(text ?? '').trim().slice(0, MAX_QUERY_LEN));
  if (!title || !artist) return res.status(400).json({ error: 'ต้องมีชื่อเพลงและศิลปิน' });
  try {
    return res.json({ item: await music.mv({ title, artist }) });
  } catch (err) {
    console.error('[mv]', err.message);
    return res.status(502).json({ error: 'หา MV ไม่สำเร็จ' });
  }
});

// ปกอัลบั้มของเพลงที่กำลังเล่น · null = ไม่มีปก หน้าเว็บใช้ภาพจากคลิปแทน
app.get('/api/cover', async (req, res) => {
  const videoId = String(req.query.v ?? '');
  const [title, artist] = [req.query.title, req.query.artist].map((text) => String(text ?? '').trim().slice(0, MAX_QUERY_LEN));
  if (!isVideoId(videoId) || !title) return res.status(400).json({ error: 'ข้อมูลเพลงไม่ครบ' });
  try {
    return res.json({ art: await music.cover({ videoId, title, artist }) });
  } catch (err) {
    console.error('[cover]', err.message);
    return res.status(502).json({ error: 'หาปกไม่สำเร็จ' });
  }
});

const artistOf = createArtists({
  call: callMusic,
  songs: music.songs,
  // ค้นได้คลิปทุกแบบ จึงตัดคาราโอเกะ คลิปสั้น และคลิปรวมเพลงออก
  async paid(name) {
    if (!API_KEY || !reserveUnits(UNITS_SEARCH + UNITS_LENGTH, Date.now())) return null;
    return keepSongLength((await search(name, API_KEY)).filter((item) => !isJunk(item.title)), API_KEY);
  },
});
app.get('/api/artist', async (req, res) => {
  const videoId = String(req.query.v ?? '');
  const name = String(req.query.name ?? '').trim().slice(0, MAX_QUERY_LEN);
  if (!isVideoId(videoId) || !name) return res.status(400).json({ error: 'ไม่รู้ว่าศิลปินคนไหน' });
  try {
    const found = await artistOf({ videoId, name });
    if (found?.songs.length) return res.json(found);
    return res.status(404).json({ error: `ยังหาเพลงของ ${name} ไม่ได้ ลองค้นชื่อแทน` });
  } catch (err) {
    console.error('[artist]', err.message);
    return res.status(502).json({ error: 'เปิดหน้าศิลปินไม่สำเร็จ ลองอีกครั้ง' });
  }
});

// เดาคำค้นระหว่างพิมพ์ · เป็นของเสริม พังแล้วตอบรายการว่าง ช่องค้นยังใช้ได้ปกติ
app.get('/api/terms', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, MAX_QUERY_LEN);
  if (!q) return res.json({ terms: [] });
  return res.json({ terms: await music.terms(q).catch(() => []) });
});

// ความยาวเพลงของรายการที่ไม่มีเวลาติดมา · ตอบเท่าที่รู้ ที่เหลือหน้าเว็บเว้นว่างไว้
const lengthsOf = createLengths({
  byKey: async (ids) => (API_KEY && reserveUnits(UNITS_LENGTH, Date.now()) ? videoLengths(ids, API_KEY) : null),
  log: (line) => console.error(line),
});
app.get('/api/lengths', async (req, res) => {
  const ids = String(req.query.ids ?? '').slice(0, 1000).split(',');
  return res.json({ lengths: await lengthsOf(ids) });
});

// Top 50 เพลงมาแรงของประเทศ (TH/US/KR) · cache 3 ชม. ทั้ง server → แทบไม่กินโควตา
app.get('/api/top', async (req, res) => {
  const region = String(req.query.region ?? 'TH').toUpperCase();
  if (!CHART_REGIONS.includes(region)) return res.status(400).json({ error: 'ไม่มีชาร์ตของประเทศนี้' });
  if (!API_KEY) return res.status(503).json({ error: 'ยังไม่ได้ตั้ง YOUTUBE_API_KEY — ดูชาร์ตไม่ได้' });
  try {
    const chart = await fetchTopChart(region, API_KEY, { isJunk });
    return res.json({ region, ...chart });
  } catch (err) {
    console.error('[top]', err.message);
    const quota = err.status === 403;
    return res.status(quota ? 429 : 502).json({ error: quota ? 'โควต้าวันนี้หมดแล้ว ลองใหม่พรุ่งนี้' : 'ดึงชาร์ตไม่สำเร็จ' });
  }
});

app.get('/api/resolve', async (req, res) => {
  try {
    const item = await resolveLink(String(req.query.u ?? '').slice(0, 300));
    return item ? res.json({ item }) : res.status(400).json({ error: 'ไม่ใช่ลิงก์ YouTube / YouTube Music' });
  } catch (err) {
    console.error('[resolve]', err.message);
    return res.status(404).json({ error: 'หาเพลงจากลิงก์นี้ไม่เจอ' });
  }
});

// วางลิงก์ playlist → คืนรายการเพลง (ใช้ playlistItems: 1 หน่วยต่อ 50 เพลง ถูกกว่าค้นทีละเพลงมาก)
app.get('/api/playlist', async (req, res) => {
  const playlistId = parsePlaylistId(String(req.query.u ?? '').slice(0, 300));
  if (!playlistId) return res.status(400).json({ error: 'ไม่ใช่ลิงก์ playlist ของ YouTube' });
  if (isAutoMix(playlistId)) return res.status(400).json({ error: 'Mix ที่ YouTube สร้างให้อัตโนมัติดึงรายการไม่ได้ — ใช้ playlist ที่สร้างเองแทน' });
  if (!API_KEY) return res.status(503).json({ error: 'ยังไม่ได้ตั้ง YOUTUBE_API_KEY — ดึง playlist ไม่ได้' });
  try {
    const items = await fetchPlaylist(playlistId, API_KEY);
    return items.length ? res.json({ items }) : res.status(404).json({ error: 'playlist นี้ไม่มีเพลงที่เปิดได้' });
  } catch (err) {
    console.error('[playlist]', err.message);
    const notFound = err.status === 404 || err.status === 403;
    return res.status(notFound ? 404 : 502).json({ error: notFound ? 'หา playlist ไม่เจอ หรือเป็นแบบส่วนตัว' : 'ดึง playlist ไม่สำเร็จ' });
  }
});

// เนื้อเพลงของเพลงที่เล่นอยู่ (หน้าเว็บส่งชื่อ/ช่อง/ความยาวมา) — ไม่เจอ = 404 ให้หน้าเว็บโชว์ "ไม่มีเนื้อเพลง"
const MAX_SONG_SEC = 3 * 60 * 60;
// query ของเพลง (ใช้ทั้งเนื้อเพลงและคำแปล) · ข้อมูลไม่ครบ → null
function songQuery(query) {
  const videoId = String(query.v ?? '');
  const title = String(query.title ?? '').slice(0, 200);
  const channel = String(query.channel ?? '').slice(0, 100);
  const duration = Math.min(Math.max(Number(query.d) || 0, 0), MAX_SONG_SEC);
  return isVideoId(videoId) && title.trim() ? { videoId, title, channel, duration } : null;
}

app.get('/api/lyrics', async (req, res) => {
  const song = songQuery(req.query);
  if (!song) return res.status(400).json({ error: 'ข้อมูลเพลงไม่ครบ' });
  try {
    const lyrics = await findLyrics(song);
    return lyrics ? res.json(lyrics) : res.status(404).json({ error: 'ไม่พบเนื้อเพลงนี้' });
  } catch (err) {
    console.error('[lyrics]', err.message);
    return res.status(502).json({ error: 'ดึงเนื้อเพลงไม่สำเร็จ ลองใหม่อีกที' });
  }
});

// คำแปลไทยของเนื้อเพลงเดียวกับ /api/lyrics (ดึงเนื้อจาก cache ไม่ยิง LRCLIB ซ้ำ)
// คืน { lang, lines } ยาวเท่าบรรทัดเนื้อเพลง · เพลงไทย/ไม่มีเนื้อ/แปลจับคู่ไม่ได้ → { lines: null }
app.get('/api/lyrics/th', async (req, res) => {
  const song = songQuery(req.query);
  if (!song) return res.status(400).json({ error: 'ข้อมูลเพลงไม่ครบ' });
  try {
    const lyrics = await findLyrics(song);
    const texts = lyrics?.synced ? lyrics.synced.map((l) => l.text) : lyrics?.plain?.split(/\r?\n/);
    if (!texts) return res.json({ lines: null });
    const key = `${song.videoId}:${Math.round(song.duration / 10)}:${lyrics.synced ? 's' : 'p'}`;
    return res.json((await translateLines(key, texts)) ?? { lines: null });
  } catch (err) {
    console.error('[translate]', err.message);
    return res.status(502).json({ error: 'แปลเนื้อเพลงไม่สำเร็จ' });
  }
});

const httpServer = createServer(app);
const io = new Server(httpServer);
installAccounts(app, io);

// rooms: roomId → { state, users: Map<socketId, {name, look, pose, held}>, items, cleanupTimer, event, fillingFor, chat, chatSeq }
const rooms = new Map();
const AUTO_ADDED_BY = 'ต่อให้อัตโนมัติ';
const LOBBY_LIMIT = 20;

// ห้องที่มีคนฟังอยู่ตอนนี้ (หน้าเข้าห้องใช้แสดงให้กดเข้าร่วม)
// ⚠️ ใครเปิดเว็บก็เห็นชื่อห้อง — เหมาะกับใช้ในกลุ่มเพื่อน ถ้าจะเปิดสาธารณะให้ลบ route นี้
const playingIn = (room) => {
  const item = room.state.queue.find(({ id }) => id === room.state.currentId);
  return { nowPlaying: item?.title ?? null, videoId: item?.videoId ?? null };
};
app.get('/api/rooms', (_req, res) => {
  const list = [...rooms.entries()]
    .filter(([id, room]) => !soloRoom(id) && room.users.size > 0)
    .map(([id, room]) => ({
      id,
      listeners: room.users.size,
      ...playingIn(room),
    }))
    .sort((a, b) => b.listeners - a.listeners)
    .slice(0, LOBBY_LIMIT);
  res.json({ rooms: list });
});

// event = "ใครทำอะไรล่าสุด" ให้หน้าเว็บเด้งข้อความบอกคนอื่น (ไม่ใช่ส่วนของ reducer เพราะเป็นแค่การแจ้งเตือน)
const snapshot = (room) => ({ ...room.state, event: room.event ?? null, serverTime: Date.now() });
// ส่งตำแหน่งในรายชื่อแทนการเทียบชื่อ เพราะผู้เล่นตั้งชื่อซ้ำกันได้
const frameList = room => [...room.users.entries()].map(([id, user]) => ({ id, cleared: user.skyClear === true }));
const userList = (room) => [...room.users.values()].map((user) => user.name);
// รูปโปรไฟล์ส่งแยกจากรายชื่อ เพราะรูปที่อัปโหลดใหญ่กว่าชื่อมาก และเปลี่ยนไม่บ่อย
const faceList = (room) => [...room.users.values()].filter((user) => user.face).map(({ name, face }) => ({ name, face }));
const avatarOf = (id, user) => ({ id, name: user.name, look: user.look, pose: user.pose, held: user.held });
const avatarList = (room) => [...room.users.entries()].map(([id, user]) => avatarOf(id, user));
const POSE_LIMIT_PER_SEC = 20; // ปกติ ~13 + ส่งเพิ่มตอนกดตี (ให้ตำแหน่งล่าสุดถึงก่อนตัดสิน)

// ของในลาน: ทุกวินาทีเช็คว่าห้องไหนถึงเวลาวางของใหม่ (เฉพาะห้องที่มีคนอยู่)
// แชมป์ของห้อง (บินได้): ชื่อ + จำนวนชนะ + หน้าตา
// หน้าตาเอาจากคนที่อยู่ในห้องตอนนี้ก่อน · ออกไปแล้ว = หน้าตาที่จำไว้ตอนจบแมตช์ (รูปปั้นยังตั้งอยู่ เพราะสถิติชนะยังอยู่)
function championInfo(room) {
  const top = championOf(room.arena);
  if (!top) return null;
  const here = [...room.users.values()].find((u) => u.name === top.name);
  const look = here?.look ?? room.looks?.get(top.name) ?? null;
  return look ? { ...top, look } : null;
}

const emitItems = (roomId, room) => io.to(roomId).emit('items', groundList(room.items));
// ปีกอยู่ในตู้แต่งตัว จึงไม่สร้างไอเทมปีกบนแมปลานแล้ว
const GESTURE_LIMIT_PER_SEC = 4;

// ---------- ลานประลอง 1v1 / 2v2 ----------
// ทุก 50 ms เดินเวลาให้ห้องที่มีแมตช์: ท่าที่ง้างเสร็จ ลูกยิง หมดเวลา แล้วกระจายผลตามประเภท
// เหตุการณ์ในลาน (ท่า ลูกยิง ตำแหน่ง) ส่งให้คนสู้ + คนที่กดดูแมตช์นั้น (audienceOf) · เริ่ม/จบ/ปิดส่งทั้งห้อง
const DUEL_TICK_MS = 50;
const ATTACK_LIMIT_PER_SEC = 12; // ตี + บล็อก/กลิ้ง/แดช รวมกัน
const STAMINA_SEND_MS = 200;
const emitDuelQueue = (roomId, room) => io.to(roomId).emit('duel:queue', queueNames(room.arena));
const emitDuelLobby = (roomId, room) => {
  io.to(roomId).emit('duel:lobby', lobbyView(room.arena));
  io.to(roomId).emit('duel:ffa', ffaView(room.arena));
};
const fightersOf = (match) => match.order;
// เลิกดูแมตช์ที่ดูค้างอยู่ (คนหนึ่งดูได้ทีละแมตช์ · หลุดการเชื่อมต่อ socket.io เอาออกจากกลุ่มให้เอง)
function stopWatching(target) {
  if (!target?.data.watching) return;
  target.leave(target.data.watching);
  target.data.watching = null;
}

// หลายแมตช์พร้อมกัน: เหตุการณ์ระหว่างสู้ส่งเฉพาะสองคนในแมตช์นั้น (ev.matchId บอกว่าแมตช์ไหน)
// เริ่ม/จบ/ปิด ส่งทั้งห้อง → คนอื่นซ่อนตัวคนที่ไปสู้ · เด้งข้อความผล · อัปเดตมงกุฎ
function emitDuelEvents(roomId, room, events, now) {
  for (const ev of events) {
    if (ev.type === 'start') {
      for (const id of fightersOf(ev.match)) stopWatching(io.sockets.sockets.get(id)); // ได้ลงสนามเอง = เลิกดูคู่อื่น
      io.to(roomId).emit('duel:start', publicMatch(ev.match, now));
      emitDuelQueue(roomId, room);
      emitDuelLobby(roomId, room);
      continue;
    }
    if (ev.type === 'close') {
      io.to(roomId).emit('duel:close', { matchId: ev.matchId });
      io.socketsLeave(watchRoom(roomId, ev.matchId));
      continue;
    }
    const match = room.arena.matches.get(ev.matchId);
    if (!match) continue;
    // 2v2 มีคนออกกลางคัน: บอกทั้งห้อง (คนอื่นเลิกซ่อนตัวเขา เจ้าตัวกลับลานฟังเพลง)
    if (ev.type === 'left') {
      io.to(roomId).emit('duel:left', { matchId: ev.matchId, id: ev.id });
      continue;
    }
    const audience = io.to(audienceOf(roomId, match));
    if (ev.type === 'phase' || ev.type === 'state') audience.emit('duel:state', publicMatch(match, now));
    else if (ev.type === 'hit') audience.emit('duel:hit', ev);
    else if (ev.type === 'shot' || ev.type === 'shotEnd') audience.emit(`duel:${ev.type}`, ev);
    else if (ev.type === 'end') {
      const names = fightersOf(match).map((id) => match.fighters[id].name);
      room.looks ??= new Map(); // จำหน้าตาไว้ทำรูปปั้น เผื่อแชมป์ออกจากห้องไปแล้ว
      for (const id of fightersOf(match)) {
        const look = room.users.get(id)?.look;
        if (look) room.looks.set(match.fighters[id].name, look);
      }
      io.to(roomId).emit('duel:end', {
        matchId: match.id, winner: ev.winner, winnerId: ev.winnerId, reason: ev.reason, npc: Boolean(match.brain || match.brains),
        winnerTeam: ev.winnerTeam ?? null, winners: ev.winners ?? null,
        wins: winsOf(room.arena, names), allWins: allWins(room.arena), champion: championInfo(room),
      });
    } else if (ev.type === 'swing') audience.emit('duel:swing', ev);
    else if (ev.type === 'skill') audience.emit('duel:skill', ev);
    else if (ev.type === 'charge') audience.emit('duel:charge', ev);
    else if (ev.type === 'parry') audience.emit('duel:parry', ev);
    else if (ev.type === 'pose') audience.volatile.emit('duel:pose', { id: ev.id, ...ev.pose });
    else if (ev.type === 'act') audience.emit('duel:act', { id: ev.id, act: ev.act, on: ev.on, ms: ev.ms });
    else if (ev.type === 'dodge') audience.emit('duel:dodge', ev);
    else if (ev.type === 'healed') audience.emit('duel:healed', ev);
    else if (['status', 'dot', 'trap', 'trapEnd', 'zone', 'orb', 'rift', 'pull', 'warp', 'kit', 'art', 'six'].includes(ev.type)) audience.emit(`duel:${ev.type}`, ev);
    else if (['ko', 'heat', 'storm'].includes(ev.type)) audience.emit(`duel:${ev.type}`, ev);
    else if (ev.type === 'revive' || ev.type === 'revived') audience.emit(`duel:${ev.type}`, ev);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [roomId, room] of rooms) {
    if (!room.arena.matches.size) continue;
    const dt = DUEL_TICK_MS / 1000;
    emitDuelEvents(roomId, room, [...tickBot(room.arena, now, dt), ...stepDuel(room.arena, now, dt)], now);
    for (const match of room.arena.matches.values()) {
      if (match.phase !== 'fight' || now - (match.staminaSentAt ?? 0) < STAMINA_SEND_MS) continue;
      match.staminaSentAt = now;
      const values = Object.fromEntries(match.order.map((id) => [id, Math.round(match.fighters[id].stamina)]));
      // ไม่ใช้ volatile: ส่งต่อจาก duel:pose (volatile) ใน tick เดียวกัน ช่องยังเขียนไม่เสร็จ → volatile ถูกทิ้งทุกรอบ
      // (เจอ 2026-11-27: สตามินาไม่เคยถึงหน้าเว็บเลย ค้างค่าที่เครื่องลดเอง) · 5 ครั้ง/วิ ข้อความเล็ก ส่งแบบรับประกันได้
      io.to(audienceOf(roomId, match)).emit('duel:stamina', values);
    }
  }
}, DUEL_TICK_MS).unref();

// ---------- อากาศจริงในลาน ----------
// ดึงเฉพาะตอนมีคนเปิดเว็บอยู่ · ได้ค่าใหม่หรือค่าเดิมหมดอายุ → แจกทุกคน
const weather = createWeather();
async function checkWeather() {
  if (!io.engine.clientsCount || !weather.isDue(Date.now())) return;
  await weather.refresh(Date.now());
  io.emit('weather', weather.view(Date.now()));
}
setInterval(checkWeather, 60_000).unref();

function describeEvent(action, actor, seq, state) {
  const event = { seq, type: action.type, by: actor.name, bySocket: actor.socketId };
  if (actor.ref) event.ref = actor.ref; // หน้าเว็บใช้จับคู่ว่าคำสั่งไหนของตัวเองถึงแล้ว (instant.js)
  if (action.type === 'add') event.title = action.item.title;
  if (action.type === 'autofill' || action.type === 'addMany') event.count = action.items.length;
  if (action.type === 'removeMany') event.count = action.ids.length;
  if (action.type === 'restore') event.count = action.entries.length;
  if (action.type === 'mode') event.mode = action.mode;
  if (action.type === 'seed') event.title = state.queue.find((item) => item.id === state.seedId)?.title ?? null;
  if (action.type === 'dislike') event.artist = action.artist.name;
  if (action.type === 'move') event.title = state.queue.find((item) => item.id === action.id)?.title;
  if (action.type === 'hostStart' && action.prev) event.prev = action.prev;
  if (action.type === 'hostStop') event.reason = action.reason;
  return event;
}

const REMOVES = new Set(['remove', 'removeMany']);

// จุดเดียวที่เปลี่ยนสถานะห้อง: reduce → จำ event → กระจายให้ทุกคน → เช็คว่าต้องเติมเพลงไหม
function dispatch(roomId, room, action, actor) {
  const now = Date.now();
  const next = soloRoom(roomId) ? soloAction(room.state, action, now) : reduce(room.state, action, now);
  if (next === room.state) return;
  // จำว่าเพลงที่เพิ่งจบรอบ ห้องฟังจบหรือข้าม (ใช้ตอนเลือกเพลงต่อให้ · ไม่ส่งให้หน้าเว็บ)
  const outcome = outcomeOf(room.state, next, action, now);
  if (REMOVES.has(action.type)) room.undo.keep(actor.socketId, takenOut(room.state, next, action.ids ?? [action.id]), now);
  if (outcome) room.history = recordOutcome(room.history ?? [], outcome.item, outcome.playedSec, outcome.ended);
  room.state = next;
  room.event = describeEvent(action, actor, next.version, next);
  io.to(roomId).emit('state', snapshot(room));
  if (soloRoom(roomId)) maybeMix(roomId, room);
  else maybeAutofill(roomId, room);
}

// งบการเติมเพลง นับเป็น "หน่วยโควตา YouTube" (วันละ 10,000): ขั้น 1 = 101 ต่อรอบ · ขั้น 2 = ~302 (ค้นคลิปทีละเพลง)
// ทุกครั้งที่มีคนเพิ่มเพลงในห้องว่างจะเรียกการเติมเพลง (ผ่าน socket ไม่ติด limit ของ /api) จึงต้องคุมแยก
const AUTOFILL_ROOM_COOLDOWN_MS = 30_000;
const AUTOFILL_COUNT = 3;
const AUTOFILL_DAILY_UNITS = 4000; // ~40% ของโควต้า เหลือให้คนค้นเอง
const DAY_MS = 24 * 60 * 60 * 1000;
const autofillLog = []; // { at, units } ของการเติมเพลง (ทั้ง server) ย้อนหลัง 24 ชม.

// จองงบตามที่คาดว่าจะใช้ก่อนเริ่ม (กันหลายห้องเติมพร้อมกันจนเกิน) แล้วค่อยแก้เป็นค่าจริงตอนจบ
// งบเหลือไม่พอขั้น 2 แต่พอขั้น 1 → ลดเหลือขั้น 1 แทนการไม่เติมเลย
function takeAutofillBudget(room, now) {
  while (autofillLog.length && now - autofillLog[0].at > DAY_MS) autofillLog.shift();
  if (now - (room.lastFillAt ?? 0) < AUTOFILL_ROOM_COOLDOWN_MS) return null;
  room.lastFillAt = now;
  const used = autofillLog.reduce((sum, entry) => sum + entry.units, 0);
  // Last.fm ปิดอยู่ (เช่น key ต้องเป็น Pro) → ไม่ต้องจองงบเผื่อขั้น 2 ที่ไม่ได้ใช้
  const useLastfm = Boolean(API_KEY) && lastfmUsable(LASTFM_KEY) && used + estimateUnits(true) <= AUTOFILL_DAILY_UNITS;
  const units = estimateUnits(useLastfm);
  // ไม่มี key / งบวันนี้หมด → ยังเติมได้ด้วย YouTube Music (ขั้น 0 ไม่กินโควตา) แค่ไม่มีทางสำรอง
  const useYouTube = Boolean(API_KEY) && used + units <= AUTOFILL_DAILY_UNITS;
  const entry = { at: now, units: useYouTube ? units : 0 };
  autofillLog.push(entry);
  return { entry, useLastfm, useYouTube };
}

// จองโควตาจากงบเดียวกับ autofill (ใช้กับแถบแนะนำ ทางสำรองสุดท้าย) · ไม่พอ = false
function reserveUnits(units, now) {
  while (autofillLog.length && now - autofillLog[0].at > DAY_MS) autofillLog.shift();
  const used = autofillLog.reduce((sum, entry) => sum + entry.units, 0);
  if (used + units > AUTOFILL_DAILY_UNITS) return false;
  autofillLog.push({ at: now, units });
  return true;
}

const blockedKeys = (room) => (room.state.blockedArtists ?? []).map((a) => a.key);

// ระหว่างรอผลค้น ห้องอาจเปลี่ยนไปแล้ว (เปลี่ยนโหมด / เปลี่ยนเพลง / มีคนเพิ่มเพลงเอง) → เติมเฉพาะถ้ายังต้องเติมจริง
const stillNeedsFill = (room, seedId) =>
  room.state.whenEmpty === 'similar' && room.state.currentId === seedId && needsAutofill(room.state);

// เล่นถึงเพลงสุดท้ายในคิว → ค้นเพลงแนวเดียวกันมาเติมล่วงหน้า (ไม่รอให้เงียบ)
// fillingFor กันยิงซ้ำต่อเพลงเดิม (ทั้งตอนกำลังค้น และเมื่อค้นแล้วไม่เจอ) — ถ้าไม่ได้ผล ตอนจบเพลง reducer จะวนคิวแทน
async function maybeAutofill(roomId, room) {
  if (!needsAutofill(room.state)) return;
  const seed = room.state.queue.find((item) => item.id === room.state.currentId);
  if (!seed || room.fillingFor === seed.id) return;
  const budget = takeAutofillBudget(room, Date.now());
  if (!budget) return;
  room.fillingFor = seed.id;
  try {
    // เพลงตั้งต้นเลือกจากรสนิยมห้อง (taste.js) · ต่อด้วยคิว YouTube Music ก่อน ไม่พอค่อยใช้ Last.fm / ค้นชื่อศิลปิน (autofill.js)
    const result = await pickAutofill(
      {
        seed,
        history: room.history ?? [],
        queue: room.state.queue,
        lastSeedArtist: room.lastSeedArtist,
        count: AUTOFILL_COUNT,
        pinned: room.state.queue.find((item) => item.id === room.state.seedId) ?? null,
        blocked: blockedKeys(room),
      },
      {
        useLastfm: budget.useLastfm,
        useYouTube: budget.useYouTube,
        upNext: (item) => radioOf(room, item.videoId),
        search: (q) => search(q, API_KEY),
        keepSongLength: (items) => keepSongLength(items, API_KEY),
        suggestCandidates: (query, exclude) => suggestCandidates(query, exclude, API_KEY),
        findSimilar: (item) => findSimilar(item, LASTFM_KEY),
        onError: (err, stage) => console.error(`[autofill:${stage}]`, err.message),
      },
    );
    budget.entry.units = result.units;
    room.lastSeedArtist = result.seedArtist;
    const { picks } = result;
    if (rooms.get(roomId) !== room || !stillNeedsFill(room, seed.id)) return;
    const inQueue = new Set(room.state.queue.map((item) => item.videoId));
    const items = picks.filter((p) => !inQueue.has(p.videoId)).map((p) => makeQueueItem(p, AUTO_ADDED_BY, true));
    if (items.length === 0) return;
    room.fillingFor = null; // เติมสำเร็จ → ถ้าคนลบเพลงที่เติมทิ้ง จะเติมใหม่ได้ (ยังติดงบ/cooldown)
    dispatch(roomId, room, { type: 'autofill', items }, { name: AUTO_ADDED_BY, socketId: null });
  } catch (err) {
    console.error('[autofill]', err.message);
  }
}

// ---------- เพลงถัดไปของโหมดฟังคนเดียว (mix.js) ----------
const MIX_COUNT = 10;
const MIX_COOLDOWN_MS = 1500; // กดเปลี่ยนชุดรัว ๆ
const SHOWN_MAX = 80;

async function maybeMix(roomId, room) {
  if (!needsMix(room.state) || room.mixing) return;
  const current = room.state.queue.find((item) => item.id === room.state.currentId);
  const now = Date.now();
  // เพลงเดิมเพิ่งหาแล้วไม่ได้อะไร → รอเปลี่ยนเพลงก่อน ไม่งั้นทุกคำสั่งจะยิงหาซ้ำ
  if (!current || room.mixFailedFor === current.id) return;
  const wait = (room.lastMixAt ?? 0) + MIX_COOLDOWN_MS - now;
  room.mixing = true;
  try {
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    room.lastMixAt = Date.now();
    const want = MIX_COUNT - upcoming(room.state).length;
    const input = {
      current, want, now: Date.now(), taste: room.taste ?? cleanTaste(null), roomHistory: room.history ?? [],
      queue: room.state.queue, blocked: blockedKeys(room), avoid: new Set(room.shown ?? []),
    };
    let picks = await pickMix(input, {
      radio: (videoId) => radioOf(room, videoId),
      findSongs: music.songs /* ไม่ถอยไป Data API: ชื่อศิลปินมาจากผู้ใช้ จะเผาโควตาทั้งเว็บได้ */,
      onError: (err) => console.error('[mix]', err.message),
    });
    if (!picks.length) picks = await searchFallback(room, current);
    if (rooms.get(roomId) !== room || room.state.whenEmpty !== 'similar') return;
    // ระหว่างรอผล คนฟังเลือกเพลงใหม่ไปแล้ว ชุดนี้เป็นแนวของเพลงเก่า → ทิ้ง แล้ว finally หาใหม่
    if (room.state.currentId !== current.id) return;
    const inQueue = new Set(room.state.queue.map((item) => item.videoId));
    const items = picks.filter((p) => !inQueue.has(p.videoId)).map((p) => ({ ...makeQueueItem(p, AUTO_ADDED_BY, true), why: p.why }));
    if (!items.length) {
      room.mixFailedFor = current.id;
      return;
    }
    room.shown = [...(room.shown ?? []), ...items.map((item) => item.videoId)].slice(-SHOWN_MAX);
    dispatch(roomId, room, { type: 'autofill', items }, { name: AUTO_ADDED_BY, socketId: null });
  } catch (err) {
    room.mixFailedFor = current.id;
    console.error('[mix]', err.message);
  } finally {
    room.mixing = false;
    if (rooms.get(roomId) === room && room.state.currentId !== current.id) maybeMix(roomId, room);
  }
}

// วิทยุใช้ไม่ได้และคลังยังว่าง → ค้นชื่อศิลปินด้วย Data API (หักงบเดียวกับการเติมคิวของห้อง)
async function searchFallback(room, current) {
  const view = { current, history: room.history ?? [], queue: room.state.queue, blocked: blockedKeys(room) };
  if (!API_KEY || !reserveUnits(SUGGEST_SEARCH_UNITS, Date.now())) return [];
  return pickSuggestions(await suggestCandidates(suggestSearchQuery(view), new Set(), API_KEY), view);
}

// ---------- วิทยุของเพลง (คิว "เพลงถัดไป" ของ YouTube) ----------
const suggestCached = createSuggestCache();
const RADIO_WAIT_MS = 9000;
const RADIO_IDS_MAX = 50;

async function radioOf(room, videoId) {
  try {
    return await suggestCached(`yt:${videoId}`, Date.now(), () => fetchUpNext(videoId, fetch, console.error));
  } catch (err) {
    // ผลที่มาจากเบราว์เซอร์จำแยกตามห้อง เครื่องที่ส่งข้อมูลเพี้ยนจะกระทบแค่ห้องตัวเอง
    room.browserRadio ??= createSuggestCache();
    return room.browserRadio(videoId, Date.now(), async () => {
      const songs = await radioFromBrowser(room, videoId);
      if (!songs.length) throw err; // แท็บอาจแค่ถูกพักไว้ ห้ามจำว่า "ไม่มี"
      return songs;
    });
  }
}

// Render โดน YouTube บล็อกเป็นช่วง ๆ แต่เบราว์เซอร์ของคนฟังไม่โดน → ให้ตัวเล่น YouTube ในเครื่องนั้นอ่านรหัสเพลงในวิทยุมาให้
// รับแค่รหัสคลิป ชื่อเพลงกับความยาว server ถาม YouTube เอง (1 หน่วยต่อ 50 เพลง) จึงปลอมชื่อเพลงเข้ามาไม่ได้
async function radioFromBrowser(room, videoId) {
  const [socketId] = room.users.keys();
  const socket = io.sockets.sockets.get(socketId);
  if (!API_KEY || !socket) return [];
  let ids;
  try {
    ids = await socket.timeout(RADIO_WAIT_MS).emitWithAck('radio:read', { videoId });
  } catch {
    return []; // หน้าเว็บรุ่นเก่า หรือแท็บถูกพักไว้
  }
  const wanted = [...new Set(Array.isArray(ids) ? ids.filter(isVideoId) : [])].filter((id) => id !== videoId).slice(0, RADIO_IDS_MAX);
  if (!wanted.length || !reserveUnits(UNITS_LENGTH, Date.now())) return [];
  return describeVideos(wanted, API_KEY, isJunk);
}

// เพลงแนะนำต่อจากเพลงที่เล่นอยู่ (กด + เข้าคิวเอง)
const SUGGEST_SEARCH_UNITS = UNITS_SEARCH + UNITS_LENGTH;

// ลองทีละทาง ได้เพลงเมื่อไหร่ก็จบ:
//  1. YouTube Music (ได้คลิปเลย ไม่กินโควตา) — บน Render โดนบล็อก IP เป็นช่วงๆ
//  2. Last.fm (ได้แค่ชื่อเพลง) — ข้ามถ้าปิดอยู่ (key ต้องเป็น Pro ตั้งแต่ 2026-12-05)
//  3. ค้นชื่อศิลปินใน YouTube (101 หน่วย หักงบเดียวกับ autofill · cache ต่อเพลง 10 นาที) — ได้ศิลปินเดิมเป็นหลัก แต่แถบไม่ว่าง
async function suggestionsFor(room, current) {
  const view = { current, history: room.history ?? [], queue: room.state.queue, blocked: blockedKeys(room) };
  let lastError = null;
  try {
    const cands = await radioOf(room, current.videoId);
    const items = pickSuggestions(cands, view);
    if (items.length) return items;
  } catch (err) {
    lastError = err;
  }
  if (lastfmUsable(LASTFM_KEY)) {
    try {
      const found = await suggestCached(`fm:${current.videoId}`, Date.now(), () => findSimilar(current, LASTFM_KEY));
      const items = pickNameSuggestions(found, view);
      if (items.length) return items;
    } catch (err) {
      lastError = err;
      console.error('[suggest:lastfm]', err.message);
    }
  }
  if (!API_KEY) {
    if (lastError) throw lastError;
    return [];
  }
  const cands = await suggestCached(`ys:${current.videoId}`, Date.now(), () => {
    if (!reserveUnits(SUGGEST_SEARCH_UNITS, Date.now())) throw new Error('งบโควตา YouTube วันนี้หมด');
    return suggestCandidates(suggestSearchQuery(view), new Set(), API_KEY);
  });
  return pickSuggestions(cands, view);
}

// ---------- โหมด host ("ฟังตามผม") ----------
// ข้อมูลประกอบที่ไม่ต้องอยู่ใน state ที่ส่งให้ทุกคน: hostSince (ได้เป็น host เมื่อไร), hostActiveAt (เล่นเพลงล่าสุดเมื่อไร)
function startHost(roomId, room, socketId, name, prevName) {
  const now = Date.now();
  clearTimeout(room.hostTimer);
  room.hostSince = now;
  room.hostActiveAt = now; // host ใหม่ได้เวลาตั้งตัว (ไปเปิด YouTube Music) ก่อนจะถูกแย่งโดยไม่ถาม
  dispatch(roomId, room, { type: 'hostStart', host: { socketId, name }, prev: prevName }, { name, socketId });
}

function stopHost(roomId, room, reason) {
  const host = room.state.host;
  if (!host) return;
  clearTimeout(room.hostTimer);
  dispatch(roomId, room, { type: 'hostStop', socketId: host.socketId, reason }, { name: host.name, socketId: host.socketId });
}

function getOrCreateRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    if (rooms.size >= MAX_ROOMS) return null;
    room = { state: createRoomState(Date.now()), users: new Map(), items: createItemState(), arena: createArena(), cleanupTimer: null, chat: [], chatSeq: 0, voices: new Map(), undo: createUndo(), map: DEFAULT_MAP };
    rooms.set(roomId, room);
  }
  clearTimeout(room.cleanupTimer);
  return room;
}

// กันคนกดรัวๆ: แต่ละ socket ส่ง action ได้ไม่เกิน N ครั้งต่อวินาที
function createRateLimiter() {
  let windowStart = 0;
  let count = 0;
  return () => {
    const now = Date.now();
    if (now - windowStart >= 1000) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= RATE_LIMIT_PER_SEC;
  };
}

const socketsPerIp = new Map();

io.on('connection', (socket) => {
  const ip = socketIp(socket);
  const open = (socketsPerIp.get(ip) ?? 0) + 1;
  if (open > MAX_SOCKETS_PER_IP) return socket.disconnect(true);
  socketsPerIp.set(ip, open);
  socket.on('disconnect', () => {
    const left = (socketsPerIp.get(ip) ?? 1) - 1;
    if (left <= 0) socketsPerIp.delete(ip);
    else socketsPerIp.set(ip, left);
  });

  let roomId = null;
  let userName = '';
  const allow = createRateLimiter();
  const allowChat = createChatLimiter();
  const typingGate = createTypingGate();
  const allowVoice = createChatLimiter(VOICE_BURST, VOICE_WINDOW_MS);
  const allowPose = createPerSecondLimiter(POSE_LIMIT_PER_SEC);
  const allowGesture = createPerSecondLimiter(GESTURE_LIMIT_PER_SEC);
  const me = () => roomId && rooms.get(roomId)?.users.get(socket.id);

  // ใช้ให้หน้าเว็บวัดว่านาฬิกาเครื่องตัวเองต่างจาก server เท่าไร
  bindTracks(socket, () => roomId && rooms.get(roomId), room => isFighter(room.arena, socket.id));
  // ผ่านด่านปีก → ปีกที่เลือกค้างไว้ขึ้นทันทีทั้งที่ตัวเองและเพื่อนเห็น
  const showLook = (user, granted = false) => {
    user.look = wornLook(user.wish, wingPasses.allowed(socket));
    socket.to(roomId).emit('avatar:look', { id: socket.id, look: user.look });
    // เจ้าของได้รับกลับเฉพาะตอนที่ต่างจากที่ตัวเองสวม: ปีกถูกถอดเพราะยังไม่ผ่านด่าน หรือเพิ่งได้สิทธิ์
    if (granted || user.look !== user.wish) socket.emit('avatar:look', { id: socket.id, look: user.look });
  };
  function showReward() {
    const user = me(), room = rooms.get(roomId);
    if (!user || !room) return;
    user.skyClear = true;
    showLook(user, true);
    io.to(roomId).emit('users', userList(room), frameList(room));
  }
  wingPasses.bind(socket, { ready: () => Boolean(me()), allow, onGrant: showReward });
  chains.bind(socket, { users: () => rooms.get(roomId)?.users ?? null, allow });
  socket.on('time', (ack) => typeof ack === 'function' && allow() && ack(Date.now()));

  // ทุกอย่างที่ลาน 3D ต้องใช้วาด · duels = แมตช์ที่กำลังสู้ (ซ่อนตัวคนที่อยู่ในลาน) · duelWins = มงกุฎ
  const loungeView = (room) => ({
    you: socket.id,
    map: room.map,
    avatars: avatarList(room),
    items: groundList(room.items),
    duels: [...room.arena.matches.values()].map((m) => publicMatch(m, Date.now())),
    duelWins: allWins(room.arena),
    champion: championInfo(room),
    weather: weather.view(Date.now()),
  });

  socket.on('join', (payload, ack) => {
    if (typeof ack !== 'function' || roomId || !allow()) return;
    // ป้องกันแท็บเก่านำโปรไฟล์อีกบัญชีมาใช้ตอนเชื่อมใหม่
    if ((payload?.accountMarker ?? null) !== (socket.data.account?.marker ?? null)) {
      return ack({ accountChanged: true });
    }
    const solo = payload?.solo === true;
    const requested = solo ? ':solo:' + socket.id : normalizeRoomId(payload?.room);
    if (!solo && !isRoomId(requested)) return ack({ error: 'ชื่อห้องไม่ถูกต้อง' });
    const room = getOrCreateRoom(requested);
    if (!room) return ack({ error: 'ห้องเต็มแล้ว ลองใหม่ภายหลัง' });

    roomId = requested;
    if (solo) {
      room.state = restoreSolo(payload.resume, Date.now());
      room.taste = cleanTaste(payload.taste);
    }
    userName = cleanName(payload?.name);
    const wish = cleanLook(payload?.look);
    const user = { name: userName, wish, look: wornLook(wish, wingPasses.allowed(socket)), pose: spawnPose(Math.random, room.map), held: null, face: socket.data.account?.avatar ?? null };
    user.skyClear = wingPasses.cleared(socket);
    room.users.set(socket.id, user);
    socket.join(roomId);
    socket.data.onProfile = (profile) => {
      userName = profile.name;
      Object.assign(user, { name: profile.name, face: profile.avatar });
      io.to(roomId).emit('face', { name: user.name, face: user.face });
      io.to(roomId).emit('avatar:name', { id: socket.id, name: user.name });
      io.to(roomId).emit('users', userList(room), frameList(room));
      socket.emit('profile', profile);
    };
    ack({ state: snapshot(room), users: userList(room), frames: frameList(room), faces: faceList(room), chat: room.chat, duelQueue: queueNames(room.arena), duelLobby: lobbyView(room.arena), duelFfa: ffaView(room.arena), ...loungeView(room) });
    if (solo) maybeMix(roomId, room);
    checkWeather(); // คนแรกหลัง server ว่างมานาน: ดึงทันที ไม่ต้องรอรอบถัดไป
    if (user.face) socket.to(roomId).emit('face', { name: userName, face: user.face });
    socket.to(roomId).emit('users', userList(room), frameList(room));
    socket.to(roomId).emit('avatar:join', avatarOf(socket.id, user));
  });

  // ลาน 3D โหลดเมื่อเปิดเกม ซึ่งอาจนานหลังเข้าห้อง → ขอภาพล่าสุดของลานอีกครั้งตอนนั้น
  socket.on('lounge:sync', (_payload, ack) => {
    const room = roomId && rooms.get(roomId);
    if (room && typeof ack === 'function' && allow()) ack(loungeView(room));
  });

  // เปลี่ยนแมพให้ทั้งห้อง: พิกัดเดิมใช้กับแมพใหม่ไม่ได้ จึงแจกจุดเกิดใหม่ทุกคนไปพร้อมกัน
  socket.on('lounge:map', (map, ack) => {
    const room = roomId && rooms.get(roomId);
    if (!room || typeof ack !== 'function' || !allow()) return;
    if (!isMap(map)) return ack({ error: 'ไม่มีแมพนี้' });
    if (map === room.map) return ack({ map });
    room.map = map;
    room.items = createItemState();
    const poses = [...room.users].map(([id, user]) => {
      user.pose = spawnPose(Math.random, map);
      return { id, pose: user.pose };
    });
    io.to(roomId).emit('lounge:map', { map, poses, by: userName });
    ack({ map });
  });

  socket.on('action', (raw) => {
    const room = roomId && rooms.get(roomId);
    if (!room || !allow()) return;
    const actor = { name: userName, socketId: socket.id, ref: Number.isSafeInteger(raw?.ref) ? raw.ref : 0 };
    if (soloRoom(roomId) && SOLO_ACTIONS.has(raw?.type)) return dispatch(roomId, room, raw, actor);
    const clean = sanitizeAction(raw, userName);
    // "ไม่เอาแนวนี้": หาศิลปิน + เพลงที่ต้องเอาออกที่ server (client ส่งมาแค่ id)
    let action = clean?.type === 'dislike' ? planDislike(room.state, clean.id) : clean;
    // เอากลับมาได้เฉพาะเพลงที่ตัวเองเพิ่งเอาออก
    if (clean?.type === 'restore') action = { type: 'restore', entries: room.undo.take(socket.id, Date.now()) };
    if (action) dispatch(roomId, room, action, actor);
  });

  // ฟังคนเดียว: คลังเปลี่ยน (กดถูกใจ นำเข้าข้อมูล) → ใช้รสนิยมล่าสุดกับเพลงชุดต่อไป
  socket.on('taste', (raw) => {
    const room = roomId && rooms.get(roomId);
    if (room && soloRoom(roomId) && allow()) room.taste = cleanTaste(raw);
  });

  // กด "ฟังตามผม": ตอบ { ok } / { confirm, host } (host เดิมกำลังเปิดเพลง ต้องถามก่อน) / { error }
  socket.on('suggest', async (_raw, ack) => {
    const room = roomId && rooms.get(roomId);
    if (typeof ack !== 'function') return;
    if (!room || !allow()) return ack({ items: [] });
    const current = room.state.queue.find((item) => item.id === room.state.currentId);
    if (!current) return ack({ items: [] });
    try {
      ack({ forId: current.id, items: await suggestionsFor(room, current) });
    } catch (err) {
      console.error('[suggest]', err.message);
      ack({ forId: current.id, items: [], error: 'หาเพลงแนะนำไม่ได้ตอนนี้' });
    }
  });

  // กด + เพลงแนะนำที่มาจาก Last.fm (ยังไม่มีคลิป) → ค้นหาคลิปตอนนี้ · ใช้โควตาเท่ากับคนค้นเอง 1 ครั้ง
  socket.on('suggest:resolve', async (raw, ack) => {
    const room = roomId && rooms.get(roomId);
    if (typeof ack !== 'function') return;
    if (!room || !allow()) return ack({ error: 'ลองใหม่อีกครั้ง' });
    if (!API_KEY) return ack({ error: 'ยังไม่ได้ตั้ง YOUTUBE_API_KEY — ค้นหาคลิปไม่ได้' });
    const current = room.state.queue.find((item) => item.id === room.state.currentId);
    try {
      ack(await resolveNamed(raw, { current, history: room.history ?? [], queue: room.state.queue }, {
        search: (q) => search(q, API_KEY),
        keepSongLength: (items) => keepSongLength(items, API_KEY),
      }));
    } catch (err) {
      console.error('[suggest:resolve]', err.message);
      ack({ error: err.status === 403 ? 'โควต้าค้นหาวันนี้หมดแล้ว' : 'ค้นหาคลิปไม่สำเร็จ' });
    }
  });

  socket.on('host:start', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    if (!allow()) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const host = room.state.host;
    const now = Date.now();
    const decision = decideHostStart({
      host,
      socketId: socket.id,
      hostConnected: Boolean(host && room.users.has(host.socketId)),
      since: room.hostSince ?? 0,
      activeAt: room.hostActiveAt ?? 0,
      now,
      force: payload?.force === true,
    });
    if (decision === 'same') return reply({ ok: true });
    if (decision === 'confirm') return reply({ confirm: true, host: host.name });
    if (decision === 'cooldown') return reply({ error: `${host.name} เพิ่งเป็น host รออีก ${cooldownLeftSec(room.hostSince, now)} วิ` });
    // ถูกแย่ง → บอก host เดิมให้หยุดส่งเพลงและเปิดเสียงเว็บกลับ
    if (host) io.to(host.socketId).emit('host:kicked', { by: userName });
    startHost(roomId, room, socket.id, userName, host?.name);
    return reply({ ok: true });
  });

  socket.on('host:stop', () => {
    const room = roomId && rooms.get(roomId);
    if (room?.state.host?.socketId === socket.id) stopHost(roomId, room, 'stop');
  });

  // สถานะจาก YouTube Music ของ host (extension → หน้าเว็บ host → ที่นี่) · รับเฉพาะจาก host ตัวจริง
  socket.on('host:state', (raw) => {
    const room = roomId && rooms.get(roomId);
    if (!room || room.state.host?.socketId !== socket.id || !allow()) return;
    const now = Date.now();
    const clean = cleanHostState(raw, now);
    if (!clean) return;
    if (clean.isPlaying) room.hostActiveAt = now;
    dispatch(roomId, room, { type: 'hostSync', ...clean, item: makeQueueItem(clean, userName) }, { name: userName, socketId: socket.id });
  });

  // กำลังพิมพ์: จุดในป้ายชื่อบนหัว ไม่เก็บและไม่ส่งตัวข้อความ
  socket.on('typing', (raw) => {
    const on = me() ? typingGate(raw, Date.now()) : null;
    if (on !== null) socket.to(roomId).emit('typing', { id: socket.id, on });
  });

  // แชท: ตอบ ack ว่าส่งได้ไหม (หน้าเว็บจะได้บอกว่า "ส่งถี่ไป" แทนการเงียบหาย)
  socket.on('chat', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    const text = cleanChatText(raw);
    if (!text) return reply({ error: 'ข้อความว่าง' });
    if (!allowChat(Date.now())) return reply({ error: 'ส่งถี่ไป รอแป๊บนึง' });
    room.chatSeq += 1;
    const message = { id: room.chatSeq, name: userName, text, at: Date.now(), bySocket: socket.id };
    room.chat = appendChat(room.chat, message);
    io.to(roomId).emit('chat', message);
    return reply({ ok: true });
  });

  // ข้อความเสียง: บรรทัดแชทส่งแค่ความยาวคลิป ตัวเสียงค่อยดึงตอนกดเล่น (voice:get)
  // คนเข้าห้องทีหลังจะได้ไม่ต้องโหลดเสียงทุกคลิปพร้อมประวัติแชท
  socket.on('voice', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    const clip = cleanVoice(raw);
    if (clip.error) return reply(clip);
    if (!allowVoice(Date.now())) return reply({ error: 'ส่งเสียงถี่ไป รอแป๊บนึง' });
    room.chatSeq += 1;
    const message = { id: room.chatSeq, name: userName, voice: { dur: clip.dur }, at: Date.now(), bySocket: socket.id };
    room.voices = appendVoice(room.voices, message.id, { audio: clip.audio, mime: clip.mime });
    room.chat = appendChat(room.chat, message);
    io.to(roomId).emit('chat', message);
    return reply({ ok: true });
  });

  socket.on('voice:get', (id, ack) => {
    if (typeof ack !== 'function' || !allow()) return;
    const clip = roomId && rooms.get(roomId)?.voices.get(id);
    if (!clip) return ack({ error: 'คลิปนี้หมดอายุแล้ว' });
    return ack(clip);
  });

  // ห้อง 3D: ตำแหน่งส่งแบบ volatile (หลุดบางแพ็กเก็ตได้ ตัวถัดไปมาแทน) · ท่าทาง/หน้าตาส่งปกติ
  socket.on('pose', (raw) => {
    const user = me();
    const pose = user && allowPose(Date.now()) && cleanPose(raw);
    if (!pose) return;
    if (!equippedWing(user.look)) pose.glide = pose.fly = false;
    user.pose = pose;
    socket.to(roomId).volatile.emit('pose', { id: socket.id, ...pose });
  });

  socket.on('gesture', (raw) => {
    const type = me() && allowGesture(Date.now()) && cleanGesture(raw);
    if (type) socket.to(roomId).emit('gesture', { id: socket.id, type });
  });

  socket.on('look', (raw) => {
    const user = me();
    if (!user || !allowGesture(Date.now())) return;
    user.wish = cleanLook(raw);
    showLook(user);
  });

  // ไอเทม: client บอกว่าเดินทับของชิ้นไหน → server เช็คระยะ/ว่ายังมีของ แล้วบอกทุกคน
  socket.on('item:pick', (rawId) => {
    const room = roomId && rooms.get(roomId);
    const user = me();
    if (!user || !allowGesture(Date.now())) return;
    const res = pickUp(room.items, user, rawId);
    if (!res) return;
    emitItems(roomId, room);
    io.to(roomId).emit('avatar:held', { id: socket.id, kind: res.held });
  });

  socket.on('item:drop', () => {
    const room = roomId && rooms.get(roomId);
    const user = me();
    if (!user || !allowGesture(Date.now()) || !drop(room.items, user)) return;
    emitItems(roomId, room);
    io.to(roomId).emit('avatar:held', { id: socket.id, kind: null });
  });

  // ---------- ลานประลอง ----------
  // กดปุ่มประลอง: อยู่ในคิว = ยกเลิก · ไม่อยู่ = เข้าคิว (มีคนรออยู่ = เริ่มเลย) · ตอบ { queued } ให้ปุ่มเปลี่ยนสถานะ
  const allowDuelPose = createPerSecondLimiter(POSE_LIMIT_PER_SEC);
  const allowAttack = createPerSecondLimiter(ATTACK_LIMIT_PER_SEC);
  socket.on('duel:join', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room || !allowGesture(Date.now())) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const arena = room.arena;
    if (leaveQueue(arena, socket.id)) {
      emitDuelQueue(roomId, room);
      return reply({ queued: false });
    }
    const now = Date.now();
    const res = joinQueue(arena, socket.id, userName, now, payload?.cls ?? payload?.loadout, payload?.skills); // loadout = หน้าเว็บรุ่นเก่าที่ยังเปิดค้าง
    if (res.error) return reply(res);
    if (res.match) emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
    else {
      emitDuelQueue(roomId, room);
      emitDuelLobby(roomId, room); // เข้าคิว 1v1 = ออกจากห้องรอ 2v2
    }
    return reply({ queued: Boolean(res.queued) });
  });

  // ห้องรอ 2v2: { team: 0|1 } เลือก/ย้ายฝั่ง · { team: null } ออก · ครบ 4 คนเริ่มเลย
  socket.on('duel:team', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    // ออกไม่ติดตัวจำกัดความถี่ (กดแล้วต้องถอนได้เสมอ)
    if (raw?.team === null) {
      if (leaveTeam(room.arena, socket.id)) emitDuelLobby(roomId, room);
      return reply({ joined: false });
    }
    const now = Date.now();
    if (!allowGesture(now)) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const res = joinTeam(room.arena, { id: socket.id, name: userName, cls: raw?.cls, skills: raw?.skills }, raw?.team, now);
    if (res.error) return reply(res);
    if (res.match) emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
    else {
      emitDuelLobby(roomId, room);
      emitDuelQueue(roomId, room); // เข้าห้องรอ = ออกจากคิว 1v1
    }
    return reply({ joined: true });
  });

  // เหลือคนสุดท้าย: { join: true, cls, skills } เข้าหรือเปลี่ยนชุด · { join: false } ออก · { start: true, bots } เริ่ม (คนในห้องรอคนไหนกดก็ได้)
  socket.on('duel:ffa', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    if (raw?.join === false) {
      if (leaveTeam(room.arena, socket.id)) emitDuelLobby(roomId, room);
      return reply({ joined: false });
    }
    const now = Date.now();
    if (!allowGesture(now)) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    if (raw?.start === true) {
      const res = startFfaMatch(room.arena, socket.id, raw.bots, now, randomLook);
      if (res.error) return reply(res);
      emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
      return reply({ ok: true });
    }
    const res = joinFfa(room.arena, { id: socket.id, name: userName, cls: raw?.cls, skills: raw?.skills });
    if (res.error) return reply(res);
    emitDuelLobby(roomId, room);
    emitDuelQueue(roomId, room);
    return reply(res);
  });

  // ซ้อมกับ NPC (ง่าย/กลาง/ยาก) · ได้เฉพาะตอนลานว่าง
  socket.on('duel:npc', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room || !allowGesture(Date.now())) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const now = Date.now();
    const res = startBotMatch(room.arena, socket.id, userName, raw?.level, now, randomLook(), Math.random, raw?.cls ?? raw?.loadout, raw?.botWeapon, raw?.skills);
    if (res.error) return reply(res);
    emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
    return reply({ ok: true });
  });

  // ยอมแพ้/ออกจากลานกลางคัน → อีกฝ่ายชนะ
  socket.on('duel:quit', () => {
    const room = roomId && rooms.get(roomId);
    if (!room || !isFighter(room.arena, socket.id)) return;
    const now = Date.now();
    emitDuelEvents(roomId, room, forfeit(room.arena, socket.id, now), now);
  });

  // ตำแหน่งในลาน (พิกัดในลาน) → ส่งต่อให้คู่ต่อสู้ + คนดู
  const myMatch = () => {
    const room = roomId && rooms.get(roomId);
    return room ? matchOf(room.arena, socket.id) : null;
  };
  socket.on('duel:pose', (raw) => {
    const match = myMatch();
    if (!match || !allowDuelPose(Date.now())) return;
    const pose = setDuelPose(match, socket.id, raw, Date.now());
    if (!pose) return;
    // socket.to = ไม่ส่งกลับหาตัวเอง
    socket.to(audienceOf(roomId, match)).volatile.emit('duel:pose', { id: socket.id, ...pose });
  });

  socket.on('duel:attack', (raw) => {
    const match = myMatch();
    const now = Date.now();
    if (!match || !allowAttack(now)) return;
    const swing = duelAttack(match, socket.id, raw?.ry, now, { air: raw?.air === true });
    if (swing) io.to(audienceOf(roomId, match)).emit('duel:swing', { id: socket.id, ...swing });
  });

  // สกิลของอาชีพ (slot q/r/v) · ใช้ไม่ได้ (cooldown/มึน) = บอกคนกดคนเดียว ให้หน้าเว็บคืนสถานะ
  socket.on('duel:skill', (raw) => {
    const match = myMatch();
    const now = Date.now();
    if (!match || !allowAttack(now)) return;
    const slot = SLOTS.includes(raw?.slot) ? raw.slot : 'q'; // หน้าเว็บเก่าที่ยังไม่รีเฟรชไม่ส่ง slot
    const res = useSkill(match, socket.id, raw?.ry, now, slot, { put: raw?.put, own: raw?.own });
    if (res) io.to(audienceOf(roomId, match)).emit('duel:skill', { id: socket.id, slot, ...res });
    else socket.emit('duel:skill', { id: socket.id, denied: true, slot, skillIn: slotIn(match.fighters[socket.id], slot, now) });
  });

  // ท่าชาร์จ: on = เริ่มชาร์จ (กดค้าง) · off = ปล่อย → ออกท่า/ยกเลิก · ทุกเครื่องเห็นท่าง้าง/แสงชาร์จ
  // ปฏิเสธ = บอกคนกดคนเดียว (หน้าเว็บหยุดแสงชาร์จ)
  socket.on('duel:charge', (raw) => {
    const match = myMatch();
    const now = Date.now();
    const on = Boolean(raw?.on);
    if (!match || !(on ? allowGesture(now) : allowAttack(now))) return;
    const res = duelCharge(match, socket.id, on, raw?.ry, now, raw?.own);
    if (res) io.to(audienceOf(roomId, match)).emit('duel:charge', { id: socket.id, ...res });
    else socket.emit('duel:charge', { id: socket.id, denied: true });
  });

  // โหมดลองอาวุธ: เปลี่ยนอาวุธในมือเป็นชิ้นไหนก็ได้ (แมตช์จริงเปลี่ยนไม่ได้ · server เช็ค)
  socket.on('duel:practiceWeapon', (raw) => {
    const match = myMatch();
    const now = Date.now();
    if (!match) return;
    const gone = [];
    const done = allowGesture(now) && setPracticeWeapon(match, socket.id, raw?.kind, now, raw?.skills, gone);
    // ไม่รับก็ต้องบอกกลับ ไม่งั้นหน้าเว็บโชว์สกิลใหม่แต่ server ยังถือสกิลเก่า กดแล้วไม่ออก
    io.to(done ? audienceOf(roomId, match) : socket.id).emit('duel:state', publicMatch(match, now));
    if (gone.length) emitDuelEvents(roomId, rooms.get(roomId), gone.map((ev) => ({ ...ev, matchId: match.id })), now);
  });

  // ท่าป้องกัน/หลบ: block (ยก/ลดการ์ด) · roll (· dash ปิดไว้) · heal (ดื่มยา) → server เช็ค แล้วบอกทั้งสองคนให้เล่นท่า
  socket.on('duel:act', (raw) => {
    const match = myMatch();
    const now = Date.now();
    if (!match || !allowAttack(now)) return;
    const res = duelAct(match, socket.id, raw?.type, now, raw?.on);
    if (res) io.to(audienceOf(roomId, match)).emit('duel:act', { id: socket.id, ...res, stamina: Math.round(match.fighters[socket.id].stamina) });
    else if (raw?.type === 'roll' || raw?.type === 'dash' || raw?.type === 'heal') socket.emit('duel:act', { id: socket.id, act: 'denied', stamina: Math.round(match.fighters[socket.id]?.stamina ?? 0) });
  });

  // ท้าเฉพาะคน ({ to: ไอดีคนในห้อง }) หรือยกเลิกคำท้า ({ to: null }) · อีกฝ่ายต้องกดรับก่อนถึงเข้าลาน
  socket.on('duel:challenge', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    const gone = (target) => io.to(target).emit('duel:challengeGone', { from: socket.id });
    // ยกเลิกไม่ติดตัวจำกัดความถี่ (กดแล้วต้องถอนได้เสมอ)
    if (raw?.to === null) {
      const old = cancelChallenge(room.arena, socket.id);
      if (old) gone(old);
      return reply({ cancelled: true });
    }
    const now = Date.now();
    if (!allowGesture(now)) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const to = raw?.to;
    if (typeof to !== 'string' || !room.users.has(to)) return reply({ error: 'คนนี้ไม่อยู่ในห้องแล้ว' });
    const res = sendChallenge(room.arena, { id: socket.id, name: userName, cls: raw?.cls, skills: raw?.skills }, to, now);
    if (res.error) return reply(res);
    if (res.match) {
      emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
      return reply({ started: true });
    }
    if (res.replaced) gone(res.replaced);
    if (res.sent) io.to(to).emit('duel:challenged', { from: socket.id, name: userName, ms: CHALLENGE_TTL_MS });
    return reply({ sent: true, ms: CHALLENGE_TTL_MS });
  });

  // ตอบคำท้า ({ from, accept }) · ปฏิเสธ = บอกคนท้า (reason 'mobile' = เครื่องนี้เล่นลานไม่ได้)
  socket.on('duel:answer', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    const now = Date.now();
    const from = raw?.from;
    if (raw?.accept !== true) {
      if (declineChallenge(room.arena, socket.id, from, now)) {
        io.to(from).emit('duel:declined', { by: socket.id, name: userName, reason: raw?.reason === 'mobile' ? 'mobile' : null });
      }
      return reply({ ok: true });
    }
    if (!allowGesture(now)) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const res = acceptChallenge(room.arena, { id: socket.id, name: userName, cls: raw?.cls, skills: raw?.skills }, from, now);
    if (res.error) return reply(res);
    emitDuelEvents(roomId, room, [{ type: 'start', match: res.match }], now);
    return reply({ ok: true });
  });

  // กดดูแมตช์ ({ matchId }) หรือเลิกดู ({ matchId: null }) · ตอบ { match } เป็นภาพ ณ ตอนนั้นให้หน้าเว็บตั้งฉาก
  socket.on('duel:watch', (raw, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = roomId && rooms.get(roomId);
    if (!room) return reply({ error: 'ยังไม่ได้เข้าห้อง' });
    // เลิกดูไม่ติดตัวจำกัดความถี่ (กดแล้วต้องออกได้เสมอ)
    if (raw?.matchId === null) {
      stopWatching(socket);
      return reply({ ok: true });
    }
    const now = Date.now();
    if (!allowGesture(now)) return reply({ error: 'กดถี่ไป รอแป๊บนึง' });
    const res = watchTarget(room.arena, socket.id, raw?.matchId);
    if (res.error) return reply(res);
    stopWatching(socket);
    socket.data.watching = watchRoom(roomId, res.match.id);
    socket.join(socket.data.watching);
    return reply({ match: publicMatch(res.match, now) });
  });

  socket.on('disconnect', () => {
    const room = roomId && rooms.get(roomId);
    if (!room) return;
    const wasQueued = queueNames(room.arena).length;
    const fighter = isFighter(room.arena, socket.id);
    const wasWaiting = room.arena.lobby.length;
    const duelEvents = forfeit(room.arena, socket.id, Date.now());
    if (duelEvents.length) emitDuelEvents(roomId, room, duelEvents, Date.now());
    if (!fighter && wasQueued !== queueNames(room.arena).length) emitDuelQueue(roomId, room);
    if (wasWaiting !== room.arena.lobby.length) emitDuelLobby(roomId, room);
    const leaving = room.users.get(socket.id);
    if (leaving && drop(room.items, leaving)) emitItems(roomId, room); // ออกไปแล้วของหล่นไว้ตรงนั้น
    room.users.delete(socket.id);
    room.undo.forget(socket.id);
    // host หลุด: รอต่อกลับ (หน้าเว็บกด host:start ให้เองตอน join ใหม่) ถ้าไม่กลับมา → คืนห้องให้ทุกคนคุม
    if (room.state.host?.socketId === socket.id) {
      const id = roomId;
      clearTimeout(room.hostTimer);
      room.hostTimer = setTimeout(() => {
        if (rooms.get(id) === room && room.state.host?.socketId === socket.id) stopHost(id, room, 'left');
      }, HOST_GRACE_MS);
    }
    io.to(roomId).emit('users', userList(room), frameList(room));
    io.to(roomId).emit('avatar:leave', { id: socket.id });
    if (room.users.size === 0) {
      const id = roomId;
      if (soloRoom(id)) rooms.delete(id);
      else room.cleanupTimer = setTimeout(() => rooms.delete(id), EMPTY_ROOM_TTL_MS);
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`🎧 listen-together พร้อมที่ http://localhost:${PORT}`);
  if (!API_KEY) console.log('   (ยังไม่มี YOUTUBE_API_KEY — ค้นหาปิดอยู่ ใช้การวางลิงก์แทนได้)');
  if (API_KEY) console.log(`   ต่อเพลงแนวเดียวกัน: ${LASTFM_KEY ? 'ใช้ Last.fm หาเพลงคล้าย' : 'ค้นจากชื่อศิลปิน (ไม่มี LASTFM_API_KEY)'}`);
  // ลองแหล่งคิว YouTube ทุกแบบครั้งเดียวตอนเปิด แล้วบันทึกเวลา (ดูใน log ของ Render ว่าแหล่งไหนใช้ได้บนเครื่องนั้น)
  // ไม่รอผล server เปิดรับคนได้เลย · YTMUSIC_PROBE=0 = ปิด
  if (process.env.YTMUSIC_PROBE !== '0') probeSources().catch((err) => console.error('[ytmusic:probe]', err.message));
});
