// วัดว่าอาวุธในมือเข้าไปในหัวหรืออกของคนถือลึกแค่ไหน ทุกอาชีพ ทุกท่า: node tools/bodies/blade-check.mjs [ชื่ออาชีพ]
import { readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { createAvatar } from '../../public/lounge-model.js';
import { readPack } from '../../public/people-pack.js';
import { CLASS_WEAPONS } from '../../public/people-arms.js';
import { pathToFileURL } from 'node:url';

const bytes = (name) => { const b = readFileSync(new URL(`../../public/models/people/${name}.bin`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const canvas = { getContext: () => new Proxy({}, { get: (_, k) => (String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) };
globalThis.document = { createElement: () => canvas };
globalThis.fetch = async (url) => ({ ok: true, arrayBuffer: async () => bytes(url.split('/').pop().replace('.bin', '')) });
const settle = async () => { for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r)); };
const MOVES = { sword: ['slash', 'slice', 'chop', 'jab', 'finisher'], dagger: ['jab', 'dslice', 'dchop', 'stab', 'finisher'], hammer: ['slam', 'spinslam', 'finisher'], bow: ['shoot', 'chop', 'finisher'], staff: ['cast', 'finisher'] };
const COMMON = ['flinch', 'roll', 'dash', 'ko', 'wave', 'dance', 'hit'];
const HEAD = [0, .385, .01], HEAD_R = .345, CHEST = [0, .06, .01], CHEST_R = .165;
// คืนเฉพาะท่าที่เกินเกณฑ์
export async function bladeCheck(only) {
  const found = [];
  for (const [i, kind] of CLASS_WEAPONS.entries()) {
    if (only && only !== kind) continue;
    // จุดกลางตัวอาวุธทุกช่วง ไม่เอาตรงกำมือ
    const { head: { verts }, attrs: { position: p } } = readPack(bytes(`weapon-${kind}`));
    const points = [];
    for (let k = 0; k < verts; k += 3) { const v = new Vector3(p.getX(k), p.getY(k), p.getZ(k)).multiplyScalar(1 / 12000); if (v.length() > .12) points.push(v); }
    const av = createAvatar({ v: 2, sex: 0, fit: 0, hair: 0, hairColor: 0, skin: 0, mood: 0, glasses: 0 });
    av.setArenaClass(kind, 0); av.setHeld(kind);
    await settle();
    const m = new Matrix4(), q = new Vector3();
    const measure = () => {
      av.root.updateMatrixWorld(true);
      const out = { head: 0, chest: 0 };
      av.root.traverse((o) => {
        if (o.name !== `relic-${kind}` || !o.visible) return;
        for (const [part, bone, at, r] of [['head', 'head', HEAD, HEAD_R], ['chest', 'chest', CHEST, CHEST_R]]) {
          m.copy(av.root.getObjectByName(bone).matrixWorld).invert().multiply(o.matrixWorld);
          for (const v of points) out[part] = Math.max(out[part], r - q.copy(v).applyMatrix4(m).distanceTo({ x: at[0], y: at[1], z: at[2] }));
        }
      });
      return out;
    };
    const log = (name, run, frames) => {
      const worst = { head: 0, chest: 0 }, when = {};
      for (let f = 0; f < frames; f += 1) { run(f); const d = measure(); for (const k in worst) if (d[k] > worst[k]) { worst[k] = d[k]; when[k] = f; } }
      if (worst.head > .015 || worst.chest > .04) found.push({ kind, name, head: worst.head, chest: worst.chest, at: when });
    };
    const step = (s = {}) => av.update(1 / 60, s);
    for (let f = 0; f < 60; f += 1) step();
    log('ยืน', () => step(), 60);
    log('วิ่ง', () => step({ speed: 1.7 }), 60);
    log('ลอย', () => step({ air: .6 }), 30);
    av.setGuard(true); log('การ์ด', () => step(), 60); av.setGuard(false); log('ลดการ์ด', () => step(), 40);
    for (const type of [...MOVES[kind], ...COMMON]) {
      log(type, (f) => { if (!f) av.play(type, .9); step(); }, 60);
      for (let f = 0; f < 60; f += 1) step();
    }
  }
  return found;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.table(await bladeCheck(process.argv[2]));
