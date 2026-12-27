// หน้าศิลปิน: เพลงทั้งหมดของคนนั้น · server จำผลไว้ทั้งวัน ฝั่งเว็บจำไว้ตลอดที่เปิดหน้า กดเข้าออกจึงไม่ถามซ้ำ
import { artAt, learnArt, NO_REFERRER } from './cover.js';
import { icon } from './icons.js';
import { el, iconButton, songList } from './ui.js';

const PHOTO_SIDE = 210;
const SKELETON_ROWS = 6;

/** on = { load(item) → { name, photo, songs }, add(song, img), play(songs), shuffle(songs), back(), isSolo() } */
export function createArtistPage(on) {
  const page = document.getElementById('page-artist');
  const known = new Map();
  let turn = 0;

  function button(className, iconName, label, action) {
    const btn = el('button', className);
    btn.type = 'button';
    btn.append(icon(iconName), label);
    btn.addEventListener('click', action);
    return btn;
  }

  function head(name, photo, note, songs) {
    const back = iconButton('chevron-left', 'กลับหน้าเดิม', 'icon-btn artist-back');
    back.addEventListener('click', on.back);
    const face = el('div', 'lib-cover artist-photo');
    if (photo) {
      const img = el('img');
      img.onerror = () => face.replaceChildren(icon('user'));
      Object.assign(img, { referrerPolicy: NO_REFERRER, src: `${artAt(photo, PHOTO_SIDE)}-p`, alt: '' });
      face.append(img);
    } else face.append(icon('user'));
    const about = el('div', 'lib-about');
    about.append(el('h1', '', name), el('p', 'lib-count', note));
    if (songs.length) {
      const go = el('div', 'lib-go');
      const solo = on.isSolo();
      go.append(button('btn-primary', solo ? 'play' : 'plus', solo ? 'เล่นทั้งหมด' : 'เพิ่มเข้าคิว', () => on.play(songs)));
      if (solo) go.append(button('btn-ghost', 'shuffle', 'สุ่ม', () => on.shuffle(songs)));
      about.append(go);
    }
    const top = el('div', 'lib-top');
    top.append(face, about);
    return [back, top];
  }

  function draw({ name, photo, songs, ranked }) {
    learnArt(songs);
    page.replaceChildren(...head(name, photo, ranked ? `${songs.length} เพลง เรียงตามยอดฟัง` : `${songs.length} เพลง`, songs), songList(songs, on.add));
  }

  function waiting(name) {
    const list = el('ul', 'list');
    for (let i = 0; i < SKELETON_ROWS; i += 1) list.append(el('li', 'song is-skeleton'));
    list.setAttribute('aria-busy', 'true');
    page.replaceChildren(...head(name, null, 'กำลังโหลดเพลง…', []), list);
  }

  function failed(item, name, message) {
    const box = el('div', 'empty');
    box.append(el('strong', '', message), button('btn-ghost', 'search', 'ลองอีกครั้ง', () => show(item, name)));
    page.replaceChildren(...head(name, null, '', []), box);
  }

  async function show(item, name) {
    const mine = (turn += 1);
    page.scrollTop = 0;
    if (known.has(name)) return draw(known.get(name));
    waiting(name);
    try {
      const found = await on.load({ videoId: item.videoId, name });
      known.set(name, found);
      if (mine === turn) draw(found); // กดศิลปินอื่นไปแล้วระหว่างรอ
    } catch (err) {
      if (mine === turn) failed(item, name, err.message);
    }
  }

  return { show };
}
