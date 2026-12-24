// โหมดผูกโซ่สองคน: จับคู่ ส่งตำแหน่งให้คู่คนเดียว และเป็นคนสั่งว่าทั้งคู่กลับจุดเซฟไหน
// ฟิสิกส์โซ่คิดที่เครื่องผู้เล่น (public/sky-chain.js) ส่วนสิทธิ์ปีกยังตรวจรายคนที่ server/parkour.js เหมือนโหมดเดี่ยว
import { createPerSecondLimiter } from './avatar.js';
import { islands, SAVES } from '../public/sky-land.js';

const FINISH = islands.length - 1;
const INVITE_MS = 30_000;
const POSE_PER_SEC = 20;
const LIMIT = { x: 60, top: islands[FINISH].y + 40, bottom: -90, z: islands[FINISH].z - 60 };

const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const isIndex = (i) => Number.isInteger(i) && i >= 0 && i <= FINISH;

// ตำแหน่งในด่าน: ผิดรูปหรือหลุดขอบ = ทิ้งทั้งก้อน ไม่บีบค่า เพราะค่าบีบแล้วจะดึงอีกคนผิดทาง
export function cleanChainPose(raw) {
  const { x, y, z, ry, vy, g, r, i, t } = raw ?? {};
  const ok = between(x, -LIMIT.x, LIMIT.x) && between(y, LIMIT.bottom, LIMIT.top) && between(z, LIMIT.z, 60)
    && between(ry, -1e4, 1e4) && between(vy, -200, 200) && between(r, 0, 20) && isIndex(i) && Number.isInteger(t);
  return ok ? { x, y, z, ry, vy, g: g === true, r, i, t } : null;
}
export const saveFor = (a, b) => SAVES.findLast((s) => s <= Math.min(a, b));

export function createChains({ now = Date.now } = {}) {
  const invites = new Map(); // คนชวน → { to, until }
  const pairs = new Map(); // socket id → คู่ (สองคนชี้ก้อนเดียวกัน)

  function bind(socket, { users, allow }) {
    const id = socket.id;
    const allowPose = createPerSecondLimiter(POSE_PER_SEC);
    const send = (to, type, data) => (to === id ? socket : socket.to(to)).emit(type, data);
    const both = (pair, type, make) => pair.ids.forEach((one, side) => send(one, type, make(one, side)));
    const nameOf = (who) => users()?.get(who)?.name ?? '';

    function begin(pair) {
      Object.assign(pair, { at: now(), turn: pair.turn + 1, index: [0, 0] });
      both(pair, 'chain:start', (_, side) => {
        const partner = pair.ids[1 - side];
        return { partner, name: nameOf(partner), side, at: pair.at, turn: pair.turn };
      });
    }
    function leave() {
      invites.delete(id);
      const pair = pairs.get(id);
      if (!pair) return;
      pair.ids.forEach((one) => pairs.delete(one));
      send(pair.ids.find((one) => one !== id), 'chain:end', { name: nameOf(id) });
    }

    socket.on('chain:invite', (to, ack) => {
      if (typeof ack !== 'function') return;
      if (!allow()) return ack({ error: 'กดถี่ไป รอแป๊บนึง' });
      if (to === id || !users()?.has(id) || !users().has(to)) return ack({ error: 'เพื่อนออกจากห้องไปแล้ว' });
      if (pairs.has(to) || pairs.has(id)) return ack({ error: 'มีคนผูกโซ่อยู่แล้ว รอรอบหน้า' });
      invites.set(id, { to, until: now() + INVITE_MS });
      send(to, 'chain:invited', { from: id, name: nameOf(id), ms: INVITE_MS });
      return ack({ ok: true, ms: INVITE_MS });
    });
    socket.on('chain:cancel', () => {
      const asked = invites.get(id);
      invites.delete(id);
      if (asked) send(asked.to, 'chain:cancelled', { from: id });
    });
    socket.on('chain:answer', (raw) => {
      const from = raw?.from, asked = invites.get(from);
      if (!asked || asked.to !== id) return;
      invites.delete(from);
      if (!users()?.has(from)) return;
      if (raw.ok !== true || asked.until < now()) return send(from, 'chain:declined', { name: nameOf(id), busy: raw.busy === true });
      if (pairs.has(id) || pairs.has(from)) return;
      const pair = { ids: [from, id], turn: 0 };
      pairs.set(from, pair).set(id, pair);
      begin(pair);
    });
    socket.on('chain:pose', (raw) => {
      const pair = pairs.get(id), pose = pair && allowPose(now()) && cleanChainPose(raw);
      if (!pose || pose.t !== pair.turn) return; // แพ็กเก็ตจากก่อนกลับจุดเซฟ ใช้ไม่ได้แล้ว
      const side = pair.ids.indexOf(id);
      pair.index[side] = pose.i;
      send(pair.ids[1 - side], 'chain:pose', pose);
    });
    // ตกพร้อมกันส่งมาสองครั้งในรอบเดียว: turn กันไม่ให้ย้อนสองหน
    socket.on('chain:fall', (raw) => {
      const pair = pairs.get(id);
      if (!pair || raw?.turn !== pair.turn || !isIndex(raw.index)) return;
      pair.index[pair.ids.indexOf(id)] = raw.index;
      const save = saveFor(...pair.index);
      Object.assign(pair, { turn: pair.turn + 1, index: [save, save] });
      both(pair, 'chain:reset', () => ({ index: save, turn: pair.turn, by: id }));
    });
    socket.on('chain:again', () => {
      const pair = pairs.get(id);
      if (pair && allow()) begin(pair);
    });
    socket.on('chain:leave', leave);
    socket.on('disconnect', leave);
  }
  return { bind };
}
