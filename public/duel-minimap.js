// แผนที่ย่อของลานใหญ่: ลานกว้างกว่าที่กล้องเห็น ต้องรู้ว่าใครอยู่ทางไหนและวงพายุเหลือเท่าไหร่
// หมุนตามกล้อง ด้านบนของแผนที่ = ทางที่มองอยู่ · เป็นภาพเสริม ข้อมูลเดียวกันมีบนจอหลักแล้ว จึงซ่อนจากโปรแกรมอ่านจอ
const SIZE = 116;
const EVERY = 66; // วาดราว 15 ครั้งต่อวินาทีพอ

export function createMinimap(container) {
  const canvas = document.createElement('canvas');
  canvas.className = 'duel-minimap';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = SIZE * ratio;
  container.append(canvas);
  const g = canvas.getContext('2d');
  let next = 0;
  return {
    hide() { canvas.hidden = true; },
    // people = [{ x, z, ry, color, me }] พิกัดในลาน · yaw = มุมกล้อง · storm = รัศมีวง (null = ไม่มี)
    draw({ half, obstacles, people, storm, yaw }, now) {
      canvas.hidden = false;
      if (now < next || !g) return;
      next = now + EVERY;
      const k = (SIZE / 2 - 4) / (half * Math.SQRT2);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);
      g.save();
      g.beginPath();
      g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
      g.fillStyle = 'rgb(24 24 28 / 0.72)';
      g.fill();
      g.clip();
      g.translate(SIZE / 2, SIZE / 2);
      g.rotate(yaw);
      g.scale(k, k);
      g.fillStyle = 'rgb(255 255 255 / 0.14)';
      g.fillRect(-half, -half, half * 2, half * 2);
      g.fillStyle = 'rgb(255 255 255 / 0.5)';
      for (const p of obstacles) {
        g.save();
        g.translate(p.x, p.z);
        if (p.ry) g.rotate(-p.ry);
        g.fillRect(-p.sx, -p.sz, p.sx * 2, p.sz * 2);
        g.restore();
      }
      if (storm !== null) {
        g.beginPath();
        g.rect(-half * 3, -half * 3, half * 6, half * 6);
        g.arc(0, 0, storm, 0, Math.PI * 2, true);
        g.fillStyle = 'rgb(84 104 230 / 0.45)';
        g.fill();
        g.beginPath();
        g.arc(0, 0, storm, 0, Math.PI * 2);
        g.lineWidth = 1.4 / k;
        g.strokeStyle = '#b9d4ff';
        g.stroke();
      }
      for (const p of [...people].sort((a, b) => Number(a.me) - Number(b.me))) {
        g.save();
        g.translate(p.x, p.z);
        g.beginPath();
        if (p.me) { // เรา = ลูกศร ชี้ทางที่หัน
          g.rotate(-p.ry);
          g.moveTo(0, 7 / k);
          g.lineTo(5 / k, -5 / k);
          g.lineTo(0, -2 / k);
          g.lineTo(-5 / k, -5 / k);
          g.closePath();
        } else g.arc(0, 0, 4 / k, 0, Math.PI * 2);
        g.fillStyle = p.me ? '#fff' : p.color;
        g.fill();
        g.lineWidth = 1.2 / k;
        g.strokeStyle = '#1c1c1e';
        g.stroke();
        g.restore();
      }
      g.restore();
    },
  };
}
