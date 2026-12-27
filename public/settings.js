// หน้าตั้งค่า: ของที่นาน ๆ ใช้ที (ภาษา ธีม สี ความโปร่ง ไฟล์คลัง ออกจากระบบ)
// เลือกแล้วเห็นตัวอย่างบนหน้าจริงทันที แต่เก็บเมื่อกดบันทึกเท่านั้น ปิดไปเฉย ๆ = กลับเป็นเดิม (Man 2026-12-27)
import { createColorWheel } from './color-wheel.js';

const $ = (id) => document.getElementById(id);
const THEME_COLOR = { light: '#b0341d', dark: '#ff8468' }; // สีเน้นเดิมของธีม ใช้ตั้งต้นวงล้อ

export function createSettings({ look, theme, language, backup, restore, onSaved }) {
  const dialog = $('settings');
  const changed = () => { $('settings-save').disabled = false; };
  const wheel = createColorWheel({
    onPick(accent) {
      look.tryAccent(accent);
      $('accent-reset').hidden = false;
      changed();
    },
  });

  function paint() {
    const accent = look.accent();
    wheel.show(accent ?? { hex: THEME_COLOR[document.documentElement.dataset.theme], alpha: 100 });
    $('accent-reset').hidden = !accent;
    $('glass').value = String(look.glass());
    $('glass-out').textContent = `${look.glass()}%`;
  }

  $('glass').addEventListener('input', () => {
    look.tryGlass(Number($('glass').value));
    $('glass-out').textContent = `${$('glass').value}%`;
    changed();
  });
  $('accent-reset').addEventListener('click', () => {
    look.tryAccent(null);
    paint();
    changed();
    $('wheel').focus();
  });
  for (const button of $('theme-modes').children) {
    button.addEventListener('click', () => {
      theme.preview(button.dataset.mode);
      paint();
      changed();
    });
  }
  for (const button of $('lang-modes').children) {
    button.addEventListener('click', () => {
      language.preview(button.dataset.lang);
      changed();
    });
  }
  $('settings-save').addEventListener('click', () => {
    look.save();
    language.save();
    theme.save();
    dialog.close();
    onSaved();
  });
  for (const id of ['settings-close', 'settings-cancel']) $(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close()); // แตะนอกแผ่น
  // ปิดทางไหนก็อ่านค่าที่เก็บไว้กลับมา บันทึกแล้วจะได้ค่าเดียวกับที่เห็นอยู่
  dialog.addEventListener('close', () => {
    look.reload();
    theme.reload();
    language.reload();
  });
  $('profile-backup').addEventListener('click', backup);
  $('profile-restore').addEventListener('click', restore);

  function open() {
    paint();
    $('settings-save').disabled = true;
    $('settings-files').open = false;
    dialog.showModal();
  }
  for (const id of ['settings-open', 'profile-settings']) {
    $(id).addEventListener('click', () => {
      if ($('profile').open) $('profile').close();
      open();
    });
  }
  return { isOpen: () => dialog.open };
}
