// แผงลอยบนลาน 3D: วิธีเล่น (ปุ่ม ?) · แต่งตัว · เมนูประลอง · ตั้งค่าปุ่ม
// เปิดได้ทีละแผง · Esc/ปุ่ม X ปิดแล้วคืน focus ให้ปุ่มที่กดเปิด · ไม่ปิดเมื่อคลิกฉาก (แต่งตัวอยู่ก็หมุนกล้องดูตัวเองได้)
import { AUTO, onSettings, SENS, setSettings, settings, TIERS } from './lounge-settings.js';
import { attackSpec, CHARGES, CLASS_CHARGE, CLASS_HP, CLASS_KINDS, CLASS_NAMES, CLASS_SKILL, cleanClass, COMBOS, PERFECT_BLOCK, RIPOSTE, SHIELD, SKILLS, STAMINA, WEAPONS, WEAPON_KINDS } from './arena-rules.js';
import { ICON_CREDIT, icon as gameIcon } from './game-icons.js';
import { CLASS_COLORS } from './lounge-duel.js';
import { BODY_COLORS, LOOK_PARTS } from './lounge-avatar.js';
import { BACK_NAMES } from './lounge-outfit.js';
import { CLASSES } from './lounge-model.js';
import { KEY_ACTIONS, canBind, keyLabel, keyOf, labelOf, mouseSwapped, onKeysChange, resetKeys, setKey, setMouseSwap } from './keybinds.js';

// คอม = มีเมาส์และ hover ได้ (แล็ปท็อปจอสัมผัสก็นับเป็นคอมเพราะ pointer หลักยังเป็นเมาส์/ทัชแพด)
export const desktopQuery = matchMedia('(hover: hover) and (pointer: fine)');
export const isDesktop = () => desktopQuery.matches;

// ส่วนที่เลือกได้ในหน้าแต่งตัว (ลำดับ = ลำดับแถว)
// ตัวละครเป็นโมเดล 3D (Man 11-28: เลือกคลาส 5 แบบ แล้วแต่งต่อได้แบบตัวกล่องเดิม) · ความหมายของตัวเลขดู lounge-model.js § แต่งตัว
// หน้า/สีผิวไม่มีแล้ว: หน้าโมเดลวาดอยู่ใน texture เดียวกับผม ย้อมสีผิวจะย้อมผมกับตาไปด้วย
const COLOR_NAMES = ['สีเดิม', 'แดง', 'ฟ้า', 'เขียว', 'เหลืองทอง', 'ม่วงชมพู', 'ฟ้าอ่อน', 'ส้ม', 'เทา', 'เขียวเข้ม', 'ม่วงเข้ม'];
const HAT_NAMES = ['ของตัวละคร', 'หมวกไหมพรม', 'หมวกแก๊ป', 'หมวกปาร์ตี้', 'หูแมว', 'หูฟัง', 'มงกุฎ', 'ไม่ใส่'];
const colorSwatch = (i) => (i > 0 ? `#${BODY_COLORS[i - 1].toString(16).padStart(6, '0')}` : null);
const PARTS = [
  { key: 'cls', label: 'ตัวละคร', names: CLASSES.map((c) => c.name) },
  { key: 'body', label: 'สีเสื้อ', names: COLOR_NAMES, swatch: colorSwatch },
  { key: 'outfit', label: 'สีผ้าคลุม', names: COLOR_NAMES, swatch: colorSwatch },
  { key: 'hat', label: 'หมวก', names: HAT_NAMES },
  { key: 'back', label: 'ของบนหลัง', names: BACK_NAMES },
];

// ---------- วิธีเล่น ----------
// แถว = [ไอคอน, ปุ่มที่กด (keycap), คำอธิบาย] · ปุ่มที่ตั้งเองได้ดึงจาก keybinds.js ทุกครั้งที่เปิด
function desktopGuide() {
  const k = labelOf;
  const move = [k('up'), k('left'), k('down'), k('right')];
  const [hit, guard] = mouseSwapped() ? ['คลิกขวา', 'คลิกซ้ายค้าง'] : ['คลิกซ้าย', 'คลิกขวาค้าง'];
  return [
    ['ลานฟังเพลง', [
      ['i-mouse', ['คลิกพื้น'], 'เดินไปตรงนั้น · คลิกโซฟา = นั่ง'],
      ['i-locate', move, 'เดิน (ใช้ลูกศรก็ได้) · กด Shift ค้าง = วิ่ง'],
      ['i-jump', [k('jump')], 'กระโดด ปีนขึ้นที่สูงได้'],
      ['i-punch', [k('attack')], 'ต่อยคนข้างหน้า'],
      ['i-sit', ['E'], 'นั่ง / ลุก'],
      ['i-drop', ['G'], 'วางของที่ถือ (เดินทับของบนพื้น = เก็บเอง)'],
      ['i-mouse', ['คลิกขวาลาก'], 'หมุนกล้อง · R = กลับมุมเดิม'],
      ['i-plus', ['ล้อเมาส์', '+', '−'], 'ซูมเข้า / ออก'],
      ['i-note', [], 'ยืนบนพรมแดงตอนเพลงเล่น = เต้นเอง'],
      ['i-spark', ['P'], 'โชว์ FPS'],
    ]],
    ['ปุ่มด้านล่าง', [
      ['i-wave', [], 'อีโมต: โบกมือ เต้น หัวเราะ ฯลฯ ทุกคนในห้องเห็น'],
      ['i-sword', [], 'ประลอง: เลือกอาชีพ · หาคู่ (คนจริง) · สู้กับ NPC · ลองอาชีพ'],
      ['i-dice', [], 'สุ่มตัวละครใหม่ทั้งตัว'],
      ['i-shirt', [], 'แต่งตัวเอง เลือกทีละส่วน'],
      ['i-keyboard', [], 'ตั้งค่า: ความไวเมาส์ / คุณภาพภาพ / เปลี่ยนปุ่มเอง'],
    ]],
    ['ในลานประลอง', [
      ['i-expand', [k('fullscreen')], 'เต็มจอ + ล็อกเมาส์ (เมาส์หมุนกล้อง ไม่หลุดขอบจอ) · Esc ออก'],
      ['i-mouse', [hit, k('attack')], 'โจมตีด้วยอาวุธที่ถือ (คู่อยู่ใกล้ หันไปหาให้เอง) · ไม่ใช้สตามินา'],
      ['i-sword', [hit, k('attack')], 'กดติดกัน = คอมโบ 3 จังหวะ ท่าเปลี่ยนทุกครั้ง · ที่ 3 แรงสุด · โดนตี/กลิ้ง/ช้าไป = เริ่มใหม่'],
      ['i-spark', [`${hit}ค้าง`], 'ชาร์จท่าพิเศษของอาชีพ (เดินช้า) · ค้างนานยิ่งแรง · ปล่อยเร็วไป = ยกเลิก · โดนตีระหว่างชาร์จ = หลุด'],
      ['i-shield', [guard, k('block')], `ยกการ์ดบล็อก ลดดาเมจจากด้านหน้า (เดินช้าลง)${CLASS_KINDS.includes('shield') ? ` · โล่ใหญ่บล็อกแล้วโดนแค่ ${SHIELD.chip} แต่ใช้สตามินา ${SHIELD.cost} ต่อครั้ง` : ''}`],
      ['i-spark', [guard, k('block')], `ยกการ์ดตอนท่าคู่ใกล้เข้า (ไม่เกิน ${PERFECT_BLOCK.window / 1000} วิ) = ปัด ไม่เสียเลือด คนตีเสียหลัก ${PERFECT_BLOCK.stun / 1000} วิ · กดรัวไม่ได้ผล`],
      ['i-sword', [hit, k('attack')], `บล็อกได้แล้วตีภายใน ${RIPOSTE.window / 1000} วิ = สวนกลับ ง้างเร็วขึ้น แรงขึ้นครึ่งหนึ่ง (เพิ่มสูงสุด +${RIPOSTE.cap})`],
      ['i-target', [k('lockon')], 'ล็อกเป้า: ตีท่าไหนก็พุ่งไปที่คู่เสมอ (กล้องหมุนเองได้ตามปกติ) · กดอีกทีปลด'],
      ['i-roll', [k('roll')], `กลิ้งหลบ ช่วงแรกโดนอะไรไม่เข้า (สตามินา ${STAMINA.roll})`],
      ['i-spark', [k('skill')], 'ใช้สกิลอาชีพ (ช่องขวาล่าง · วงมืดหมุน + ตัวเลข = ยังคูลดาวน์)'],
      ['i-jump', [k('jump')], 'กระโดดหลบค้อนกับลูกธนู'],
      ['i-heart', [], 'เลือด 100 · หมดก่อนแพ้ · 1v1 ครบ 2 นาที เลือดมากกว่าชนะ (2v2 3 นาที ดูคนที่ยังยืนก่อน) · สตามินาใช้แค่กลิ้ง ไม่ได้กลิ้งสักพักฟื้นเอง'],
    ]],
  ];
}

const TOUCH_GUIDE = [
  ['ลานฟังเพลง', [
    ['i-locate', ['แตะพื้น'], 'เดินไปตรงนั้น · แตะโซฟา = นั่ง'],
    ['i-plus', ['ถ่างนิ้ว'], 'ซูมกล้อง (หรือกดปุ่ม − +)'],
    ['i-drop', [], 'เดินทับของบนพื้น = เก็บ · ปุ่ม "วางของ" = วาง'],
    ['i-note', [], 'ยืนบนพรมแดงตอนเพลงเล่น = เต้นเอง'],
  ]],
  ['ปุ่มด้านล่าง', [
    ['i-jump', [], 'กระโดด'],
    ['i-punch', [], 'ต่อยคนข้างหน้า'],
    ['i-sit', [], 'นั่ง / ลุก'],
    ['i-wave', [], 'อีโมต: ทุกคนในห้องเห็น'],
    ['i-dice', [], 'สุ่มตัวละครใหม่'],
    ['i-shirt', [], 'แต่งตัวเอง'],
    ['i-sword', [], 'ลานประลองเล่นได้บนคอมเท่านั้น (ต้องใช้คีย์บอร์ด)'],
  ]],
];

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function guideHtml() {
  const sections = (isDesktop() ? desktopGuide() : TOUCH_GUIDE).map(([title, rows]) => `
    <h4>${title}</h4>
    <ul class="guide-list">${rows.map(([ic, keys, text]) => `
      <li><span class="guide-icon">${icon(ic)}</span><span class="guide-keys">${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span><span class="guide-text">${esc(text)}</span></li>`).join('')}
    </ul>`);
  if (isDesktop()) {
    // อาชีพทุกอัน: อาวุธ + สกิล Q ดึงจากกติกาเดียวกับ server (แก้ตัวเลขที่ arena-rules.js ที่เดียว)
    sections.push(`<h4>อาชีพในลาน</h4><ul class="guide-weapons">${CLASS_KINDS.map((k) => {
      const w = WEAPONS[k];
      const sk = SKILLS[CLASS_SKILL[k]];
      const c = CHARGES[CLASS_CHARGE[k]];
      return `<li><strong>${esc(CLASS_NAMES[k])} · ${esc(w.name)}</strong> <span class="guide-dmg">${w.dmg} ดาเมจ</span><span class="is-pro">Q ${esc(sk.name)}: ${esc(sk.hint)}</span>${c ? `<span class="is-pro">ค้างตี ${esc(c.name)}: ${esc(c.hint)}</span>` : ''}<span class="is-con">− ${esc(w.con)}</span></li>`;
    }).join('')}</ul><p class="guide-credit">${esc(ICON_CREDIT)}</p>`);
  }
  sections.push('<p class="guide-credit">ฟ้าและฝนในลานตามเวลา/อากาศจริงของกรุงเทพฯ · ข้อมูลอากาศ <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0)</p>');
  return sections.join('');
}

// ---------- เลือกอาชีพ (ในเมนูประลอง) ----------
// 1 อาชีพ = 1 อาวุธ (Man 11-29 เลิกระบบอาวุธหลัก/รอง เพราะสลับไปมาแล้วเล่นยาก)
const CLASS_KEY = 'duel-class';
const OLD_LOADOUT_KEY = 'duel-loadout'; // ค่าที่เครื่องเคยจำไว้ตอนยังเป็นอาวุธหลัก/รอง ใช้ตัวหลักเป็นอาชีพ
const NPC_WEAPON_KEY = 'duel-npc-weapon';

// เลือกอาชีพให้ NPC (ไว้ทดสอบ) · "สุ่ม" = ชุดตามระดับเหมือนเดิม · จำไว้ในเครื่อง
function createNpcWeaponPicker() {
  const select = document.getElementById('duel-npc-weapon');
  if (!select) return { get: () => null };
  select.replaceChildren(new Option('สุ่มตามปกติ', ''), ...CLASS_KINDS.map((kind) => new Option(`${CLASS_NAMES[kind]} (${WEAPONS[kind].name})`, kind)));
  const saved = localStorage.getItem(NPC_WEAPON_KEY);
  select.value = CLASS_KINDS.includes(saved) ? saved : '';
  select.addEventListener('change', () => {
    try {
      localStorage.setItem(NPC_WEAPON_KEY, select.value);
    } catch {
      // โหมดส่วนตัว/ที่เก็บเต็ม: ไม่จำก็ได้ ใช้ค่าที่เลือกตอนนี้ไปก่อน
    }
  });
  return { get: () => select.value || null };
}
const TYPE_NAMES = { melee: 'ประชิด', slam: 'ทุบเป็นวง', shot: 'ยิงไกล' };
const FASTEST_COOLDOWN = Math.min(...WEAPON_KINDS.map((k) => WEAPONS[k].cooldown));
const MAX_HP = Math.max(...Object.values(CLASS_HP));
const MAX_DMG = Math.max(...WEAPON_KINDS.map((k) => WEAPONS[k].dmg));
// ตัวเลขดิบอ่านยาก → แปลงเป็นแถบ 0–1 เทียบกับอาวุธอื่นในลาน
function weaponStats(kind, w) {
  const reach = w.type === 'shot' ? 1 : Math.min(1, (w.range + (w.radius ?? 0)) / 3);
  return [
    ['เลือด', CLASS_HP[kind] / MAX_HP, String(CLASS_HP[kind])],
    ['ดาเมจ', w.dmg / MAX_DMG, String(w.dmg)],
    ['ความไว', FASTEST_COOLDOWN / w.cooldown, `${(1000 / w.cooldown).toFixed(1)}/วิ`],
    ['ระยะ', reach, w.type === 'shot' ? 'ไกล' : `${w.range} m`],
    w.wall ? ['บล็อก', 1, `โดน ${SHIELD.chip}`] : ['บล็อก', w.guard, `${Math.round(w.guard * 100)}%`],
  ];
}

function loadSavedClass() {
  try {
    const saved = localStorage.getItem(CLASS_KEY);
    if (saved) return cleanClass(saved);
    return cleanClass(JSON.parse(localStorage.getItem(OLD_LOADOUT_KEY)));
  } catch {
    return cleanClass(null); // เก็บค่าไว้ไม่ได้ (โหมดส่วนตัว/ค่าเสีย) → อาชีพเริ่มต้น
  }
}

// ท่าชาร์จของอาชีพ (กดตีค้าง) · ไม่มีคูลดาวน์ของตัวเอง ใช้จังหวะเดียวกับการตี
function chargeRow(kind) {
  const c = CHARGES[CLASS_CHARGE[kind]];
  if (!c) return '';
  return `<div class="cd-skill"><span class="cd-ico">${gameIcon(kind)}</span><p><strong>ค้างตี ${esc(c.name)}</strong> <small>ชาร์จเต็ม ${c.dmg} ดาเมจ</small><br>${esc(c.hint)}</p></div>`;
}
// คอมโบ 3 จังหวะ: บอกดาเมจแต่ละจังหวะ ให้เห็นว่าจังหวะ 3 แรงกว่า (ธนู/คทาไม่มีคอมโบ)
function comboLine(kind) {
  if (!COMBOS[kind]) return '';
  const dmg = COMBOS[kind].map((_, i) => attackSpec(kind, i).dmg).join(' → ');
  return `<p class="wd-meta">คอมโบ 3 จังหวะ: ${dmg} ดาเมจ</p>`;
}

function createClassPicker() {
  const grid = document.getElementById('class-grid');
  const detail = document.getElementById('class-detail');
  let picked = loadSavedClass();

  function renderDetail(kind) {
    const w = WEAPONS[kind];
    const skillKey = CLASS_SKILL[kind];
    const sk = SKILLS[skillKey];
    const rows = weaponStats(kind, w).map(([label, k, text]) => `
      <div class="wd-row"><dt>${label}</dt><dd><span class="wd-bar"><i style="transform:scaleX(${Math.max(0.06, k).toFixed(2)})"></i></span><span class="wd-val">${text}</span></dd></div>`).join('');
    const extra = (w.pierce ? ` · ทะลุบล็อก ${Math.round(w.pierce * 100)}%` : '')
      + (w.wall ? ` · บล็อก 1 ครั้งใช้สตามินา ${SHIELD.cost}` : '');
    detail.style.setProperty('--cls', CLASS_COLORS[kind]);
    detail.innerHTML = `
      <div class="wd-head"><span class="cd-ico">${gameIcon(kind)}</span><strong>${esc(CLASS_NAMES[kind])}</strong><span class="wd-type">${esc(w.name)} · ${TYPE_NAMES[w.type]}</span></div>
      <p class="wd-hint">${esc(w.hint)}</p>
      <dl class="wd-stats">${rows}</dl>
      <p class="wd-meta">ง้าง ${(w.windup / 1000).toFixed(2)} วิ · เดิน ×${w.move}${extra}</p>
      <div class="cd-skill"><span class="cd-ico">${gameIcon(skillKey)}</span><p><strong><kbd>${esc(labelOf('skill'))}</kbd> ${esc(sk.name)}</strong> <small>คูลดาวน์ ${sk.cd / 1000} วิ</small><br>${esc(sk.hint)}</p></div>
      ${chargeRow(kind)}${comboLine(kind)}
      <p class="is-pro">+ ${esc(w.pro)}</p><p class="is-con">− ${esc(w.con)}</p>`;
  }

  function render() {
    grid.innerHTML = CLASS_KINDS.map((kind) => {
      const sk = SKILLS[CLASS_SKILL[kind]];
      const on = kind === picked;
      return `<button type="button" class="class-card${on ? ' is-picked' : ''}" data-kind="${kind}" aria-pressed="${on}" style="--cls:${CLASS_COLORS[kind]}"
        aria-label="${esc(CLASS_NAMES[kind])} ใช้${esc(WEAPONS[kind].name)} สกิล ${esc(sk.name)}">
        <span class="cc-ico">${gameIcon(kind)}</span><strong>${esc(CLASS_NAMES[kind])}</strong><span class="cc-weapon">${esc(WEAPONS[kind].name)}</span><span class="cc-skill">Q ${esc(sk.name)}</span></button>`;
    }).join('');
    renderDetail(picked);
  }

  function pick(kind) {
    picked = kind;
    try {
      localStorage.setItem(CLASS_KEY, kind);
    } catch {
      // เก็บไม่ได้ก็เล่นต่อได้ แค่รอบหน้าต้องเลือกใหม่
    }
    render();
    grid.querySelector(`[data-kind="${kind}"]`)?.focus({ preventScroll: true });
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-kind]');
    if (card) pick(card.dataset.kind);
  });
  // ชี้เมาส์/โฟกัสการ์ด = ดูรายละเอียด · ออกจากกริด = กลับไปโชว์อาชีพที่เลือกอยู่
  const preview = (e) => {
    const card = e.target.closest('[data-kind]');
    if (card) renderDetail(card.dataset.kind);
  };
  grid.addEventListener('pointerover', preview);
  grid.addEventListener('focusin', preview);
  grid.addEventListener('pointerleave', () => renderDetail(picked));
  grid.addEventListener('focusout', (e) => !grid.contains(e.relatedTarget) && renderDetail(picked));

  return { render, get: () => picked };
}

// ---------- แผงทั้งหมด ----------
export function createPanels({ getLook, setLook, randomLook }) {
  const panels = {
    guide: { el: document.getElementById('guide-panel'), trigger: document.getElementById('guide-btn') },
    wardrobe: { el: document.getElementById('wardrobe-panel'), trigger: document.getElementById('wardrobe-btn') },
    duel: { el: document.getElementById('duel-panel'), trigger: document.querySelector('.lounge-actions [data-act="duel"]') },
    keys: { el: document.getElementById('keys-panel'), trigger: document.getElementById('keys-btn') },
  };
  let openName = null;
  const classPicker = createClassPicker();
  const npcWeaponPicker = createNpcWeaponPicker();

  function close(returnFocus = true) {
    if (!openName) return;
    if (openName === 'keys') capturing = null;
    const p = panels[openName];
    p.el.hidden = true;
    p.trigger?.setAttribute('aria-expanded', 'false');
    openName = null;
    if (returnFocus) p.trigger?.focus();
  }

  function open(name) {
    if (openName === name) return close();
    close(false);
    const p = panels[name];
    if (name === 'guide') document.getElementById('guide-body').innerHTML = guideHtml();
    if (name === 'wardrobe') renderWardrobe();
    if (name === 'duel') classPicker.render();
    if (name === 'keys') renderKeys();
    p.el.hidden = false;
    p.trigger?.setAttribute('aria-expanded', 'true');
    openName = name;
    p.el.querySelector('button:not(.panel-close):not(:disabled)')?.focus({ preventScroll: true });
  }

  for (const p of Object.values(panels)) p.el.querySelector('.panel-close').addEventListener('click', () => close());
  panels.guide.trigger.addEventListener('click', () => open('guide'));
  panels.wardrobe.trigger.addEventListener('click', () => open('wardrobe'));
  panels.keys.trigger.addEventListener('click', () => open('keys'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openName) {
      e.preventDefault(); // บอกตัวอื่นว่า Esc ครั้งนี้ใช้ปิดแผงแล้ว
      close();
    }
    // ? (Shift+/) เปิดวิธีเล่น ตอนไม่ได้พิมพ์อยู่
    if (e.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) open('guide');
  });
  // สลับจอ/เสียบเมาส์ระหว่างเปิดอยู่ → คู่มือเปลี่ยนชุดตาม
  desktopQuery.addEventListener('change', () => {
    if (openName === 'guide') document.getElementById('guide-body').innerHTML = guideHtml();
    if (openName === 'duel' && !isDesktop()) close(false);
  });

  // ---------- ตั้งค่า: ความไวกล้อง + คุณภาพภาพ ----------
  const sensRange = document.getElementById('set-sens');
  const sensNum = document.getElementById('set-sens-num');
  const qualitySel = document.getElementById('set-quality');
  for (const el of [sensRange, sensNum]) Object.assign(el, { min: SENS.min, max: SENS.max, step: SENS.step });
  sensNum.step = 1; // พิมพ์เลขละเอียดได้ แถบเลื่อนทีละ 5
  qualitySel.innerHTML = [[AUTO, 'อัตโนมัติ (ลดเองถ้าเครื่องช้า)'], ...TIERS.map((t) => [t.label, t.label])]
    .map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
  function renderSettings() {
    const { sens, quality } = settings();
    sensRange.value = sens;
    if (document.activeElement !== sensNum) sensNum.value = sens; // กำลังพิมพ์อยู่อย่าทับ
    qualitySel.value = quality;
  }
  sensRange.addEventListener('input', () => setSettings({ sens: sensRange.value }));
  sensNum.addEventListener('change', () => {
    setSettings({ sens: sensNum.value });
    sensNum.value = settings().sens;
  });
  qualitySel.addEventListener('change', () => setSettings({ quality: qualitySel.value }));
  onSettings(renderSettings);
  renderSettings();

  // ---------- ตั้งค่าปุ่ม ----------
  // กดปุ่มของท่าไหน = รอรับปุ่มถัดไปที่กด (Esc ยกเลิก) · ปุ่มนั้นมีท่าอื่นใช้อยู่ = สลับกันให้
  const keyRows = document.getElementById('keys-rows');
  const keyNote = document.getElementById('keys-note');
  const mouseBox = document.getElementById('keys-mouse');
  let capturing = null; // id ท่าที่รอรับปุ่มอยู่
  function renderKeys() {
    let group = '';
    keyRows.innerHTML = KEY_ACTIONS.map((a) => {
      const head = a.group !== group ? `<h4>${esc(a.group)}</h4>` : '';
      group = a.group;
      const wait = capturing === a.id;
      return `${head}<div class="keys-row"><span class="keys-label" id="kl-${a.id}">${esc(a.label)}</span>
        <button type="button" class="keys-cap${wait ? ' is-waiting' : ''}" data-action="${a.id}" aria-labelledby="kl-${a.id} kc-${a.id}" aria-pressed="${wait}"><span id="kc-${a.id}">${wait ? 'กดปุ่มที่ต้องการ…' : esc(keyLabel(keyOf(a.id)))}</span></button></div>`;
    }).join('');
    mouseBox.checked = mouseSwapped();
  }
  function stopCapture() {
    capturing = null;
    renderKeys();
  }
  keyRows.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    capturing = capturing === btn.dataset.action ? null : btn.dataset.action;
    keyNote.textContent = capturing ? 'กดปุ่มบนคีย์บอร์ดที่จะใช้แทน · Esc = ยกเลิก' : '';
    renderKeys();
    keyRows.querySelector(`[data-action="${btn.dataset.action}"]`)?.focus();
  });
  // ดักก่อนทุกตัว (capture ที่ window) → ปุ่มที่กดตอนตั้งค่าไม่ไปทำให้ตัวละครเดิน/กระโดด และ Esc ไม่ปิดแผง
  window.addEventListener('keydown', (e) => {
    if (!capturing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const action = capturing;
    if (e.code === 'Escape') {
      keyNote.textContent = 'ยกเลิกแล้ว ปุ่มเดิมยังใช้ได้';
    } else if (!canBind(e.code)) {
      keyNote.textContent = `ใช้ปุ่ม ${keyLabel(e.code)} ไม่ได้ (ลูกศรเดินได้อยู่แล้ว · Esc/Tab สงวนไว้) ลองปุ่มอื่น`;
      return;
    } else {
      const swapped = setKey(action, e.code);
      const label = KEY_ACTIONS.find((a) => a.id === action).label;
      const other = KEY_ACTIONS.find((a) => a.id === swapped);
      keyNote.textContent = other ? `${label} = ${keyLabel(e.code)} · ${other.label} ย้ายไปใช้ ${labelOf(other.id)} แทน` : `${label} = ${keyLabel(e.code)}`;
    }
    stopCapture();
    keyRows.querySelector(`[data-action="${action}"]`)?.focus();
  }, true);
  mouseBox.addEventListener('change', () => setMouseSwap(mouseBox.checked));
  document.getElementById('keys-reset').addEventListener('click', () => {
    resetKeys();
    capturing = null;
    keyNote.textContent = 'กลับเป็นปุ่มเริ่มต้นแล้ว';
    renderKeys();
  });
  onKeysChange(() => {
    if (openName === 'keys' && !capturing) renderKeys();
  });

  // ---------- แต่งตัว ----------
  const rows = document.getElementById('wardrobe-rows');
  function renderWardrobe() {
    const look = getLook();
    rows.innerHTML = PARTS.map((part) => {
      const i = look[part.key] ?? 0;
      const color = part.swatch?.(i);
      const swatch = color ? `<i class="swatch" style="background:${color}"></i>` : '';
      return `<div class="wardrobe-row" data-part="${part.key}">
        <span class="wardrobe-label" id="wl-${part.key}">${part.label}</span>
        <button type="button" class="icon-btn" data-step="-1" aria-label="${part.label}ก่อนหน้า">${icon('i-chevron-left')}</button>
        <span class="wardrobe-value" aria-live="polite" aria-labelledby="wl-${part.key}">${swatch}<span>${esc(part.names[i] ?? i + 1)}</span><small>${i + 1}/${LOOK_PARTS[part.key]}</small></span>
        <button type="button" class="icon-btn" data-step="1" aria-label="${part.label}ถัดไป">${icon('i-chevron-right')}</button>
      </div>`;
    }).join('');
  }
  rows.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step]');
    if (!btn) return;
    const key = btn.closest('[data-part]').dataset.part;
    const n = LOOK_PARTS[key];
    const look = getLook();
    setLook({ ...look, [key]: (((look[key] ?? 0) + Number(btn.dataset.step)) % n + n) % n });
    renderWardrobe();
    rows.querySelector(`[data-part="${key}"] [data-step="${btn.dataset.step}"]`)?.focus();
  });
  document.getElementById('wardrobe-random').addEventListener('click', () => {
    setLook(randomLook());
    renderWardrobe();
  });

  return {
    open,
    close: () => close(false),
    isOpen: (name) => openName === name,
    refreshWardrobe: () => openName === 'wardrobe' && renderWardrobe(),
    duelClass: () => classPicker.get(),
    npcWeapon: () => npcWeaponPicker.get(),
  };
}
