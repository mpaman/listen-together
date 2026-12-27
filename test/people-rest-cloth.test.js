import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { BONE_NAMES, partGeometry, readPack, skinPart } from '../public/people-pack.js';
import { createPoser, FLOOR } from '../public/lounge-motion-pose.js';
import { createRestMotion, seatGround } from '../public/lounge-motion-rest.js';
import { createPerson } from '../public/people.js';
import { createBody } from '../public/lounge-motion-body.js';

// ตรวจจุดบนผ้าจริงหลังถ่วงน้ำหนักหลายกระดูก เพราะวัดแค่มุมข้อจะไม่เห็นขอบลูกไม้ที่จมพื้น
function garment(name, rig) {
  const data = readFileSync(new URL(`../public/models/people/${name}.bin`, import.meta.url));
  const pack = readPack(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  pack.id = name;
  const mesh = skinPart(partGeometry(pack, 'cloth'), rig, undefined, name);
  rig.root.add(mesh);
  return mesh;
}

function clothPoints(mesh) {
  const { skinIndex, position } = mesh.geometry.attributes;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    const bone = BONE_NAMES[skinIndex.getX(i)];
    if (bone.startsWith('hem') || bone.startsWith('skirt') || bone.startsWith('cape')) points.push(i);
  }
  return points;
}

function clearance(mesh, points, ground) {
  const at = new Vector3(), { position } = mesh.geometry.attributes;
  let low = Infinity, lip = -Infinity;
  for (const i of points) {
    mesh.getVertexPosition(i, at);
    low = Math.min(low, at.y - ground);
    if (position.getY(i) < -1000 && position.getZ(i) > 3000) lip = Math.max(lip, at.y - ground);
  }
  return { low, lip };
}

const BASE = { speed: 0, lean: 0, air: null, item: null, kind: null, gesture: null, guard: false, groove: null, local: { x: 0, z: 1 } };

const gowns = new Set(['gown-f', 'moonball-f', 'peacock-f']);
function checkFloor(name, seat, fps) {
  const person = createPerson(), body = createBody(.58), motion = createRestMotion();
  const poser = createPoser(person.root), mesh = garment(name, person.rig), points = clothPoints(mesh);
  const dt = 1 / fps;
  for (let i = -10; i < fps * 2; i++) {
    const seated = i >= 0 && i < fps && seat === 'floor';
    const lying = i >= 0 && i < fps && seat === 'lie';
    const { sitK, lieK } = motion(dt, seated, lying);
    poser.apply(body.step(dt, { ...BASE, seat, seated, sitK, lieK }));
    person.update(dt, { seat, sitK, lieK, flat: Math.max(sitK, lieK), time: i * dt });
    if (i < 0) continue;
    person.root.updateMatrixWorld(true);
    const { low, lip } = clearance(mesh, points, FLOOR + sitK * seatGround('floor'));
    assert.ok(Number.isFinite(low) && low > -.012, `${seat} ${fps} เฟรม ${i} ชายจม ${-low}`);
    if (sitK === 1 && gowns.has(name)) assert.ok(Number.isFinite(lip) && lip < .085, `ชายหน้าเปิด ${lip}`);
  }
}

const cloaks = ['staff','sword','hammer','bow','lotus','solstice','imperial','skycourier'];
for (const name of [...gowns, ...cloaks.flatMap(id => [id + '-m', id + '-f'])]) {
  test(`${name} ชายผ้าไม่จมพื้นขณะนั่ง นอน และลุก`, () => {
    for (const seat of ['floor', 'lie']) {
      checkFloor(name, seat, 60);
      if (name === 'gown-f') for (const fps of [30, 120]) checkFloor(name, seat, fps);
    }
  });
}
