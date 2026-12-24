// หน้าตาของคลังเพลงในแผงขวา: แถบรายการ เพลงแต่ละแถว และเมนูจุดสามจุด
// ข้อมูลกับการบันทึกอยู่ที่ library.js ไฟล์นี้ขอผ่าน lib เท่านั้น
import { menuItem, openMenu, svgIcon } from './library-menu.js';
import { createLongList, dayLabel } from './long-list.js';
import { lengthCell } from './song-length.js';

const $ = id => document.getElementById(id);
const ROOM_ADD_LIMIT = 50; // เพิ่มเข้าคิวห้องเพื่อนต่อครั้ง กันคิวของทุกคนโดนถม
const PLAY_LIMIT = 200; // คิวของเซิร์ฟเวอร์เก็บได้เท่านี้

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
    if (view === 'history') return lib.data().history;
    return list()?.items ?? [];
  }

  const isLists = () => view === 'lists' || typeof view === 'object';
  const title = () => {
    if (view === 'liked') return 'ถูกใจ';
    return view === 'history' ? 'ฟังล่าสุด' : list()?.name ?? 'เพลย์ลิสต์';
  };

  function shown() {
    const query = $('lib-filter').value.trim().toLowerCase();
    return source().filter(song => `${song.title} ${song.channel}`.toLowerCase().includes(query));
  }

  function play(items, index = 0) {
    if (!items.length) return;
    if (!lib.isSolo()) return lib.enqueue(items.slice(0, ROOM_ADD_LIMIT));
    const startAt = Math.max(0, index - PLAY_LIMIT + 1);
    lib.send({ type: 'replace', queue: items.slice(startAt, startAt + PLAY_LIMIT), index: index - startAt, playing: true });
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
      lib.isSolo()
        ? menuItem('next', 'เล่นถัดไป', () => lib.playNext(song))
        : menuItem('next', 'เพิ่มเข้าคิว', () => lib.enqueue([song])),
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
      items.push(menuItem('x', 'ลบเพลย์ลิสต์', () => confirm(`ลบเพลย์ลิสต์ ${owner.name}?`) && lib.removeList(owner)));
    }
    items.push(menuItem('spark', 'นำเข้ารสนิยมจากแอปอื่น', askImport));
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

  function row(song, index, items) {
    const node = element('li', 'lib-song');
    node.classList.toggle('is-current', song.videoId === lib.current()?.videoId);
    const main = element('button', 'lib-song-main');
    main.type = 'button';
    main.title = song.title;
    const art = element('img', 'lib-art');
    Object.assign(art, { src: `https://i.ytimg.com/vi/${song.videoId}/mqdefault.jpg`, alt: '', loading: 'lazy', width: 44, height: 44 });
    const text = element('span', 'lib-text');
    text.append(element('span', 'lib-name', song.title), element('small', '', song.channel || 'YouTube'));
    // ฟังคนเดียวแตะแล้วเล่นทั้งรายการ ทุกเพลงจะอยู่ในคิวหมด จึงบอกเฉพาะในห้องเพื่อน
    if (!lib.isSolo() && lib.isQueued(song)) text.lastChild.replaceChildren(svgIcon('check'), 'อยู่ในคิวแล้ว');
    main.append(art, text);
    main.onclick = () => {
      if (!lib.isSolo()) return lib.enqueue([song]);
      // ฟังล่าสุดเรียงตามเวลา เล่นทั้งรายการต่อก็คือฟังของเดิมซ้ำ → เล่นเพลงเดียวแล้วให้ระบบต่อแนวให้
      return view === 'history' ? lib.send({ type: 'playNow', item: song }) : play(items, index);
    };
    const more = element('button', 'icon-btn');
    more.type = 'button';
    more.setAttribute('aria-label', `ตัวเลือกของ ${song.title}`);
    more.setAttribute('aria-haspopup', 'menu');
    more.append(svgIcon('more'));
    more.onclick = () => songMenu(more, song);
    node.append(main, lengthCell(song), more);
    return node;
  }

  function songRows(items) {
    const nodes = [];
    let day = '';
    items.slice(0, longList.limit).forEach((song, index) => {
      const label = view === 'history' ? dayLabel(song.at) : '';
      if (label !== day) nodes.push(element('li', 'lib-day', label));
      day = label;
      nodes.push(row(song, index, items));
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
    return (four.length === 4 ? four : four.slice(0, 1)).map(song => {
      const img = element('img');
      return Object.assign(img, { src: `https://i.ytimg.com/vi/${song.videoId}/mqdefault.jpg`, alt: '', width: 105, height: 105 });
    });
  }

  function render() {
    if (lib.locked()) return; // หน้านี้ไม่มีทางเข้าสำหรับคนที่ยังไม่ล็อกอิน
    if (typeof view === 'object' && !list()) view = 'liked'; // ถูกลบ หรืออีกเครื่องเปลี่ยนชื่อไปแล้ว
    $('lib-chips').replaceChildren(chip('ถูกใจ', 'liked', 'heart-on'), chip('ฟังล่าสุด', 'history'),
      ...lib.data().lists.map(item => chip(item.name, { list: item.name })), createChip());
    const items = shown();
    document.body.dataset.lib = isLists() ? 'lists' : view;
    $('pane-library').classList.toggle('is-lists', isLists());
    $('lib-title').textContent = title();
    $('lib-count').textContent = source().length ? `${source().length} เพลง` : '';
    $('lib-cover').replaceChildren(...covers(source()));
    $('lib-cover').classList.toggle('is-four', source().length >= 4);
    lib.onView?.();
    const solo = lib.isSolo();
    $('lib-go').hidden = !items.length;
    $('lib-shuffle').hidden = !solo;
    $('lib-play').replaceChildren(svgIcon(solo ? 'play' : 'plus'),
      element('span', '', solo ? 'เล่นทั้งหมด' : `เพิ่ม ${Math.min(items.length, ROOM_ADD_LIMIT)} เพลงเข้าคิว`));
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
  $('lib-more').onclick = () => moreMenu($('lib-more'));
  $('lib-play').onclick = () => play(shown());
  $('lib-shuffle').onclick = () => play(lib.shuffle(shown()));
  return { pickList, refresh: () => !$('pane-library').hidden && render(), reset: () => show('liked'), show };
}
