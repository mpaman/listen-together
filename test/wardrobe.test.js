import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CLASS_KINDS, ROLL_DIST, ROLL_MS, cleanClass, slideSpeed } from '../public/arena-rules.js';
import { cleanLook } from '../server/avatar.js';
import { surfaceFor } from '../public/lounge-fabric.js';
import { classWeapon, createHuman } from '../public/lounge-human.js';
import { pickGear, GEAR_SLOTS } from '../public/gear-slots.js';

test('เครื่องแต่งกายแยกชิ้นยังอยู่หลังกรองข้อมูลผู้เล่น',()=>{
  const look={cls:2,arms:6,armor:2,legs:1,helm:4,mantle:5};
  assert.deepEqual(cleanLook(look,()=>0),{body:0,skin:0,face:0,hat:0,back:0,outfit:0,...look});
  for(const value of [-1,7,0.1,'1',null]) assert.equal(cleanLook({helm:value}).helm,undefined);
  assert.equal(pickGear({hat:4},'helm',3).hat,0);
  assert.equal(pickGear({back:4},'mantle',3).back,0);
  for(const key of GEAR_SLOTS) assert.equal(pickGear(look,'cls',3)[key],undefined);
});

test('ทุกชุดใช้คนเดิม ไม่มีจุดยอดเสีย ผ้าขยับแยกจากอก และถอดได้หมด',()=>{
  const model=new T.Group();
  for(const name of ['hips','spine','chest','head',...['arm','leg'].flatMap(k=>['lower','upper'].flatMap(a=>[a+k+'l',a+k+'r'])),'handl','handr','footl','footr']){
    const bone=new T.Bone();
    bone.name=name;
    model.add(bone);
  }
  const rig=createHuman(model);
  const face=model.getObjectByName('person-head');
  const cape=model.getObjectByName('mantle');
  const motifs=new Set();
  for(let cls=0;cls<5;cls++){
    rig.dress({cls});
    for(const side of ['l','r']){
      const leg=model.getObjectByName('legs-upperleg'+side).geometry;
      leg.computeBoundingBox();
      assert.ok(side==='l'?leg.boundingBox.min.x>0:leg.boundingBox.max.x<0);
    }
    const map=cape.material.map;
    motifs.add(map);
    rig.dress({cls});
    assert.equal(cape.material.map,map);
    rig.update(.1,0,0,0,0,false);
    const first=cape.geometry.attributes.position.array.slice();
    rig.update(.1,1,1.7,0,.4,false);
    assert.notDeepEqual(cape.geometry.attributes.position.array,first);
    assert.equal(face,model.getObjectByName('person-head'));
    model.traverse(o=>{
      if(!o.isMesh) return;
      assert.ok(o.material.isMeshStandardMaterial);
      if(o!==cape) assert.equal(o.geometry.attributes.finish.count,o.geometry.attributes.position.count);
      for(const a of Object.values(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite),o.name);
      assert.ok(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count));
    });
  }
  assert.equal(motifs.size,5);
  rig.dress(Object.fromEntries(GEAR_SLOTS.map(key=>[key,1])));
  assert.equal(cape.visible,false);
  assert.equal(model.getObjectByName('arms-upperarml'),undefined);
  assert.equal(face,model.getObjectByName('person-head'));
});

test('เหล็กและทองสะท้อนมากกว่าหนัง ส่วนผ้าหยาบและมีเส้นใย',()=>{
  const iron=surfaceFor('helm',0,0x313952);
  const brass=surfaceFor('armor',0,0xe5aa50);
  const leather=surfaceFor('armor',3,0x673829);
  const hood=surfaceFor('helm',2,0x4a1a4f);
  assert.ok(iron[0]>leather[0] && brass[0]>leather[0]);
  assert.ok(hood[1]>leather[1] && leather[1]>iron[1]);
  assert.equal(hood[2],1);
  assert.equal(iron[2],0);
});

test('อาวุธทั้งห้าชนิดมีด้ามที่จุดจับและใช้ข้อมูลรูปทรงร่วมได้โดยไม่แชร์ท่าหมุน',()=>{
  for(const kind of ['sword','hammer','staff','bow','dagger']){
    const a=classWeapon(kind),b=classWeapon(kind);
    assert.notEqual(a,b);
    assert.equal(a.geometry,b.geometry);
    for(const attr of Object.values(a.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),kind);
    a.geometry.computeBoundingBox();
    assert.ok(a.geometry.boundingBox.containsPoint(new T.Vector3()),kind);
    assert.ok(a.geometry.index.array.every(i=>i<a.geometry.attributes.position.count));
  }
  assert.equal(classWeapon('fists'),null);
});

test('สไลด์ชะลอลงแต่ระยะรวมเท่าเดิม อาชีพหอกที่บันทึกไว้กลับเป็นดาบ',()=>{
  assert.ok(slideSpeed(0)>slideSpeed(ROLL_MS/2));
  assert.ok(slideSpeed(ROLL_MS/2)>slideSpeed(ROLL_MS));
  const distance=(slideSpeed(0)+slideSpeed(ROLL_MS))*ROLL_MS/2000;
  assert.ok(Math.abs(distance-ROLL_DIST)<1e-10);
  assert.deepEqual(new Set(CLASS_KINDS),new Set(['sword','hammer','staff','bow','dagger']));
  assert.equal(cleanClass('spear'),'sword');
});
