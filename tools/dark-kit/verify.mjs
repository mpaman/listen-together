import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {wardrobe} from './wardrobe.mjs';
const game = resolve(process.argv[2] || '.');
const base = pathToFileURL(game+'/node_modules/three/').href;
const {AnimationMixer,Vector3} = await import(base+'build/three.module.js');
const {GLTFLoader} = await import(base+'examples/jsm/loaders/GLTFLoader.js');
const {clone} = await import(base+'examples/jsm/utils/SkeletonUtils.js');
const models = [];
// ตัวโหลดของ Three.js แจ้งความคืบหน้าผ่าน API ของเบราว์เซอร์
globalThis.ProgressEvent ??= class extends Event {
  constructor(type, fields) { super(type); Object.assign(this, fields); }
};
for (const name of ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded']) {
  const raw = await readFile(game+'/public/models/kaykit/characters/'+name+'.glb');
  const end = 20 + raw.readUInt32LE(12);
  const json = JSON.parse(raw.subarray(20,end));
  // ทดสอบโครงกับน้ำหนักล้วนใน Node จึงข้ามภาพที่ต้องใช้ DOM
  delete json.images;
  delete json.textures;
  json.materials = [{}];
  json.buffers[0].uri='data:application/octet-stream;base64,'+raw.subarray(end+8).toString('base64');
  const gltf = await new GLTFLoader().parseAsync(JSON.stringify(json),'');
  assert.equal(gltf.animations.length,76);
  models.push(gltf);
}
let swaps=0, clips=0;
for (const model of models) {
  const actor=clone(model.scene);
  const kit=wardrobe(actor);
  const mixer=new AnimationMixer(actor);
  const rig=kit.get('Body').skeleton;
  const p=new Vector3();
  const run=mixer.clipAction(model.animations.find(c=>c.name==='Running_A')).play();
  mixer.update(0.11);
  const arm = kit.equip('ArmLeft',models[2].scene);
  actor.updateMatrixWorld(true);
  const before = arm.getVertexPosition(0,p).clone();
  mixer.update(0.19);
  actor.updateMatrixWorld(true);
  assert.ok(before.distanceTo(arm.getVertexPosition(0,p))>0.001);
  assert.notEqual(arm.material,wardrobe(models[2].scene).get('ArmLeft').material);
  const bad=clone(models[0].scene);
  wardrobe(bad).get('ArmLeft').skeleton.bones[1].name='wrongBone';
  assert.throws(()=>kit.equip('ArmLeft',bad),/Incompatible/);
  assert.equal(kit.get('ArmLeft'),arm);
  assert.throws(()=>kit.equip('Head',null),/Required/);
  run.stop();
  for (const donor of models) {
    for (const slot of wardrobe(donor.scene).slots()) {
      const mesh=kit.equip(slot,donor.scene);
      if(mesh.isSkinnedMesh) assert.equal(mesh.skeleton,rig);
      assert.ok(mesh.parent);
      swaps++;
    }
    kit.equip('Hat',null);
    assert.ok(!kit.get('Hat'));
    for(const clip of model.animations) {
      const action=mixer.clipAction(clip).play();
      mixer.update(clip.duration*0.42);
      actor.updateMatrixWorld(true);
      for(const slot of kit.slots()) {
        const mesh=kit.get(slot);
        if(!mesh.isSkinnedMesh) continue;
        mesh.getVertexPosition(0,p);
        assert.ok(Number.isFinite(p.length()));
      }
      action.stop();
      clips++;
    }
  }
}
console.log({swaps,clips,runningAndRejection:models.length});
