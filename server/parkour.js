// ผลผ่านด่านปีก: เซิร์ฟเวอร์เป็นคนตัดสินว่าใครสวมปีกได้ client แค่รายงานว่าถึงแท่นไหนแล้ว
// ตรวจได้: ต้องผ่านครบทุกแท่นตามลำดับ และเร็วกว่าที่คนวิ่งจริงทำได้ไม่ได้
// ตรวจไม่ได้: คนที่เขียนโปรแกรมส่งทีละแท่นด้วยจังหวะเหมือนคนจริง (ต้องคิดฟิสิกส์ที่เซิร์ฟเวอร์ถึงจะกันได้)
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { islands, minStepMs } from '../public/sky-land.js';
import { equippedWing, WINGS_FOR_ALL } from '../public/wing-options.js';

const FINISH = islands.length - 1;
const RUN_TTL_MS = 60 * 60 * 1000;
const MAX_PASSED = 5000;

// เวลาเร็วสุดสะสมถึงแต่ละแท่น · เทียบแบบสะสมเพราะเน็ตกระตุกแล้วหลายแพ็กเก็ตอาจมาถึงพร้อมกัน
export const earliest = islands.reduce((sum, _, i) => [...sum, i ? sum[i - 1] + minStepMs(i) : 0], []);

export const startRun = (now) => ({ startedAt: now, reached: 0, broken: false });

// คืนรอบใหม่เสมอ · ย้อนกลับจุดเซฟแล้ววิ่งซ้ำ = เลขเดิม ไม่นับและไม่ผิด
export function stepRun(run, index, now) {
  if (!run || run.broken || !Number.isInteger(index) || index <= run.reached) return run;
  const spent = now - run.startedAt;
  const fair = index === run.reached + 1 && index <= FINISH && spent >= earliest[index] && spent < RUN_TTL_MS;
  return fair ? { ...run, reached: index } : { ...run, broken: true };
}
export const finished = (run) => Boolean(run && !run.broken && run.reached === FINISH);

// ---------- ใบผ่านด่าน: ให้เครื่องผู้เล่นเก็บไว้ยื่นรอบหน้า แก้เองไม่ได้เพราะไม่มีกุญแจ ----------
const sign = (body, secret) => createHmac('sha256', secret).update('wing-pass:' + body).digest('base64url');

export function signPass(owner, now, secret) {
  const body = Buffer.from(JSON.stringify({ owner, at: now })).toString('base64url');
  return body + '.' + sign(body, secret);
}

export function verifyPass(token, owner, secret) {
  if (typeof token !== 'string' || token.length > 400) return false;
  const [body, mark] = token.split('.');
  if (!body || !mark) return false;
  const want = Buffer.from(sign(body, secret)), got = Buffer.from(mark);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  try {
    const pass = JSON.parse(Buffer.from(body, 'base64url').toString());
    // ใบของแขก (ไม่ล็อกอิน) ใช้ต่อหลังล็อกอินได้ แต่ใบของบัญชีหนึ่งใช้กับอีกบัญชีไม่ได้
    return pass.owner === null || pass.owner === owner;
  } catch {
    return false;
  }
}

// หน้าตาที่คนอื่นเห็น: ยังไม่ผ่านด่าน = เอาปีกออก แต่ค่าที่เลือกไว้ยังเก็บอยู่ ผ่านแล้วปีกขึ้นเอง
export function wornLook(look, allowed) {
  if (allowed || !equippedWing(look)) return look;
  const { wing, ...rest } = look;
  return rest;
}

export function createWingPasses(secret = process.env.WING_PASS_SECRET, { open = WINGS_FOR_ALL } = {}) {
  if (!secret) console.warn('[parkour] ไม่ได้ตั้ง WING_PASS_SECRET ใบผ่านด่านจะใช้ไม่ได้หลังรีสตาร์ตเซิร์ฟเวอร์');
  const key = secret || randomBytes(32).toString('hex');
  const passed = new Set(); // บัญชีที่ผ่านแล้วในรอบเปิดเซิร์ฟเวอร์นี้ → เข้าจากอีกเครื่องก็ได้ปีก
  const ownerOf = (socket) => socket.data.account?.id ?? null;

  function remember(owner) {
    if (!owner) return;
    if (passed.size >= MAX_PASSED) passed.delete(passed.values().next().value);
    passed.add(owner);
  }
  // เปิดให้ลองปีกได้ทุกคนโดยไม่แจกกรอบผู้พิชิตให้คนที่ยังไม่ผ่าน
  const cleared = socket => socket.data.wings === true || passed.has(ownerOf(socket));
  const allowed = socket => open || cleared(socket);

  function grant(socket, onGrant) {
    const first = !cleared(socket);
    socket.data.wings = true;
    remember(ownerOf(socket));
    if (first) onGrant();
  }

  function bind(socket, { ready, allow, onGrant }) {
    let run = null;
    socket.on('parkour:start', () => {
      if (ready() && allow()) run = startRun(Date.now());
    });
    socket.on('parkour:step', (index, ack) => {
      if (!run) return typeof ack === 'function' && ack({ ok: false });
      run = stepRun(run, index, Date.now());
      const won = index === FINISH && finished(run);
      if (won) {
        grant(socket, onGrant);
        run = null;
      }
      if (typeof ack === 'function') ack(won ? { ok: true, pass: signPass(ownerOf(socket), Date.now(), key) } : { ok: false });
    });
    socket.on('parkour:claim', (token, ack) => {
      if (!allow()) return;
      const valid = verifyPass(token, ownerOf(socket), key);
      if (valid) grant(socket, onGrant);
      if (typeof ack === 'function') ack({ ok: valid });
    });
  }
  return { bind, allowed, cleared };
}
