// แท็บ "ตัวละคร" ในหน้าโปรไฟล์: เลือกทีละหมวด แตะแล้วตัวละครเปลี่ยนทันที
// เป็นแบบร่างจนกว่าจะกดบันทึก เพื่อนในห้องยังไม่เห็น
import { randomLook } from './lounge-avatar.js';
import { createCharacterStage } from './character-stage.js';
import { capeHidden, LOOK_OPTIONS } from './look-options.js';

const $ = id => document.getElementById(id);

export function createCharacterEditor() {
  const tabs = $('char-tabs');
  const choices = $('char-choices');
  let look = null;
  let part = LOOK_OPTIONS[0];
  let stage = null;
  let failed = false;

  // เปิดครั้งแรกค่อยสร้าง · เครื่องที่ใช้ 3D ไม่ได้ยังเลือกชุดจากปุ่มได้
  function ready() {
    if (stage || failed) return stage;
    try {
      stage = createCharacterStage($('char-canvas'), { onTurn: () => { $('char-hint').hidden = true; } });
    } catch (error) {
      console.warn('[character]', error);
      failed = true;
      $('char-hint').textContent = 'เครื่องนี้แสดงตัวละคร 3D ไม่ได้ แต่ยังเลือกชุดได้';
    }
    return stage;
  }

  function wear(next) {
    look = next;
    stage?.setLook(look);
    paint();
  }

  const tabButtons = LOOK_OPTIONS.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.onclick = () => {
      part = option;
      build();
      stage?.show(Boolean(part.back));
    };
    return button;
  });
  tabs.append(...tabButtons);

  function choice(name, index) {
    const button = document.createElement('button');
    button.type = 'button';
    if (part.swatch) {
      const color = part.swatch(index);
      button.title = name;
      button.setAttribute('aria-label', name);
      if (color) button.style.background = color;
      else button.classList.add('is-original');
    } else button.textContent = name;
    button.onclick = () => wear({ ...look, [part.key]: index });
    return button;
  }

  function build() {
    choices.setAttribute('aria-label', part.label);
    choices.classList.toggle('is-colors', Boolean(part.swatch));
    choices.replaceChildren(...part.names.map(choice));
    paint();
  }

  function paint() {
    tabButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(LOOK_OPTIONS[index] === part)));
    [...choices.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === (look[part.key] ?? 0))));
    $('char-note').textContent = part.key === 'outfit' && capeHidden(look) ? 'มีของบนหลังอยู่ เลือก "ไม่มี" ในหมวดหลังก่อน ถึงจะเห็นผ้าคลุม' : '';
  }

  $('char-random').onclick = () => wear(randomLook());

  return {
    open(current) {
      look = { ...current };
      part = LOOK_OPTIONS[0];
      build();
    },
    // เรียกหลังแท็บแสดงแล้ว ไม่งั้นวัดขนาดกรอบไม่ได้
    show: () => ready()?.start(look),
    hide: () => stage?.stop(),
    look: () => look,
  };
}
