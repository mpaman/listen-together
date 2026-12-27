// ระดับเสียงเพลงของ "เครื่องนี้" เท่านั้น (ไม่ส่งให้คนอื่นในห้อง ไม่ผ่าน server) · จำไว้ใน localStorage
// มีแถบปรับเสียงได้หลายที่ (ใต้ปุ่มเล่นเพลง + แถบเพลงในหน้าเกม) → ทุกแถบผูกกับ state เดียว ขยับที่ไหนอีกที่ตามด้วย
// ปิดเสียงจากระบบ (เป็น host ฟังจาก YouTube Music อยู่แล้ว) แยกจากปิดเองของผู้ใช้ → เลิก host แล้วเสียงกลับมาเท่าที่ตั้งไว้

export const VOLUME_KEY = 'listen-together:volume';
const DEFAULT_LEVEL = 100; // YouTube ลดเพลงที่ดังลงให้อยู่แล้ว เริ่มต่ำกว่านี้จะเบากว่าแอปอื่นจนฟังเหมือนเสียงไม่ดี
const RESTORE_LEVEL = 80; // เปิดเสียงคืนจาก 0 · จากเงียบไปดังเต็มทันทีจะตกใจ
const STEP = 5;
const DUCK_RATIO = 0.25; // ตอนเล่นข้อความเสียง เพลงเหลือ 1/4 ให้ฟังเพื่อนพูดรู้เรื่อง

// ค่าที่เก็บไว้เสีย/ไม่มี → ค่าเริ่มต้น · ปัดให้อยู่ 0..100
export function parseSaved(raw) {
  try {
    const v = JSON.parse(raw ?? 'null');
    const level = Number.isFinite(v?.level) ? Math.round(Math.min(100, Math.max(0, v.level))) : DEFAULT_LEVEL;
    return { level, muted: v?.muted === true };
  } catch {
    return { level: DEFAULT_LEVEL, muted: false };
  }
}

// ไอคอนตามระดับที่ "ได้ยินจริง": ปิด/0 = ลำโพงกากบาท · เบา = คลื่นเดียว · ดัง = สองคลื่น
export function iconFor(level, muted) {
  if (muted || level === 0) return 'i-volume-off';
  return level < 50 ? 'i-volume-low' : 'i-volume';
}

/**
 * @param {{ getPlayer: () => any, forcedMute: () => boolean, storage?: Storage }} deps
 */
export function createVolume({ getPlayer, forcedMute, storage = globalThis.localStorage }) {
  let state = parseSaved(read());
  let ducked = false; // ลดเสียงเพลงชั่วคราวตอนเล่นข้อความเสียง (ไม่จำลง storage)
  const views = [];

  function read() {
    try {
      return storage?.getItem(VOLUME_KEY);
    } catch {
      return null; // โหมดส่วนตัวบางเบราว์เซอร์ห้ามใช้ storage
    }
  }
  function save() {
    try {
      storage?.setItem(VOLUME_KEY, JSON.stringify(state));
    } catch {
      // ไม่เป็นไร แค่จำไม่ได้รอบหน้า
    }
  }

  // ส่งค่าให้ตัวเล่น YouTube (ยังโหลดไม่เสร็จ = ข้าม เดี๋ยว initPlayer เรียก apply อีกรอบ)
  function apply() {
    const player = getPlayer();
    if (player) {
      player.setVolume(ducked ? Math.round(state.level * DUCK_RATIO) : state.level);
      if (forcedMute() || state.muted || state.level === 0) player.mute();
      else player.unmute();
    }
    for (const view of views) render(view);
  }

  const isOpen = (box) => box.classList.contains('is-open');

  function setOpen(view, on) {
    if (isOpen(view.box) === on) return;
    view.box.classList.toggle('is-open', on);
    view.slider.tabIndex = on ? 0 : -1;
    render(view);
  }

  // เมาส์ออกแล้วหุบ · จอสัมผัสไม่มีเมาส์ออก จึงหุบเมื่อแตะที่อื่น · ลากแถบค้างอยู่ห้ามหุบใส่มือ
  function foldAway(view) {
    const close = () => setOpen(view, false);
    let dragging = false;
    view.slider.tabIndex = -1;
    view.slider.addEventListener('pointerdown', () => { dragging = true; });
    view.box.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !dragging && close());
    view.box.addEventListener('focusout', (e) => e.relatedTarget && !view.box.contains(e.relatedTarget) && close());
    view.box.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    document.addEventListener('pointerdown', (e) => !view.box.contains(e.target) && close());
    document.addEventListener('pointerup', (e) => {
      if (dragging && !view.box.contains(e.target)) close();
      dragging = false;
    });
  }

  function render({ button, slider, box }) {
    const silent = state.muted || state.level === 0;
    const shown = silent ? 0 : state.level;
    slider.value = String(shown);
    slider.style.setProperty('--pct', `${shown}%`);
    slider.setAttribute('aria-valuetext', silent ? 'ปิดเสียง' : `เสียง ${state.level}%`);
    button.querySelector('use')?.setAttribute('href', `#${iconFor(state.level, state.muted)}`);
    const closed = box && !isOpen(box);
    const muteLabel = silent ? 'เปิดเสียงเพลง' : 'ปิดเสียงเพลง';
    const label = closed ? 'ปรับเสียงเพลง' : muteLabel;
    button.setAttribute('aria-label', label);
    button.title = label;
    if (box) button.setAttribute('aria-expanded', String(!closed));
    else button.setAttribute('aria-pressed', String(silent));
  }

  function set(next) {
    state = { ...state, ...next };
    save();
    apply();
  }

  function toggleMute() {
    // ลากลงไปถึง 0 แล้วกดลำโพง = อยากได้เสียงคืน → กลับไประดับที่ฟังได้ยิน ไม่ใช่เปิดแล้วยังเงียบ
    if (state.level === 0) set({ level: RESTORE_LEVEL, muted: false });
    else set({ muted: !state.muted });
  }

  // ผูกปุ่ม + แถบเลื่อนหนึ่งชุด (เรียกได้หลายชุด) · box = เห็นแค่ลำโพง กดแล้วแถบค่อยกางออก กดซ้ำตอนกางอยู่ = ปิดเสียง
  function bind(button, slider, box = null) {
    const view = { button, slider, box };
    views.push(view);
    slider.addEventListener('input', () => set({ level: Number(slider.value), muted: false }));
    button.addEventListener('click', () => (box && !isOpen(box) ? setOpen(view, true) : toggleMute()));
    if (box) foldAway(view);
    // ลูกศรบนปุ่มลำโพงก็ปรับได้ (คีย์บอร์ดไม่ต้องแท็บไปหาแถบ)
    button.addEventListener('keydown', (e) => {
      const d = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation(); // ไม่ให้ลูกศรไปเดินตัวละครในหน้าเกมด้วย
      set({ level: Math.min(100, Math.max(0, state.level + d)), muted: false });
    });
    render(view);
    return view;
  }

  function duck(on) {
    if (ducked === on) return;
    ducked = on;
    apply();
  }

  // ค่าในที่เก็บถูกเปลี่ยนจากข้างนอก (ซิงก์จากบัญชี)
  function reload() {
    state = parseSaved(read());
    apply();
  }

  return { apply, bind, toggleMute, duck, reload, get: () => ({ ...state }) };
}
