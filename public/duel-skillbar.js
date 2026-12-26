// แถบสกิล Q / R / V + ขีดของอาชีพ ใต้จอตอนสู้ · รับค่าจาก lounge-duel.js มาวาดอย่างเดียว ไม่ตัดสินอะไร
import { GAUGE, PASSIVES, SKILLS, SLOTS } from './arena-rules.js';

export const skillImage = (key) => `/img/skills/${key}.webp`;

export const SKILLBAR_HTML = SLOTS.map((slot) => `
      <div class="duel-skill" data-slot="${slot}" hidden>
        <span class="duel-skill-art"><img alt="" width="192" height="192" draggable="false"><i class="fill"></i><i class="sweep"></i><b class="sec"></b><kbd></kbd><em class="ult-tag" hidden>พร้อม</em></span>
        <span class="duel-skill-nm"></span>
      </div>`).join('');
export const PASSIVE_HTML = '<div class="duel-passive" hidden><span></span><i class="pips" aria-hidden="true"></i></div>';

const secText = (ms) => (ms <= 0 ? '' : ms < 3000 ? (ms / 1000).toFixed(1) : String(Math.ceil(ms / 1000)));
const put = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

export function createSkillBar(root) {
  const tiles = Object.fromEntries(SLOTS.map((slot) => [slot, root.querySelector(`.duel-skill[data-slot="${slot}"]`)]));
  const passive = root.querySelector('.duel-passive');
  const pips = passive.querySelector('.pips');

  // พร้อมใช้พอดี = วาบขอบหนึ่งครั้ง ให้รู้โดยไม่ต้องอ่านเลข
  function setCooling(tile, cooling) {
    if (tile.classList.contains('is-cd') && !cooling) {
      tile.classList.remove('is-ready');
      void tile.offsetWidth; // เริ่มแอนิเมชันใหม่
      tile.classList.add('is-ready');
    }
    tile.classList.toggle('is-cd', cooling);
  }
  function drawTimed(tile, { left, total }, { empty, again }) {
    tile.style.setProperty('--p', (again ? 0 : left / Math.max(1, total)).toFixed(3));
    put(tile.querySelector('.sec'), again ? 'กดซ้ำ' : secText(left));
    setCooling(tile, left > 0 && !again);
    tile.classList.toggle('is-empty', Boolean(empty) && left <= 0);
    tile.classList.toggle('is-again', Boolean(again));
  }
  function drawGauge(tile, gauge) {
    const k = Math.min(1, gauge / GAUGE.max);
    tile.style.setProperty('--g', k.toFixed(3));
    put(tile.querySelector('.sec'), k >= 1 ? '' : `${Math.floor(k * 100)}%`);
    if (k >= 1 && !tile.classList.contains('is-full')) setCooling(tile, true); // เพิ่งเต็ม = วาบหนึ่งครั้ง
    setCooling(tile, false);
    tile.classList.toggle('is-full', k >= 1);
    tile.querySelector('.ult-tag').hidden = k < 1;
  }

  return {
    // อาชีพ/ปุ่ม/ชุดสกิลเปลี่ยน → รูป ชื่อ และจำนวนขีดชุดใหม่ · skills = { q, r, v } ที่คนนี้ใส่มา
    setClass(cls, color, keys, skills) {
      for (const slot of SLOTS) {
        const tile = tiles[slot];
        const key = skills[slot];
        tile.hidden = !key; // อาชีพที่ยังไม่มีไม้ตาย = ไม่โชว์ช่องเปล่า
        if (!key) continue;
        const s = SKILLS[key];
        tile.className = `duel-skill${s.gauge ? ' is-ult' : ''}`;
        tile.style.setProperty('--cls', color);
        tile.querySelector('img').src = skillImage(key);
        put(tile.querySelector('kbd'), keys[slot]);
        put(tile.querySelector('.duel-skill-nm'), s.name);
      }
      const p = PASSIVES[cls];
      passive.hidden = !p;
      if (!p) return;
      passive.style.setProperty('--cls', color);
      passive.title = p.text;
      put(passive.querySelector('span'), p.name);
      pips.innerHTML = '<b></b>'.repeat(p.max);
    },
    // cds = { q: { left, total }, r: … } ms · emptySlot = ช่องที่เงื่อนไขยังไม่ครบ · aimSlot = ช่องที่กดค้างดูระยะ · swapSlot = ช่องที่กดซ้ำได้ตอนนี้
    render({ cds, gauge, stack, emptySlot, swapSlot, aimSlot }) {
      for (const slot of SLOTS) tiles[slot].classList.toggle('is-aim', slot === aimSlot);
      for (const slot of ['q', 'r']) drawTimed(tiles[slot], cds[slot], { empty: slot === emptySlot, again: slot === swapSlot });
      drawGauge(tiles.v, gauge);
      [...pips.children].forEach((pip, i) => pip.classList.toggle('is-on', i < stack));
      passive.classList.toggle('is-max', stack > 0 && stack >= pips.children.length);
    },
  };
}
