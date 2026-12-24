// แสงหลังตัวและของที่ปลิวตามปีก: นางฟ้า = รัศมีทองกับขนขาว · ปีกดำ = สุริยุปราคา ขนดำ ควัน · หงส์ = ม่านแสงเหนือกับดาว
import * as T from 'three';
import { clamp, smooth } from './lounge-motion-pose.js';
import { featherTexel, hash } from './lounge-wing-feather.js';

const DROPS = 18, PUFFS = 16;
const made = {};
function pixels(name, width, height, paint) {
  if (made[name]) return made[name];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    data.set(paint((x + .5) / width * 2 - 1, (y + .5) / height).map(n => Math.round(clamp(n) * 255)), (y * width + x) * 4);
  }
  const map = new T.DataTexture(data, width, height, T.RGBAFormat);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return made[name] = map;
}
const featherDrop = (kind) => pixels('drop-' + kind, 32, 96, (u, v) => {
  const [shade, gold, spot, alpha] = featherTexel(u, v, kind);
  const k = shade * (1 - .5 * spot);
  return [k, k * (1 - .25 * gold), k * (1 - .55 * gold), alpha];
});
const star = () => pixels('star', 48, 48, (u, v) => {
  const y = v * 2 - 1, cross = .018 / (Math.abs(u * y) + .018) * (1 - Math.hypot(u, y));
  return [1, 1, 1, Math.max(0, cross + .5 * (1 - 3 * Math.hypot(u, y)))];
});
export const softLight = () => pixels('soft', 32, 32, (u, v) => {
  const fade = Math.max(0, 1 - Math.hypot(u, v * 2 - 1));
  return [1, 1, 1, .60 * fade ** 3 + .40 * fade ** 8];
});

const glow = {
  vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float uTime,uGlow,uBurst,uKind;uniform vec3 uColor,uEdge;varying vec2 vP;
    float line(float r,float at,float w){return smoothstep(w,0.,abs(r-at));}
    void main(){float r=length(vP),a=atan(vP.y,vP.x);vec3 hue=uColor;float body;
      if(uKind<.5){
        float beam=pow(abs(cos(a*8.+uTime*.35)),26.)+.6*pow(abs(cos(a*12.-uTime*.22)),40.);
        float beads=smoothstep(.75,1.,cos(a*24.+uTime*.5))*line(r,.68,.022);
        body=line(r,.52,.014)+.6*line(r,.60,.008)+.8*beads+beam*smoothstep(.60,.64,r)*smoothstep(1.10,.66,r)*.6;
      }else if(uKind<1.5){
        float crescent=.25+.75*pow(.5+.5*cos(a-1.2-uTime*.25),3.);
        float wisp=pow(abs(sin(a*3.+sin(a*5.-uTime*.7)*.9+uTime*.4)),9.);
        body=line(r,.56,.020)*crescent*1.3+smoothstep(.55,.58,r)*exp(-(r-.56)*7.)*(.20+.55*wisp)*crescent;
      }else{
        float fold=a*7.+sin(a*3.+uTime*.6)*1.8+uTime*.5;
        float veil=smoothstep(.50,.56,r)*exp(-(r-.54)*3.6)*(.35+.65*pow(.5+.5*sin(fold),2.));
        float points=pow(abs(cos(a*4.-uTime*.18)),60.)*smoothstep(1.1,.5,r)*smoothstep(.40,.54,r);
        body=line(r,.54,.012)+veil*.75+points*.8;
        hue=mix(uColor,uEdge,.5+.5*sin(a*2.+uTime*.5+r*3.));
      }
      float wave=line(r,.30+.88*(1.-uBurst),.05)*uBurst*uBurst;
      if(uKind>1.5) wave+=.6*line(r,.12+.88*(1.-uBurst),.03)*uBurst;
      float k=(body*uGlow+wave*1.4)*smoothstep(1.2,1.,r);
      if(k<.004) discard;
      gl_FragColor=vec4(hue*k,k);}`,
};

export function createAura(kind) {
  const group = new T.Group();
  group.name = 'wing-aura';
  const halo = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), new T.ShaderMaterial({
    ...glow, uniforms: { uTime: { value: 0 }, uGlow: { value: 0 }, uBurst: { value: 0 }, uKind: { value: kind }, uColor: { value: new T.Color() }, uEdge: { value: new T.Color() } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
  }));
  halo.position.set(0, 1.52, -.62);
  const stars = kind === 2;
  const falling = new T.InstancedMesh(stars ? new T.PlaneGeometry(.17, .17) : new T.PlaneGeometry(.085, .27), new T.MeshBasicMaterial(stars
    ? { map: star(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }
    : { map: featherDrop(kind ? 'blade' : 'angel'), alphaTest: .4, side: T.DoubleSide }), DROPS);
  falling.frustumCulled = false;
  group.add(halo, falling);
  let smoke = null;
  if (kind === 1) {
    smoke = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: softLight(), color: 0x0d0f1c, size: .85, transparent: true, depthWrite: false, opacity: 0 }));
    smoke.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(T.DynamicDrawUsage));
    smoke.frustumCulled = false;
    group.add(smoke);
  }
  const matrix = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(), at = new T.Vector3(), size = new T.Vector3();

  function drift(clock, on, cruise) {
    for (let i = 0; i < DROPS; i++) {
      // เกิดบนปีก แล้วแกว่งร่วงลงไปข้างหลัง บินเร็วยิ่งลากยาว
      const t = (clock * (.20 + .05 * hash(i)) + hash(i, 2)) % 1, side = i % 2 ? 1 : -1;
      const sway = Math.sin(clock * 2.1 + i * 1.7), fall = stars ? .5 : 1.9;
      at.set(side * (.5 + 1.5 * hash(i, 4)) + .16 * sway, 2.2 - 1.3 * hash(i, 5) - fall * t, -.75 - (.35 + 2.1 * cruise) * t);
      if (stars) turn.setFromEuler(euler.set(0, 0, clock * .6 + i));
      else turn.setFromEuler(euler.set(1.1 + .5 * sway, clock * .8 + i, .7 * sway + i));
      const twinkle = stars ? .55 + .45 * Math.sin(clock * 5 + i * 2.3) : 1;
      const grow = on * smooth(t / .12) * smooth((1 - t) / .25) * twinkle;
      falling.setMatrixAt(i, matrix.compose(at, turn, size.setScalar(Math.max(.001, grow))));
    }
    falling.instanceMatrix.needsUpdate = true;
  }
  function billow(clock, strength, cruise) {
    smoke.visible = strength > .02;
    if (!smoke.visible) return;
    smoke.material.opacity = .34 * Math.min(1, strength);
    const { position } = smoke.geometry.attributes;
    for (let i = 0; i < PUFFS; i++) {
      const t = (clock * .32 + hash(i, 8)) % 1, side = i % 2 ? 1 : -1;
      position.setXYZ(i, side * (.35 + 1.3 * hash(i, 6) + .3 * t), 1.7 - 1.0 * hash(i, 7) - .7 * t, -.72 - (.3 + 1.8 * cruise) * t);
    }
    position.needsUpdate = true;
  }
  function update(open, clock, { on = 0, burst2 = 0, cruise = 0 } = {}) {
    const u = halo.material.uniforms;
    u.uTime.value = clock;
    u.uGlow.value = on * open * 1.05 + .7 * burst2;
    u.uBurst.value = burst2;
    halo.visible = u.uGlow.value > .01;
    falling.visible = on > .05;
    if (falling.visible) drift(clock, on, cruise);
    if (smoke) billow(clock, on * open * .8 + burst2, cruise);
  }
  return {
    group, update,
    setColor(light, edge, feather) {
      halo.material.uniforms.uColor.value.copy(light);
      halo.material.uniforms.uEdge.value.copy(edge);
      falling.material.color.copy(stars ? light : feather);
    },
    dispose() { for (const o of [halo, falling, smoke]) { o?.geometry.dispose(); o?.material.dispose(); } falling.dispose(); },
  };
}
