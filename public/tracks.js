import * as THREE from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const X = -5, Z = 8.4;
const colors = { r: 'แดง', b: 'น้ำเงิน', g: 'เขียว', y: 'เหลือง' };
const ink = { r: '#bd263e', b: '#165ac7', g: '#087559', y: '#ffca42', '*': '#201e2b' };
const marks = { S: '⊘', R: '⇄', '+': '+2', '*4': '+4', '*W': 'WILD' };
const label = c => marks[c] ?? marks[c[1]] ?? c[1];

const art = new Map();
const motifs = {
  r: 'M24 0L3 25H17L11 44L37 16H22Z',
  b: 'M4 9L35 2V32A8 8 0 1 1 30 25V12L10 17V37A8 8 0 1 1 4 30Z',
  g: 'M2 15H8V30H2Z M12 5H18V40H12Z M22 12H28V33H22Z M32 0H38V44H32Z',
  y: 'M20 0Q21 20 40 22Q21 24 20 44Q18 24 0 22Q18 20 20 0Z'
};

// วาดครั้งเดียวต่อหน้าไพ่ เพื่อให้ลายในมือและบนโต๊ะตรงกันแม้เปิดบนจอเล็ก
function artwork(card, suit) {
  const key = card + ':' + suit;
  if (art.has(key)) return art.get(key);
  const sheet = document.createElement('canvas');
  sheet.width = 192;
  sheet.height = 264;
  const pen = sheet.getContext('2d');
  const cream = '#fff2d2', black = '#171421';
  const face = card ? label(card) : '♪';
  pen.fillStyle = ink[suit] ?? black;
  pen.fillRect(0,0,192,264);
  for (let i=0; i<4; i++) {
    pen.save();
    pen.translate(96,132);
    pen.rotate(i*Math.PI/2);
    pen.fillStyle = suit === '*' ? Object.values(ink)[i] : '#ffffff22';
    for (let j=0;j<5;j++) {
      pen.rotate(Math.PI/10);
      pen.fill(new Path2D('M0 0L-12 -184H12Z'));
    }
    pen.restore();
  }
  pen.fillStyle = black;
  pen.beginPath();
  pen.arc(96,129,81,0,2*Math.PI);
  pen.fill();
  for (const radius of [60,66,72,78]) {
    pen.strokeStyle = radius === 78 ? cream : '#5e536d';
    pen.lineWidth = radius === 78 ? 3 : 1.6;
    pen.beginPath();
    pen.arc(96,129,radius,0,2*Math.PI);
    pen.stroke();
  }
  pen.textAlign = 'center';
  pen.fillStyle = cream;
  pen.font = '900 106px Arial';
  pen.fillText(face,96,face.length > 1 ? 153 : 165,126);
  pen.fillStyle = suit === 'y' ? black : cream;
  pen.font = 'bold 36px Arial';
  pen.fillText(face,32,38,54);
  pen.save();
  pen.translate(141,5);
  pen.fill(new Path2D(motifs[suit] ?? motifs.y));
  pen.restore();
  pen.fillStyle = black;
  pen.fillRect(0,218,192,46);
  pen.fillStyle = cream;
  pen.font = 'bold 32px system-ui';
  pen.fillText(colors[suit] ?? 'เลือกสี',96,252,176);
  art.set(key,sheet);
  return sheet;
}

function build(scene) {
  const group = new THREE.Group();
  group.position.set(X, 0, Z);
  scene.add(group);
  function mesh(shape, color, x, y, z) {
    const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color }));
    group.add(m);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    return m;
  }
  const disc = (r, h, y, color) => mesh(new THREE.CylinderGeometry(r, r, h, 64), color, 0, y, 0);
  disc(0.58, 1, 0.5, 0x553124);
  disc(2.14, 0.18, 1, 0x87472d);
  disc(2.03, 0.03, 1.1, 0xffbf53);
  disc(2, 0.03, 1.12, 0x08665f);
  disc(1.1, 0.015, 1.14, 0x103639);
  mesh(new THREE.BoxGeometry(.57,.19,.82), 0xffe6ad, -.4,1.25,0);
  mesh(new THREE.BoxGeometry(.56,.02,.81), 0x211c2b, -.4,1.36,0);
  const gold = new THREE.MeshBasicMaterial({ color:0xffce61 });
  function ring(radius, line, x, y) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius-line,radius,64),gold);
    m.rotation.x = -Math.PI/2;
    m.position.set(x,y,0);
    group.add(m);
  }
  ring(.18,.012,-.4,1.373);
  ring(.14,.009,-.4,1.373);
  ring(.079,.06,-.4,1.373);
  ring(1.16,.012,0,1.147);
  ring(1.22,.012,0,1.147);
  ring(1.91,.018,0,1.146);
  const cards = new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.34,.022), new THREE.MeshStandardMaterial({color:0x221b37}),30);
  group.add(cards);
  cards.frustumCulled = false;
  const temp = new THREE.Object3D();
  function fan(index, angle, visible) {
    for (let j=-1;j<=1;j++) {
      temp.position.set(2.01*Math.sin(angle)+j*.13*Math.cos(angle),1.35-Math.abs(j)*.035,2.01*Math.cos(angle)-j*.13*Math.sin(angle));
      temp.rotation.set(-.25,angle,-j*.27,'YXZ');
      temp.scale.setScalar(visible ? 1 : 0);
      temp.updateMatrix();
      cards.setMatrixAt(index*3+j+1,temp.matrix);
    }
    cards.instanceMatrix.needsUpdate = true;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 264;
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.68,.94), new THREE.MeshBasicMaterial({ map }));
  face.rotation.x = -Math.PI / 2;
  face.position.set(.42,1.17,0);
  group.add(face);
  const chairs = Array.from({length:10}, () => {
    const seat = mesh(new THREE.BoxGeometry(.94,.58,.84), 0x653628, 0,.26,0);
    const pad = mesh(new THREE.BoxGeometry(.96,.12,.86), 0xa83435, 0,.6,0);
    const back = mesh(new THREE.BoxGeometry(.95,.75,.12), 0x854732, 0,1,0);
    return { seat, pad, back };
  });
  function paint(card, suit) {
    ctx.fillStyle = '#fff1cc';
    ctx.fillRect(0,0,192,264);
    ctx.drawImage(artwork(card,suit),6,6,180,252);
    map.needsUpdate = true;
  }
  let flight;
  function toss(seat) {
    flight = seat && !reduced.matches ? { seat, start:performance.now() } : null;
    tick();
  }
  function tick() {
    if (!flight) {
      face.position.set(.42,1.17,0);
      face.rotation.z = 0;
      return;
    }
    const k = Math.min(1,(performance.now()-flight.start)/380);
    const r = (1-k)**2;
    face.position.set(.42+(flight.seat.x-X-.42)*r,1.17+.43*r+2.5*k*(1-k),(flight.seat.z-Z)*r);
    face.rotation.z = r * .7;
    if (k === 1) flight = null;
  }
  return { chairs, paint, fan, toss, tick };
}

function element(tag, parent, text, cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

function button(parent, text, run) {
  const b = element('button', parent, text);
  b.type = 'button';
  b.onclick = run;
  return b;
}

export function createTracks(container, scene, socket, ready, notify) {
  const { chairs, paint, fan, toss, tick } = build(scene);
  const hud = element('section', container, '', 'track-hud');
  const seats = new Map();
  let state = { players: [], hand: [] };
  let watching = false;
  let armed = false;
  const joined = () => seats.has(socket.id);
  const open = () => watching || joined();
  const send = (type, extra) => socket.emit('tracks', { type, version: state.version, ...extra });
  function enter() {
    if (!ready()) return notify('กลับมาที่ลานหลักก่อน');
    if (open() || !socket.connected) return;
    watching = true;
    render();
    if (!state.live && state.players.length < 10) send('join');
    else send('sync');
  }
  function exit() {
    toss(null);
    watching = false;
    if (joined()) send('leave');
    else render();
  }
  const toolbar = document.querySelector('.lounge-actions');
  const trigger = button(toolbar, 'โต๊ะไพ่', enter);
  trigger.className = 'act track-trigger';
  toolbar.prepend(trigger);
  function position() {
    seats.clear();
    const n = state.players.length;
    const local = Math.max(0, state.players.findIndex(p => p.id === socket.id));
    chairs.forEach(({ seat, pad, back }, i) => {
      const a = (i - local) * Math.PI * 2 / Math.max(n, 2);
      fan(i,a,state.live && i < n && state.players[i].id !== socket.id);
      const dx = Math.sin(a), dz = Math.cos(a);
      for (const part of [seat,pad,back]) {
        part.visible = i < Math.max(2,n);
        const r = part === back ? 2.93 : 2.52;
        part.position.x = r * dx;
        part.position.z = r * dz;
        part.rotation.y = a;
      }
      if (i < n) seats.set(state.players[i].id, { x:X+dx*2.52, z:Z+dz*2.52, angle:a+Math.PI });
    });
  }
  function play(index) {
    const submit = suit => send('play', { index, suit, call:armed });
    if (state.hand[index][0] !== '*') return submit();
    const pick = element('div', hud, '', 'track-pick');
    for (const [s, name] of Object.entries(colors)) {
      const b = button(pick, name, () => submit(s));
      b.style.background = ink[s];
      if (s === 'y') b.style.color = '#171520';
    }
    button(pick, 'ยกเลิก', () => pick.remove());
  }
  function hand(controls, mine) {
    if (mine && state.hand.length === 2) {
      const call = button(controls, 'ประกาศ 1 ใบ', () => {
        armed = !armed;
        call.textContent = armed ? 'พร้อมประกาศ' : 'ประกาศ 1 ใบ';
        call.setAttribute('aria-pressed', String(armed));
      });
    }
    if (state.exposed) {
      const own = state.exposed === socket.id;
      const who = state.players.find(p => p.id === state.exposed);
      const warning = element('div', hud, '', 'track-warning');
      warning.setAttribute('role','alert');
      element('strong', warning, own ? 'เหลือ 1 ใบ รีบประกาศก่อนโดน +2' : who.name + ' ไม่ได้ประกาศ • เหลือ 1 ใบ');
      const challenge = button(warning, own ? 'ประกาศตอนนี้!' : 'จับ ' + who.name + ' +2', () => send(own ? 'call' : 'catch'));
      challenge.title = own ? 'Last Track!' : 'Challenge +2';
      challenge.className = own ? 'track-rescue' : 'track-challenge';
    }
    if (mine) button(controls, state.drawn ? 'ผ่าน' : 'จั่ว', () => send(state.drawn ? 'pass' : 'draw'));
    const row = element('div', hud, '', 'track-hand');
    state.hand.forEach((c, i) => {
      const b = button(row, label(c), () => play(i));
      const suit = c[0];
      b.setAttribute('aria-label', label(c) + ' ' + (colors[suit] ?? 'เลือกสี'));
      b.textContent = '';
      const image = element('img',b,'');
      image.alt = '';
      image.draggable = false;
      const sheet = artwork(c,suit);
      sheet.dataset.src ??= sheet.toDataURL();
      image.src = sheet.dataset.src;
      const match = suit === state.suit || (state.top[0] !== '*' && c[1] === state.top[1]);
      const wild = c === '*W' || (c === '*4' && !state.hand.some(x => x[0] === state.suit));
      b.disabled = !mine || (!match && !wild) || (state.drawn && i !== state.hand.length - 1);
    });
    if (state.drawn && mine) row.scrollLeft = row.scrollWidth;
  }
  function render() {
    hud.replaceChildren();
    hud.hidden = !open();
    container.classList.toggle('at-tracks', open());
    toolbar.classList.toggle('at-tracks', open());
    trigger.textContent = 'โต๊ะไพ่ ' + state.players.length + '/10';
    if (!open()) return;
    const bar = element('div', hud, '', 'track-bar');
    element('b', bar, 'LAST TRACK  ' + state.players.length + '/10');
    button(bar, 'กติกา', () => {
      const info = element('div', hud, '', 'track-pick');
      element('p', info, 'ลงสี เลข 0–9 หรือสัญลักษณ์เดียวกัน • จั่วแล้วลงได้เฉพาะใบที่จั่ว • ⊘ ข้าม • ⇄ ย้อนทิศ • +2 และ +4 จั่วแล้วข้าม ห้ามซ้อน • WILD เลือกสี • +4 ใช้เมื่อไม่มีสีตรง • กด “ประกาศ 1 ใบ” ก่อนลงใบรองสุดท้าย • ถ้าลืม เพื่อนกดจับให้จั่ว 2 ได้จนกว่าจะประกาศแก้ตัว หรือคนถัดไปลงไพ่หรือจั่ว • ใครไพ่หมดมือก่อนชนะทันที');
      button(info, 'ปิด', () => info.remove());
    });
    button(bar, 'ออกโต๊ะ', exit);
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
    const msg = state.live ? (mine ? 'ตาคุณ' : 'ตา ' + player.name) + (state.direction === 1 ? ' ↶ ' : ' ↷ ') + colors[state.suit] + ' ' + label(state.top) : state.notice;
    element('strong', controls, msg);
    if (state.live && joined()) hand(controls, mine);
    if (!state.live && joined() && state.players.length > 1 && state.players[0].id !== socket.id) element('small',controls,'รอเจ้าของโต๊ะเริ่ม');
    if (!state.live && !joined() && state.players.length < 10) button(controls, 'นั่งเล่น', () => send('join'));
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
    toss(seats.get(actor.id));
    if (!state.live) {
      announce(state.notice,'won');
      celebrate();
    } else if (actor.count === 1 && !state.exposed) {
      announce(actor.name + ' • LAST TRACK!','declared');
    }
  }
  function update(t,event) {
    const was = joined();
    state = t;
    position();
    if (was && !joined()) watching = false;
    armed = false;
    paint(t.top,t.suit);
    render();
    effects(event);
  }
  socket.on('tracks', update);
  socket.on('tracks:error', notify);
  socket.on('disconnect', () => { watching = false; update({ players:[], hand:[] }); });
  update(state);
  const v = new THREE.Vector3();
  function focus(camera) {
    tick();
    const d = Math.max(8.9, 9.3 / camera.aspect);
    camera.position.set(X, 1 + d * .69, Z + d * .724);
    camera.lookAt(X,.62,Z);
    camera.updateMatrixWorld();
    for (const s of seats.values()) {
      v.set(s.x,2.24,s.z).project(camera);
      s.tag.style.left = (v.x + 1) * 50 + '%';
      s.tag.style.top = (1 - v.y) * 50 + '%';
    }
  }
  function keepOutside(pos) {
    const dx = pos.x-X, dz = pos.z-Z;
    const d = Math.hypot(dx,dz);
    if (d >= 2.45 || pos.y > 1.2) return;
    pos.x = X + (d ? dx/d : 1)*2.45;
    pos.z = Z + (d ? dz/d : 0)*2.45;
  }
  return { open, exit, seats, focus, keepOutside, sync: () => send('sync'), near(pos) {
    if (Math.hypot(pos.x-X,pos.z-Z) > 3.6) return false;
    enter();
    return true;
  }};
}
