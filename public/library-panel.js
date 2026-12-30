// หน้าตาของคลังเพลงในแผงขวา: แถบรายการ เพลงแต่ละแถว และเมนูจุดสามจุด
// ข้อมูลกับการบันทึกอยู่ที่ library.js ไฟล์นี้ขอผ่าน lib เท่านั้น
import { menuItem, openMenu, svgIcon } from './library-menu.js';
import { uniqueSongs } from './library-sync.js';
import { clockLabel, createLongList, dayLabel } from './long-list.js';
import { coverImg } from './cover.js';
import { durationText, monthStats } from './play-stats.js';
import { lengthCell } from './song-length.js';
import { dayOf } from './play-log.js';
import { songArtist } from './song-name.js';
import { t } from './i18n.js';
import { addButton, markAdded, markRow, titleNode } from './ui.js';

const $ = id => document.getElementById(id);
const ROOM_ADD_LIMIT = 50; // เพิ่มเข้าคิวห้องเพื่อนต่อครั้ง กันคิวของทุกคนโดนถม
const PLAY_LIMIT = 200; // คิวของเซิร์ฟเวอร์เก็บได้เท่านี้
// ปิดไว้ก่อน (Man 2026-12-27): ต้องไปขอไฟล์จาก Google เอง ยุ่งยากเกินไปสำหรับคนทั่วไป · เปิดกลับ = true
export const OUTSIDE_IMPORT_OPEN = false;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createLibraryPanel(lib) {
  let view = 'liked'; // 'liked' | 'history' | 'lists' (ยังไม่มีเพลย์ลิสต์) | { list: ชื่อเพลย์ลิสต์ }
  const longList = createLongList({ first: 15, step: 30, redraw: () => render() });
  const list = () => (typeof view === 'object' ? lib.data().lists.find(item => item.name === view.list) : null);

  function source() {
    if (view === 'liked') return lib.data().liked;
    if (view === 'history') return lib.plays();
    return list()?.items ?? [];
  }

  const isLists = () => view === 'lists' || typeof view === 'object';
  const title = () => {
    if (view === 'liked') return 'ถูกใจ';
    return view === 'history' ? 'ประวัติการฟัง' : list()?.name ?? 'เพลย์ลิสต์';
  };

  function shown(all = source()) {
    const query = $('lib-filter').value.trim().toLowerCase();
    return all.filter(song => `${song.title} ${song.channel}`.toLowerCase().includes(query));
  }

  function play(rows) {
    const items = uniqueSongs(rows); // ประวัติมีเพลงเดิมได้หลายวัน เข้าคิวครั้งเดียวพอ
    if (!items.length) return;
    if (!lib.isSolo()) return lib.enqueue(items.slice(0, ROOM_ADD_LIMIT));
    lib.send({ type: 'replace', queue: items.slice(0, PLAY_LIMIT), index: 0, playing: true });
  }

  function show(next) {
    const firstList = lib.data().lists[0];
    view = next === 'lists' && firstList ? { list: firstList.name } : next;
    longList.reset();
    $('lib-filter').value = '';
    render();
    $('pane-library').scrollTop = 0;
  }

  // ---------- เพลย์ลิสต์ ----------
  // กล่องเดียวใช้ทั้งสร้างใหม่และเปลี่ยนชื่อ · song = เพลงที่จะใส่ให้ทันทีหลังสร้าง
  function nameList({ rename = null, song = null } = {}) {
    const dialog = $('list-dialog');
    $('list-title').textContent = rename ? 'เปลี่ยนชื่อเพลย์ลิสต์' : 'สร้างเพลย์ลิสต์';
    $('list-save').textContent = rename ? 'บันทึก' : 'สร้าง';
    $('list-name').value = rename?.name ?? '';
    $('list-note').textContent = '';
    $('list-cancel').onclick = () => dialog.close();
    $('list-form').onsubmit = event => {
      event.preventDefault();
      const name = $('list-name').value.trim();
      if (!name) return;
      if (name !== rename?.name && lib.data().lists.some(item => item.name === name)) {
        $('list-note').textContent = 'มีเพลย์ลิสต์ชื่อนี้แล้ว ลองใช้ชื่ออื่น';
        return;
      }
      dialog.close();
      if (rename) lib.renameList(rename, name);
      else lib.addList(name, song);
      if (song) lib.toast(`เพิ่มลง ${name} แล้ว`);
      else show({ list: name });
    };
    dialog.showModal();
  }

  function pickList(anchor, song) {
    openMenu(anchor, [
      ...lib.data().lists.map(item => {
        const has = item.items.some(kept => kept.videoId === song.videoId);
        return menuItem(has ? 'check' : 'library', has ? `${item.name} · มีแล้ว` : item.name, () => {
          lib.toast(lib.keep(item, song) ? `เพิ่มลง ${item.name} แล้ว` : `มีใน ${item.name} อยู่แล้ว`);
        });
      }),
      menuItem('plus', 'สร้างเพลย์ลิสต์ใหม่', () => nameList({ song })),
    ]);
  }

  // ---------- เมนูจุดสามจุด ----------
  function orderItems(owner, song) {
    if (!owner || $('lib-filter').value) return [];
    const at = owner.items.indexOf(song);
    return [
      at > 0 && menuItem('up', 'เลื่อนขึ้น', () => lib.shift(owner, song, -1)),
      at >= 0 && at + 1 < owner.items.length && menuItem('down', 'เลื่อนลง', () => lib.shift(owner, song, 1)),
    ].filter(Boolean);
  }

  function songMenu(anchor, song) {
    const owner = list();
    const items = [
      menuItem('queue', 'เพิ่มเข้าคิว', () => lib.enqueue([song], anchor.closest('li')?.querySelector('img'))),
      menuItem('user', `ไปหน้าศิลปิน ${songArtist(song)}`, () => lib.openArtist(song)),
      menuItem('plus', 'เพิ่มลงเพลย์ลิสต์', () => pickList(anchor, song)),
      ...orderItems(owner, song),
    ];
    const liked = lib.isLiked(song);
    items.push(menuItem(liked ? 'heart-on' : 'heart', liked ? 'เลิกถูกใจ' : 'ถูกใจ', () => lib.toggleLike(song)));
    if (owner) items.push(menuItem('x', 'เอาออกจากรายการ', () => lib.removeFrom(owner, song)));
    openMenu(anchor, items);
  }

  function moreMenu(anchor) {
    const owner = list();
    const items = [];
    if (lib.isSolo() && lib.data().liked.length + lib.data().history.length) {
      items.push(menuItem('spark', 'มิกซ์ของฉัน', () => play(lib.mix())));
    }
    if (owner) {
      items.push(menuItem('note', 'เปลี่ยนชื่อเพลย์ลิสต์', () => nameList({ rename: owner })));
      items.push(menuItem('x', 'ลบเพลย์ลิสต์', () => confirm(t(`ลบเพลย์ลิสต์ ${owner.name}?`)) && lib.removeList(owner)));
    }
    if (OUTSIDE_IMPORT_OPEN) items.push(menuItem('spark', 'นำเข้าประวัติจากแอปอื่น', askImport));
    items.push(menuItem('down', 'สำรองคลังเป็นไฟล์', lib.backup), menuItem('up', 'นำเข้าจากไฟล์', () => $('lib-import').click()));
    openMenu(anchor, items);
  }

  // บอกก่อนว่าใช้ไฟล์ไหน เพราะต้องไปขอจากแอปนั้นเอง
  function askImport() {
    $('taste-pick').onclick = () => {
      $('taste-dialog').close();
      $('taste-import').click();
    };
    $('taste-dialog').showModal();
  }

  // ---------- วาด ----------
  function chip(label, id, icon) {
    const node = element('button', typeof id === 'object' ? 'lib-chip' : 'lib-chip is-main');
    node.type = 'button';
    if (icon) node.append(svgIcon(icon));
    node.append(element('span', '', label));
    const active = typeof id === 'object' ? view.list === id.list : view === id;
    node.setAttribute('aria-pressed', String(active));
    node.onclick = () => show(id);
    return node;
  }

  function createChip() {
    const node = element('button', 'lib-chip');
    node.type = 'button';
    node.append(svgIcon('plus'), element('span', '', 'สร้าง'));
    node.setAttribute('aria-label', 'สร้างเพลย์ลิสต์');
    node.onclick = () => nameList();
    return node;
  }

  // ประวัติการฟังใช้ช่องท้ายแถวบอกเวลาที่ฟังแทนความยาวเพลง แถวละตัวเลขเดียวจะได้ไม่รก (Man 2026-12-30)
  function endCell(song) {
    const clock = view === 'history' ? clockLabel(song.at) : '';
    if (!clock) return lengthCell(song);
    const time = element('time', 'song-len', clock);
    time.dateTime = new Date(song.at).toISOString();
    return time;
  }

  function row(song, isNewest) {
    const node = element('li', 'lib-song');
    if (isNewest) markRow(node, song);
    const main = element('button', 'lib-song-main');
    main.type = 'button';
    main.title = song.title;
    const art = coverImg(song.videoId, 44, { className: 'lib-art' });
    const text = element('span', 'lib-text');
    text.append(titleNode('lib-name', song), element('small', '', songArtist(song)));
    main.append(art, text);
    // แตะเพลง = เพิ่มเข้าคิว เพลงที่ฟังอยู่ไม่ถูกเปลี่ยน · อยากฟังทั้งรายการมีปุ่มเล่นทั้งหมดด้านบน
    const add = addButton(song);
    main.onclick = add.onclick = () => {
      lib.enqueue([song], art);
      markAdded(add);
    };
    const more = element('button', 'icon-btn');
    more.type = 'button';
    more.setAttribute('aria-label', `ตัวเลือกของ ${song.title}`);
    more.setAttribute('aria-haspopup', 'menu');
    more.append(svgIcon('more'));
    more.onclick = () => songMenu(more, song);
    node.append(main, endCell(song), add, more);
    return node;
  }

  function songRows(items) {
    const nodes = [];
    let day = '';
    const newest = new Set(uniqueSongs(items)); // เพลงเดิมหลายวันให้สว่างเฉพาะแถวล่าสุด ไม่งั้นดูเหมือนเล่นอยู่หลายเพลง
    items.slice(0, longList.limit).forEach((song) => {
      const label = view === 'history' ? dayLabel(song.at) : '';
      if (label !== day) nodes.push(element('li', 'lib-day', label));
      day = label;
      nodes.push(row(song, newest.has(song)));
    });
    const footer = longList.footer(items.length);
    return footer ? [...nodes, footer] : nodes;
  }

  function emptyText() {
    if ($('lib-filter').value.trim()) return 'ไม่พบเพลงที่ค้น';
    if (view === 'liked') return 'กดหัวใจที่เพลงที่กำลังเล่น แล้วเพลงจะมาอยู่ตรงนี้';
    if (view === 'history') return 'ยังไม่ได้ฟังเพลงไหน';
    if (view === 'lists') return 'ยังไม่มีเพลย์ลิสต์ กด “สร้าง” ด้านบนเพื่อเริ่มรายการแรก';
    return 'กดเครื่องหมายบวกข้างชื่อเพลง เพื่อเพิ่มเพลงลงรายการนี้';
  }

  function covers(items) {
    const four = items.slice(0, 4);
    const side = four.length === 4 ? 105 : 210;
    return (four.length === 4 ? four : four.slice(0, 1)).map(song => coverImg(song.videoId, side));
  }

  // ทางเข้าหน้าสรุป มีเฉพาะในประวัติการฟัง
  function statsLink() {
    const link = $('lib-stats');
    link.hidden = view !== 'history' || !lib.plays().length;
    if (link.hidden) return;
    const { heard } = monthStats(lib.month(), dayOf(Date.now()).slice(0, 7));
    link.replaceChildren(element('span', '', 'สรุปการฟัง'), element('small', '', heard ? `เดือนนี้ ${durationText(heard)}` : ''), svgIcon('chevron-right'));
  }

  function render() {
    if (lib.locked()) return; // หน้านี้ไม่มีทางเข้าสำหรับคนที่ยังไม่ล็อกอิน
    if (typeof view === 'object' && !list()) view = 'liked'; // ถูกลบ หรืออีกเครื่องเปลี่ยนชื่อไปแล้ว
    $('lib-chips').replaceChildren(chip('ถูกใจ', 'liked', 'heart-on'), chip('ประวัติการฟัง', 'history'),
      ...lib.data().lists.map(item => chip(item.name, { list: item.name })), createChip());
    const all = source();
    const songs = uniqueSongs(all);
    const items = shown(all);
    document.body.dataset.lib = isLists() ? 'lists' : view;
    $('pane-library').classList.toggle('is-lists', isLists());
    $('lib-title').textContent = title();
    $('lib-count').textContent = songs.length ? `${songs.length} เพลง` : '';
    $('lib-cover').replaceChildren(...covers(songs));
    $('lib-cover').classList.toggle('is-four', songs.length >= 4);
    lib.onView?.();
    statsLink();
    const solo = lib.isSolo();
    $('lib-go').hidden = !items.length;
    $('lib-shuffle').hidden = !solo;
    $('lib-play').replaceChildren(svgIcon(solo ? 'play' : 'plus'),
      element('span', '', solo ? 'เล่นทั้งหมด' : `เพิ่ม ${Math.min(uniqueSongs(items).length, ROOM_ADD_LIMIT)} เพลงเข้าคิว`));
    $('lib-songs').replaceChildren(...(items.length ? songRows(items) : [element('li', 'empty', emptyText())]));
  }

  $('lib-find').onclick = () => {
    const open = $('lib-filter').hidden;
    $('lib-filter').hidden = !open;
    $('lib-find').setAttribute('aria-expanded', String(open));
    if (open) return $('lib-filter').focus();
    $('lib-filter').value = '';
    render();
  };
  $('lib-filter').oninput = render;
  $('lib-stats').onclick = lib.openStats;
  $('lib-more').onclick = () => moreMenu($('lib-more'));
  $('lib-play').onclick = () => play(shown());
  $('lib-shuffle').onclick = () => play(lib.shuffle(shown()));
  return { pickList, refresh: () => !$('pane-library').hidden && render(), reset: () => show('liked'), show };
}
