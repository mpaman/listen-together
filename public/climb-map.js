// ถ่ายความสูงของโมเดลจริงจากด้านบนด้วยการ์ดจอ แล้วส่งให้ climb-core.js ใช้เป็นพื้นยืน
// วัดจากของที่เห็นจึงยืนได้ทุกชิ้นโดยไม่ต้องจดขนาดซ้ำ และของที่เพิ่มทีหลังใช้ได้ทันที
import * as THREE from 'three';
import { createClimb, dropThin, HEADROOM, NONE } from './climb-core.js';

const CELL = 0.1;
const LAYERS = 3;
const SKY = 60; // ความสูงกล้อง เหนือทุกหลังคาและต้นไม้
const LOW = -50, SPAN = 100; // ช่วงความสูงที่เก็บลงสองช่องสี
const CLIMB_LAYER = 7;

const probe = () => new THREE.ShaderMaterial({
  uniforms: { uAbove: { value: null }, uPeel: { value: false } },
  blending: THREE.NoBlending, toneMapped: false,
  vertexShader: `varying float vY;
    void main() {
      vec4 p = vec4(position, 1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      p = modelMatrix * p;
      vY = p.y;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `varying float vY; uniform sampler2D uAbove; uniform bool uPeel;
    void main() {
      if (uPeel) {
        vec4 a = texelFetch(uAbove, ivec2(gl_FragCoord.xy), 0);
        float top = (floor(a.r * 255. + .5) * 256. + floor(a.g * 255. + .5)) / 65535. * ${SPAN.toFixed(1)} + ${LOW.toFixed(1)};
        if (a.a < .5 || vY > top - ${HEADROOM.toFixed(2)}) discard;
      }
      float v = floor(clamp((vY - ${LOW.toFixed(1)}) / ${SPAN.toFixed(1)}, 0., 1.) * 65535. + .5);
      gl_FragColor = vec4(floor(v / 256.) / 255., mod(v, 256.) / 255., 0., 1.);
    }`,
});

// ของนุ่มหรือโปร่งยืนไม่ได้: ใบไม้ หญ้า น้ำ แสง ป้าย
function isSolid(o, skip) {
  if (!o.isMesh || o.isSkinnedMesh || skip.has(o)) return false;
  return [o.material].flat().every((m) => !m.isShaderMaterial && !m.transparent && !(m.alphaTest > 0) && !m.userData.pal && m.side !== THREE.BackSide);
}

// roots = กลุ่มของในแมพ · bounds = { x0, x1, z0, z1 } · skip = พื้นดินที่มีสูตรความสูงของตัวเองแล้ว
export async function captureClimb(renderer, roots, bounds, floorAt, skip = []) {
  const w = Math.ceil((bounds.x1 - bounds.x0) / CELL), h = Math.ceil((bounds.z1 - bounds.z0) / CELL);
  const camera = new THREE.OrthographicCamera(-w * CELL / 2, w * CELL / 2, h * CELL / 2, -h * CELL / 2, 0.1, SKY - LOW);
  camera.up.set(0, 0, -1);
  camera.position.set(bounds.x0 + w * CELL / 2, SKY, bounds.z0 + h * CELL / 2);
  camera.lookAt(camera.position.x, 0, camera.position.z);
  camera.updateMatrixWorld();
  camera.layers.set(CLIMB_LAYER);

  const stage = new THREE.Scene(); // ยืมของมาวาดโดยไม่ย้ายพ่อแม่เดิม
  const material = stage.overrideMaterial = probe();
  stage.matrixWorldAutoUpdate = false;
  stage.children.push(...roots);
  const excluded = new Set(skip);
  const targets = Array.from({ length: LAYERS }, () => new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }));

  function draw(target, above) {
    const shown = roots.map((r) => r.visible), marked = [];
    for (const root of roots) {
      root.visible = true;
      root.traverse((o) => { if (isSolid(o, excluded)) { o.layers.enable(CLIMB_LAYER); marked.push(o); } });
    }
    const keep = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadow: renderer.shadowMap.autoUpdate };
    renderer.shadowMap.autoUpdate = false;
    material.uniforms.uPeel.value = Boolean(above);
    material.uniforms.uAbove.value = above?.texture ?? null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(stage, camera);
    renderer.setRenderTarget(keep.target);
    renderer.setClearColor(keep.color, keep.alpha);
    renderer.shadowMap.autoUpdate = keep.shadow;
    for (const o of marked) o.layers.disable(CLIMB_LAYER);
    roots.forEach((r, i) => { r.visible = shown[i]; });
  }

  try {
    const layers = [];
    const pixels = new Uint8Array(w * h * 4);
    for (const [k, target] of targets.entries()) {
      draw(target, targets[k - 1]);
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, w, h, pixels);
      const heights = new Float32Array(w * h);
      for (let row = 0; row < h; row += 1) { // แถวแรกของภาพคือ z มากสุด
        for (let x = 0, from = row * w * 4, to = (h - 1 - row) * w; x < w; x += 1, from += 4, to += 1) {
          heights[to] = pixels[from + 3] ? (pixels[from] * 256 + pixels[from + 1]) / 65535 * SPAN + LOW : NONE;
        }
      }
      layers.push(dropThin(heights, w, h));
    }
    return createClimb({ x0: bounds.x0, z0: bounds.z0, w, h, cell: CELL }, layers, floorAt);
  } finally {
    material.dispose();
    for (const t of targets) t.dispose();
    stage.children.length = 0;
  }
}
