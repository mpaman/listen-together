// คิวเพลงในแผงขวา: แถวแบบสะอาด (ชี้แล้วค่อยเห็นปุ่มลบที่มุมปกกับปุ่มจุดสามจุด) เลือกหลายเพลง และล้างทั้งคิว
// วาดใหม่เฉพาะแถวที่เปลี่ยน แถวเดิมเลื่อนไปที่ใหม่แทนการกระพริบทั้งรายการ
import { icon } from './icons.js';
import { menuItem, openMenu } from './library-menu.js';
import { canMove, move } from './motion.js';
import { createEntrance } from './queue-enter.js';
import { lengthCell } from './song-length.js';
import { songArtist } from './song-name.js';
import { SHOW_ALL } from './long-list.js';
import { addButton, el, iconButton, markAdded, queueSub, soloSub, titleNode } from './ui.js';

const $ = (id) => document.getElementById(id);
const PLAYED_SHOWN = SHOW_ALL ? Infinity : 20; // เปิดดูแล้วเห็นแค่ชุดท้าย ที่เก่ากว่านั้นยังอยู่ในคิว
const SUGGEST_PAGE = SHOW_ALL ? Infinity : 4;
const OUT_MS = 240;
const PUT_BACK_MS = 2500;

/**
 * on = { artist(item), jump(id), remove(ids), seed(id|null), dislike(id), like(item), isLiked(item), keep(anchor, item), history() }
 */
export function createQueueView(on) {
  const list = $('queue');
  const cache = new Map(); // id ของเพลงในคิว → { node, sig }
  const entrance = createEntrance(list);
  let entering = []; // แถวที่เพิ่งมีคนเพิ่ม รอวางลงรายการก่อนแล้วค่อยเล่นท่าเข้า
  let room = null;
  let solo = false;
  let picked = null; // Set ของ id ระหว่างเลือกหลายเพลง · null = ไม่ได้เลือกอยู่
  let showPlayed = false;
  let first = true;

  const at = () => room.queue.findIndex((q) => q.id === room.currentId);
  // เล่นจบทั้งคิวแล้ว server ยังชี้เพลงสุดท้ายไว้ เพลงนั้นจึงไม่นับว่ารอเล่น
  const waiting = () => room.queue.slice(at() + 1);

  // ---------- แถวเพลง ----------
  function menuOf(item) {
    const items = [
      menuItem(on.isLiked(item) ? 'heart-on' : 'heart', on.isLiked(item) ? 'เลิกถูกใจ' : 'ถูกใจ', () => on.like(item)),
      menuItem('user', `ไปหน้าศิลปิน ${songArtist(item)}`, () => on.artist(item)),
      menuItem('plus', 'เพิ่มลงเพลย์ลิสต์', () => on.keep(cache.get(item.id)?.node.querySelector('.row-more'), item)),
    ];
    if (room.whenEmpty === 'similar' && !item.blocked) {
      const pinned = room.seedId === item.id;
      items.push(menuItem('target', pinned ? 'เลิกต่อแนวจากเพลงนี้' : 'ต่อแนวจากเพลงนี้', () => on.seed(pinned ? null : item.id)));
    }
    if (item.auto && item.id !== room.currentId) items.push(menuItem('ban', `ไม่เอาเพลงของ ${songArtist(item)}`, () => on.dislike(item.id)));
    items.push(menuItem('minus', 'เอาออกจากคิว', () => drop([item.id])));
    return items;
  }

  function tap(item) {
    if (picked) return toggle(item.id);
    if (!item.blocked && item.id !== room.currentId) on.jump(item.id);
  }

  function songNode(item) {
    const node = el('li', 'song');
    node.dataset.id = item.id;
    const under = el('span', 'song-under');
    under.setAttribute('aria-hidden', 'true');
    under.append(icon('minus'), 'เอาออก');
    const box = el('div', 'song-in');
    const art = el('span', 'song-art');
    const img = el('img', 'thumb');
    Object.assign(img, { src: item.thumb, alt: '', loading: 'lazy', width: 44, height: 44 });
    art.append(img);
    const meta = el('div', 'song-meta');
    meta.append(titleNode('song-title', item), el('span', 'song-sub'));
    const cut = iconButton('minus', `เอา ${item.title} ออกจากคิว`, 'row-cut');
    cut.title = 'เอาออกจากคิว';
    cut.addEventListener('click', () => drop([item.id]));
    const more = iconButton('more', `ตัวเลือกของ ${item.title}`, 'row-more');
    more.setAttribute('aria-haspopup', 'menu');
    more.addEventListener('click', () => openMenu(more, menuOf(room.queue.find((q) => q.id === item.id) ?? item)));
    const end = el('span', 'row-end');
    const tick = el('span', 'row-tick');
    tick.append(icon('check'));
    end.append(lengthCell(item), more, tick);
    box.append(art, meta, cut, end);
    box.addEventListener('click', (e) => !e.target.closest('button') && tap(item));
    meta.addEventListener('keydown', (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.altKey) return;
      e.preventDefault();
      tap(item);
    });
    node.append(under, box);
    return node;
  }

  function dress(node, item, index, current) {
    const isCurrent = index === current;
    const isNext = index > current;
    node.dataset.index = String(index);
    node.classList.toggle('is-current', isCurrent);
    node.classList.toggle('is-playing', isCurrent && room.isPlaying);
    node.classList.toggle('is-next', isNext);
    node.classList.toggle('is-blocked', Boolean(item.blocked));
    const sub = node.querySelector('.song-sub');
    sub.replaceChildren(solo && !item.blocked ? soloSub(item) : queueSub(item));
    if (room.seedId === item.id) sub.prepend(el('span', 'seed-chip', 'ต้นแนว'));
    const meta = node.querySelector('.song-meta');
    const isPicked = Boolean(picked?.has(item.id));
    node.classList.toggle('is-picked', isPicked);
    meta.tabIndex = isCurrent && !picked ? -1 : 0;
    if (picked) {
      meta.setAttribute('role', 'checkbox');
      meta.setAttribute('aria-checked', String(isPicked));
      meta.setAttribute('aria-label', item.title);
    } else {
      meta.removeAttribute('aria-checked');
      if (isCurrent) {
        meta.removeAttribute('role');
        meta.removeAttribute('aria-label');
      } else {
        meta.setAttribute('role', 'button');
        meta.setAttribute('aria-label', `เล่น ${item.title}`);
      }
    }
  }

  function rowOf(item, index, current) {
    let node = cache.get(item.id);
    if (!node) {
      node = { node: songNode(item) };
      if (!first && !item.auto && index >= current) entering.push({ node: node.node, videoId: item.videoId });
      cache.set(item.id, node);
    }
    dress(node.node, item, index, current);
    return node.node;
  }

  // ---------- แถวอื่นในรายการ ----------
  function foldRow(iconName, text, action, expanded) {
    const li = el('li', 'fold-row');
    const btn = el('button', 'fold-btn');
    btn.type = 'button';
    btn.append(icon(iconName), el('span', '', text));
    if (expanded !== undefined) btn.setAttribute('aria-expanded', String(expanded));
    btn.addEventListener('click', action);
    li.append(btn);
    return li;
  }

  // เพลงที่เล่นไปแล้วพับไว้ (Man 12-04) · ฟังคนเดียวเพลงเก่าอยู่ใน "ประวัติการฟัง" แทน
  function playedRow(count) {
    if (solo) return document.body.classList.contains('is-guest') ? null : foldRow('clock', 'ประวัติการฟัง', on.history);
    const capped = showPlayed && count > PLAYED_SHOWN ? ` (เห็น ${PLAYED_SHOWN} เพลงท้าย)` : '';
    return foldRow('chevron-right', `${showPlayed ? 'ซ่อน' : 'ดู'}เพลงที่เล่นไปแล้ว ${count} เพลง${capped}`, () => {
      showPlayed = !showPlayed;
      draw();
    }, showPlayed);
  }

  // เพลงแนะนำท้ายคิว (ในห้อง หรือฟังคนเดียวที่ไม่ได้ให้ระบบต่อแนว)
  function suggestRow({ items, page, onAdd, onMore }) {
    const li = el('li', 'suggest-block');
    const head = el('div', 'suggest-head');
    head.append(el('h3', '', 'แนะนำต่อจากเพลงนี้'));
    const pages = Math.max(1, Math.ceil(items.length / SUGGEST_PAGE));
    if (pages > 1) {
      const more = el('button', 'text-btn', 'เพลงอื่น');
      more.type = 'button';
      more.addEventListener('click', onMore);
      head.append(more);
    }
    const ol = el('ol', 'list');
    const start = pages > 1 ? (page % pages) * SUGGEST_PAGE : 0;
    for (const item of items.slice(start, start + SUGGEST_PAGE)) ol.append(suggestSong(item, onAdd));
    li.append(head, ol);
    return li;
  }

  function suggestSong(item, onAdd) {
    const row = el('li', 'song');
    const box = el('div', 'song-in');
    const art = el('span', 'song-art');
    if (item.thumb) {
      const img = el('img', 'thumb');
      Object.assign(img, { src: item.thumb, alt: '', loading: 'lazy', width: 44, height: 44 });
      art.append(img);
    } else {
      // เพลงจาก Last.fm ยังไม่มีคลิปจึงไม่มีรูป ใช้กล่องไอคอนขนาดเท่ากัน แถวไม่กระโดด
      art.classList.add('thumb', 'thumb-blank');
      art.append(icon('note'));
    }
    const meta = el('div', 'song-meta');
    meta.append(titleNode('song-title', item), el('span', 'song-sub', songArtist(item)));
    const add = addButton(item);
    // เพลงที่ต้องค้นหาคลิปก่อนใช้เวลา → ปิดปุ่มไว้ระหว่างรอ กันกดซ้ำ
    row.classList.add('is-clickable');
    row.addEventListener('click', async () => {
      if (add.disabled) return;
      add.disabled = true;
      add.setAttribute('aria-busy', 'true');
      const ok = await onAdd(item, art.querySelector('img'));
      add.removeAttribute('aria-busy');
      add.disabled = false;
      if (ok !== false) markAdded(add);
    });
    box.append(art, meta, add);
    row.append(box);
    return row;
  }

  function emptyRow() {
    const empty = el('li', 'empty');
    empty.append(el('strong', '', 'คิวยังว่าง'), el('span', '', 'ค้นเพลงแล้วกด + เพื่อเพิ่ม'));
    return empty;
  }

  // ---------- วาด ----------
  function wanted(suggest) {
    if (room.queue.length === 0) return [emptyRow()];
    const current = at();
    const nodes = [];
    const played = Math.max(0, current);
    const playedLink = played > 0 && !picked ? playedRow(played) : null;
    if (playedLink) nodes.push(playedLink);
    room.queue.forEach((item, index) => {
      const hidden = index < current && (solo || !showPlayed || picked || index < current - PLAYED_SHOWN);
      if (!hidden) nodes.push(rowOf(item, index, current));
    });
    if (suggest?.items.length && !picked) nodes.push(suggestRow(suggest));
    return nodes;
  }

  // วางแถวตามลำดับใหม่โดยไม่ถอดแถวที่อยู่ถูกที่แล้ว ตำแหน่งที่เลื่อนไว้กับโฟกัสจะได้ไม่หลุด
  function place(nodes) {
    const keep = new Set(nodes);
    const active = document.activeElement;
    const top = list.scrollTop;
    for (const node of [...list.children]) if (!keep.has(node)) node.remove();
    nodes.forEach((node, i) => {
      if (list.children[i] !== node) list.insertBefore(node, list.children[i] ?? null);
    });
    list.scrollTop = top;
    if (active !== document.activeElement && list.contains(active)) active.focus({ preventScroll: true });
  }

  function slide(before) {
    const box = list.getBoundingClientRect();
    for (const [node, was] of before) {
      if (!node.isConnected) continue;
      const now = node.getBoundingClientRect().top;
      const near = now < box.bottom + 200 && now > box.top - 200;
      if (near && Math.abs(was - now) > 1) move(node, [{ transform: `translateY(${was - now}px)` }, { transform: 'none' }]);
    }
  }

  let suggestNow = null;
  function draw(suggest = suggestNow) {
    suggestNow = suggest;
    if (picked) {
      const alive = new Set(waiting().map((q) => q.id));
      for (const id of picked) if (!alive.has(id)) picked.delete(id);
    }
    const before = first || !canMove() ? [] : [...list.querySelectorAll(':scope > .song')].map((node) => [node, node.getBoundingClientRect().top]);
    entering = [];
    place(wanted(suggest));
    slide(before);
    entrance.play(entering);
    const alive = new Set(room.queue.map((q) => q.id));
    for (const id of cache.keys()) if (!alive.has(id)) cache.delete(id);
    first = false;
    drawBar();
  }

  function drawBar() {
    const left = waiting().filter((q) => !q.blocked).length;
    const locked = Boolean(room.host);
    list.classList.toggle('is-picking', Boolean(picked));
    $('queue-count').textContent = picked ? `เลือกไว้ ${picked.size} เพลง` : left ? `ต่อไป ${left} เพลง` : '';
    if (entering.length) move($('queue-count'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }]);
    $('queue-pick').textContent = picked ? 'เสร็จ' : 'เลือก';
    $('queue-pick').setAttribute('aria-pressed', String(Boolean(picked)));
    $('queue-pick').hidden = !picked && (left === 0 || locked);
    $('queue-clear').hidden = Boolean(picked) || left === 0 || locked;
    $('queue-all').hidden = !picked;
    $('queue-act').hidden = !picked;
    const n = picked?.size ?? 0;
    $('queue-drop').disabled = n === 0;
    $('queue-drop').textContent = n ? `เอาออก ${n} เพลง` : 'แตะเพลงที่จะเอาออก';
  }

  // ---------- เอาออก ----------
  // แถวเลื่อนออกก่อน แล้วค่อยส่งคำสั่ง · แถวที่อยู่นอกจอไม่ต้องรอ
  async function drop(ids) {
    const gone = new Set(ids);
    const rows = [...list.querySelectorAll(':scope > .song')];
    const leaving = rows.filter((node) => gone.has(node.dataset.id));
    const stay = rows.slice(rows.indexOf(leaving.at(-1)) + 1).find((node) => node.dataset.id && !gone.has(node.dataset.id));
    const hadFocus = leaving.some((node) => node.contains(document.activeElement));
    const box = list.getBoundingClientRect();
    const seen = leaving.filter((node) => {
      const { top, bottom } = node.getBoundingClientRect();
      return bottom > box.top && top < box.bottom;
    });
    await Promise.all(seen.map((node, i) => {
      const inner = node.querySelector('.song-in');
      const from = inner.style.transform || 'none';
      return move(inner, [{ transform: from, opacity: 1 }, { transform: 'translateX(-105%)', opacity: 0 }], { ms: OUT_MS, delay: Math.min(i, 8) * 22, hold: true });
    }));
    if (picked) setPicking(false);
    on.remove(ids);
    // server ไม่รับคำสั่ง (เช่นเน็ตหลุด) แถวที่เลื่อนออกไปแล้วต้องกลับมา
    setTimeout(() => seen.forEach((node) => node.isConnected && node.querySelector('.song-in').getAnimations().forEach((a) => a.cancel())), PUT_BACK_MS);
    if (hadFocus) stay?.querySelector('.song-meta').focus({ preventScroll: true });
  }

  function setPicking(next) {
    picked = next ? new Set() : null;
    draw();
    if (next) move($('queue-act'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }]);
  }

  function toggle(id) {
    if (id === room.currentId || !waiting().some((q) => q.id === id)) return;
    if (picked.has(id)) picked.delete(id);
    else picked.add(id);
    draw();
  }

  $('queue-pick').addEventListener('click', () => setPicking(!picked));
  $('queue-all').addEventListener('click', () => {
    picked = new Set(waiting().map((q) => q.id));
    draw();
  });
  $('queue-drop').addEventListener('click', () => picked?.size && drop([...picked]));
  $('queue-clear').addEventListener('click', () => drop(waiting().map((q) => q.id)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && picked && setPicking(false));

  return {
    render(nextRoom, options) {
      room = nextRoom;
      solo = options.solo;
      draw(options.suggest);
    },
    /** เปลี่ยนห้อง: แถวของคิวเดิมไม่เกี่ยวกันแล้ว */
    reset() {
      cache.clear();
      picked = null;
      showPlayed = false;
      first = true;
      list.replaceChildren();
    },
    drop: (id) => drop([id]),
    /** ช่องปกในคิวที่เพลงใหม่จะไปลง (null = คิวไม่ได้เปิดอยู่) */
    landing: () => (room ? entrance.landing(room, solo) : null),
    /** ปกของเพลงนี้กำลังบินมา แถวใหม่จะรอปกถึงก่อนค่อยโชว์ปกจริง */
    expect: entrance.expect,
    isPicking: () => picked !== null,
  };
}
