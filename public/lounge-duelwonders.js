// สกิลชุดที่ 4 ฝั่งหน้าเว็บ: รับ duel:art (ช่วงของท่าที่ server ตัดสินแล้ว) มาขยับตัว ตั้งกำแพง และสั่งภาพ
// กติกาทั้งหมดอยู่ที่ server · ที่นี่แค่ทำให้ทุกเครื่องเห็นและรู้สึกตรงกัน (server: duel-wonders.js, duel-traits.js)
import { aheadOf, graspAt, SKILLS, wallBox } from './arena-rules.js';

const PULL_MS = 160; // ถูกรวบเข้ากลางมือก่อนยก · เท่ากับ carriedAt ใน server/duel-wonders.js
const RETRY_MS = 400; // กดซ้ำแล้ว server เงียบ = ให้กดใหม่ได้
const ORIGIN = { x: 0, z: 0 };

// ตำแหน่งของคนที่ถูกพาไป ณ เวลา t (ms นับจากได้รับ event) · พิกัดในลาน
export function carryAt(c, t) {
  const run = Math.max(0, t - c.wait);
  const k = Math.min(1, run / c.ms);
  if (k >= 1) return { ...c.to, y: 0 };
  if (!c.hold) return { x: c.from.x + (c.to.x - c.from.x) * k * k, y: 0, z: c.from.z + (c.to.z - c.from.z) * k * k };
  const g = graspAt(SKILLS.titanhand, c.hold.at + run);
  const pull = Math.min(1, run / PULL_MS);
  const base = { x: c.from.x + (c.hold.x - c.from.x) * pull, z: c.from.z + (c.hold.z - c.from.z) * pull };
  return { ...aheadOf(base, c.hold.ry, g.out), y: g.y };
}

// env = { avatars, myId, vfx, toWorld, viewing, setWalls(boxes), text(entry, คำ, class), on: { blind, shatter, cd, miss, busy, carried } }
export function createDuelWonders({ avatars, myId, vfx, toWorld, viewing, setWalls, text, on }) {
  const walls = new Map(); // เลขกำแพง → { by, box }
  const carries = new Map(); // ไอดี → ข้อมูล event + { born }
  let again = null; // ท่าของเราที่กดซ้ำได้ { key, from, until, sent }

  const pushWalls = () => setWalls([...walls.values()].map((w) => w.box));
  const place = (p) => (p && Number.isFinite(p.x) ? toWorld(p.x, p.z) : undefined);
  const isMe = (id) => id === myId();
  // ท่าชุดที่ 5 ที่กดซ้ำได้ (แยกจาก again เพราะค้างพร้อมกำแพงได้) ชื่อท่า → { from, until, sent }
  const more = new Map();
  const open = (ev, now, wait) => isMe(ev.by) && more.set(ev.skill, { from: now + wait, until: now + ev.ms, sent: 0 });
  const shut = (ev) => isMe(ev.by) && more.delete(ev.skill);

  // พิกัดกับไอดีจาก server → ของในฉากที่ภาพใช้ได้เลย
  function context(ev) {
    const { type, by, skill, step, target, targets, x, z, board, lines, cross, from, to, goal, ...rest } = ev;
    const at = place(board ?? ev);
    return {
      ...rest,
      e: avatars.get(by), foe: avatars.get(target),
      ...(targets ? { foes: targets.map((id) => avatars.get(id)).filter(Boolean) } : {}),
      ...(at ? { at } : {}),
      ...(board ? { ry: board.ry, size: SKILLS[skill].cell } : {}),
      ...(lines ? { lines: lines.map((l) => ({ a: place(l.a), b: place(l.b) })) } : {}),
      ...(cross ? { cross: place(cross) } : {}),
      ...(from ? { from: place(from) } : {}),
      ...(to ? { to: place(to) } : {}),
      ...(goal ? { goal: place(goal) } : {}),
    };
  }

  // ผลต่อการเล่น แยกจากภาพ: ใครขยับไม่ได้ กำแพงอยู่ตรงไหน คูลดาวน์เปลี่ยนเท่าไร
  const RULES = {
    pillar: (ev, now) => open(ev, now, 300),
    open: (ev, now) => open(ev, now, SKILLS.inkworld.seal.from),
    hawk: (ev, now) => open(ev, now, 200),
    drake: (ev, now) => open(ev, now, SKILLS.winddrake.gap),
    pillarEnd: shut,
    hawkEnd: shut,
    drakeEnd: shut,
    wall(ev, now) {
      walls.set(ev.id, { by: ev.by, box: { ...wallBox(ORIGIN, ev.ry, SKILLS.rockwall), x: ev.x, z: ev.z } });
      pushWalls();
      if (isMe(ev.by)) again = { key: 'rockwall', from: now + 100, until: now + ev.ms, sent: 0 };
    },
    wallEnd(ev) {
      walls.delete(ev.id);
      pushWalls();
      if (isMe(ev.by) && again?.key === 'rockwall') again = null;
    },
    carry(ev, now) {
      carries.set(ev.target, { ...ev, born: now });
      if (isMe(ev.target)) on.carried(ev.wait + ev.ms);
    },
    miss(ev) {
      if (isMe(ev.target)) on.miss(ev.ms);
    },
    grab(ev) {
      if (isMe(ev.by)) on.busy(SKILLS.titanhand.slamAt - SKILLS.titanhand.windup);
    },
    hook(ev) {
      if (isMe(ev.by)) on.busy(ev.ms + SKILLS.shadowchain.drag.after);
    },
    shatter(ev) {
      if (isMe(ev.target)) on.shatter(ev.ms);
    },
    blind(ev) {
      if (isMe(ev.target)) on.blind(ev.ms);
    },
    cd(ev) {
      if (isMe(ev.target)) on.cd(ev.ms, ev.slot);
    },
  };
  const WORDS = {
    miss: () => ['พลาด!', 'is-miss'],
    hook: () => ['เกี่ยวติด!', 'is-stun'],
    grab: () => ['คว้าติด!', 'is-stun'],
    shatter: () => ['การ์ดแตก!', 'is-stun'],
    pin: () => ['ปักครบ!', 'is-status is-bleed'],
    crash: () => ['ชนขอบ!', 'is-stun'],
    expose: () => ['โดนหมาย!', 'is-status is-root'],
    blind: () => ['มองไม่เห็น!', 'is-stun'],
    mark: (ev) => (ev.skill === 'deathmark' ? ['ฝังตรา!', 'is-stun'] : [`ตรา ${ev.n}/${SKILLS.huntmark.mark.need}`, 'is-status is-root']),
    cut: () => ['ข้ามเส้น!', 'is-stun'],
    harvest: () => ['เก็บเกี่ยว!', 'is-heavy'],
    pop: () => ['ตราแตก!', 'is-heavy'],
    undo: () => ['ย้อนเวลา!', 'is-stun'],
    wallHit: (ev) => (ev.ms ? ['มือชา!', 'is-stun'] : null),
    full: () => ['ตราครบ!', 'is-status is-root'],
    cd: (ev) => (ev.ms > 0 ? [`คูลดาวน์ +${ev.ms / 1000} วิ`, 'is-status is-slow'] : [`คืนคูลดาวน์ ${-ev.ms / 1000} วิ`, 'is-heal']),
  };

  function art(ev) {
    const now = performance.now();
    if (!viewing()) return;
    RULES[ev.step]?.(ev, now);
    const ctx = context(ev);
    // คนโดนเพิ่งออกจากห้อง หรือโมเดลยังไม่มา = ไม่มีที่ให้วาด
    if (ev.target && !ctx.foe) return;
    vfx.art(ev.skill, ev.step, ctx);
    const word = WORDS[ev.step]?.(ev);
    if (word && ctx.foe) text(ctx.foe, ...word);
    if (ev.step === 'carry') ctx.foe.av.play('flinch', { sec: (ev.wait + ev.ms) / 1000 + 0.2 });
  }

  // เริ่มท่าที่กดซ้ำได้ / กดซ้ำสำเร็จแล้ว (server ยืนยันมากับ duel:skill)
  function six(ev, now) {
    if (!isMe(ev.by)) return;
    if (ev.step === 'end' || (ev.step === 'state' && !ev.more)) shut(ev);
    if (ev.step !== 'state' || !ev.more) return;
    const sent = more.get(ev.skill)?.sent ?? -Infinity;
    more.set(ev.skill, { from: now + ev.more.wait, until: now + ev.more.ms, sent });
  }
  function cast(ev, now) {
    if (!isMe(ev.id)) return;
    if (ev.again) {
      const m = more.get(ev.skill);
      if (!m) again = null;
      else if (ev.skill === 'winddrake' || ev.skill === 'hawk') Object.assign(m, { from: now + (SKILLS[ev.skill].gap ?? 0), sent: 0 });
      else more.delete(ev.skill);
    } else if (SKILLS[ev.skill].nova) more.set(ev.skill, { from: now + ev.windup, until: now + ev.ms, sent: 0 });
    else if (ev.skill === 'inkline') again = { key: 'inkline', from: now + ev.windup + SKILLS.inkline.next, until: now + ev.windup + SKILLS.inkline.again, sent: 0 };
  }
  // ท่าที่กดซ้ำได้ตอนนี้ · ไม่ระบุ key = ท่าแรกที่เจอ (ไว้ขึ้นคำบอก)
  const waiting = (now, key) => {
    if (again && now < again.until && (!key || again.key === key)) return again.key;
    for (const [k, m] of more) if (now < m.until && (!key || k === key)) return k;
    return null;
  };
  // คืน 'go' = ส่งได้ · 'wait' = ยังไม่ถึงจังหวะ · null = ไม่ใช่การกดซ้ำ
  function press(key, now) {
    if (waiting(now, key) !== key) return null;
    const m = again?.key === key ? again : more.get(key);
    if (now < m.from || now - m.sent < RETRY_MS) return 'wait';
    m.sent = now;
    return 'go';
  }

  function tick(now) {
    for (const [id, c] of carries) {
      const entry = avatars.get(id);
      const t = now - c.born;
      if (entry && t >= c.wait) {
        const p = carryAt(c, t);
        const w = toWorld(p.x, p.z);
        Object.assign(entry.pos, { x: w.x, y: p.y, z: w.z });
        entry.vy = 0; // แรงโน้มถ่วงในเครื่องสะสมระหว่างลอย จะพุ่งทะลุพื้นตอนปล่อย
        entry.viewY = p.y;
        if (entry.target) Object.assign(entry.target, { x: w.x, y: p.y, z: w.z });
      }
      if (!entry || t >= c.wait + c.ms) carries.delete(id);
    }
  }

  // เข้ามาดูกลางคัน: กำแพง แอ่งลาวา วงแสง แมงกะพรุนที่ยังอยู่
  function sync(field) {
    walls.clear();
    pushWalls();
    for (const w of field?.walls ?? []) art({ ...w, skill: 'rockwall', step: 'wall' });
    for (const p of field?.patches ?? []) art({ ...p, step: p.kind });
    for (const j of field?.jellies ?? []) art({ ...j, skill: 'starjelly', step: 'jelly' });
    for (const x of field?.forge ?? []) art(x);
  }
  function clear() {
    carries.clear();
    walls.clear();
    pushWalls();
    again = null;
    more.clear();
  }
  return { art, six, cast, press, waiting, tick, sync, clear, forget: () => { again = null; more.clear(); }, carried: (id) => carries.has(id) };
}
