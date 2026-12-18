// ชื่อเพลงยาว: ปกติตัดท้ายด้วย … · กดที่ชื่อถึงจะวิ่งให้อ่านหนึ่งรอบ (Man 2026-12-18: วิ่งเองแล้วดึงสายตาเกินไป)
const TITLES = '.now-title, .song.is-current .song-title';
const PX_PER_SEC = 45;
const REST_MS = 900; // พักหัวท้ายให้อ่านทัน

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

function run(node) {
  const running = node.querySelector('.marquee-run');
  if (running) {
    // กดซ้ำระหว่างวิ่ง = หยุด
    for (const animation of running.getAnimations()) animation.finish();
    return;
  }
  const plan = marqueePlan(node.scrollWidth - node.clientWidth);
  // คนที่ปิดภาพเคลื่อนไหวไว้ → กางชื่อเต็มแทนการวิ่ง กดอีกทีเพื่อหุบ
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (plan || node.classList.contains('is-full')) node.classList.toggle('is-full');
    return;
  }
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
  document.addEventListener('click', event => {
    const title = event.target.closest?.(TITLES);
    if (title) run(title);
  });
}
