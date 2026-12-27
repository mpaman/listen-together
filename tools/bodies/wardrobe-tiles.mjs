// เปิดผ่าน lab-server และ import จากหน้า wear-check.html เพื่อใช้ import map และไฟล์เดียวกับเกม
import * as T from 'three';
import { createAvatar } from '/lounge-model.js';
import { buildWardrobeWingRig } from '/lounge-wardrobe-wings.js';
import { FITS, SEXES, cleanLook } from '/people-catalog.js';
import { WARDROBE_WINGS } from '/wing-options.js';
import { EDITOR_OPTIONS } from '/look-options.js';

export async function renderTiles(save) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const sun = new T.DirectionalLight(0xfff2df, 2.05);
  sun.position.set(3, 5, 4);
  scene.add(new T.HemisphereLight(0xfffaff, 0xb4aabc, 1.93), sun);

  function photo(id, width, height, y, span, yaw = 0) {
    const half = span / 2, edge = half * width / height;
    const camera = new T.OrthographicCamera(-edge, edge, half, -half, .01, 40);
    camera.position.set(Math.sin(yaw) * 10, y + .55, Math.cos(yaw) * 10);
    camera.lookAt(0, y, 0);
    renderer.setSize(width, height);
    renderer.render(scene, camera);
    if (renderer.getContext().getError()) throw new Error(id);
    return save(id, renderer.domElement.toDataURL('image/webp', .93));
  }

  async function portrait(id, key, changes) {
    const look = cleanLook({ v:2, sex:0, fit:0, hair:0, hairColor:0, skin:0, mood:0, glasses:0, ...changes });
    const av = createAvatar(look);
    scene.add(av.root);
    try {
      for (let i = 0; i < 400 && !av.debugModel(); i++) await new Promise(resolve => setTimeout(resolve, 10));
      if (!av.debugModel()) throw new Error(id);
      await av.debugPerson.dress(look);
      for (let i = 0; i < 15; i++) av.update(1/60);
      scene.updateMatrixWorld(true);
      if (key === 'fit') return await photo(id, 256, 320, .925, 2.04, .22);
      if (key === 'wing') return await photo(id, 256, 180, 1.18, 1.24, Math.PI);
      const head = av.debugModel().bones.head.getWorldPosition(new T.Vector3());
      const span = { hair:1.08, sex:1.26, glasses:.88, mood:.87, skin:.94 }[key];
      const yaw = key === 'hair' ? ([5, 6].includes(look.hair) ? 1.32 : .43) : 0;
      return await photo(id, 208, 208, head.y + (key === 'sex' ? .08 : .18), span, yaw);
    } finally {
      av.root.removeFromParent();
      av.dispose();
    }
  }

  async function wings(id, index) {
    const rig = buildWardrobeWingRig(id);
    scene.add(rig.mount);
    try {
      for (let i = 0; i < 12; i++) rig.update(1, i / 10);
      scene.updateMatrixWorld(true);
      const bounds = new T.Box3();
      for (const side of rig.mount.children) {
        if (side.name !== 'wing-aura') bounds.expandByObject(side, true);
      }
      const size = bounds.getSize(new T.Vector3());
      await photo('wing-' + index, 720, 480, bounds.getCenter(new T.Vector3()).y, Math.max(size.y, size.x / 1.5) * 1.08, Math.PI);
    } finally { rig.dispose(); }
  }

  try {
    for (const [fit, { id }] of FITS.entries()) {
      for (const [sex, body] of SEXES.entries()) {
        await portrait('fit-' + id + '-' + body.id, 'fit', { fit, sex, hair: sex * 4 });
      }
    }
    for (const { key, names } of EDITOR_OPTIONS) {
      if (key === 'fit' || key === 'wing') continue;
      for (const i of names.keys()) await portrait(key + '-' + i, key, { [key]: i, hair: key === 'sex' ? i * 4 : key === 'hair' ? i : 0 });
    }
    await portrait('wing-0', 'wing', {});
    sun.position.z = -4;
    for (const [i, wing] of WARDROBE_WINGS.entries()) await wings(wing.id, i + 1);
  } finally { renderer.dispose(); }
}
