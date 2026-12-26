// หรี่ฉากตอนออกไม้ตาย (mood().dim จาก stage.js)
// คูณทับค่าที่ฉากตั้งไว้ในเฟรมนี้ · ผู้เรียกต้องตั้งค่าเต็มใหม่ก่อนทุกเฟรม ไม่งั้นมืดสะสม
// tint = สีแสงของฉากไม้ตาย (คืนจันทร์เลือด = แดง) ย้อมไฟจริง เสา กำแพง และตัวละครจึงเข้ากับฉากใหม่ด้วย
export function dimScene(scene, lights, dim, tint = null) {
  if (tint) for (const light of lights) light.color.multiply(tint);
  if (dim >= 1) return;
  for (const light of lights) light.intensity *= dim;
  const sky = dim ** 1.4;
  if (scene.background?.isColor) scene.background.multiplyScalar(sky);
  scene.fog?.color.multiplyScalar(sky);
}
