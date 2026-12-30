// หัวใจของการฟังพร้อมกัน: เรียกทุก ~0.4 วินาที
// เทียบ "สิ่งที่ห้องบอกว่าควรเป็น" กับ "สิ่งที่ตัวเล่นเครื่องนี้เป็นอยู่" แล้วแก้ให้ตรง
//
// ทำไมไม่ seek ทุกครั้งที่ต่างกันนิดเดียว: seek ทำให้เสียงสะดุด จึงยอมให้คลาดได้ DRIFT_TOLERANCE
// ทำไมต้องมี cooldown: ช่วงโฆษณา/โหลด ตัวเล่นยังไม่ตาม ถ้า seek รัวๆ จะยิ่งโหลดไม่จบ
// โฆษณาจบเมื่อไร รอบถัดไปจะเห็นว่าคลาด แล้ว seek ไปตำแหน่งที่คนอื่นฟังอยู่เอง

// มือถือช้า (Man 11-30: iOS ค้าง "กำลังตามห้อง" นานมาก): กรอแต่ละครั้งกินเวลา ~1 วิ กรอเสร็จก็ช้ากว่าห้องอยู่ดี
// เดิมจึงกรอซ้ำทุก 2.5 วิไม่จบ → จำว่าเครื่องนี้กรอช้าเท่าไหร่แล้วกรอเผื่อ (lead) · ยังไม่ตรงอีกก็ยอมให้คลาดมากขึ้นทีละขั้น

const DRIFT_TOLERANCE_SEC = 0.3;
const MAX_TOLERANCE_SEC = 1.2;
const HOLD_TOLERANCE_SEC = 0.6; // ตรงกันแล้วครั้งหนึ่ง คลาดนิดเดียวไม่คุ้มกับเสียงสะดุดจากการกรอกลางเพลง
const SEEK_COOLDOWN_MS = 2500;
const MAX_COOLDOWN_MS = 10_000;
const SETTLE_MS = 1200; // เพิ่งเริ่มเล่น/เพิ่งกรอเสร็จ เวลาที่ตัวเล่นรายงานยังไม่นิ่ง อย่าเพิ่งตัดสิน
const STALE_MS = 1500; // ตัวเล่นไม่อัปเดตเวลานานกว่านี้ = อาจค้างจริง เลิกเดาต่อ
const MAX_LEAD_SEC = 2.5;
const CONFIRM_TICKS = 2; // คลาดติดกันกี่รอบถึงกรอ (กันค่ากระโดดครั้งเดียว)
const TAP_AFTER_MS = 4500; // สั่งเล่นแล้วไม่เริ่มนานเท่านี้ = เบราว์เซอร์ไม่ยอมให้เริ่มเสียงเอง (iPhone) ต้องให้ผู้ใช้แตะวิดีโอ
const PAUSED_DRIFT_SEC = 1;
const OUTSIDE_RETRY_MS = 3000; // คนกดหยุดจากนอกเว็บแล้วห้องยังไม่รับ (เน็ตหลุด) ส่งซ้ำทุกเท่านี้
const JUMP_SEC = 0.5; // เวลาของห้องกระโดดเกินนี้ = มีคนเลื่อนเพลงจริง
const SAME_SONG_SEC = 3; // รหัสเปลี่ยนแต่เพลงเดิมและห่างไม่เกินนี้ = เล่นต่อได้เลย
const SAME_SONG_FREE_SEC = 20; // ฟังคนเดียวเก็บตำแหน่งทุก 15 วิ ต่อเน็ตใหม่จึงห่างได้มากกว่า

export function expectedPosition(room, serverNow) {
  if (!room.isPlaying) return room.position;
  return room.position + (serverNow - room.refTime) / 1000;
}

export function currentItem(room) {
  return room.queue.find((item) => item.id === room.currentId) ?? null;
}

/**
 * onDrift(id, position) = ฟังคนเดียวแล้วตัวเล่นคลาดจากห้อง ให้ห้องขยับตาม
 * onOutside('pause' | 'play') = มีคนกดจากนอกเว็บ (แถบสื่อของ Chrome ปุ่มคีย์บอร์ด หูฟัง) คืน false ถ้าห้องไม่รับ
 */
export function createSyncer(player, { now: clockNow = Date.now, onDrift = () => {}, onOutside = () => false } = {}) {
  let free = false; // ฟังคนเดียว: ไม่ต้องตรงกับใคร จึงไม่กรอเพื่อไล่เวลา
  let lastRoom = null;
  let loadedVideoId = null;
  let lastSeekAt = 0;
  // จำ "รายการในคิว" ที่โหลดอยู่ ไม่ใช่แค่ videoId — เพลงเดียวกันอยู่ในคิว 2 ครั้งต้องโหลดใหม่ได้
  let loadedItemId = null;
  let lead = 0; // เครื่องนี้กรอแล้วช้าไปกี่วินาที → กรอครั้งหน้าบวกเผื่อ
  let fails = 0; // กรอติดกันกี่ครั้งแล้วยังไม่ตรง
  let awaiting = false; // เพิ่งกรอ/โหลด รอวัดว่าลงตรงไหม
  let offTicks = 0;
  let playingSince = null; // เริ่มเล่นต่อเนื่องเมื่อไหร่
  let silentSince = null; // ห้องเล่นอยู่แต่เครื่องนี้ไม่เริ่มสักที ตั้งแต่เมื่อไหร่
  let held = false; // เพลงนี้เคยตรงกับห้องแล้ว
  let started = false; // เพลงนี้เคยเล่นได้จริงแล้วหรือยัง (แยก "เล่นไม่ได้เลย" ออกจาก "เน็ตกระตุกกลางเพลง")
  let outside = null; // { type, askedAt } คำสั่งจากนอกเว็บที่เห็นแล้วแต่ห้องยังไม่ขยับตาม
  let restedPaused = false; // ห้องหยุดและตัวเล่นหยุดนิ่งแล้ว ถ้าเล่นขึ้นมาอีกแปลว่ามีคนกด
  let anchor = { pos: null, at: 0 }; // เวลาล่าสุดที่ตัวเล่นรายงาน (มือถืออัปเดตเป็นช่วงๆ)
  const S = player.states;

  const tolerance = () => Math.max(held ? HOLD_TOLERANCE_SEC : 0, Math.min(MAX_TOLERANCE_SEC, DRIFT_TOLERANCE_SEC * 1.5 ** fails));
  const cooldown = () => Math.min(MAX_COOLDOWN_MS, SEEK_COOLDOWN_MS * 1.5 ** fails);

  // ตำแหน่งจริงโดยประมาณ: ระหว่างที่ตัวเล่นยังไม่รายงานค่าใหม่ เดินเวลาต่อเอง
  function position() {
    const pos = player.currentTime();
    const at = clockNow();
    if (pos !== anchor.pos) anchor = { pos, at };
    const since = at - anchor.at;
    return player.state() === S.PLAYING && since < STALE_MS ? pos + since / 1000 : pos;
  }

  function jumpTo(target, seek) {
    lastSeekAt = clockNow();
    playingSince = null;
    offTicks = 0;
    awaiting = true;
    held = false;
    outside = null;
    restedPaused = false;
    seek(target);
  }

  function followPlaying(expected) {
    const at = clockNow();
    playingSince ??= at;
    const drift = position() - expected; // เรียกทุกรอบแม้ยังไม่ตัดสิน ให้ anchor เดินตาม
    if (at - playingSince < SETTLE_MS) return;
    if (Math.abs(drift) <= tolerance()) {
      offTicks = 0;
      awaiting = false;
      held = true;
      return;
    }
    offTicks += 1;
    if (offTicks < CONFIRM_TICKS || at - lastSeekAt < cooldown()) return;
    if (free) {
      lastSeekAt = at;
      offTicks = 0;
      onDrift(loadedItemId, position());
      return;
    }
    if (awaiting && Math.abs(drift) < MAX_LEAD_SEC) {
      // กรอครั้งก่อนลงไม่ตรง: ที่เหลือคือความช้าของเครื่องนี้ → เผื่อเพิ่ม (เผื่อเกินไป drift เป็นบวก ก็ลดลงเอง)
      // คลาดเยอะผิดปกติ (ติดโฆษณา / คนในห้องเลื่อนเพลง) ไม่เอามานับ
      lead = Math.min(MAX_LEAD_SEC, Math.max(0, lead - drift));
      fails += 1;
    } else {
      fails = 0;
    }
    jumpTo(expected + lead, player.seek);
  }

  // เพลงเดิมที่แค่ได้รหัสใหม่ (ต่อเน็ตใหม่ คิวถูกสร้างใหม่) เล่นต่อได้โดยไม่โหลดซ้ำ
  function sameSong(item, expected) {
    if (item.videoId !== loadedVideoId || ![S.PLAYING, S.BUFFERING, S.PAUSED].includes(player.state())) return false;
    return Math.abs(position() - expected) < (free ? SAME_SONG_FREE_SEC : SAME_SONG_SEC);
  }

  // ฟังคนเดียวไม่ไล่เวลา จึงต้องแยกเองว่าผู้ใช้ลากแถบเวลาหรือกดย้อนต้นเพลง
  function userJumped(before, room, serverNow) {
    if (!free || !before || before === room || before.currentId !== room.currentId || player.state() === S.ENDED) return false;
    const expected = expectedPosition(room, serverNow);
    return Math.abs(expected - expectedPosition(before, serverNow)) > JUMP_SEC && Math.abs(expected - position()) > JUMP_SEC;
  }

  // เสียงอยู่ในกรอบของ YouTube เบราว์เซอร์จึงส่งปุ่มสื่อไปที่กรอบนั้น ไม่ผ่านเว็บเรา เห็นได้แค่ว่าตัวเล่นเปลี่ยนสถานะเอง
  // ต้องเห็นติดกันสองรอบ เพราะ YouTube หยุดแวบเดียวเองตอนกรอและก่อนจบเพลง
  // คืน true = ปล่อยตัวเล่นไว้ตามที่คนกด อย่าเพิ่งดึงกลับไปตามห้อง
  function followOutside(type) {
    const at = clockNow();
    if (outside?.type !== type) {
      outside = { type, askedAt: null };
      return true;
    }
    if (outside.askedAt !== null && at - outside.askedAt < OUTSIDE_RETRY_MS) return true;
    if (onOutside(type)) {
      outside = { type, askedAt: at };
      return true;
    }
    outside = null;
    restedPaused = false;
    return false;
  }

  // เล่นนิ่งมาสักพักแล้วหยุดเอง = มีคนกด · หยุดตอนเพิ่งเริ่มหรือเพิ่งกลับมาที่หน้า = ระบบไม่ยอมให้เล่น (iPhone)
  const pausedOutside = () => outside?.type === 'pause' || (playingSince !== null && clockNow() - playingSince >= SETTLE_MS);

  function reconcile(room, serverNow) {
    const item = currentItem(room);
    const before = lastRoom;
    lastRoom = room;
    if (!item) {
      if (loadedItemId) player.unload();
      loadedItemId = null;
      loadedVideoId = null;
      silentSince = null;
      return;
    }

    const expected = expectedPosition(room, serverNow);
    if (loadedItemId !== item.id && sameSong(item, expected)) loadedItemId = item.id;
    else if (loadedItemId === item.id && userJumped(before, room, serverNow)) {
      jumpTo(expected, player.seek);
      return;
    }

    // เปลี่ยนเพลง → โหลดใหม่โดยเริ่มที่ตำแหน่งที่ห้องเล่นอยู่ (คนเข้ามากลางเพลงจะไม่ได้เริ่มจาก 0)
    if (loadedItemId !== item.id) {
      loadedItemId = item.id;
      loadedVideoId = item.videoId;
      fails = 0;
      silentSince = null;
      started = false;
      // ต้นเพลงไม่เผื่อ ไม่งั้นหัวเพลงโดนตัด
      jumpTo(expected > 3 ? expected + lead : expected, (to) => player.load(item.videoId, to, room.isPlaying));
      awaiting = expected > 3;
      held = !awaiting; // ต้นเพลงทุกเครื่องโหลดช้าใกล้กัน กรอตามแค่เสี้ยววินาทีทำให้สะดุดทุกเพลง
      return;
    }

    const state = player.state();
    if (room.isPlaying) {
      restedPaused = false;
      if (state === S.PAUSED && pausedOutside() && followOutside('pause')) return;
      outside = null;
      // เล่นจบไปแล้วแต่ห้องสั่งเล่นอีก (กด play หลังคิวจบ / ย้อนต้นเพลง) → กรอกลับแล้วเล่น
      if (state === S.ENDED && expected < player.duration() - 1) {
        player.seek(expected);
        player.play();
        return;
      }
      if (state === S.PLAYING) {
        silentSince = null;
        started = true;
        followPlaying(expected);
        return;
      }
      playingSince = null;
      if (state === S.PAUSED || state === S.CUED || state === S.UNSTARTED) {
        silentSince ??= clockNow();
        player.play();
        return;
      }
      // iPad (Man 12-05): ไม่ยอมเริ่มเสียงเองแล้วค้างวงหมุน BUFFERING ไม่ใช่ UNSTARTED → เดิมป้าย "แตะวิดีโอ" ไม่ขึ้น
      // แผ่นใสเลยบังวิดีโอต่อ แตะยังไงก็ไม่ถึง · นับเฉพาะตอนเพลงนี้ยังไม่เคยเล่นได้ เน็ตกระตุกกลางเพลงไม่นับ
      if (state === S.BUFFERING && !started) silentSince ??= clockNow();
      return;
    }

    silentSince = null;
    playingSince = null;
    if (state === S.PLAYING || state === S.BUFFERING) {
      if (restedPaused && followOutside('play')) return;
      player.pause();
      return;
    }
    outside = null;
    restedPaused = state === S.PAUSED;
    if (!free && state === S.PAUSED && Math.abs(player.currentTime() - expected) > PAUSED_DRIFT_SEC && clockNow() - lastSeekAt >= SEEK_COOLDOWN_MS) {
      lastSeekAt = clockNow();
      restedPaused = false; // กรอตอนหยุดอยู่ ตัวเล่นขยับเองได้ อย่านับว่ามีคนกด
      player.seek(expected);
    }
  }

  return {
    reconcile,
    /** สถานะเดิมที่ server เพิ่งยืนยัน เวลาอ้างอิงขยับตามความช้าของเน็ต อย่านับว่ามีคนเลื่อนเพลง */
    accept(room) { lastRoom = room; },
    setFree(on) { free = on; },
    loadedItemId: () => loadedItemId,
    position,
    tolerance,
    needsTap: () => silentSince !== null && clockNow() - silentSince > TAP_AFTER_MS,
    // กลับมาจากพับจอ/สลับแอป: ตามห้องทันที ไม่ต้องรอ cooldown ที่ค้างจากก่อนพับ
    resume() {
      fails = 0;
      awaiting = false;
      lastSeekAt = 0;
      playingSince = null;
      silentSince = null;
      outside = null;
    },
  };
}
