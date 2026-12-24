// อ่านรหัสเพลงในวิทยุของ YouTube ("เพลงถัดไป" ที่ต่อจากเพลงหนึ่ง) ด้วยตัวเล่นชั่วคราวในเครื่องคนฟัง
// ใช้เมื่อ server ขอตรง ๆ แล้วโดนบล็อก · ตัวเล่นนี้ไม่เล่นเสียง และถูกลบทิ้งทันทีที่อ่านเสร็จ
import { loadApi } from './player.js';

const WAIT_MS = 7000; // server รอ 9 วินาที
const POLL_MS = 200;
let queue = Promise.resolve();

async function read(videoId) {
  const YT = await loadApi();
  const box = document.createElement('div');
  box.className = 'radio-reader';
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  const mount = document.createElement('div');
  box.append(mount);
  document.body.append(box);
  let player;
  let timer;
  const read = new Promise((resolve) => {
    player = new YT.Player(mount, {
      width: '200', height: '200', playerVars: { controls: 0, disablekb: 1 },
      events: {
        onReady: () => {
          player.mute();
          player.cuePlaylist({ listType: 'playlist', list: `RDAMVM${videoId}` });
          timer = setInterval(() => {
            const ids = player.getPlaylist?.() ?? [];
            if (ids.length > 1) resolve(ids);
          }, POLL_MS);
        },
      },
    });
  });
  try {
    return await Promise.race([read, new Promise((resolve) => setTimeout(resolve, WAIT_MS, []))]);
  } finally {
    clearInterval(timer);
    player?.destroy();
    box.remove();
  }
}

// ทีละเพลง ไม่ให้มีตัวเล่นซ้อนกันหลายตัวในเครื่องแรมน้อย
export function readRadio(videoId) {
  const job = queue.then(() => read(videoId)).catch(() => []);
  queue = job;
  return job;
}
