// จอเล็กเล่นตัวอย่างสกิลในหน้าเลือกสกิล · โหลดฉากเมื่อเปิดใช้ครั้งแรก และทิ้งทั้งฉากตอนปิด (กินการ์ดจอเฉพาะตอนดู)
const MAX_RATIO = 1.5;

// box = กล่องที่จะใส่จอ · onState('loading' | 'ready' | 'off')
export function createSkillPlayer(box, { calm, look, enabled, onState = () => {} }) {
  let stage = null;
  let canvas = null;
  let boot = null;
  let raf = 0;
  let last = 0;
  let want = null; // สกิลที่ควรเล่นอยู่ตอนนี้ (null = ปิดจอ)

  function fit() {
    if (!stage || !box.clientWidth) return;
    stage.resize(box.clientWidth, box.clientHeight, Math.min(MAX_RATIO, window.devicePixelRatio || 1));
  }
  const watcher = new ResizeObserver(fit);

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!document.hidden) stage.frame(dt);
  }
  async function open() {
    const { createSkillStage } = await import('./stage.js');
    if (!want) return; // ปิดไปแล้วระหว่างโหลด
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    stage = createSkillStage(canvas, { calm, look: look() });
    box.prepend(canvas);
    watcher.observe(box);
    fit();
  }
  async function show(key) {
    if (!enabled()) return onState('off');
    if (want === key && stage) return;
    want = key;
    onState('loading');
    try {
      await (boot ??= open());
      if (!stage || want !== key || !(await stage.load(key))) return;
      onState('ready');
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
    } catch (err) {
      console.warn('เล่นตัวอย่างสกิลไม่ได้ ใช้รูปนิ่งแทน', err);
      onState('off');
    }
  }
  function close() {
    want = null;
    boot = null;
    cancelAnimationFrame(raf);
    raf = 0;
    watcher.disconnect();
    stage?.dispose();
    canvas?.remove();
    stage = canvas = null;
    onState('loading');
  }
  return { show, close };
}
