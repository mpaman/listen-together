// กำแพงปกเพลงของหน้าเข้าเว็บ · เพลงไทยหลายแนวที่ระบบค้นของเว็บเจอจริง
import { coverOf } from './ui.js';

const COVERS = ['t1k1PISpmzY', 'tW2x51Kk0ng', '9KfeTAoA6uk', 'PCmpeFoPzwY', 'uPP2Y5JkB4o', 'fKQ-nKRXml8', '4TA5fBaw1v4', 'BpefC5CzI7c',
  'lEPdKm58xQc', '9Sxnj0Bx4Z0', 'j4GzcVvlJqQ', 'lFe5mHBgfTA', 'OOMeQ4RL0Bs', '8xc7wGjmoW0', 'j19cDw04jfM', '9GAYTFWrei4'];

export function drawWall(box) {
  box.replaceChildren(...COVERS.map((videoId) => {
    const img = document.createElement('img');
    Object.assign(img, { src: coverOf(videoId), alt: '', width: 320, height: 180, decoding: 'async' });
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }); // คลิปถูกลบ เหลือพื้นสีเดียวกัน
    return img;
  }));
}
