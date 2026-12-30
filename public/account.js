import { createProfileSync, startingProfile } from './profile-sync.js';
import { setFace } from './animal-avatar.js';
import { createProfileSheet } from './profile-sheet.js';
import { icon } from './icons.js';
import { avatar } from './ui.js';

const el = id => document.getElementById(id);
const status = text => { el('account-note').textContent = text; };
const SLOW_MS = 500;

const KEEPALIVE_LIMIT = 60_000;

async function request(path, body, { keepalive = false, method = 'POST', marker } = {}) {
  const options = { cache: 'no-store', keepalive, signal: AbortSignal.timeout(12000) };
  if (body) Object.assign(options, {
    method, headers: { 'Content-Type': 'application/json', 'X-Chok-Account': '1' },
    body: JSON.stringify(body),
  });
  if (marker) options.headers = { ...options.headers, 'X-Chok-Marker': marker };
  const response = await fetch('/api/auth/' + path, options);
  if (!response.ok) throw Object.assign(new Error('บัญชีไม่พร้อมใช้งาน'), { status: response.status });
  return response.status === 204 ? null : response.json();
}

// ช่องทางของคลังเพลงและยอดฟัง · เบราว์เซอร์จำกัดคำขอแบบ keepalive ที่ 64 KB
const libraryRequest = marker => (method, body, { leaving = false, path = 'library' } = {}) => request(path, body, {
  method, marker, keepalive: leaving && new Blob([JSON.stringify(body)]).size < KEEPALIVE_LIMIT,
});

let googleScript = null;
function loadGoogle() {
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      googleScript = null; // กดใหม่แล้วลองโหลดอีกครั้ง
      reject(new Error('โหลด Google ไม่ได้'));
    };
    document.head.append(script);
  });
  return googleScript;
}

// วางปุ่ม Google ในกล่องที่กำหนด · active = กล่องนั้นยังเปิดอยู่ไหม กันป๊อปอัปที่ตอบช้ามารีเฟรชหน้าระหว่างฟัง
async function googleButton({ host, clientId, note, active, busy = () => {}, keepName, beforeLogin, failText }) {
  const fail = () => {
    host.hidden = true;
    note(failText);
  };
  host.hidden = false;
  host.replaceChildren();
  try {
    await loadGoogle();
    const { nonce } = await request('challenge', {});
    const google = window.google.accounts.id;
    google.initialize({
      client_id: clientId, nonce, auto_select: false, ux_mode: 'popup',
      async callback({ credential }) {
        if (!active()) return;
        busy(true);
        note('กำลังยืนยันบัญชีกับ Google…');
        try {
          await request('google', { credential, nonce });
          // ชื่อที่พิมพ์ค้างไว้ต้องยังอยู่หลังโหลดหน้าใหม่
          if (el('gate-name').value.trim()) keepName(el('gate-name').value);
          beforeLogin();
          location.reload();
        } catch {
          busy(false);
          fail();
        }
      },
    });
    const width = Math.min(400, Math.floor(host.clientWidth));
    google.renderButton(host, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'th', width });
  } catch { fail(); }
}

const atGate = () => !el('gate').hidden && !el('gate').classList.contains('is-leaving');
let login = null; // { clientId, keepName, beforeLogin } เมื่อเซิร์ฟเวอร์เปิดให้ล็อกอินได้

// reason = สิ่งที่เพิ่งกด เช่น "กดถูกใจ" · ว่าง = กดปุ่มล็อกอินเอง
export function askLogin(reason = '') {
  const dialog = el('login');
  const note = text => { el('login-note').textContent = text; };
  el('login-title').textContent = reason ? `ล็อกอินเพื่อ${reason}` : 'ล็อกอิน';
  note('');
  if (!dialog.open) dialog.showModal();
  const failText = 'ล็อกอิน Google ไม่ได้ตอนนี้ ปิดแล้วลองใหม่อีกครั้ง';
  // ขอรหัสใหม่ทุกครั้งที่เปิด เพราะรหัสเดิมหมดอายุใน 10 นาที
  if (login) googleButton({ ...login, host: el('login-google'), note, active: () => dialog.open, failText });
  else note(failText);
}

// มีชื่อแล้ว = การ์ดแทนช่องกรอก กดเข้าห้องได้เลย · ยังไม่มีชื่อ = ให้ตั้งครั้งเดียว
function showMember(name) {
  el('member-name').textContent = name || 'ล็อกอินแล้ว';
  el('member-card').hidden = false;
  el('member-edit').hidden = !name;
  el('gate-name-field').hidden = Boolean(name);
  if (!name) status('ตั้งชื่อครั้งเดียว ครั้งต่อไปไม่ต้องกรอก');
}

function label(text) {
  const span = document.createElement('span');
  span.className = 'lab';
  span.textContent = text;
  return span;
}

// รูปตัวเองในเมนูและในการ์ดหน้าเข้าเว็บ
function showFace(name) {
  el('account-btn').replaceChildren(avatar(name || 'ฉัน'), label(name || 'โปรไฟล์'));
  el('account-btn').title = 'โปรไฟล์';
  el('member-avatar').replaceChildren(avatar(name || 'ฉัน'));
  if (name) el('member-name').textContent = name;
}

function bindLogout(sync, { closeLibrary, reopenLibrary, toast }) {
  const buttons = [el('gate-logout'), el('room-logout')];
  const signOut = async () => {
    for (const button of buttons) button.disabled = true;
    try {
      await sync.settle();
      await closeLibrary();
      await request('logout', {});
      location.reload();
    } catch {
      reopenLibrary();
      const message = 'ออกจากระบบไม่ได้ ลองอีกครั้ง';
      if (el('gate').hidden) toast(message);
      else status(message);
      for (const button of buttons) button.disabled = false;
    }
  };
  for (const button of buttons) button.onclick = signOut;
}

function profileSync(member, toast, onResult) {
  const showState = state => {
  };
  showState('saved');
  return createProfileSync({
    saved: { name: member.name, look: member.look, avatar: member.avatar },
    write: (profile, options) => request('profile', { marker: member.marker, ...profile }, options),
    onState(state) {
      showState(state);
      onResult(state);
      if (state === 'error') toast('บันทึกชื่อและชุดกับบัญชีไม่ได้');
    },
  });
}

function bindProfile(sheet) {
  el('account-menu').hidden = false;
  el('account-btn').onclick = sheet.open;
  el('game-profile').onclick = sheet.open;
}

// ไม่ได้ล็อกอิน: ปุ่มในเมนูชวนล็อกอิน · แต่งตัวละครได้จากในเกม จำไว้ในเครื่องนี้
function openGuestProfile({ device, onLook, onProfileOpen }) {
  const sheet = createProfileSheet({
    guest: true,
    onToggle: onProfileOpen,
    current: () => ({ name: '', face: null, look: device().look }),
    async save({ look }) {
      onLook(look);
      return true;
    },
  });
  el('game-profile').onclick = sheet.open;
  if (!login) return;
  const button = el('account-btn');
  button.replaceChildren(icon('user'), label('ล็อกอิน'));
  button.title = 'ล็อกอิน';
  button.onclick = () => askLogin();
  el('account-menu').hidden = false;
}

// ชื่อ ชุด และรูปต้องส่งไปด้วยกันเสมอ เพราะบัญชีเก็บเป็นชุดเดียว
function openProfile(member, profile, { device, onName, onLook, onProfileOpen, stats, toast }) {
  let face = member.avatar ?? null;
  let { name } = profile;
  let state = 'saved';
  const sync = profileSync(member, toast, next => { state = next; });
  function adopt(next) {
    if (name && name !== next.name) setFace(name, null);
    name = next.name;
    face = next.avatar ?? null;
    setFace(name, face);
    onName(name);
    showMember(name);
    showFace(name);
  }
  const sheet = createProfileSheet({
    stats,
    onToggle: onProfileOpen,
    current: () => ({ name: name || device().name.trim(), face, look: device().look }),
    async save(next) {
      sync.push({ name: next.name, look: next.look, avatar: next.face });
      await sync.settle();
      if (state === 'error') return false;
      adopt({ name: next.name, avatar: next.face });
      onLook(next.look);
      return true;
    },
  });
  if (name) setFace(name, face);
  showMember(name);
  showFace(name);
  bindProfile(sheet);
  el('member-edit').onclick = sheet.open;
  const save = (typed, look) => {
    const next = typed.trim();
    if (next && next !== name) adopt({ name: next, avatar: face });
    sync.push({ name: typed, look, avatar: face });
  };
  return { sync, member: { marker: member.marker, save, flush: sync.flush, adopt(next) { sync.seen(next); adopt(next); } } };
}

export async function setupAccount(options) {
  if (!await signIn(options)) openGuestProfile(options);
}

// คืน true เมื่อเป็นสมาชิกที่ล็อกอินอยู่
async function signIn({ device, onMember, onGuest, openLibrary, closeLibrary, reopenLibrary, keepName, onName, onLook, onProfileOpen, onAccess, beforeLogin, stats, toast }) {
  const section = el('gate-account');
  // ฐานข้อมูลที่หลับอยู่ใช้เวลาตื่นสักครู่ บอกไว้จะได้ไม่คิดว่าหน้าค้าง
  const slow = setTimeout(() => {
    section.hidden = false;
    status('กำลังเช็กบัญชี…');
  }, SLOW_MS);
  let data;
  try {
    data = await request('me');
  } catch {
    section.hidden = false;
    status('โหลดบัญชีไม่ได้ ลองรีเฟรช หรือฟังไปก่อนได้เลย');
    onAccess('guest');
    return false;
  } finally {
    clearTimeout(slow);
  }
  section.hidden = !data.enabled;
  if (!data.enabled) {
    // เปิดเว็บผ่านที่อยู่อื่นที่ล็อกอินไม่ได้ (เช่น 127.0.0.1) ก็ยังต้องล็อกอินเหมือนกัน
    onAccess(data.required ? 'guest' : 'open');
    return false;
  }
  if (!data.member) {
    onGuest();
    onAccess('guest');
    login = { clientId: data.clientId, keepName, beforeLogin };
    googleButton({
      ...login, host: el('google-button'), note: status, active: atGate,
      busy: on => { el('gate-form').inert = on; },
      failText: 'ล็อกอิน Google ไม่ได้ตอนนี้ ลองรีเฟรช หรือฟังไปก่อนได้เลย',
    });
    return false;
  }
  const { member } = data;
  const profile = startingProfile(member, device());
  const { sync, member: session } = openProfile(member, profile, { device, onName, onLook, onProfileOpen, stats, toast });
  onMember(session, profile);
  bindLogout(sync, { closeLibrary, reopenLibrary, toast });
  // คลังดึงจากบัญชีต่อเบื้องหลัง เข้าห้องเพื่อนได้ทันที · ฟังคนเดียวรอเอง เพราะต้องใช้คิวล่าสุด
  const opening = openLibrary(member.key, libraryRequest(member.marker));
  onAccess('member', opening);
  status(profile.name ? '' : 'ตั้งชื่อครั้งเดียว ครั้งต่อไปไม่ต้องกรอก');
  return true;
}
