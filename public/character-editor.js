import { chosenColor, chosenGear, pickGear } from './gear-slots.js';
// แท็บ "ตัวละคร" ในหน้าโปรไฟล์: เลือกทีละหมวด แตะแล้วตัวละครเปลี่ยนทันที
// เป็นแบบร่างจนกว่าจะกดบันทึก เพื่อนในห้องยังไม่เห็น
import { randomLook } from './lounge-avatar.js';
import { createCharacterStage } from './character-stage.js';
import { COLOR_NAMES, colorPreview, colorTitle, EDITOR_OPTIONS as LOOK_OPTIONS } from './look-options.js';

const $ = id => document.getElementById(id);

export function createCharacterEditor() {
  const tabs = $('char-tabs');
  const choices = $('char-choices');
  const palette = $('char-colors');
  const section = $('char-palette');
  const caption = $('char-color-label');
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
    button.textContent = option.tab ?? option.label;
    button.setAttribute('aria-label', option.label);
    button.onclick = () => {
      part = option;
      build();
      stage?.show(Boolean(part.showBack));
    };
    return button;
  });
  tabs.append(...tabButtons);

  function choice(name, index, swatch = false) {
    const button = document.createElement('button');
    button.type = 'button';
    if (swatch) {
      if (!index) button.classList.add('is-original');
    } else button.textContent = name;
    button.onclick = () => wear(pickGear(look, swatch ? part.color : part.key, index));
    return button;
  }

  function build() {
    choices.setAttribute('aria-label', part.label);
    choices.replaceChildren(...part.names.map((name, index) => choice(name, index)));
    palette.replaceChildren(...(part.color ? COLOR_NAMES.map((name, index) => choice(name, index, true)) : []));
    paint();
  }

  function paint() {
    const style = chosenGear(look, part.key);
    const color = chosenColor(look, part.color);
    tabButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(LOOK_OPTIONS[index] === part)));
    [...choices.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === style)));
    section.hidden = !part.color || style === part.hideColorAt;
    caption.textContent = part.color ? 'สี' + part.label + ' · ' + (colorTitle(part, look, color) ?? 'สีแยกตามชิ้น') : '';
    $('char-gear-note').hidden = part.key !== 'wing';
    [...palette.children].forEach((button, index) => {
      const name = colorTitle(part, look, index);
      button.title = name;
      button.setAttribute('aria-label', name);
      button.setAttribute('aria-pressed', String(index === color));
      button.style.backgroundImage = colorPreview(part, look, index) ?? ''; // โครงสีเปลี่ยนตามอาชีพของชิ้นที่ใส่อยู่
    });
  }

  $('char-random').onclick = () => wear({ ...randomLook(), hat: 0, back: 0, wing: look.wing, wingColor: look.wingColor, mood: look.mood, glasses: look.glasses });

  return {
    open(current) {
      look = { ...current, hat: 0, back: 0 };
      part = LOOK_OPTIONS[0];
      build();
    },
    // เรียกหลังแท็บแสดงแล้ว ไม่งั้นวัดขนาดกรอบไม่ได้
    show: () => ready()?.start(look),
    hide: () => stage?.stop(),
    look: () => look,
  };
}
