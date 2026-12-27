// เมนูเล็กที่เด้งจากปุ่ม · ใช้ Popover ของเบราว์เซอร์ จึงปิดเองเมื่อแตะข้างนอกหรือกด Esc และไม่โดนกล่องอื่นบัง
const SVG = 'http://www.w3.org/2000/svg';
const GAP = 6;
const EDGE = 8;

export function svgIcon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

export const menuItem = (icon, label, action) => ({ icon, label, action });

// ชิดขวาของปุ่ม · ที่ด้านล่างไม่พอให้เด้งขึ้นด้านบน
export function menuPlace(anchor, menu, screen) {
  const left = Math.max(EDGE, Math.min(anchor.right - menu.width, screen.width - menu.width - EDGE));
  const below = anchor.bottom + GAP;
  const fits = below + menu.height <= screen.height - EDGE;
  return { left, top: fits ? below : Math.max(EDGE, anchor.top - GAP - menu.height) };
}

function menuButton(menu, { icon, label, action }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'menuitem');
  const text = document.createElement('span');
  text.textContent = label;
  button.append(svgIcon(icon), text);
  button.onclick = () => {
    menu.hidePopover();
    action();
  };
  return button;
}

function moveFocus(event) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const buttons = [...event.currentTarget.children];
  const step = event.key === 'ArrowDown' ? 1 : -1;
  buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
}

export function openMenu(anchor, items) {
  const menu = document.getElementById('lib-menu');
  // วัดก่อนเปิด เพราะปุ่มอาจถูกวาดใหม่ระหว่างนี้
  const from = anchor.getBoundingClientRect();
  if (menu.matches(':popover-open')) menu.hidePopover();
  menu.replaceChildren(...items.map(item => menuButton(menu, item)));
  menu.onkeydown = moveFocus;
  menu.showPopover();
  const { left, top } = menuPlace(from, { width: menu.offsetWidth, height: menu.offsetHeight }, { width: innerWidth, height: innerHeight });
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  menu.firstElementChild?.focus({ preventScroll: true });
}
