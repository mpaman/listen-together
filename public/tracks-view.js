// กล้องโต๊ะไพ่: ลากหมุนรอบโต๊ะ ล้อเมาส์/สองนิ้วซูม · คืนค่าเป็นมุมเทียบกับที่นั่งของเรา
const PITCH = .6, LOW = .16, HIGH = 1.4; // เงยพอให้เห็นดาวเคราะห์หลังโต๊ะ แต่ยังอ่านไพ่กลางโต๊ะได้
const NEAR = .58, FAR = 1.2;
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));

export function createTableView(hud, changed) {
  const goal = { yaw:0, pitch:PITCH, zoom:1 };
  const now = { ...goal };
  const fingers = new Map();
  const moved = () => Math.abs(wrap(goal.yaw)) > .05 || Math.abs(goal.pitch-PITCH) > .05 || Math.abs(goal.zoom-1) > .05;
  const spread = () => {
    const [a,b] = [...fingers.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  function zoom(k) {
    goal.zoom = clamp(goal.zoom*k,NEAR,FAR);
    changed();
  }
  hud.addEventListener('pointerdown', e => {
    if (e.target.closest('button,.track-pick')) return;
    fingers.set(e.pointerId,{ x:e.clientX, y:e.clientY });
    hud.setPointerCapture(e.pointerId);
    hud.classList.add('turning');
  });
  hud.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId);
    if (!p) return;
    const before = fingers.size === 2 ? spread() : 0;
    const dx = e.clientX-p.x, dy = e.clientY-p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (before) return zoom(before/Math.max(1,spread()));
    if (fingers.size > 1) return;
    goal.yaw -= dx*.0075;
    goal.pitch = clamp(goal.pitch+dy*.005,LOW,HIGH);
    changed();
  });
  const drop = e => {
    fingers.delete(e.pointerId);
    if (!fingers.size) hud.classList.remove('turning');
  };
  for (const type of ['pointerup','pointercancel','lostpointercapture']) hud.addEventListener(type,drop);
  hud.addEventListener('contextmenu', e => e.preventDefault());
  hud.addEventListener('wheel', e => {
    if (e.target.closest('.track-pick')) return;
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY,-120,120)*.0014));
  },{ passive:false });
  return {
    moved,
    turn(a) { goal.yaw += a; changed(); },
    reset(instant) {
      now.yaw = wrap(now.yaw); // กลับทางที่สั้นที่สุด ไม่หมุนคืนหลายรอบ
      Object.assign(goal,{ yaw:0, pitch:PITCH, zoom:1 });
      if (instant) Object.assign(now,goal);
      changed();
    },
    step(dt, distance, still) {
      const k = still ? 1 : 1-Math.exp(-dt*14);
      for (const key of ['yaw','pitch','zoom']) now[key] += (goal[key]-now[key])*k;
      const d = distance*now.zoom;
      return { yaw:now.yaw, flat:Math.cos(now.pitch)*d, up:Math.sin(now.pitch)*d, aim:now.pitch < PITCH ? 1.05-.43*(now.pitch-LOW)/(PITCH-LOW) : .62 };
    }
  };
}
