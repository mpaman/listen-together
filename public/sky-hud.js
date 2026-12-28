import { skySound } from './sky-chime.js';
import { islands, SAVES } from './sky-land.js';

const SECTORS = ['ลานหัดบิน', 'สะพานลูกตุ้ม', 'แผ่นเสียงลอยฟ้า', 'หุบเขาสายลม', 'หอระฆัง', 'บันไดจังหวะ', 'โรงตีปีก', 'ด่านทดสอบ', 'บันไดดาวเหนือ', 'เกลียวขนนก', 'วงแหวนเร่งลม', 'ยอดหอนาฬิกา'];
const pad = n => String(n).padStart(2, '0');
export function clockText(ms) {
  return pad(Math.floor(ms/60000)) + ':' + pad(Math.floor(ms/1000)%60) + '.' + pad(Math.floor(ms/10)%100);
}

export function createSkyHud(container) {
  const root = document.createElement('div');
  root.className = 'sky-race';
  root.innerHTML = `
    <div class="sky-track">
      <div class="sky-row"><small></small><strong></strong><time></time></div>
      <div class="sky-rail"><div></div></div>
      <div class="sky-clue"></div>
    </div>
    <div class="sky-stamina">
      <div class="sky-row"><strong>แดช</strong><small></small><i></i><i></i></div>
      <div class="sky-energy" role="meter" aria-label="พลังแดช" aria-valuemin="0" aria-valuemax="100"><div></div></div>
      <div class="sky-keys">Shift ค้างเพื่อแดช · Space กระโดดซ้ำ</div>
    </div>
    <section class="sky-result" hidden role="status">
      <img src="/img/sky-laurel.svg" alt=""><div><strong></strong><p></p><small></small></div>
    </section>`;
  container.append(root);
  const soundButton = container.querySelector('#sky-sound');
  const sound = soundButton && skySound(soundButton);
  const get = s => root.querySelector(s);
  const rail = get('.sky-rail'), fill = get('.sky-rail div');
  const number = get('.sky-track small'), name = get('.sky-track strong'), clock = get('time'), cue = get('.sky-clue');
  const energy = get('.sky-energy'), bar = get('.sky-energy div'), meter = get('.sky-stamina small');
  const result = get('.sky-result'), title = get('.sky-result strong'), summary = get('.sky-result p'), gift = get('.sky-result small');
  for (const mark of SAVES.slice(1)) {
    const tick = document.createElement('i');
    tick.style.left = mark / (islands.length-1) * 100 + '%';
    rail.append(tick);
  }
  let last = -1;
  function paint(trial, stride, hint, best) {
    const { index, elapsed } = trial;
    if (index !== last) {
      name.textContent = SECTORS[SAVES.findLastIndex(n => n <= index)] + ' · ' + Math.round(islands[index].y) + ' ม.';
      number.textContent = pad(index+1) + ' / ' + islands.length;
      fill.style.transform = 'scaleX(' + index/(islands.length-1) + ')';
      for (const [i, mark] of SAVES.slice(1).entries()) rail.children[i+1].classList.toggle('reached', mark <= index);
      last = index;
    }
    clock.textContent = clockText(elapsed);
    clock.title = best ? 'ดีที่สุด ' + clockText(best) : '';
    cue.textContent = hint;
    root.dataset.jumps = stride.jumps;
    root.classList.toggle('boosting', stride.dash);
    root.classList.toggle('depleted', stride.empty);
    const percent = Math.round(100*stride.energy);
    energy.setAttribute('aria-valuenow', percent);
    bar.style.transform = 'scaleX(' + stride.energy + ')';
    meter.textContent = stride.empty ? 'ผ่อนแล้วเร่งใหม่' : percent + '%';
  }
  function finish(elapsed, fastest) {
    sound?.();
    root.classList.add('finished');
    result.hidden = false;
    title.textContent = 'พิชิตยอดดาวเหนือ';
    summary.textContent = clockText(elapsed) + (fastest ? '  ·  สถิติใหม่' : '  ·  ถึงยอดแล้ว');
    reward('pending');
  }
  function reward(status) {
    result.dataset.status = status;
    gift.textContent = {
      preview:'ตัวอย่างกรอบปีกดาวเหนือ', pending:'รอยืนยันผลจากห้อง', unlocked:'ได้รับกรอบโปรไฟล์ปีกดาวเหนือ',
      repeat:'ครองกรอบปีกดาวเหนือแล้ว', failed:'ยังยืนยันไม่ได้ ลองใหม่อีกครั้ง',
    }[status];
  }
  function reset() {
    result.hidden = true;
    root.classList.remove('finished');
    last = -1;
  }
  return { paint, finish, reset, reward };
}
