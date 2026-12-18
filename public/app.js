// หน้าเว็บหลัก: ต่อ socket → รับสถานะห้อง → ให้ sync.js คุมตัวเล่น → ให้ ui.js วาด
// ทุกปุ่ม (play/pause/skip/เพิ่มเพลง) ไม่ได้สั่งตัวเล่นตรงๆ แต่ส่ง action ไป server
// แล้วรอ server กระจายสถานะใหม่กลับมาให้ทุกเครื่อง (รวมเครื่องเราด้วย) → ทุกคนเห็นเหมือนกัน
import { createClock } from './clock.js';
import { createPlayer } from './player.js';
import { isRoomId, normalizeRoomId, suggestRoomName } from './room-name.js';
import { createMvSize } from './mv-size.js';
import { createSyncer, currentItem, expectedPosition } from './sync.js';
import { createQueueDrag } from './queue-drag.js';
import { createNotifier } from './notify.js';
import { randomLook } from './lounge-avatar.js';
import { createPanels, isDesktop } from './lounge-panels.js';
import { createHostLink } from './host-link.js';
import { createLyrics } from './lyrics.js';
import { createChallenges } from './duel-challenge.js';
import { createTeamLobby } from './duel-lobby.js';
import { createStageView } from './stage-view.js';
import { createScreenFull } from './screen-full.js';
import { createVolume } from './volume.js';
import { canRecord, createRecorder, createVoicePlayer, formatDur } from './voice.js';
import { createMediaSession, registerServiceWorker } from './pwa.js';
import { createMobileNav } from './mobile-nav.js';
import { createThemeToggle } from './theme.js';
import * as ui from './ui.js';
import { quadInside, quadMatrix } from './lounge-screen.js';

const TICK_MS = 400;
const NAME_KEY = 'listen-together:name';
const LOOK_KEY = 'listen-together:look';
const IN_SYNC_SEC = 0.3;
const DRIFT_SMOOTHING = 0.3; // ค่าที่โชว์บนป้ายเฉลี่ยแบบนุ่ม จะได้ไม่กระพริบทุก tick
const $ = (id) => document.getElementById(id);

import { createLibrary } from './library.js';
import { bindMarquee } from './marquee.js';
import { setFace } from './animal-avatar.js';
import { PREFS_EVENT } from './prefs.js';
import { askLogin, setupAccount } from './account.js';
let member = null; // { marker, save, flush } เมื่อล็อกอินแล้ว
let solo = false;
let library;
let roomId = roomFromUrl(); // null = เปิดเว็บเปล่าๆ → ให้ตั้งชื่อห้อง/เลือกห้องในหน้าเข้าห้อง
const socket = window.io({ autoConnect: true });
const clock = createClock(socket);

let room = null; // สถานะล่าสุดจาก server
let joined = false;
let player = null;
let syncer = null;
let isDragging = false;
// กันส่ง 'ended' ซ้ำ: ผูกกับ id + refTime เพราะเพลงเดิมถูกสั่งเล่นใหม่ได้ (กด play หลังคิวจบ / วนคิว)
let reportedEndKey = null;
let lastEventSeq = 0;
let smoothDrift = 0;
let searchEnabled = false;
let activeTab = 'queue';
let unread = 0;
// socket.id เปลี่ยนทุกครั้งที่ต่อใหม่ → จำไว้ทุกตัว ข้อความเก่าของเราจะยังเป็น "คุณ"
const mySocketIds = new Set();
const isMine = (msg) => mySocketIds.has(msg.bySocket);
const CHAT_TOAST_LEN = 60;
const notifier = createNotifier();
let lounge = null; // ห้อง 3D (null = เครื่องนี้เปิด WebGL ไม่ได้ → ใช้แบบไม่มีห้อง 3D)
let myLook = loadLook();
let lyrics = null;
let panels = null; // แผงวิธีเล่น / แต่งตัว / เมนูประลอง
let stageView = null;
let screenFull = null; // ดูจอเต็มจอ (screen-full.js)
// เสียงเพลงเครื่องนี้ · host ฟังจาก YouTube Music อยู่แล้ว → บังคับปิดเสียงเว็บ (ไม่ทับค่าที่ผู้ใช้ตั้ง)
// autoMuted: เบราว์เซอร์ไม่ยอมเริ่มเสียงเอง (iPad/iPhone) → เล่นแบบปิดเสียงไปก่อนจนกว่าจะแตะปุ่มเปิดเสียง
let autoMuted = false;
const volume = createVolume({ getPlayer: () => player, forcedMute: () => isHosting || autoMuted });
let wakeLock = null;
let mediaSession = null;

function loadLook() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOOK_KEY));
    // server กรองค่าซ้ำอีกชั้น · ตัวที่บันทึกไว้ก่อนมีส่วนใหม่ (ของบนหลัง/ลายชุด/คลาสตัวละคร) → สุ่มเติมส่วนที่ขาดแล้วจำไว้ (ส่วนเดิมไม่เปลี่ยน)
    if (saved && typeof saved === 'object') return ['back', 'outfit', 'cls'].every((k) => k in saved) ? saved : saveLook({ ...randomLook(), ...saved });
  } catch {
    // ไม่มี/อ่านไม่ได้ → สุ่มใหม่
  }
  return saveLook(randomLook());
}

function saveLook(look) {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    // จำไม่ได้ก็แค่ได้ตัวใหม่ทุกครั้ง
  }
  return look;
}

// ---------- ห้อง ----------
function roomFromUrl() {
  const id = normalizeRoomId(new URLSearchParams(location.search).get('room'));
  return isRoomId(id) ? id : null;
}

// ใส่ชื่อห้องลง URL ให้คัดลอกลิงก์ไปชวนเพื่อนได้ตรงห้อง
function enterRoom(id) {
  roomId = id;
  const params = new URLSearchParams(location.search);
  params.set('room', id);
  history.replaceState(null, '', `${location.pathname}?${params}`);
  $('room-id').textContent = id;
}

const send = (action) => joined && socket.emit('action', action);

function join() {
  socket.emit('join', { accountMarker: member?.marker, solo, resume: solo ? library.resume() : undefined, room: roomId, name: $('gate-name').value, look: myLook }, (res) => {
    if (res?.accountChanged) {
      ui.toast('บัญชีเปลี่ยนแล้ว กรุณาเข้าห้องอีกครั้ง');
      location.reload();
      return;
    }
    if (res?.error) {
      if (solo) {
        solo = false;
        document.body.classList.remove('is-solo');
        $('solo-start').disabled = false;
      }
      return ui.toast(res.error);
    }
    if (!joined) member?.save($('gate-name').value, myLook);
    joined = true;
    if (solo) dismissGate();
    lounge?.reset(res.avatars ?? [], res.you, res.items ?? [], res.duels ?? [], res.duelWins ?? {}, res.champion ?? null);
    lounge?.setWeather(res.weather);
    duelQueued = false;
    challenges.reset(); // ต่อใหม่ = socket ใหม่ คำท้าเก่าใช้ไม่ได้แล้ว
    teamLobby.reset(res.duelLobby);
    renderDuelButton(res.duelQueue ?? [], false);
    lastEventSeq = res.state.event?.seq ?? 0; // เหตุการณ์ก่อนเราเข้าห้อง ไม่ต้องเด้ง
    applyState(res.state, true);
    for (const { name, face } of res.faces ?? []) setFace(name, face);
    renderUsers(res.users);
    library.refresh(); // ข้อความบนปุ่มคลังต่างกันระหว่างฟังคนเดียวกับห้องเพื่อน
    ui.renderChatHistory(res.chat ?? [], isMine);
    if (wantHost) requestHost({ silent: true }); // หลุดแล้วต่อใหม่ระหว่างเป็น host → ขอคืน (server รอไว้ 30 วิ)
  });
}

function applyState(next, force = false) {
  if (!force && room && next.version <= room.version) return; // ข้อความเก่ามาช้า → ทิ้ง
  room = next;
  ui.setQueued(upcomingVideoIds());
  library.capture(room, expectedPosition(room, clock.serverNow()));
  const ev = room.event;
  if (ev && ev.seq > lastEventSeq) {
    lastEventSeq = ev.seq;
    if (ev.bySocket !== socket.id) ui.toastEvent(ev); // ของที่เรากดเองไม่ต้องเด้งบอกตัวเอง
  }
  // host ของห้องไม่ใช่ socket ไหนของเราแล้ว (ถูกแย่ง/หมดเวลารอ) → เลิกทำตัวเป็น host
  // เช็คกับ mySocketIds เพราะตอนต่อใหม่ host ยังเป็น socket เก่าของเราอยู่ (กำลังขอคืน)
  if (isHosting && !mySocketIds.has(room.host?.socketId)) {
    wantHost = false;
    setHosting(false);
  }
  renderHost();
  renderQueue();
  ui.renderNowPlaying(room);
  renderStage();
  ui.renderMode(room.whenEmpty);
  lounge?.setScreen(currentItem(room)?.title ?? null, room.isPlaying);
  $('game-song').textContent = currentItem(room)?.title ?? 'ยังไม่มีเพลง';
  placeStageMv();
  syncer?.reconcile(room, clock.serverNow());
}

// เพลงแนะนำต่อจากเพลงที่เล่นอยู่ (กล่องท้ายคิว): ขอ server ครั้งเดียวต่อเพลง · โหมด host ไม่ใช้คิว เลยไม่แสดง
// เพลงที่เข้าคิวไปแล้ว (ใครกดก็ตาม) ตัดออกตอนวาด ไม่ต้องขอใหม่
const suggest = { forId: null, items: [], page: 0 };
function loadSuggest() {
  const id = room?.host ? null : room?.currentId ?? null;
  if (id === suggest.forId) return;
  Object.assign(suggest, { forId: id, items: [], page: 0 });
  if (!id || !joined) return;
  socket.emit('suggest', null, (res) => {
    if (suggest.forId !== id || !Array.isArray(res?.items)) return; // เพลงเปลี่ยนไปแล้วระหว่างรอ
    suggest.items = res.items;
    renderQueue();
  });
}
// เพลงจาก YouTube Music มีคลิปแล้วเพิ่มได้เลย · เพลงจาก Last.fm (ไม่มี videoId) ให้ server ค้นหาคลิปก่อน
// หาคลิปที่ตรงชื่อไม่เจอ → เปิดผลค้นด้วยชื่อเพลงนั้นให้เลือกเอง · คืน false = ปุ่ม + กดได้อีก
function addSuggestion(item) {
  if (item.videoId) {
    addToQueue(item);
    return true;
  }
  return new Promise((resolve) => {
    socket.emit('suggest:resolve', { artist: item.artist, track: item.track }, (res) => {
      if (res?.item) {
        addToQueue(res.item);
        return resolve(true);
      }
      if (res?.query) {
        $('search-input').value = res.query;
        runSearch(res.query);
      } else ui.toast(res?.error ?? 'เพิ่มเพลงไม่สำเร็จ');
      resolve(false);
    });
  });
}
function suggestView() {
  if (room?.host) return null;
  const inQueue = new Set(room.queue.map((q) => q.videoId));
  // ศิลปินที่เพิ่งมีคนกด "ไม่เอาแนวนี้" → ตัดออกจากรายการที่ถืออยู่เลย ไม่รอเปลี่ยนเพลง
  const blocked = new Set((room.blockedArtists ?? []).map((a) => a.key));
  return {
    items: suggest.items.filter((item) => (!item.videoId || !inQueue.has(item.videoId)) && !blocked.has(item.artistKey)),
    page: suggest.page,
    onAdd: addSuggestion,
    onMore: () => {
      suggest.page += 1;
      renderQueue();
    },
  };
}

// ระหว่างลากเรียงคิว ห้ามวาดคิวใหม่ (แถวที่ถืออยู่จะหลุดมือ) → จำไว้ แล้ววาดตอนปล่อย
let queueDrag = null;
let queueDirty = false;
function renderQueue() {
  if (queueDrag?.isDragging()) {
    queueDirty = true;
    return;
  }
  queueDirty = false;
  loadSuggest();
  ui.renderQueue(room, {
    onJump: (id) => send({ type: 'jump', id }),
    onRemove: (id) => send({ type: 'remove', id }),
    onSeed: (id) => send({ type: 'seed', id }),
    onDislike: (id) => send({ type: 'dislike', id }),
    suggest: suggestView(),
  });
  queueDrag?.restoreFocus();
}

socket.on('connect', () => {
  mySocketIds.add(socket.id);
  if (joined) join();
}); // หลุดแล้วต่อใหม่ → server ลืมเราแล้ว ต้อง join ซ้ำ
socket.on('state', (state) => applyState(state));
let roomUsers = [];
function renderUsers(users = roomUsers) {
  roomUsers = users;
  ui.renderUsers(users, $('gate-name').value.trim());
}
socket.on('users', renderUsers);
socket.on('face', ({ name, face }) => {
  setFace(name, face);
  renderUsers();
});
socket.on('avatar:name', ({ id, name }) => lounge?.rename(id, name));
socket.on('profile', (profile) => member?.adopt(profile)); // บัญชีเดียวกันแก้โปรไฟล์จากอีกเครื่อง
socket.on('chat', onChat);
socket.on('avatar:join', (av) => {
  lounge?.add(av);
  renderDuelButton(); // รายชื่อคนที่ท้าได้เปลี่ยน
});
socket.on('avatar:leave', ({ id }) => {
  lounge?.remove(id);
  challenges.playerLeft(id);
  renderDuelButton();
});
socket.on('avatar:look', ({ id, look }) => lounge?.look(id, look));
socket.on('pose', (pose) => lounge?.pose(pose));
socket.on('gesture', ({ id, type }) => lounge?.remoteGesture(id, type));
socket.on('weather', (w) => lounge?.setWeather(w));
socket.on('items', (items) => lounge?.setItems(items));
socket.on('avatar:held', ({ id, kind }) => lounge?.setHeld(id, kind));

// ---------- ลานประลอง 1v1 / 2v2 ----------
// ปุ่มประลอง: กด = เข้าคิว (มีคนรออยู่ = เริ่มเลย) · กดอีกที = ยกเลิก · server ตอบ { queued }
let duelQueued = false;
let duelWaiting = [];
let duelBusy = false; // มีคนประลองอยู่ (กดได้ = ต่อคิวรอแมตช์ถัดไป)
function renderDuelButton(waiting = duelWaiting, busy = duelBusy) {
  duelWaiting = waiting;
  duelBusy = busy;
  const btn = document.querySelector('.lounge-actions [data-act="duel"]');
  if (!btn) return;
  const others = waiting.filter((name) => !(duelQueued && name === $('gate-name').value.trim())).length;
  const label = btn.querySelector('span');
  const fighting = Boolean(lounge?.duel.inArena());
  const watching = Boolean(lounge?.duel.watching());
  renderWatchList();
  challenges.render();
  teamLobby.render();
  const inLobby = teamLobby.mine() !== null;
  const lobbyCount = teamLobby.count();
  if (fighting) label.textContent = 'ออกจากลาน';
  else if (watching) label.textContent = 'เลิกดู';
  else if (inLobby) label.textContent = `รอ 2v2 (${lobbyCount}/4)`;
  else if (duelQueued) label.textContent = busy ? 'รอคิว… (ยกเลิก)' : 'รอคู่… (ยกเลิก)';
  else if (others > 0 && !busy) label.textContent = `รับคำท้า (${others})`;
  else if (lobbyCount > 0) label.textContent = `2v2 รออยู่ (${lobbyCount}/4)`;
  else label.textContent = busy ? 'ต่อคิวประลอง' : 'ประลอง';
  const idle = !duelQueued && !inLobby && !fighting && !watching;
  btn.classList.toggle('is-active', !idle);
  btn.classList.toggle('is-callout', idle && ((others > 0 && !busy) || lobbyCount > 0));
  // เมนู: หัวข้อหาคู่เปลี่ยนตามสถานะ · NPC/ลองอาวุธใช้ได้เฉพาะตอนลานว่าง
  const sub = $('duel-queue-sub');
  if (!sub) return;
  $('duel-queue-label').textContent = others > 0 && !busy ? `รับคำท้า (${others} คนรอ)` : busy ? 'ต่อคิวรอแมตช์ถัดไป' : 'หาคู่ (คนจริง)';
  sub.textContent = busy ? 'มีคนประลองอยู่ จะได้ลงสนามแมตช์ถัดไป' : others > 0 ? `${waiting.join(', ')} รออยู่ กดแล้วเข้าลานเลย` : 'รอเพื่อนในห้องกดประลองด้วย แล้วเข้าลาน 1v1';
  sub.closest('button').title = sub.textContent;
  for (const opt of document.querySelectorAll('#duel-panel [data-duel="npc"], #duel-panel [data-duel="dummy"]')) {
    opt.disabled = busy;
    opt.title = busy ? 'ลานไม่ว่าง รอคนที่ประลองอยู่จบก่อน' : opt.querySelector('small').textContent; // ปุ่มย่อ: คำอธิบายอยู่ใน tooltip
  }
}
// ปุ่มประลอง: ในลาน = ออก · รอคิวอยู่ = ยกเลิก · นอกนั้น = เปิดเมนู (หาคู่ / NPC / ลองอาวุธ)
function onDuelButton() {
  if (!joined) return;
  if (!isDesktop()) return ui.toast('ลานประลองเล่นได้บนคอมเท่านั้น (ต้องใช้คีย์บอร์ด)');
  if (lounge?.duel.inArena()) {
    socket.emit('duel:quit');
    return;
  }
  if (lounge?.duel.watching()) return watchDuel(null);
  if (duelQueued) return joinDuelQueue();
  panels.open('duel');
}
function joinDuelQueue() {
  // ส่งอาชีพที่เลือกในเมนูไปด้วย (server เช็คซ้ำ ผิดรูป = ใช้อาชีพเริ่มต้น)
  socket.emit('duel:join', { cls: panels.duelClass() }, (res) => {
    if (res?.error) return ui.toast(res.error);
    duelQueued = Boolean(res?.queued);
    renderDuelButton();
    if (duelQueued) ui.toast(duelBusy ? 'ต่อคิวแล้ว จะได้ลงสนามแมตช์ถัดไป' : 'รอคู่ประลอง… ให้เพื่อนกดปุ่มประลองด้วย');
  });
}
// ดูคนอื่นประลอง: matchId = คู่ที่จะดู · null = เลิกดู
// watchSeq กันคำตอบเก่ามาช้า (กดเลิกดู/เปลี่ยนคู่ก่อน server ตอบ แล้วถูกดึงกลับเข้าโหมดดู)
let watchSeq = 0;
function watchDuel(matchId) {
  if (!joined) return;
  const seq = (watchSeq += 1);
  if (matchId === null) {
    lounge?.duel.unwatch();
    socket.emit('duel:watch', { matchId: null });
    renderDuelButton();
    return;
  }
  socket.emit('duel:watch', { matchId }, (res) => {
    if (seq !== watchSeq) return;
    if (res?.error) return ui.toast(res.error);
    lounge?.duel.watch(res.match);
    renderDuelButton();
  });
}
// รายการคู่ที่กำลังแข่งในเมนูประลอง (ไม่มีคู่ = ซ่อนทั้งส่วน)
function renderWatchList() {
  const box = $('duel-watch');
  if (!box) return;
  const list = lounge?.duel.matches() ?? [];
  box.hidden = list.length === 0;
  $('duel-watch-rows').replaceChildren(...list.map(watchRow));
}
function watchRow({ id, title }) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'duel-option';
  row.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg><span><strong></strong><small>กดเพื่อดูคู่นี้</small></span>';
  row.querySelector('strong').textContent = title; // ชื่อมาจากคนอื่น ใส่เป็นข้อความเท่านั้น
  row.addEventListener('click', () => {
    panels.close();
    watchDuel(id);
  });
  return row;
}
function onDuelMenu(kind) {
  panels.close();
  if (kind === 'queue') return joinDuelQueue();
  // สู้ NPC: ส่งอาชีพที่เลือกให้ NPC ไปด้วย (ว่าง = สุ่ม) · ลองอาวุธ (หุ่น) ไม่ตีอยู่แล้ว ไม่ต้องส่ง
  const botWeapon = kind === 'npc' ? panels.npcWeapon() : null;
  socket.emit('duel:npc', { level: kind === 'dummy' ? 'dummy' : 'normal', cls: panels.duelClass(), botWeapon }, (res) => res?.error && ui.toast(res.error));
}
// ท้าเฉพาะคน: รายชื่อในเมนูประลอง + การ์ดคำท้าที่มีคนส่งมา (duel-challenge.js)
const challenges = createChallenges({
  socket,
  getPlayers: () => lounge?.duel.players() ?? [],
  getClass: () => panels.duelClass(),
  toast: (text, iconName) => ui.toast(text, iconName),
  canPlay: isDesktop,
});
// ห้องรอ 2v2: ช่องทีมแดง/น้ำเงินในเมนูประลอง (duel-lobby.js)
const teamLobby = createTeamLobby({
  socket,
  getClass: () => panels.duelClass(),
  toast: (text, iconName) => ui.toast(text, iconName),
});
socket.on('duel:lobby', (teams) => {
  teamLobby.update(teams);
  if (teamLobby.mine() !== null) duelQueued = false; // เข้าห้องรอแล้ว server เอาออกจากคิว 1v1
  renderDuelButton();
});
socket.on('duel:left', (ev) => {
  lounge?.duel.left(ev);
  renderDuelButton();
});
socket.on('duel:revive', (ev) => lounge?.duel.revive(ev));
socket.on('duel:revived', (ev) => lounge?.duel.revived(ev));
socket.on('duel:challenged', (ev) => challenges.incoming(ev));
socket.on('duel:challengeGone', ({ from }) => challenges.gone(from));
socket.on('duel:declined', (ev) => challenges.declined(ev));
socket.on('duel:queue', (names) => {
  const before = duelWaiting.length;
  renderDuelButton(names);
  // มีคนเพิ่งท้า และเราไม่ได้อยู่ในคิว → เด้งบอก
  if (names.length > before && !duelQueued && !duelBusy) ui.toast(`${names[names.length - 1]} อยากประลอง! กดปุ่มประลองเพื่อรับคำท้า`, 'sword');
});
socket.on('duel:start', (match) => {
  if (match.fighters.some((f) => f.id === socket.id)) {
    duelQueued = false;
    watchSeq += 1; // ได้ลงสนามแล้ว คำตอบ "ดู" ที่ค้างอยู่ไม่ต้องใช้
    panels.close(); // เริ่มจากห้องรอ 2v2 เมนูประลองยังเปิดค้างอยู่
    setGameOpen(true); // โดนจับคู่ตอนปิดเกมอยู่ → เปิดลานให้เลย
  }
  lounge?.duel.start(match);
  challenges.matchStarted(match.fighters.map((f) => f.id));
  renderDuelButton(duelWaiting, false); // หลายคู่สู้พร้อมกันได้ → ลานไม่เคย "ไม่ว่าง" (ยกเว้นเต็ม server จะตอบเอง)
});
socket.on('duel:state', (match) => lounge?.duel.state(match));
socket.on('duel:pose', (pose) => lounge?.duel.pose(pose));
socket.on('duel:swing', (ev) => lounge?.duel.swing(ev));
socket.on('duel:shot', (ev) => lounge?.duel.shot(ev));
socket.on('duel:shotEnd', (ev) => lounge?.duel.shotEnd(ev));
socket.on('duel:hit', (ev) => lounge?.duel.hit(ev));
socket.on('duel:end', (ev) => {
  lounge?.duel.end(ev);
  if (ev.allWins) lounge?.setWins(ev.allWins); // มงกุฎผู้ชนะ
  if ('champion' in ev) lounge?.setChampion(ev.champion); // รูปปั้นบนแท่นแชมป์ + สิทธิ์บิน
  renderDuelButton(); // คู่ที่จบแล้วออกจากรายการดู
});
socket.on('duel:act', (ev) => lounge?.duel.act(ev));
socket.on('duel:skill', (ev) => lounge?.duel.skill(ev));
socket.on('duel:charge', (ev) => lounge?.duel.charge(ev));
socket.on('duel:parry', (ev) => lounge?.duel.parry(ev));
for (const name of ['status', 'dot', 'trap', 'trapEnd', 'zone', 'orb']) socket.on(`duel:${name}`, (ev) => lounge?.duel[name](ev));
socket.on('duel:stamina', (values) => lounge?.duel.stamina(values));
socket.on('duel:dodge', (ev) => lounge?.duel.dodge(ev));
socket.on('duel:healed', (ev) => lounge?.duel.healed(ev));
socket.on('duel:close', (ev) => {
  lounge?.duel.close(ev ?? {});
  renderDuelButton(duelWaiting, false);
});
// ถูกแย่ง host: ไม่ต้องเด้งข้อความเอง — event hostStart ของห้อง ("X แย่ง host จาก Y") เด้งให้อยู่แล้ว
socket.on('host:kicked', () => {
  wantHost = false;
  setHosting(false);
});

// ---------- ฟังตามผม (host) ----------
// เครื่อง host: extension อ่านเพลงจากแท็บ YouTube Music → ส่งเข้าหน้านี้ → หน้านี้ส่งต่อ server ด้วย socket ที่มีอยู่
// (ใช้ socket ของหน้าเว็บ ไม่ให้ extension ต่อ server เอง — server รู้ตัว host จาก socket.id ตรงๆ ไม่ต้องมีรหัสลับ)
const YTM_STALE_MS = 4000;
let isHosting = false; // server ยืนยันแล้วว่าเครื่องนี้เป็น host
let wantHost = false; // ผู้ใช้กดเป็น host ไว้ — ใช้ขอคืนเองตอนต่อใหม่
let lastYtmAt = 0;
let lastHostSong = null; // { videoId, position } ล่าสุดที่ไม่ใช่โฆษณา
const hostLink = createHostLink({ onYtm: onYtmState });
const isYtmLive = () => Date.now() - lastYtmAt < YTM_STALE_MS;

function onYtmState(s) {
  if (!isHosting || !joined || typeof s.videoId !== 'string') return;
  const wasLive = isYtmLive();
  lastYtmAt = Date.now();
  if (!wasLive) renderHost();
  let position = Number(s.position) || 0;
  let isPlaying = s.isPlaying === true;
  if (s.isAd) {
    // host ติดโฆษณา → ให้ห้องหยุดรอที่จุดเดิมของเพลง (ไม่งั้นเพื่อนจะเล่นนำไปก่อน)
    isPlaying = false;
    position = lastHostSong?.videoId === s.videoId ? lastHostSong.position : 0;
  } else {
    lastHostSong = { videoId: s.videoId, position };
  }
  // s.at = เวลาเครื่องเรา ตอนที่ extension อ่านค่า → แปลงเป็นเวลา server ด้วย offset ของ clock.js
  const sampledAt = clock.serverNow() - (Date.now() - (Number(s.at) || Date.now()));
  socket.emit('host:state', { videoId: s.videoId, title: s.title, channel: s.channel, position, isPlaying, sampledAt });
}

// host ได้ยินเพลงจาก YouTube Music อยู่แล้ว → ปิดเสียงตัวเล่นในเว็บ กันได้ยินสองชั้น
function setHosting(on) {
  if (isHosting === on) return;
  isHosting = on;
  volume.apply();
  renderHost();
}

function renderHost() {
  ui.renderHost(room?.host ?? null, { isMe: isHosting, ytmLive: isYtmLive() });
  lyrics?.refreshSeekable(); // มี host = ห้ามกดบรรทัดเนื้อเพลงเพื่อเลื่อนเพลง (เหมือนปุ่มคุมเพลงอื่น)
}

// ปก/เนื้อเพลง/แถบแจ้งเตือนของมือถือ ตามเพลงที่เล่นอยู่
function renderStage() {
  const item = currentItem(room);
  stageView?.setItem(item);
  lyrics?.setSong(item);
  mediaSession?.update(item, room.isPlaying);
}

// ---------- จอ (MV / ฟังอย่างเดียว / เนื้อเพลง) + เปิดค้างแบบแอป ----------
function initStage() {
  lyrics = createLyrics({
    getTime: () => player?.currentTime() ?? 0,
    getDuration: () => player?.duration() ?? 0,
    onSeek: (position) => send({ type: 'seek', position }),
    canSeek: () => joined && !room?.host,
  });
  stageView = createStageView({ onChange: (view) => lyrics.setVisible(view === 'lyrics') });
  volume.bind($('vol-btn'), $('vol-slider'));
  volume.bind($('game-vol-btn'), $('game-vol-slider'));
  screenFull = createScreenFull({
    screen: document.querySelector('.screen'),
    openBtn: $('screen-full'),
    closeBtn: $('screen-exit'),
    onChange: () => placeStageMv(), // เต็มจอ = ถอดออกจากจอเวที · ออก = แปะกลับ
  });
  mediaSession = createMediaSession({
    // ปุ่มบนหน้าจอล็อกส่งคำสั่งเข้าห้อง เหมือนกดปุ่มในเว็บ (ทุกคนในห้องเห็นตาม)
    onAction: ({ type }) => {
      if (room?.host) return;
      if (type === 'play' || type === 'pause') send({ type: room?.isPlaying ? 'pause' : 'play' });
      else send({ type });
    },
  });
  // ปุ่ม "จอไม่ดับ" ปิดไว้ก่อน (ดูคอมเมนต์ใน index.html) — wakeLock เป็น null แล้ว wakeLock?.resume() เลยไม่ทำอะไร
  // wakeLock = createWakeLock($('wake-toggle'), { onNotice: (text) => ui.toast(text) });
  registerServiceWorker();
}

async function requestHost({ force = false, silent = false } = {}) {
  let res;
  try {
    res = await socket.timeout(5000).emitWithAck('host:start', { force });
  } catch {
    res = { error: 'เชื่อมต่อ server ไม่ได้ ลองใหม่อีกที' };
  }
  if (res?.confirm && !silent) {
    const ok = await ui.askDialog({
      title: 'แย่งเป็น host?',
      body: `${res.host} กำลังเปิดเพลงให้ห้องฟังอยู่ ถ้าแย่ง ห้องจะเปลี่ยนมาเล่นตาม YouTube Music ของคุณทันที และ ${res.host} จะได้ข้อความแจ้ง`,
      ok: 'แย่งเลย',
      cancel: 'ไม่แย่ง',
    });
    return ok ? requestHost({ force: true }) : undefined;
  }
  if (!res?.ok) {
    wantHost = false;
    setHosting(false);
    if (res?.confirm) return ui.toast(`${res.host} เป็น host แทนแล้วระหว่างที่หลุด`);
    return ui.toast(res?.error ?? 'เป็น host ไม่สำเร็จ');
  }
  wantHost = true;
  setHosting(true);
  if (!silent && !(await hostLink.poll())) ui.toast('เปิด music.youtube.com แล้วเล่นเพลงได้เลย ห้องจะเล่นตาม');
}

async function showInstallGuide() {
  const download = await ui.askDialog({
    title: 'ต้องติดตั้ง extension ก่อน',
    body: [
      'กดปุ่มด้านล่างเพื่อดาวน์โหลด แล้วแตกไฟล์ zip ไว้ในโฟลเดอร์ที่จะไม่ลบทิ้ง',
      'เปิด chrome://extensions แล้วเปิด "Developer mode" ที่มุมขวาบน',
      'กด "Load unpacked" แล้วเลือกโฟลเดอร์ที่แตกไว้',
      'รีเฟรชหน้านี้ เปิด music.youtube.com แล้วกด "ฟังตามผม" อีกครั้ง',
    ],
    ok: 'ดาวน์โหลด extension',
    cancel: 'ไว้ก่อน',
  });
  if (download) location.href = '/extension.zip';
}

async function onHostClick() {
  if (!joined) return;
  if (isHosting) {
    wantHost = false;
    socket.emit('host:stop');
    setHosting(false);
    return;
  }
  if (!(await hostLink.detect())) return showInstallGuide();
  requestHost();
}

// ---------- แชท ----------
function onChat(msg) {
  const mine = isMine(msg);
  ui.appendChatMessage(msg, mine);
  // ข้อความเสียงไม่มี text → ใช้ป้ายแทน ทั้งบนหัวตัวละครและในป๊อปอัป
  const said = msg.voice ? `ข้อความเสียง ${formatDur(msg.voice.dur)}` : msg.text;
  lounge?.say(msg.bySocket, said);
  if (!mine) notifier.chat(); // อยู่แท็บอื่น → ติ๊ง + ตัวเลขบนชื่อแท็บ
  if (mine || (activeTab === 'chat' && !document.hidden)) return;
  unread += 1;
  ui.setUnread(unread);
  if (activeTab !== 'chat') {
    const text = said.length > CHAT_TOAST_LEN ? `${said.slice(0, CHAT_TOAST_LEN)}…` : said;
    ui.toast(`${msg.name}: ${text}`, 'chat', msg.name);
  }
}

function showTab(name) {
  activeTab = name;
  ui.setTab(name);
  if (name === 'library') library.refresh();
  if (name === 'chat') {
    unread = 0;
    ui.setUnread(0);
    ui.scrollChatToEnd();
  }
}

function bindChat() {
  for (const tab of document.querySelectorAll('.tabs [data-tab]')) {
    tab.addEventListener('click', () => {
      showTab(tab.dataset.tab);
      if (tab.dataset.tab === 'chat') $('chat-input').focus();
    });
  }
  // ลูกศรซ้าย/ขวาสลับแท็บ (แบบ tablist มาตรฐาน)
  $('tab-queue').parentElement.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const names = [...document.querySelectorAll('.tabs [data-tab]')].filter((tab) => tab.offsetParent).map((tab) => tab.dataset.tab);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = names[(names.indexOf(activeTab) + step + names.length) % names.length];
    showTab(next);
    $(`tab-${next}`).focus();
  });
  // กลับมาที่แท็บเบราว์เซอร์ขณะเปิดแชทอยู่ = อ่านแล้ว
  document.addEventListener('visibilitychange', () => !document.hidden && activeTab === 'chat' && showTab('chat'));
  const soundBtn = $('chat-sound');
  const renderSound = () => soundBtn.setAttribute('aria-pressed', String(notifier.isEnabled()));
  soundBtn.addEventListener('click', () => {
    notifier.setEnabled(!notifier.isEnabled());
    renderSound();
    ui.toast(notifier.isEnabled() ? 'เปิดเสียงเตือนแชทแล้ว (ดังตอนอยู่แท็บอื่น)' : 'ปิดเสียงเตือนแชทแล้ว');
  });
  renderSound();
  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    // กำลังอัดอยู่ ปุ่มส่งตัวเดิม = หยุดอัดแล้วส่งเสียง
    if (recorder.isRecording()) recorder.stop();
    else sendChat($('chat-input'));
  });
  bindVoice();
}

// ---------- ข้อความเสียง ----------
const recorder = createRecorder({
  onTick: (sec) => ui.setRecordTime(formatDur(sec)),
  onDone: (blob, dur) => {
    ui.setRecording(false);
    sendVoice(blob, dur);
  },
});

const voicePlayer = createVoicePlayer({
  fetchClip: (id) =>
    new Promise((resolve, reject) => {
      socket.timeout(10_000).emit('voice:get', id, (err, res) => {
        if (err || !res || res.error) reject(new Error(res?.error ?? 'โหลดเสียงไม่สำเร็จ'));
        else resolve(res);
      });
    }),
  onState: (id, playing, progress) => ui.setVoiceState(id, playing, progress),
  duck: (on) => volume.duck(on),
});

async function sendVoice(blob, dur) {
  if (!joined) return;
  const audio = await blob.arrayBuffer();
  socket.emit('voice', { audio, mime: blob.type, dur }, (res) => res?.error && ui.toast(res.error));
}

function bindVoice() {
  const mic = $('chat-mic');
  mic.hidden = !canRecord(); // เบราว์เซอร์เก่า/ไม่มีไมค์ → ไม่โชว์ปุ่มเลย ดีกว่ากดแล้วพัง
  mic.addEventListener('click', async () => {
    if (!joined) return;
    try {
      await recorder.start();
      ui.setRecording(true);
    } catch (err) {
      ui.setRecording(false);
      ui.toast(err?.name === 'NotAllowedError' ? 'ยังไม่ได้อนุญาตให้ใช้ไมค์' : 'เปิดไมค์ไม่ได้');
    }
  });
  $('voice-cancel').addEventListener('click', () => {
    recorder.cancel();
    ui.setRecording(false);
  });
  // ปุ่มเล่นอยู่ในบรรทัดแชทที่วาดใหม่ได้ตลอด → ฟังที่กล่องแชทกล่องเดียว
  $('chat-log').addEventListener('click', (e) => {
    const btn = e.target.closest('.voice-play');
    if (!btn) return;
    voicePlayer.toggle(Number(btn.dataset.voiceId)).catch((err) => ui.toast(err?.message || 'เล่นเสียงไม่ได้'));
  });
}

// ช่องแชท กับ ช่อง "พูด" ใต้ห้อง 3D ส่งข้อความเดียวกัน (ขึ้นบนหัว + ในแชท)
function sendChat(input) {
  const text = input.value.trim();
  if (!text || !joined) return;
  input.value = '';
  socket.emit('chat', text, (res) => {
    if (!res?.error) return;
    if (!input.value) input.value = text; // ส่งไม่ผ่าน → คืนข้อความให้ ไม่ต้องพิมพ์ใหม่
    ui.toast(res.error);
  });
}

// ---------- มินิเกม (ลาน 3D แบบเปิดทับจอ) ----------
// ไม่ย้าย/ซ่อนตัวเล่น YouTube → เพลงเล่นต่อตลอด · ปิดแล้วลานหยุดวาด (IntersectionObserver ใน lounge.js) ประหยัดแบต
function setGameOpen(open) {
  const game = $('game');
  if (game.hidden === !open) return;
  if (!open) lounge?.tracks.exit();
  game.hidden = !open;
  document.body.classList.toggle('is-gaming', open);
  if (open) screenFull?.exit(); // จอต้องกลับมาเป็นจอปกติ ไม่งั้นทับหน้าเกม/ยกขึ้นเวทีไม่ได้
  if (open) $('lounge').focus({ preventScroll: true });
  else $('game-open').focus();
  placeStageMv();
}

function bindGame() {
  $('game-open').addEventListener('click', () => setGameOpen(true));
  $('game-close').addEventListener('click', () => setGameOpen(false));
  $('game-play').addEventListener('click', () => $('btn-play').click());
  document.addEventListener('keydown', (e) => {
    // ดูคนอื่นประลองอยู่: Esc = เลิกดูอย่างเดียว (lounge.js จัดการ) ยังไม่ปิดหน้าเกม
    if (e.key === 'Escape' && !$('game').hidden && !lounge?.duel.watching()) setGameOpen(false);
  });
}

// ---------- ห้อง 3D ----------
// โหลดแยก (dynamic import) — ถ้า WebGL/Three.js พัง เว็บฟังเพลงยังใช้ได้ปกติ
async function initLounge() {
  try {
    const { createLounge } = await import('./lounge.js');
    lounge = createLounge($('lounge'), {
      socket,
      onPose: (pose) => joined && socket.emit('pose', pose),
      onGesture: (type) => joined && socket.emit('gesture', type),
      onNotice: (text, iconName) => ui.toast(text, iconName),
      onPick: (id) => joined && socket.emit('item:pick', id),
      onDrop: () => joined && socket.emit('item:drop'),
      onScreenQuad: onStageQuad,
      onDuelPose: (pose) => joined && socket.emit('duel:pose', pose),
      onDuelAttack: (aim) => joined && socket.emit('duel:attack', aim),
      onDuelSkill: (aim) => joined && socket.emit('duel:skill', aim),
      onDuelCharge: (press) => joined && socket.emit('duel:charge', press),
      onDuelAct: (act) => joined && socket.emit('duel:act', act),
      onDuelPracticeWeapon: (pick) => joined && socket.emit('duel:practiceWeapon', pick),
      onDuelWatch: (matchId) => watchDuel(matchId),
      serverNow: () => clock.serverNow(),
      // ท่าค้างเปลี่ยน (กดเอง หรือเดินแล้วเลิกเอง) → ปุ่มที่ค้างอยู่ติดสีตาม
      onRest: (kind) => {
        for (const btn of document.querySelectorAll('.lounge-actions [data-rest]')) btn.setAttribute('aria-pressed', String(btn.dataset.rest === kind));
      },
    });
    if (new URLSearchParams(location.search).has('debug')) window.__lounge = lounge;
  } catch (err) {
    console.error('[lounge]', err);
    $('lounge-section').hidden = true;
    return;
  }
  for (const btn of document.querySelectorAll('.lounge-actions [data-gesture]')) {
    btn.addEventListener('click', () => lounge.gesture(btn.dataset.gesture));
  }
  bindEmotePop();
  document.querySelector('.lounge-actions [data-act="sit"]').addEventListener('click', () => lounge.toggleSit());
  for (const btn of document.querySelectorAll('.lounge-actions [data-rest]')) {
    btn.addEventListener('click', () => lounge.toggleRest(btn.dataset.rest));
  }
  document.querySelector('.lounge-actions [data-act="drop"]').addEventListener('click', () => lounge.dropHeld());
  document.querySelector('.lounge-actions [data-act="duel"]').addEventListener('click', onDuelButton);
  // ปุ่มเต็มจอ (คอม): ทั้งหน้าลานเล่นเต็มจอ · อยู่ในลานประลองด้วย = ล็อกเมาส์ให้เลย
  $('fullscreen-btn').addEventListener('click', () => lounge?.toggleFullscreen());
  document.addEventListener('fullscreenchange', () => $('fullscreen-btn').setAttribute('aria-pressed', String(Boolean(document.fullscreenElement))));
  for (const opt of document.querySelectorAll('#duel-panel [data-duel]')) opt.addEventListener('click', () => onDuelMenu(opt.dataset.duel));
  // เปลี่ยนอาชีพตอนรออยู่ในห้องรอ 2v2 → แจ้ง server (การ์ดอาชีพเลือกเสร็จก่อน event ลอยขึ้นมาถึงตรงนี้)
  $('duel-panel').querySelector('.class-pick').addEventListener('click', () => teamLobby.syncClass());
  renderDuelButton();
  for (const btn of document.querySelectorAll('.lounge-zoom [data-zoom]')) {
    btn.addEventListener('click', () => lounge.zoomBy(btn.dataset.zoom === 'in' ? 1 / 1.15 : 1.15));
  }
  // ส่งชุดใหม่ให้ห้องแบบหน่วงนิดนึง (กด ◀ ▶ รัวๆ ในหน้าแต่งตัวไม่ต้องส่งทุกครั้ง)
  let lookTimer = null;
  const applyLook = (look) => {
    myLook = member ? look : saveLook(look);
    lounge.setMyLook(myLook);
    member?.save($('gate-name').value, myLook);
    clearTimeout(lookTimer);
    lookTimer = setTimeout(() => {
      if (!joined) return;
      socket.emit('look', myLook);
    }, 250);
  };
  panels = createPanels({ getLook: () => myLook, setLook: applyLook, randomLook });
  $('reroll').addEventListener('click', () => {
    applyLook(randomLook());
    panels.refreshWardrobe();
  });
  $('say-form').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChat($('say-input'));
  });
  if (room) lounge.setScreen(currentItem(room)?.title ?? null, room.isPlaying);
}

// ---------- จอ MV บนเวที 3D ----------
// ยกตัวเล่น YouTube ตัวเดิมไปวางทับจอบนเวทีด้วย CSS (ไม่ย้ายใน DOM — ย้ายแล้ว iframe โหลดใหม่ เพลงสะดุด)
// ได้ภาพเดียวกับที่ห้องเล่นอยู่ ไม่กินเน็ตเพิ่ม · ข้อเสีย: ตัวละครที่เดินผ่านหน้าจอจะโดนวิดีโอบัง
const MV_W = 640;
const MV_H = 360;
let stageQuad = null; // มุมจอเวทีบนหน้าจอ (px ในกรอบลาน) ล่าสุดจาก lounge
let stageSize = null;
let stageTransform = null; // ค่าที่ตั้งไปล่าสุด (เหมือนเดิม = ไม่แตะ DOM)

// เรียกได้บ่อย: ตอนกล้องขยับ / สถานะห้องเปลี่ยน / ทุกครึ่งวิระหว่างเปิดเกม (ตัวเล่นโหลดเพลงเสร็จไม่มี event มาบอก)
function placeStageMv() {
  const screen = document.querySelector('.screen');
  const matrix =
    // ระหว่างดูเต็มจอห้ามแปะบนจอเวที: transform 3D ที่ค้างอยู่จะบิดภาพเต็มจอให้เบี้ยว/เล็ก
    !$('game').hidden && !screenFull?.isOn() && loadedCurrentItem() && stageQuad && quadInside(stageQuad, stageSize.w, stageSize.h)
      ? quadMatrix(MV_W, MV_H, stageQuad)
      : null;
  let transform = '';
  if (matrix) {
    const rect = $('lounge').getBoundingClientRect();
    transform = `translate(${rect.left}px, ${rect.top}px) matrix3d(${matrix.join(',')})`;
  }
  if (transform === stageTransform) return;
  stageTransform = transform;
  screen.classList.toggle('is-on-stage', Boolean(matrix));
  // MV อยู่ใต้หน้าเกม → ต้องให้พื้นหลังหน้าเกมโปร่ง (style.css body.is-mv-stage) วิดีโอถึงโผล่ผ่านรูจอได้
  document.body.classList.toggle('is-mv-stage', Boolean(matrix));
  screen.style.transform = transform;
  lounge?.setMv(Boolean(matrix));
}
setInterval(() => !$('game').hidden && placeStageMv(), 500);

function onStageQuad(quad, w, h) {
  stageQuad = quad;
  stageSize = { w, h };
  placeStageMv();
}

// ---------- ตัวเล่น ----------
// คืนเพลงปัจจุบัน เฉพาะเมื่อตัวเล่นเครื่องนี้โหลดเพลงนั้นอยู่จริง
// (กัน event ของเพลงเก่าที่มาช้า ไปทำให้เพลงใหม่ถูกข้าม)
function loadedCurrentItem() {
  const item = room && currentItem(room);
  return item && syncer?.loadedItemId() === item.id ? item : null;
}

function reportEnd() {
  const item = loadedCurrentItem();
  const key = item && `${item.id}:${room.refTime}`;
  if (!item || !room.isPlaying || reportedEndKey === key) return;
  reportedEndKey = key;
  if (solo && library.repeat()) return send({ type: 'seek', position: 0 });
  send({ type: 'ended', id: item.id });
}

function reportBlocked() {
  const item = loadedCurrentItem();
  if (item) send({ type: 'blocked', id: item.id });
}

async function initPlayer() {
  player = await createPlayer('player', { onEnded: reportEnd, onBlocked: reportBlocked });
  syncer = createSyncer(player);
  volume.apply(); // ระดับเสียงที่จำไว้ + ปิดเสียงถ้ากดเป็น host ก่อนตัวเล่นโหลดเสร็จ
  // เปิด ?debug=1 แล้วพิมพ์ __lt.drift() ใน console เพื่อดูว่าเครื่องนี้คลาดจากห้องกี่วินาที
  if (new URLSearchParams(location.search).has('debug')) {
    window.__lt = {
      drift: () => (room ? player.currentTime() - expectedPosition(room, clock.serverNow()) : null),
      playerState: () => player.state(),
    };
    startDebugPanel();
  }
}

// กล่องดูค่าบนจอ (?debug=1) — iPad ไม่มี console ให้ดู (Man 12-05: แก้ 2 รอบยังหมุน ต้องเห็นสถานะจริงก่อนแก้ต่อ)
// บันทึกทุกครั้งที่สถานะตัวเล่นเปลี่ยน: วินาทีนับจากเปิดหน้า + ชื่อสถานะ + เวลาในวิดีโอ
const STATE_NAMES = { '-1': 'ยังไม่เริ่ม', 0: 'จบ', 1: 'เล่น', 2: 'หยุด', 3: 'หมุน', 5: 'คิวไว้' };
function startDebugPanel() {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:9999;max-width:96vw;margin:0;padding:6px 8px;border-radius:8px;background:rgb(0 0 0 / 0.82);color:#7CFC00;font:11px/1.35 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none';
  document.body.append(box);
  const startedAt = Date.now();
  const log = [];
  let last = null;
  setInterval(() => {
    const state = player.state();
    const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
    if (state !== last) {
      last = state;
      log.push(`${sec}s ${STATE_NAMES[state] ?? state} t=${player.currentTime().toFixed(1)}`);
      if (log.length > 14) log.shift();
    }
    const expected = room ? expectedPosition(room, clock.serverNow()).toFixed(1) : '-';
    box.textContent = [
      `ตอนนี้ ${STATE_NAMES[state] ?? state} · t=${player.currentTime().toFixed(1)} · ห้อง=${expected}`,
      `ปิดเสียงอยู่=${player.isMuted()} · autoMuted=${autoMuted} · needsTap=${syncer.needsTap()}`,
      ...log,
    ].join('\n');
  }, 250);
}

function updateSyncBadge(now) {
  if (!socket.connected) return ui.renderSync('off', 'หลุดการเชื่อมต่อ…');
  if (isHosting) {
    return isYtmLive() ? ui.renderSync('live', 'คุณเป็น host') : ui.renderSync('catching', 'รอ YouTube Music…');
  }
  if (!currentItem(room)) return ui.renderSync('idle', 'รอเพลงแรก');
  if (!room.isPlaying) return ui.renderSync('idle', 'พักเพลงอยู่');
  if (syncer.needsTap()) return ui.renderSync('catching', 'แตะวิดีโอเพื่อเริ่มเสียง');
  const drift = syncer.position() - expectedPosition(room, now);
  smoothDrift += (drift - smoothDrift) * DRIFT_SMOOTHING;
  const inSync = player.state() === player.states.PLAYING && Math.abs(smoothDrift) <= Math.max(IN_SYNC_SEC, syncer.tolerance());
  if (inSync) return ui.renderSync('live', `ตรงกับห้อง ±${Math.abs(smoothDrift).toFixed(2)} วิ`);
  // บอกตรงๆ ว่ารออะไรอยู่ (เดิมเขียน "กำลังตามห้อง" ทุกกรณี แยกไม่ออกว่าเน็ตช้าหรือเล่นไม่ได้)
  return ui.renderSync('catching', player.state() === player.states.PLAYING ? 'กำลังตามห้อง…' : 'กำลังโหลดเพลง…');
}

function tick() {
  if (!room || !player || !joined) return;
  const now = clock.serverNow();
  syncer.reconcile(room, now);
  handleBlockedAudio();
  // กันกรณีพลาด event ENDED (เช่นแท็บอยู่เบื้องหลัง) → ดูจากเวลาที่ควรจะเล่นถึงแทน
  const duration = player.duration();
  if (room.isPlaying && duration > 0 && expectedPosition(room, now) > duration + 1) reportEnd();
  ui.renderProgress(room, duration, now, isDragging);
  if (solo) library.checkpoint(expectedPosition(room, now));
  if (solo && socket.connected) ui.renderSync('idle', 'ฟังคนเดียว');
  else updateSyncBadge(now);
  // แท็บ YouTube Music เงียบไป (ปิดแท็บ) / กลับมาส่ง → เปลี่ยนข้อความบนป้าย host
  const live = isYtmLive();
  if (isHosting && live !== shownYtmLive) {
    shownYtmLive = live;
    renderHost();
  }
}
let shownYtmLive = false;

// iPad (Man 12-05): ค้างวงหมุน แตะตัววิดีโอก็ไม่เริ่ม (ตัวเล่นปิดปุ่มควบคุมของ YouTube ไว้)
// แต่ iOS ยอมให้เล่นเองถ้าปิดเสียง → ปิดเสียงแล้วสั่งเล่น ให้เพลงเดินตามห้องไปก่อน แล้วโชว์ปุ่มเปิดเสียงของเว็บเรา
// ถ้าเปิดเสียงแล้ว iOS ยังไม่ยอม ตัวเล่นจะหยุด → ครบ 4.5 วิก็กลับมาปิดเสียงเล่นต่อเอง ไม่ค้างตลอด
function handleBlockedAudio() {
  const stuck = syncer.needsTap() && !isHosting;
  if (stuck) {
    if (!autoMuted) {
      autoMuted = true;
      volume.apply();
    }
    // สั่งซ้ำทุกรอบจนเล่นจริง: ตัวเล่นค้าง BUFFERING ตัว sync ไม่สั่ง play ให้ และคำสั่งแรกอาจไปถึงก่อนปิดเสียงเสร็จ
    player.play();
  }
  $('unmute-btn').hidden = !(autoMuted && !isHosting);
  renderTapHint(stuck);
}

function unmuteByTap() {
  autoMuted = false;
  volume.apply();
  player?.play();
  syncer?.resume();
  $('unmute-btn').hidden = true;
}
$('unmute-btn').addEventListener('click', unmuteByTap);

// iPhone/iPad ไม่ยอมให้เว็บสั่งเริ่มเสียงเอง ต้องแตะที่ตัววิดีโอจริงๆ 1 ครั้ง (การกดปุ่มเข้าห้องไม่นับ เพราะวิดีโออยู่คนละเว็บ)
// → เปิดทางให้แตะทะลุแผ่นใส/ปก พอเริ่มเล่นแล้วบังคืนเหมือนเดิม
let tapShown = false;
function renderTapHint(on) {
  if (on === tapShown) return;
  tapShown = on;
  $('tap-hint').hidden = !on;
  document.body.classList.toggle('needs-tap', on);
  if (on && $('game').hidden) document.querySelector('.screen').scrollIntoView({ block: 'center', behavior: 'smooth' });
  // กำลังเล่นเกมอยู่ไม่ปิดเกมให้เอง (อาจประลองอยู่) แค่บอกว่าต้องไปแตะตรงไหน
  else if (on) ui.toast('เสียงยังไม่เริ่ม: ปิดหน้าเกมแล้วแตะวิดีโอ 1 ครั้ง');
}

// พับจอ/สลับแอปแล้วกลับมา: iOS หยุดเพลงกับตัวจับเวลาไว้ → วัดนาฬิกาใหม่แล้วตามห้องทันที
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !syncer) return;
  syncer.resume();
  if (socket.connected) clock.measure();
});

// ---------- ค้นเพลง ----------
const looksLikeLink = (text) => /youtu\.?be|youtube\.com|^[A-Za-z0-9_-]{11}$/.test(text);

async function getJson(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? 'เกิดข้อผิดพลาด');
  return body;
}

const songOf = (item) => ({ videoId: item.videoId, title: item.title, channel: item.channel });
// เพลงที่กำลังเล่น + รอเล่น (ตรงกับที่ server ใช้กันเพิ่มซ้ำใน room.js) — เช็คก่อนส่งเพื่อบอกคนกดว่าทำไมไม่เข้าคิว
function upcomingVideoIds() {
  if (!room || room.finished) return new Set();
  const from = Math.max(0, room.queue.findIndex((q) => q.id === room.currentId));
  return new Set(room.queue.slice(from).map((q) => q.videoId));
}

function addToQueue(item) {
  if (upcomingVideoIds().has(item.videoId)) return ui.toast('เพลงนี้อยู่ในคิวแล้ว');
  send({ type: 'add', item: songOf(item) });
}

// ส่งทั้งชุดเป็น action เดียว (server เพิ่มรวดเดียว คิวไม่กระพริบทีละเพลง) · server ตัดเพลงซ้ำเองด้วย
function addAllToQueue(items) {
  const upcoming = upcomingVideoIds();
  const dup = items.filter((item) => upcoming.has(item.videoId)).length;
  if (dup === items.length) return ui.toast('ทุกเพลงอยู่ในคิวแล้ว');
  if (dup > 0) ui.toast(`ข้าม ${dup} เพลงที่อยู่ในคิวแล้ว`);
  send({ type: 'addMany', items: items.map(songOf) });
}
const hasPlaylist = (text) => /[?&]list=[A-Za-z0-9_-]{10,}/.test(text);

// ลิงก์ที่มี list= → แสดงทั้ง playlist ให้กด "เพิ่มทั้งหมด" ได้
// ถ้าดึงไม่ได้ (Mix อัตโนมัติ / ส่วนตัว) แต่ลิงก์มีเพลงเดี่ยวอยู่ด้วย → ถอยไปเพิ่มเพลงเดี่ยวนั้นแทน
async function showPlaylist(q) {
  try {
    const { items } = await getJson(`/api/playlist?u=${encodeURIComponent(q)}`);
    ui.renderResults(items, `Playlist · ${items.length} เพลง`, addToQueue, { onAddAll: () => addAllToQueue(items) });
    return '';
  } catch (err) {
    if (!/[?&]v=/.test(q)) throw err;
    const { item } = await getJson(`/api/resolve?u=${encodeURIComponent(q)}`);
    ui.renderResults([item], 'จากลิงก์ (เพลงเดียว)', addToQueue);
    return `${err.message} — แสดงเฉพาะเพลงในลิงก์`;
  }
}

async function runSearch(text) {
  const q = text.trim();
  if (!q) return;
  ui.setHint('กำลังค้น…');
  try {
    if (hasPlaylist(q)) {
      return ui.setHint(await showPlaylist(q));
    } else if (looksLikeLink(q)) {
      const { item } = await getJson(`/api/resolve?u=${encodeURIComponent(q)}`);
      ui.renderResults([item], 'จากลิงก์', addToQueue);
    } else if (searchEnabled) {
      const { results } = await getJson(`/api/search?q=${encodeURIComponent(q)}`);
      ui.renderResults(results, `ผลการค้นหา “${q}”`, addToQueue);
    } else {
      throw new Error('ระบบค้นหายังไม่เปิด — คัดลอกลิงก์เพลงจาก YouTube Music มาวางแทน');
    }
    ui.setHint('');
  } catch (err) {
    ui.setPopover(false);
    ui.setHint(err.message, true);
  }
}

// ---------- ชาร์ต Top 50 ----------
// server cache ไว้ 3 ชม. อยู่แล้ว · ฝั่งเว็บจำไว้อีก 10 นาที กดสลับประเทศไปมาไม่ต้องรอโหลดซ้ำ
const CHART_REGIONS = [
  { id: 'TH', label: 'ไทย' },
  { id: 'US', label: 'สากล' },
  { id: 'KR', label: 'เกาหลี' },
  { id: 'TW', label: 'จีน' }, // ใช้ชาร์ตไต้หวัน เพราะ YouTube ไม่มีชาร์ตจีนแผ่นดินใหญ่
];
const CHART_STORE_KEY = 'listen-together:chart-region';
const CHART_CLIENT_TTL_MS = 10 * 60 * 1000;
const chartCache = new Map();
let chartRegion = CHART_REGIONS.some((r) => r.id === localStorage.getItem(CHART_STORE_KEY)) ? localStorage.getItem(CHART_STORE_KEY) : 'TH';

const chartHandlers = { onAdd: addToQueue, onAddMany: addAllToQueue, onRegion: (id) => showChart(id) };

async function showChart(region = chartRegion) {
  chartRegion = region;
  localStorage.setItem(CHART_STORE_KEY, region);
  ui.setHint('');
  const base = { region, regions: CHART_REGIONS };
  const hit = chartCache.get(region);
  if (hit && Date.now() - hit.at < CHART_CLIENT_TTL_MS) return ui.renderChart({ ...base, items: hit.items }, chartHandlers);
  ui.renderChart({ ...base, loading: true }, chartHandlers);
  try {
    const { items } = await getJson(`/api/top?region=${region}`);
    chartCache.set(region, { at: Date.now(), items });
    // กดสลับประเทศเร็วๆ → วาดเฉพาะประเทศที่เลือกล่าสุด
    if (chartRegion === region) ui.renderChart({ ...base, items }, chartHandlers);
  } catch (err) {
    if (chartRegion === region) ui.renderChart({ ...base, error: err.message }, chartHandlers);
  }
}

// ---------- ผูกปุ่ม ----------
// หน้าหลัก (เปิดเว็บเปล่าๆ): รายการห้องที่เปิดอยู่ กดแล้วเข้าเลย + ช่องสร้างห้องใหม่
function setupRoomPicker() {
  const input = $('gate-room-input');
  $('gate-room-field').hidden = false;
  $('gate').classList.add('is-home');
  $('gate-submit').textContent = 'สร้างห้อง';
  input.value = suggestRoomName();
  const preview = () => {
    const ok = isRoomId(normalizeRoomId(input.value));
    ui.setGateLink(ok ? '' : 'ชื่อห้องต้องมีตัวอักษรหรือตัวเลขอย่างน้อย 2 ตัว', !ok);
  };
  input.addEventListener('input', preview);
  preview();
  getJson('/api/rooms')
    .then(({ rooms }) =>
      ui.renderLobby(rooms, (id) => {
        if (!$('gate-name').value.trim()) {
          input.value = id;
          return $('gate-name').focus();
        }
        enterGate(id);
      }),
    )
    .catch(() => ui.renderLobby([], () => {}));
}

// ผ่านหน้าเข้าห้อง: จำชื่อ → ปลดเสียง (ต้องมาจากการกดของผู้ใช้) → join
function enterGate(pickedId = null) {
  if (solo) return;
  if (!$('gate-name').value.trim()) return $('gate-name').focus();
  if (!roomId) {
    const id = normalizeRoomId(pickedId ?? $('gate-room-input').value);
    if (!isRoomId(id)) return $('gate-room-input').focus();
    enterRoom(id);
  }
  try {
    if (!member) localStorage.setItem(NAME_KEY, $('gate-name').value);
  } catch {
    // ไม่เป็นไร
  }
  volume.apply(); // เดิม unmute ตรงๆ → ทับค่าปิดเสียงที่ผู้ใช้ตั้งไว้
  wakeLock?.resume(); // ขอกันจอดับได้เฉพาะจังหวะที่ผู้ใช้เพิ่งกด
  notifier.unlock(); // จังหวะนี้มีการกดของผู้ใช้ → browser ยอมให้เสียงเตือนแชทดังได้
  dismissGate();
  join();
}

function dismissGate() {
  $('gate').classList.add('is-leaving');
  setTimeout(() => ($('gate').hidden = true), 200);
}

function startSolo(resume) {
  if (solo || joined) return;
  // โปรไฟล์ในบัญชีต้องมีชื่อก่อนถึงจะบันทึกชุดได้
  if (member && !$('gate-name').value.trim()) return $('gate-name').focus();
  solo = true;
  document.body.classList.add('is-solo');
  $('solo-start').disabled = true;
  if (resume) library.resume().playing = true;
  volume.apply();
  join();
}

function bindGate() {
  if (roomId) {
    $('gate-title').textContent = `เข้าห้อง ${roomId}`;
    enterRoom(roomId); // เขียน URL เป็นชื่อมาตรฐาน ("ห้อง แก๊งค์" → "ห้อง-แก๊งค์") ลิงก์ที่คัดลอกจะได้สะอาด
  } else {
    setupRoomPicker();
  }
  try {
    $('gate-name').value = localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    // บางโหมด (เช่น private) อ่าน localStorage ไม่ได้ → แค่จำชื่อไม่ได้
  }
  $('gate-form').addEventListener('submit', (e) => {
    e.preventDefault();
    enterGate();
  });
}

function bindTransport() {
  $('btn-play').addEventListener('click', () => send({ type: room?.isPlaying ? 'pause' : 'play' }));
  $('btn-next').addEventListener('click', () => send({ type: 'next' }));
  $('btn-prev').addEventListener('click', () => send({ type: 'prev' }));
  const seek = $('seek');
  seek.addEventListener('input', () => {
    isDragging = true;
    seek.style.setProperty('--pct', `${Number(seek.value) / 10}%`);
  });
  seek.addEventListener('change', () => {
    isDragging = false;
    const duration = player?.duration() ?? 0;
    if (duration > 0) send({ type: 'seek', position: (Number(seek.value) / 1000) * duration });
  });
  for (const btn of document.querySelectorAll('.segmented [data-mode]')) {
    btn.addEventListener('click', () => send({ type: 'mode', mode: btn.dataset.mode }));
  }
}

function bindSearch() {
  $('search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch($('search-input').value);
  });
  $('results-close').addEventListener('click', () => ui.setPopover(false));
  $('chart-open').addEventListener('click', () => showChart());
  createMvSize({ screen: document.querySelector('.player-card .screen'), handle: $('mv-resize'), theaterBtn: $('mv-theater') });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && ui.setPopover(false));
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.search-wrap')) ui.setPopover(false);
  });
}

function bindPeople() {
  const btn = $('people-btn');
  btn.addEventListener('click', () => ui.setPeoplePopover(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && ui.setPeoplePopover(false));
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.people')) ui.setPeoplePopover(false);
  });
}

function bindRoomLink() {
  $('copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href.replace(/[?&]debug=1/, ''));
      $('copy-hint').textContent = 'คัดลอกแล้ว';
      setTimeout(() => ($('copy-hint').textContent = 'ชวนเพื่อน'), 1800);
    } catch {
      prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', location.href);
    }
  });
}

async function main() {
  library = createLibrary({ send, toast: message => ui.toast(message), start: startSolo, isSolo: () => solo, askLogin,
    isQueued: (song) => upcomingVideoIds().has(song.videoId),
    enqueue(items) {
      if (!joined) return;
      const upcoming = upcomingVideoIds();
      if (items.length > 1) addAllToQueue(items);
      else addToQueue(items[0]);
      const added = items.filter((item) => !upcoming.has(item.videoId)).length;
      if (added) ui.toast(added > 1 ? `เพิ่มเข้าคิว ${added} เพลง` : 'เพิ่มเข้าคิวแล้ว');
    },
  });
  library.connect();
  $('solo-start').hidden = Boolean(roomId);
  // ปิดแท็บหรือสลับแอปทันทีหลังเปลี่ยนชุด ต้องไม่เสียชุดล่าสุด
  const saveBeforeLeaving = () => {
    member?.flush();
    if (solo && room) library.checkpoint(expectedPosition(room, clock.serverNow()), true);
    library.flush();
  };
  document.addEventListener('visibilitychange', () => document.hidden && saveBeforeLeaving());
  window.addEventListener('pagehide', saveBeforeLeaving);
  window.addEventListener(PREFS_EVENT, () => { volume.reload(); theme.reload(); });
  bindGate();
  $('gate-form').inert = true;
  setupAccount({
    device: () => ({ name: $('gate-name').value, look: myLook }),
    onMember(session, profile) {
      member = session;
      $('gate-name').value = profile.name;
      myLook = profile.look;
      lounge?.setMyLook(myLook);
    },
    onGuest: () => library.guest(),
    onAccess: (access) => library.setAccess(access),
    openLibrary: (key, request) => library.attach(key, request),
    onName(name) {
      $('gate-name').value = name;
      if (joined) renderUsers();
    },
    backup: () => library.backup(),
    closeLibrary: () => library.leave(),
    reopenLibrary: () => library.stay(),
    keepName(name) {
      try { localStorage.setItem(NAME_KEY, name); } catch { /* โหมดส่วนตัว: กรอกใหม่หลังล็อกอิน */ }
    },
    toast: ui.toast,
  }).finally(() => { $('gate-form').inert = false; });
  socket.on('account:ended', () => {
    if (member) location.reload();
  });
  bindMarquee();
  bindTransport();
  bindSearch();
  bindPeople();
  bindChat();
  createMobileNav({ showTab });
  const theme = createThemeToggle($('theme-toggle'));
  // ห้องว่าง: ปุ่ม "ค้นเพลงแรก" พาไปช่องค้น (มือถือจะเลื่อนลงให้เอง เพราะ focus เลื่อนหาช่องให้)
  $('now-cta').addEventListener('click', () => $('search-input').focus());
  queueDrag = createQueueDrag($('queue'), {
    onMove: (id, to) => send({ type: 'move', id, to }),
    onEnd: () => queueDirty && room && renderQueue(),
  });
  bindRoomLink();
  bindGame();
  initStage();
  // ฟังตามผม: ปิดไว้ก่อนตามที่ Man ขอ 2026-12-18 (คู่กับคอมเมนต์ใน index.html)
  // $('host-toggle').addEventListener('click', onHostClick);
  initLounge();
  getJson('/api/config')
    .then((cfg) => {
      searchEnabled = cfg.searchEnabled;
      // ชาร์ตใช้ YouTube API เหมือนการค้น → ไม่มี key ก็ไม่โชว์ปุ่ม
      $('chart-open').hidden = !searchEnabled;
      if (!searchEnabled) ui.setHint('ยังไม่มี API key: วางลิงก์จาก YouTube Music แทนได้');
    })
    .catch(() => {});
  await initPlayer();
  setInterval(tick, TICK_MS);
}

main();

// แผงอีโมต: เปิด/ปิดจากปุ่มหน้ายิ้ม · เลือกแล้วปิด (อีโมตเล่นครั้งเดียว) · Esc / คลิกที่อื่น = ปิด
// Esc คืนโฟกัสให้ปุ่มเปิด คนใช้คีย์บอร์ดจะได้ไม่หลง
function bindEmotePop() {
  const toggle = document.getElementById('emote-toggle');
  const pop = document.getElementById('emote-pop');
  if (!toggle || !pop) return;
  const setOpen = (open) => {
    pop.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) pop.querySelector('button')?.focus();
  };
  toggle.addEventListener('click', () => setOpen(pop.hidden));
  pop.addEventListener('click', (e) => {
    if (e.target.closest('[data-gesture]')) setOpen(false);
  });
  pop.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!pop.hidden && !pop.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
}
