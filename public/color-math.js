// คำนวณสีล้วน ๆ ของตัวเลือกสีในหน้าตั้งค่า · rgb เป็น 0..255 · hsv: h 0..360, s กับ v 0..1
export function hexToRgb(hex) {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(String(hex ?? '').trim());
  return match && match.slice(1).map((part) => parseInt(part, 16));
}
export const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

export function hsvToRgb({ h, s, v }) {
  const at = (n) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return [at(5), at(3), at(1)];
}

export function rgbToHsv([r, g, b]) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: h * 60, s: max ? d / max : 0, v: max / 255 };
}

const linear = (v) => (v <= 10.31475 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const STEPS = 40;
/** สีที่กลืนกับพื้น (ขาวบนขาว ดำบนดำ) ขยับหาตัวหนังสือทีละนิดจนพอมองเห็น · สีที่เห็นชัดอยู่แล้วไม่แตะ */
export function readable(rgb, bg, min) {
  const end = luminance(bg) > 0.3 ? 0 : 255;
  for (let i = 0; i <= STEPS; i += 1) {
    const mixed = rgb.map((v) => v + (end - v) * (i / STEPS));
    if (contrast(mixed, bg) >= min) return mixed;
  }
  return [end, end, end];
}
