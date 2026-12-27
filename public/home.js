// หน้าแรก (จัดแบบ Apple Music): เพลงที่ฟังค้าง ฟังล่าสุด และเพลงแนะนำ จากของที่มีอยู่แล้วในเครื่อง ไม่ขอ server เพิ่มนอกจากชาร์ต
import { heardOnly } from './heard.js';
import { coverImg } from './cover.js';
import { songName } from './song-name.js';
import { icon } from './icons.js';
import { artistLinks, el, iconButton, markRow, plainRow, titleNode } from './ui.js';

const SHELF = 50; // ชั้นเลื่อนข้าง ฟังล่าสุดครบทุกเพลงอยู่ในคลัง
const GRID_ROWS = 4;
const TERMS = ['เพลงไทยฮิต', 'อินดี้ไทย', 'เพลงรักเก่า ๆ', 'สากลฟังสบาย', 'K-POP', 'ลูกทุ่งใหม่'];

const unique = (songs) => [...new Map(songs.filter((song) => song?.videoId).map((song) => [song.videoId, song])).values()];

/** เพลงที่ฟังบ่อยสุด โดยไม่ซ้ำกับที่กำลังเล่น */
export function mostPlayed(history, skipId) {
  return history.filter((song) => song.videoId !== skipId && song.plays > 1).reduce((a, b) => (b.plays > (a?.plays ?? 1) ? b : a), null);
}

/**
 * ask = { library() → คลังหรือ null, current(), next() → เพลงแนะนำ, chart() → เพลงชาร์ต }
 * on = { add(song, img), menu(anchor, song), open(), search(term), liked(), history(), chart() }
 */
export function createHome({ ask, on }) {
  const page = document.getElementById('page-home');
  let drawn = '';

  const cover = (song, side) => coverImg(song.videoId, side, { className: 'tile-cover' });
  function byline(song) {
    const node = el('span', 'tile-sub');
    node.append(...artistLinks(song));
    return node;
  }

  // การ์ดปก: ชี้แล้วเห็นปุ่มเพิ่มเข้าคิวกับจุดสามจุดบนปก · แตะปกหรือชื่อก็คือเพิ่มเข้าคิว เพลงที่ฟังอยู่ไม่ถูกเปลี่ยน
  function tile(song) {
    const box = el('li', 'tile');
    const art = el('div', 'tile-art');
    const img = cover(song, 240);
    const add = () => on.add(song, img);
    const queue = iconButton('play', `เพิ่ม ${songName(song)} เข้าคิว`, 'tile-btn');
    const more = iconButton('more', `ตัวเลือกของ ${songName(song)}`, 'tile-btn is-more');
    more.setAttribute('aria-haspopup', 'menu');
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      on.menu(more, song);
    });
    art.append(img, queue, more);
    box.append(art, titleNode('tile-title', song), byline(song));
    box.addEventListener('click', add); // ปุ่มบนปกกับชื่ออยู่ในการ์ด การกดลอยมาถึงตรงนี้เอง
    return markRow(box, song);
  }

  // ลูกศรลอยอยู่สองข้างของชั้น โผล่เมื่อชี้ และหายเมื่อสุดทาง (แบบ Apple Music)
  function withArrows(line) {
    const box = el('div', 'shelf-box');
    const page = () => line.clientWidth - parseFloat(getComputedStyle(line).paddingLeft) - parseFloat(getComputedStyle(line).paddingRight);
    const arrows = [['left', 'ซ้าย', -1], ['right', 'ขวา', 1]].map(([side, label, dir]) => {
      const btn = iconButton(`slide-${side}`, `เลื่อนไป${label}`, `shelf-arrow is-${side}`);
      btn.addEventListener('click', () => line.scrollBy({ left: dir * page(), behavior: 'smooth' }));
      return btn;
    });
    const mark = () => {
      arrows[0].disabled = line.scrollLeft < 4;
      arrows[1].disabled = line.scrollLeft + line.clientWidth > line.scrollWidth - 4;
    };
    line.addEventListener('scroll', mark, { passive: true });
    new ResizeObserver(mark).observe(line);
    box.append(line, ...arrows);
    return box;
  }

  // หัวข้อที่มีหน้าของตัวเองกดเข้าไปดูทั้งหมดได้
  function section(title, line, more) {
    const node = el('section', 'shelf');
    if (title) {
      const h2 = el('h2');
      if (more) {
        const btn = el('button', 'shelf-more', title);
        btn.type = 'button';
        btn.append(icon('chevron-right'));
        btn.addEventListener('click', more);
        h2.append(btn);
      } else h2.textContent = title;
      node.append(h2);
    }
    node.append(withArrows(line));
    return node;
  }

  function tiles(title, songs, more) {
    if (!songs.length) return null;
    const line = el('ul', 'shelf-line is-tiles');
    line.append(...songs.slice(0, SHELF).map(tile));
    return section(title, line, more);
  }

  // แถวเพลงสี่แถวต่อคอลัมน์ เลื่อนไปทางขวาดูต่อ
  function rows(title, songs, more) {
    if (!songs.length) return null;
    const line = el('ul', 'shelf-line song-grid');
    line.style.setProperty('--rows', String(Math.min(GRID_ROWS, songs.length)));
    line.append(...songs.slice(0, SHELF).map((song) => plainRow(song, on)));
    return section(title, line, more);
  }

  // การ์ดบนสุดเป็นแนวนอน ปกจัตุรัสวางกลางบนพื้นเบลอของปกเอง จะได้ไม่ใหญ่และไม่ถูกตัด
  function leadCard(label, song, action) {
    const card = el('li', 'lead-card');
    const btn = el('button', 'lead-art');
    btn.type = 'button';
    btn.setAttribute('aria-label', `${label} ${songName(song)}`);
    const img = cover(song, 200);
    btn.append(coverImg(song.videoId, 44, { className: 'lead-back' }), img);
    card.append(el('span', 'lead-label', label), el('strong', '', songName(song)), byline(song), btn);
    card.addEventListener('click', () => action(img)); // ชื่อศิลปินกันการกดไว้เองแล้ว
    return card;
  }

  function lead(current, often, fresh) {
    const cards = [
      current && leadCard('กำลังเล่น', current, () => on.open()),
      often && leadCard('ฟังบ่อยช่วงนี้', often, (img) => on.add(often, img)),
      fresh && leadCard('แนวที่คุณน่าจะชอบ', fresh, (img) => on.add(fresh, img)),
    ].filter(Boolean);
    if (!cards.length) return null;
    const line = el('ul', 'shelf-line is-lead');
    line.append(...cards);
    return section('', line);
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
    /** ภาษาเปลี่ยน ต้องวาดใหม่แม้เพลงเดิม */
    reset() { drawn = ''; },
    render() {
      const library = ask.library();
      const current = ask.current();
      const next = unique(ask.next());
      const history = heardOnly(library?.history ?? []);
      const liked = library?.liked ?? [];
      const chart = unique(ask.chart());
      const often = mostPlayed(history, current?.videoId);
      const fresh = next.find((song) => song.why === 'new') ?? next[0];
      const ids = (songs, n) => songs.slice(0, n).map((song) => song.videoId);
      // เหมือนเดิม = ไม่วาดซ้ำ ชั้นเพลงที่เลื่อนไว้จะได้ไม่เด้งกลับ
      const sig = JSON.stringify([current?.videoId, often?.videoId, ids(history, SHELF), ids(next, SHELF), ids(liked, SHELF), ids(chart, SHELF)]);
      if (sig === drawn) return;
      drawn = sig;
      const nodes = [
        lead(current, often, fresh),
        rows(current ? 'แนะนำต่อจากเพลงนี้' : 'แนะนำ', next),
        tiles('ฟังล่าสุด', history, on.history),
        rows('กำลังนิยม', chart, on.chart),
        rows('ถูกใจ', liked, on.liked),
      ].filter(Boolean);
      page.replaceChildren(el('h1', '', 'หน้าแรก'), ...(history.length || next.length ? nodes : [...nodes, starter()]));
    },
  };
}
