import * as THREE from 'three';
import { numbered, canJump, playable } from './tracks-rules.js';
import { backSheet, INK as ink, label, SUIT_NAME as colors, urlOf } from './uno-art.js';
import { button, cardImage, createGuide, element, tableOptions } from './tracks-guide.js';
import { buildTable, GLOW, SEAT_R, SEAT_Y } from './uno-table.js';
import { buildSpace } from './uno-space.js';
import { createTableView } from './tracks-view.js';
import { createHands } from './tracks-hands.js';

const HOLD_MS = 350; // กดนานกว่านี้ = ดูชั่วคราว ปล่อยแล้วหุบ
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function chooseGroup(hud,state,index,armed,send) {
  const pick = element('div',hud,'','track-pick');
  const panel = element('div',pick,'','track-palette track-group');
  element('strong',panel,'เลือกไพ่เลข ' + state.hand[index][1] + ' เพิ่ม');
  const list = element('section',panel,'','track-choices');
  const order = [index];
  const cards = new Map();
  const status = element('p',panel,'');
  const call = button(panel,'ประกาศ UNO',() => { armed = !armed; refresh(); });
  const actions = element('footer',panel,'');
  button(actions,'ยกเลิก',() => pick.remove());
  const confirm = button(actions,'ลงไพ่',() => send('play',{index,extra:order.slice(1),call:armed}));
  function refresh() {
    for (const [i,b] of cards) {
      b.setAttribute('aria-pressed',String(order.includes(i)));
      b.dataset.order = order.includes(i) ? order.indexOf(i)+1 : '';
    }
    const last = state.hand[order.at(-1)];
    status.textContent = 'สีถัดไป • ' + colors[last[0]];
    call.hidden = state.hand.length-order.length !== 1;
    call.setAttribute('aria-pressed',String(armed));
    call.textContent = armed ? 'จะประกาศ UNO' : 'ประกาศ UNO';
    confirm.textContent = 'ลง ' + order.length + ' ใบ';
  }
  state.hand.forEach((code,i) => {
    if (!numbered(code) || code[1] !== state.hand[index][1]) return;
    const b = button(list,'',() => {
      if (order.includes(i)) order.splice(order.indexOf(i),1);
      else order.push(i);
      refresh();
    });
    b.disabled = i === index;
    cardImage(b,code,colors[code[0]]+' '+code[1]);
    cards.set(i,b);
  });
  refresh();
  confirm.focus();
}

function penaltyBurst(hud, seat, player, count, delay, local) {
  const tier = count >= 8 ? 3 : count >= 4 ? 2 : 1;
  const burst = element('div',hud,'','track-impact tier-'+tier);
  burst.setAttribute('role','status');
  burst.style.setProperty('--hit-delay',delay+'ms');
  const badge = element('div',burst,'','track-hit-number');
  element('strong',badge,'+'+count);
  element('span',badge,(local ? 'คุณ' : player.name)+' โดนจั่ว!');
  seat.tag.classList.add('hit-seat');
  if (local) burst.classList.add('hit-me');
  if (!reduced.matches) {
    const total = 8 + tier*4;
    for (let i=0;i<total;i++) {
      const ray = element('i',burst,'');
      ray.style.setProperty('--angle',i*360/total+'deg');
      ray.style.setProperty('--reach',(48 + tier*12 + i%3*14)+'px');
    }
  }
  setTimeout(() => {
    burst.remove();
    seat.tag?.classList.remove('hit-seat');
  },delay+1550);
}

export function createTracks(container, scene, renderer, socket, ready, notify) {
  let room = null; // { space, table, hands } สร้างตอนเปิดโต๊ะครั้งแรก คนที่ไม่เล่นไม่ต้องโหลดฉากอวกาศ
  const hud = element('section', container, '', 'track-hud');
  const view = createTableView(hud, () => { if (home) home.hidden = !view.moved(); });
  let home = null; // ปุ่มกลับมุมเดิม โผล่เฉพาะตอนหมุนไปแล้ว
  let folded = true;
  let openedAt = 0;
  let holding = null;
  let sent = { open:false, time:0 };
  hud.style.setProperty('--uno-back',`url(${urlOf(backSheet())})`);
  const guide = createGuide(container);
  const seats = new Map();
  let state = { players: [], hand: [] };
  let watching = false;
  let armed = false;
  let facing = 0;
  const joined = () => seats.has(socket.id);
  const open = () => watching || joined();
  const send = (type, extra) => socket.emit('tracks', { type, version: state.version, ...extra });
  const settings = tableOptions(container,send);
  function build() {
    const space = buildSpace(scene, renderer);
    const table = buildTable(space.group); // อยู่ในฉากเดียวกัน หมุนเข้าหาเราแล้ววิวข้างหลังโต๊ะจึงเหมือนกันทุกที่นั่ง
    room = { space, table, hands: createHands(table.group) };
    position();
    table.paint(state.top, state.suit);
  }
  function enter() {
    if (!ready()) return notify('กลับมาที่ลานหลักก่อน');
    if (open() || !socket.connected) return;
    if (!room) build();
    watching = true;
    render();
    if (!state.live && state.players.length < 10) send('join');
    else send('sync');
  }
  function exit() {
    room?.table.toss(null);
    room?.space.clear();
    watching = false;
    if (joined()) send('leave');
    else render();
  }
  const toolbar = document.querySelector('.lounge-actions');
  const trigger = button(toolbar, 'UNO', enter);
  trigger.className = 'act track-trigger';
  toolbar.prepend(trigger);
  function position() {
    seats.clear();
    const n = state.players.length;
    const local = Math.max(0, state.players.findIndex(p => p.id === socket.id));
    // หมุนทั้งโต๊ะเข้าหาเรา เก้าอี้แต่ละตัวจึงอยู่จุดเดียวกันในโลกของทุกคน และไพ่กลางยังอ่านได้ไม่กลับหัว
    facing = local * Math.PI * 2 / Math.max(n, 2);
    if (room) room.space.group.rotation.y = facing;
    for (let i = 0; i < 10; i += 1) {
      const a = (i - local) * Math.PI * 2 / Math.max(n, 2);
      const dx = Math.sin(a), dz = Math.cos(a);
      const chair = room?.table.chairs[i].root;
      if (chair) {
        chair.visible = i < Math.max(2,n);
        chair.position.set(dx*SEAT_R,0,dz*SEAT_R);
        chair.rotation.y = a;
      }
      if (i < n) seats.set(state.players[i].id, {
        x:Math.sin(a+facing)*SEAT_R, y:SEAT_Y, z:Math.cos(a+facing)*SEAT_R, angle:a+facing+Math.PI,
        lx:dx*SEAT_R, lz:dz*SEAT_R, turn:a+Math.PI
      });
    }
  }
  // ---------- หุบ/เปิดไพ่ ----------
  const canLook = () => state.live && joined();
  function setFolded(next) {
    if (folded === next || !canLook()) return;
    folded = next;
    openedAt = performance.now();
    render();
    if (!folded) flip();
  }
  function flip() {
    if (reduced.matches) return;
    hud.querySelectorAll('.track-hand button').forEach((card,i) => {
      card.style.animationDelay = i*18+'ms';
      card.classList.add('track-flip');
    });
  }
  // แตะ = เปิดค้าง · กดค้าง = ดู ปล่อยแล้วหุบเอง
  function press(by) {
    if (!folded || !canLook()) return;
    holding = { by, at:performance.now() };
    setFolded(false);
  }
  function release(by) {
    if (holding?.by !== by) return;
    const peeked = performance.now()-holding.at > HOLD_MS;
    holding = null;
    if (peeked) setFolded(true);
  }
  addEventListener('pointerup', () => release('pointer'));
  addEventListener('pointercancel', () => release('pointer'));
  addEventListener('blur', () => { if (holding) { holding = null; setFolded(true); } });
  addEventListener('keydown', e => {
    if (!open() || e.target.closest?.('button,input,textarea,select,dialog,[contenteditable]')) return;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      view.turn(e.code === 'ArrowLeft' ? -.16 : .16);
      return e.preventDefault();
    }
    if (e.code !== 'Space' || !canLook()) return;
    e.preventDefault();
    if (e.repeat) return;
    if (folded) press('key');
    else setFolded(true);
  });
  addEventListener('keyup', e => { if (e.code === 'Space') release('key'); });
  function pile(mine) {
    const b = button(hud,'',() => setFolded(false));
    b.className = 'track-fold';
    b.classList.toggle('my-turn',mine);
    b.setAttribute('aria-label','ดูไพ่ในมือ '+state.hand.length+' ใบ');
    b.onpointerdown = e => { if (e.button === 0) press('pointer'); };
    const stack = element('span',b,'','track-backs');
    for (let i=0;i<Math.min(5,state.hand.length);i++) element('i',stack,'');
    const copy = element('span',b,'','track-fold-text');
    element('b',copy,'แตะเพื่อดูไพ่ · '+state.hand.length+' ใบ');
    element('small',copy,'กดค้าง = ดูแล้วหุบเอง');
  }

  // ---------- บอกคนอื่นว่าเราถือไพ่เปิดหรือหุบอยู่ ----------
  function syncLook(now) {
    if (!canLook() || sent.open === !folded || now-sent.time < 220) return;
    sent = { open:!folded, time:now };
    socket.emit('tracks:look',{ open:sent.open });
  }
  function onLook({ id, open:shown }) {
    const p = state.players.find(x => x.id === id);
    if (p) p.open = shown;
  }
  function step(dt) {
    const now = performance.now();
    if (room) room.space.group.visible = open();
    if (!open()) return;
    syncLook(now);
    room.hands.step(dt,state,seats,{ me:socket.id, open:!folded },reduced.matches);
    const turn = state.players.findIndex(p => p.id === state.turn);
    room.table.update(dt,{ suit:state.suit, direction:state.direction ?? 1, live:state.live, turn });
    room.space.update(dt,{ direction:state.direction ?? 1, tint:room.table.tint });
  }

  function play(index) {
    if (performance.now()-openedAt < 450) return; // แตะเปิดไพ่แล้วนิ้วยังอยู่ที่เดิม อย่าให้ลงไพ่ใบนั้นไปด้วย
    const card = state.hand[index];
    const duplicates = state.hand.some((c,i) => i !== index && numbered(c) && c[1] === card[1]);
    if (state.rules?.multi && state.turn === socket.id && !state.drawn && numbered(card) && duplicates) {
      return chooseGroup(hud,state,index,armed,send);
    }
    const submit = suit => send('play', { index, suit, call:armed });
    if (state.hand[index][0] !== '*') return submit();
    const pick = element('div', hud, '', 'track-pick');
    const panel = element('div',pick,'','track-palette');
    element('strong',panel,'เลือกสีให้คนถัดไป');
    const options = element('div',panel,'');
    for (const [s, name] of Object.entries(colors)) {
      const b = button(options, name, () => submit(s));
      b.style.background = ink[s];
      if (s === 'y') b.style.color = '#171520';
    }
    button(panel, 'ยกเลิก', () => {
      pick.remove();
      hud.querySelectorAll('.track-hand button')[index]?.focus();
    });
    options.firstChild.focus();
  }
  function hand(controls, mine) {
    const jump = !mine && state.hand.some(card => canJump(state,card));
    if (jump) element('strong',controls,'แทรกได้','track-turn');
    if ((mine || jump) && state.hand.length === 2) {
      const call = button(controls, 'ประกาศ UNO', () => {
        armed = !armed;
        call.textContent = armed ? 'จะประกาศ UNO' : 'ประกาศ UNO';
        call.setAttribute('aria-pressed', String(armed));
      });
      call.className = 'track-call';
      call.setAttribute('aria-pressed','false');
    }
    if (state.exposed) {
      const own = state.exposed === socket.id;
      const who = state.players.find(p => p.id === state.exposed);
      const warning = element('div', hud, '', 'track-warning');
      warning.setAttribute('role','alert');
      element('strong', warning, own ? 'เหลือ 1 ใบ รีบประกาศก่อนโดน +2' : who.name + ' ไม่ได้ประกาศ • เหลือ 1 ใบ');
      const challenge = button(warning, own ? 'UNO!' : 'จับ ' + who.name + ' +2', () => send(own ? 'call' : 'catch'));
      challenge.title = own ? 'UNO!' : 'Challenge +2';
      challenge.className = own ? 'track-rescue' : 'track-challenge';
    }
    if (mine) {
      const drawText = state.pending ? 'รับ +' + state.pending : 'จั่ว 1 ใบ';
      const draw = button(controls, state.drawn ? 'ผ่าน' : drawText, () => send(state.drawn ? 'pass' : 'draw'));
      draw.className = state.drawn ? 'track-pass' : 'track-draw';
    }
    if (folded) return pile(mine || jump);
    button(controls,'หุบไพ่',() => setFolded(true)).className = 'track-close';
    const row = element('div', hud, '', 'track-hand');
    row.classList.toggle('my-turn',mine || jump);
    const size = state.hand.length;
    row.style.setProperty('--wide',Math.max(2,size));
    row.style.setProperty('--narrow',Math.max(2,size > 8 ? Math.ceil(size/2) : size));
    hud.classList.toggle('two-rows',size > 8);
    state.hand.forEach((c, i) => {
      const b = button(row, label(c), () => play(i));
      const suit = c[0];
      b.setAttribute('aria-label', label(c) + ' ' + (colors[suit] ?? 'เลือกสี'));
      b.textContent = '';
      cardImage(b,c);
      const allowed = mine ? playable(state,state.hand,c) : canJump(state,c);
      b.disabled = !allowed || (state.drawn && i !== state.hand.length - 1);
    });
    if (mine && state.drawn) row.lastChild.classList.add('drawn-card');
  }
  function render() {
    hud.replaceChildren();
    hud.classList.remove('two-rows');
    hud.hidden = !open();
    if (hud.hidden) guide.close();
    settings.sync(state,state.players[0]?.id === socket.id,open());
    container.classList.toggle('at-tracks', open());
    toolbar.classList.toggle('at-tracks', open());
    trigger.textContent = state.players.length ? 'UNO ' + state.players.length + '/10' : 'UNO';
    trigger.setAttribute('aria-label','เล่นไพ่ UNO ' + state.players.length + ' จาก 10 คน');
    if (!open()) return;
    const bar = element('div', hud, '', 'track-bar');
    element('b', bar, 'UNO  ' + state.players.length + '/10');
    const count = Object.values(state.rules ?? {}).filter(Boolean).length;
    button(bar, 'กฎเสริม '+count, settings.show).className = 'track-settings';
    button(bar, 'กติกา', guide.show);
    button(bar, 'ออกโต๊ะ', exit);
    home = button(bar,'',() => view.reset());
    home.className = 'track-home';
    home.title = 'กลับมุมเดิม';
    home.setAttribute('aria-label','กลับมุมเดิม');
    home.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6M4.6 10a8 8 0 1 1-.5 4"/></svg>';
    home.hidden = !view.moved();
    for (const p of state.players) {
      const tag = element('div', hud, p.name + (state.live ? ' · ' + p.count + ' ใบ' : ''), 'track-tag');
      if (p.id === state.turn) tag.classList.add('current');
      if (state.live && p.count === 1) {
        tag.classList.add(state.exposed === p.id ? 'missed' : 'last');
        tag.textContent = (state.exposed === p.id ? '! ' : '') + p.name + ' · 1 ใบ';
      }
      seats.get(p.id).tag = tag;
    }
    const controls = element('div', hud, '', 'track-controls');
    const mine = state.turn === socket.id;
    const player = state.players.find(p => p.id === state.turn);
    const under = state.beat && !state.pending && !numbered(state.top) ? ' หรือเลข ' + state.beat : '';
    const msg = state.live ? (mine ? 'ตาคุณ' : 'ตา ' + player.name) + (state.direction === 1 ? ' ↶ ' : ' ↷ ') + colors[state.suit] + ' ' + label(state.top) + under : state.notice;
    const status = element('strong', controls, state.pending ? msg + ' • รวม +' + state.pending : msg);
    status.setAttribute('role','status');
    if (mine) status.className = 'track-turn';
    if (state.live && joined()) hand(controls, mine);
    if (!state.live && joined() && state.players.length > 1 && state.players[0].id !== socket.id) element('small',controls,'รอเจ้าของโต๊ะเริ่ม');
    if (!state.live && !joined() && state.players.length < 10) button(controls, 'นั่งเล่น', () => send('join'));
    if (!state.live) element('small',controls,'ลากเพื่อหมุนดูรอบโต๊ะ','track-hint');
    if (!state.live && state.players[0]?.id === socket.id && state.players.length >= 2) button(controls, 'เริ่มเกม', () => send('start'));
  }
  function celebrate() {
    if (reduced.matches) return;
    const burst = element('div',hud,'','track-confetti');
    burst.setAttribute('aria-hidden','true');
    for (let i=0;i<42;i++) {
      const piece = element('i',burst,'');
      piece.style.backgroundColor = ['#ffcf44','#ff5168','#77f0c6','#69bbff','#fff8cf'][i%5];
      piece.style.left = Math.random()*100+'%';
      piece.style.animationDelay = Math.random()*.48+'s';
    }
    setTimeout(() => burst.remove(),2600);
  }
  function announce(text, kind) {
    const banner = element('div',hud,text,'track-result '+kind);
    banner.setAttribute('role','status');
    setTimeout(() => banner.remove(),kind === 'won' ? 3300 : 1750);
  }
  function effects(event) {
    if (!event || !open()) return;
    if (event.type === 'catch' || event.type === 'call') {
      announce(state.notice,event.type === 'catch' ? 'caught' : 'declared');
      seats.get(event.target)?.tag.classList.add('penalty');
      return;
    }
    if (event.type !== 'play') return;
    const actor = state.players.find(p => p.id === event.actor);
    room.table.toss(seats.get(actor.id));
    if (state.pending) {
      const stack = element('div',hud,'','track-stack');
      element('b',stack,'+'+state.pending);
      element('span',stack,'ส่งต่อ');
      setTimeout(() => stack.remove(),1050);
    }
    if (!state.live) {
      announce(state.notice,'won');
      celebrate();
    } else if (actor.count === 1 && !state.exposed) {
      announce(actor.name + ' • UNO!','declared');
    }
  }
  // ฉากรอบโต๊ะตอบสนองตามไพ่ที่ลง: สี ข้าม ย้อน เลือกสี UNO และชนะ
  function stir(previous,event) {
    if (!event || !open()) return;
    const { space, table } = room;
    const hex = GLOW[state.suit];
    if (event.type === 'start') return space.fire('suit',{ hex });
    if (event.type === 'call') {
      table.announce();
      return space.fire('uno',{ seat:seats.get(event.actor) });
    }
    if (event.type !== 'play') return;
    const at = state.players.findIndex(p => p.id === event.actor), n = state.players.length;
    const actor = state.players[at], seat = seats.get(actor.id);
    if (!state.live) return space.fire('win',{ seat });
    space.fire('play',{ hex });
    if (state.top[0] === '*') space.fire('wild');
    if (state.suit !== previous.suit) space.fire('suit',{ hex });
    if (state.direction !== previous.direction) space.fire('reverse',{ hex });
    if (state.top[1] === 'S' || (state.top[1] === 'R' && n === 2)) {
      space.fire('skip',{ seat:seats.get(state.players[(at+state.direction+n)%n].id) });
    }
    if (actor.count === 1 && !state.exposed) {
      table.announce();
      space.fire('uno',{ seat });
    }
  }
  function animateDraws(previous,event) {
    if (!open() || !event || !['draw','play','catch','start'].includes(event.type)) return;
    const starting = event.type === 'start';
    for (const player of state.players) {
      const before = previous.players.find(p => p.id === player.id)?.count ?? 0;
      const count = starting ? 7 : player.count-before;
      if (count <= 0) continue;
      const seat = seats.get(player.id);
      const delay = event.type === 'play' ? 290 : 0;
      if (!starting) {
        room.table.deal(seat,count,delay);
        if (count > 1) room.space.fire('meteors',{ seat, count });
        if (count > 1) penaltyBurst(hud,seat,player,count,delay+220,player.id === socket.id);
        else {
          const badge = element('span',seat.tag,'+1','track-count');
          setTimeout(() => badge.remove(),1400);
        }
      }
      if (player.id === socket.id) reveal(count,delay,starting);
    }
  }
  function reveal(count,delay,starting) {
    const row = hud.querySelector('.track-hand');
    if (!row || reduced.matches) return;
    const cards = Array.from(row.children).slice(-count);
    cards.forEach((card,i) => {
      card.style.animationDelay = (starting ? i*55 : delay+240+i*Math.min(95,650/count))+'ms';
      card.classList.add('track-reveal');
    });
  }
  function update(t,event) {
    const previous = state;
    const was = joined();
    state = t;
    if (!t.live || event?.type === 'start') {
      folded = true;
      holding = null;
      sent = { open:false, time:0 };
    }
    position();
    if (!open()) view.reset(true);
    if (was && !joined()) watching = false;
    armed = false;
    room?.table.paint(t.top,t.suit);
    render();
    effects(event);
    stir(previous,event);
    if (event?.type === 'play' && t.live && !t.exposed) {
      const before = previous.players.find(p => p.id === event.actor);
      const actor = t.players.find(p => p.id === event.actor);
      const size = before.count - actor.count;
      if (actor.count > 1 && size > 1) announce(actor.name+' ลง '+size+' ใบ','declared');
      else if (actor.count > 1 && previous.turn !== event.actor) announce(actor.name+' แทรกไพ่','declared');
    }
    animateDraws(previous,event);
  }
  socket.on('tracks', update);
  socket.on('tracks:look', onLook);
  socket.on('tracks:error', notify);
  socket.on('disconnect', () => { watching = false; update({ players:[], hand:[] }); });
  update(state);
  const v = new THREE.Vector3();
  function focus(camera, dt = .016) {
    const d = Math.max(8.9, 9.3 / camera.aspect);
    const c = view.step(dt,d,reduced.matches);
    const quake = room.space.shake() * .4;
    camera.position.set(Math.sin(facing+c.yaw)*c.flat+(Math.random()-.5)*quake, Math.max(.8,1+c.up)+(Math.random()-.5)*quake, Math.cos(facing+c.yaw)*c.flat);
    camera.lookAt(0,c.aim,0);
    camera.updateMatrixWorld();
    for (const [id,s] of seats) {
      v.set(s.x,id === socket.id ? .75 : 2.24,s.z) // ป้ายของเราอยู่ที่พนัก ไม่บังไพ่กลางโต๊ะ
       .project(camera);
      s.tag.style.visibility = v.z < 1 ? '' : 'hidden';
      s.tag.style.left = (v.x + 1) * 50 + '%';
      s.tag.style.top = (1 - v.y) * 50 + '%';
    }
  }
  return {
    open, exit, seats, focus, step, pose:id => room.hands.pose(id), sync:() => send('sync'),
    debug:type => room?.space.fire(type,{ hex:GLOW[state.suit] ?? GLOW.y, seat:[...seats.values()][0] ?? { lx:0, lz:SEAT_R }, count:6 }),
  };
}
