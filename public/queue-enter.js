// เพลงใหม่เข้าคิว: ปกลอยจากแถวที่กดมาลงในช่องของมันพอดี แถวอื่นเลื่อนหลบ แล้วชื่อเพลงค่อย ๆ ขึ้น
// ขยับเฉพาะเพลงที่มีคนกดเพิ่ม เพลงที่ระบบเติมเองโผล่มาเงียบ ๆ
import { move } from './motion.js';

const STEP_MS = 35;
const STEPS_MAX = 8; // เพิ่มทั้งเพลย์ลิสต์ แถวหลัง ๆ ขึ้นพร้อมกัน ไม่ต้องรอเป็นวินาที
const LAND_MS = 220;
const ROWS_MAX = 24; // แถวหลังจากนี้อยู่นอกจอ ขยับไปก็ไม่มีใครเห็น

/** เพลงใหม่ไปต่อท้ายเพลงไหน · ฟังคนเดียวเพลงที่เลือกเองแทรกก่อนเพลงที่ระบบเติม (ตรงกับ chosenFirst ใน solo-rules.js) */
export function rowBefore(queue, currentId, solo) {
  const at = queue.findIndex((x) => x.id === currentId);
  const firstAuto = solo ? queue.findIndex((x, i) => i > at && x.auto) : -1;
  return queue[(firstAuto < 0 ? queue.length : firstAuto) - 1] ?? null;
}

/** ช่องอยู่นอกจอ (คิวยาว) ให้ชี้ที่ขอบแทน จะได้รู้ว่าไปทางไหน */
export const clampTop = (top, size, { from, to }) => Math.max(from, Math.min(top, to - size));

export function createEntrance(list) {
  const flying = new Map(); // videoId → งานที่จบเมื่อปกบินถึง

  function screenPart() {
    const { top, bottom } = list.getBoundingClientRect();
    return { from: Math.max(top, 0), to: Math.min(bottom, innerHeight) };
  }

  /** กรอบของช่องปกที่เพลงใหม่จะไปอยู่ · คิวไม่ได้เปิดอยู่ = null */
  function landing(room, solo) {
    if (!list.clientWidth || !list.checkVisibility?.({ visibilityProperty: true })) return null;
    const part = screenPart();
    if (part.to - part.from < 60) return null;
    const before = rowBefore(room.queue, room.currentId, solo);
    const row = before && list.querySelector(`:scope > .song[data-id="${CSS.escape(before.id)}"]`);
    const cover = row?.querySelector('.thumb')?.getBoundingClientRect();
    if (!cover) {
      const { left } = list.getBoundingClientRect();
      return { left: left + 8, top: part.from + 7, width: 44, height: 44 };
    }
    const top = clampTop(cover.top + row.offsetHeight, cover.height, part);
    return { left: cover.left, top, width: cover.width, height: cover.height };
  }

  function expect(videoId, landed) {
    flying.set(videoId, landed);
    landed.then(() => flying.get(videoId) === landed && flying.delete(videoId));
  }

  // ปกตัวจริงซ่อนไว้จนตัวที่บินมาถึง ไม่งั้นเห็นสองใบ
  function awaitCover(row, landed) {
    const cover = row.querySelector('.thumb');
    cover.style.opacity = '0';
    landed.then(() => {
      cover.style.opacity = '';
      move(cover, [{ transform: 'scale(1.16)' }, { transform: 'none' }], { ms: LAND_MS });
    });
  }

  /** rows = [{ node, videoId }] แถวที่เพิ่งวางลงในรายการ */
  function play(rows) {
    rows.slice(0, ROWS_MAX).forEach(({ node, videoId }, i) => {
      const landed = flying.get(videoId);
      if (landed) awaitCover(node, landed);
      const from = landed ? 'translateX(14px)' : 'translateY(16px)';
      const parts = landed ? node.querySelectorAll('.song-meta, .row-end') : [node.querySelector('.song-in')];
      for (const part of parts) move(part, [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { delay: Math.min(i, STEPS_MAX) * STEP_MS });
    });
  }

  return { landing, expect, play };
}
