// ชื่อเพลงยาว: ปกติท้ายชื่อค่อย ๆ จางหาย · กดที่ชื่อถึงจะเลื่อนให้อ่านหนึ่งรอบ
// (Man 2026-12-18: เลื่อนเองแล้วดึงสายตาเกินไป · 2026-12-24: ใช้กับชื่อเพลงทุกที่)
const PX_PER_SEC = 45;
const REST_MS = 900; // พักหัวท้ายให้อ่านทัน
const LONG = 'is-long';

// ไปจนสุด พัก แล้วกลับที่เดิม · คืน null เมื่อชื่อพอดีช่องอยู่แล้ว
export function marqueePlan(extra) {
  if (extra <= 1) return null;
  const move = (extra / PX_PER_SEC) * 1000;
  const duration = REST_MS * 2 + move * 1.5;
  const shifted = `translateX(-${Math.ceil(extra)}px)`;
  return {
    duration,
    frames: [
      { transform: 'none', offset: 0 },
      { transform: 'none', offset: REST_MS / duration },
      { transform: shifted, offset: (REST_MS + move) / duration },
      { transform: shifted, offset: (REST_MS * 2 + move) / duration },
      { transform: 'none', offset: 1 },
    ],
  };
}

const hiddenPart = (node) => node.scrollWidth - node.clientWidth;

// วัดให้ครบทุกชื่อก่อนค่อยใส่ class ไม่งั้นรายการยาวทำให้เบราว์เซอร์คำนวณหน้าซ้ำทีละแถว
function mark(nodes) {
  const long = nodes.map((node) => hiddenPart(node) > 1);
  nodes.forEach((node, i) => {
    if (!node.classList.contains('is-running')) node.classList.toggle(LONG, long[i]);
  });
}

// ระหว่างหุบแผงชื่อทุกแถวเปลี่ยนขนาดทุกเฟรม รอให้นิ่งก่อนค่อยวัดทีเดียว
const SETTLE_MS = 90;
const resized = new Set();
let settle = 0;
const sizes = globalThis.ResizeObserver && new ResizeObserver((entries) => {
  for (const { target } of entries) resized.add(target);
  clearTimeout(settle);
  settle = setTimeout(() => {
    mark([...resized].filter((node) => node.isConnected));
    resized.clear();
  }, SETTLE_MS);
});

/** ให้ชื่อนี้จางท้ายเมื่อล้น และกดเลื่อนได้ */
export function watchTitle(node) {
  node.classList.add('title-line');
  sizes?.observe(node);
  return node;
}

/** เปลี่ยนข้อความในช่องเดิม ขนาดช่องไม่เปลี่ยน ตัวจับขนาดจึงไม่รู้ ต้องวัดเอง */
export function setTitle(node, text) {
  if (node.textContent === text) return;
  node.classList.remove('is-running');
  node.textContent = text;
  mark([node]);
}

function run(node) {
  const running = node.querySelector('.marquee-run');
  if (running) {
    // กดซ้ำระหว่างเลื่อน = หยุด
    for (const animation of running.getAnimations()) animation.finish();
    return;
  }
  // คนที่ปิดภาพเคลื่อนไหวไว้ → กางชื่อเต็มแทนการเลื่อน กดอีกทีเพื่อหุบ
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    node.classList.toggle('is-full');
    return;
  }
  const plan = marqueePlan(hiddenPart(node));
  if (!plan) return;
  const inner = document.createElement('span');
  inner.className = 'marquee-run';
  inner.append(...node.childNodes);
  node.append(inner);
  node.classList.add('is-running');
  const done = () => {
    node.classList.remove('is-running');
    if (inner.parentNode) inner.replaceWith(...inner.childNodes);
  };
  inner.animate(plan.frames, { duration: plan.duration, easing: 'linear' }).finished.then(done, done);
}

export function bindMarquee() {
  document.querySelectorAll('.title-line').forEach(watchTitle);
  // ชื่อมักอยู่ในแถวที่กดแล้วเพิ่มคิวหรือเปลี่ยนเพลง จึงดักก่อนถึงแถว: กดชื่อที่ล้น = อ่านชื่ออย่างเดียว
  // กดด้วยคีย์บอร์ด (detail เป็น 0) ยังทำงานของแถวตามเดิม
  document.addEventListener('click', (event) => {
    const title = event.detail > 0 && event.target.closest?.('.title-line');
    if (!title || !title.matches('.is-long, .is-running, .is-full')) return;
    event.preventDefault();
    event.stopPropagation();
    run(title);
  }, true);
}
