// ช่องเก็บชิ้นภาพแบบวน: จองครั้งเดียวตอนเริ่ม ทั้งชุดวาดด้วยคำสั่งเดียว ไม่สร้างหรือทิ้งของระหว่างสู้
// การเคลื่อนที่คิดในการ์ดจอจากเวลาเกิด ฝั่ง JS เขียนข้อมูลแค่ตอนเกิดเท่านั้น
import * as THREE from 'three';

export const DEAD = -1e6;

// สีออกแบบทับของข้างหลังด้วยความทึบ แล้วบวกแกนสว่างเพิ่ม → เนื้อสีไม่หายบนพื้นขาวแบบแสงบวกล้วน
export const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  toneMapped: false,
  side: THREE.DoubleSide,
};
// แปลงเป็นสีจอแยกเนื้อกับแกน เพราะผสมบนจอเลย (ไม่มี bloom) กับผ่าน composer ต้องได้ภาพเดียวกัน
export const COMPOSE = /* glsl */ `
vec4 compose(vec3 body, float a, vec3 core, float c) {
  vec3 b = linearToOutputTexel(vec4(body, 1.)).rgb;
  vec3 g = linearToOutputTexel(vec4(core, 1.)).rgb;
  float k = clamp(c, 0., 1.);
  return vec4(b * a * (1. - k) + g * k, max(a, k * .85));
}
`;

export function createSlots(base, names, cap) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  for (const [k, v] of Object.entries(base.attributes)) geo.setAttribute(k, v);
  const data = names.map((name) => {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, attr);
    return attr;
  });
  geo.instanceCount = cap;
  const until = new Float64Array(cap).fill(DEAD);
  let next = 0;
  let top = 0; // ช่องสูงสุดที่เคยใช้ ไม่ต้องให้การ์ดจอไล่ช่องว่างท้ายแถว
  return {
    geo,
    until,
    // หาช่องที่หมดอายุแล้วก่อน เต็มจริงค่อยทับอันเก่าสุดตามลำดับวน
    take(now) {
      for (let i = 0; i < cap; i += 1) {
        const k = (next + i) % cap;
        if (until[k] < now) {
          next = k;
          break;
        }
      }
      const slot = next;
      next = (next + 1) % cap;
      top = Math.max(top, slot + 1);
      geo.instanceCount = top;
      return slot;
    },
    put(slot, a, x, y, z, w) {
      const attr = data[a];
      attr.array[slot * 4] = x;
      attr.array[slot * 4 + 1] = y;
      attr.array[slot * 4 + 2] = z;
      attr.array[slot * 4 + 3] = w;
      attr.addUpdateRange(slot * 4, 4);
      attr.needsUpdate = true;
    },
    get: (slot, a, c) => data[a].array[slot * 4 + c],
    // เรียกหลังวาด ให้รอบหน้าส่งเฉพาะช่องที่แก้ใหม่
    flushed() {
      for (const attr of data) attr.clearUpdateRanges();
    },
    alive(now) {
      let n = 0;
      for (let i = 0; i < top; i += 1) if (until[i] >= now) n += 1;
      return n;
    },
    clear() {
      until.fill(DEAD);
      top = 0;
      next = 0;
      geo.instanceCount = 0;
    },
  };
}
