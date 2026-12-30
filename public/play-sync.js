// ซิงก์ยอดฟังกับบัญชี · ส่งเฉพาะแถวที่เปลี่ยน และดึงเฉพาะเดือนที่ดู จึงเบาพอสำหรับเน็ตมือถือ
const SEND_MAX = 200; // ตรงกับ ROWS_MAX ของ server/plays.js
const LEAVE_MAX = 60; // คำขอตอนปิดหน้าส่งได้ไม่เกิน 64 KB
const TURNS_MAX = 40;

/** request(method, body, { path, leaving }) = API ของบัญชี · onLoad = มียอดจากเครื่องอื่นเข้ามาแล้ว */
export function createPlaySync({ log, request, onLoad = () => {}, delay = 3000, retry = 60_000 }) {
  let timer = null;
  let sending = null;
  let stopped = false;

  async function send(leaving) {
    for (let turn = 0; turn < TURNS_MAX; turn += 1) {
      const rows = log.pending(leaving ? LEAVE_MAX : SEND_MAX);
      if (!rows.length) return;
      await request('PUT', { device: log.device(), rows }, { path: 'plays', leaving });
      log.sent(rows);
    }
  }
  function schedule(wait) {
    clearTimeout(timer);
    timer = setTimeout(push, wait);
    timer.unref?.();
  }
  function push({ leaving = false } = {}) {
    clearTimeout(timer);
    if (stopped) return Promise.resolve();
    sending ??= send(leaving).catch((error) => {
      // เซสชันหมดอายุ หรือเซิร์ฟเวอร์ไม่รับข้อมูลชุดนี้ ลองซ้ำไปก็ไม่ผ่าน · ยอดยังอยู่ในเครื่อง
      if ([400, 401, 413].includes(error.status)) stopped = true;
      else schedule(retry);
    }).finally(() => { sending = null; });
    return sending;
  }

  return {
    push,
    changed: () => schedule(delay),
    /** from, to = เดือน เช่น '2026-11' */
    async load(from, to = from) {
      const query = new URLSearchParams({ device: log.device(), from, to });
      log.absorb(await request('GET', null, { path: `plays?${query}` }), from, to);
      onLoad();
    },
    clean: () => !log.pending(1).length,
  };
}
