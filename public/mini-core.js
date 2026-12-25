// ส่วนคำนวณล้วนของหน้าต่างเพลงลอย (mini-player.js) แยกไว้ให้เทสต์ได้โดยไม่ต้องมีเบราว์เซอร์
export const BAR_WIDTH = 400;
export const APP_BAR_WIDTH = 520; // แอปที่ติดตั้งหดได้แคบสุดราว 516
export const BAR_HEIGHT = 76;
export const SHEET_HEIGHT = 480;
const TALL_FROM = BAR_HEIGHT + 110; // สูงกว่านี้มีที่พอให้เห็นช่องค้นหากับเพลงอย่างน้อยหนึ่งแถว

export const isTall = (innerHeight) => innerHeight >= TALL_FROM;

/** ขนาดที่ต้องสั่ง resizeTo ซึ่งนับรวมกรอบหน้าต่าง · กรอบหนาไม่เท่ากันทุกเครื่องจึงวัดจากของจริง */
export function outerSize({ outerWidth, outerHeight, innerHeight }, isOpen) {
  return [outerWidth, (isOpen ? SHEET_HEIGHT : BAR_HEIGHT) + outerHeight - innerHeight];
}

const after = (room) => room.queue.slice(room.queue.findIndex((q) => q.id === room.currentId) + 1);

export const upNext = (room) => (room?.currentId ? after(room).filter((q) => !q.blocked) : []);

/** เล่นเลย = เพิ่มเข้าคิวแล้วกระโดดไป · server ตั้ง id ให้ตอนเพิ่ม จึงต้องรอสถานะห้องรอบถัดไปก่อนกระโดด */
export function createPlayNow(send) {
  let wanted = null;
  const jumpTo = (room) => {
    const found = upNext(room).find((q) => q.videoId === wanted);
    if (found) send({ type: 'jump', id: found.id });
    return Boolean(found);
  };
  const isPlaying = (room) => room.queue.find((q) => q.id === room.currentId)?.videoId === wanted;
  return {
    ask(item, room) {
      wanted = item.videoId;
      if (isPlaying(room) || jumpTo(room)) wanted = null;
      else send({ type: 'add', item });
    },
    onRoom(room) {
      if (wanted && (isPlaying(room) || jumpTo(room))) wanted = null;
    },
  };
}
