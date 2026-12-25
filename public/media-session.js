// แถบสื่อของ Chrome, Windows, ปุ่มคีย์บอร์ด และหน้าจอล็อก: ชื่อเพลง ปก เวลา และปุ่มเล่น ข้าม ย้อน เลื่อน
//
// ทำไมต้องมีเสียงเงียบ: เสียงเพลงอยู่ในกรอบของ YouTube เบราว์เซอร์จึงยกแถบสื่อให้กรอบนั้น ซึ่งไม่มีปุ่มข้ามเพลง
// Chrome เลือกหน้าที่อยู่นอกสุดซึ่งมีตัวเล่นของตัวเองก่อน พอหน้าเว็บมีไฟล์เงียบเล่นคู่ไป แถบจึงเป็นของเรา
// ผลข้างเคียง: ถ้าไฟล์เงียบไม่หยุดตามเพลง แถบจะค้างว่า "กำลังเล่น" และปุ่มเล่นจะกดไม่ติด

const SILENCE_SEC = 10; // Chrome ไม่นับเสียงที่สั้นกว่า 5 วินาทีเป็นสื่อ
const SILENCE_RATE = 8000;
const JUMP_SEC = 1.5; // เวลาต่างจากที่แถบเดินเองเกินนี้ = มีคนเลื่อนเพลง ต้องบอกแถบใหม่

function silentWav() {
  const size = SILENCE_SEC * SILENCE_RATE;
  const bytes = new Uint8Array(44 + size).fill(128, 44); // 128 = เงียบสนิทของเสียง 8 บิต
  const view = new DataView(bytes.buffer);
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // ช่องเดียว
  view.setUint32(24, SILENCE_RATE, true);
  view.setUint32(28, SILENCE_RATE, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  return new Blob([bytes], { type: 'audio/wav' });
}

// เฉพาะคอม: มือถือให้เสียงได้ทีละตัว เปิดอีกตัวอาจไปหยุดเพลงของ YouTube
export function createSilence() {
  if (matchMedia('(pointer: coarse)').matches) return null;
  const audio = new Audio(URL.createObjectURL(silentWav()));
  audio.loop = true;
  return audio;
}

function onNextPress(fn) {
  const events = ['pointerdown', 'keydown'];
  const run = () => {
    for (const name of events) removeEventListener(name, run, true);
    fn();
  };
  for (const name of events) addEventListener(name, run, true);
}

const metadataOf = (item) => ({
  title: item.title,
  artist: String(item.channel ?? '').replace(/\s*-\s*Topic$/i, ''),
  album: 'ฟังเพลงกับ chok',
  artwork: [
    { src: `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`, sizes: '320x180', type: 'image/jpeg' },
    { src: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' },
  ],
});

export function createMediaSession({
  onAction,
  session = globalThis.navigator?.mediaSession,
  silence = null,
  makeMetadata = (data) => new MediaMetadata(data),
  onNextPress: waitForPress = onNextPress,
}) {
  if (!session) return { update() {}, progress() {} };
  const actions = {
    play: () => onAction({ type: 'play' }),
    pause: () => onAction({ type: 'pause' }),
    nexttrack: () => onAction({ type: 'next' }),
    previoustrack: () => onAction({ type: 'prev' }),
    // แถบเป็นของเราแล้ว ปุ่มลากเวลาที่ YouTube เคยทำให้จึงต้องทำเอง
    ...(silence && { seekto: ({ seekTime }) => onAction({ type: 'seek', position: seekTime }) }),
  };
  for (const [name, handler] of Object.entries(actions)) {
    try {
      session.setActionHandler(name, handler);
    } catch {
      // browser บางตัวไม่รู้จักบาง action
    }
  }

  let lastKey = null;
  let wanted = false; // ห้องเล่นอยู่และแถบควรเป็นของเรา
  let waiting = false;
  let shown = null; // { key, position, duration, isPlaying, now } ที่บอกแถบไปล่าสุด

  function playSilence() {
    if (!wanted || !silence.paused) return;
    // เบราว์เซอร์ไม่ให้เริ่มเสียงก่อนผู้ใช้กดอะไรในหน้า → รอการกดครั้งถัดไป
    silence.play().catch(() => {
      if (waiting) return;
      waiting = true;
      waitForPress(() => {
        waiting = false;
        playSilence();
      });
    });
  }

  return {
    // mine = false เมื่อมี host คุมเพลง: ปุ่มกดไปก็ไม่มีผล และแถบของ YouTube Music ฝั่ง host ต้องไม่โดนแย่ง
    update(item, isPlaying, { mine = true } = {}) {
      session.playbackState = item ? (isPlaying ? 'playing' : 'paused') : 'none';
      wanted = Boolean(item && isPlaying && mine);
      if (silence) {
        if (wanted) playSilence();
        else silence.pause();
      }
      const key = item?.id ?? null;
      if (key === lastKey) return;
      lastKey = key;
      session.metadata = item ? makeMetadata(metadataOf(item)) : null;
    },

    // เรียกได้ทุกรอบ ส่งจริงเฉพาะตอนเปลี่ยน เพราะแถบเดินเวลาต่อเอง
    progress({ position, duration, isPlaying, now }) {
      if (!silence || !lastKey || !(duration > 0) || !Number.isFinite(duration)) return;
      const at = Math.min(Math.max(0, position), duration);
      const same = shown?.key === lastKey && shown.duration === duration && shown.isPlaying === isPlaying;
      if (same && Math.abs(at - (shown.position + (isPlaying ? (now - shown.now) / 1000 : 0))) < JUMP_SEC) return;
      shown = { key: lastKey, position: at, duration, isPlaying, now };
      try {
        session.setPositionState({ duration, position: at, playbackRate: 1 });
      } catch {
        // browser เก่าไม่มีคำสั่งนี้ แถบแค่ไม่โชว์เวลา
      }
    },
  };
}
