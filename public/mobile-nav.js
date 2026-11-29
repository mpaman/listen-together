// มือถือ: แท็บล่าง (เพลง/คิว/แชท) + mini-player ที่โผล่ตอนเลื่อนการ์ดเพลงพ้นจอ
// เหตุผล: บนจอแคบการ์ดเพลงกินทั้งจอ ช่องค้น/คิว/แชทถูกดันลงไปจนหาไม่เจอ (ref: Figma "Musium", Spotify Jam)
// ไม่ได้ย้าย DOM ใดๆ แค่เลื่อนไปหาส่วนนั้น — ตัวเล่น YouTube ห้ามถูกย้าย/สร้างใหม่ ไม่งั้นเพลงสะดุด
const $ = (id) => document.getElementById(id);
const MOBILE_QUERY = '(max-width: 720px)';
const BAR_REFRESH_MS = 500; // แถบเวลาบน mini-player ไม่ต้องลื่นเท่าการ์ด ครึ่งวินาทีพอ

export function createMobileNav({ showTab }) {
  const mobile = window.matchMedia(MOBILE_QUERY);
  const card = document.querySelector('.player-card');
  const panel = document.querySelector('.panel');
  const mini = $('mini');
  const tabs = [...document.querySelectorAll('.tabbar [data-go]')];
  let cardVisible = true;
  let barTimer = 0;

  const smooth = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const setCurrent = (name) => {
    for (const tab of tabs) tab.toggleAttribute('aria-current', tab.dataset.go === name);
  };

  function go(name) {
    setCurrent(name);
    if (name === 'stage') {
      card.scrollIntoView({ behavior: smooth(), block: 'start' });
      return;
    }
    // ไม่ focus ช่องพิมพ์แชทเอง: บนมือถือคีย์บอร์ดจะเด้งบังครึ่งจอทั้งที่แค่อยากอ่าน
    showTab(name);
    panel.scrollIntoView({ behavior: smooth(), block: 'start' });
  }

  function syncBar() {
    $('mini-bar').style.setProperty('--pct', $('seek').style.getPropertyValue('--pct') || '0%');
  }

  function renderMini() {
    const show = mobile.matches && !cardVisible;
    mini.hidden = !show;
    clearInterval(barTimer);
    if (show) {
      syncBar();
      barTimer = setInterval(syncBar, BAR_REFRESH_MS);
    }
  }

  for (const tab of tabs) tab.addEventListener('click', () => go(tab.dataset.go));
  $('mini-open').addEventListener('click', () => go('stage'));
  // ใช้ปุ่มเล่นตัวจริง จะได้ผ่านกฎเดิมทั้งหมด (ล็อกตอนฟังตาม host ฯลฯ)
  $('mini-play').addEventListener('click', () => {
    if (!$('btn-play').disabled) $('btn-play').click();
  });

  // การ์ดพ้นจอ = โชว์ mini · ไฮไลต์แท็บตามส่วนที่อยู่บนจอ
  new IntersectionObserver(([entry]) => {
    cardVisible = entry.isIntersecting;
    renderMini();
    if (cardVisible) setCurrent('stage');
  }, { threshold: 0.15 }).observe(card);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) setCurrent($('tab-chat').getAttribute('aria-selected') === 'true' ? 'chat' : 'queue');
  }, { threshold: 0.4 }).observe(panel);

  mobile.addEventListener('change', renderMini);
  renderMini();
}
