// ท้าเฉพาะคน: รายชื่อคนในห้องในเมนูประลอง (กด "ท้า") + การ์ดคำท้าที่คนอื่นส่งมา (รับ/ไม่รับ)
// server เป็นคนตัดสิน (duel.js § ท้าเฉพาะคน) · ที่นี่แค่แสดงสถานะ · ชื่อมาจากคนอื่น ใส่เป็นข้อความเท่านั้น
const $ = (id) => document.getElementById(id);

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${name}`);
  svg.append(use);
  return svg;
}

function button(text, primary, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = text;
  btn.className = primary ? 'is-primary' : '';
  btn.addEventListener('click', onClick);
  return btn;
}

// getPick() = { cls, skills } ที่จะใช้ลงสนาม · canPlay() = เครื่องนี้เล่นลานประลองได้ไหม (คอมเท่านั้น)
export function createChallenges({ socket, getPlayers, getPick, toast, canPlay }) {
  let pending = null; // คำท้าของเราที่รอคำตอบ { to, name, timer }
  const invites = new Map(); // ไอดีคนท้า → { card, timer }
  const stack = document.createElement('div');
  stack.className = 'duel-invites';
  // เต็มจออยู่ ของนอก element ที่เต็มจอจะมองไม่เห็น → ย้ายกองการ์ดตามเข้าไป
  const placeStack = () => (document.fullscreenElement ?? document.body).append(stack);
  document.addEventListener('fullscreenchange', placeStack);
  placeStack();

  // ---------- คำท้าของเรา ----------
  function clearPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending = null;
    render();
  }
  function challenge({ id, name }) {
    socket.emit('duel:challenge', { to: id, ...getPick() }, (res) => {
      if (res?.error) return toast(res.error);
      if (!res?.sent) return; // อีกฝ่ายท้าเราอยู่แล้ว = เริ่มเลย (duel:start จัดการต่อ)
      clearTimeout(pending?.timer);
      const timer = setTimeout(() => {
        clearPending();
        toast(`${name} ไม่ได้ตอบคำท้า`);
      }, res.ms);
      pending = { to: id, name, timer };
      render();
      toast(`ท้า ${name} แล้ว รอคำตอบ…`, 'sword');
    });
  }
  function cancel() {
    socket.emit('duel:challenge', { to: null });
    clearPending();
  }
  function playerRow(player) {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = player.name;
    const waiting = pending?.to === player.id;
    const btn = waiting ? button('ยกเลิก', false, cancel) : button('ท้า', true, () => challenge(player));
    btn.setAttribute('aria-label', waiting ? `ยกเลิกคำท้าที่ส่งให้ ${player.name}` : `ท้า ${player.name}`);
    if (!waiting) btn.prepend(icon('i-sword'));
    row.append(name, btn);
    return row;
  }
  function render() {
    const box = $('duel-players');
    if (!box) return;
    const list = getPlayers();
    box.hidden = list.length === 0;
    $('duel-player-rows').replaceChildren(...list.map(playerRow));
  }

  // ---------- คำท้าที่ส่งมาหาเรา ----------
  function remove(from) {
    const invite = invites.get(from);
    if (!invite) return;
    clearTimeout(invite.timer);
    invite.card.remove();
    invites.delete(from);
  }
  function answer(from, accept, card) {
    for (const btn of card.querySelectorAll('button')) btn.disabled = true;
    socket.emit('duel:answer', { from, accept, ...(accept ? getPick() : {}) }, (res) => {
      if (res?.error) {
        toast(res.error);
        // ลานเต็ม = คำท้ายังอยู่ กดใหม่ได้ · หมดอายุ/ถูกยกเลิก การ์ดหายเองตามเวลาหรือ duel:challengeGone
        for (const btn of card.querySelectorAll('button')) btn.disabled = false;
        return;
      }
      remove(from);
    });
  }
  function incoming({ from, name, ms }) {
    if (!canPlay()) {
      socket.emit('duel:answer', { from, accept: false, reason: 'mobile' });
      toast(`${name} ท้าประลอง แต่ลานประลองเล่นได้บนคอมเท่านั้น`);
      return;
    }
    remove(from);
    const card = document.createElement('div');
    card.className = 'duel-invite';
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-label', 'คำท้าประลอง');
    const text = document.createElement('p');
    text.textContent = `${name} ท้าประลองกับคุณ`;
    const actions = document.createElement('div');
    actions.className = 'duel-invite-actions';
    actions.append(
      button('ไม่รับ', false, () => answer(from, false, card)),
      button('รับ', true, () => answer(from, true, card)),
    );
    const time = document.createElement('i');
    time.className = 'duel-invite-time';
    time.style.animationDuration = `${ms}ms`;
    card.append(icon('i-sword'), text, actions, time);
    stack.append(card);
    invites.set(from, { card, timer: setTimeout(() => remove(from), ms) });
  }

  return {
    render,
    incoming,
    gone: remove,
    declined({ by, name, reason }) {
      if (pending?.to !== by) return;
      clearPending();
      toast(reason === 'mobile' ? `${name} ใช้มือถืออยู่ เล่นลานประลองไม่ได้` : `${name} ไม่รับคำท้า`);
    },
    // มีแมตช์เริ่ม: คนที่ลงสนามแล้ว คำท้าที่เกี่ยวข้องใช้ไม่ได้ · ถ้าเป็นเราเองล้างทั้งหมด
    matchStarted(ids) {
      if (ids.includes(socket.id)) {
        for (const from of [...invites.keys()]) remove(from);
        clearPending();
        return;
      }
      ids.forEach(remove);
      if (pending && ids.includes(pending.to)) clearPending();
    },
    playerLeft(id) {
      remove(id);
      if (pending?.to === id) clearPending();
    },
    reset() {
      for (const from of [...invites.keys()]) remove(from);
      clearPending();
    },
  };
}
