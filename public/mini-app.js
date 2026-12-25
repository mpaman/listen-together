// แอปที่ติดตั้งหดหน้าต่างตัวเองเป็นแถบเล็ก (Man เลือก 2026-12-25)
// แถบลอยเป็นหน้าต่างที่สองเสมอ ทาสก์บาร์จึงขึ้นสองอันและเว็บซ่อนไม่ได้ · หดตัวเองได้อันเดียว และใช้ปุ่มย่อของ Windows ได้เลย
// แลกกับการไม่ลอยทับโปรแกรมอื่น · แท็บธรรมดาหดไม่ได้เพราะมีแท็บอื่นอยู่ด้วย จึงยังใช้แถบลอย
import { APP_BAR_WIDTH, outerSize, SHEET_HEIGHT } from './mini-core.js';

const KEY = 'listen-together:app-size';
const APP_MODES = ['standalone', 'minimal-ui', 'window-controls-overlay'];
const EDGE = 12; // ระยะห่างจากขอบจอครั้งแรกที่หด
const TINY_HEIGHT = 250; // เตี้ยกว่านี้หน้าเต็มใช้งานไม่ได้
const OUTGROWN_HEIGHT = SHEET_HEIGHT + 160; // ผู้ใช้ลากหรือขยายจนไม่ใช่แถบแล้ว
const DEFAULT_SIZE = [1200, 800];

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const isRect = (value) => Array.isArray(value) && value.length === 4 && value.every(Number.isFinite);
const isSpot = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);

export const isAppWindow = (win = window) => APP_MODES.some((mode) => win.matchMedia(`(display-mode: ${mode})`).matches);

export function createAppBar({ win = window, storage = localStorage } = {}) {
  let { rect, spot, isBar: wasBar } = read();
  let isBar = false;
  let lift = 0; // เลื่อนขึ้นไปเท่าไรตอนยืดคิว หุบแล้วเลื่อนกลับเท่าเดิม

  function read() {
    try {
      const saved = JSON.parse(storage.getItem(KEY)) ?? {};
      const full = saved.rect ?? saved; // รุ่นก่อนเก็บขนาดไว้ล้วน ๆ
      return { rect: isRect(full) ? full : null, spot: isSpot(saved.spot) ? saved.spot : null, isBar: saved.isBar === true };
    } catch {
      return { rect: null, spot: null, isBar: false };
    }
  }
  function save() {
    try {
      storage.setItem(KEY, JSON.stringify({ rect, spot, isBar }));
    } catch { /* เก็บไม่ได้: เสียแค่การคืนขนาดหลังปิดแอปทั้งที่เป็นแถบอยู่ */ }
  }
  function place([x, y, width, height]) {
    win.resizeTo(width, height);
    win.moveTo(x, y);
  }
  const area = () => {
    const { availLeft = 0, availTop = 0, availWidth, availHeight } = win.screen;
    return { left: availLeft, top: availTop, right: availLeft + availWidth, bottom: availTop + availHeight };
  };
  function middle() {
    const { left, top, right, bottom } = area();
    const width = Math.min(DEFAULT_SIZE[0], right - left);
    const height = Math.min(DEFAULT_SIZE[1], bottom - top);
    return [left + Math.round((right - left - width) / 2), top + Math.round((bottom - top - height) / 2), width, height];
  }
  const isMaximized = () => win.outerWidth >= win.screen.availWidth && win.outerHeight >= win.screen.availHeight;

  /** หน้าเต็มติดอยู่ในหน้าต่างจิ๋ว (ปิดแอปตอนเป็นแถบ หรือขยายเต็มจอจากแถบแล้วกดคืนขนาด) */
  function recover() {
    if (!isBar && win.outerHeight <= TINY_HEIGHT) place(rect ?? middle());
  }

  if (isAppWindow(win)) {
    if (wasBar) {
      place(rect ?? middle());
      save();
    }
    recover();
  }

  return {
    isBar: () => isBar,
    isMaximized,
    /** ผู้ใช้กดขยายเต็มจอหรือลากจนใหญ่ แปลว่าอยากได้หน้าเต็ม */
    isOutgrown: () => isMaximized() || win.innerHeight > OUTGROWN_HEIGHT,
    recover,
    /** คืน false ถ้าเต็มจออยู่ เพราะ Chrome ไม่ยอมให้เว็บหดหน้าต่างที่ขยายเต็มจอ */
    enter() {
      if (isMaximized()) return false;
      rect = [win.screenX, win.screenY, win.outerWidth, win.outerHeight];
      isBar = true;
      lift = 0;
      save(); // เก็บก่อนหด เผื่อปิดแอปทั้งที่ยังเป็นแถบ
      const height = outerSize(win, false)[1];
      const { left, top, right, bottom } = area();
      const [x, y] = spot ?? [right - APP_BAR_WIDTH - EDGE, bottom - height - EDGE];
      place([clamp(x, left, right - APP_BAR_WIDTH), clamp(y, top, bottom - height), APP_BAR_WIDTH, height]);
      return true;
    },
    setTall(isTall) {
      const height = outerSize(win, isTall)[1];
      const { top, bottom } = area();
      const base = win.screenY + lift;
      lift = isTall ? Math.max(0, base - Math.max(top, Math.min(base, bottom - height))) : 0;
      place([win.screenX, base - lift, win.outerWidth, height]);
    },
    leave({ keepSize = false } = {}) {
      if (!isBar) return;
      if (!keepSize) spot = [win.screenX, win.screenY + lift];
      isBar = false;
      lift = 0;
      save();
      if (!keepSize) place(rect);
    },
  };
}
