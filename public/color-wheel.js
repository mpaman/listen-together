// วงล้อสี: มุม = เฉด ระยะจากกลาง = ความสด · แถบแยกคุมความสว่างกับความทึบ
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from './color-math.js';

const $ = (id) => document.getElementById(id);
const KEY_STEP = { hue: 6, sat: 0.05 };
const SWATCHES = [['ขาว', '#ffffff'], ['ดำ', '#111113'], ['แดง', '#e5484d'], ['ส้ม', '#ff8468'], ['เหลือง', '#f5c542'], ['เขียว', '#3ecf8e'], ['ฟ้า', '#3ea6ff'], ['ม่วง', '#a78bfa'], ['ชมพู', '#ff6fae']];

/** onPick({ hex, alpha }) ระหว่างลากและตอนเลือก */
export function createColorWheel({ onPick }) {
  const wheel = $('wheel');
  const dot = $('wheel-dot');
  const [light, alpha, hexBox] = [$('wheel-light'), $('wheel-alpha'), $('wheel-hex')];
  let color = { h: 0, s: 0, v: 1 };

  const hexNow = () => rgbToHex(hsvToRgb(color));

  function paint() {
    const angle = (color.h * Math.PI) / 180;
    dot.style.left = `${50 + Math.cos(angle) * color.s * 50}%`;
    dot.style.top = `${50 + Math.sin(angle) * color.s * 50}%`;
    const hex = hexNow();
    dot.style.background = hex;
    wheel.style.setProperty('--dim', String(1 - color.v));
    light.value = String(Math.round(color.v * 100));
    light.style.setProperty('--track', `linear-gradient(90deg, #000, ${rgbToHex(hsvToRgb({ ...color, v: 1 }))})`);
    alpha.style.setProperty('--track', `linear-gradient(90deg, transparent, ${hex})`);
    $('wheel-light-out').textContent = `${light.value}%`;
    $('wheel-alpha-out').textContent = `${alpha.value}%`;
    if (document.activeElement !== hexBox) hexBox.value = hex;
    wheel.setAttribute('aria-valuenow', String(Math.round(color.h)));
    wheel.setAttribute('aria-valuetext', `เฉด ${Math.round(color.h)} องศา ความสด ${Math.round(color.s * 100)}% สี ${hex}`);
    for (const node of $('wheel-swatches').querySelectorAll('[data-hex]')) node.setAttribute('aria-pressed', String(node.dataset.hex === hex));
  }

  function pick(next) {
    color = { ...color, ...next };
    paint();
    onPick({ hex: hexNow(), alpha: Number(alpha.value) });
  }
  const pickHex = (hex) => {
    const { h, s, v } = rgbToHsv(hexToRgb(hex));
    pick({ h: s ? h : color.h, s, v }); // ขาวดำไม่มีเฉด คงมุมเดิมไว้
  };

  function drag(e) {
    const box = wheel.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const next = { h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y) * 2) };
    // เริ่มจากสีดำแล้วลากวงล้อ ต้องได้สีที่เห็นในวง ไม่ใช่ดำเหมือนเดิม
    pick(color.v < 0.15 ? { ...next, v: 1 } : next);
  }
  wheel.addEventListener('pointerdown', (e) => {
    wheel.setPointerCapture(e.pointerId);
    drag(e);
  });
  wheel.addEventListener('pointermove', (e) => wheel.hasPointerCapture(e.pointerId) && drag(e));
  wheel.addEventListener('keydown', (e) => {
    const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const reach = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!turn && !reach) return;
    e.preventDefault();
    if (turn) pick({ h: (color.h + turn * KEY_STEP.hue + 360) % 360 });
    else pick({ s: Math.min(1, Math.max(0, color.s + reach * KEY_STEP.sat)) });
  });
  light.addEventListener('input', () => pick({ v: Number(light.value) / 100 }));
  alpha.addEventListener('input', () => pick({}));
  hexBox.addEventListener('input', () => hexToRgb(hexBox.value) && pickHex(hexBox.value));
  hexBox.addEventListener('blur', paint);

  $('wheel-swatches').prepend(...SWATCHES.map(([label, hex]) => {
    const node = document.createElement('button');
    Object.assign(node, { type: 'button', className: 'tint-pick', title: label });
    node.dataset.hex = hex;
    node.setAttribute('aria-label', label);
    node.style.setProperty('--c', hex);
    node.addEventListener('click', () => pickHex(hex));
    return node;
  }));
  // หลอดดูดสีมีเฉพาะ Chrome กับ Edge บนคอม
  $('wheel-drop').hidden = !globalThis.EyeDropper;
  $('wheel-drop').addEventListener('click', async () => {
    const { sRGBHex } = await new globalThis.EyeDropper().open().catch(() => ({})); // กด Esc = ไม่เลือก
    if (hexToRgb(sRGBHex)) pickHex(sRGBHex);
  });

  return {
    show({ hex, alpha: percent }) {
      alpha.value = String(percent);
      const { h, s, v } = rgbToHsv(hexToRgb(hex));
      color = { h: s ? h : color.h, s, v };
      paint();
    },
  };
}
