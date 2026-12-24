// จำเพลงที่คนหนึ่งเพิ่งเอาออก เพื่อให้กด "เอากลับมา" ได้
// เก็บที่เซิร์ฟเวอร์ ไม่ให้หน้าเว็บส่งเพลงกลับมาเอง ไม่งั้นปลอมชื่อคนเพิ่มหรือเพลงที่ระบบเติมได้
export const UNDO_MS = 60_000;

/**
 * เพลงใน ids ที่หายไประหว่าง before กับ after พร้อมตำแหน่งเดิม
 * ฟังคนเดียวตัดเพลงเก่าทิ้งเองด้วย จึงต้องระบุว่าเพลงไหนที่คนสั่งเอาออก
 * ahead = ตอนนั้นยังฟังไม่จบ (นับเพลงที่เล่นอยู่ด้วย) เอากลับมาแล้วต้องได้ฟัง
 */
export function takenOut(before, after, ids) {
  const asked = new Set(ids);
  const left = new Set(after.queue.map((x) => x.id));
  const current = before.queue.findIndex((x) => x.id === before.currentId);
  return before.queue.map((item, index) => ({ item, index, ahead: index >= current }))
    .filter(({ item }) => asked.has(item.id) && !left.has(item.id));
}

/** ที่พักของห้อง: คนละหนึ่งชุดล่าสุด ใช้แล้วหมดไป */
export function createUndo() {
  const kept = new Map();
  return {
    keep: (owner, entries, now) => entries.length && kept.set(owner, { entries, until: now + UNDO_MS }),
    take(owner, now) {
      const found = kept.get(owner);
      kept.delete(owner);
      return found && now <= found.until ? found.entries : [];
    },
    forget: (owner) => kept.delete(owner),
  };
}
