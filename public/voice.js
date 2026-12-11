// ข้อความเสียงในแชท: อัดด้วย MediaRecorder แล้วส่งผ่าน socket · ฟังก์ชันล้วนอยู่บน (test ได้) ส่วนที่ยุ่งไมค์/เสียงอยู่ล่าง

export const MAX_VOICE_SEC = 30; // ต้องตรงกับ server/voice.js
const TICK_MS = 200;
const BITRATE = 24_000; // พอสำหรับเสียงพูด และไฟล์ 30 วิยังเล็ก (~90 KB)
// Chrome/Firefox ได้ webm/ogg (opus) · Safari/iPhone ได้แค่ mp4 (AAC)
const MIME_PREFS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

export function pickMime(isSupported) {
  return MIME_PREFS.find((m) => isSupported(m)) ?? '';
}

export function formatDur(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const canRecord = () => Boolean(globalThis.navigator?.mediaDevices?.getUserMedia && globalThis.MediaRecorder);

/**
 * อัดเสียงหนึ่งคลิป · ครบ 30 วิแล้วหยุดเองและส่งเหมือนกดส่ง
 * @param {{ onTick: (sec: number) => void, onDone: (blob: Blob, dur: number) => void }} deps
 */
export function createRecorder({ onTick, onDone }) {
  let rec = null;
  let stream = null;
  let timer = 0;
  let startedAt = 0;
  let cancelled = false;

  function release() {
    clearInterval(timer);
    // ปิดไมค์ทันที ไม่ให้ไฟไมค์ค้างบนแท็บ
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    rec = null;
  }

  async function start() {
    if (rec) return;
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mimeType = pickMime((m) => MediaRecorder.isTypeSupported(m));
    const chunks = [];
    rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: BITRATE });
    cancelled = false;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const type = rec?.mimeType || mimeType;
      const dur = (Date.now() - startedAt) / 1000;
      release();
      if (!cancelled) onDone(new Blob(chunks, { type }), Math.min(dur, MAX_VOICE_SEC));
    };
    rec.start();
    startedAt = Date.now();
    onTick(0);
    timer = setInterval(() => {
      const sec = (Date.now() - startedAt) / 1000;
      onTick(sec);
      if (sec >= MAX_VOICE_SEC) stop();
    }, TICK_MS);
  }

  function stop() {
    if (rec?.state === 'recording') rec.stop();
  }

  function cancel() {
    cancelled = true;
    if (rec?.state === 'recording') rec.stop();
    else release();
  }

  return { start, stop, cancel, isRecording: () => rec?.state === 'recording' };
}

/**
 * ตัวเล่นคลิปในแชท ใช้ <audio> ตัวเดียวทั้งหน้า (เล่นคลิปใหม่ = คลิปเก่าหยุด)
 * @param {{ fetchClip: (id: number) => Promise<{audio: ArrayBuffer, mime: string}>, onState: (id: number|null, playing: boolean, progress: number) => void, duck: (on: boolean) => void }} deps
 */
export function createVoicePlayer({ fetchClip, onState, duck }) {
  const audio = new Audio();
  const urls = new Map(); // id → object URL (โหลดครั้งเดียวต่อคลิป)
  let current = null;

  const report = () => onState(current, !audio.paused, audio.duration ? audio.currentTime / audio.duration : 0);
  audio.addEventListener('timeupdate', report);
  audio.addEventListener('play', () => {
    duck(true);
    report();
  });
  audio.addEventListener('pause', () => {
    duck(false);
    report();
  });
  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    report();
  });

  async function urlFor(id) {
    if (!urls.has(id)) {
      const clip = await fetchClip(id);
      urls.set(id, URL.createObjectURL(new Blob([clip.audio], { type: clip.mime })));
    }
    return urls.get(id);
  }

  // กดซ้ำคลิปเดิม = หยุด/เล่นต่อ · คลิปอื่น = เปลี่ยนไปเล่นคลิปนั้นตั้งแต่ต้น
  async function toggle(id) {
    if (current === id && audio.src) {
      if (audio.paused) await audio.play();
      else audio.pause();
      return;
    }
    audio.pause();
    if (current !== null) onState(current, false, 0);
    current = id;
    audio.src = await urlFor(id);
    await audio.play();
  }

  return { toggle };
}
