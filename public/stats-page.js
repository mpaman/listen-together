// หน้าสรุปการฟังรายเดือน: เวลารวม กราฟรายวัน เพลงและศิลปินที่ฟังบ่อย แล้วตามด้วยปฏิทินปกเพลง
// (Man เลือกแบบ A + C จาก pick-listening-summary 2026-12-30) · ตัวเลขทั้งหมดคิดใน play-stats.js
import { coverImg } from './cover.js';
import { dayOf } from './play-log.js';
import { compareMonths, durationParts, durationText, firstWeekday, monthStats, shiftMonth } from './play-stats.js';
import { songArtist, songName } from './song-name.js';
import { el, iconButton } from './ui.js';

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const TOP = 5;
const DAY_ROWS = 20;
const PLAY_MAX = 50;
const COVER = 48;
const DAY_COVER = 130;
const FRESH_MS = 30_000;

const nameOf = (month) => MONTHS[Number(month.slice(5)) - 1];
const today = () => dayOf(Date.now());

/** on = { month(ชื่อเดือน) → แถว, firstMonth(), load(from, to) → สำเร็จไหม, isShared(), isSolo(), add(song, img), play(songs), artist(song), back() } */
export function createStatsPage(on) {
  const page = document.getElementById('page-stats');
  const loadedAt = new Map(); // เดือน → ดึงจากบัญชีล่าสุดเมื่อไร
  let month = today().slice(0, 7);
  let day = null;
  let stats = null;
  let hasFailed = false;
  let drawn = '';

  // ---------- ชิ้นส่วน ----------
  function button(className, label, action) {
    const node = el('button', className, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  const dateText = (date) => `${date} ${nameOf(month)}`;
  function daySummary(date) {
    const { heard, songs } = stats.days[date - 1];
    if (heard) return `${dateText(date)} ฟัง ${durationText(heard)}`;
    return songs.length ? `${dateText(date)} ฟัง ${songs.length} เพลง` : `${dateText(date)} ไม่ได้ฟัง`;
  }

  function head() {
    const back = iconButton('chevron-left', 'กลับหน้าเดิม', 'icon-btn artist-back');
    back.addEventListener('click', on.back);
    const before = iconButton('chevron-left', 'เดือนก่อน', 'icon-btn');
    const after = iconButton('chevron-right', 'เดือนถัดไป', 'icon-btn');
    before.disabled = month <= on.firstMonth();
    after.disabled = month >= today().slice(0, 7);
    before.addEventListener('click', () => turn(-1));
    after.addEventListener('click', () => turn(1));
    const bar = el('div', 'stats-head');
    bar.append(el('h1', '', `${nameOf(month)} ${month.slice(0, 4)}`), before, after);
    return [back, bar];
  }

  function difference() {
    const until = month === today().slice(0, 7) ? Number(today().slice(8)) : undefined;
    const before = monthStats(on.month(shiftMonth(month, -1)), shiftMonth(month, -1));
    const diff = compareMonths(stats, before, until);
    if (!diff) return '';
    const amount = durationText(Math.abs(diff));
    if (until) return diff > 0 ? `มากกว่าช่วงเดียวกันของเดือนก่อน ${amount}` : `น้อยกว่าช่วงเดียวกันของเดือนก่อน ${amount}`;
    return diff > 0 ? `มากกว่าเดือนก่อน ${amount}` : `น้อยกว่าเดือนก่อน ${amount}`;
  }

  function total() {
    const { hours, minutes } = durationParts(stats.heard);
    const big = el('p', 'stats-big');
    if (hours) big.append(String(hours), el('small', '', 'ชั่วโมง'));
    if (minutes || !hours) big.append(String(minutes), el('small', '', 'นาที'));
    const facts = el('p', 'stats-sub');
    facts.append(el('span', '', `${stats.songs.length} เพลง`), el('span', '', `${stats.activeDays} วัน`));
    const compared = difference();
    if (compared) facts.append(el('span', 'stats-diff', compared));
    return stats.heard ? [el('p', 'stats-sub', 'เวลาที่ฟังทั้งเดือน'), big, facts] : [facts];
  }

  // ---------- กราฟรายวัน ----------
  function pickText(date) {
    const node = page.querySelector('.stats-pick');
    if (!node) return;
    if (!date) return node.replaceChildren('กดแท่งเพื่อดูรายวัน');
    const [best] = stats.days[date - 1].songs;
    node.replaceChildren(el('span', '', daySummary(date)));
    if (best) node.append(' ', el('span', '', 'มากสุดคือ'), ' ', el('span', 'plain-name', songName(best.song)));
  }

  function chart() {
    if (!stats.heard) return [];
    const most = Math.max(...stats.days.map((one) => one.heard));
    const bars = el('div', 'stats-bars');
    for (const { date, heard } of stats.days) {
      const bar = button('', undefined, () => pick(date));
      bar.dataset.day = date;
      bar.setAttribute('aria-label', daySummary(date));
      const fill = el('i');
      fill.style.height = `${(heard / most) * 100}%`;
      bar.append(fill);
      bar.addEventListener('pointerenter', () => pickText(date));
      bars.append(bar);
    }
    bars.addEventListener('pointerleave', () => pickText(day));
    const axis = el('div', 'stats-axis');
    axis.setAttribute('aria-hidden', 'true');
    axis.style.setProperty('--days', stats.days.length);
    axis.append(...[1, 10, 20, stats.days.length].map((date) => {
      const label = el('span', '', String(date));
      label.style.gridColumn = date; // ช่องเดียวกับแท่ง เลขจึงอยู่ใต้แท่งของวันนั้นพอดี
      return label;
    }));
    return [bars, axis, el('p', 'stats-pick stats-sub')];
  }

  // ---------- รายการเพลงและศิลปิน ----------
  function row({ song, rounds, heard }, index, isArtist) {
    const art = coverImg(song.videoId, COVER, { className: 'stats-art' });
    const text = el('span', 'stats-text');
    text.append(el('b', 'plain-name', isArtist ? songArtist(song) : songName(song)),
      el('small', isArtist ? '' : 'plain-name', isArtist ? durationText(heard) : songArtist(song)));
    const main = button('stats-row', undefined, () => (isArtist ? on.artist(song) : on.add(song, art)));
    main.title = isArtist ? `ดูเพลงทั้งหมดของ ${songArtist(song)}` : 'เพิ่มเข้าคิว';
    main.append(el('span', 'stats-rank', String(index + 1)), art, text);
    if (rounds) main.append(el('span', 'stats-rounds', `${rounds} รอบ`));
    const item = el('li', isArtist ? 'is-artist' : '');
    item.append(main);
    return item;
  }
  function ranking(entries, isArtist = false) {
    const list = el('ol', 'stats-list');
    list.append(...entries.map((entry, index) => row(entry, index, isArtist)));
    return list;
  }
  function section(title, ...nodes) {
    const box = el('section', 'stats-part');
    box.append(el('h2', '', title), ...nodes);
    return box;
  }
  function tops() {
    if (!stats.topSongs.length) return [];
    const duo = el('div', 'stats-duo');
    duo.append(section('เพลงที่ฟังบ่อย', ranking(stats.topSongs.slice(0, TOP))),
      section('ศิลปินที่ฟังบ่อย', ranking(stats.topArtists.slice(0, TOP), true)));
    const songs = stats.topSongs.slice(0, PLAY_MAX).map((entry) => entry.song);
    return [duo, button('btn-primary stats-play', on.isSolo() ? 'เล่นเพลงของเดือนนี้' : 'เพิ่มเพลงของเดือนนี้เข้าคิว', () => on.play(songs))];
  }

  // ---------- ปฏิทิน ----------
  function calendar() {
    const grid = el('div', 'stats-cal');
    grid.append(...WEEKDAYS.map((name) => el('span', 'stats-week', name)), ...Array.from({ length: firstWeekday(month) }, () => el('span')));
    for (const { date, songs } of stats.days) {
      const cell = button('stats-date', undefined, () => pick(date));
      cell.dataset.day = date;
      cell.disabled = !songs.length;
      cell.setAttribute('aria-label', daySummary(date));
      if (songs.length) cell.append(coverImg(songs[0].song.videoId, DAY_COVER));
      cell.append(el('span', 'stats-num', String(date)));
      grid.append(cell);
    }
    const box = section('ปฏิทินเพลง', grid, el('div', 'stats-day'));
    box.classList.add('stats-month');
    return box;
  }
  function dayDetail() {
    const box = page.querySelector('.stats-day');
    if (!box) return;
    if (!day) return box.replaceChildren(el('p', 'stats-sub', 'กดวันที่อยากย้อนดู'));
    const { songs } = stats.days[day - 1];
    box.replaceChildren(el('h3', '', daySummary(day)), ranking(songs.slice(0, DAY_ROWS)));
    if (songs.length > DAY_ROWS) box.append(el('p', 'stats-sub', `อีก ${songs.length - DAY_ROWS} เพลงอยู่ในประวัติการฟัง`));
  }
  // เปลี่ยนวันไม่วาดทั้งหน้าใหม่ โฟกัสคีย์บอร์ดจะได้อยู่ที่เดิม
  function paintDay() {
    for (const node of page.querySelectorAll('[data-day]')) node.setAttribute('aria-pressed', String(Number(node.dataset.day) === day));
    pickText(day);
    dayDetail();
  }
  function pick(date) {
    day = day === date ? null : date;
    paintDay();
  }

  function notes() {
    const lines = [
      stats.countedFrom && `เวลาและจำนวนรอบเริ่มนับ ${dateText(stats.countedFrom)}`,
      !stats.heard && stats.songs.length && 'เดือนนี้มีแค่วันที่ฟัง ยังไม่ได้นับเวลา',
      hasFailed ? 'ดึงยอดจากเครื่องอื่นไม่ได้ ตอนนี้เห็นเฉพาะของเครื่องนี้' : on.isShared() && 'รวมทุกเครื่องในบัญชีนี้',
    ];
    return lines.filter(Boolean).map((line) => el('p', 'stats-note', line));
  }

  function draw() {
    const rows = on.month(month);
    // ข้อมูลเท่าเดิมไม่วาดซ้ำ รูปปกจะได้ไม่กะพริบ
    const key = JSON.stringify([month, hasFailed, on.isSolo(), on.firstMonth(), rows.length, ...rows.map((one) => [one.at, one.rounds, one.heard])]);
    if (key === drawn) return;
    drawn = key;
    stats = monthStats(rows, month);
    const hasAny = stats.songs.length > 0 || stats.heard > 0;
    const body = hasAny ? [...total(), ...chart(), ...tops(), calendar()] : [el('p', 'empty', 'เดือนนี้ยังไม่มีเพลงที่ฟัง')];
    page.replaceChildren(...head(), ...body, ...notes());
    if (hasAny) paintDay();
  }

  // ใช้เดือนก่อนหน้าด้วยเพื่อเทียบยอด
  async function fetchMonth() {
    if (Date.now() - (loadedAt.get(month) ?? 0) < FRESH_MS) return;
    const asked = month;
    loadedAt.set(asked, Date.now());
    const isLoaded = await on.load(shiftMonth(asked, -1), asked);
    if (!isLoaded) loadedAt.delete(asked);
    if (asked !== month) return;
    hasFailed = !isLoaded;
    draw();
  }
  function open(next) {
    [month, day, hasFailed, drawn] = [next, null, false, ''];
    page.scrollTop = 0;
    draw();
    fetchMonth();
  }
  function turn(by) {
    open(shiftMonth(month, by));
    // วาดหัวใหม่แล้วปุ่มเดิมหาย คนใช้คีย์บอร์ดกดเดือนต่อได้เลย
    const [, before, after] = page.querySelectorAll('.icon-btn');
    const same = by < 0 ? before : after;
    (same.disabled ? page.querySelector('.stats-head .icon-btn:not(:disabled)') : same)?.focus({ preventScroll: true });
  }

  return {
    open: () => open(today().slice(0, 7)),
    refresh: () => !page.hidden && draw(),
  };
}
