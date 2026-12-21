const part = /_(Head_Hooded|Head|Body|ArmLeft|ArmRight|LegLeft|LegRight|Cape|Hat|Helmet)$/;
const required = new Set(['Head','Body','ArmLeft','ArmRight','LegLeft','LegRight']);
function eachMaterial(value, fn) {
  return Array.isArray(value) ? value.map(fn) : fn(value);
}
function slotOf(node) {
  const key = node.userData.slot || node.name.match(part)?.[1];
  if (key === 'Head_Hooded') return 'Head';
  return key === 'Helmet' ? 'Hat' : key;
}
function collect(scene) {
  const parts = new Map();
  scene.traverse(node => {
    if (!node.isMesh) return;
    const slot = slotOf(node);
    if (!slot) return;
    if (parts.has(slot)) throw Error('Duplicate slot ' + slot);
    parts.set(slot, node);
  });
  return parts;
}
function checkRig(source, target) {
  const {bones, boneInverses} = source.skeleton;
  if (bones.length !== target.bones.length || bones.some((bone,i) =>
    bone.name !== target.bones[i].name ||
    // ไฟล์ Rogue ต่างระดับการปัดเศษของ float32 เท่านั้น
    !boneInverses[i].elements.every((v,j) =>
      Math.abs(v-target.boneInverses[i].elements[j]) < 1e-6))) throw Error('Incompatible bind pose');
}
export function wardrobe(actor) {
  // ใช้เฉพาะตัวที่ clone แล้ว เพื่อไม่ให้ชุดผู้เล่นอื่นเปลี่ยนตาม
  const originals = collect(actor);
  const active = new Map(originals);
  const body = originals.get('Body');
  if (!body?.isSkinnedMesh) throw Error('Missing skinned body');
  // เก็บจุดยึดก่อนเปลี่ยนเสื้อ เพราะตัวเดิมจะถูกถอดออกจากฉาก
  const anchor = body.parent;
  function equip(slot, donor) {
    const old = active.get(slot);
    if (!donor && required.has(slot)) throw Error('Required slot');
    const item = donor && collect(donor).get(slot);
    if (donor && !item) throw Error('Missing ' + slot);
    const socket = item?.userData.socket || item?.parent?.name;
    const parent = item?.isSkinnedMesh ? anchor : socket && actor.getObjectByName(socket);
    if (required.has(slot) && !item?.isSkinnedMesh) throw Error('Missing skin');
    if (item && !parent) throw Error('Missing socket');
    if (item?.isSkinnedMesh) checkRig(item, body.skeleton);
    const next = item?.clone(false);
    if (next) {
      next.visible = true;
      next.material = eachMaterial(item.material, m => m.clone());
      if (item.isSkinnedMesh) next.bind(body.skeleton, item.bindMatrix);
    }
    // ตรวจชิ้นใหม่ให้ครบก่อนถอดของเดิม เผื่อโหลดผิดคลาส
    if (old) {
      old.removeFromParent();
      if (old !== originals.get(slot)) eachMaterial(old.material, m => m.dispose());
    }
    if (next) {
      parent.add(next);
      active.set(slot,next);
    } else active.delete(slot);
    return next;
  }
  return {equip, get: slot => active.get(slot), slots: () => [...active.keys()]};
}
