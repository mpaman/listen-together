// วางในหน้าเว็บที่เปิดด้วย ?debug=1 แล้วเรียก roomSheet([...]) · ถ่ายคนหลายจุดเป็นแผ่นเดียว
// ใช้ตรวจท่ากับที่นั่งจริงโดยไม่ต้องเดินไปทีละจุด
window.roomSheet = async (shots, { cols = 4, w = 320, h = 260, day = true } = {}) => {
  const L = window.__lounge, { looks } = window.roomSheet;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (day) L.debugSky({ now: new Date('2026-12-25T10:30:00+07:00').getTime(), weather: { code: 1, cloud: 10, wind: 5, temp: 29 } });
  shots.forEach((s, i) => {
    L.add({ id: `t${i}`, name: '', look: s.look ?? looks[i % looks.length], pose: { x: 0, z: 0, ry: 0, ...s.pose }, held: s.held ?? null });
    L.pose({ id: `t${i}`, x: 0, z: 0, ry: 0, ...s.pose });
  });
  await wait(1500);
  L.debugFrames(120);
  const { camera, renderer, render } = L.debugScene();
  const out = document.createElement('canvas');
  out.width = cols * w; out.height = Math.ceil(shots.length / cols) * h;
  const g = out.getContext('2d'), eye = camera.clone(), gl = renderer.domElement, notes = [];
  for (const [i, s] of shots.entries()) {
    if (s.play) { L.remoteGesture(`t${i}`, s.play); L.debugFrames(s.frames ?? 24); }
    const av = L.debugAv(`t${i}`), hips = av.root.getObjectByName('hips');
    av.root.updateMatrixWorld(true);
    const at = hips.getWorldPosition(eye.position.clone()), a = av.root.rotation.y + (s.yaw ?? 40) * Math.PI / 180, d = s.d ?? 3.2;
    const old = [camera.position.clone(), camera.quaternion.clone()];
    camera.position.set(at.x + Math.sin(a) * d, at.y + (s.up ?? .9), at.z + Math.cos(a) * d);
    camera.lookAt(at.x, at.y + .25, at.z);
    camera.updateMatrixWorld();
    render();
    const k = Math.min(gl.width / w, gl.height / h);
    g.drawImage(gl, (gl.width - w * k) / 2, (gl.height - h * k) / 2, w * k, h * k, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(s.name ?? i, (i % cols) * w + 6, Math.floor(i / cols) * h + 16);
    camera.position.copy(old[0]); camera.quaternion.copy(old[1]);
    notes.push([s.name ?? i, +at.y.toFixed(2)]);
  }
  shots.forEach((_, i) => L.remove(`t${i}`));
  document.getElementById('room-sheet')?.remove();
  out.id = 'room-sheet';
  out.style.cssText = 'position:fixed;inset:0;margin:auto;z-index:99999;max-width:100vw;max-height:100vh';
  document.body.append(out);
  return notes;
};
window.roomSheet.looks = Array.from({ length: 12 }, (_, i) => ({ v: 2, sex: i % 2, fit: (i * 5) % 12, hair: (i * 3) % 8, hairColor: i % 10, skin: i % 6, mood: 0, glasses: i % 6 }));
// ถ่ายตัวเราตอนประลอง · moves = [[ชื่อ, 'swing'|'charge'|'skill'|'guard', คีย์, จังหวะ, เฟรม], ...]
window.duelSheet = async (moves, { cols = 4, w = 256, h = 256, d = 3.4, yaw = 35 } = {}) => {
  const L = window.__lounge, { camera, renderer, render } = L.debugScene(), gl = renderer.domElement;
  const out = document.createElement('canvas');
  out.width = cols * w; out.height = Math.ceil(moves.length / cols) * h;
  const g = out.getContext('2d');
  for (const [i, [name, what, key, step = 0, frames = 14]] of moves.entries()) {
    L.debugFrames(50);
    const av = L.debugAv();
    if (what === 'guard') av.setGuard(true);
    else if (what === 'play') av.play(key);
    else if (what !== 'idle') L.debugPlay(what, key, step);
    L.debugFrames(frames);
    const at = av.root.position, a = av.root.rotation.y + yaw * Math.PI / 180;
    camera.position.set(at.x + Math.sin(a) * d, at.y + 1.6, at.z + Math.cos(a) * d);
    camera.lookAt(at.x, at.y + .75, at.z);
    camera.updateMatrixWorld();
    render();
    const k = Math.min(gl.width / w, gl.height / h);
    g.drawImage(gl, (gl.width - w * k) / 2, (gl.height - h * k) / 2, w * k, h * k, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(name, (i % cols) * w + 6, Math.floor(i / cols) * h + 16);
    if (what === 'guard') av.setGuard(false);
  }
  document.getElementById('room-sheet')?.remove();
  out.id = 'room-sheet';
  out.style.cssText = 'position:fixed;inset:0;margin:auto;z-index:99999;max-width:100vw;max-height:100vh';
  document.body.append(out);
  return L.debugDuel().phase;
};
// เข้าลานกับหุ่นซ้อมด้วยอาชีพนั้น (ลำดับการ์ดในเมนูประลอง)
window.enterDuel = async (card) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.trim() === 'ประลอง');
  if (open && !document.querySelector('[data-duel="dummy"]').offsetParent) open.click();
  await wait(500);
  [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.includes(card) && b.textContent.includes('Q')).click();
  document.querySelector('[data-duel="dummy"]').click();
  await wait(1500);
  window.__lounge.debugFrames(240);
  return window.__lounge.debugDuel();
};
// ถ่ายตัวเราระหว่างกดปุ่มจริง · steps = [[ชื่อ, ['KeyW', ...], เฟรม, yaw, ก่อนกด()], ...]
window.keySheet = async (steps, { cols = 4, w = 256, h = 256, d = 3.4, up = 1.2 } = {}) => {
  const L = window.__lounge, { camera, renderer, render } = L.debugScene(), gl = renderer.domElement, notes = [];
  const out = document.createElement('canvas');
  out.width = cols * w; out.height = Math.ceil(steps.length / cols) * h;
  const g = out.getContext('2d'), send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: { Space: ' ', ShiftLeft: 'Shift' }[code] ?? code.replace('Key', '').toLowerCase(), bubbles: true }));
  let held = [];
  for (const [i, [name, keys, frames = 40, yaw = 60, before]] of steps.entries()) {
    await before?.();
    held.filter((c) => !keys.includes(c)).forEach((c) => send('keyup', c));
    keys.filter((c) => !held.includes(c)).forEach((c) => send('keydown', c));
    held = keys;
    L.debugFrames(frames);
    const av = L.debugAv(), at = av.root.position, a = av.root.rotation.y + yaw * Math.PI / 180;
    camera.position.set(at.x + Math.sin(a) * d, at.y + up, at.z + Math.cos(a) * d);
    camera.lookAt(at.x, at.y + .75, at.z); camera.updateMatrixWorld(); render();
    const k = Math.min(gl.width / w, gl.height / h);
    g.drawImage(gl, (gl.width - w * k) / 2, (gl.height - h * k) / 2, w * k, h * k, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(name, (i % cols) * w + 6, Math.floor(i / cols) * h + 16);
    const me = L.debug().find((x) => x.me);
    notes.push([name, me.x, me.y, me.z]);
  }
  held.forEach((c) => send('keyup', c));
  document.getElementById('room-sheet')?.remove();
  out.id = 'room-sheet';
  out.style.cssText = 'position:fixed;inset:0;margin:auto;z-index:99999;max-width:100vw;max-height:100vh';
  document.body.append(out);
  return notes;
};
