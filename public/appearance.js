// สีเน้นกับความโปร่งของแผงที่ผู้ใช้เลือกเอง · ค่าว่าง = ใช้ของธีม
import { contrast, hexToRgb, readable } from './color-math.js';

export const ACCENT_KEY = 'listen-together:accent'; // '#rrggbb/80' = สี กับความทึบเป็น %
export const GLASS_KEY = 'listen-together:glass'; // ความโปร่งของแผงเป็น %
export const GLASS_DEFAULT = 40; // เท่าแผงของ Apple Music
export const GLASS_MAX = 85;
export const ALPHA_MIN = 30; // จางกว่านี้มองไม่เห็นไอคอน
const LIVE_AREAS = '.side, .transport, .panel, #settings'; // ส่วนที่เห็นสีเปลี่ยนตอนเปิดหน้าตั้งค่า
const SETTLE_MS = 140; // หยุดลากเท่านี้ค่อยลงสีทั้งหน้า
const VISIBLE = 3; // เกณฑ์ WCAG ของไอคอนและตัวหนังสือใหญ่
const THEME_BG = { light: [243, 243, 244], dark: [46, 46, 48] };
const VARS = ['--accent-text', '--amber', '--amber-hover', '--on-accent'];

const within = (value, low, high) => Math.min(high, Math.max(low, value));

export function parseAccent(text) {
  const [hex, alpha] = String(text ?? '').split('/');
  if (!hexToRgb(hex)) return null;
  const percent = Number(alpha);
  return { hex: hex.toLowerCase(), alpha: within(alpha && Number.isFinite(percent) ? percent : 100, ALPHA_MIN, 100) };
}
export function parseGlass(text) {
  const value = Number(text);
  return text && Number.isFinite(value) ? within(value, 0, GLASS_MAX) : GLASS_DEFAULT;
}

/** ค่า CSS ของสีที่เลือกในธีมนั้น */
export function accentVars({ hex, alpha }, theme) {
  const solid = readable(hexToRgb(hex), THEME_BG[theme] ?? THEME_BG.light, VISIBLE).map(Math.round);
  const ink = contrast(solid, [255, 255, 255]) >= contrast(solid, [0, 0, 0]) ? '#ffffff' : '#000000';
  const text = `rgb(${solid.join(' ')} / ${alpha}%)`;
  const plain = `rgb(${solid.join(' ')})`;
  return Object.fromEntries(VARS.map((name, i) => [name, [text, plain, plain, ink][i]]));
}

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* โหมดส่วนตัว: ใช้ได้แค่รอบนี้ */ }
}

export function createAppearance() {
  const { style } = document.body;
  const root = document.documentElement;
  let accent = parseAccent(read(ACCENT_KEY));
  let glass = parseGlass(read(GLASS_KEY));

  // เขียนที่ body ตรง ๆ เพราะหน้ากำลังเล่นตั้งสีตามปกที่ body เหมือนกัน สีที่ผู้ใช้เลือกต้องชนะ
  let settle = 0;
  let live = [];
  const values = () => ({ ...(accent && accentVars(accent, root.dataset.theme)), '--glass': `${100 - glass}%` });
  function put(target, vars) {
    for (const name of [...VARS, '--glass']) {
      if (vars[name]) target.setProperty(name, vars[name]);
      else target.removeProperty(name);
    }
  }
  function paint() {
    clearTimeout(settle);
    put(style, values());
    for (const node of live) put(node.style, {});
    live = [];
  }
  // ระหว่างลาก เปลี่ยนที่ body ทุกเฟรมทำให้คิดสไตล์ทั้งหน้าใหม่แล้วกระตุก จึงลงเฉพาะส่วนที่เห็นก่อน
  function paintLive() {
    if (!live.length) live = [...document.querySelectorAll(LIVE_AREAS)];
    const vars = values();
    for (const node of live) put(node.style, vars);
    clearTimeout(settle);
    settle = setTimeout(paint, SETTLE_MS);
  }
  new MutationObserver(paint).observe(root, { attributeFilter: ['data-theme'] });
  paint();

  return {
    accent: () => accent,
    glass: () => glass,
    // ลองดูก่อน ยังไม่เก็บ · reload() = กลับไปค่าที่บันทึกไว้
    tryAccent(next) {
      accent = next;
      if (next) paintLive();
      else paint();
    },
    tryGlass(next) {
      glass = next;
      paintLive();
    },
    // เก็บค่าว่างแทนการลบ บัญชีจะได้รู้ว่าผู้ใช้กลับไปใช้สีของธีม ไม่ใช่ยังไม่เคยตั้ง
    save() {
      write(ACCENT_KEY, accent ? `${accent.hex}/${Math.round(accent.alpha)}` : '');
      write(GLASS_KEY, String(glass));
    },
    reload() {
      accent = parseAccent(read(ACCENT_KEY));
      glass = parseGlass(read(GLASS_KEY));
      paint();
    },
  };
}
