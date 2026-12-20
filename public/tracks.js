import { numbered, canJump, playable } from './tracks-rules.js';
import * as THREE from 'three';
import { withSurface } from './lounge-surface.js';

const HOLD_MS = 350; // กดนานกว่านี้ = ดูชั่วคราว ปล่อยแล้วหุบ
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
import { groundAt, TABLE } from './lounge-terrain.js';
import { createTableView } from './tracks-view.js';
import { createHands } from './tracks-hands.js';
const { x: X, z: Z } = TABLE;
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

// ใช้หลังไพ่แบบเดียวกันทุกคน จึงไม่ต้องส่งข้อมูลไพ่ของคนอื่นมาทำภาพเคลื่อนไหว
function drawMotion(group) {
  const back = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.BoxGeometry(.55,.026,.79),new THREE.MeshBasicMaterial({color:0xffedba}));
  back.add(paper);
  const top = new THREE.Mesh(new THREE.BoxGeometry(.51,.01,.75),new THREE.MeshBasicMaterial({color:0x211c2b}));
  top.position.y = .019;
  back.add(top);
  const groove = new THREE.Mesh(new THREE.RingGeometry(.105,.145,32),new THREE.MeshBasicMaterial({color:0xffcd56}));
  groove.rotation.x = -Math.PI/2;
  groove.position.y = .026;
  back.add(groove);
  const pool = Array.from({length:12}, () => {
    const card = back.clone();
    card.visible = false;
    group.add(card);
    return {card, seat:null};
  });
  const shock = new THREE.Mesh(new THREE.RingGeometry(.82,1,40),
    new THREE.MeshBasicMaterial({color:0xffda51,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  group.add(shock);
  shock.visible = false;
  shock.rotation.x = -Math.PI/2;
  let hitAt = -Infinity;
  let strength = 0;
  let offset = 0;
  function deal(seat, count, delay) {
    if (reduced.matches || !seat) return;
    const start = performance.now() + delay;
    const visibleCount = Math.min(pool.length,count);
    if (count > 1) {
      hitAt = start + 310;
      strength = Math.min(1,count/8);
      shock.position.set(seat.lx,1.26,seat.lz);
      shock.material.color.setHex(count >= 8 ? 0xff354d : 0xffce41);
    }
    for (let i=0;i<visibleCount;i++) {
      const slot = pool[offset++ % pool.length];
      slot.spread = count === 1 ? 0 : (i%2 ? -1 : 1)*(.28+.16*(i%3));
      slot.seat = seat;
      slot.start = start+i*Math.min(95,650/visibleCount);
      slot.card.visible = false;
    }
  }
  function step(now) {
    const phase = (now-hitAt)/520;
    shock.visible = !reduced.matches && phase >= 0 && phase < 1;
    if (shock.visible) {
      shock.scale.setScalar(.2+Math.sqrt(phase)*(1+strength));
      shock.material.opacity = 1-phase;
    }
    for (const slot of pool) {
      if (!slot.seat) continue;
      const { card, seat, start } = slot;
      const t = (now-start)/440;
      card.visible = t >= 0 && t < 1 && !reduced.matches;
      if (t >= 1 || reduced.matches) slot.seat = null;
      if (!card.visible) continue;
      const k = t*t*(3-2*t);
      card.position.set(-.4+(seat.lx+.4)*k,1.42+3.1*t*(1-t),seat.lz*k);
      const lateral = slot.spread*Math.sin(Math.PI*t);
      card.position.x += lateral*Math.cos(seat.turn);
      card.position.z -= lateral*Math.sin(seat.turn);
      card.rotation.set(t*.7,(seat.turn-Math.PI)*k,.22*Math.sin(t*Math.PI)+lateral,'YXZ');
      card.scale.setScalar(1-.42*k);
    }
  }
  return {deal,step};
}

function build(scene) {
  const group = new THREE.Group();
  group.position.set(X, 0, Z);
  scene.add(group);
  function mesh(shape, color, x, y, z, kind) {
    const m = new THREE.Mesh(shape, kind ? withSurface(new THREE.MeshLambertMaterial({ color }), kind) : new THREE.MeshStandardMaterial({ color }));
    m.castShadow = true;
    group.add(m);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    return m;
  }
  const disc = (r, h, y, color, kind) => mesh(new THREE.CylinderGeometry(r, r, h, 64), color, 0, y, 0, kind);
  disc(0.58, 1, 0.5, 0x553124, 'wood');
  disc(2.14, 0.18, 1, 0x87472d, 'wood');
  disc(2.03, 0.03, 1.1, 0xb98a48);
  disc(2, 0.03, 1.12, 0x3f5f42, 'fabric');
  disc(1.1, 0.015, 1.14, 0x2c4632, 'fabric');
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
    const seat = mesh(new THREE.BoxGeometry(.94,.58,.84), 0x653628, 0,.26,0,'wood');
    const pad = mesh(new THREE.BoxGeometry(.96,.12,.86), 0xa8583c, 0,.6,0,'fabric');
    const back = mesh(new THREE.BoxGeometry(.95,.75,.12), 0x854732, 0,1,0,'wood');
    return { seat, pad, back };
  });
  function paint(card, suit) {
    ctx.fillStyle = '#fff1cc';
    ctx.fillRect(0,0,192,264);
    ctx.drawImage(artwork(card,suit),6,6,180,252);
    map.needsUpdate = true;
  }
  const motion = drawMotion(group);
  let flight;
  function toss(seat) {
    flight = seat && !reduced.matches ? { seat, start:performance.now() } : null;
    tick();
  }
  function tick() {
    motion.step(performance.now());
    if (!flight || reduced.matches) {
      flight = null;
      face.rotation.y = 0;
      face.position.set(.42,1.17,0);
      face.rotation.z = 0;
      return;
    }
    const k = Math.min(1,(performance.now()-flight.start)/420);
    const r = (1-k)**2;
    face.position.set(.42+(flight.seat.lx-.42)*r,1.17+.43*r+2.5*k*(1-k),flight.seat.lz*r);
    face.rotation.z = r * .58;
    face.rotation.y = -.45*Math.sin(Math.PI*k);
    if (k === 1) flight = null;
  }
  return { group, chairs, paint, toss, tick, deal:motion.deal };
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

function cardImage(parent, code, alt = '') {
  const image = element('img',parent,'');
  image.alt = alt;
  image.draggable = false;
  const sheet = artwork(code,code[0]);
  sheet.dataset.src ??= sheet.toDataURL();
  image.src = sheet.dataset.src;
}

function ruleRow(parent, badge, heading, description) {
  const row = element('div',parent,'','rule-row');
  if (badge.length === 2) cardImage(row,badge);
  else element('b',row,badge);
  const copy = element('div',row,'');
  element('h3',copy,heading);
  element('p',copy,description);
}

function basics(body) {
  element('h3',body,'ใครไพ่หมดมือก่อน ชนะทันที','rule-lead');
  element('p',body,'เล่น 2–10 คน แจกคนละ 7 ใบ ดูตัวเลือกของรอบนี้ที่ “กฎเสริม”');
  const sample = element('div',body,'','rule-example');
  for (const [code, caption, alt] of [['r5','ไพ่กลาง','แดง 5'],['r9','สีเดียวกัน','แดง 9'],['b5','เลขเดียวกัน','น้ำเงิน 5']]) {
    const fig = element('figure',sample,'');
    cardImage(fig,code,alt);
    element('figcaption',fig,caption);
  }
  ruleRow(body,'1','เลือกไพ่ลง','จับคู่สี เลข 0–9 หรือสัญลักษณ์กับไพ่กลาง ในตัวอย่างนี้ลงแดง 9 หรือน้ำเงิน 5 ได้');
  ruleRow(body,'2','ถ้าลงไม่ได้ ให้จั่ว 1 ใบ','ถ้าใบที่จั่วลงได้ จะลงใบนั้นเลยหรือกดผ่านก็ได้ ถ้าลงไม่ได้ เกมจะข้ามตาให้');
  ruleRow(body,'3','หุบไพ่และดูไพ่','แตะกองไพ่เพื่อเปิดค้างไว้ หรือกดค้างเพื่อดูแล้วปล่อยให้หุบเอง บนคอมใช้ Space ได้');
  ruleRow(body,'4','หมุนดูรอบโต๊ะ','ลากเพื่อหมุน เลื่อนล้อเมาส์หรือถ่างสองนิ้วเพื่อซูม ไพ่ในมือเพื่อนเห็นแค่หลังไพ่ทุกมุม');
}

function specials(body) {
  for (const row of [
    ['rS','ข้ามตา','คนถัดไปเสียตา 1 ครั้ง'],
    ['bR','ย้อนทิศ','สลับทิศการเล่น ถ้าเล่น 2 คน คุณได้ลงอีกครั้ง'],
    ['g+','จั่ว 2 ใบ','เพิ่มโทษจั่ว 2 ใบให้คนถัดไป'],
    ['*W','เลือกสี','ลงได้ทุกสี แล้วเลือกสีที่คนถัดไปต้องเล่น'],
    ['*4','เลือกสีและจั่ว 4 ใบ','ใช้เมื่อไม่มีสีตรง หรือเมื่อต่อโทษได้ เลือกสีใหม่และเพิ่มโทษจั่ว 4 ใบ']
  ]) ruleRow(body,...row);
  element('p',body,'หลังไพ่พิเศษ ลงได้ทั้งสีปัจจุบันและเลขของใบก่อนหน้า เช่น แดง 5 แล้วแดง +2 คนถัดไปลง 5 สีไหนก็ได้ · จั่วตามโทษแล้วเสียตา ต่อโทษได้เฉพาะคู่ที่เปิดใน “กฎเสริม”','rule-tip');
}

function lastCard(body) {
  element('h3',body,'เหลือ 2 ใบ เตรียมประกาศ','rule-lead');
  ruleRow(body,'1','กด “ประกาศ 1 ใบ”','กดก่อนลงใบรองสุดท้าย พอเหลือใบเดียว ป้ายชื่อจะเปลี่ยนเป็นสีเขียว');
  ruleRow(body,'2','ลืมกด ยังแก้ตัวได้','รีบกด “ประกาศตอนนี้!” ก่อนเพื่อนจับ');
  const demo = element('div',body,'','rule-demo');
  element('strong',demo,'DJ6 ไม่ได้ประกาศ');
  element('b',demo,'จับ DJ6 +2');
  ruleRow(body,'3','เห็นป้ายแดง กดจับได้เลย','ทุกคนที่เล่นอยู่จับได้โดยไม่ต้องรอถึงตา คนที่ลืมต้องจั่วเพิ่ม 2 ใบ');
  element('p',body,'หมดสิทธิ์จับเมื่อเจ้าตัวประกาศ หรือผู้เล่นถัดไปลงไพ่หรือจั่ว','rule-tip');
}

// แยกจาก HUD ที่วาดใหม่ทุกตา เพื่อให้เปิดอ่านหน้าเดิมได้ระหว่างคนอื่นลงไพ่
function createGuide(container) {
  const dialog = element('dialog',container,'','track-guide');
  dialog.setAttribute('aria-label','กติกา Last Track');
  dialog.addEventListener('keydown', e => e.stopPropagation());
  const head = element('header',dialog,'');
  element('h2',head,'กติกา LAST TRACK');
  button(head,'ปิด',() => dialog.close());
  const nav = element('div',dialog,'','rule-nav');
  const body = element('div',dialog,'','rule-body');
  body.tabIndex = 0;
  function select(active,draw) {
    for (const item of nav.children) item.setAttribute('aria-pressed',String(item === active));
    body.replaceChildren();
    draw(body);
    body.scrollTop = 0;
  }
  for (const [title,draw] of [['วิธีเล่น',basics],['ไพ่พิเศษ',specials],['เหลือ 1 ใบ',lastCard]]) {
    const item = button(nav,title,() => select(item,draw));
  }
  return {
    show() {
      select(nav.firstChild,basics);
      dialog.showModal();
    },
    close() { if (dialog.open) dialog.close(); }
  };
}

const optionsList = [
  ['multi','เลขเดียวกันหลายใบ','เลือกใบแรกที่ลงได้ แล้วแตะเพิ่มทีละใบ สีใบสุดท้ายเป็นสีถัดไป'],
  ['plusTwo','ต่อ +2 ด้วย +2','ส่งโทษต่อ เช่น +2 สองใบรวมเป็นจั่ว 4'],
  ['plusFour','ต่อ +4 ด้วย +4','เลือกสีใหม่ทุกครั้งที่ต่อ +4'],
  ['upgrade','ใช้ +4 ทับ +2','เปลี่ยนโทษจาก 2 เป็น 6 ห้ามใช้ +2 ทับ +4'],
  ['jump','แทรกไพ่เลขที่เหมือนกัน','นอกตาก็ลงได้ 1 ใบเมื่อตรงทั้งสีและเลข ยกเว้นตอนรอรับโทษหรือเลือกไพ่ที่จั่ว']
];

function tableOptions(container,send) {
  const dialog = element('dialog',container,'','track-guide track-options');
  dialog.setAttribute('aria-label','กฎเสริม');
  dialog.addEventListener('keydown',e => e.stopPropagation());
  const head = element('header',dialog,'');
  element('h2',head,'กฎเสริม');
  button(head,'ปิด',() => dialog.close());
  const body = element('div',dialog,'','rule-body');
  const note = element('p',body,'','rule-tip');
  const items = optionsList.map(([key,title,hint]) => {
    const row = element('label',body,'','rule-row');
    const copy = element('div',row,'');
    element('strong',copy,title);
    element('p',copy,hint);
    const input = element('input',row,'');
    input.type = 'checkbox';
    input.name = key;
    input.setAttribute('role','switch');
    input.setAttribute('aria-label',title);
    input.onchange = () => send('rule',{key,value:input.checked});
    return input;
  });
  element('p',body,'เมื่อต่อโทษ ใช้ +4 ได้แม้มีสีตรง ผู้รับโทษเลือกจั่วทั้งหมดแล้วเสียตาได้เสมอ','rule-tip');
  return {
    show:() => dialog.showModal(),
    sync(state,host,visible) {
      if (!visible) return dialog.close();
      const edit = host && !state.live;
      note.textContent = state.live ? 'ล็อกกฎจนกว่าจะจบรอบ' : edit ? 'เปิดหรือปิดได้ก่อนเริ่มเกม ทุกคนเห็นทันที' : 'เจ้าของโต๊ะเป็นผู้เลือกกฎก่อนเริ่มเกม';
      for (const input of items) {
        input.checked = Boolean(state.rules?.[input.name]);
        input.disabled = !edit;
      }
    }
  };
}

function chooseGroup(hud,state,index,armed,send) {
  const pick = element('div',hud,'','track-pick');
  const panel = element('div',pick,'','track-palette track-group');
  element('strong',panel,'เลือกไพ่เลข ' + state.hand[index][1] + ' เพิ่ม');
  const list = element('section',panel,'','track-choices');
  const order = [index];
  const cards = new Map();
  const status = element('p',panel,'');
  const call = button(panel,'ประกาศ 1 ใบ',() => { armed = !armed; refresh(); });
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
    call.textContent = armed ? 'พร้อมประกาศ' : 'ประกาศ 1 ใบ';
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

export function createTracks(container, scene, socket, ready, notify) {
  const { group, chairs, paint, toss, tick, deal } = build(scene);
  const hud = element('section', container, '', 'track-hud');
  const hands = createHands(group);
  const view = createTableView(hud, () => { if (home) home.hidden = !view.moved(); });
  let home = null; // ปุ่มกลับมุมเดิม โผล่เฉพาะตอนหมุนไปแล้ว
  let folded = true;
  let openedAt = 0;
  let holding = null;
  let sent = { open:false, time:0 };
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
    // หมุนทั้งโต๊ะเข้าหาเรา เก้าอี้แต่ละตัวจึงอยู่จุดเดียวกันในโลกของทุกคน และไพ่กลางยังอ่านได้ไม่กลับหัว
    facing = local * Math.PI * 2 / Math.max(n, 2);
    group.rotation.y = facing;
    chairs.forEach(({ seat, pad, back }, i) => {
      const a = (i - local) * Math.PI * 2 / Math.max(n, 2);
      const dx = Math.sin(a), dz = Math.cos(a);
      for (const part of [seat,pad,back]) {
        part.visible = i < Math.max(2,n);
        const r = part === back ? 2.93 : 2.52;
        part.position.x = r * dx;
        part.position.z = r * dz;
        part.rotation.y = a;
      }
      if (i < n) seats.set(state.players[i].id, {
        x:X+Math.sin(a+facing)*2.52, z:Z+Math.cos(a+facing)*2.52, angle:a+facing+Math.PI,
        lx:dx*2.52, lz:dz*2.52, turn:a+Math.PI
      });
    });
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
    if (open()) syncLook(now);
    hands.step(dt,state,seats,{ me:socket.id, open:!folded },reduced.matches);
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
      const call = button(controls, 'ประกาศ 1 ใบ', () => {
        armed = !armed;
        call.textContent = armed ? 'พร้อมประกาศ' : 'ประกาศ 1 ใบ';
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
      const challenge = button(warning, own ? 'ประกาศตอนนี้!' : 'จับ ' + who.name + ' +2', () => send(own ? 'call' : 'catch'));
      challenge.title = own ? 'Last Track!' : 'Challenge +2';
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
    trigger.textContent = 'โต๊ะไพ่ ' + state.players.length + '/10';
    if (!open()) return;
    const bar = element('div', hud, '', 'track-bar');
    element('b', bar, 'LAST TRACK  ' + state.players.length + '/10');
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
    toss(seats.get(actor.id));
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
      announce(actor.name + ' • LAST TRACK!','declared');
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
        deal(seat,count,delay);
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
    paint(t.top,t.suit);
    render();
    effects(event);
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
    tick();
    const d = Math.max(8.9, 9.3 / camera.aspect);
    const c = view.step(dt,d,reduced.matches);
    const x = X+Math.sin(facing+c.yaw)*c.flat, z = Z+Math.cos(facing+c.yaw)*c.flat;
    camera.position.set(x,Math.max(1+c.up,groundAt(x,z)+.7),z);
    camera.lookAt(X,c.aim,Z);
    camera.updateMatrixWorld();
    for (const s of seats.values()) {
      v.set(s.x,2.24,s.z).project(camera);
      s.tag.style.visibility = v.z < 1 ? '' : 'hidden';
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
  return { open, exit, seats, focus, step, pose: id => hands.pose(id), keepOutside, sync: () => send('sync'), near(pos) {
    if (Math.hypot(pos.x-X,pos.z-Z) > 3.6) return false;
    enter();
    return true;
  }};
}
