// แท็บ "ตัวละคร" ในหน้าโปรไฟล์: เลือกทีละหมวด แตะแล้วตัวละครเปลี่ยนทันที
// เป็นแบบร่างจนกว่าจะกดบันทึก เพื่อนในห้องยังไม่เห็น
import { createCharacterStage } from './character-stage.js';
import { choiceImage, chosen, EDITOR_OPTIONS, pick } from './look-options.js';
import { cleanLook, randomLook } from './people-catalog.js';

const $ = id => document.getElementById(id);

const tabIcon = { fit: 'shirt', sex: 'users', hair: 'hair', skin: 'skin', mood: 'mood', glasses: 'glasses', wing: 'wing' };

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + id);
  svg.append(use);
  return svg;
}

function namedButton(name) {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = name;
  button.setAttribute('aria-label', name);
  return button;
}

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
    const button = namedButton(option.label);
    button.append(icon(tabIcon[option.key]));
    button.onclick = () => {
      part = option;
      build();
      stage?.show(Boolean(part.showBack));
    };
    return button;
  });
  tabs.append(...tabButtons);

  function thumbnail(button, option, index) {
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.onerror = () => { button.textContent = button.title; };
    image.src = choiceImage(option.key, index, look.sex);
    button.append(image, icon('check'));
    if (option.key === 'skin') button.style.setProperty('--tone', option.swatches[index]);
  }

  function choiceButton(option, index) {
    const button = namedButton(option.names[index]);
    button.dataset.index = index;
    if (option === part) thumbnail(button, option, index);
    else {
      const hex = option.swatches[index];
      if (hex) button.style.backgroundColor = hex;
      else button.classList.add('is-original');
    }
    button.onclick = () => wear(pick(look, option.key, index));
    return button;
  }

  // ชุดใหม่ต่อท้ายรายการเก่าเพื่อให้เลขชุดในบัญชีเดิมไม่เลื่อน จัดกลุ่มเฉพาะตอนวาด
  function choiceList(option) {
    const groups = new Map();
    option.names.forEach((_, index) => {
      const group = option.groups?.[index];
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(choiceButton(option, index));
    });
    return [...groups].flatMap(([group, buttons]) => {
      if (!group) return buttons;
      const heading = document.createElement('p');
      heading.className = 'char-group';
      heading.textContent = group;
      return [heading, ...buttons];
    });
  }

  function reveal() {
    const selected = choices.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    let first = selected;
    while (first.previousElementSibling && first.matches('button')) first = first.previousElementSibling;
    const bottom = selected.offsetTop + selected.offsetHeight;
    const target = bottom - first.offsetTop <= choices.clientHeight ? first.offsetTop - 3 : bottom - choices.clientHeight;
    choices.scrollTop = Math.max(0, target);
  }

  function build() {
    choices.setAttribute('aria-label', part.label);
    choices.dataset.part = part.key;
    choices.replaceChildren(...choiceList(part));
    choices.scrollTop = 0;
    palette.replaceChildren(...(part.color ? choiceList(part.color) : []));
    paint();
    reveal();
  }

  const mark = (box, index) => box.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.index) === index)));
  function paint() {
    const style = chosen(look, part.key);
    $('char-selection').textContent = part.label + ' · ' + part.names[style];
    tabButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(EDITOR_OPTIONS[index] === part)));
    mark(choices, style);
    const colors = part.color;
    const hidden = !colors || style === part.hideColorAt;
    section.hidden = hidden;
    if (!hidden) caption.textContent = `${colors.label} · ${colors.names[chosen(look, colors.key)]}`;
    if (part.color) mark(palette, chosen(look, part.color.key));
    $('char-gear-note').hidden = part.key !== 'wing';
  }

  $('char-random').onclick = () => {
    wear({ ...randomLook(), wing: look.wing, wingColor: look.wingColor, mood: look.mood, glasses: look.glasses });
    if (part.key === 'fit') build();
  };

  return {
    open(current) {
      look = cleanLook(current); // บัญชีเก่ายังเก็บตัวละครรุ่นก่อนอยู่
      part = EDITOR_OPTIONS[0];
      build();
    },
    // เรียกหลังแท็บแสดงแล้ว ไม่งั้นวัดขนาดกรอบไม่ได้
    show() {
      ready()?.start(look);
      stage?.show(Boolean(part.showBack));
      reveal();
    },
    hide: () => stage?.stop(),
    look: () => look,
  };
}
