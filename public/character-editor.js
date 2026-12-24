// แท็บ "ตัวละคร" ในหน้าโปรไฟล์: เลือกทีละหมวด แตะแล้วตัวละครเปลี่ยนทันที
// เป็นแบบร่างจนกว่าจะกดบันทึก เพื่อนในห้องยังไม่เห็น
import { createCharacterStage } from './character-stage.js';
import { chosen, EDITOR_OPTIONS, pick } from './look-options.js';
import { cleanLook, randomLook } from './people-catalog.js';

const $ = id => document.getElementById(id);

export function createCharacterEditor() {
  const tabs = $('char-tabs');
  const choices = $('char-choices');
  const palette = $('char-colors');
  const section = $('char-palette');
  const caption = $('char-color-label');
  let look = null;
  let part = EDITOR_OPTIONS[0];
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

  const tabButtons = EDITOR_OPTIONS.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.onclick = () => {
      part = option;
      build();
      stage?.show(Boolean(part.showBack));
    };
    return button;
  });
  tabs.append(...tabButtons);

  // ปุ่มสีไม่มีข้อความ จึงต้องมีชื่อให้โปรแกรมอ่านหน้าจอและตอนชี้เมาส์
  function choiceButton(option, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    const name = option.names[index];
    if (option.swatches) {
      const hex = option.swatches[index];
      if (hex) button.style.backgroundColor = hex;
      else button.classList.add('is-original');
      button.title = name;
      button.setAttribute('aria-label', name);
    } else button.textContent = name;
    button.onclick = () => wear(pick(look, option.key, index));
    return button;
  }
  function choiceList(option) {
    return option.names.flatMap((_, index) => {
      const button = choiceButton(option, index);
      const group = option.groups?.[index];
      if (!group || group === option.groups[index - 1]) return [button];
      const heading = document.createElement('p');
      heading.className = 'char-group';
      heading.textContent = group;
      return [heading, button];
    });
  }

  function build() {
    choices.setAttribute('aria-label', part.label);
    choices.classList.toggle('is-colors', Boolean(part.swatches));
    choices.replaceChildren(...choiceList(part));
    palette.replaceChildren(...(part.color ? choiceList(part.color) : []));
    paint();
  }

  const mark = (box, index) => box.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.index) === index)));
  function paint() {
    const style = chosen(look, part.key);
    tabButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(EDITOR_OPTIONS[index] === part)));
    mark(choices, style);
    // หมวดที่เป็นสีล้วนใช้บรรทัดเดียวกันบอกชื่อสีที่เลือกอยู่
    const colors = part.swatches ? part : part.color;
    const hidden = !colors || (part.color && style === part.hideColorAt);
    section.hidden = Boolean(hidden);
    if (!hidden) caption.textContent = `${colors.label} · ${colors.names[chosen(look, colors.key)]}`;
    if (part.color) mark(palette, chosen(look, part.color.key));
    $('char-gear-note').hidden = part.key !== 'wing';
  }

  $('char-random').onclick = () => wear({ ...randomLook(), wing: look.wing, wingColor: look.wingColor, mood: look.mood, glasses: look.glasses });

  return {
    open(current) {
      look = cleanLook(current); // บัญชีเก่ายังเก็บตัวละครรุ่นก่อนอยู่
      part = EDITOR_OPTIONS[0];
      build();
    },
    // เรียกหลังแท็บแสดงแล้ว ไม่งั้นวัดขนาดกรอบไม่ได้
    show: () => ready()?.start(look),
    hide: () => stage?.stop(),
    look: () => look,
  };
}
