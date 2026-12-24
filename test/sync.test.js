import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSyncer } from '../public/sync.js';

const S = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };

// ตัวเล่นจำลอง: กรอแล้วหยุดโหลด seekMs ก่อนเล่นต่อ (มือถือช้า) · blocked = เบราว์เซอร์ไม่ยอมให้เริ่มเสียงเอง (iPhone)
// spinning = แบบ iPad: ไม่ยอมเริ่มเสียงแล้วค้างอยู่สถานะ BUFFERING (วงหมุน) แทนที่จะค้าง UNSTARTED
function fakePlayer({ seekMs = 100, blocked = false, spinning = false, staleMs = 0 } = {}) {
  let t = 0;
  let pos = 0;
  let state = S.UNSTARTED;
  let busyUntil = 0;
  let shown = { at: 0, pos: 0 };
  const log = { seeks: 0, plays: 0, loads: 0 };
  const jump = (to) => {
    pos = to;
    busyUntil = t + seekMs;
    state = S.BUFFERING;
  };
  return {
    log,
    states: S,
    load: (_, start) => {
      log.loads += 1;
      if (!blocked) return jump(start);
      pos = start;
      if (spinning) { state = S.BUFFERING; busyUntil = Infinity; }
    },
    unload() { state = S.UNSTARTED; },
    play() { log.plays += 1; if (!blocked && state !== S.BUFFERING && state !== S.PLAYING) state = S.PLAYING; },
    pause() { state = S.PAUSED; },
    seek(to) { log.seeks += 1; jump(to); },
    state: () => state,
    currentTime: () => (staleMs ? shown.pos : pos),
    duration: () => 300,
    tap() { blocked = false; jump(pos); },
    stall(ms) { state = S.BUFFERING; busyUntil = t + ms; }, // เน็ตกระตุกกลางเพลง
    advance(ms) {
      t += ms;
      if (state === S.BUFFERING && t >= busyUntil) state = S.PLAYING;
      else if (state === S.PLAYING) pos += ms / 1000;
      if (t - shown.at >= staleMs) shown = { at: t, pos };
    },
    truePos: () => pos,
  };
}

function run(player, seconds, { onTick } = {}) {
  let now = 1_000_000;
  const syncer = createSyncer(player, { now: () => now });
  const room = { isPlaying: true, position: 20, refTime: now, currentId: 'a', queue: [{ id: 'a', videoId: 'v' }] };
  for (let ms = 0; ms < seconds * 1000; ms += 100) {
    now += 100;
    player.advance(100);
    if (ms % 400 === 0) syncer.reconcile(room, now);
    onTick?.(ms, syncer, room, now);
  }
  return { syncer, drift: player.truePos() - (room.position + (now - room.refTime) / 1000) };
}

test('เครื่องเร็ว: ตรงกับห้องโดยแทบไม่ต้องกรอ', () => {
  const p = fakePlayer({ seekMs: 100 });
  const { drift } = run(p, 20);
  assert.ok(Math.abs(drift) < 0.35, `คลาด ${drift}`);
  assert.ok(p.log.seeks <= 1, `กรอ ${p.log.seeks}`);
});

test('มือถือช้า (กรอใช้ 0.9 วิ): ไม่กรอวนไม่จบ และคลาดเหลือไม่เกิน 0.5 วิ', () => {
  const p = fakePlayer({ seekMs: 900 });
  const { drift } = run(p, 40);
  assert.ok(p.log.seeks <= 4, `กรอ ${p.log.seeks} ครั้ง`);
  assert.ok(Math.abs(drift) < 0.5, `คลาด ${drift}`);
});

test('ตัวเล่นรายงานเวลาช้าเป็นช่วง (อัปเดตทุก 0.8 วิ): ไม่กรอมั่ว', () => {
  const p = fakePlayer({ seekMs: 200, staleMs: 800 });
  run(p, 40);
  assert.ok(p.log.seeks <= 3, `กรอ ${p.log.seeks} ครั้ง`);
});

test('iPhone ไม่ยอมเริ่มเสียงเอง: บอกให้แตะวิดีโอ · แตะแล้วหายและตรงห้อง', () => {
  const p = fakePlayer({ seekMs: 600, blocked: true });
  const seen = [];
  const { syncer, drift } = run(p, 40, {
    onTick(ms, s) {
      if (ms === 3000 || ms === 9000) seen.push(s.needsTap());
      if (ms === 10_000) p.tap();
    },
  });
  assert.deepEqual(seen, [false, true]);
  assert.equal(syncer.needsTap(), false);
  assert.ok(Math.abs(drift) < 0.5, `คลาด ${drift}`);
});

test('iPad ไม่ยอมเริ่มเสียงแล้วค้างวงหมุน (BUFFERING): ก็ต้องบอกให้แตะวิดีโอ', () => {
  const p = fakePlayer({ seekMs: 600, blocked: true, spinning: true });
  const seen = [];
  const { syncer, drift } = run(p, 40, {
    onTick(ms, s) {
      if (ms === 3000 || ms === 9000) seen.push(s.needsTap());
      if (ms === 10_000) p.tap();
    },
  });
  assert.deepEqual(seen, [false, true]);
  assert.equal(syncer.needsTap(), false);
  assert.ok(Math.abs(drift) < 0.5, `คลาด ${drift}`);
});

test('เล่นไปแล้วเน็ตกระตุกนาน (BUFFERING 8 วิ): ไม่ขึ้นป้ายให้แตะ', () => {
  const p = fakePlayer({ seekMs: 200 });
  const seen = [];
  run(p, 40, {
    onTick(ms, s) {
      if (ms === 15_000) p.stall(8000);
      if (ms > 15_000 && ms < 23_000 && s.needsTap()) seen.push(ms);
    },
  });
  assert.deepEqual(seen, []);
});

// ---------- ไม่ให้เพลงสะดุด ----------
function soloRun(player, seconds, onTick) {
  let now = 1_000_000;
  const reports = [];
  let room = { isPlaying: true, position: 20, refTime: now, currentId: 'a', queue: [{ id: 'a', videoId: 'v' }] };
  const set = (patch) => { room = { ...room, ...patch }; };
  const syncer = createSyncer(player, {
    now: () => now,
    onDrift: (id, position) => {
      reports.push(position);
      set({ position, refTime: now });
    },
  });
  syncer.setFree(true);
  for (let ms = 0; ms < seconds * 1000; ms += 100) {
    now += 100;
    player.advance(100);
    onTick?.(ms, set, () => now);
    if (ms % 400 === 0) syncer.reconcile(room, now);
  }
  return { reports, drift: player.truePos() - (room.position + (now - room.refTime) / 1000) };
}

test('ฟังคนเดียว: โหลดช้าหรือเน็ตกระตุกก็ไม่กรอ ให้เวลาของห้องตามตัวเล่นแทน', () => {
  const p = fakePlayer({ seekMs: 900 });
  const { reports, drift } = soloRun(p, 40, (ms) => ms === 15_000 && p.stall(4000));
  assert.equal(p.log.seeks, 0);
  assert.equal(p.log.loads, 1);
  assert.ok(reports.length >= 1 && reports.length <= 4, `รายงาน ${reports.length}`);
  assert.ok(Math.abs(drift) < 0.35, `คลาด ${drift}`);
});

test('ฟังคนเดียว: ลากแถบเวลาแล้วต้องไปตามที่ลาก', () => {
  const p = fakePlayer({ seekMs: 200 });
  soloRun(p, 20, (ms, set, now) => ms === 10_000 && set({ position: 100, refTime: now() }));
  assert.equal(p.log.seeks, 1);
  assert.ok(p.truePos() > 105, `อยู่ที่ ${p.truePos()}`);
});

test('คิวถูกออกรหัสใหม่ (ต่อเน็ตใหม่) แต่เป็นเพลงเดิมที่ตำแหน่งเดิม → เล่นต่อ ไม่โหลดซ้ำ', () => {
  const p = fakePlayer({ seekMs: 100 });
  run(p, 20, {
    onTick(ms, _s, room) {
      if (ms === 10_000) Object.assign(room, { currentId: 'b', queue: [{ id: 'b', videoId: 'v' }] });
    },
  });
  assert.equal(p.log.loads, 1);
});

test('เพลงเดียวกันอยู่ในคิวสองครั้ง ถึงรอบที่สองต้องเริ่มใหม่ตั้งแต่ต้น', () => {
  const p = fakePlayer({ seekMs: 100 });
  run(p, 20, {
    onTick(ms, _s, room, now) {
      if (ms === 10_000) Object.assign(room, { currentId: 'b', position: 0, refTime: now, queue: [{ id: 'b', videoId: 'v' }] });
    },
  });
  assert.equal(p.log.loads, 2);
});

test('ในห้อง: เพลงใหม่ที่โหลดช้าครึ่งวินาทีเล่นต่อได้เลย ไม่กรอให้สะดุด', () => {
  const p = fakePlayer({ seekMs: 450 });
  let before = 0;
  const { drift } = run(p, 40, {
    onTick(ms, _s, room, now) {
      if (ms !== 20_000) return;
      before = p.log.seeks;
      Object.assign(room, { currentId: 'b', position: 0, refTime: now, queue: [{ id: 'b', videoId: 'w' }] });
    },
  });
  assert.equal(p.log.seeks, before);
  assert.ok(Math.abs(drift) <= 0.6, `คลาด ${drift}`);
});
