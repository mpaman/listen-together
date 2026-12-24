// ว่ายน้ำและดำน้ำ: ฟิสิกส์ล้วน (เทสต์ด้วย Node ได้) + ปุ่ม/คำใบ้บนจอ
// สถานะมีสามแบบ null (บนบก/ลุยน้ำ) · 'surface' ลอยอยู่ผิวน้ำ · 'dive' อยู่ใต้น้ำ · ส่งให้เพื่อนผ่าน pose.swim
import { deckAt, SWIM, terrainY, WATER_Y } from './lounge-terrain.js';

export const SWIM_Y = WATER_Y - SWIM; // ระดับเท้าตอนลอยอยู่ที่ผิวน้ำ
export const SWIM_MOVE = {
  surface: 2.7, dive: 3.1, // m/s แนวราบ
  rise: 2.6, sink: 2.3, // m/s กดขึ้น/กดลงค้าง
  drift: 0.32, // ปล่อยปุ่ม = ตัวค่อย ๆ ลอยขึ้นเอง คนที่หาปุ่มไม่เจอจะไม่ติดอยู่ก้นน้ำ
  ease: 5,
  leap: 9, // พุ่งจากผิวน้ำขึ้นได้ 1.8 ม. พอดีขึ้นสะพานปลา (กระโดดปกติขึ้นไม่ถึง)
  plunge: -6.5, // ตกเร็วกว่านี้แล้วโดนน้ำ = จมลงไปก่อน
};
const HEAD_ROOM = 2; // เว้นใต้ท้องสะพานไม่ให้หัวทะลุไม้
const BED_STEP = 0.6; // ก้นน้ำสูงขึ้นทีละเท่านี้ว่ายข้ามได้เอง

export const deepAt = (x, z) => terrainY(x, z) < SWIM_Y - 0.02;
// เพดานของคนดำน้ำ: ปกติคือผิวน้ำ ใต้สะพานคือท้องไม้
export function diveCeil(x, z) {
  return Math.min(SWIM_Y, deckAt(x, z) - HEAD_ROOM > -Infinity ? deckAt(x, z) - HEAD_ROOM : SWIM_Y);
}
// ชนผนังใต้น้ำไหม · ช่องใต้สะพานที่เตี้ยเกินตัวก็นับเป็นผนัง
export function diveBlocked(x, z, y) {
  const bed = terrainY(x, z);
  return bed > y + BED_STEP || (diveCeil(x, z) < SWIM_Y && bed > diveCeil(x, z) - 0.1);
}

// กดลงค้างมาก่อนถึงน้ำ (วิ่งลงทะเล) ไม่นับเป็นดำ ต้องปล่อยแล้วกดใหม่
export function createDiveKey() {
  let armed = false;
  return (wet, held) => {
    if (!wet) armed = false;
    else if (!held) armed = true;
    return wet && armed && held;
  };
}

function dive(body, input, dt) {
  let want = SWIM_MOVE.drift;
  if (input.up && !input.down) want = SWIM_MOVE.rise;
  else if (input.down && !input.up) want = -SWIM_MOVE.sink;
  const vy = body.vy + (want - body.vy) * (1 - Math.exp(-dt * SWIM_MOVE.ease));
  const bed = terrainY(body.x, body.z);
  const top = diveCeil(body.x, body.z);
  const y = body.y + vy * dt;
  if (y >= top && top === SWIM_Y) return { swim: deepAt(body.x, body.z) ? 'surface' : null, y: Math.max(top, bed), vy: 0 };
  if (y >= top) return { swim: 'dive', y: top, vy: 0 };
  if (bed >= SWIM_Y) return { swim: null, y: bed, vy: 0 }; // ว่ายจนถึงที่ตื้น = ยืนได้แล้ว
  if (y <= bed + 0.05) return { swim: 'dive', y: bed + 0.05, vy: Math.max(0, vy) };
  return { swim: 'dive', y, vy };
}

// หนึ่งเฟรมในน้ำ · body = {x,y,z,vy,swim} · คืนสถานะใหม่ หรือ null ถ้าไม่ใช่เรื่องของน้ำ (ให้แรงโน้มถ่วงปกติทำต่อ)
export function swimStep(body, input, dt) {
  if (body.swim === 'dive') return dive(body, input, dt);
  if (!deepAt(body.x, body.z) || deckAt(body.x, body.z) > -Infinity) return null;
  const landing = body.y + body.vy * dt <= SWIM_Y;
  if (!landing) return null;
  if (body.vy < SWIM_MOVE.plunge) return dive({ ...body, y: SWIM_Y - 0.05, vy: body.vy * 0.45 }, input, dt);
  if (input.down) return dive({ ...body, y: SWIM_Y - 0.12, vy: -1.4 }, input, dt);
  return { swim: 'surface', y: SWIM_Y, vy: 0 };
}

// ---------- ปุ่มและคำใบ้ ----------
const PAD = 'position:absolute;right:16px;bottom:18%;z-index:5;display:none;flex-direction:column;gap:10px';
const BUTTON = 'touch-action:none;user-select:none;-webkit-user-select:none;min-width:64px;min-height:58px;border-radius:30px;'
  + 'border:2px solid #9fe9ef;background:rgb(7 40 58 / .88);color:#fff;font:bold 15px var(--font-ui)';
const TIP = 'position:absolute;left:50%;bottom:14%;transform:translateX(-50%);z-index:4;display:none;padding:7px 14px;max-width:calc(100% - 180px);'
  + 'border-radius:999px;background:rgb(7 40 58 / .85);color:#eafcff;font:600 13px/1.5 var(--font-ui);pointer-events:none;text-align:center';

export function createSwimHud(container, { onLeap, touch }) {
  const pad = document.createElement('div');
  const tip = document.createElement('div');
  pad.style.cssText = PAD;
  tip.style.cssText = TIP;
  pad.innerHTML = '<button type="button">ขึ้น</button><button type="button">ดำ</button>';
  const [upButton, downButton] = pad.children;
  const held = { up: false, down: false };
  let state = null;
  for (const [button, key] of [[upButton, 'up'], [downButton, 'down']]) {
    button.style.cssText = BUTTON;
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      if (key === 'up' && state === 'surface') onLeap();
      held[key] = true;
    };
    button.onlostpointercapture = () => { held[key] = false; };
    button.oncontextmenu = (e) => e.preventDefault(); // กดค้างบนมือถือไม่ให้เมนูเด้ง
  }
  container.append(pad, tip);
  const text = {
    surface: ['Shift ดำน้ำ · Space พุ่งขึ้นจากน้ำ', 'กด ดำ ค้างเพื่อดำน้ำ · กด ขึ้น เพื่อพุ่งขึ้นจากน้ำ'],
    dive: ['Shift ดำลึกลง · Space ขึ้นผิวน้ำ', 'กดค้าง: ดำ ลึกลง · ขึ้น กลับผิวน้ำ'],
  };
  return {
    held,
    show(next) {
      if (next === state) return;
      state = next;
      const coarse = touch();
      pad.style.display = next && coarse ? 'flex' : 'none';
      tip.style.display = next ? 'block' : 'none';
      if (!next) held.up = held.down = false;
      else tip.textContent = text[next][coarse ? 1 : 0];
      upButton.textContent = next === 'surface' ? 'พุ่งขึ้น' : 'ขึ้น';
    },
  };
}
