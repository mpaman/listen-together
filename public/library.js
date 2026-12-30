const $ = id => document.getElementById(id);
import { createLibrarySync, mergeState, same, uniqueSongs } from './library-sync.js';
import { addHeard, addImported, addSkip, createRound, heardOnly, track } from './heard.js';
import { coverImg } from './cover.js';
import { svgIcon } from './library-menu.js';
import { createLibraryPanel } from './library-panel.js';
import { createPlayLog, dayOf } from './play-log.js';
import { shiftMonth } from './play-stats.js';
import { createPlaySync } from './play-sync.js';
import { readPrefs, writePrefs } from './prefs.js';
import { songName } from './song-name.js';
import { t } from './i18n.js';
import { countArtists, heardSongs, openExport, topArtists, withOften } from './taste-import.js';

const GUEST_KEY = 'chok.solo.v1';
const OWNER_KEY = 'chok.account';
const CARRY_KEY = 'chok.carry'; // คิวของคนที่กำลังไปล็อกอิน อยู่แค่ในแท็บนี้และใช้ครั้งเดียว
const ATTACH_WAIT_MS = 4000; // ฐานข้อมูลที่หลับอยู่ตื่นช้า เกินนี้ให้เข้าฟังด้วยของในเครื่องไปก่อน
const PREFS_CHECK_MS = 5000;
const WAKE_MS = 30_000; // สลับแท็บไปมาถี่ ๆ ไม่ต้องถามบัญชีทุกครั้ง
const SKIP_EVENTS = new Set(['next', 'remove', 'removeMany', 'dislike']);
const TASTE_LIMIT = 300; // server/mix.js รับเท่านี้
const TASTE_DELAY_MS = 1500;
const IMPORT_LIMIT = 60 * 1024 * 1024;
const SYNC_TEXT = {
  saving: 'กำลังบันทึกกับบัญชี…',
  saved: 'บันทึกกับบัญชีแล้ว',
  error: 'ยังบันทึกกับบัญชีไม่ได้ เก็บในเครื่องนี้ไว้ก่อน',
  full: 'คลังใหญ่เกินกว่าที่บัญชีเก็บได้ ลองลบเพลย์ลิสต์ที่ไม่ใช้',
};
const queued = (song) => ({ ...track(song), ...(song.auto && { auto: true }), ...(song.why && { why: song.why }) });
const empty = () => ({ liked: [], lists: [], history: [], resume: null });
const valid = song => typeof song?.title === 'string' && /^[\w-]{11}$/.test(song.videoId);
export function checkLibrary(data) {
  const tracks = items => Array.isArray(items) && items.every(valid);
  return tracks(data?.liked) && tracks(data.history) && Array.isArray(data.lists)
    && data.lists.every(list => typeof list?.name === 'string' && tracks(list.items))
    && (!data.resume || tracks(data.resume.queue));
}

export function toggleTrack(songs, item) {
  return songs.some(x => x.videoId === item.videoId)
    ? songs.filter(x => x.videoId !== item.videoId) : [track(item), ...songs];
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ปุ่มเข้าเว็บ: มีเพลงค้างให้เห็นปกกับชื่อ จะได้รู้ว่ากดแล้วได้ฟังอะไร
function drawResume(button, song) {
  button.classList.toggle('has-song', Boolean(song));
  if (!song) return button.replaceChildren('เริ่มฟังเลย');
  const text = document.createElement('span');
  text.className = 'resume-text';
  const [label, name] = [document.createElement('small'), document.createElement('span')];
  label.textContent = 'ฟังต่อ';
  name.textContent = songName(song);
  text.append(label, name);
  return button.replaceChildren(coverImg(song.videoId, 48, { lazy: false }), text, svgIcon('play'));
}

// สลับศิลปินจากเพลงที่ชอบและฟังล่าสุด โดยไม่ต้องขอ API เพิ่ม
export function personalMix(data) {
  const songs = [...new Map([...data.history, ...data.liked].map(x => [x.videoId, x])).values()];
  const mix = [];
  const pending = shuffle(songs);
  while (pending.length && mix.length < 50) {
    const different = pending.findIndex(x => x.channel !== mix.at(-1)?.channel);
    mix.push(...pending.splice(Math.max(0, different), 1));
  }
  return mix;
}

function readStored(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (!checkLibrary(stored?.data)) return null;
    stored.data.history = uniqueSongs(stored.data.history); // รุ่นก่อนจดเพลงเดิมซ้ำทุกครั้งที่เล่น
    return stored;
  } catch { return null; }
}

function forget(key) {
  try { localStorage.removeItem(key); } catch { /* ไม่มีที่เก็บ = ไม่มีอะไรให้ลบ */ }
}

// คืน true เมื่อคนล่าสุดที่ใช้เบราว์เซอร์นี้เป็นบัญชีเดียวกัน · ผู้เยี่ยมชมส่ง null
function lastOwner(account) {
  try {
    const before = localStorage.getItem(OWNER_KEY);
    if (account) localStorage.setItem(OWNER_KEY, account);
    else localStorage.removeItem(OWNER_KEY);
    return before === account;
  } catch { return false; }
}

// หน้าต้องโหลดใหม่หลังล็อกอิน เพลงที่ฟังอยู่จึงฝากไว้กับแท็บ แล้วรับคืนตอนเปิดกลับมา
function takeCarry() {
  try {
    const resume = JSON.parse(sessionStorage.getItem(CARRY_KEY));
    sessionStorage.removeItem(CARRY_KEY);
    return resume && checkLibrary({ ...empty(), resume }) ? resume : null;
  } catch { return null; }
}

const thisMonth = () => dayOf(Date.now()).slice(0, 7);

export function createLibrary({ openArtist, openStats, send, toast, start, isSolo, enqueue, askLogin, onView, onPlays = () => {}, onTaste = () => {}, ready = async () => {} }) {
  let data = empty();
  let key = GUEST_KEY;
  let cloud = null;
  let synced = null; // สำเนาที่ตรงกับบัญชีครั้งล่าสุด
  let current = null;
  let lastId = null;
  let panel;
  let loaded = false;
  let repeat = false;
  let shuffled = false;
  let lastTime = 0;
  const round = createRound();
  // เข้าถึง localStorage ตรงนี้อาจพังในบางโหมด จึงห่อให้พังตอนใช้ ซึ่งมี try รออยู่แล้ว
  const playLog = createPlayLog({
    getItem: name => localStorage.getItem(name),
    setItem: (name, value) => localStorage.setItem(name, value),
    removeItem: name => localStorage.removeItem(name),
  });
  let playSync = null;
  let wokenAt = 0;
  let tasteTimer = null;
  // 'guest' = ยังไม่ล็อกอิน ฟังได้แต่ไม่มีคลัง · 'open' = เซิร์ฟเวอร์ไม่ได้เปิดระบบบัญชี ใช้แบบเก็บในเครื่อง
  let access = 'guest';
  let queueKey = '';
  const locked = () => access === 'guest';
  const gated = (reason, action) => () => (locked() ? askLogin(reason) : action());
  let closed = false; // กำลังออกจากระบบ ห้ามเขียนสำเนาของบัญชีกลับลงเครื่อง
  function store() {
    if (closed || locked()) return false; // ไม่ล็อกอินไม่จดอะไรไว้ในเครื่อง
    try {
      localStorage.setItem(key, JSON.stringify({ data, base: synced }));
      return true;
    } catch {
      toast('บันทึกในเครื่องไม่ได้ กรุณาสำรองคลังเพลงเป็นไฟล์');
      return false;
    }
  }
  function save() {
    store();
    cloud?.changed();
  }
  function connect() {
    data = readStored(GUEST_KEY)?.data ?? empty();
    data.resume = takeCarry() ?? data.resume;
    $('solo-start').onclick = async () => {
      await ready(); // ล็อกอินอยู่ไหมมีผลกับคิวที่จะฟังต่อ
      start();
    };
    panel = createLibraryPanel({
      openArtist, data: () => data, plays: () => playLog.list(data.history), month: () => playLog.month(thisMonth(), data.history), openStats, current: () => current, mix: () => personalMix(data), isSolo, send, toast, enqueue, shuffle, locked, onView,
      toggleLike, isLiked, keep, addList, renameList, removeList, removeFrom, shift, backup: exportData,
    });
    $('like-btn').onclick = gated('กดถูกใจ', () => current && toggleLike(current));
    $('keep-btn').onclick = () => current && keepSong($('keep-btn'), current);
    $('btn-repeat').onclick = () => {
      repeat = !repeat;
      paintMode('btn-repeat', 'วนเพลงเดียว', repeat);
      toast(repeat ? 'วนเพลงนี้ซ้ำอยู่' : 'เลิกวนเพลงแล้ว');
    };
    $('btn-shuffle').onclick = () => {
      send({ type: 'shuffle', on: !shuffled });
      toast(shuffled ? 'ปิดสุ่มแล้ว เล่นตามลำดับคิว' : 'เปิดสุ่มแล้ว เพลงถัดไปจะสุ่มจากในคิว');
    };
    $('lib-import').onchange = importData;
    $('taste-import').onchange = importTaste;
    refresh();
  }
  function paintMode(id, label, on) {
    $(id).setAttribute('aria-pressed', String(on));
    $(id).title = `${label}: ${on ? 'เปิดอยู่' : 'ปิดอยู่'}`;
  }
  // ---------- แก้คลัง ----------
  // หาเพลงด้วยรหัสคลิปและหาเพลย์ลิสต์ด้วยชื่อเสมอ ข้อมูลอาจถูกแทนด้วยของจากอีกเครื่องระหว่างที่เมนูเปิดอยู่
  function changed() {
    save();
    refresh();
  }
  const liveList = list => data.lists.find(item => item.name === list.name);
  function toggleLike(song) {
    data.liked = toggleTrack(data.liked, song);
    changed();
    tasteChanged();
  }
  const likeSong = song => gated('กดถูกใจ', () => toggleLike(song))();
  const keepSong = (anchor, song) => gated('เพิ่มลงเพลย์ลิสต์', () => panel.pickList(anchor, track(song)))();
  const isLiked = song => !locked() && data.liked.some(x => x.videoId === song.videoId);
  const taste = () => (locked() ? null
    : { liked: data.liked.slice(0, TASTE_LIMIT), history: data.history.slice(0, TASTE_LIMIT), outside: data.outside ?? [] });
  function tasteChanged() {
    clearTimeout(tasteTimer);
    if (isSolo()) tasteTimer = setTimeout(() => onTaste(taste()), TASTE_DELAY_MS);
  }
  function keep(list, song) {
    const target = liveList(list);
    if (!target || target.items.some(item => item.videoId === song.videoId)) return false;
    target.items.push(track(song));
    changed();
    return true;
  }
  function addList(name, song) {
    data.lists.push({ name, items: song ? [track(song)] : [] });
    changed();
  }
  function renameList(list, name) {
    const target = liveList(list);
    if (target) target.name = name;
    changed();
  }
  function removeList(list) {
    data.lists = data.lists.filter(item => item.name !== list.name);
    changed();
  }
  function removeFrom(list, song) {
    const target = liveList(list);
    if (target) target.items = target.items.filter(item => item.videoId !== song.videoId);
    changed();
  }
  function shift(list, song, delta) {
    const items = liveList(list)?.items ?? [];
    const from = items.findIndex(item => item.videoId === song.videoId);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return;
    [items[from], items[to]] = [items[to], items[from]];
    changed();
  }
  function updateLike() {
    const has = songs => !locked() && songs.some(x => x.videoId === current?.videoId);
    const liked = has(data.liked);
    const kept = data.lists.filter(list => has(list.items)).map(list => list.name);
    const button = $('like-btn');
    button.disabled = $('keep-btn').disabled = !current;
    button.setAttribute('aria-pressed', String(liked));
    button.title = liked ? 'เลิกถูกใจ' : 'ถูกใจ';
    // อยู่ในเพลย์ลิสต์แล้วเปลี่ยนบวกเป็นเครื่องหมายถูก กดดูหรือเพิ่มลงรายการอื่นต่อได้
    const keepLabel = kept.length ? `อยู่ใน ${kept.join(', ')} แล้ว` : 'เพิ่มลงเพลย์ลิสต์';
    $('keep-btn').querySelector('use').setAttribute('href', kept.length ? '#i-check' : '#i-plus');
    $('keep-btn').classList.toggle('is-kept', kept.length > 0);
    $('keep-btn').title = keepLabel;
    $('keep-btn').setAttribute('aria-label', keepLabel);
  }
  function capture(room, position) {
    position = Math.max(0, position);
    const index = room.queue.findIndex(item => item.id === room.currentId);
    const previous = current;
    current = room.queue[index];
    const switched = current?.id !== lastId;
    lastId = current?.id;
    if (switched) {
      if (previous) closeSong(previous, room.event?.type);
      playSync?.changed(); // เวลาฟังของเพลงที่เพิ่งจบ
      round.start(position, { solo: isSolo(), isLast: Boolean(current) && current.videoId === heardOnly(data.history)[0]?.videoId });
    }
    shuffled = Boolean(room.shuffle);
    paintMode('btn-shuffle', 'สุ่มเพลงถัดไป', shuffled);
    const nextKey = room.queue.map(item => item.videoId).join();
    const queueChanged = nextKey !== queueKey;
    queueKey = nextKey;
    remember(room, index, position);
    updateLike();
    if (switched || queueChanged) panel.refresh();
  }
  function heard(song) {
    const at = Date.now();
    playLog.addRound(song, at, data.history.find(x => x.videoId === song.videoId));
    data.history = addHeard(data.history, song, at);
    playSync?.changed();
    onPlays();
  }
  // เพลงสั้นกว่าเกณฑ์ที่เล่นจนจบก็นับว่าฟัง · ในห้องเพื่อนคนอื่นกดข้ามได้ จึงไม่นับว่าเราไม่ชอบ
  function closeSong(song, why) {
    if (locked() || round.isCounted) return;
    if (why === 'ended') heard(song);
    else if (isSolo() && !round.isReplay && SKIP_EVENTS.has(why)) data.history = addSkip(data.history, song, Date.now());
    else return;
    tasteChanged();
    save();
  }
  function listen(position) {
    const isHeard = round.tick(position, !locked() && Boolean(current));
    if (current && !locked()) playLog.addTime(current, round.listenedSec);
    if (!isHeard) return;
    heard(current);
    tasteChanged();
    changed();
  }
  function remember(room, index, position) {
    // คิวของห้องเพื่อนเป็นของทุกคน ห้ามเอาไปทับคิว "ฟังต่อ" ของเรา
    if (isSolo()) {
      data.resume = { queue: room.queue.map(queued), index, position, playing: room.isPlaying, mode: room.whenEmpty, ...(room.shuffle && { shuffle: true }) };
      loaded = true;
    }
    if (isSolo()) save();
  }
  function checkpoint(position, force = false) {
    listen(position);
    if (!isSolo() || !loaded || !current || !data.resume.playing || (!force && Date.now() - lastTime < 15000)) return;
    data.resume.position = Math.max(0, position);
    lastTime = Date.now();
    store(); // ตำแหน่งเพลงเก็บในเครื่องพอ ส่งขึ้นบัญชีตอนเปลี่ยนเพลงหรือออกจากหน้า
  }
  function exportData() {
    const link = document.createElement('a');
    link.download = 'chok-library.json';
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ ...data, plays: playLog.rows() })], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  function replace(next) {
    if (!checkLibrary(next)) return toast('ไฟล์นี้ไม่ใช่คลังเพลง');
    if (!confirm(t('แทนที่คลังและคิวปัจจุบันด้วยข้อมูลในไฟล์นี้?'))) return;
    const { plays, ...library } = next; // บันทึกรายวันอยู่นอกคลัง ถ้าปนเข้าไปจะถูกส่งขึ้นบัญชีด้วย
    data = { ...library, history: uniqueSongs(library.history) };
    // มีบัญชี: ยอดอยู่ในบัญชีแล้ว เอาจากไฟล์แค่ว่าวันไหนฟังอะไร ไม่งั้นนับสองเท่า
    if (access === 'open') playLog.replace(plays);
    else playLog.keep((Array.isArray(plays) ? plays : []).filter(valid));
    playSync?.changed();
    loaded = false;
    save();
    if (isSolo() && data.resume) send({ ...data.resume, type: 'replace', playing: false });
    updateLike();
    panel.reset();
    toast('นำเข้าคลังแล้ว');
  }
  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 2097152) return toast('ไฟล์ใหญ่เกิน 2 MB');
    try { replace(JSON.parse(await file.text())); }
    catch { toast('เปิดไฟล์ไม่ได้'); }
  }
  // ไฟล์ข้อมูลที่ผู้ใช้ขอมาจากแอปอื่น · อ่านในเครื่อง เก็บแค่รายชื่อเพลง ศิลปิน และจำนวนครั้ง
  async function importTaste(e) {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.some(file => file.size > IMPORT_LIMIT)) return toast('ไฟล์ใหญ่เกิน 60 MB');
    const counts = new Map();
    const opened = [];
    for (const file of files) opened.push(openExport(await file.text()));
    for (const file of opened) countArtists(file, counts);
    if (!counts.size) return toast('ไม่เจอชื่อศิลปินในไฟล์นี้');
    const songs = heardSongs(opened);
    data.outside = topArtists(counts);
    playLog.keep(data.history);
    playSync?.changed();
    data.history = addImported(data.history, songs);
    data.lists = withOften(data.lists, songs);
    changed();
    tasteChanged();
    if (!songs.length) return toast(`ใช้ศิลปิน ${data.outside.length} คนช่วยแนะนำเพลงแล้ว`);
    panel.show('history');
    toast(`นำเข้าประวัติ ${songs.length.toLocaleString()} เพลงแล้ว`);
  }
  // ล็อกอินแล้วแยกที่เก็บตามบัญชี คนที่ใช้เบราว์เซอร์เดียวกันจะไม่เห็นคลังของกันและกัน
  async function attach(accountKey, request) {
    // หน้าเว็บใหม่แต่เซิร์ฟเวอร์ยังเป็นรุ่นเก่า (ระหว่างอัปเดต) → ใช้คลังในเครื่องต่อ ห้ามย้ายที่เก็บ
    if (!accountKey) return;
    access = 'member';
    const guest = data;
    const hasGuest = guest.liked.length + guest.lists.length + guest.history.length > 0;
    key = GUEST_KEY + ':' + accountKey;
    const cached = readStored(key);
    data = cached?.data ?? empty();
    // สลับคนใช้มาจากบัญชีอื่น = การตั้งค่าในเครื่องเป็นของคนก่อน ให้ค่าจากบัญชีชนะ
    const sameOwner = lastOwner(accountKey);
    const base = cached?.base && { ...cached.base, prefs: sameOwner ? cached.base.prefs : null };
    if (hasGuest || guest.resume) data = mergeState(null, { library: guest, prefs: {} }, { library: data, prefs: {} }).library;
    playLog.open(accountKey);
    playSync = createPlaySync({ log: playLog, request, onLoad: showPlays });
    wokenAt = Date.now();
    synced = base ?? null;
    cloud = createLibrarySync({
      request, base: synced,
      read: () => ({ library: data, prefs: readPrefs() }),
      apply(next) {
        // เครื่องนี้กำลังเล่นอยู่ให้ยึดคิวของตัวเอง · ไม่ได้เล่นใช้คิวของอีกเครื่อง และห้ามเอาตำแหน่งเพลงของเครื่องนี้ไปทับ
        const isPlayingHere = loaded && isSolo() && data.resume?.playing;
        data = isPlayingHere ? { ...next.library, resume: data.resume } : next.library;
        loaded = Boolean(isPlayingHere);
        writePrefs(next.prefs);
        store();
        refresh();
      },
      onBase(next) { synced = next; store(); },
      onState: state => { $('lib-sync').textContent = SYNC_TEXT[state]; },
    });
    // ลบสำเนาของผู้เยี่ยมชมหลังเก็บลงที่ของบัญชีสำเร็จเท่านั้น
    if (store() && hasGuest) forget(GUEST_KEY);
    refresh();
    let seen = readPrefs();
    setInterval(() => {
      const now = readPrefs();
      if (same(now, seen)) return;
      seen = now;
      cloud.changed();
    }, PREFS_CHECK_MS);
    loadPlays(shiftMonth(thisMonth(), -1), thisMonth());
    playSync.push();
    await Promise.race([cloud.run(), new Promise(resolve => setTimeout(resolve, ATTACH_WAIT_MS))]);
    if (hasGuest && cloud.clean()) toast('รวมเพลงในเครื่องนี้เข้าบัญชีแล้ว');
  }
  // ออกจากห้องเพื่อนโดยไม่เคยมีคิวของตัวเอง → ฟังเพลงของห้องต่อคนเดียวได้เลย
  function adopt(room, position) {
    const index = room.queue.findIndex(item => item.id === room.currentId);
    if (index !== -1) data.resume = { queue: room.queue.slice(index).map(queued), index: 0, position, playing: true, mode: 'similar' };
  }
  function setAccess(next) {
    access = next;
    if (next === 'open') playLog.open('');
    refresh();
  }
  function refresh() {
    const song = data.resume?.queue[data.resume.index];
    drawResume($('solo-start'), song);
    updateLike();
    panel.refresh();
  }
  // ---------- ยอดฟังรายวัน ----------
  function showPlays() {
    panel.refresh();
    onPlays();
  }
  /** คืน false เมื่อดึงยอดจากเครื่องอื่นไม่ได้ หน้าจอยังแสดงยอดของเครื่องนี้ได้ */
  async function loadPlays(from, to) {
    try {
      await playSync?.load(from, to);
      return true;
    } catch { return false; }
  }
  // กลับมาดูหน้าเว็บ: เอาเพลงที่ถูกใจ เพลย์ลิสต์ และประวัติจากเครื่องอื่นมาแสดง ไม่ต้องรีเฟรชเอง
  function wake() {
    if (!cloud || closed || Date.now() - wokenAt < WAKE_MS) return;
    wokenAt = Date.now();
    cloud.refresh();
    loadPlays(thisMonth());
  }
  // หน้าจะถูกซ่อนหรือปิด: ส่งของค้างตอนนี้ · keepalive รับได้ไม่เกิน 64 KB ก้อนใหญ่ยังอยู่ในเครื่องและส่งต่อรอบหน้า
  function flush() {
    playLog.settle();
    // คลังไปก่อน: เพดาน 64 KB นับรวมทุกคำขอ ยอดฟังที่ไปไม่ทันยังอยู่ในเครื่องและส่งซ้ำได้โดยยอดไม่บวม
    if (cloud && !cloud.clean()) cloud.run({ leaving: true });
    playSync?.push({ leaving: true });
  }
  async function leave() {
    if (!cloud) return;
    await Promise.all([cloud.run(), playSync.push()]);
    closed = true;
    if (playSync.clean()) playLog.leave(); // ยังส่งไม่ครบให้เก็บในเครื่องไว้ เข้าบัญชีนี้ครั้งหน้าค่อยส่งต่อ
    if (cloud.clean()) forget(key);
  }
  // ออกจากระบบไม่สำเร็จ → เก็บลงเครื่องต่อเหมือนเดิม
  function stay() {
    closed = false;
    store();
    playLog.stay();
  }
  function carry() {
    if (!data.resume?.queue.length) return;
    try { sessionStorage.setItem(CARRY_KEY, JSON.stringify(data.resume)); } catch { /* โหมดส่วนตัว: เริ่มคิวใหม่หลังล็อกอิน */ }
  }
  function show(view) {
    panel.show(view);
    if (view === 'history') wake();
  }
  const plays = {
    month: name => playLog.month(name, data.history),
    firstMonth: () => playLog.firstMonth(data.history),
    load: loadPlays,
    isShared: () => access === 'member',
  };
  return { plays, wake, taste, isLiked, like: likeSong, keep: keepSong, carry, adopt, songs: () => (locked() ? null : data), show, connect, setAccess, attach, flush, leave, stay, guest: () => lastOwner(null), capture, checkpoint, refresh, backup: exportData, repeat: () => repeat, resume: () => data.resume };
}
