// วาด UI ทั้งหมด — รับข้อมูลเข้ามาแล้ววาด ไม่คุย socket เอง
// กฎ: ข้อความจากผู้ใช้/YouTube ใส่ด้วย textContent เสมอ (กันชื่อเพลงแปลกๆ แทรก HTML)
import { AVATAR_BG, animalFor, animalSvgAt, colorFor, lookOf, photoOf, setRoomLooks } from './animal-avatar.js';
import { icon } from './icons.js';
import { formatDur } from './voice.js';
import { currentItem, expectedPosition } from './sync.js';

const $ = (id) => document.getElementById(id);
const TOAST_MS = 3200;
const TOAST_EXIT_MS = 160;
const MAX_TOASTS = 3;
const AVATAR_LIMIT = 4;
const MODE_LABEL = { similar: 'ต่อเพลงแนวเดียวกัน', loop: 'วนคิว', stop: 'หยุด' };

export const formatTime = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ชื่อคลิป YouTube มักพ่วง "(Official MV)" / "【OFFICIAL MV】" / "[Official Music Video]" มายาวจนล้นการ์ด
// ตัดเฉพาะวงเล็บที่เป็นคำประกอบคลิป · วงเล็บที่เป็นส่วนของชื่อเพลง (เช่น "(feat. X)", "(Ost. ละคร)") คงไว้
const CLIP_NOISE_RE = /\s*[(\[【「《][^)\]】」》]*\b(official|mv|m\/v|music video|lyrics?|lyric video|audio|visuali[sz]er|4k|hd|remaster(ed)?)\b[^)\]】」》]*[)\]】」》]/gi;
export const displayTitle = (title) => String(title ?? '').replace(CLIP_NOISE_RE, '').replace(/\s{2,}/g, ' ').trim() || String(title ?? '');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconButton(name, label, className) {
  const btn = el('button', className);
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  btn.append(icon(name));
  return btn;
}

function songRow(item, sub) {
  const row = el('li', 'song');
  const img = el('img', 'thumb');
  img.src = item.thumb;
  img.alt = '';
  img.loading = 'lazy';
  img.width = 64;
  img.height = 36;
  const meta = el('div', 'song-meta');
  meta.append(el('span', 'song-title', item.title), el('span', 'song-sub', sub));
  row.append(img, meta);
  return { row, meta };
}

// ---------- ปุ่มเพิ่มเข้าคิว ----------
// เพลงที่กำลังเล่นหรือรอเล่นอยู่แล้วขึ้นเครื่องหมายถูกทุกที่ (ผลค้นหา ชาร์ต เพลงแนะนำ) และกลับเป็นบวกเองเมื่อออกจากคิว
let queued = new Set();

function paintAdd(btn, done) {
  btn.replaceChildren(icon(done ? 'check' : 'plus'));
  btn.classList.toggle('is-done', done);
  btn.disabled = done;
  btn.title = done ? 'อยู่ในคิวแล้ว' : 'เพิ่มเข้าคิว';
  btn.setAttribute('aria-label', done ? `${btn.dataset.title} อยู่ในคิวแล้ว` : `เพิ่ม ${btn.dataset.title} เข้าคิว`);
}

const markAdded = (btn) => paintAdd(btn, true);

function addButton(item) {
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
export function renderResults(items, label, onAdd, { onAddAll } = {}) {
  $('chart-bar').hidden = true;
  $('results-label').textContent = label;
  const list = $('results');
  list.replaceChildren();
  if (items.length === 0) list.append(el('li', 'empty', 'ไม่เจอเพลงที่ตรงกัน'));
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
    const { row } = songRow(item, item.channel || 'YouTube');
    const add = addButton(item);
    add.addEventListener('click', () => {
      onAdd(item);
      markAdded(add);
    });
    row.append(add);
    list.append(row);
  }
  setPopover(true);
}

export function setPopover(open) {
  $('results-pop').hidden = !open;
}

// ---------- ชาร์ต Top 50 (ใช้ popover เดียวกับผลค้นหา) ----------
// โชว์ 10 อันดับแรกก่อน ที่เหลือซ่อนไว้หลังปุ่ม "ดูอันดับ 11–N" (กล่องไม่ยาวเต็มจอ)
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
    for (const add of getRows()) if (!add.disabled) markAdded(add);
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
    const { row } = songRow(item, item.channel || 'YouTube');
    row.classList.add('is-ranked');
    row.prepend(el('span', 'rank', String(i + 1)));
    const add = addButton(item);
    add.addEventListener('click', () => {
      onAdd(item);
      markAdded(add);
    });
    rowButtons.push(add);
    row.append(add);
    if (i >= CHART_FIRST) {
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

// ---------- คิว ----------
// จำ id ที่เคยวาดแล้ว: เพลงที่เพิ่งเข้าคิวเท่านั้นที่ได้ animation เข้า (ไม่กระพริบทั้งรายการทุกครั้ง)
const seenIds = new Set();
let firstQueueRender = true;

function queueSub(item) {
  if (item.blocked) return 'เล่นในเว็บนี้ไม่ได้ — ข้ามแล้ว';
  const who = item.auto ? 'ต่อให้อัตโนมัติ' : `เพิ่มโดย ${item.addedBy}`;
  return item.channel ? `${item.channel} · ${who}` : who;
}

// เพลงที่เล่นไปแล้ว (อยู่ก่อนเพลงที่กำลังเล่น) พับไว้เป็นค่าเริ่ม (Man 12-04: โหมดแนวเดียวกันเติมไปเรื่อยๆ แล้วคิวยาวรก)
// ยังอยู่ในคิวครบ แค่ซ่อน · กดเปิดดู/เล่นซ้ำได้ · จำการเปิดปิดไว้ตลอดที่เปิดหน้าอยู่
let showPlayed = false;

function playedToggle(rows) {
  const li = el('li', 'played-toggle-row');
  const btn = el('button', 'played-toggle');
  btn.type = 'button';
  const label = el('span', '', '');
  btn.append(icon('chevron-right', 'icon played-chevron'), label);
  const apply = () => {
    btn.setAttribute('aria-expanded', String(showPlayed));
    label.textContent = `${showPlayed ? 'ซ่อน' : 'ดู'}เพลงที่เล่นไปแล้ว ${rows.length} เพลง`;
    for (const r of rows) r.hidden = !showPlayed;
  };
  btn.addEventListener('click', () => {
    showPlayed = !showPlayed;
    apply();
  });
  apply();
  li.append(btn);
  return li;
}

// กล่องเพลงแนะนำท้ายคิว (แบบ Spotify) · อยู่ใน <li> ซ้อน <ol> เพื่อไม่ให้ระบบลากเรียงคิวนับเป็นแถวเพลง
// suggest = { items, page, onAdd, onMore } · items ว่าง = ไม่แสดงกล่อง
export const SUGGEST_PAGE = 4;
function suggestBlock({ items, page, onAdd, onMore }) {
  const li = el('li', 'suggest-block');
  const head = el('div', 'suggest-head');
  const title = el('span', 'suggest-title');
  title.append(icon('spark', 'icon icon-inline'), document.createTextNode('แนะนำต่อจากเพลงนี้'));
  head.append(title);
  const pages = Math.ceil(items.length / SUGGEST_PAGE);
  if (pages > 1) {
    const more = el('button', 'suggest-more', 'เพลงอื่น');
    more.type = 'button';
    more.addEventListener('click', onMore);
    head.append(more);
  }
  const ol = el('ol', 'list suggest-list');
  const start = (page % pages) * SUGGEST_PAGE;
  for (const item of items.slice(start, start + SUGGEST_PAGE)) {
    const { row } = songRow(item, item.channel || 'YouTube');
    // เพลงจาก Last.fm ยังไม่มีคลิป = ไม่มีรูป → ใช้กล่องไอคอนโน้ตแทน (ขนาดเท่ารูปปก แถวไม่กระโดด)
    if (!item.thumb) {
      const blank = el('span', 'thumb thumb-blank');
      blank.append(icon('note'));
      row.querySelector('.thumb').replaceWith(blank);
    }
    const add = addButton(item);
    // onAdd คืน true/false (หรือ promise) · เพลงที่ต้องค้นหาคลิปก่อนใช้เวลา → ปิดปุ่มไว้ระหว่างรอ กันกดซ้ำ
    add.addEventListener('click', async () => {
      add.disabled = true;
      add.setAttribute('aria-busy', 'true');
      const ok = await onAdd(item);
      add.removeAttribute('aria-busy');
      if (ok === false) add.disabled = false;
      else markAdded(add);
    });
    row.append(add);
    ol.append(row);
  }
  li.append(head, ol);
  return li;
}

// ปุ่มคุมโหมด "แนวเดียวกัน" ในแถวคิว (Man 12-04)
// ต่อแนว: มีเฉพาะตอนเปิดโหมดแนวเดียวกัน · ไม่เอาแนวนี้: เฉพาะเพลงที่ระบบเติม ที่ยังไม่เล่นผ่านไป
function steerButtons(item, { room, index, currentIndex, onSeed, onDislike }) {
  const buttons = [];
  if (room.whenEmpty === 'similar' && !item.blocked) {
    const pinned = room.seedId === item.id;
    const seed = iconButton('target', pinned ? `เลิกต่อแนวจาก ${item.title}` : `ต่อแนวจาก ${item.title}`, 'icon-btn seed-btn');
    seed.setAttribute('aria-pressed', String(pinned));
    seed.title = pinned ? 'กำลังต่อแนวจากเพลงนี้ (กดอีกครั้งเพื่อเลิก)' : 'ต่อแนวจากเพลงนี้';
    seed.addEventListener('click', () => onSeed(pinned ? null : item.id));
    buttons.push(seed);
  }
  if (item.auto && index >= currentIndex) {
    const artist = artistName(item);
    const ban = iconButton('ban', `ไม่เอาแนว ${artist}`, 'icon-btn ban-btn');
    ban.title = `ไม่เอาแนวนี้ (ไม่เติมเพลงของ ${artist} อีก)`;
    ban.addEventListener('click', () => onDislike(item.id));
    buttons.push(ban);
  }
  return buttons;
}

const artistName = (item) => String(item.channel ?? '').replace(/\s*-\s*Topic$/i, '').trim() || 'ศิลปินนี้';

export function renderQueue(room, { onJump, onRemove, onSeed, onDislike, suggest }) {
  const list = $('queue');
  list.replaceChildren();
  if (room.queue.length === 0) {
    const empty = el('li', 'empty');
    empty.append(el('strong', '', 'คิวยังว่าง'), el('span', '', 'ค้นเพลงด้านบนแล้วกด +'));
    list.append(empty);
  }
  const currentIndex = room.queue.findIndex((q) => q.id === room.currentId);
  const playedRows = [];
  for (const [index, item] of room.queue.entries()) {
    const { row, meta } = songRow(item, queueSub(item));
    if (index < currentIndex) playedRows.push(row);
    row.dataset.id = item.id;
    const handle = iconButton('grip', `ย้าย ${item.title} (ลาก หรือกดลูกศรขึ้น/ลง)`, 'icon-btn drag-handle');
    row.prepend(handle);
    const isCurrent = item.id === room.currentId;
    row.classList.toggle('is-current', isCurrent);
    row.classList.toggle('is-playing', isCurrent && room.isPlaying);
    row.classList.toggle('is-blocked', Boolean(item.blocked));
    row.classList.toggle('is-auto', Boolean(item.auto));
    row.classList.toggle('is-new', !firstQueueRender && !seenIds.has(item.id));
    seenIds.add(item.id);
    if (item.auto) meta.querySelector('.song-sub').prepend(icon('spark', 'icon icon-inline'));
    // แบบ Spotify Jam: วงกลมสีของคนที่เพิ่มเพลง ให้เห็นทันทีว่าเพลงไหนของใคร โดยไม่ต้องอ่านชื่อ
    else if (item.addedBy && !item.blocked) meta.querySelector('.song-sub').prepend(avatar(item.addedBy));
    if (!item.blocked && !isCurrent) {
      row.classList.add('is-clickable');
      meta.setAttribute('role', 'button');
      meta.tabIndex = 0;
      meta.setAttribute('aria-label', `เล่น ${item.title}`);
      meta.addEventListener('click', () => onJump(item.id));
      meta.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && onJump(item.id));
    }
    const remove = iconButton('x', `เอา ${item.title} ออกจากคิว`, 'icon-btn remove');
    remove.addEventListener('click', () => onRemove(item.id));
    const actions = el('span', 'row-actions');
    actions.append(...steerButtons(item, { room, index, currentIndex, onSeed, onDislike }), remove);
    // ป้ายข้อความแทนเส้นขอบ เพราะแถวที่กำลังเล่นใช้เส้นขอบซ้ายอยู่แล้ว
    if (room.seedId === item.id) meta.querySelector('.song-sub').prepend(el('span', 'seed-chip', 'ต้นแนว'));
    row.append(actions);
    list.append(row);
  }
  if (playedRows.length) list.prepend(playedToggle(playedRows));
  if (suggest?.items.length) list.append(suggestBlock(suggest));
  firstQueueRender = false;
  const playable = room.queue.filter((q) => !q.blocked).length;
  $('queue-count').textContent = room.queue.length ? `${playable} เพลง` : '';
}

export function renderMode(mode) {
  for (const btn of document.querySelectorAll('.segmented [data-mode]')) {
    btn.setAttribute('aria-checked', String(btn.dataset.mode === mode));
  }
}

// ---------- กำลังเล่น ----------
export function renderNowPlaying(room) {
  const item = currentItem(room);
  $('now-eyebrow').textContent = !item ? 'ยังไม่มีเพลง' : room.isPlaying ? 'กำลังเล่น' : 'หยุดไว้';
  // เขียนเฉพาะตอนเพลงเปลี่ยน ไม่งั้นชื่อที่กดให้วิ่งอยู่จะหยุดกลางคันทุกครั้งที่ห้องส่งสถานะมา
  const title = item ? displayTitle(item.title) : 'ห้องยังเงียบอยู่';
  if ($('now-title').textContent !== title) $('now-title').textContent = title;
  $('now-title').title = item ? item.title : ''; // ชื่อเต็มยังดูได้ตอนชี้
  $('now-sub').textContent = item ? queueSub(item) : 'ค้นเพลงแล้วกด + เพื่อเริ่ม';
  $('screen-empty').hidden = Boolean(item);
  $('btn-play').setAttribute('aria-label', room.isPlaying ? 'หยุดชั่วคราว' : 'เล่น');
  document.body.classList.toggle('is-playing', room.isPlaying);
  // ห้องว่าง: CSS ลดปุ่มเล่นลง แล้วชูช่องค้น + ปุ่ม "ค้นเพลงแรก" แทน
  document.body.classList.toggle('is-empty', !item);
  // mini-player บนมือถือใช้ข้อมูลชุดเดียวกับการ์ด จะได้ไม่ต้องฟัง event ห้องซ้ำอีกที่
  $('mini-title').textContent = item ? displayTitle(item.title) : 'ห้องยังเงียบอยู่';
  $('mini-sub').textContent = item ? queueSub(item) : 'ค้นเพลงแล้วกด +';
  if (item?.thumb) $('mini-thumb').src = item.thumb;
  $('mini-thumb').hidden = !item?.thumb;
}

export function renderProgress(room, duration, now, isDragging) {
  const pos = currentItem(room) ? Math.min(expectedPosition(room, now), duration || Infinity) : 0;
  const pct = duration > 0 ? pos / duration : 0;
  $('t-now').textContent = formatTime(pos);
  // เวลาที่เหลือแบบ -2:36 ตามแบบการ์ดที่ Man ส่งมา (11-29) · ยังไม่รู้ความยาว = 0:00
  $('t-total').textContent = duration > 0 ? `-${formatTime(duration - pos)}` : '0:00';
  const seek = $('seek');
  if (!isDragging) seek.value = String(Math.round(pct * 1000));
  seek.style.setProperty('--pct', `${(Number(seek.value) / 10).toFixed(1)}%`);
}

// ---------- คนในห้อง ----------

// ตัดตาม "ตัวอักษรที่ตาเห็น" (grapheme) ไม่ใช่ code point — กันสระ/วรรณยุกต์ไทยหลุดจากพยัญชนะ
const graphemes = (text) => Array.from(new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(text), (s) => s.segment);
const SHORT_NAME_LEN = 8;
const NAMES_IN_BAR = 2;

function shortName(name) {
  const g = graphemes(name);
  return g.length > SHORT_NAME_LEN ? `${g.slice(0, SHORT_NAME_LEN).join('')}…` : name;
}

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

// แถบบน: วงกลม + ชื่อย่อ 2 คนแรก "+N" · กดแล้ว popover แสดงชื่อเต็มทุกคน
export function renderUsers(users, myName = '') {
  setRoomLooks(users); // แจกสัตว์/สีไม่ให้ซ้ำในห้องก่อนวาดทุกครั้งที่รายชื่อเปลี่ยน
  repaintPeople();
  const avatars = $('avatars');
  avatars.replaceChildren(...users.slice(0, AVATAR_LIMIT).map((name) => avatar(name)));
  if (users.length > AVATAR_LIMIT) avatars.append(el('span', 'avatar avatar-more', `+${users.length - AVATAR_LIMIT}`));

  const shown = users.slice(0, NAMES_IN_BAR).map(shortName).join(', ');
  const rest = users.length - NAMES_IN_BAR;
  $('people-names').textContent = rest > 0 ? `${shown} +${rest}` : shown;
  $('people-btn').setAttribute('aria-label', `ฟังอยู่ ${users.length} คน — กดดูรายชื่อ`);

  $('people-count').textContent = `ฟังอยู่ ${users.length} คน`;
  let markedMe = false; // ชื่อซ้ำกันได้ → มาร์ค "(คุณ)" แค่คนแรกที่ชื่อตรง
  $('people-list').replaceChildren(
    ...users.map((name) => {
      const li = el('li', 'person');
      li.append(avatar(name), el('span', 'person-name', name));
      if (!markedMe && name === myName) {
        markedMe = true;
        li.append(el('span', 'person-me', '(คุณ)'));
      }
      return li;
    }),
  );
}

export function setPeoplePopover(open) {
  $('people-pop').hidden = !open;
  $('people-btn').setAttribute('aria-expanded', String(open));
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

// face = ชื่อคน → ใส่รูปโปรไฟล์แทนไอคอน
export function toast(text, iconName = null, face = null) {
  const list = $('toasts');
  const item = el('li', 'toast');
  if (face) {
    const pic = avatar(face);
    pic.setAttribute('aria-hidden', 'true');
    item.append(pic);
  } else if (iconName) item.append(icon(iconName));
  item.append(el('span', '', text));
  list.append(item);
  while (list.children.length > MAX_TOASTS) list.firstElementChild.remove();
  setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), TOAST_EXIT_MS);
  }, TOAST_MS);
}

// ---------- หน้าเข้าห้อง ----------
export function setGateLink(text, isError) {
  $('gate-link').textContent = text;
  $('gate-link').classList.toggle('is-error', isError);
}

export function renderLobby(rooms, onPick) {
  const list = $('lobby');
  list.replaceChildren();
  $('lobby-empty').hidden = rooms.length > 0;
  for (const room of rooms) {
    const btn = el('button', 'lobby-room');
    btn.type = 'button';
    const meta = el('span', 'lobby-meta');
    meta.append(el('span', 'lobby-name', room.id), el('span', 'lobby-sub', room.nowPlaying ? `♪ ${room.nowPlaying}` : 'ยังไม่มีเพลง'));
    btn.append(meta, el('span', 'lobby-count', `${room.listeners} คน`));
    btn.addEventListener('click', () => onPick(room.id));
    const li = el('li');
    li.append(btn);
    list.append(li);
  }
}

// ---------- โหมดฟังตาม host ----------
// ระหว่างมี host ปุ่มคุมเพลงในเว็บใช้ไม่ได้ (รวมของ host เอง — host คุมจาก YouTube Music)
// server ก็เมินคำสั่งพวกนี้อยู่แล้ว ปิดปุ่มไว้แค่ให้คนเห็นว่าทำไมกดไม่ได้
const HOST_LOCKED_SELECTORS = '#btn-play, #btn-prev, #btn-next, #seek, #search-input, .search-go, #game-play, .segmented [data-mode]';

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
