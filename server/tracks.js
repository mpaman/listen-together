import { randomInt } from 'node:crypto';

function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function pack() {
  const cards = [];
  for (const suit of 'rbgy') {
    for (const beat of '01234567890123456789SR+SR+') cards.push(suit + beat);
    cards.push('*W', '*4');
  }
  return shuffle(cards);
}

export function table() {
  return { players: [], live: false, direction: 1, version: 0, notice: 'รอผู้เล่น', pile: [] };
}

export function view(t, id) {
  return {
    players: t.players.map(p => ({ id: p.id, name: p.name, count: p.hand.length })),
    hand: t.players.find(p => p.id === id)?.hand ?? [],
    turn: t.turn, live: t.live, direction: t.direction, notice: t.notice, version: t.version,
    top: t.pile.at(-1), suit: t.suit, exposed: t.exposed, drawn: t.drawn
  };
}

function draw(t, p, n) {
  for (let i = 0; i < n; i++) {
    if (!t.deck.length) t.deck = shuffle(t.pile.splice(0, t.pile.length - 1));
    if (!t.deck.length) break;
    p.hand.push(t.deck.pop());
  }
}

function next(t, steps = 1) {
  const index = t.players.findIndex(p => p.id === t.turn);
  const n = t.players.length;
  return t.players[(index + t.direction * steps + n * 2) % n];
}

function advance(t, steps) {
  t.turn = next(t, steps).id;
  t.drawn = false;
}

function start(t) {
  t.deck = pack();
  const first = t.deck.findIndex(c => c[0] !== '*' && /[0-9]/.test(c[1]));
  t.pile = t.deck.splice(first, 1);
  t.suit = t.pile[0][0];
  t.direction = 1;
  t.live = true;
  t.exposed = null;
  t.drawn = false;
  t.turn = t.players[randomInt(t.players.length)].id;
  t.notice = 'เริ่มรอบใหม่';
  for (const p of t.players) {
    p.hand = [];
    draw(t, p, 7);
  }
}

function leave(t, p) {
  if (t.turn === p.id) advance(t, 1);
  if (t.exposed === p.id) t.exposed = null;
  t.players.splice(t.players.indexOf(p), 1);
  if (t.live) t.deck.unshift(...p.hand);
  if (t.players.length < 2) {
    Object.assign(t, table(), { players: t.players, version: t.version, turn: null, suit: null, exposed: null, drawn: false });
    for (const left of t.players) left.hand = [];
  }
}

export function fits(t, hand, card) {
  if (card === '*4') return !hand.some(c => c[0] === t.suit);
  return card === '*W' || card[0] === t.suit || (t.pile.at(-1)[0] !== '*' && card[1] === t.pile.at(-1)[1]);
}

function effect(t, card) {
  const beat = card[1];
  if (beat === 'R') t.direction *= -1;
  if (beat === '+' || card === '*4') draw(t, next(t), beat === '+' ? 2 : 4);
  return beat === 'S' || beat === '+' || card === '*4' || (beat === 'R' && t.players.length === 2) ? 2 : 1;
}

function play(t, p, a) {
  const card = Number.isInteger(a.index) && p.hand[a.index];
  if (!card || !fits(t, p.hand, card) || (t.drawn && a.index !== p.hand.length - 1)) return false;
  if (card[0] === '*' && !['r','b','g','y'].includes(a.suit)) return false;
  t.suit = card[0] === '*' ? a.suit : card[0];
  t.pile.push(...p.hand.splice(a.index, 1));
  t.exposed = p.hand.length === 1 && a.call !== true ? p.id : null;
  t.notice = p.name + ' ลงไพ่';
  advance(t, effect(t, card));
  if (!p.hand.length) {
    t.live = false;
    t.turn = null;
    t.notice = p.name + ' ชนะรอบนี้';
  }
  return true;
}

function move(t, p, a) {
  if (a.type === 'call' && t.exposed === p.id) {
    t.exposed = null;
    t.notice = p.name + ' • LAST TRACK!';
    return true;
  }
  if (a.type === 'catch' && t.exposed && t.exposed !== p.id) {
    const caught = t.players.find(x => x.id === t.exposed);
    draw(t, caught, 2);
    t.notice = p.name + ' จับ ' + caught.name + ' • จั่ว +2';
    t.exposed = null;
    return true;
  }
  if (t.turn !== p.id) return false;
  if (a.type === 'play') return play(t, p, a);
  if (a.type === 'pass' && t.drawn) {
    advance(t, 1);
    return true;
  }
  if (a.type !== 'draw' || t.drawn) return false;
  t.exposed = null;
  const count = p.hand.length;
  draw(t, p, 1);
  t.drawn = count < p.hand.length && fits(t, p.hand, p.hand.at(-1));
  if (!t.drawn) advance(t, 1);
  t.notice = p.name + ' จั่วไพ่';
  return true;
}

export function act(t, id, name, a) {
  const p = t.players.find(x => x.id === id);
  if (a?.type === 'join' && !p && !t.live && t.players.length < 10) {
    t.players.push({ id, name, hand: [] });
  } else if (a?.type === 'leave' && p) {
    leave(t, p);
  } else if (a?.type === 'start' && !t.live && t.players.length >= 2 && p === t.players[0]) {
    start(t);
  } else if (!p || !t.live || a?.version !== t.version || !move(t, p, a)) return false;
  t.version++;
  return true;
}

export function bindTracks(socket, getRoom, blocked) {
  const send = (room, t, event) => {
    for (const id of room.users.keys()) socket.nsp.sockets.get(id)?.emit('tracks', view(t, id), event);
  };
  let since = 0;
  let burst = 0;
  socket.on('tracks', a => {
    const room = getRoom();
    if (!room) return;
    if (Date.now() - since > 1000) { since = Date.now(); burst = 0; }
    if (++burst > 12) return;
    const t = room.tracks ??= table();
    if (a?.type === 'join' && blocked(room)) return socket.emit('tracks:error', 'ออกจากการประลองก่อน');
    const target = t.exposed;
    if (!act(t, socket.id, room.users.get(socket.id).name, a)) return socket.emit('tracks', view(t, socket.id));
    // ส่งเฉพาะเหตุการณ์ที่สำเร็จ ซิงก์ซ้ำจะไม่เล่นเอฟเฟกต์เก่าและไม่เผยไพ่ในมือ
    send(room, t, { type:a.type, actor:socket.id, target:a.type === 'catch' ? target : null });
  });
  socket.on('disconnect', () => {
    const room = getRoom();
    if (room?.tracks && act(room.tracks, socket.id, '', { type: 'leave' })) send(room, room.tracks);
  });
}
