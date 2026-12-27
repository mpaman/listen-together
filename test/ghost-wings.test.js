import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene } from 'three';
import { buildWardrobeWingRig } from '../public/lounge-wardrobe-wings.js';
import { createVfxCore } from '../public/vfx/core.js';
import { createVfxStage } from '../public/vfx/stage.js';
import { WARDROBE_WINGS } from '../public/wing-options.js';

// ใช้ปีกจริงเพราะแสงอ่าน uniforms ของวัสดุในเฟรมถัดจากที่ร่างเงาถูกทาสี
function wingedAvatar(id) {
  const rig = buildWardrobeWingRig(id);
  const root = new Group();
  root.add(rig.mount);
  let time = 0;
  return {
    root, debugModel: () => rig, dispose: rig.dispose,
    setArenaClass: mock.fn(), setHeld: mock.fn(), stop: mock.fn(),
    update(dt) {
      time += dt;
      rig.update(.6, time, { on: 1 });
    },
  };
}

for (const { id } of WARDROBE_WINGS) {
  test(`นักฆ่าใส่ปีก ${id} เข้าลาน สลับเงา และเปลี่ยนอาชีพได้`, (t) => {
    const scene = new Scene(), owner = {};
    const core = createVfxCore(scene);
    const stage = createVfxStage(scene, core, { makeAvatar: () => wingedAvatar(id) });
    t.after(() => { stage.dispose(); core.dispose(); });
    stage.cast([{ e: owner, kind: 'dagger', count: 2 }]);
    const rig = scene.getObjectByName('wardrobe-wings');
    const aura = rig.getObjectByName('wing-aura');
    const halo = aura.children[0].material;
    const step = () => stage.update(1 / 60);
    step();
    step();
    assert.ok(stage.ghost(owner, { x: 1, z: 1 }));
    for (let i = 0; i < 10; i++) step();
    assert.ok(rig.parent.visible);
    assert.equal(aura.children[0].material, halo);
    assert.ok(halo.uniforms.uTime.value > .1);
    assert.equal(aura.visible, false);
    assert.ok(rig.getObjectByProperty('isMesh', true).material.userData.ghost);
    stage.cast([]);
    step();
    assert.equal(scene.getObjectByName('wardrobe-wings'), undefined);
  });
}
