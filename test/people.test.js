import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { BONE_NAMES, partGeometry, readPack } from '../public/people-pack.js';
import { FITS, GLASSES, HAIRS, SEXES } from '../public/people-catalog.js';
import { CLASS_WEAPONS } from '../public/people-arms.js';
import { SLOTS } from '../public/people-material.js';
import { createAvatar } from '../public/lounge-model.js';

const HOME = new URL('../public/models/people/', import.meta.url);
const file = (name) => new URL(`${name}.bin`, HOME);
const bytes = (name) => { const b = readFileSync(file(name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const pack = (name) => ({ ...readPack(bytes(name)), id: name });
const bodies = Object.fromEntries(SEXES.map(({ id }) => [id, pack(`body-${id}`)]));
const outfits = SEXES.flatMap(({ id }) => ['base', ...FITS.map((fit) => fit.id), ...CLASS_WEAPONS].map((name) => [`${name}-${id}`, id]));

function checkMesh(name, { head, attrs, index }) {
  const { position, paint, skinIndex, skinWeight } = attrs;
  const slots = head.tones?.length ?? 1; // ร่างมีสีผิวช่องเดียว จึงไม่มีตารางสี
  assert.ok(slots <= SLOTS, name);
  assert.ok(index.array.every((i) => i < head.verts), name);
  for (let i = 0; i < head.verts; i += 1) {
    assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    if (paint.getX(i) >= slots) assert.fail(`${name}: จุด ${i} ใช้ช่องสี ${paint.getX(i)} ที่ไม่มี`);
    const sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    if (Math.abs(sum - 1) > .02) assert.fail(`${name}: น้ำหนักกระดูกรวม ${sum}`);
    if (Math.max(skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)) >= BONE_NAMES.length) assert.fail(name);
  }
}

test('ทุกตัวเลือกในหน้าแต่งตัวมีไฟล์จริง ไฟล์อ่านได้ และผูกกระดูกครบ', () => {
  const names = [...outfits.map(([name]) => name), ...SEXES.map(({ id }) => `body-${id}`), ...HAIRS.map(({ id }) => `hair-${id}`), 'hair-santa', ...GLASSES.slice(1).map((_, i) => `glasses-${i + 1}`)];
  for (const name of names) {
    assert.ok(existsSync(file(name)), name);
    checkMesh(name, pack(name));
  }
  for (const kind of CLASS_WEAPONS) assert.ok(pack(`weapon-${kind}`).head.verts > 100, kind);
});

test('ชุดทุกชุดซ่อนผิวใต้ผ้าตรงกับร่างรุ่นปัจจุบัน และเหลือผิวให้เห็น', () => {
  for (const [name, sex] of outfits) {
    const fit = pack(name), body = bodies[sex];
    const part = body.head.parts.find((p) => p.name === 'body');
    const triangles = part.ranges.reduce((sum, [, , count]) => sum + count, 0) / 3;
    // จำนวนสามเหลี่ยมเท่าเดิมไม่ได้แปลว่าร่างเดิม (เคยผ่านทั้งที่คอเป็นรู) จึงเทียบลายนิ้วมือไฟล์
    assert.equal(fit.head.body, createHash('sha1').update(readFileSync(file(`body-${sex}`))).digest('hex').slice(0, 12), `${name} ต้องปั้นใหม่หลังแก้ร่าง`);
    assert.equal(atob(fit.head.cover).length, Math.ceil(triangles / 8), name);
    const left = partGeometry(body, 'body', [], fit).index.count / 3;
    assert.ok(left > triangles * .2 && left < triangles * .95, `${name} เหลือผิว ${left}/${triangles}`);
  }
});

test('ตัวละครหนึ่งตัวผ่านทุกท่าโดยไม่มีค่าเสีย เปลี่ยนชุดและอาวุธได้', async (t) => {
  const canvas = { getContext: () => new Proxy({}, { get: (_, key) => (key.startsWith?.('create') ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async (url) => ({ ok: true, arrayBuffer: async () => bytes(url.split('/').pop().replace('.bin', '')) }));
  const settle = async () => { for (let i = 0; i < 30; i += 1) await new Promise((resolve) => setImmediate(resolve)); };
  const avatar = createAvatar({ v: 2, sex: 1, fit: 7, hair: 5, hairColor: 2, skin: 1, mood: 1, glasses: 2, wing: 1 });
  await settle();
  const hand = new Vector3(), head = new Vector3();
  const run = (state, frames = 20) => {
    for (let i = 0; i < frames; i += 1) avatar.update(1 / 30, state);
    avatar.root.updateMatrixWorld(true);
    assert.ok(avatar.handPos(hand) && Number.isFinite(hand.lengthSq()), JSON.stringify(state));
    avatar.root.getObjectByName('head').getWorldPosition(head);
    assert.ok(Number.isFinite(head.lengthSq()) && head.length() < 4, JSON.stringify(state));
  };
  const states = [{}, { speed: .6 }, { speed: 1.7, lean: .7 }, { air: .8 }, { air: -.8 }, { seated: true }, { seated: true, seat: 'floor' }, { rest: 'sneak', speed: .4 }, { swim: 'surface', speed: 1 }, { swim: 'dive', speed: 1 }, { fly: true, air: .4 }, { glide: true, air: -.3, speed: 1.4 }];
  for (const state of states) run(state);
  for (const type of ['wave', 'dance', 'clap', 'laugh', 'love', 'party', 'cry', 'angry', 'punch', 'kick', 'hit', 'drink']) { avatar.play(type); run({}, 6); }
  for (const [i, kind] of CLASS_WEAPONS.entries()) {
    avatar.setArenaClass(kind, i % 3);
    avatar.setHeld(kind);
    await settle();
    avatar.setGuard(true); run({}, 8);
    avatar.setGuard(false); run({ speed: 1 }, 8);
  }
  assert.ok(new Box3().setFromObject(avatar.root).isEmpty() === false);
});
