// วาด UI ทั้งหมด — รับข้อมูลเข้ามาแล้ววาด ไม่คุย socket เอง
// กฎ: ข้อความจากผู้ใช้/YouTube ใส่ด้วย textContent เสมอ (กันชื่อเพลงแปลกๆ แทรก HTML)
import { formatTime, lengthCell } from './song-length.js';
import { AVATAR_BG, animalFor, animalSvgAt, colorFor, lookOf, photoOf, setRoomLooks } from './animal-avatar.js';
import { icon } from './icons.js';
import { formatDur } from './voice.js';
import { currentItem, expectedPosition } from './sync.js';
import { setTitle, watchTitle } from './marquee.js';
import { pop } from './motion.js';
import { SHOW_ALL } from './long-list.js';
import { coverImg, findCover, learnArt, setCover } from './cover.js';
import { displayTitle, songArtist, songName } from './song-name.js';

const $ = (id) => document.getElementById(id);
const TOAST_MS = 3200;
const TOAST_EXIT_MS = 160;
const MAX_TOASTS = 3;
const UNDO_TOAST_MS = 6000;
export const MODES = [
  { mode: 'similar', label: 'ต่อเพลงแนวเดียวกัน', iconName: 'spark' },
  { mode: 'loop', label: 'วนคิว', iconName: 'repeat' },
  { mode: 'stop', label: 'จบคิวแล้วหยุด', iconName: 'stop' },
];
const MODE_LABEL = Object.fromEntries(MODES.map(({ mode, label }) => [mode, label]));

export { formatTime };

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function iconButton(name, label, className) {
  const btn = el('button', className);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  btn.append(icon(name));
  return btn;
}

/** ชื่อเพลงพร้อมแท่งเสียง 3 แท่ง (โผล่เฉพาะแถวของเพลงที่เล่นอยู่) */
export function titleNode(className, item) {
  const node = el('span', className);
  const eq = el('span', 'eq');
  eq.setAttribute('aria-hidden', 'true');
  eq.append(el('i'), el('i'), el('i'));
  node.append(eq, songName(item));
  return watchTitle(node);
}

// ชื่อศิลปินที่กดได้ · แถวเพลงกดแล้วเข้าคิว จึงต้องกันไม่ให้การกดชื่อลอยไปถึงแถว
let openArtist = () => {};
export const onArtist = (open) => { openArtist = open; };
const BETWEEN_ARTISTS = /(\s*,\s*|\s+&\s+)/;
// ใช้ span เพราะ button ตัดท้ายด้วยจุดสามจุดร่วมกับข้อความรอบ ๆ ไม่ได้
function artistLink(item, name) {
  const link = el('span', 'artist-link', name);
  link.setAttribute('role', 'link');
  link.tabIndex = 0;
  link.title = `ดูเพลงทั้งหมดของ ${name}`;
  const open = (e) => {
    e.stopPropagation();
    openArtist(item, name);
  };
  link.addEventListener('click', open);
  link.addEventListener('keydown', (e) => e.key === 'Enter' && open(e));
  return link;
}
/** "A, B & C" → กดแยกทีละคน · ชื่อวงที่มี & อยู่ในตัวยังเปิดถูกคน เพราะ server ดูจากรหัสเพลงด้วย */
export function artistLinks(item) {
  return songArtist(item).split(BETWEEN_ARTISTS).filter(Boolean).map((part, i) => (i % 2 ? part : artistLink(item, part)));
}

// บรรทัดศิลปินของเพลงที่เล่นอยู่ · วาดใหม่เฉพาะตอนเนื้อหาเปลี่ยน ไม่งั้นห้องส่งสถานะมาทีไรลิงก์ที่ชี้อยู่หลุด
function drawNowSub(node, item, sub, empty) {
  const key = item ? `${item.videoId}|${sub}` : '';
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  if (!item) return node.replaceChildren(empty);
  const [before, after] = sub.split(songArtist(item));
  return node.replaceChildren(before, ...artistLinks(item), after ?? '');
}

/**
 * แถวเพลงแบบเรียบของหน้าแรก (Apple Music) · on = { add(item, img), menu(anchor, item) }
 * กดตรงไหนรวมทั้งรูปเล่นบนปก = เพิ่มเข้าคิว ไม่เปลี่ยนเพลงที่ฟังอยู่ (Man 2026-12-27) · เล่นเลยอยู่ในจุดสามจุด
 */
export function plainRow(item, on) {
  const row = el('li', 'plain-row');
  const img = coverImg(item.videoId, 40, { className: 'plain-thumb' });
  const art = iconButton('play', `เพิ่ม ${songName(item)} เข้าคิว`, 'plain-art');
  art.prepend(img);
  const text = el('div', 'plain-text');
  const name = titleNode('plain-name', item);
  name.setAttribute('role', 'button');
  name.tabIndex = 0;
  const by = el('span', 'plain-by');
  by.append(...artistLinks(item));
  text.append(name, by);
  const more = iconButton('more', `ตัวเลือกของ ${songName(item)}`, 'plain-more');
  more.setAttribute('aria-haspopup', 'menu');
  const add = () => on.add(item, img);
  row.append(art, text, more);
  row.addEventListener('click', add);
  name.addEventListener('keydown', (e) => e.key === 'Enter' && add());
  more.addEventListener('click', (e) => {
    e.stopPropagation();
    on.menu(more, item);
  });
  return markRow(row, item);
}

let playingId = null;
/** แถวไหนเป็นเพลงที่เล่นอยู่ ให้ขึ้นแท่งเสียงเหมือนกันทุกหน้า */
export function markRow(node, item) {
  node.dataset.song = item.videoId ?? '';
  node.classList.toggle('is-on', Boolean(item.videoId) && item.videoId === playingId);
  return node;
}

export function setPlaying(videoId) {
  playingId = videoId;
  for (const node of document.querySelectorAll('[data-song]')) node.classList.toggle('is-on', Boolean(videoId) && node.dataset.song === videoId);
}

function songRow(item) {
  const row = el('li', 'song is-flat');
  const img = el('img', 'thumb');
  img.src = item.thumb;
  img.alt = '';
  img.loading = 'lazy';
  img.width = 44;
  img.height = 44;
  const meta = el('div', 'song-meta');
  const sub = el('span', 'song-sub');
  sub.append(...artistLinks(item));
  if (item.mv) {
    row.classList.add('is-mv');
    sub.prepend(el('span', 'mv-tag', 'MV'));
  }
  meta.append(titleNode('song-title', item), sub);
  row.append(img, meta, lengthCell(item));
  markRow(row, item);
  return row;
}

// ---------- ปุ่มเพิ่มเข้าคิว ----------
// กดแล้วเครื่องหมายถูกขึ้นครู่เดียวแล้วหาย · เพลงที่อยู่ในคิวอยู่แล้วชี้ที่แถวถึงจะเห็น ออกจากคิวแล้วกลับเป็นบวกเอง
const FRESH_MS = 1600;
let queued = new Set();

function paintAdd(btn, done) {
  btn.replaceChildren(icon(done ? 'check' : 'plus'));
  btn.classList.toggle('is-done', done);
  btn.title = done ? 'อยู่ในคิวแล้ว' : 'เพิ่มเข้าคิว';
  btn.setAttribute('aria-label', done ? `${btn.dataset.title} อยู่ในคิวแล้ว` : `เพิ่ม ${btn.dataset.title} เข้าคิว`);
}

function flash(btn) {
  btn.classList.add('is-fresh');
  pop(btn.firstElementChild);
  setTimeout(() => btn.classList.remove('is-fresh'), FRESH_MS);
}

export function markAdded(btn) {
  if (btn.classList.contains('is-done')) return;
  paintAdd(btn, true);
  flash(btn);
}

export function addButton(item) {
  const btn = iconButton('plus', '', 'icon-btn add');
  btn.dataset.title = item.title;
  if (item.videoId) btn.dataset.video = item.videoId; // เพลงจาก Last.fm ยังไม่มีคลิป
  paintAdd(btn, queued.has(item.videoId));
  return btn;
}

export function setQueued(ids) {
  queued = ids;
  for (const btn of document.querySelectorAll('.add[data-video]')) {
    const done = ids.has(btn.dataset.video);
    if (btn.classList.contains('is-done') !== done) paintAdd(btn, done);
  }
}

// ---------- ผลค้นหา (popover) ----------
// onAddAll (ถ้ามี) = ผลจาก playlist → มีปุ่ม "เพิ่มทั้งหมด" แถวบนสุด
// แตะตรงไหนของแถวก็คือเพิ่มเข้าคิว ไม่เปลี่ยนเพลงที่ฟังอยู่ (Man 2026-12-24) · จะเปลี่ยนเพลงให้กดในคิวด้านขวา
function addOnTap(row, item, onAdd) {
  const add = addButton(item);
  const put = () => {
    onAdd(item, row.querySelector('.thumb'));
    markAdded(add);
  };
  row.classList.add('is-clickable');
  row.addEventListener('click', put); // ปุ่มบวกอยู่ในแถว คลิกปุ่มก็ลอยมาถึงตรงนี้
  row.append(add);
  return add;
}

// คำที่น่าจะค้น ระหว่างพิมพ์ · กดแล้วค้นเลย
export function renderTerms(terms, onPick) {
  $('chart-bar').hidden = true;
  $('results-kind').hidden = true;
  $('results-label').textContent = 'คำค้นที่ใกล้เคียง';
  $('results').replaceChildren(...terms.map((term) => {
    const btn = el('button', 'term-row');
    btn.type = 'button';
    btn.append(icon('search'), el('span', '', term));
    btn.addEventListener('click', () => onPick(term));
    const li = el('li');
    li.append(btn);
    return li;
  }));
  setPopover(true);
}

// ผลค้นมีทั้งคลิปเสียงกับ MV ปนกัน · มีครบสองแบบเมื่อไรให้เลือกดูแบบเดียวได้
const KINDS = [['all', 'ทั้งหมด'], ['song', 'เพลง'], ['mv', 'MV']];
function drawKinds(list, show) {
  const bar = $('results-kind');
  bar.hidden = !show;
  if (!show) return;
  bar.replaceChildren(...KINDS.map(([kind, label]) => {
    const chip = el('button', 'lib-chip', label);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(kind === 'all'));
    chip.addEventListener('click', () => {
      for (const other of bar.children) other.setAttribute('aria-pressed', String(other === chip));
      for (const row of list.querySelectorAll('.song')) row.hidden = kind !== 'all' && (kind === 'mv') !== row.classList.contains('is-mv');
    });
    return chip;
  }));
}

/** รายการเพลงแบบเดียวกับผลค้น แตะแถว = เข้าคิว */
export function songList(items, onAdd) {
  const list = el('ul', 'list');
  for (const item of items) {
    const row = songRow(item);
    addOnTap(row, item, onAdd);
    list.append(row);
  }
  return list;
}

// ค้นชื่อศิลปิน → แถวแรกพาไปหน้าศิลปิน จะได้ไม่ต้องไล่หาเพลงทีละเพลง
function artistRow(item) {
  const btn = el('button', 'term-row artist-row');
  btn.type = 'button';
  const text = el('span', 'liked-text');
  text.append(el('strong', '', songArtist(item)), el('span', 'song-sub', 'ศิลปิน ดูเพลงทั้งหมด'));
  const face = el('span', 'artist-dot');
  face.append(icon('user'));
  btn.append(face, text, icon('chevron-right'));
  btn.addEventListener('click', () => openArtist(item));
  const li = el('li', 'artist-hit');
  li.append(btn);
  return li;
}

export function renderResults(items, label, onAdd, { onAddAll, kinds = false, artist = null } = {}) {
  learnArt(items);
  $('chart-bar').hidden = true;
  $('results-label').textContent = label;
  const list = $('results');
  list.replaceChildren();
  if (items.length === 0) list.append(el('li', 'empty', 'ไม่เจอเพลงที่ตรงกัน'));
  if (artist) list.append(artistRow(artist));
  if (onAddAll && items.length > 0) {
    const all = el('button', 'add-all', `เพิ่มทั้งหมด ${items.length} เพลง`);
    all.type = 'button';
    all.prepend(icon('plus'));
    all.addEventListener('click', () => {
      onAddAll();
      all.replaceChildren(icon('check'), document.createTextNode(`เพิ่ม ${items.length} เพลงแล้ว`));
      all.disabled = true;
      // ปุ่มรายเพลงกดซ้ำไม่ได้แล้ว (กันเพิ่มซ้ำ)
      for (const btn of list.querySelectorAll('.add')) markAdded(btn);
    });
    const li = el('li', 'add-all-row');
    li.append(all);
    list.append(li);
  }
  for (const item of items) {
    const row = songRow(item);
    addOnTap(row, item, onAdd);
    list.append(row);
  }
  const videos = items.filter((item) => item.mv).length;
  drawKinds(list, kinds && videos > 0 && videos < items.length);
  setPopover(true);
}

export function setPopover(open) {
  $('results-pop').hidden = !open;
}

// ---------- ชาร์ต Top 50 (ใช้ popover เดียวกับผลค้นหา) ----------
// เดิมโชว์ 10 อันดับแรกแล้วซ่อนที่เหลือหลังปุ่ม "ดูอันดับ 11–N" · ปิดไว้พร้อม SHOW_ALL ใน long-list.js
const CHART_FIRST = 10;
const SKELETON_ROWS = 5;

// getRows = ปุ่มรายเพลงที่ต้องติ๊กตาม (ส่งเป็นฟังก์ชัน เพราะปุ่มนี้สร้างก่อนแถวเพลง)
function addManyButton(label, doneLabel, onClick, getRows) {
  const btn = el('button', 'add-all', label);
  btn.type = 'button';
  btn.prepend(icon('plus'));
  btn.addEventListener('click', () => {
    onClick();
    btn.replaceChildren(icon('check'), document.createTextNode(doneLabel));
    btn.disabled = true;
    for (const add of getRows()) markAdded(add);
  });
  return btn;
}

function renderRegionChips(regions, current, onRegion) {
  const bar = $('chart-bar');
  bar.replaceChildren();
  for (const { id, label } of regions) {
    const chip = el('button', 'chart-chip', label);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(id === current));
    chip.addEventListener('click', () => id !== current && onRegion(id));
    bar.append(chip);
  }
  bar.hidden = false;
}

// state: { region, regions, items?, loading?, error? } · on: { onAdd, onAddMany, onRegion }
export function renderChart({ region, regions, items = [], loading = false, error = '' }, { onAdd, onAddMany, onRegion }) {
  const regionLabel = regions.find((r) => r.id === region)?.label ?? region;
  $('results-label').textContent = loading || error ? `Top 50 มาแรง · ${regionLabel}` : `Top ${items.length} มาแรง · ${regionLabel}`;
  renderRegionChips(regions, region, onRegion);
  const list = $('results');
  list.replaceChildren();
  setPopover(true);
  list.setAttribute('aria-busy', String(loading));
  if (loading) {
    for (let i = 0; i < SKELETON_ROWS; i += 1) list.append(el('li', 'song is-skeleton'));
    return;
  }
  if (error || items.length === 0) {
    list.append(el('li', 'empty', error || 'ยังไม่มีชาร์ตของประเทศนี้'));
    return;
  }

  const rowButtons = [];
  const actions = el('li', 'add-all-row chart-actions');
  const top = items.slice(0, CHART_FIRST);
  actions.append(addManyButton(`เพิ่ม ${top.length} อันดับแรก`, `เพิ่ม ${top.length} เพลงแล้ว`, () => onAddMany(top), () => rowButtons.slice(0, CHART_FIRST)));
  if (items.length > CHART_FIRST) {
    actions.append(addManyButton(`ทั้งหมด ${items.length}`, `เพิ่ม ${items.length} เพลงแล้ว`, () => onAddMany(items), () => rowButtons));
  }
  list.append(actions);

  const rest = [];
  items.forEach((item, i) => {
    const row = songRow(item);
    row.classList.add('is-ranked');
    row.prepend(el('span', 'rank', String(i + 1)));
    rowButtons.push(addOnTap(row, item, onAdd));
    if (!SHOW_ALL && i >= CHART_FIRST) {
      row.hidden = true;
      rest.push(row);
    }
    list.append(row);
  });
  if (rest.length) {
    const more = el('button', 'show-more', `ดูอันดับ ${CHART_FIRST + 1}–${items.length}`);
    more.type = 'button';
    more.addEventListener('click', () => {
      for (const row of rest) row.hidden = false;
      more.parentElement.remove();
    });
    const li = el('li', 'show-more-row');
    li.append(more);
    list.append(li);
  }
}

// ---------- บรรทัดรองของแถวเพลง ----------
export function queueSub(item) {
  if (item.blocked) return 'เล่นในเว็บนี้ไม่ได้ ข้ามให้แล้ว';
  const who = item.auto ? 'ต่อให้อัตโนมัติ' : item.addedBy;
  return item.channel ? `${songArtist(item)} · ${who}` : who;
}
// ฟังคนเดียวไม่ต้องบอกว่าใครเพิ่ม บอกแค่เพลงที่ไม่เคยฟัง · อยู่หน้าชื่อศิลปินเพราะท้ายบรรทัดโดนตัดบนจอแคบ
export const soloSub = (item) => [item.why === 'new' && 'ใหม่', songArtist(item)].filter(Boolean).join(' · ');

export function renderMode(mode) {
  const now = MODES.find((m) => m.mode === mode) ?? MODES[0];
  $('mode-text').textContent = now.label;
  $('mode-btn').querySelector('use').setAttribute('href', `#i-${now.iconName}`);
}

// ---------- กำลังเล่น ----------
export function renderNowPlaying(room) {
  const item = currentItem(room);
  $('now-eyebrow').textContent = !item ? 'ยังไม่มีเพลง' : room.isPlaying ? 'กำลังเล่น' : 'หยุดไว้';
  // เขียนเฉพาะตอนเพลงเปลี่ยน ไม่งั้นชื่อที่กดให้วิ่งอยู่จะหยุดกลางคันทุกครั้งที่ห้องส่งสถานะมา
  const title = item ? songName(item) : 'ยังไม่มีเพลง';
  if ($('now-title').textContent !== title) $('now-title').textContent = title;
  $('now-title').title = item ? item.title : ''; // ชื่อเต็มยังดูได้ตอนชี้
  const sub = item && (document.body.classList.contains('is-solo') ? soloSub(item) : queueSub(item));
  drawNowSub($('now-sub'), item, sub, 'ค้นเพลงแล้วกด + เพื่อเริ่ม');
  $('screen-empty').hidden = Boolean(item);
  $('btn-play').setAttribute('aria-label', room.isPlaying ? 'หยุดชั่วคราว' : 'เล่น');
  $('btn-play').title = room.isPlaying ? 'หยุดชั่วคราว (Space)' : 'เล่น (Space)';
  document.body.classList.toggle('is-playing', room.isPlaying);
  // ห้องว่าง: CSS ลดปุ่มเล่นลง แล้วชูช่องค้น + ปุ่ม "ค้นเพลงแรก" แทน
  document.body.classList.toggle('is-empty', !item);
  setTitle($('mini-title'), title);
  drawNowSub($('mini-sub'), item, sub, 'ค้นเพลงแล้วกด +');
  if (item && $('mini-thumb').dataset.video !== item.videoId) {
    $('mini-thumb').dataset.video = item.videoId;
    setCover($('mini-thumb'), item.videoId, 42);
    findCover(item).then(({ art }) => art && $('mini-thumb').dataset.video === item.videoId && setCover($('mini-thumb'), item.videoId, 42));
  }
  $('mini-art').hidden = !item;
  setPlaying(item?.videoId ?? null);
}

export function renderProgress(room, duration, now, isDragging) {
  const pos = currentItem(room) ? Math.min(expectedPosition(room, now), duration || Infinity) : 0;
  const pct = duration > 0 ? pos / duration : 0;
  $('t-now').textContent = formatTime(pos);
  $('t-total').textContent = formatTime(duration);
  const seek = $('seek');
  if (!isDragging) seek.value = String(Math.round(pct * 1000));
  seek.style.setProperty('--pct', `${(Number(seek.value) / 10).toFixed(1)}%`);
}

// ---------- คนในห้อง ----------

// วงกลมโปรไฟล์ = หน้าสัตว์ (แทนตัวอักษรตัวแรก ซึ่งชื่อไทยหลายคนได้ตัวซ้ำกันจนแยกไม่ออก)
// เก็บชื่อไว้ใน data-name เพื่อวาดใหม่ได้เมื่อการแจกสัตว์/สีในห้องเปลี่ยน
function paintAvatar(node, name) {
  const photo = photoOf(name);
  paintFace(node, photo ? { photo } : lookOf(name));
  node.title = photo ? name : `${name} · ${animalFor(name).name}`;
}

export function paintFace(node, { photo, animal, color }) {
  if (photo) {
    const img = el('img');
    img.src = photo;
    img.alt = '';
    node.replaceChildren(img);
    return;
  }
  node.innerHTML = animalSvgAt(animal); // markup คงที่จาก animal-avatar.js ไม่มีข้อความผู้ใช้
  node.style.setProperty('--hue', AVATAR_BG[color]);
}

export function avatar(name, tag = 'span') {
  const node = el(tag, 'avatar');
  node.dataset.name = name;
  paintAvatar(node, name);
  return node;
}

// คนเข้า/ออกแล้วการแจกเปลี่ยน → ทาสีของที่วาดไปแล้ว (คิว/แชท) ใหม่ให้ตรงกับแถบหัว
function repaintPeople() {
  document.querySelectorAll('.avatar[data-name]').forEach((node) => paintAvatar(node, node.dataset.name));
  document.querySelectorAll('.chat-name[data-name]').forEach((node) => node.style.setProperty('--hue', colorFor(node.dataset.name)));
}

// รายชื่อในหน้า "ฟังกับเพื่อน" และจำนวนคนในเมนู
export function renderUsers(users, myName = '', frames = [], myId = null) {
  setRoomLooks(users); // แจกสัตว์/สีไม่ให้ซ้ำในห้องก่อนวาดทุกครั้งที่รายชื่อเปลี่ยน
  repaintPeople();
  const inRoom = !document.body.classList.contains('is-solo') && users.length > 0;
  $('side-friends').textContent = inRoom ? `ในห้อง ${users.length} คน` : 'ฟังกับเพื่อน';
  $('side-friends').closest('.link').title = $('side-friends').textContent;
  $('nav-friends').textContent = inRoom ? `ห้อง ${users.length} คน` : 'เพื่อน';
  $('people-count').textContent = `อยู่ในห้อง ${users.length} คน`;
  let markedMe = false; // ชื่อซ้ำกันได้ → มาร์ค "คุณ" แค่คนแรกที่ชื่อตรง
  $('people-list').replaceChildren(
    ...users.map((name, index) => {
      const li = el('li', 'person');
      const portrait = avatar(name);
      if (frames[index]?.cleared) {
        portrait.classList.add('sky-frame');
        portrait.setAttribute('role', 'img');
        portrait.setAttribute('aria-label', 'ผ่านด่านหอคอยดาวเหนือแล้ว');
      }
      li.append(portrait, el('span', 'person-name', name));
      if (frames[index] ? frames[index].id === myId : !markedMe && name === myName) {
        markedMe = true;
        li.append(el('span', 'person-me', 'คุณ'));
      }
      return li;
    }),
  );
}

// ---------- แชท ----------
const CHAT_GROUP_MS = 2 * 60 * 1000; // คนเดิมพิมพ์ติดกันภายใน 2 นาที → ไม่ต้องโชว์ชื่อซ้ำ
const NEAR_BOTTOM_PX = 48;
const chatTime = (at) => new Date(at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
let lastChat = null;

function chatEmpty() {
  const li = el('li', 'chat-empty');
  li.append(el('strong', '', 'ยังไม่มีข้อความ'), el('span', '', 'ทักเพื่อนในห้องได้เลย'));
  return li;
}

function chatRow(msg, isMine) {
  const li = el('li', 'chat-msg');
  li.classList.toggle('is-mine', isMine);
  const isCont = lastChat && lastChat.bySocket === msg.bySocket && lastChat.name === msg.name && msg.at - lastChat.at < CHAT_GROUP_MS;
  li.classList.toggle('is-cont', Boolean(isCont));
  if (!isCont) {
    const head = el('div', 'chat-head');
    const name = el('span', 'chat-name', isMine ? 'คุณ' : msg.name);
    if (!isMine) {
      name.dataset.name = msg.name;
      name.style.setProperty('--hue', colorFor(msg.name));
    }
    head.append(name, el('time', 'chat-time', chatTime(msg.at)));
    const face = avatar(msg.name);
    face.setAttribute('aria-hidden', 'true'); // ชื่ออยู่ข้างๆ แล้ว ไม่ต้องให้โปรแกรมอ่านจออ่านซ้ำ
    li.append(face, head);
  }
  li.append(msg.voice ? voiceBubble(msg) : el('p', 'chat-text', msg.text));
  lastChat = msg;
  return li;
}

// ฟองข้อความเสียง: ปุ่มเล่น + แถบความคืบหน้า + ความยาว · กดแล้ว app.js ไปดึงเสียงจาก server
function voiceBubble(msg) {
  const box = el('div', 'chat-text chat-voice');
  box.dataset.voiceId = String(msg.id);
  const btn = iconButton('play', `เล่นข้อความเสียง ${formatDur(msg.voice.dur)}`, 'voice-play');
  btn.dataset.voiceId = String(msg.id);
  const bar = el('span', 'voice-bar');
  bar.setAttribute('aria-hidden', 'true');
  box.append(btn, bar, el('span', 'voice-len', formatDur(msg.voice.dur)));
  return box;
}

export function setVoiceState(id, playing, progress) {
  const box = document.querySelector(`.chat-voice[data-voice-id="${id}"]`);
  if (!box) return;
  box.classList.toggle('is-playing', playing);
  box.style.setProperty('--p', String(progress));
  const btn = box.querySelector('.voice-play');
  btn.querySelector('use')?.setAttribute('href', playing ? '#i-pause' : '#i-play');
  btn.setAttribute('aria-label', `${playing ? 'หยุด' : 'เล่น'}ข้อความเสียง ${box.querySelector('.voice-len').textContent}`);
}

// ระหว่างอัด ช่องพิมพ์หลบให้แถบเวลาอัด · ปุ่มส่งตัวเดิมใช้ส่งเสียง
export function setRecording(on) {
  const form = $('chat-form');
  form.classList.toggle('is-recording', on);
  $('chat-input').hidden = on;
  $('voice-rec').hidden = !on;
  $('chat-mic').hidden = on;
  form.querySelector('.chat-send').setAttribute('aria-label', on ? 'ส่งข้อความเสียง' : 'ส่งข้อความ');
  if (!on) setRecordTime('0:00');
}

export function setRecordTime(text) {
  $('voice-time').textContent = text;
}

// วาดใหม่ทั้งหมด (ตอนเข้าห้อง / ต่อใหม่) — ประวัติจาก server
export function renderChatHistory(messages, isMine) {
  lastChat = null;
  const log = $('chat-log');
  log.replaceChildren(...(messages.length ? messages.map((m) => chatRow(m, isMine(m))) : [chatEmpty()]));
  log.scrollTop = log.scrollHeight;
}

// ต่อท้ายทีละข้อความ · เลื่อนลงล่างเฉพาะถ้าเดิมอยู่ล่างสุดอยู่แล้ว (ไม่ดึงคนที่กำลังเลื่อนอ่านย้อนหลัง) หรือเป็นข้อความเรา
export function appendChatMessage(msg, isMine) {
  const log = $('chat-log');
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < NEAR_BOTTOM_PX;
  log.querySelector('.chat-empty')?.remove();
  const row = chatRow(msg, isMine);
  row.classList.add('is-new');
  log.append(row);
  if (atBottom || isMine) log.scrollTop = log.scrollHeight;
}

export function scrollChatToEnd() {
  const log = $('chat-log');
  log.scrollTop = log.scrollHeight;
}

export function setTab(name) {
  for (const tab of document.querySelectorAll('.tabs [data-tab]')) {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    $(`pane-${tab.dataset.tab}`).hidden = !active;
  }
}

export function setUnread(count) {
  const badge = $('chat-badge');
  badge.hidden = count === 0;
  badge.textContent = count > 99 ? '99+' : String(count);
  $('tabbar-dot').hidden = count === 0; // จุดบนแท็บแชทด้านล่าง (มือถือ)
  $('tab-chat').setAttribute('aria-label', count ? `แชท ยังไม่อ่าน ${count} ข้อความ` : 'แชท');
}

// ---------- ป้ายซิงค์ ----------
export function renderSync(state, text) {
  $('sync').dataset.state = state;
  $('sync-text').textContent = text;
}

// ---------- ข้อความเด้ง ----------
function eventText(ev) {
  const by = ev.by;
  switch (ev.type) {
    case 'add': return `${by} เพิ่ม “${ev.title}”`;
    case 'play': return `${by} เล่นต่อ`;
    case 'pause': return `${by} หยุดเพลง`;
    case 'next': return `${by} ข้ามเพลง`;
    case 'prev': return `${by} ย้อนเพลง`;
    case 'seek': return `${by} เลื่อนเพลง`;
    case 'jump': return `${by} เลือกเพลงในคิว`;
    case 'remove': return `${by} เอาเพลงออกจากคิว`;
    case 'removeMany': return `${by} เอาออกจากคิว ${ev.count} เพลง`;
    case 'restore': return `${by} เอาเพลงกลับเข้าคิว ${ev.count} เพลง`;
    case 'move': return ev.title ? `${by} ย้าย “${ev.title}”` : `${by} เรียงคิวใหม่`;
    case 'mode': return `${by} ตั้งเมื่อคิวหมด: ${MODE_LABEL[ev.mode] ?? ev.mode}`;
    case 'seed': return ev.title ? `${by} ให้ต่อแนวจาก “${ev.title}”` : `${by} ให้ระบบเลือกแนวเอง`;
    case 'dislike': return `${by} ไม่เอาแนว ${ev.artist} — จะไม่เติมเพลงของศิลปินนี้อีก`;
    case 'autofill': return `ต่อเพลงแนวเดียวกันให้ ${ev.count} เพลง`;
    case 'addMany': return `${by} เพิ่ม ${ev.count} เพลงจาก playlist`;
    case 'blocked': return 'ข้ามเพลงที่เล่นในเว็บนี้ไม่ได้';
    case 'hostStart': return ev.prev ? `${by} แย่ง host จาก ${ev.prev} — ตอนนี้ฟังตาม ${by}` : `ตอนนี้ฟังตาม ${by} (จาก YouTube Music)`;
    case 'hostStop': return ev.reason === 'left' ? `${by} หลุดไป — ทุกคนกลับมาคุมเพลงได้แล้ว` : `${by} เลิกเป็น host — ทุกคนคุมเพลงได้แล้ว`;
    default: return null;
  }
}

export function toastEvent(ev) {
  const text = eventText(ev);
  const ICON_OF = { autofill: 'spark', seed: 'target', dislike: 'ban' };
  if (text) toast(text, ICON_OF[ev.type] ?? null);
}

// face = ชื่อคน → ใส่รูปโปรไฟล์แทนไอคอน · action = { label, run } → มีปุ่มและอยู่นานขึ้นให้กดทัน
export function toast(text, iconName = null, face = null, action = null) {
  const list = $('toasts');
  const item = el('li', 'toast');
  if (face) {
    const pic = avatar(face);
    pic.setAttribute('aria-hidden', 'true');
    item.append(pic);
  } else if (iconName) item.append(icon(iconName));
  item.append(el('span', '', text));
  if (action) {
    // มีปุ่มได้ทีละอัน ปุ่มเก่าใช้ไม่ได้แล้วเพราะ server เก็บให้เฉพาะครั้งล่าสุด
    list.querySelector('.has-action')?.remove();
    item.classList.add('has-action');
    const btn = el('button', 'toast-btn', action.label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      item.remove();
      action.run();
    });
    item.append(btn);
  }
  list.append(item);
  while (list.children.length > MAX_TOASTS) list.firstElementChild.remove();
  setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), TOAST_EXIT_MS);
  }, action ? UNDO_TOAST_MS : TOAST_MS);
}

// ---------- ห้องที่เปิดอยู่ (หน้าฟังกับเพื่อน) ----------

export function renderLobby(rooms, onPick) {
  $('lobby-empty').hidden = rooms.length > 0;
  $('lobby').replaceChildren(...rooms.map((room) => {
    const btn = el('button', 'lobby-room');
    btn.type = 'button';
    const cover = el('span', 'lobby-cover');
    if (room.videoId) {
      cover.append(coverImg(room.videoId, 72));
    } else cover.append(icon('note'));
    const meta = el('span', 'lobby-meta');
    meta.append(el('strong', '', room.id), el('span', '', room.nowPlaying ? displayTitle(room.nowPlaying) : 'ยังไม่มีเพลง'), el('span', '', `ฟังอยู่ ${room.listeners} คน`));
    btn.append(cover, meta);
    btn.addEventListener('click', () => onPick(room.id));
    const li = el('li');
    li.append(btn);
    return li;
  }));
}

// ---------- โหมดฟังตาม host ----------
// ระหว่างมี host ปุ่มคุมเพลงในเว็บใช้ไม่ได้ (รวมของ host เอง — host คุมจาก YouTube Music)
// server ก็เมินคำสั่งพวกนี้อยู่แล้ว ปิดปุ่มไว้แค่ให้คนเห็นว่าทำไมกดไม่ได้
const HOST_LOCKED_SELECTORS = '#btn-play, #btn-prev, #btn-next, #seek, #search-input, .search-go, #game-play, #mode-btn';

export function renderHost(host, { isMe, ytmLive }) {
  const following = Boolean(host);
  document.body.classList.toggle('is-following', following);
  for (const node of document.querySelectorAll(HOST_LOCKED_SELECTORS)) node.disabled = following;
  $('host-banner').hidden = !following;
  if (following) {
    let text = `ฟังตาม ${host.name} (จาก YouTube Music) — ปุ่มเพลงในเว็บพักไว้ก่อน`;
    if (isMe) text = ytmLive ? 'คุณเป็น host — เปิดเพลงใน YouTube Music ได้เลย ห้องเล่นตาม' : 'คุณเป็น host — เปิด music.youtube.com แล้วเล่นเพลงได้เลย';
    $('host-banner-text').textContent = text;
  }
  $('host-banner').classList.toggle('is-me', Boolean(isMe));
  if (!$('host-toggle')) return; // ปุ่มถูกซ่อนไว้ใน index.html
  $('host-toggle').setAttribute('aria-pressed', String(Boolean(isMe)));
  $('host-toggle-label').textContent = isMe ? 'หยุดเป็น host' : 'ฟังตามผม';
}

// กล่องถาม (ใช้ <dialog> ของ browser — ได้ focus trap/ESC มาฟรี) · คืน true ถ้ากดปุ่มยืนยัน
// body: ข้อความ (string) หรือรายการขั้นตอน (array → ใส่เป็นลำดับเลข)
export function askDialog({ title, body, ok = 'ตกลง', cancel = 'ยกเลิก' }) {
  const dialog = $('host-dialog');
  $('host-dialog-title').textContent = title;
  const content = Array.isArray(body) ? el('ol', 'host-steps') : el('p', '', body);
  if (Array.isArray(body)) content.append(...body.map((step) => el('li', '', step)));
  $('host-dialog-body').replaceChildren(content);
  $('host-dialog-ok').textContent = ok;
  $('host-dialog-cancel').textContent = cancel ?? '';
  $('host-dialog-cancel').hidden = !cancel;
  dialog.returnValue = '';
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.showModal();
  });
}

export function setHint(text, isError = false) {
  $('search-hint').textContent = text;
  $('search-hint').classList.toggle('is-error', isError);
}
