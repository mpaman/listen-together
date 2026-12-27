// หน้าโปรไฟล์: แท็บตัวละคร (character-editor.js) และแท็บชื่อกับรูป (สัตว์ในเว็บ + สีพื้น หรือรูปที่อัปโหลดเอง)
// ทุกอย่างเป็นแบบร่างจนกว่าจะกดบันทึก ปิดไปเฉยๆ = เหมือนเดิม
import { ANIMALS, AVATAR_BG, animalSvgAt, isPhoto, lookOf } from './animal-avatar.js';
import { avatar, paintFace } from './ui.js';

const $ = id => document.getElementById(id);
const GUEST_NOTE = 'จำชุดไว้ในเครื่องนี้ ล็อกอินแล้วใช้ได้ทุกเครื่อง';
const PHOTO_SIZE = 160; // รูปใหญ่สุดบนจอ 92px เผื่อจอคมชัดสูง
const PHOTO_LIMIT = 24_000; // ต้องไม่เกิน MAX_PHOTO ใน server/face.js

// ตัดกลางเป็นสี่เหลี่ยมจัตุรัส ย่อ แล้วแปลงเป็น JPEG ในเครื่อง ไฟล์ต้นฉบับไม่ถูกส่งออกไปไหน
async function shrink(file) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // JPEG ไม่มีพื้นโปร่งใส ไม่เทพื้นไว้จะกลายเป็นสีดำ
  ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  image.close();
  for (const quality of [0.86, 0.7, 0.5, 0.3]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= PHOTO_LIMIT) return url;
  }
  throw new Error('ย่อรูปแล้วยังใหญ่เกินไป');
}

// current() คืน { name, face, look } · save(ค่าเดียวกัน) คืน true เมื่อบันทึกสำเร็จ
// guest = ไม่ได้ล็อกอิน เหลือแค่แต่งตัวละคร
export function createProfileSheet({ current, save, stats = () => [], guest = false, onToggle = () => {} }) {
  const dialog = $('profile');
  let character = null;
  // ตัวแต่งตัวละครลากโมเดล 3D มาด้วย (หลายร้อย KB) โหลดเมื่อเปิดหน้านี้ครั้งแรกเท่านั้น
  async function loadCharacter() {
    const { createCharacterEditor } = await import('./character-editor.js');
    character ??= createCharacterEditor();
    character.open(current().look);
    if (dialog.open && !$('pane-character').hidden) character.show();
  }
  const tabs = [...$('profile-tabs').children];
  let face = null;
  let pick = { animal: 0, color: 0 };

  function choice(label, group, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.onclick = () => {
      pick = { ...pick, [group]: index };
      face = `a:${pick.animal}:${pick.color}`;
      paint();
    };
    return button;
  }

  const animals = ANIMALS.map(({ name }, index) => {
    const button = choice(name, 'animal', index);
    button.innerHTML = animalSvgAt(index); // markup คงที่จาก animal-avatar.js
    return button;
  });
  const colors = AVATAR_BG.map((color, index) => {
    const button = choice(`สีพื้น ${index + 1}`, 'color', index);
    button.style.background = color;
    return button;
  });
  $('profile-animals').append(...animals);
  $('profile-colors').append(...colors);

  function paint() {
    const photo = isPhoto(face);
    const node = avatar('');
    delete node.dataset.name; // เป็นแบบร่าง ห้ามถูกทาสีใหม่ตามรายชื่อในห้อง
    paintFace(node, photo ? { photo: face } : pick);
    $('profile-preview').replaceChildren(node);
    animals.forEach((button, index) => button.setAttribute('aria-pressed', String(!photo && index === pick.animal)));
    colors.forEach((button, index) => button.setAttribute('aria-pressed', String(!photo && index === pick.color)));
  }

  function showPane(pane) {
    for (const button of tabs) {
      const on = button.dataset.pane === pane;
      button.setAttribute('aria-pressed', String(on));
      $(`pane-${button.dataset.pane}`).hidden = !on;
    }
    if (pane === 'character') character?.show();
    else character?.hide();
  }

  function open() {
    const now = current();
    const look = lookOf(now.name);
    face = now.face;
    pick = { animal: look.animal, color: look.color };
    $('profile-name').value = now.name;
    $('profile-note').textContent = guest ? GUEST_NOTE : '';
    paint();
    $('profile-stats').replaceChildren(...stats().map(([label, count]) => {
      const box = document.createElement('div');
      const [term, number] = [document.createElement('dt'), document.createElement('dd')];
      term.textContent = label;
      number.textContent = count.toLocaleString();
      box.append(number, term);
      return box;
    }));
    if (character) character.open(now.look);
    else loadCharacter().catch(() => { $('profile-note').textContent = 'โหลดตัวละครไม่ได้ ปิดแล้วลองเปิดใหม่'; });
    dialog.showModal();
    showPane(guest ? 'character' : 'identity'); // คนไม่ล็อกอินมีแค่ตัวละครให้แต่ง
    onToggle(true);
  }

  if (guest) {
    $('profile-title').textContent = 'ตัวละครของฉัน';
    $('profile-tabs').hidden = true;
  }
  for (const button of tabs) button.onclick = () => showPane(button.dataset.pane);
  dialog.onclose = () => {
    character?.hide();
    onToggle(false);
  };
  $('profile-close').onclick = () => dialog.close();
  $('profile-upload').onclick = () => $('profile-file').click();
  $('profile-file').onchange = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      face = await shrink(file);
      $('profile-note').textContent = '';
      paint();
    } catch {
      $('profile-note').textContent = 'เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG';
    }
  };
  $('profile-form').onsubmit = async event => {
    event.preventDefault();
    const name = $('profile-name').value.trim();
    if (!name && !guest) {
      showPane('identity');
      $('profile-note').textContent = 'ตั้งชื่อก่อนบันทึก';
      $('profile-name').focus();
      return;
    }
    $('profile-save').disabled = true;
    $('profile-note').textContent = 'กำลังบันทึก…';
    const saved = await save({ name, face, look: character?.look() ?? current().look });
    $('profile-save').disabled = false;
    $('profile-note').textContent = saved ? '' : 'บันทึกไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง';
    if (saved) dialog.close();
  };
  return { open };
}
