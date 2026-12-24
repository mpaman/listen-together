import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {AnimationMixer, Group, Mesh, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {loadCharacter} from '../public/lounge-chibi.js';
globalThis.ProgressEvent ??= class extends Event {
  constructor(type,fields){super(type); Object.assign(this,fields);}
};
async function fixture(name) {
  const bytes=await readFile(new URL('../public/models/kaykit/characters/'+name+'.glb',import.meta.url));
  const end=20+bytes.readUInt32LE(12);
  const data=JSON.parse(bytes.subarray(20,end));
  delete data.images;
  delete data.textures;
  data.materials=[{}];
  data.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64');
  return new GLTFLoader().parseAsync(JSON.stringify(data),'');
}

for (const name of ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded']) {
  test(name+' ใช้ท่าเดิมบนผิวที่ผูกกระดูกใหม่',async t=>{
    const base=await fixture(name);
    const raw=new Group();
    base.scene.traverse(o=>{
      if (!o.isSkinnedMesh) return;
      const geo=o.geometry.clone();
      geo.deleteAttribute('skinWeight');
      geo.deleteAttribute('skinIndex');
      const mesh=new Mesh(geo,o.material);
      mesh.name=o.name;
      raw.add(mesh);
    });
    raw.scale.setScalar(.4);
    const loader={loadAsync:async url=>url==='new'?{scene:raw}:base};
    const model=await loadCharacter(loader,name,'old','new');
    assert.equal(model.scene.userData.chibi,true);
    assert.equal(model.animations.length,76);
    const mixer=new AnimationMixer(model.scene);
    const skin=[];
    model.scene.traverse(o=>{if(o.isSkinnedMesh)skin.push(o);});
    assert.equal(skin.length,6);
    for(const mesh of skin) {
      const w=mesh.geometry.attributes.skinWeight;
      for(let i=0;i<w.count;i++) assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
    }
    const p=new Vector3();
    const hand=model.scene.getObjectByName('handslotr');
    assert.ok(hand && model.scene.getObjectByName('handslotl'));
    const arm=skin.find(o=>o.name.endsWith('_ArmRight'));
    for(const clip of model.animations){
      const action=mixer.clipAction(clip).play();
      mixer.update(clip.duration*.35);
      model.scene.updateMatrixWorld(true);
      for(const mesh of skin) assert.ok(Number.isFinite(mesh.getVertexPosition(0,p).lengthSq()));
      if(clip.name==='Running_A'){
        const start=arm.getVertexPosition(0,p).clone();
        mixer.update(.17);
        model.scene.updateMatrixWorld(true);
        assert.ok(start.distanceTo(arm.getVertexPosition(0,p))>.001);
      }
      action.stop();
    }
    assert.equal(await loadCharacter(loader,name,'old'),base);
    raw.clear();
    assert.equal(await loadCharacter(loader,name,'old','new'),base);
    loader.loadAsync=async url=>{if(url==='new')throw Error('missing');return base;};
    assert.equal(await loadCharacter(loader,name,'old','new'),base);
  });
}
