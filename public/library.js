const $ = id => document.getElementById(id);
import { createLibrarySync, mergeState, same, uniqueSongs } from './library-sync.js';
import { createLibraryPanel } from './library-panel.js';
import { readPrefs, writePrefs } from './prefs.js';

const GUEST_KEY = 'chok.solo.v1';
const OWNER_KEY = 'chok.account';
const ATTACH_WAIT_MS = 4000; // ฐานข้อมูลที่หลับอยู่ตื่นช้า เกินนี้ให้เข้าฟังด้วยของในเครื่องไปก่อน
const PREFS_CHECK_MS = 5000;
const SYNC_TEXT = {
  saving: 'กำลังบันทึกกับบัญชี…',
  saved: 'บันทึกกับบัญชีแล้ว',
  error: 'ยังบันทึกกับบัญชีไม่ได้ เก็บในเครื่องนี้ไว้ก่อน',
  full: 'คลังใหญ่เกินกว่าที่บัญชีเก็บได้ ลองลบเพลย์ลิสต์ที่ไม่ใช้',
};
const track = ({ videoId, title, channel }) => ({ videoId, title, channel });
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

export function createLibrary({ send, toast, start, isSolo, enqueue, isQueued, askLogin }) {
  let data = empty();
  let key = GUEST_KEY;
  let cloud = null;
  let synced = null; // สำเนาที่ตรงกับบัญชีครั้งล่าสุด
  let current = null;
  let lastId = null;
  let panel;
  let loaded = false;
  let repeat = false;
  let lastTime = 0;
  // 'guest' = ยังไม่ล็อกอิน ใช้คลังและฟังคนเดียวไม่ได้ · 'open' = เซิร์ฟเวอร์ไม่ได้เปิดระบบบัญชี ใช้แบบเก็บในเครื่อง
  let access = 'guest';
  let queueKey = '';
  const locked = () => access === 'guest';
  const gated = (reason, action) => () => (locked() ? askLogin(reason) : action());
  let closed = false; // กำลังออกจากระบบ ห้ามเขียนสำเนาของบัญชีกลับลงเครื่อง
  function store() {
    if (closed) return false;
    try {
      localStorage.setItem(key, JSON.stringify({ data, base: synced }));
      return true;
    } catch {
      toast('บันทึกในเครื่องไม่ได้ กรุณาส่งออกคลังเพลง');
      return false;
    }
  }
  function save() {
    store();
    cloud?.changed();
  }
  function connect() {
    data = readStored(GUEST_KEY)?.data ?? empty();
    $('solo-start').onclick = gated('ฟังคนเดียว', () => start(Boolean(data.resume?.queue[data.resume.index])));
    panel = createLibraryPanel({
      data: () => data, current: () => current, mix: () => personalMix(data), isSolo, send, toast, enqueue, shuffle, isQueued, locked, askLogin,
      toggleLike, playNext, keep, addList, renameList, removeList, removeFrom, shift, backup: exportData,
    });
    $('like-btn').onclick = gated('กดถูกใจ', () => current && toggleLike(current));
    $('keep-btn').onclick = gated('เพิ่มลงเพลย์ลิสต์', () => current && panel.pickList($('keep-btn'), track(current)));
    $('btn-repeat').onclick = () => {
      repeat = !repeat;
      $('btn-repeat').setAttribute('aria-pressed', String(repeat));
    };
    $('btn-shuffle').onclick = () => {
      const state = data.resume;
      if (!state?.queue.length) return;
      const rest = state.queue.filter((_, i) => i !== state.index);
      send({ ...state, type: 'replace', queue: [state.queue[state.index], ...shuffle(rest)], index: 0 });
      toast('สุ่มลำดับคิวแล้ว');
    };
    $('lib-import').onchange = importData;
    refresh();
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
  function playNext(song) {
    if (data.resume?.queue.length >= 200) return toast('คิวเต็ม 200 เพลงแล้ว');
    send({ type: 'playNext', item: song });
    toast('จะเล่นเป็นเพลงถัดไป');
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
    current = room.queue[index];
    const switched = current?.id !== lastId;
    lastId = current?.id;
    const nextKey = room.queue.map(item => item.videoId).join();
    const queueChanged = nextKey !== queueKey;
    queueKey = nextKey;
    // ไม่ล็อกอินไม่จดอะไรไว้ในเครื่อง
    if (!locked()) remember(room, index, position, switched);
    updateLike();
    if (switched || queueChanged) panel.refresh();
  }
  function remember(room, index, position, switched) {
    const heard = Boolean(current && switched && current.videoId !== data.history[0]?.videoId);
    // เพลงที่เคยฟังแล้วย้ายขึ้นบนสุด ไม่เพิ่มแถวใหม่
    if (heard) data.history = uniqueSongs([{ ...track(current), at: Date.now() }, ...data.history]).slice(0, 500);
    // คิวของห้องเพื่อนเป็นของทุกคน ห้ามเอาไปทับคิว "ฟังต่อ" ของเรา
    if (isSolo()) {
      data.resume = { queue: room.queue.map(track), index, position, playing: room.isPlaying, mode: room.whenEmpty };
      loaded = true;
    }
    if (isSolo() || heard) save();
  }
  function checkpoint(position, force = false) {
    if (!loaded || !current || !data.resume.playing || (!force && Date.now() - lastTime < 15000)) return;
    data.resume.position = Math.max(0, position);
    lastTime = Date.now();
    store(); // ตำแหน่งเพลงเก็บในเครื่องพอ ส่งขึ้นบัญชีตอนเปลี่ยนเพลงหรือออกจากหน้า
  }
  function exportData() {
    const link = document.createElement('a');
    link.download = 'chok-library.json';
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  function replace(next) {
    if (!checkLibrary(next)) return toast('ไฟล์นี้ไม่ใช่คลังเพลง');
    if (!confirm('แทนที่คลังและคิวปัจจุบันด้วยข้อมูลในไฟล์นี้?')) return;
    data = { ...next, history: uniqueSongs(next.history) };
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
  // ล็อกอินแล้วแยกที่เก็บตามบัญชี คนที่ใช้เบราว์เซอร์เดียวกันจะไม่เห็นคลังของกันและกัน
  async function attach(accountKey, request) {
    // หน้าเว็บใหม่แต่เซิร์ฟเวอร์ยังเป็นรุ่นเก่า (ระหว่างอัปเดต) → ใช้คลังในเครื่องต่อ ห้ามย้ายที่เก็บ
    if (!accountKey) return;
    const guest = data;
    const hasGuest = guest.liked.length + guest.lists.length + guest.history.length > 0;
    key = GUEST_KEY + ':' + accountKey;
    const cached = readStored(key);
    data = cached?.data ?? empty();
    // สลับคนใช้มาจากบัญชีอื่น = การตั้งค่าในเครื่องเป็นของคนก่อน ให้ค่าจากบัญชีชนะ
    const sameOwner = lastOwner(accountKey);
    const base = cached?.base && { ...cached.base, prefs: sameOwner ? cached.base.prefs : null };
    if (hasGuest || guest.resume) data = mergeState(null, { library: guest, prefs: {} }, { library: data, prefs: {} }).library;
    synced = base ?? null;
    cloud = createLibrarySync({
      request, base: synced,
      read: () => ({ library: data, prefs: readPrefs() }),
      apply(next) {
        data = next.library;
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
    await Promise.race([cloud.run(), new Promise(resolve => setTimeout(resolve, ATTACH_WAIT_MS))]);
    if (hasGuest && cloud.clean()) toast('รวมเพลงในเครื่องนี้เข้าบัญชีแล้ว');
  }
  function setAccess(next) {
    access = next;
    refresh();
  }
  function refresh() {
    const song = locked() ? null : data.resume?.queue[data.resume.index];
    $('solo-start').textContent = song ? 'ฟังต่อ · ' + song.title : 'ฟังคนเดียว';
    updateLike();
    panel.refresh();
  }
  // หน้าจะถูกซ่อนหรือปิด: ส่งของค้างตอนนี้ · keepalive รับได้ไม่เกิน 64 KB ก้อนใหญ่ยังอยู่ในเครื่องและส่งต่อรอบหน้า
  function flush() {
    if (cloud && !cloud.clean()) cloud.run({ leaving: true });
  }
  async function leave() {
    if (!cloud) return;
    await cloud.run();
    closed = true;
    if (cloud.clean()) forget(key);
  }
  // ออกจากระบบไม่สำเร็จ → เก็บลงเครื่องต่อเหมือนเดิม
  function stay() {
    closed = false;
    store();
  }
  return { connect, setAccess, attach, flush, leave, stay, guest: () => lastOwner(null), capture, checkpoint, refresh, backup: exportData, repeat: () => repeat, resume: () => data.resume };
}
