// หน้าแรก: เพลงที่ฟังค้าง ฟังล่าสุด และเพลงแนะนำ จากของที่มีอยู่แล้วในเครื่อง ไม่ขอ server เพิ่มนอกจากชาร์ต
import { fadeSides } from './shell.js';
import { addButton, artistName, coverOf, displayTitle, el, iconButton } from './ui.js';

const SHELF = 12;
const LIKED_ROWS = 6;
const TERMS = ['เพลงไทยฮิต', 'อินดี้ไทย', 'เพลงรักเก่า ๆ', 'สากลฟังสบาย', 'K-POP', 'ลูกทุ่งใหม่'];

const unique = (songs) => [...new Map(songs.filter((song) => song?.videoId).map((song) => [song.videoId, song])).values()];

/** เพลงที่ฟังบ่อยสุด โดยไม่ซ้ำกับที่กำลังเล่น */
export function mostPlayed(history, skipId) {
  return history.filter((song) => song.videoId !== skipId && song.plays > 1).reduce((a, b) => (b.plays > (a?.plays ?? 1) ? b : a), null);
}

/**
 * ask = { library() → คลังหรือ null, current(), next() → เพลงแนะนำ, chart() → เพลงชาร์ต }
 * on = { play(song), add(song, img), open(), search(term), liked() }
 */
export function createHome({ ask, on }) {
  const page = document.getElementById('page-home');
  let drawn = '';

  function cover(song) {
    const img = el('img', 'tile-cover');
    Object.assign(img, { src: coverOf(song.videoId), alt: '', loading: 'lazy', width: 160, height: 160 });
    return img;
  }

  function plus(song, img) {
    const add = addButton(song);
    add.addEventListener('click', () => on.add(song, img));
    return add;
  }

  function tile(song) {
    const box = el('li', 'tile');
    const btn = el('button', 'tile-main');
    btn.type = 'button';
    const img = cover(song);
    btn.append(img, el('span', 'tile-title', displayTitle(song.title)), el('span', 'tile-sub', artistName(song)));
    btn.addEventListener('click', () => on.play(song));
    box.append(btn, plus(song, img));
    return box;
  }

  function shelf(title, songs) {
    if (!songs.length) return null;
    const section = el('section', 'shelf');
    const head = el('div', 'shelf-head');
    const line = el('ul', 'shelf-line');
    const by = (dir) => () => line.scrollBy({ left: dir * line.clientWidth * 0.8, behavior: 'smooth' });
    const left = iconButton('chevron-left', `เลื่อน ${title} ไปซ้าย`, 'icon-btn');
    const right = iconButton('chevron-right', `เลื่อน ${title} ไปขวา`, 'icon-btn');
    left.addEventListener('click', by(-1));
    right.addEventListener('click', by(1));
    head.append(el('h2', '', title), left, right);
    line.append(...songs.slice(0, SHELF).map(tile));
    fadeSides(line);
    section.append(head, line);
    return section;
  }

  function leadCard(label, song, action) {
    const btn = el('button', 'lead-card');
    btn.type = 'button';
    btn.append(el('span', 'lead-label', label), el('strong', '', displayTitle(song.title)), el('span', 'tile-sub', artistName(song)), cover(song));
    btn.addEventListener('click', action);
    return btn;
  }

  function lead(current, often, fresh) {
    const cards = [
      current && leadCard('กำลังเล่น', current, on.open),
      often && leadCard('ฟังบ่อยช่วงนี้', often, () => on.play(often)),
      fresh && leadCard('แนวที่คุณน่าจะชอบ', fresh, () => on.play(fresh)),
    ].filter(Boolean);
    if (!cards.length) return null;
    const box = el('div', 'lead');
    box.append(...cards);
    return box;
  }

  function likedRows(songs) {
    if (!songs.length) return null;
    const section = el('section', 'shelf');
    const head = el('div', 'shelf-head');
    const all = el('button', 'text-btn', 'ดูทั้งหมด');
    all.type = 'button';
    all.addEventListener('click', on.liked);
    head.append(el('h2', '', 'ถูกใจ'), all);
    const list = el('ul', 'liked-rows');
    for (const song of songs.slice(0, LIKED_ROWS)) {
      const row = el('li', 'liked-row');
      const btn = el('button', 'tile-main');
      btn.type = 'button';
      const img = cover(song);
      const text = el('span', 'liked-text');
      text.append(el('span', 'tile-title', displayTitle(song.title)), el('span', 'tile-sub', artistName(song)));
      btn.append(img, text);
      btn.addEventListener('click', () => on.play(song));
      row.append(btn, plus(song, img));
      list.append(row);
    }
    section.append(head, list);
    return section;
  }

  // ยังไม่มีอะไรให้แนะนำ (เปิดครั้งแรก) → ให้เริ่มจากคำค้น ไม่ปล่อยหน้าโล่ง
  function starter() {
    const section = el('section', 'starter');
    section.append(el('p', 'starter-lead', 'เริ่มจากเพลงที่อยากฟังตอนนี้ แล้วเว็บจะต่อเพลงแนวเดียวกันให้เอง'));
    const terms = el('div', 'terms');
    for (const term of TERMS) {
      const btn = el('button', 'term', term);
      btn.type = 'button';
      btn.addEventListener('click', () => on.search(term));
      terms.append(btn);
    }
    section.append(terms);
    return section;
  }

  return {
    render() {
      const library = ask.library();
      const current = ask.current();
      const next = unique(ask.next());
      const history = library?.history ?? [];
      const liked = library?.liked ?? [];
      const chart = unique(ask.chart());
      const often = mostPlayed(history, current?.videoId);
      const fresh = next.find((song) => song.why === 'new') ?? next[0];
      const ids = (songs, n) => songs.slice(0, n).map((song) => song.videoId);
      // เหมือนเดิม = ไม่วาดซ้ำ ชั้นเพลงที่เลื่อนไว้จะได้ไม่เด้งกลับ
      const sig = JSON.stringify([current?.videoId, often?.videoId, ids(history, SHELF), ids(next, SHELF), ids(liked, LIKED_ROWS), ids(chart, SHELF)]);
      if (sig === drawn) return;
      drawn = sig;
      const nodes = [
        lead(current, often, fresh),
        shelf('ฟังล่าสุด', history),
        shelf(current ? 'แนะนำต่อจากเพลงนี้' : 'แนะนำ', next),
        shelf('กำลังนิยม', chart),
        likedRows(liked),
      ].filter(Boolean);
      page.replaceChildren(el('h1', '', 'หน้าแรก'), ...(history.length || next.length ? nodes : [...nodes, starter()]));
    },
  };
}
