// ห้องรอโหมดเหลือคนสุดท้ายในเมนูประลอง: เข้าร่วม เลือกจำนวน NPC แล้วกดเริ่ม
// server เป็นคนตัดสินว่าเริ่มได้ไหม (server/duel-ffa.js) · ชื่อมาจากคนอื่น ใส่เป็นข้อความเท่านั้น
import { CLASS_NAMES, FFA } from './arena-rules.js';

const $ = (id) => document.getElementById(id);

export function createFfaLobby({ socket, getPick, toast }) {
  let people = [];
  let bots = 3;
  let drawn = '';
  let wasIn = false;
  const mine = () => people.some((p) => p.id === socket.id);
  const send = (payload) => socket.emit('duel:ffa', payload, (res) => res?.error && toast(res.error));
  const botsNow = () => Math.min(bots, FFA.max - people.length);
  const total = () => people.length + botsNow();

  function button(text, cls, onClick, { disabled = false, label } = {}) {
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: text, disabled });
    if (label) btn.setAttribute('aria-label', label);
    btn.addEventListener('click', onClick);
    return btn;
  }
  function setBots(n) {
    bots = Math.max(0, Math.min(FFA.max - people.length, n));
    render();
  }
  function render() {
    const box = $('duel-ffa-box');
    if (!box) return;
    const badge = $('duel-ffa-count');
    badge.hidden = !people.length;
    badge.textContent = `รออยู่ ${people.length} คน`;
    if (mine() && !wasIn) $('duel-ffa').open = true; // เข้าห้องแล้วต้องเห็นปุ่มเริ่ม · พับเองทีหลังได้
    wasIn = mine();
    // วาดใหม่เฉพาะตอนข้อมูลเปลี่ยน ไม่งั้นโฟกัสคีย์บอร์ดหลุด
    const key = JSON.stringify([socket.id, people, bots]);
    if (key === drawn) return;
    drawn = key;
    const focus = box.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent : null;
    const list = document.createElement('ul');
    list.append(...people.map((p) => {
      const li = document.createElement('li');
      li.textContent = `${p.name}${p.id === socket.id ? ' (คุณ)' : ''} · ${CLASS_NAMES[p.cls] ?? ''}`;
      return li;
    }));
    list.hidden = !people.length;
    const step = document.createElement('div');
    step.className = 'ffa-bots';
    const count = Object.assign(document.createElement('output'), { textContent: String(botsNow()) });
    step.append(Object.assign(document.createElement('span'), { textContent: 'เติม NPC' }),
      button('−', 'ffa-step', () => setBots(botsNow() - 1), { disabled: botsNow() <= 0, label: 'ลด NPC' }), count,
      button('+', 'ffa-step', () => setBots(botsNow() + 1), { disabled: total() >= FFA.max, label: 'เพิ่ม NPC' }));
    const row = document.createElement('div');
    row.className = 'ffa-actions';
    if (mine()) {
      const enough = total() >= FFA.min;
      row.append(button(enough ? `เริ่ม ${total()} คน` : `ต้องมี ${FFA.min} คน`, 'panel-cta', () => send({ start: true, bots: botsNow() }), { disabled: !enough }), button('ออก', 'panel-cta is-quiet', () => send({ join: false })));
    } else row.append(button('เข้าร่วม', 'panel-cta', () => send({ join: true, ...getPick() }), { disabled: people.length >= FFA.max }));
    box.replaceChildren(list, ...(mine() ? [step] : []), row);
    if (focus) [...box.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === focus)?.focus();
  }
  return {
    mine,
    count: () => people.length,
    render,
    update(next) {
      const before = new Set(people.map((p) => p.id));
      people = Array.isArray(next) ? next : [];
      const joined = people.find((p) => !before.has(p.id) && p.id !== socket.id);
      if (joined && !mine()) toast(`${joined.name} รอเล่นโหมดเหลือคนสุดท้าย ดูในปุ่มประลอง หัวข้อโหมดเสริม`, 'sword');
      render();
    },
    reset(next) {
      people = Array.isArray(next) ? next : [];
      render();
    },
    // เปลี่ยนอาชีพหรือสกิลระหว่างรอ → ส่งชุดใหม่
    syncPick() {
      const me = people.find((p) => p.id === socket.id);
      if (!me) return;
      const { cls, skills } = getPick();
      if (me.cls !== cls || ['q', 'r', 'v'].some((slot) => me.skills?.[slot] !== skills?.[slot])) send({ join: true, cls, skills });
    },
  };
}
