// โครงหน้าเว็บ: เมนูซ้าย หน้ากลาง แผงคิวขวา และแผ่น "กำลังเล่น" บนมือถือ
// ตัวเล่น YouTube ห้ามถูกย้ายใน DOM (เพลงสะดุด) การเปลี่ยนหน้าจึงแค่สลับ data-page บน body แล้วให้ CSS ย้ายตำแหน่ง
import { move } from './motion.js';
import { bindShellSwipe } from './shell-swipe.js';

const $ = (id) => document.getElementById(id);
const PHONE = matchMedia('(max-width: 700px)');
const WIDE = matchMedia('(min-width: 1081px)');
const SIDE_KEY = 'listen-together:side';
const PANEL_KEY = 'listen-together:panel';
const EDGE_PX = 40;

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* โหมดส่วนตัว: จำได้แค่รอบนี้ */ } };

/** ไม่มีแถบเลื่อน ใช้ขอบจางบอกว่ายังมีต่อ · ความจางลดเหลือศูนย์เมื่อสุดทาง */
export function fadeEdges(box) {
  const shown = {};
  // กลางหน้าค่าเท่าเดิมตลอด เขียนซ้ำทุกเฟรมที่เลื่อนมีแต่เสียเวลา
  const put = (name, px) => {
    if (shown[name] === px) return;
    shown[name] = px;
    box.style.setProperty(name, `${px}px`);
  };
  const mark = () => {
    const { scrollTop, scrollHeight, clientHeight } = box;
    put('--ft', Math.min(EDGE_PX, Math.max(0, scrollTop)));
    put('--fb', Math.max(0, Math.min(EDGE_PX, scrollHeight - clientHeight - scrollTop)));
  };
  box.classList.add('fade-scroll');
  box.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(box);
  new MutationObserver(mark).observe(box, { childList: true });
  return mark;
}

export function createShell({ onPage, onPanel }) {
  const { body } = document;
  const pages = [...document.querySelectorAll('.page')];
  let page = body.dataset.page;
  let back = 'home'; // หน้าที่จะกลับไปเมื่อย่อแผ่นกำลังเล่น
  let turn = 0;

  function show(next) {
    page = next;
    body.dataset.page = next;
    for (const node of pages) node.hidden = node.dataset.page !== next;
    const label = next === 'play' ? 'ย่อกลับหน้าเดิม' : 'เปิดหน้ากำลังเล่น';
    $('float-open').title = label;
    $('float-open').setAttribute('aria-label', label);
    markLinks();
    onPage(next);
  }

  // สามแถวของคลังไปหน้าเดียวกัน แยกด้วย data-lib
  function markLinks() {
    const shown = page === 'stats' ? 'lib' : page; // หน้าสรุปเป็นหน้าลูกของประวัติการฟัง เมนูจึงยังบอกว่าอยู่ในคลัง
    for (const link of document.querySelectorAll('[data-go]')) {
      const here = link.dataset.go === shown && (!link.dataset.lib || link.dataset.lib === body.dataset.lib);
      if (here) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  async function go(next, { instant = false } = {}) {
    if (next === page) {
      pages.find((node) => !node.hidden)?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const mine = (turn += 1);
    const was = page;
    if (next !== 'play') back = next;
    const app = $('app');
    if (PHONE.matches && was === 'play' && !instant) {
      await move(app, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { ms: 260 });
      if (mine !== turn) return;
    }
    show(next);
    app.scrollTop = 0;
    if (instant) return;
    if (PHONE.matches && next === 'play') await move(app, [{ transform: 'translateY(100%)' }, { transform: 'none' }]);
    else {
      // ขยับเฉพาะเนื้อใน ห้ามขยับกล่องที่ครอบตัวเล่น เพราะจอลอยจะหลุดตำแหน่งระหว่างเคลื่อน
      const target = next === 'play' ? document.querySelector('.now') : pages.find((node) => !node.hidden);
      move(target, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }]);
    }
  }

  // ---------- หุบ/กางเมนูซ้ายและแผงขวา ----------
  let side = read(SIDE_KEY);
  let panel = read(PANEL_KEY) ?? 'on';
  function paint() {
    const open = (side ?? (WIDE.matches ? 'on' : 'off')) === 'on';
    body.dataset.side = open ? 'on' : 'off';
    body.dataset.panel = panel;
    const sideLabel = open ? 'หุบเมนู' : 'กางเมนู';
    $('side-toggle').title = sideLabel;
    $('side-toggle').querySelector('.lab').textContent = sideLabel;
    $('side-toggle').setAttribute('aria-expanded', String(open));
    const panelLabel = panel === 'on' ? 'หุบคิว' : 'กางคิว';
    $('panel-toggle').title = panelLabel;
    $('panel-toggle').setAttribute('aria-label', panelLabel);
    $('panel-toggle').setAttribute('aria-expanded', String(panel === 'on'));
  }
  const sideWidth = () => parseFloat(getComputedStyle(body).getPropertyValue('--l')) || 0;
  function setPanel(next) {
    panel = next;
    write(PANEL_KEY, next);
    paint();
    onPanel();
  }
  function setSide(next) {
    side = next;
    write(SIDE_KEY, side);
    const was = sideWidth();
    paint();
    // หน้าแรกมีปกเยอะ ขยับ padding ทีละเฟรมต้องวาดใหม่ทั้งหมด จึงวางที่ใหม่เลยแล้วเลื่อนด้วย transform
    const from = `translateX(${was - sideWidth()}px)`;
    if (page === 'home') for (const row of $('page-home').children) move(row, [{ transform: from }, { transform: 'none' }]);
  }
  $('side-toggle').addEventListener('click', () => setSide(body.dataset.side === 'on' ? 'off' : 'on'));
  // แถบใสที่ขอบขวา: แผงหุบแล้วไม่เหลือตัวให้ปัด และถ้าจับที่หน้าแรกตรง ๆ จะแย่งนิ้วกับชั้นปก (shell.css)
  const edge = Object.assign(document.createElement('div'), { className: 'swipe-edge' });
  $('app').append(edge);
  bindShellSwipe($('app'), {
    zoneOf(target) {
      if (PHONE.matches || body.classList.contains('is-gaming') || target.closest('.game, .transport, input, textarea')) return null;
      if (target === edge) return 'edge';
      if (target.closest('.side')) return 'side';
      if (target.closest('.panel')) return 'panel';
      return page === 'play' && target.closest('.stage') ? 'stage' : null;
    },
    state: () => ({ side: body.dataset.side, panel }),
    apply: (which, next) => (which === 'side' ? setSide(next) : setPanel(next)),
  });
  $('panel-toggle').addEventListener('click', () => setPanel(panel === 'on' ? 'off' : 'on'));
  $('panel-close').addEventListener('click', () => setPanel('off'));
  WIDE.addEventListener('change', paint);

  for (const link of document.querySelectorAll('[data-go]')) link.addEventListener('click', () => go(link.dataset.go));
  // กดปกในแถบเล่น: ขยายเป็นหน้ากำลังเล่น กดซ้ำย่อกลับหน้าเดิม
  $('float-song').addEventListener('click', () => go(page === 'play' ? back : 'play'));
  // วงโฟกัสขึ้นเฉพาะคนที่ใช้คีย์บอร์ด · เบราว์เซอร์ขึ้นให้ด้วยเมื่อคลิกปุ่มแล้วไปกดคีย์อื่น วงเลยค้างรอบไอคอน
  document.addEventListener('keydown', (e) => e.key === 'Tab' && document.documentElement.setAttribute('data-keys', ''));
  document.addEventListener('pointerdown', () => document.documentElement.removeAttribute('data-keys'));
  $('sheet-down').addEventListener('click', () => go(back));
  for (const node of pages) fadeEdges(node);
  fadeEdges($('queue'));
  fadeEdges($('chat-log'));
  paint();
  show(page);

  return {
    go,
    markLinks,
    page: () => page,
    panelShown: () => (PHONE.matches ? page === 'play' : panel === 'on'),
    /** พาไปเห็นแผงขวา · มือถือแผงอยู่ใต้หน้ากำลังเล่น */
    async openPanel() {
      if (!PHONE.matches) return setPanel('on');
      await go('play');
      $('panel').scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
  };
}
