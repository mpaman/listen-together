// ถ่ายภาพสกิลจากเวทีเดียวกับหน้าเลือกสกิล: skill.html?jobs=riftwave:0.5,0.9;daybreak:1.2&w=380&h=280
// เวลาเป็นวินาทีนับจากเริ่มบทสาธิต (กดท่าที่ 0.25) · หนึ่งท่าต่อแถว
// ท่า~ท่า = คู่ใช้ไม้ตายสวนพร้อมกัน (ดูแมพแบ่งครึ่ง) เช่น bloodmoon~inkworld:1.5,3
// ต่อท้ายท่าด้วย @yaw,pitch,dist,y,z = เปลี่ยนมุมกล้อง (ถ่ายรูปสกิล)
import { SKILLS } from '/arena-rules.js';
import { createSkillStage } from '/skill-preview/stage.js';

const q = new URLSearchParams(location.search);
const [w, h] = [Number(q.get('w') ?? 380), Number(q.get('h') ?? 280)];
const jobs = (q.get('jobs') ?? 'riftwave:0.6').split(';').map((j) => {
  const [shot, view] = j.split('@');
  const [name, times] = shot.split(':');
  const [key, foe] = name.split('~');
  const [yaw, pitch, dist, y, z] = view?.split(',').map(Number) ?? [];
  return { key, foe, times: times.split(',').map(Number), cam: view && { yaw, pitch, dist, y, z } };
});
try {
  const canvas = document.createElement('canvas');
  const stage = createSkillStage(canvas);
  stage.resize(w, h, 1);
  const sheet = document.createElement('canvas');
  sheet.width = w * Math.max(...jobs.map((j) => j.times.length));
  sheet.height = h * jobs.length;
  document.body.append(sheet);
  const ctx = sheet.getContext('2d');
  ctx.font = '13px sans-serif';
  const calls = [];
  for (const [row, { key, foe, times, cam }] of jobs.entries()) {
    await stage.load(key);
    if (foe) {
      stage.vfx.warmRealms([foe]);
      stage.seek(0.5);
      const [a, b] = stage.actors;
      const s = SKILLS[foe];
      stage.vfx.skill(b, foe, s, Math.PI, { ms: s.windup, at: { x: a.pos.x, z: a.pos.z }, reach: s.reach });
    }
    let peak = 0;
    for (const [col, t] of times.entries()) {
      stage.seek(t);
      if (cam) stage.look(cam);
      stage.draw();
      peak = Math.max(peak, stage.renderer.info.render.calls);
      ctx.drawImage(canvas, col * w, row * h, w, h);
      if (q.has('plain')) continue; // รูปสกิล ไม่ใส่ชื่อทับ
      ctx.fillStyle = '#fff';
      ctx.fillText(`${key} ${t}`, col * w + 6, row * h + 16);
    }
    calls.push(`${key} ${stage.length.toFixed(2)}s ${peak}`);
  }
  document.body.dataset.calls = calls.join(' | ');
  document.body.dataset.shot = sheet.toDataURL('image/jpeg', 0.86);
} catch (err) {
  document.body.dataset.error = err.stack ?? String(err);
}
