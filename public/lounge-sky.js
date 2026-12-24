// ฟ้า แสง ฝน ของลาน ตามเวลาและอากาศจริง (ค่าทั้งหมดคิดใน sky-core.js · ที่นี่แค่วาด)
// - ฟ้า: โดมใบเดียวคิดใน shader (ไล่สี ดวงอาทิตย์/จันทร์ ดาว เมฆ) = 1 draw call และคิดเฉพาะพิกเซลที่เห็นฟ้า
// - ฝน: เม็ดฝนขยับใน vertex shader ล้วน (CPU แค่ส่งเวลา) · วงน้ำกระเซ็นใช้ instanced ก้อนเดียว
import * as THREE from 'three';
import { icon } from './icons.js';
import { WATER_Y } from './lounge-terrain.js';
import { ARENA_MIN, atHour, hexOf, PLACE, skyState, weatherIcon, weatherLabel } from './sky-core.js';

const RAIN_MAX = 1500;
const RAIN_BOX = { w: 30, h: 18 };
const SPLASH_MAX = 44;
const SPLASH_LIFE = 0.32;
const LIGHT_DIST = 22;
const LAMP_OFF = new THREE.Color(0xcfc7a8);
const LAMP_ON = new THREE.Color(0xfee761);
const FLASH_GAP = [7, 16]; // ฟ้าแลบห่างกันกี่วินาที (ไม่ถี่ กันคนแพ้แสงกะพริบ)

// ---------- โดมฟ้า ----------
function buildDome(scene) {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uKey: { value: new THREE.Color() },
    uDisc: { value: new THREE.Vector3(0, 1, 0) }, uDiscI: { value: 0 }, uMoon: { value: 0 },
    uStar: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uLow, uKey, uDisc;
      uniform float uDiscI, uMoon, uStar, uCloud, uTime, uFlash;
      float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uLow, uTop, smoothstep(0.0, 0.55, d.y));
        if (uStar > 0.01 && d.y > 0.02) {
          vec3 p = d * 120.0; vec3 cell = floor(p); float h = hash3(cell);
          if (h > 0.982) c += uStar * smoothstep(0.02, 0.2, d.y) * (1.0 - smoothstep(0.0, 0.45, length(fract(p) - 0.5))) * (0.5 + 0.5 * sin(uTime * 1.3 + h * 900.0));
        }
        float a = dot(d, uDisc);
        float edge = mix(0.9978, 0.9986, uMoon);
        c += uKey * uDiscI * mix(0.35 * pow(max(a, 0.0), 24.0), 0.12 * pow(max(a, 0.0), 40.0), uMoon);
        c = mix(c, mix(uKey, vec3(0.93, 0.95, 1.0), uMoon), uDiscI * smoothstep(edge - 0.0006, edge, a) * smoothstep(-0.02, 0.01, d.y));
        if (uCloud > 0.02 && d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.18) * 1.5 + uTime * 0.012;
          float n = noise(uv) * 0.55 + noise(uv * 2.1 + 4.7) * 0.3 + noise(uv * 4.3 + 9.1) * 0.15;
          float cov = smoothstep(0.72 - uCloud * 0.5, 0.95 - uCloud * 0.35, n) * smoothstep(0.0, 0.16, d.y);
          c = mix(c, uLow * 0.85 + vec3(0.03) + uFlash * 0.5, cov * 0.8);
        }
        c += uFlash * vec3(0.22, 0.25, 0.34);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10; // วาดก่อนทุกอย่าง (ไม่เขียน depth) ฉากจึงทับได้เสมอ
  scene.add(mesh);
  return { mesh, uniforms };
}

// ---------- เม็ดฝน ----------
function buildRain(scene, max) {
  const seed = new Float32Array(max * 4 * 3);
  const corner = new Float32Array(max * 4 * 2);
  const index = new Uint16Array(max * 6);
  for (let i = 0; i < max; i += 1) {
    const s = [Math.random(), Math.random(), Math.random()];
    for (let v = 0; v < 4; v += 1) {
      seed.set(s, (i * 4 + v) * 3);
      corner.set([v & 1 ? 1 : -1, v >> 1], (i * 4 + v) * 2);
    }
    const b = i * 4;
    index.set([b, b + 1, b + 2, b + 2, b + 1, b + 3], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const uniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uWind: { value: 0 }, uColor: { value: new THREE.Color() }, uOpacity: { value: 0.4 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 corner;
      uniform float uTime, uWind;
      uniform vec3 uCenter;
      varying float vEnd;
      const vec2 BOX = vec2(${RAIN_BOX.w.toFixed(1)}, ${RAIN_BOX.h.toFixed(1)});
      void main() {
        vec3 dir = normalize(vec3(uWind * 0.35, -1.0, uWind * 0.12));
        float fall = position.y * BOX.y + uTime * (15.0 + position.x * 4.0);
        vec3 p = vec3(position.x * BOX.x, 0.0, position.z * BOX.x);
        // ตำแหน่งยึดกับโลก (ไม่ไหลตามกล้อง) แล้ววนกลับเข้ากล่องรอบผู้เล่น
        p.xz += dir.xz / -dir.y * mod(fall, BOX.y);
        p.xz = uCenter.xz + mod(p.xz - uCenter.xz + BOX.x * 0.5, BOX.x) - BOX.x * 0.5;
        p.y = uCenter.y - 1.0 + BOX.y - mod(fall, BOX.y);
        vec3 side = normalize(cross(dir, cameraPosition - p));
        float dist = length(cameraPosition - p);
        p += side * corner.x * 0.0011 * max(dist, 5.0) - dir * corner.y * 0.55;
        vEnd = corner.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vEnd;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * (1.0 - vEnd * 0.75));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return { mesh, geo, uniforms };
}

// วงน้ำกระเซ็นบนพื้น (โตขึ้นแล้วหาย) · สุ่มจุดรอบผู้เล่น วางที่ระดับพื้นจริง (ในสระ = ผิวน้ำ)
function buildSplash(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.7, 1, 10).rotateX(-Math.PI / 2), mat, SPLASH_MAX);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const drops = Array.from({ length: SPLASH_MAX }, (_, i) => ({ age: (i / SPLASH_MAX) * SPLASH_LIFE, x: 0, y: -50, z: 0 }));
  const m = new THREE.Matrix4();
  return {
    mesh,
    update(dt, focus, count, groundAt) {
      drops.forEach((d, i) => {
        d.age += dt;
        if (d.age >= SPLASH_LIFE) {
          d.age %= SPLASH_LIFE;
          const r = 11 * Math.sqrt(Math.random());
          const a = Math.random() * Math.PI * 2;
          d.x = focus.x + Math.cos(a) * r;
          d.z = focus.z + Math.sin(a) * r;
          d.y = Math.max(WATER_Y, groundAt(d.x, d.z)) + 0.03;
        }
        const s = i < count ? 0.03 + 0.12 * (d.age / SPLASH_LIFE) : 0;
        mesh.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(d.x, d.y, d.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- ป้ายเวลา + อากาศ มุมซ้ายบน ----------
function buildChip(container) {
  // ป้ายนี้เป็นปุ่มเปิดแผงแมพและเวลาด้วย (อยู่ใน index.html) จึงไม่ต้องมีปุ่มเพิ่มบนฉาก
  const node = container.querySelector('.lounge-sky');
  const text = node.querySelector('span');
  node.title = `แมพและเวลา · อากาศจริงของ${PLACE.name} (Open-Meteo)`;
  const clock = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: PLACE.tz });
  let shown = '';
  return {
    node,
    set(now, state, weather, manual) {
      const name = weatherIcon(state.kind, state.alt);
      const temp = Number.isFinite(weather?.temp) ? ` ${Math.round(weather.temp)}°` : '';
      const label = `${manual ? 'ตั้งเอง' : PLACE.name} ${clock.format(now)}${state.kind ? ` · ${weatherLabel(state.kind, state.rain)}${temp}` : ''}`;
      if (shown === name + label) return;
      shown = name + label;
      node.querySelector('.icon.is-weather')?.remove();
      node.prepend(icon(name, 'icon is-weather'));
      text.textContent = label;
    },
  };
}

// ค่าที่ไล่ให้นุ่ม (ฝนเริ่ม/หยุดไม่โผล่พรวด) · ที่เหลือเอาตามเป้าเลย
const SMOOTH = ['alt', 'east', 'top', 'low', 'amb', 'key', 'ambI', 'keyI', 'star', 'lamp', 'light', 'disc', 'discI', 'cloud', 'rain', 'wind', 'fogNear', 'fogFar'];
const ease = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);

export function createSky({ scene, container, sun, hemi, lamps, softwareGpu, reducedMotion, serverNow }) {
  const dome = buildDome(scene);
  const rain = buildRain(scene, softwareGpu ? 200 : RAIN_MAX);
  const splash = buildSplash(scene);
  const chip = buildChip(container);
  const rainMax = softwareGpu ? 200 : RAIN_MAX;
  let detail = 1; // คุณภาพต่ำ = เม็ดฝนน้อยลง
  const light = new THREE.Vector3(8, 18, 10);
  const disc = new THREE.Vector3();
  let weather = null;
  let fake = null; // ?debug: { now, weather }
  let cur = null;
  let target = null;
  let nextAt = 0;
  let wasArena = false;
  let flash = 0;
  let flashIn = FLASH_GAP[0];
  let time = 0;

  let hour = null; // เวลาที่เครื่องนี้ตั้งเอง · null = ตามจริง
  const nowMs = () => fake?.now ?? (hour === null ? serverNow() : atHour(serverNow(), hour));
  const weatherNow = () => (fake && 'weather' in fake ? fake.weather : weather);
  function retarget() {
    target = skyState(nowMs(), weatherNow());
    chip.set(nowMs(), target, weatherNow(), hour !== null);
  }
  function snap() {
    cur = null;
    nextAt = 0;
  }

  function tickFlash(dt, inArena) {
    flash = Math.max(0, flash - dt * 2.2);
    if (!target.storm || inArena || reducedMotion.matches) return;
    flashIn -= dt;
    if (flashIn > 0) return;
    flash = 1;
    flashIn = FLASH_GAP[0] + Math.random() * (FLASH_GAP[1] - FLASH_GAP[0]);
  }

  function paint(inArena, city) {
    const low = hexOf(cur.low);
    scene.background.setHex(low);
    scene.fog.color.setHex(low);
    // เมืองรอบดาดฟ้าไกลราว 40-160 ม. หมอกต้องกลืนตึกไกลให้ซ้อนเป็นชั้น
    scene.fog.near = inArena ? 26 : cur.fogNear * (city ? 0.75 : 1);
    scene.fog.far = inArena ? 46 : cur.fogFar * (city ? 0.95 : 1);
    hemi.color.setHex(hexOf(cur.amb));
    hemi.intensity = (inArena ? Math.max(cur.ambI, ARENA_MIN.ambI) : cur.ambI) + flash * 0.9;
    sun.color.setHex(hexOf(cur.key));
    sun.intensity = inArena ? Math.max(cur.keyI, ARENA_MIN.keyI) : cur.keyI;
    light.fromArray(cur.light).normalize().multiplyScalar(LIGHT_DIST);
    for (const { light: lamp, bulb } of lamps) {
      if (lamp) lamp.intensity = 1 + 15 * cur.lamp; // โคมเล็กมีแต่หลอดเรืองแสง ไม่มีไฟจริง (ไฟเยอะ = ทุกผิวคิดแสงหนักขึ้น)
      bulb.color.lerpColors(LAMP_OFF, LAMP_ON, cur.lamp);
    }
    const u = dome.uniforms;
    u.uTop.value.setHex(hexOf(cur.top));
    u.uLow.value.setHex(low);
    u.uKey.value.setHex(hexOf(cur.key));
    u.uDisc.value.copy(disc.fromArray(cur.disc).normalize());
    u.uDiscI.value = cur.discI;
    u.uMoon.value = target.moon ? 1 : 0;
    u.uStar.value = cur.star;
    u.uCloud.value = cur.cloud;
    u.uTime.value = time;
    u.uFlash.value = flash;
  }

  return {
    current: () => cur,
    light, // ทิศแสงหลัก (lounge.js บวกกับจุดที่กล้องตาม)
    setWeather(next) {
      weather = next ?? null;
      nextAt = 0;
    },
    // ฉากอื่นที่มีท้องฟ้าของตัวเอง: เก็บโดม ฝน และป้ายอากาศไว้ก่อน update รอบถัดไปเปิดคืนเอง
    hide(on) {
      if (on) dome.mesh.visible = rain.mesh.visible = splash.mesh.visible = false;
    },
    setDetail(v) {
      detail = v;
    },
    setHour(next) {
      hour = next;
      nextAt = 0;
    },
    override(next) {
      fake = next;
      snap();
    },
    state: () => ({ ...cur, alt: target?.alt, kind: target?.kind, moon: target?.moon, sunI: sun.intensity, hemiI: hemi.intensity, drops: rain.mesh.visible ? rain.geo.drawRange.count / 6 : 0 }),
    update(dt, t, { camera, focus, inArena, city = false, snowy = false, groundAt }) {
      // เวลาเดินวนทุกชั่วโมง กัน float ใน shader หยาบลงเมื่อเปิดทิ้งไว้ทั้งวัน
      time = (time + dt) % 3600;
      if (t >= nextAt) {
        nextAt = t + 1000;
        retarget();
      }
      if (inArena !== wasArena) {
        wasArena = inArena;
        chip.node.hidden = inArena;
      }
      const flip = cur && cur.moon !== target.moon; // สลับแดด/จันทร์: ทิศต้องกระโดด ห้ามไล่ผ่านกลางฟ้า
      if (!cur) cur = { ...target };
      const k = 1 - Math.exp(-dt * 0.8);
      for (const key of SMOOTH) cur[key] = ease(cur[key], target[key], k);
      if (flip) Object.assign(cur, { light: target.light, disc: target.disc, moon: target.moon });
      tickFlash(dt, inArena);
      paint(inArena, city);
      dome.mesh.visible = inArena || softwareGpu; // ลานกับดาดฟ้าใช้ฟ้าที่มีเมฆเป็นก้อนใน lounge-detail.js
      cur.phase = target.phase;
      cur.flash = flash;
      dome.mesh.position.copy(camera.position);

      const wet = inArena || snowy ? 0 : cur.rain;
      rain.mesh.visible = wet > 0.02;
      splash.mesh.visible = rain.mesh.visible && !softwareGpu;
      if (!rain.mesh.visible) return;
      const calm = reducedMotion.matches ? 0.4 : 1;
      rain.geo.setDrawRange(0, Math.round(rainMax * wet * calm * detail) * 6);
      rain.uniforms.uTime.value = time;
      rain.uniforms.uCenter.value.copy(focus);
      rain.uniforms.uWind.value = cur.wind;
      // สีเม็ดฝนสว่างกว่าฟ้านิดหน่อย (กลางคืนไม่ขาวโพลน กลางวันไม่กลืนพื้น)
      rain.uniforms.uColor.value.setHex(hexOf(cur.amb));
      rain.uniforms.uOpacity.value = 0.3 + 0.15 * (1 - cur.lamp);
      if (splash.mesh.visible) splash.update(dt, focus, Math.round(SPLASH_MAX * wet * calm * detail), groundAt);
    },
  };
}
