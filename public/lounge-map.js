import { HALF_X, HALF_Z, SPOTS } from './lounge-terrain.js';
import { createRouter } from './lounge-route.js';

function element(tag, className, parent, text = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  if (tag === 'button') el.type = 'button';
  parent.append(el);
  return el;
}

export function createMap(container, landscape, blocks, navigate) {
  const route = createRouter(blocks, landscape.road);
  const toggle = element('button', 'world-mini', container);
  toggle.title = 'แผนที่ (M)';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.setAttribute('aria-haspopup', 'dialog');
  const mini = element('canvas', '', toggle);
  mini.width = 252; mini.height = 198;
  const dialog = element('dialog', 'world-chart', container);
  dialog.setAttribute('aria-label', 'แผนที่ลานฟังเพลง');
  const head = element('header', '', dialog);
  element('strong', '', head, 'เดินไปที่ไหน');
  const close = element('button', '', head, 'ปิด');
  const body = element('div', 'world-grid', dialog);
  const chart = element('canvas', '', body);
  chart.width = 1008; chart.height = 792;
  const list = element('div', 'world-spots', body);
  const spots = Object.values(SPOTS);
  let player, friends, last = -Infinity;

  function paint(cv) {
    const ctx = cv.getContext('2d');
    ctx.drawImage(landscape.chart(), 0, 0, cv.width, cv.height);
    const px = x => (x / HALF_X + 1) * cv.width / 2;
    const pz = z => (z / HALF_Z + 1) * cv.height / 2;
    function dot(pos, r, color) {
      ctx.beginPath();
      ctx.arc(px(pos.x), pz(pos.z), r, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#15182a';
      ctx.lineWidth = cv === mini ? 3 : 4;
      ctx.stroke();
    }
    if (cv === chart) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 26px sans-serif';
      spots.forEach((spot, i) => {
        dot(spot, 22, '#fffdf8');
        ctx.fillStyle = '#15182a';
        ctx.fillText(i + 1, px(spot.x), pz(spot.z) + 1);
      });
    }
    for (const friend of friends) {
      if (friend !== player && friend.av.root.visible) dot(friend.pos, cv === mini ? 6 : 10, '#58dcff');
    }
    ctx.save();
    ctx.translate(px(player.pos.x), pz(player.pos.z));
    ctx.rotate(Math.PI - player.ry);
    const scale = cv === mini ? 1 : 1.7;
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(10, 10); ctx.lineTo(0, 6); ctx.lineTo(-10, 10); ctx.closePath();
    ctx.fillStyle = '#ed3345'; ctx.fill();
    ctx.strokeStyle = '#fffdf8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  function open() {
    if (dialog.open) return dialog.close();
    if (toggle.hidden || !player) return;
    paint(chart);
    dialog.showModal();
  }
  toggle.onclick = open;
  close.onclick = () => dialog.close();
  // Esc ปิดแค่แผนที่ ไม่ให้ปุ่มเดียวกันไปปิดหน้าเกมหรือออกจากเต็มจอ
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
  dialog.onclose = () => container.focus({ preventScroll: true });
  for (const [i, spot] of spots.entries()) {
    const button = element('button', '', list);
    element('b', '', button, String(i + 1));
    element('span', '', button, spot.name);
    button.onclick = () => {
      dialog.close();
      navigate(from => route(from, spot));
    };
  }
  return {
    open,
    active: () => dialog.open,
    update(now, me, avatars, hide) {
      toggle.hidden = hide || !me;
      if (toggle.hidden) {
        if (dialog.open) dialog.close();
        return;
      }
      if (now - last < 150) return;
      last = now;
      player = me;
      // เก็บรายการไว้ใช้ซ้ำตอนเปิดแผนที่ระหว่างเฟรม
      friends = Array.from(avatars.values());
      paint(dialog.open ? chart : mini);
    },
  };
}
