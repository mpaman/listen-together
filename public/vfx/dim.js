// หรี่ฉากตอนออกไม้ตาย (mood().dim จาก stage.js)
// คูณทับค่าที่ฉากตั้งไว้ในเฟรมนี้ · ผู้เรียกต้องตั้งค่าเต็มใหม่ก่อนทุกเฟรม ไม่งั้นมืดสะสม
export function dimScene(scene, lights, dim) {
  if (dim >= 1) return;
  for (const light of lights) light.intensity *= dim;
  const sky = dim ** 1.4;
  if (scene.background?.isColor) scene.background.multiplyScalar(sky);
  scene.fog?.color.multiplyScalar(sky);
}
