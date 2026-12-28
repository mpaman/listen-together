import { Euler, MathUtils, Vector3 } from 'three';
import { STREET } from './roof-district.js';

// กล้องเท่านั้นที่เคลื่อนที่ ไม่มีการย้ายตัว ส่งพิกัด หรือเปลี่ยนระยะซูมของผู้เล่น
const CITY = { span: 530, low: STREET + 1.6, high: 245, speed: 22 };
const PARK = { span: 57, low: 1.2, high: 49, speed: 9 };
const bindings = {
  KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back',
  KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right',
  KeyE:'up', Space:'up', KeyQ:'down', ShiftLeft:'fast', ShiftRight:'fast',
};

export function mapFlight(camera) {
  const inputs = new Map();
  const step = new Vector3();
  const rotation = new Euler(0, 0, 0, 'YXZ');
  let bounds = null;
  const release = () => inputs.clear();

  function enter(city) {
    bounds = city ? CITY : PARK;
    rotation.setFromQuaternion(camera.quaternion, 'YXZ');
    rotation.z = 0;
    release();
  }

  function turn(dx, dy) {
    rotation.y -= dx;
    rotation.x = MathUtils.clamp(rotation.x - dy, -1.54, 1.54);
    camera.quaternion.setFromEuler(rotation);
  }

  function move(distance) {
    const { span, low, high } = bounds;
    const p = camera.position.addScaledVector(step, distance);
    p.x = MathUtils.clamp(p.x, -span, span);
    p.z = MathUtils.clamp(p.z, -span, span);
    p.y = MathUtils.clamp(p.y, low, high);
  }

  function update(dt) {
    const pressed = new Set(inputs.values());
    const axis = (a,b) => Number(pressed.has(a)) - Number(pressed.has(b));
    step.set(axis('right','left'), axis('up','down'), axis('back','forward'));
    // แยกปุ่มขึ้นลงจากทิศมอง เพื่อให้ก้มดูถนนแล้วบินตามแนวราบได้
    step.normalize().applyAxisAngle(camera.up, rotation.y);
    move(dt * bounds.speed * (pressed.has('fast') ? 3 : 1));
  }

  function zoom(ratio) {
    camera.getWorldDirection(step);
    move(MathUtils.clamp(-Math.log(ratio), -1, 1) * bounds.speed);
  }

  function key(code, down) {
    if (!bindings[code]) return false;
    if (down) inputs.set(code, bindings[code]);
    else inputs.delete(code);
    return true;
  }
  return {
    active: () => !!bounds, enter, turn, zoom, update, key, release,
    exit() { bounds = null; release(); },
    hold(id, action) { if (action) inputs.set(id, action); else inputs.delete(id); },
  };
}

export function createMapView(container, camera, onEnter) {
  const flight = mapFlight(camera);
  const panel = container.querySelector('.map-panel');
  const controls = container.querySelector('.map-flight');
  const back = controls.querySelector('.flight-return');
  const launch = panel.querySelector('.map-explore');

  function exit() {
    if (!flight.active()) return;
    flight.exit();
    controls.hidden = true;
    container.classList.remove('is-exploring');
  }
  back.onclick = () => {
    exit();
    container.focus({ preventScroll: true });
  };
  launch.onclick = () => {
    if (!onEnter()) return;
    flight.enter(container.dataset.map === 'roof');
    panel.querySelector('.panel-close').click();
    controls.hidden = false;
    container.classList.add('is-exploring');
    container.focus({ preventScroll: true });
  };
  for (const button of controls.querySelectorAll('[data-fly]')) {
    button.onpointerdown = e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      flight.hold(e.pointerId, button.dataset.fly);
    };
    button.onlostpointercapture = e => flight.hold(e.pointerId, null);
  }
  return { ...flight, exit };
}
