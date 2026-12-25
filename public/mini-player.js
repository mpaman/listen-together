// หน้าต่างเพลงลอย: แถบเล็กที่อยู่บนโปรแกรมอื่นตลอด กดแว่นขยายแล้วยืดเป็นช่องค้นหากับคิว (Man เลือกแบบ A 2026-12-25)
// เป็นรีโมตของหน้าเว็บเท่านั้น ตัวเล่น YouTube ไม่ถูกย้ายมา เพราะย้ายกรอบแล้วเพลงโหลดใหม่ตั้งแต่ต้น
// Chrome บังคับสองอย่าง: เปิดและยืดหดได้เฉพาะตอนผู้ใช้กด · ปิดหน้าเว็บหลักแล้วหน้าต่างนี้ปิดตาม
// เปิดแล้วแอปใหญ่หลบไปเอง ดู mini-hide.js
import { setCover } from './cover.js';
import { createCoverColor } from './cover-color.js';
import { icon } from './icons.js';
import { BAR_HEIGHT, BAR_WIDTH, createPlayNow, isTall, outerSize, upNext } from './mini-core.js';
import { createAppHider } from './mini-hide.js';
import { formatTime, lengthCell } from './song-length.js';
import { songArtist, songName } from './song-name.js';
import { currentItem } from './sync.js';
import { el } from './ui.js';

const COVER_SIDE = 50;
const ART_SIDE = 44;
const SEARCH_WAIT_MS = 500; // ค้นเองหลังหยุดพิมพ์ ไม่ยิงทุกตัวอักษร
const SEARCH_MIN = 2;
const TICK_MS = 1600; // เครื่องหมายถูกขึ้นแล้วหายเอง
const FONT_LINKS = 'link[href*="fonts.googleapis.com/css"]';
const CSS_FILE = '/mini-player.css';

function key(name, label, onClick, className = '') {
  const button = el('button', `mini-key ${className}`.trim());
  button.type = 'button';
  button.append(icon(name));
  button.addEventListener('click', onClick);
  setLabel(button, label);
  return button;
}
function setLabel(button, label) {
  button.title = label;
  button.setAttribute('aria-label', label);
}

function textKey(name, label, onClick) {
  const button = el('button', 'mini-text-key');
  button.type = 'button';
  button.append(icon(name), el('span', '', label));
  button.addEventListener('click', onClick);
  return button;
}

function songRow(item, { label, onPick, onPlay }) {
  const row = el('li', 'mini-row');
  const pick = el('button', 'mini-pick');
  pick.type = 'button';
  pick.title = item.title;
  pick.setAttribute('aria-label', `${label} ${songName(item)}`);
  const text = el('span', 'mini-words');
  text.append(el('span', 'mini-line mini-name', songName(item)), el('span', 'mini-line mini-by', songArtist(item)));
  pick.append(text);
  pick.addEventListener('click', () => onPick(row));
  const art = el(onPlay ? 'button' : 'span', 'mini-art');
  const img = el('img');
  img.alt = '';
  art.append(setCover(img, item.videoId, ART_SIDE));
  const end = el('span', 'mini-end');
  end.append(lengthCell(item));
  if (onPlay) {
    art.type = 'button';
    art.append(icon('play'));
    art.addEventListener('click', onPlay);
    setLabel(art, `เล่น ${songName(item)} เลย`);
    end.append(icon('plus', 'icon mini-plus'), icon('check', 'icon mini-tick'));
  }
  row.append(pick, art, end);
  return row;
}

/** ช่องค้นหากับคิวอยู่ที่เดียวกัน: ยังไม่พิมพ์เห็นคิว พิมพ์แล้วเห็นผลค้นหา */
function createSheet({ on, playNow, foot }) {
  const root = el('section', 'mini-sheet');
  const form = el('form', 'mini-find');
  const input = el('input');
  Object.assign(input, { type: 'search', placeholder: 'ค้นหาเพลงหรือวางลิงก์', autocomplete: 'off', spellcheck: false, maxLength: 300 });
  input.setAttribute('aria-label', 'ค้นหาเพลง');
  const clear = key('x', 'ล้างคำค้น', () => { reset(); input.focus(); });
  const head = el('p', 'mini-head');
  head.setAttribute('role', 'status');
  const rows = el('ul', 'mini-rows');
  form.append(icon('search'), input, clear);
  root.append(form, head, rows, foot);
  let timer = 0;
  let asked = 0; // คำตอบที่มาช้ากว่าการค้นครั้งถัดไป ต้องไม่ทับของใหม่
  let shownQueue = null;

  const say = (text) => (head.textContent = text);
  const none = (text) => rows.replaceChildren(el('li', 'mini-none', text));

  function drawQueue(room) {
    const next = upNext(room);
    const sign = next.map((q) => q.id).join();
    if (sign === shownQueue) return; // คิวเดิมไม่วาดใหม่ ไม่งั้นแถวที่กำลังชี้อยู่หลุด
    shownQueue = sign;
    say(next.length ? `ต่อไป ${next.length} เพลง` : 'ต่อไป');
    if (next.length) rows.replaceChildren(...next.map((q) => songRow(q, { label: 'ข้ามไปเพลง', onPick: () => on.send({ type: 'jump', id: q.id }) })));
    else none('ยังไม่มีเพลงรอ ค้นหาเพลงเพิ่มได้เลย');
  }

  function pickResult(row, item) {
    const problem = on.add(item);
    say(problem || `เพิ่ม ${songName(item)} เข้าคิวแล้ว`);
    if (problem) return;
    row.classList.add('is-added');
    setTimeout(() => row.classList.remove('is-added'), TICK_MS);
  }

  async function search() {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) return;
    const turn = (asked += 1);
    shownQueue = null;
    say('กำลังค้น…');
    try {
      const { items, note } = await on.search(q);
      if (turn !== asked) return;
      say(note || 'กดเพลงเพื่อเข้าคิว');
      if (items.length) rows.replaceChildren(...items.map((item) => songRow(item, { label: 'เพิ่มเข้าคิว', onPick: (row) => pickResult(row, item), onPlay: () => playNow(item) })));
      else none(`ไม่เจอ “${q}”`);
      rows.scrollTop = 0;
    } catch (err) {
      if (turn !== asked) return;
      say('');
      none(err.message);
    }
  }

  function reset() {
    clearTimeout(timer);
    asked += 1;
    input.value = '';
    clear.hidden = true;
    shownQueue = null;
    drawQueue(on.room());
    rows.scrollTop = 0;
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    clear.hidden = !input.value;
    if (!input.value.trim()) return reset();
    if (input.value.trim().length >= SEARCH_MIN) timer = setTimeout(search, SEARCH_WAIT_MS);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    search();
  });
  clear.hidden = true;
  return {
    root,
    say,
    focus: () => input.focus(),
    /** คืน true ถ้ามีคำค้นให้ล้าง */
    clear() {
      const had = Boolean(input.value);
      if (had) reset();
      return had;
    },
    draw: (room) => !input.value.trim() && drawQueue(room),
    stop: () => { clearTimeout(timer); asked += 1; },
  };
}

function createSeek(send) {
  const root = el('div', 'mini-seek');
  const range = el('input');
  Object.assign(range, { type: 'range', min: 0, max: 1, step: 1, value: 0 });
  range.setAttribute('aria-label', 'ตำแหน่งเพลง');
  root.append(el('i'), range);
  let isDragging = false;
  let length = 0;
  const paint = (sec) => {
    root.style.setProperty('--pct', `${length > 0 ? Math.min(100, (sec / length) * 100) : 0}%`);
    range.title = `${formatTime(sec)} / ${formatTime(length)}`;
    range.setAttribute('aria-valuetext', range.title);
  };
  range.addEventListener('input', () => { isDragging = true; paint(Number(range.value)); });
  range.addEventListener('change', () => {
    isDragging = false;
    if (length > 0) send({ type: 'seek', position: Number(range.value) });
  });
  return {
    root,
    lock: (isLocked) => (range.disabled = isLocked),
    show(position, duration) {
      if (isDragging) return;
      length = duration;
      range.max = String(Math.max(1, Math.floor(duration)));
      range.value = String(position);
      paint(position);
    },
  };
}

/** หน้าตาในหน้าต่างลอยหนึ่งครั้งที่เปิด · resize(isOpen) = ขอให้หน้าต่างยืดหรือหด */
function createView({ on, playNow, resize, app }) {
  const root = el('main', 'mini');
  const cover = el('img');
  cover.alt = '';
  const back = el('button', 'mini-cover');
  back.type = 'button';
  back.append(cover, icon('expand'));
  back.addEventListener('click', app.show);
  setLabel(back, 'เปิดแอปเต็ม');
  const name = el('div', 'mini-line mini-name');
  const by = el('div', 'mini-line mini-by');
  const words = el('div', 'mini-words');
  words.append(name, by);
  const prev = key('prev', 'เพลงก่อนหน้า', () => on.send({ type: 'prev' }));
  const play = key('play', 'เล่น', () => on.send({ type: on.room()?.isPlaying ? 'pause' : 'play' }), 'mini-main');
  const next = key('next', 'เพลงถัดไป', () => on.send({ type: 'next' }));
  const find = key('search', 'ค้นหาและคิวเพลง', () => toggle(!isOpen));
  const keys = el('div', 'mini-keys');
  // แถบหัวของหน้าต่างลอยเป็นของ Chrome ใส่ปุ่มย่อเองไม่ได้ จึงอยู่ในแถบแทน
  const minimize = key('minus', 'ย่อลงทาสก์บาร์ เพลงเล่นต่อ', async () => {
    if (await app.hideAll()) return;
    by.textContent = 'ย่อไม่ได้ กดย่อที่แอปใหญ่แทน';
    minimize.hidden = !app.canHideAll();
  });
  minimize.hidden = !app.canHideAll();
  keys.append(prev, play, next, find, minimize);
  const seek = createSeek(on.send);
  const bar = el('div', 'mini-bar');
  bar.append(back, words, keys, seek.root);
  const foot = el('div', 'mini-foot');
  foot.append(textKey('expand', 'เปิดแอปเต็ม', app.show));
  const sheet = createSheet({ on, playNow, foot });
  root.append(bar, sheet.root);
  const tint = createCoverColor(root);
  let isOpen = false;
  let isOnline = true;

  function setOpen(value) {
    isOpen = value;
    sheet.root.hidden = !value;
    find.setAttribute('aria-expanded', String(value));
    if (value) sheet.draw(on.room());
  }
  function toggle(value) {
    if (!resize(value)) return; // ยืดหดไม่ได้ก็คงหน้าเดิม ไม่ปล่อยให้เหลือที่ว่างเปล่า
    setOpen(value);
    if (value) sheet.focus();
    else find.focus();
  }
  function onKey(e) {
    if (e.key !== 'Escape' || !isOpen) return;
    e.preventDefault();
    if (!sheet.clear()) toggle(false);
  }

  function update(room) {
    const item = currentItem(room);
    const title = item ? songName(item) : 'ยังไม่มีเพลง';
    name.textContent = title;
    words.title = item?.title ?? '';
    by.textContent = !isOnline ? 'หลุดการเชื่อมต่อ…' : item ? songArtist(item) : 'กดแว่นขยายเพื่อค้นเพลง';
    back.hidden = !item;
    if (item && cover.dataset.video !== item.videoId) {
      cover.dataset.video = item.videoId;
      setCover(cover, item.videoId, COVER_SIDE);
    }
    tint(item?.videoId ?? null);
    const isPlaying = Boolean(room?.isPlaying);
    play.replaceChildren(icon(isPlaying ? 'pause' : 'play'));
    setLabel(play, isPlaying ? 'หยุด' : 'เล่น');
    const isLocked = Boolean(room?.host) || !item; // มี host คุมเพลง server ไม่รับคำสั่งจากปุ่มพวกนี้
    for (const button of [prev, play, next]) button.disabled = isLocked;
    seek.lock(isLocked);
    if (isOpen) sheet.draw(room);
  }

  setOpen(false);
  return {
    root,
    onKey,
    setOpen,
    update,
    progress: seek.show,
    setOnline(value) {
      isOnline = value;
      update(on.room());
    },
    stop: sheet.stop,
  };
}

function loadStyles(doc) {
  const fonts = [...document.querySelectorAll(FONT_LINKS)].map((link) => link.href);
  const links = [...fonts, CSS_FILE].map((href) => {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(href, location.href).href;
    doc.head.append(link);
    return link;
  });
  // รอแค่ไฟล์ของเราเอง ฟอนต์มาช้าก็ใช้ฟอนต์เครื่องไปก่อน
  return new Promise((done) => {
    links.at(-1).addEventListener('load', done, { once: true });
    links.at(-1).addEventListener('error', done, { once: true });
  });
}

/**
 * button = ปุ่มเปิดในแถบเล่น (โผล่เฉพาะเบราว์เซอร์ที่ทำได้)
 * on = { room(), send(action), add(item) → เหตุผลที่เพิ่มไม่ได้ หรือค่าว่าง, search(q) → { items, note }, fail(text) }
 */
export function createMiniPlayer({ button, on }) {
  const api = window.documentPictureInPicture;
  if (!api) return { update() {}, progress() {}, setOnline() {} };
  button.hidden = false;
  let view = null;
  let isOnline = true;
  const hider = createAppHider({ onReturn: () => api.window?.close() });
  const playing = createPlayNow(on.send);
  const playNow = ({ videoId, title, channel, sec }) => playing.ask({ videoId, title, channel, sec }, on.room());
  const mark = (isOn) => {
    button.setAttribute('aria-pressed', String(isOn));
    setLabel(button, isOn ? 'ปิดหน้าต่างลอย' : 'เปิดหน้าต่างลอย');
  };

  async function open() {
    hider.begin();
    const win = await api.requestWindow({ width: BAR_WIDTH, height: BAR_HEIGHT });
    const doc = win.document;
    const root = document.documentElement;
    const syncTheme = () => (doc.documentElement.dataset.theme = root.dataset.theme);
    const themeWatch = new MutationObserver(syncTheme);
    themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    syncTheme();
    doc.documentElement.lang = 'th';
    doc.title = document.title;
    mark(true);
    const mine = createView({
      on,
      playNow,
      app: {
        canHideAll: hider.canHideAll,
        async show() {
          await hider.show();
          win.close();
        },
        async hideAll() {
          const isHidden = await hider.hideAll();
          if (isHidden) win.close();
          return isHidden;
        },
      },
      resize(isOpen) {
        try {
          win.resizeTo(...outerSize(win, isOpen));
          return true;
        } catch {
          return false; // Chrome ไม่ถือว่าเพิ่งกด (ปุ่ม Esc อย่างเดียวไม่นับ): ผู้ใช้ยังกดแว่นขยายหรือลากขอบได้
        }
      },
    });
    view = mine;
    win.addEventListener('pagehide', () => {
      themeWatch.disconnect();
      hider.miniClosed();
      mine.stop();
      if (view === mine) {
        view = null;
        mark(false);
      }
    });
    await loadStyles(doc);
    doc.body.append(document.querySelector('.sprite').cloneNode(true), mine.root);
    // Chrome จำขนาดล่าสุดได้ และผู้ใช้ลากขอบเองได้ จึงดูจากความสูงจริงเสมอ
    const fit = () => mine.setOpen(isTall(win.innerHeight));
    win.addEventListener('resize', fit);
    doc.addEventListener('keydown', mine.onKey); // ดักทั้งหน้าต่าง เพราะแถวที่กดแล้วถูกวาดใหม่ โฟกัสจะหลุดไปที่ body
    fit();
    mine.setOnline(isOnline);
    await hider.hide(win);
  }

  mark(false);
  button.addEventListener('click', () => {
    if (api.window) return api.window.close();
    return open().catch((err) => {
      console.error('[mini]', err);
      hider.show(); // แอปอาจย่อไปแล้วทั้งที่แถบเล็กไม่ขึ้น
      on.fail('เปิดหน้าต่างลอยไม่ได้ ลองกดอีกครั้ง');
    });
  });
  return {
    update(room) {
      playing.onRoom(room);
      view?.update(room);
    },
    progress: (position, duration) => view?.progress(position, duration),
    setOnline(value) {
      isOnline = value;
      view?.setOnline(value);
    },
  };
}
