// บอทสองตัวเล่นโหมดผูกโซ่ผ่านโค้ดจริงทั้งสาย: createParkour + createLink + server/chain.js มีเน็ตหน่วงจำลอง
import { createChains } from '../server/chain.js';
import { createLink } from '../public/sky-chain.js';
import { WINGWRIGHT, groundAt } from '../public/lounge-terrain.js';
import { islands, ladderAt, posOf } from '../public/sky-land.js';
import { dodge, frame, openGame, press, windows } from './sky-bot.js';

const LAST = islands.length - 1;

// ท่อ socket จำลอง: ข้อความถึงช้า lag ms ทั้งขาไปขากลับ เรียงลำดับเหมือน TCP
export function createNet({ lag = 60 } = {}) {
  const users = new Map(), peers = new Map(), post = [];
  let now = 0;
  const chains = createChains({ now: () => now });
  const later = (run) => post.push({ at: now + lag, run });
  function join(id, name) {
    users.set(id, { name });
    const client = {}, server = {}, heard = [];
    const toClient = (type, data) => later(() => { heard.push([type, data]); client[type]?.(data); });
    peers.set(id, toClient);
    chains.bind({
      id, on: (type, fn) => { server[type] = server[type] ? ((old) => (...a) => { old(...a); fn(...a); })(server[type]) : fn; },
      emit: toClient, to: (other) => ({ emit: (type, data) => peers.get(other)?.(type, data) }),
    }, { users: () => users, allow: () => true });
    const socket = {
      connected: true, on: (type, fn) => { client[type] = fn; }, timeout: () => socket,
      emit: (type, ...args) => later(() => server[type]?.(...args)), heard,
      leaveRoom() { users.delete(id); later(() => server.disconnect()); },
    };
    return socket;
  }
  function advance(ms) {
    now += ms;
    while (post.length && post[0].at <= now) post.shift().run();
  }
  return { join, advance, now: () => now };
}

export function openPair(options) {
  const net = createNet(options);
  const players = ['a', 'b'].map((id) => {
    const socket = net.join(id, id === 'a' ? 'หนึ่ง' : 'สอง'), hold = { climb: false, haul: false };
    const link = createLink({ socket, serverNow: net.now, input: () => hold });
    const opened = openGame(socket, link), { x, z } = WINGWRIGHT.gate;
    opened.p.pos.set(x, groundAt(x, z), z);
    return { ...opened, socket, link, hold, plan: null };
  });
  const DT = 1 / 60;
  const step = (keysOf) => {
    net.advance(DT * 1000);
    for (const [i, one] of players.entries()) frame(one, net.now(), DT, keysOf(one, players[1 - i], i));
  };
  const idle = () => ({ run: false, jump: false });
  const run = (seconds, keysOf = idle) => { for (let n = 0; n < seconds * 60; n += 1) step(keysOf); };
  run(0.1);
  players[1].link.on.invited = ({ from }) => players[1].link.answer(from, true);
  players[0].link.invite('b', () => {});
  run(0.6);
  return { net, players, step, run };
}

// คนเล่นคู่แบบทั่วไป: รอให้อยู่แท่นเดียวกันก่อน แล้วโดดไล่กัน · ตกเมื่อไรก็ปีนโซ่ อีกคนช่วยดึง
export function duoKeys(one, other) {
  const { game, p, link, hold } = one, { index, elapsed, age } = game.trial;
  const { hanging, holding } = link.state();
  hold.climb = hanging;
  hold.haul = holding;
  if (hanging) return { run: false, jump: false };
  if (holding) return { run: false, jump: false, at: { x: posOf(index).x, z: posOf(index).z } };
  if (index === LAST) return { run: false, jump: false };
  const theirs = link.mate()?.index ?? index, fragile = islands[index].kind === 'feather';
  const pathAhead = islands[index + 1].climb || islands[index + 1].bridge;
  if (theirs < index && !fragile && !ladderAt(p.pos.x, p.pos.z)) return { run: false, jump: dodge(index, p, elapsed), at: safeSpot(index, p) };
  if (pathAhead) return press(index, p, elapsed);
  if (one.plan?.index !== index || one.plan.moves !== one.moves.length) {
    if (!p.grounded) return { run: false, jump: false };
    const limit = islands[index].fall ? Math.max(0, islands[index].fall - 200 - age) : 6000;
    const open = windows(index, p, elapsed, age, { limit });
    const best = open.find(([a, b]) => b - a >= 250) ?? open.toSorted((a, b) => b[1] - b[0] - a[1] + a[0])[0] ?? [0, 0];
    one.plan = { index, moves: one.moves.length, at: elapsed + Math.min((best[0] + best[1]) / 2, best[0] + 150) };
  }
  if (elapsed < one.plan.at) return { run: false, jump: dodge(index, p, elapsed), at: safeSpot(index, p) };
  return press(index, p, elapsed);
}
function safeSpot(index, p) {
  const c = posOf(index);
  if (islands[index].kind === 'belt') return { x: c.x, z: c.z };
  if (islands[index].kind !== 'press') return null;
  const x = p.pos.x - c.x, z = p.pos.z - c.z || 0.01, k = c.r * 0.86 / Math.hypot(x, z);
  return { x: c.x + x * k, z: c.z + z * k };
}
