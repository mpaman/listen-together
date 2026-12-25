// หน้าแล็บ: เลือกอาชีพกับท่า เล่น หยุด ดูช้า เลื่อนเวลา หมุนกล้อง เทียบชุดเดิมกับชุดใหม่ด้วยเวลาเดียวกัน
import { setSurfaceDetail } from '/lounge-surface.js';
import { icon, ICON_CREDIT } from '/game-icons.js';
import { CLASSES, MOVES } from './moves.js';
import { createView } from './view.js';
import { THEMES } from './world.js';

const $ = (id) => document.getElementById(id);
const FRAME = 1 / 60;
const REST = 0.5; // เว้นก่อนวนรอบใหม่ ให้ตาพัก
const CAMS = [
  { id: 'near', name: 'ใกล้', yaw: 2.2, pitch: 0.42, dist: 6.6 },
  { id: 'side', name: 'ข้าง', yaw: Math.PI / 2, pitch: 0.2, dist: 6.2 },
  { id: 'game', name: 'ระยะในเกม', yaw: 2.2, pitch: 0.96, dist: 14.7 }, // ค่ากล้องจริงใน lounge.js
];
const SPEEDS = [1, 0.5, 0.25, 0.1];
const SETS = [['old', 'เดิม'], ['new', 'ใหม่'], ['both', 'เทียบ']];
const LOAD = { old: async () => (await import('./old-system.js')).createOldSystem, new: async () => (await import('./new-system.js')).createNewSystem };
const wide = matchMedia('(min-width: 761px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const known = (list, id, fallback) => (list.some((x) => x.id === id) ? id : fallback);
const query = new URLSearchParams(location.search);
let state = {
  cls: known(CLASSES, query.get('c'), 'sword'),
  move: known(MOVES, query.get('m'), 'combo'),
  set: SETS.some(([id]) => id === query.get('set')) ? query.get('set') : wide.matches ? 'both' : 'new',
  theme: query.get('theme') in THEMES ? query.get('theme') : 'stone',
  cam: known(CAMS, query.get('cam'), 'near'),
  speed: SPEEDS.includes(Number(query.get('speed'))) ? Number(query.get('speed')) : 1,
};
const views = {}; // ชุด → จอ (สร้างเมื่อเปิดดูครั้งแรก)
const orbit = { ...CAMS.find((c) => c.id === state.cam) };
let playing = false;
let rest = 0;
let turn = 0; // เลขรอบของการเลือกท่า กดรัว ๆ ให้รอบล่าสุดชนะ

const allowed = (move, cls) => !move.only || move.only.includes(cls);
const active = () => (state.set === 'both' ? ['old', 'new'] : [state.set]).map((k) => views[k]).filter(Boolean);
const lead = () => active()[0];

async function ensureViews() {
  for (const key of state.set === 'both' ? ['old', 'new'] : [state.set]) {
    if (views[key]) continue;
    const canvas = document.querySelector(`[data-set="${key}"] canvas`);
    views[key] = createView(canvas, await LOAD[key](), { calm: () => $('calm').checked });
  }
}
function layout() {
  for (const fig of document.querySelectorAll('.stage figure')) {
    const key = fig.dataset.set;
    fig.hidden = state.set !== 'both' && state.set !== key;
    if (fig.hidden || !views[key]) continue;
    const { width, height } = fig.getBoundingClientRect();
    if (width && height) views[key].resize(Math.round(width), Math.round(height), Math.min(2, devicePixelRatio));
  }
}

function press(box, id) {
  for (const b of $(box).children) b.setAttribute('aria-pressed', String(b.dataset.id === String(id)));
}
function options(box, items, onPick) {
  $(box).innerHTML = items.map(([id, html]) => `<button type="button" data-id="${id}">${html}</button>`).join('');
  $(box).addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b && !b.disabled) onPick(b.dataset.id);
  });
}
function showState() {
  press('classes', state.cls);
  press('moves', state.move);
  press('sets', state.set);
  press('themes', state.theme);
  press('cams', state.cam);
  press('speeds', state.speed);
  for (const b of $('moves').children) {
    const move = MOVES.find((m) => m.id === b.dataset.id);
    b.disabled = !allowed(move, state.cls);
    b.querySelector('span').textContent = b.disabled ? 'มีเฉพาะนักดาบกับคนเถื่อน' : move.tip(state.cls);
  }
  const move = MOVES.find((m) => m.id === state.move);
  $('title').textContent = `${CLASSES.find((c) => c.id === state.cls).name} ${move.name}`;
  $('tip').textContent = move.tip(state.cls);
  history.replaceState(null, '', `?${new URLSearchParams({ c: state.cls, m: state.move, set: state.set, theme: state.theme, cam: state.cam, speed: state.speed })}`);
}
function setPlaying(on) {
  playing = on;
  $('play').setAttribute('aria-label', on ? 'หยุด' : 'เล่น');
  $('play').querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
}

// เปลี่ยนท่าหรือชุด: แต่งตัวใหม่ หาจังหวะโดน แล้วเริ่มเล่นจากต้น
// ต่อคิวกัน เพราะแต่งตัวต้องรอโหลด ถ้าซ้อนกันชุดของอาชีพก่อนหน้าอาจมาทับทีหลัง
let queue = Promise.resolve();
function reload(options) {
  const mine = ++turn;
  showState();
  setPlaying(false);
  $('note').textContent = 'กำลังเตรียมตัวละคร';
  queue = queue.then(() => mine === turn && prepare(mine, options));
}
async function prepare(mine, { play = true, at = 0 } = {}) {
  try {
    await ensureViews();
    layout();
    for (const v of active()) {
      await v.setMove(state.move, state.cls);
      if (mine !== turn) return;
      v.world.setTheme(state.theme);
      v.setBloom($('bloom').checked);
    }
    const marks = lead().findMarks();
    $('marks').innerHTML = marks.map((t) => `<i style="left:${((t / lead().length) * 100).toFixed(2)}%"></i>`).join('');
    for (const v of active()) v.seek(at);
    rest = 0;
    $('note').textContent = '';
    setPlaying(play);
  } catch (error) {
    console.error(error);
    $('note').textContent = 'เปิดภาพสามมิติไม่ได้ ลองปิดแท็บอื่นที่ใช้การ์ดจอแล้วโหลดหน้านี้ใหม่';
  }
}
function seekAll(t) {
  for (const v of active()) v.seek(Math.max(0, Math.min(v.length, t)));
}
function frameBy(n) {
  setPlaying(false);
  if (lead()) seekAll(lead().time + n * FRAME);
}
function togglePlay() {
  if (!lead()) return;
  if (!playing && lead().time >= lead().length) seekAll(0);
  setPlaying(!playing);
}

let last = performance.now();
let shown = '';
function tick(at) {
  requestAnimationFrame(tick);
  const dt = Math.min(1 / 30, (at - last) / 1000);
  last = at;
  const main = lead();
  if (!main || $('note').textContent) return;
  if (playing && main.time < main.length) for (const v of active()) v.step(dt * state.speed);
  else if (playing && !$('loop').checked) setPlaying(false);
  else if (playing && (rest += dt) > REST) {
    rest = 0;
    seekAll(0);
  }
  const calls = active().map((v) => {
    Object.assign(v.cam, { yaw: orbit.yaw, pitch: orbit.pitch, dist: orbit.dist });
    return v.draw().calls;
  });
  if (document.activeElement !== $('seek') || playing) $('seek').value = Math.round((main.time / main.length) * 1000);
  $('clock').textContent = Math.min(main.time, main.length).toFixed(2);
  const text = `ชิ้นที่การ์ดจอวาด ${calls.join(' / ')}`;
  if (text !== shown) $('load').textContent = shown = text;
}

function bindOrbit() {
  const stage = $('stage');
  const held = new Map();
  let gap = 0;
  const spread = () => {
    const [a, b] = [...held.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const zoom = (k) => (orbit.dist = Math.max(2.8, Math.min(18, orbit.dist * k)));
  stage.addEventListener('pointerdown', (ev) => {
    stage.setPointerCapture(ev.pointerId);
    held.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (held.size === 2) gap = spread();
  });
  stage.addEventListener('pointermove', (ev) => {
    const was = held.get(ev.pointerId);
    if (!was) return;
    held.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (held.size === 2) {
      const now = spread();
      zoom(gap / Math.max(1, now));
      gap = now;
      return;
    }
    orbit.yaw -= (ev.clientX - was.x) * 0.008;
    orbit.pitch = Math.max(0.04, Math.min(1.45, orbit.pitch + (ev.clientY - was.y) * 0.006));
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, (ev) => held.delete(ev.pointerId));
  stage.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoom(Math.exp(ev.deltaY * 0.001));
  }, { passive: false });
}

function bind() {
  options('classes', CLASSES.map((c) => [c.id, `${icon(c.id)}<b>${c.name}</b>`]), (cls) => {
    const move = allowed(MOVES.find((m) => m.id === state.move), cls) ? state.move : 'combo';
    state = { ...state, cls, move };
    reload();
  });
  options('moves', MOVES.map((m) => [m.id, `<b>${m.name}</b><span></span>`]), (move) => {
    state = { ...state, move };
    reload();
  });
  options('sets', SETS, (set) => {
    const at = lead()?.time ?? 0;
    state = { ...state, set };
    reload({ play: playing, at });
  });
  options('themes', Object.entries(THEMES).map(([id, t]) => [id, t.name]), (theme) => {
    state = { ...state, theme };
    for (const v of Object.values(views)) v.world.setTheme(theme);
    showState();
  });
  options('cams', CAMS.map((c) => [c.id, c.name]), (cam) => {
    state = { ...state, cam };
    Object.assign(orbit, CAMS.find((c) => c.id === cam));
    showState();
  });
  options('speeds', SPEEDS.map((s) => [s, `${s}x`]), (speed) => {
    state = { ...state, speed: Number(speed) };
    showState();
  });
  $('play').addEventListener('click', togglePlay);
  $('back').addEventListener('click', () => frameBy(-1));
  $('next').addEventListener('click', () => frameBy(1));
  $('seek').addEventListener('input', (ev) => {
    setPlaying(false);
    if (lead()) seekAll((ev.target.value / 1000) * lead().length);
  });
  $('bloom').addEventListener('change', (ev) => Object.values(views).forEach((v) => v.setBloom(ev.target.checked)));
  $('calm').addEventListener('change', () => reload());
  addEventListener('keydown', (ev) => {
    if (ev.target.closest('button, input') && ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    if (ev.target.matches?.('input[type=range]')) return;
    if (ev.key === ' ') {
      ev.preventDefault();
      togglePlay();
    } else if (ev.key === 'ArrowLeft') frameBy(-1);
    else if (ev.key === 'ArrowRight') frameBy(1);
  });
  new ResizeObserver(layout).observe($('stage'));
}

setSurfaceDetail(false);
$('credit').textContent = ICON_CREDIT;
$('calm').checked = reduced.matches;
if (reduced.matches) $('hint').textContent = 'เครื่องนี้ตั้งลดการเคลื่อนไหวไว้ ภาพจึงไม่สั่น เศษน้อยลง และเล่นรอบเดียว เอาเครื่องหมายออกเพื่อดูแบบเต็ม';
$('loop').checked = !reduced.matches; // เครื่องที่ตั้งลดการเคลื่อนไหวจะเล่นรอบเดียวแล้วหยุด
bind();
bindOrbit();
requestAnimationFrame(tick);
// เปิดหน้าด้วยภาพค้าง ผู้ใช้กดเล่นเอง · ?t= ใช้เปิดตรงช่วงที่อยากชี้ให้ดู
reload({ play: !reduced.matches && !query.has('t'), at: Number(query.get('t')) || (reduced.matches ? 0.45 : 0) });
