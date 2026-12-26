// หน้าเลือกอาชีพและจัดสกิลลงช่อง Q / R / V ในเมนูประลอง
// ชี้หรือโฟกัสสกิล = เล่นตัวอย่างบนจอเล็ก · กดหรือลากลงช่อง = ใส่ · จำแยกตามอาชีพ
import { attackSpec, CHARGES, CLASS_CHARGE, CLASS_HP, CLASS_KINDS, CLASS_NAMES, cleanClass, cleanSkills, COMBOS, formOf, PASSIVES, placeSkill, poolFor, poolTiles, sameSkill, SHIELD, SKILL_POOL, SKILLS, SLOTS, WEAPONS, WEAPON_KINDS } from './arena-rules.js';
import { readSkills, saveSkills } from './duel-loadout.js';
import { skillImage } from './duel-skillbar.js';
import { CLASS_PLANS, costText, skillHeadHtml, skillMoreHtml } from './duel-guide.js';
import { icon as gameIcon } from './game-icons.js';
import { skillKeys } from './keybinds.js';
import { CLASS_COLORS } from './lounge-duel.js';
import { createSkillPlayer } from './skill-preview/player.js';

const CLASS_KEY = 'duel-class';
const OLD_LOADOUT_KEY = 'duel-loadout'; // ค่าที่เครื่องเคยจำไว้ตอนยังเป็นอาวุธหลัก/รอง ใช้ตัวหลักเป็นอาชีพ
const DRAG_FROM = 6; // ขยับเกินกี่พิกเซลถึงนับว่าลาก
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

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
// ท่าชาร์จของอาชีพ (กดตีค้าง) · ไม่มีคูลดาวน์ของตัวเอง ใช้จังหวะเดียวกับการตี
function chargeRow(kind) {
  const c = CHARGES[CLASS_CHARGE[kind]];
  return c ? `<p class="wd-meta">ค้างตี ${esc(c.name)} (เต็ม ${c.dmg} ดาเมจ): ${esc(c.hint)}</p>` : '';
}
// คอมโบ 3 จังหวะ: บอกดาเมจแต่ละจังหวะ ให้เห็นว่าจังหวะ 3 แรงกว่า (ธนู/คทาไม่มีคอมโบ)
function comboLine(kind) {
  if (!COMBOS[kind]) return '';
  return `<p class="wd-meta">คอมโบ 3 จังหวะ: ${COMBOS[kind].map((_, i) => attackSpec(kind, i).dmg).join(' → ')} ดาเมจ</p>`;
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

// look() = หน้าตาตัวละครของผู้เล่น · canPreview() = เครื่องนี้วาดตัวอย่างไหวไหม
export function createClassPicker({ look = () => undefined, canPreview = () => true } = {}) {
  const grid = document.getElementById('class-grid');
  const bench = document.getElementById('skill-bench');
  const el = Object.fromEntries(['screen', 'caption', 'forms', 'slots', 'pool', 'more'].map((name) => [name, bench.querySelector(`[data-part="${name}"]`)]));
  const player = createSkillPlayer(el.screen, {
    look, enabled: canPreview,
    calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    onState: (state) => { el.screen.dataset.state = state; },
  });
  let picked = loadSavedClass();
  let skills = cleanSkills(picked, readSkills(picked));
  let slot = 'q'; // ช่องที่กำลังจัด
  let shown = null; // สกิลบนจอตัวอย่าง
  let drag = null;

  // ---------- จอตัวอย่าง ----------
  function show(key) {
    if (!SKILLS[key]) return;
    shown = key;
    const s = SKILLS[key];
    el.screen.style.setProperty('--art', `url("${skillImage(key)}")`);
    el.caption.innerHTML = `<div class="sk-cap-head"><p><strong>${esc(s.name)}</strong><small>${esc(costText(s))}</small></p>${skillHeadHtml(key)}</div><div class="sk-cap-body">${skillMoreHtml(key)}</div>`;
    for (const tile of bench.querySelectorAll('[data-skill]')) tile.classList.toggle('is-shown', tile.dataset.skill === key);
    renderForms(key);
    player.show(key);
  }
  // ---------- รูปแบบของสกิล ----------
  // สกิลที่มีหลายรูปแบบเป็นช่องเดียวในคลัง · จำรูปแบบที่เลือกไว้แม้ยังไม่ได้ใส่
  const chosen = {}; // ตัวแทนในคลัง → รูปแบบที่เลือกล่าสุด
  const formNow = (base) => Object.values(skills).find((key) => sameSkill(key, base)) ?? chosen[base] ?? base;
  let formGroup = null;
  // ปุ่มสร้างใหม่เฉพาะตอนเปลี่ยนสกิล ไม่งั้นชี้หรือโฟกัสอยู่แล้วปุ่มหายไปใต้มือ
  function renderForms(key) {
    const form = formOf(key);
    // อาชีพที่มีสกิลหลายรูปแบบจองที่แถวนี้ไว้ตลอด ไม่งั้นชี้ไปมาแล้วรายการสกิลขยับหนีเมาส์
    el.forms.hidden = !SKILL_POOL[picked].skill.some(formOf);
    el.forms.style.visibility = form ? '' : 'hidden';
    if (!form) return void (formGroup = null);
    if (formGroup !== form) {
      formGroup = form;
      el.forms.innerHTML = `<span>รูปแบบ</span>${form.keys.map((k, i) => `<button type="button" class="sk-form" data-skill="${k}" data-form><img src="${skillImage(k)}" alt="" width="28" height="28" draggable="false">${esc(form.labels[i])}</button>`).join('')}`;
    }
    const now = formNow(form.keys[0]);
    for (const btn of el.forms.querySelectorAll('[data-form]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.skill === now));
      btn.classList.toggle('is-shown', btn.dataset.skill === key);
    }
  }

  // ---------- วาด ----------
  function renderClasses() {
    grid.innerHTML = CLASS_KINDS.map((kind) => {
      const on = kind === picked;
      return `<button type="button" class="class-card${on ? ' is-picked' : ''}" data-kind="${kind}" aria-pressed="${on}" style="--cls:${CLASS_COLORS[kind]}"
        aria-label="${esc(CLASS_NAMES[kind])} ใช้${esc(WEAPONS[kind].name)}"><span class="cc-ico">${gameIcon(kind)}</span><strong>${esc(CLASS_NAMES[kind])}</strong><span class="cc-weapon">${esc(WEAPONS[kind].name)}</span></button>`;
    }).join('');
  }
  const poolTile = (base) => {
    const key = formNow(base);
    const form = formOf(key);
    const at = SLOTS.find((s) => skills[s] === key);
    const s = SKILLS[key];
    const where = at ? `ใส่อยู่ช่อง ${skillKeys()[at]}` : 'ยังไม่ได้ใส่';
    return `<button type="button" class="sk-tile${at ? ' is-on' : ''}" data-skill="${key}" aria-label="${esc(s.name)} ${esc(where)}"><span class="sk-art"><img src="${skillImage(key)}" alt="" width="64" height="64" draggable="false">${at ? `<kbd>${esc(skillKeys()[at])}</kbd>` : ''}</span><span class="sk-nm">${esc(form?.name ?? s.name)}${form ? `<small>${form.keys.length} รูปแบบ</small>` : ''}</span></button>`;
  };
  function renderBench() {
    bench.style.setProperty('--cls', CLASS_COLORS[picked]);
    el.slots.innerHTML = SLOTS.map((s) => {
      const key = skills[s];
      return `<button type="button" class="sk-slot${s === 'v' ? ' is-ult' : ''}" data-slot="${s}" data-skill="${key}" aria-pressed="${s === slot}" aria-label="ช่อง ${esc(skillKeys()[s])} ใส่ ${esc(SKILLS[key].name)}"><kbd>${esc(skillKeys()[s])}</kbd><img src="${skillImage(key)}" alt="" width="44" height="44" draggable="false"><span>${esc(SKILLS[key].name)}</span></button>`;
    }).join('');
    const { skill, ult } = SKILL_POOL[picked];
    el.pool.innerHTML = `<div role="group" aria-label="สกิล เลือก 2">${poolTiles(skill).map(poolTile).join('')}</div><div role="group" class="is-ult" aria-label="ไม้ตาย เลือก 1">${poolTiles(ult).map(poolTile).join('')}</div>`;
    renderMore();
  }
  function renderMore() {
    const w = WEAPONS[picked];
    const p = PASSIVES[picked];
    const rows = weaponStats(picked, w).map(([label, k, text]) => `
      <div class="wd-row"><dt>${label}</dt><dd><span class="wd-bar"><i style="transform:scaleX(${Math.max(0.06, k).toFixed(2)})"></i></span><span class="wd-val">${text}</span></dd></div>`).join('');
    const extra = (w.pierce ? ` · ทะลุบล็อก ${Math.round(w.pierce * 100)}%` : '') + (w.wall ? ` · บล็อก 1 ครั้งใช้สตามินา ${SHIELD.cost}` : '');
    el.more.innerHTML = `
      <p class="wd-plan"><strong>แนวเล่น</strong> ${esc(CLASS_PLANS[picked] ?? '')}</p>
      <p class="wd-passive"><strong>${esc(p?.name ?? '')}</strong> ${esc(p?.text ?? '')}</p>
      <p class="is-pro">+ ${esc(w.pro)}</p><p class="is-con">− ${esc(w.con)}</p>
      <dl class="wd-stats">${rows}</dl>
      <p class="wd-meta">${esc(TYPE_NAMES[w.type])} · ง้าง ${(w.windup / 1000).toFixed(2)} วิ · เดิน ×${w.move}${extra}</p>
      ${comboLine(picked)}${chargeRow(picked)}`;
  }
  // ลานทดลองเปลี่ยนชุดได้โดยไม่ผ่านแผงนี้ → อ่านที่บันทึกไว้ใหม่ทุกครั้งก่อนใช้ (เครื่องที่จำไม่ได้ = ใช้ชุดในมือ)
  function reload() {
    skills = cleanSkills(picked, readSkills(picked) ?? skills);
    return skills;
  }
  // วาดใหม่ทั้งแผง (เปิดเมนู / เปลี่ยนอาชีพ)
  function render() {
    reload();
    renderClasses();
    renderBench();
    show(Object.values(skills).includes(shown) ? shown : skills.q);
  }

  // ---------- เลือก ----------
  const changed = () => window.dispatchEvent(new Event('chok:duel-pick')); // ห้องรอ 2v2 ส่งชุดใหม่ให้เพื่อนเห็น
  function pickClass(kind) {
    if (kind === picked) return;
    picked = kind;
    skills = cleanSkills(kind, readSkills(kind));
    slot = 'q';
    shown = null;
    try {
      localStorage.setItem(CLASS_KEY, kind);
    } catch {
      // เก็บไม่ได้ก็เล่นต่อได้ แค่รอบหน้าต้องเลือกใหม่
    }
    render();
    changed();
    grid.querySelector(`[data-kind="${kind}"]`)?.focus({ preventScroll: true });
  }
  // วางสกิลลงช่อง · ช่องที่ใส่ไม่ได้ (ไม้ตายลง Q/R) = ไปช่องที่ใส่ได้เอง
  function equip(key, want = slot) {
    const to = poolFor(picked, want).includes(key) ? want : SLOTS.find((s) => poolFor(picked, s).includes(key));
    const form = formOf(key);
    if (form) chosen[form.keys[0]] = key;
    skills = placeSkill(picked, skills, to, key);
    slot = to;
    saveSkills(picked, skills);
    renderBench();
    show(key);
    changed();
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-kind]');
    if (card) pickClass(card.dataset.kind);
  });
  const hover = (e) => {
    const tile = !drag && e.target.closest('[data-skill]');
    if (tile && tile.dataset.skill !== shown) show(tile.dataset.skill);
  };
  bench.addEventListener('pointerover', hover);
  bench.addEventListener('focusin', hover);
  bench.addEventListener('click', (e) => {
    const at = e.target.closest('[data-slot]');
    const tile = e.target.closest('.sk-tile');
    const form = e.target.closest('[data-form]');
    if (form) {
      // เปลี่ยนรูปแบบในช่องที่ใส่อยู่ · ยังไม่ได้ใส่ = ใส่ลงช่องที่กำลังจัด
      const key = form.dataset.skill;
      return equip(key, SLOTS.find((s) => sameSkill(skills[s], key)) ?? slot);
    }
    if (at) slot = at.dataset.slot;
    else if (tile) return refocus(tile.dataset.skill);
    for (const btn of el.slots.children) btn.setAttribute('aria-pressed', String(btn.dataset.slot === slot));
  });
  // วาดใหม่แล้วปุ่มเดิมหายไป คืนโฟกัสให้คนที่ใช้คีย์บอร์ด
  function refocus(key) {
    equip(key);
    el.pool.querySelector(`[data-skill="${key}"]`)?.focus({ preventScroll: true });
  }

  // ---------- ลากลงช่อง ----------
  const slotAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.sk-slot');
  function dragEnd() {
    drag?.ghost?.remove();
    for (const btn of el.slots.children) btn.classList.remove('is-over');
    bench.classList.remove('is-dragging');
    delete bench.dataset.drag;
    drag = null;
  }
  bench.addEventListener('pointerdown', (e) => {
    const from = e.target.closest('[data-skill]');
    if (from && e.button === 0) drag = { key: from.dataset.skill, x: e.clientX, y: e.clientY, ghost: null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_FROM) return;
      drag.ghost = Object.assign(new Image(64, 64), { src: skillImage(drag.key), className: 'sk-ghost', alt: '' });
      (document.fullscreenElement ?? document.body).append(drag.ghost);
      bench.classList.add('is-dragging');
      bench.dataset.drag = SKILLS[drag.key].gauge ? 'ult' : 'skill'; // ช่องที่วางไม่ได้จางลง
    }
    drag.ghost.style.transform = `translate(${e.clientX - 32}px, ${e.clientY - 32}px)`;
    const over = slotAt(e);
    for (const btn of el.slots.children) btn.classList.toggle('is-over', btn === over && poolFor(picked, btn.dataset.slot).includes(drag.key));
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const { key, ghost } = drag;
    const to = ghost && slotAt(e)?.dataset.slot;
    dragEnd();
    if (!ghost) return;
    // ปล่อยหลังลาก เบราว์เซอร์ยังยิง click ตามมาอีกหนึ่งที ต้องกลืนไว้ไม่ให้ใส่ซ้ำผิดช่อง
    const swallow = (c) => c.stopPropagation();
    window.addEventListener('click', swallow, { capture: true });
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
    if (to && poolFor(picked, to).includes(key)) equip(key, to);
  });
  window.addEventListener('pointercancel', dragEnd);

  // อาชีพ/ชุดสกิลจากบัญชีมาถึงหลังสร้างแผงแล้ว · แผงวาดใหม่เองทุกครั้งที่เปิด
  window.addEventListener('chok:prefs', () => {
    picked = loadSavedClass();
    skills = cleanSkills(picked, readSkills(picked));
  });

  return { render, close: player.close, get: () => ({ cls: picked, skills: reload() }) };
}
