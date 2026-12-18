// แผงลอยบนลาน 3D: วิธีเล่น (ปุ่ม ?) · แต่งตัว · เมนูประลอง · ตั้งค่าปุ่ม
// เปิดได้ทีละแผง · Esc/ปุ่ม X ปิดแล้วคืน focus ให้ปุ่มที่กดเปิด · ไม่ปิดเมื่อคลิกฉาก (แต่งตัวอยู่ก็หมุนกล้องดูตัวเองได้)
import { AUTO, onSettings, SENS, setSettings, settings, TIERS } from './lounge-settings.js';
import { attackSpec, CHARGES, CLASS_CHARGE, CLASS_HP, CLASS_KINDS, CLASS_NAMES, CLASS_SKILL, cleanClass, COMBOS, SHIELD, SKILLS, STATUSES, WEAPONS, WEAPON_KINDS } from './arena-rules.js';
import { hitLabel, resetTips, classRows, skillChips } from './duel-text.js';
import { statusIcon } from './duel-status.js';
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
// แบ่งแท็บ ให้เห็นทีละเรื่อง (Man 11-30: ยาวเป็นพรืด ไม่อยากอ่าน) · แถวละไม่เกินบรรทัด
function desktopGuide() {
  const k = labelOf;
  const move = [k('up'), k('left'), k('down'), k('right')];
  const { drag } = settings();
  // ไม่ล็อกเมาส์ = คลิกขวาใช้หมุนกล้อง บล็อกด้วยปุ่มอย่างเดียว
  const mouse = mouseSwapped() ? ['คลิกขวา', 'คลิกซ้าย'] : ['คลิกซ้าย', 'คลิกขวา'];
  const [hit, guard] = drag ? [k('attack'), k('block')] : mouse;
  return [
    ['เดิน', [
      ['i-locate', move, 'เดิน · Shift = วิ่ง'],
      ['i-mouse', ['คลิก'], 'เดินไปตรงนั้น'],
      ['i-mouse', ['ลาก'], 'หมุนกล้อง · R คืนมุม'],
      ['i-plus', ['ล้อเมาส์'], 'ซูม'],
      ['i-jump', [k('jump')], 'กระโดด'],
      ['i-punch', [k('attack')], 'ต่อย'],
      ['i-sit', ['E'], 'นั่ง / ลุก'],
      ['i-drop', ['G'], 'วางของ · เดินทับ = เก็บ'],
    ]],
    ['สู้', [
      ['i-sword', drag ? [hit, 'คลิก'] : [hit], 'ตี · 3 ทีติด = คอมโบ'],
      ['i-spark', [`${hit}ค้าง`], 'ท่าชาร์จ · โดนตี = หลุด'],
      ['i-spark', [k('skill')], 'สกิลอาชีพ'],
      ['i-shield', drag ? [guard] : [guard, k('block')], 'บล็อก · ยกพอดีจังหวะ = ปัด'],
      ['i-sword', [guard, hit], 'บล็อกแล้วตีทันที = สวน'],
      ['i-roll', [k('roll')], 'กลิ้งหลบ ใช้สตามินา'],
      ['i-jump', [k('jump')], 'หลบท่าที่พื้น'],
      ['i-heart', [k('heal')], 'ดื่มยา'],
      ['i-target', [k('lockon')], 'ล็อกเป้า'],
      ['i-expand', [k('fullscreen')], drag ? 'เต็มจอ' : 'เต็มจอ + ล็อกเมาส์'],
      ['i-heart', [], 'หมดเวลา เลือดมากกว่าชนะ'],
    ]],
    ['อาชีพ', null],
  ];
}

const TOUCH_GUIDE = [
  ['เดิน', [
    ['i-locate', ['แตะพื้น'], 'เดินไปตรงนั้น · แตะโซฟา = นั่ง'],
    ['i-plus', ['ถ่างนิ้ว'], 'ซูม'],
    ['i-drop', [], 'เดินทับของ = เก็บ'],
    ['i-sword', [], 'ลานประลองเล่นได้บนคอม'],
  ]],
];

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const guideRow = ([ic, keys, text]) => `
  <li><span class="guide-icon">${icon(ic)}</span><span class="guide-keys">${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span><span class="guide-text">${esc(text)}</span></li>`;
const tipKeys = () => ({ hit: hitLabel({ touch: !isDesktop(), drag: settings().drag, swapped: mouseSwapped(), key: labelOf('attack') }), skill: labelOf('skill') });
// กดอะไรได้อะไร 3 บรรทัด (ชุดเดียวกับป้ายในลาน)
const classRowsHtml = (kind) => `<ul class="class-rows">${classRows(kind, tipKeys()).map(([key, text]) => `<li><kbd>${esc(key)}</kbd><span>${esc(text)}</span></li>`).join('')}</ul>`;
const guideClass = (kind) => `
  <li style="--cls:${CLASS_COLORS[kind]}"><strong><span class="cd-ico">${gameIcon(kind)}</span>${esc(CLASS_NAMES[kind])}</strong>${classRowsHtml(kind)}</li>`;

let guideTab = 0; // จำแท็บที่เปิดล่าสุด
function guideHtml() {
  const sections = isDesktop() ? desktopGuide() : TOUCH_GUIDE;
  const at = Math.min(guideTab, sections.length - 1);
  const [title, rows] = sections[at];
  const tabs = sections.length > 1
    ? `<div class="guide-tabs" role="tablist" aria-label="หมวดวิธีเล่น">${sections.map(([name], i) => `<button type="button" role="tab" id="guide-tab-${i}" data-tab="${i}" aria-selected="${i === at}" aria-controls="guide-page" tabindex="${i === at ? 0 : -1}">${name}</button>`).join('')}</div>`
    : '';
  const list = rows
    ? `<ul class="guide-list">${rows.map(guideRow).join('')}</ul>`
    : `<ul class="guide-weapons">${CLASS_KINDS.map(guideClass).join('')}</ul><p class="guide-credit">${esc(ICON_CREDIT)}</p>`;
  const credit = at === 0 ? '<p class="guide-credit">อากาศจริงกรุงเทพฯ · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0)</p>' : '';
  return `${tabs}<div id="guide-page" ${tabs ? `role="tabpanel" aria-labelledby="guide-tab-${at}"` : `aria-label="${title}"`}>${list}${credit}</div>`;
}
// สลับแท็บด้วยคลิกหรือลูกศรซ้าย/ขวา (โฟกัสตามไปที่แท็บใหม่)
function setupGuideTabs(body) {
  const show = (i) => {
    guideTab = i;
    body.innerHTML = guideHtml();
    body.scrollTop = 0;
    body.querySelector(`[data-tab="${i}"]`)?.focus({ preventScroll: true });
  };
  body.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) show(Number(tab.dataset.tab));
  });
  body.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || !e.target.closest('[data-tab]')) return;
    e.preventDefault();
    e.stopPropagation(); // ลูกศรไม่ให้ไปเดินตัวละคร
    const n = body.querySelectorAll('[data-tab]').length;
    show((guideTab + step + n) % n);
  });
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
  return c ? `<p class="wd-meta">ค้างตี ${esc(c.name)} (เต็ม ${c.dmg} ดาเมจ): ${esc(c.hint)}</p>` : '';
}
// ผลของสกิลเป็นป้าย: สถานะใช้ไอคอน + สีเดียวกับในลาน
function skillChipsHtml(key) {
  return `<ul class="skill-chips">${skillChips(key).map(({ kind, text }) => (kind
    ? `<li class="is-status" style="--k:#${STATUSES[kind].hex.toString(16).padStart(6, '0')}">${statusIcon(kind)}${esc(STATUSES[kind].name)} ${esc(text)}</li>`
    : `<li>${esc(text)}</li>`)).join('')}</ul>`;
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
  let numbersOpen = false; // กาง "ดูตัวเลข" ไว้ = สลับการ์ดแล้วยังกางอยู่ จะได้เทียบกันได้
  // toggle ไม่ bubble ต้องฟังแบบ capture
  detail.addEventListener('toggle', (e) => {
    if (e.target.isConnected) numbersOpen = e.target.open;
  }, true);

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
      ${classRowsHtml(kind)}
      <div class="cd-skill"><span class="cd-ico">${gameIcon(skillKey)}</span><p><strong>${esc(sk.name)}</strong> <small>คูลดาวน์ ${sk.cd / 1000} วิ</small></p></div>
      ${skillChipsHtml(skillKey)}
      <p class="is-pro">+ ${esc(w.pro)}</p><p class="is-con">− ${esc(w.con)}</p>
      <details class="wd-more"${numbersOpen ? ' open' : ''}><summary>ดูตัวเลข</summary>
        <dl class="wd-stats">${rows}</dl>
        <p class="wd-meta">ง้าง ${(w.windup / 1000).toFixed(2)} วิ · เดิน ×${w.move}${extra}</p>
        ${comboLine(kind)}
        <p class="wd-meta"><kbd>${esc(labelOf('skill'))}</kbd> ${esc(sk.hint)}</p>
        ${chargeRow(kind)}
      </details>`;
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

  // อาชีพจากบัญชีมาถึงหลังสร้างแผงแล้ว · แผงวาดใหม่เองทุกครั้งที่เปิด
  window.addEventListener('chok:prefs', () => { picked = loadSavedClass(); });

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
  setupGuideTabs(document.getElementById('guide-body'));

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
  const tipsBox = document.getElementById('set-tips');
  const dragBox = document.getElementById('set-drag');
  const qualitySel = document.getElementById('set-quality');
  for (const el of [sensRange, sensNum]) Object.assign(el, { min: SENS.min, max: SENS.max, step: SENS.step });
  sensNum.step = 1; // พิมพ์เลขละเอียดได้ แถบเลื่อนทีละ 5
  qualitySel.innerHTML = [[AUTO, 'อัตโนมัติ (ลดเองถ้าเครื่องช้า)'], ...TIERS.map((t) => [t.label, t.label])]
    .map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
  function renderSettings() {
    const { sens, quality, drag, tips } = settings();
    sensRange.value = sens;
    if (document.activeElement !== sensNum) sensNum.value = sens; // กำลังพิมพ์อยู่อย่าทับ
    qualitySel.value = quality;
    dragBox.checked = drag;
    tipsBox.checked = tips;
  }
  sensRange.addEventListener('input', () => setSettings({ sens: sensRange.value }));
  sensNum.addEventListener('change', () => {
    setSettings({ sens: sensNum.value });
    sensNum.value = settings().sens;
  });
  qualitySel.addEventListener('change', () => setSettings({ quality: qualitySel.value }));
  dragBox.addEventListener('change', () => setSettings({ drag: dragBox.checked }));
  tipsBox.addEventListener('change', () => {
    if (tipsBox.checked) resetTips();
    setSettings({ tips: tipsBox.checked });
  });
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
