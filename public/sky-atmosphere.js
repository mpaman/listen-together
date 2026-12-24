import * as T from 'three';

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d');
}

function texture(ctx) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function gradient(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2*r, 2*r);
}

// ใช้พาโนรามาที่คำนวณแสงบนชั้นเมฆไว้แล้ว เพื่อลดภาระตอนเข้าด่านและระหว่างเล่น
export function sunset(scene) {
  const map = new T.TextureLoader().load(new URL('./sky-evening.webp', import.meta.url).href);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  const dome = new T.Mesh(new T.SphereGeometry(94,64,40),
    new T.MeshBasicMaterial({map, side:T.BackSide, fog:false, depthWrite:false}));
  scene.add(dome);
  return dome;
}

// ภาพฟ้าเดียวกันสำหรับให้โลหะสะท้อน
export function eveningEnv() {
  const env = new T.TextureLoader().load(new URL('./sky-evening.webp', import.meta.url).href);
  env.colorSpace = T.SRGBColorSpace;
  env.mapping = T.EquirectangularReflectionMapping;
  return env;
}

// ทะเลเมฆใต้ด่าน: ก้อนเมฆโปร่งหันหาผู้เล่น ขอบบนรับแดดเย็น ใต้ก้อนเป็นม่วง · จางเมื่อกล้องเข้าใกล้ ไม่บังทางโดด
export function cloudSea(scene, path, rand) {
  const ctx = canvas(256, 256);
  for (let i = 0; i < 70; i += 1) {
    const a = rand() * 6.283, d = Math.sqrt(rand()) * 78, r = 18 + rand() * 26 * (1 - d / 110);
    gradient(ctx, 128 + Math.cos(a) * d, 142 + Math.sin(a) * d * 0.5, r, ['#ffffff5c', '#ffffff2a', '#ffffff00']);
  }
  const count = 90, geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  const at = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const near = path[Math.floor(rand() * path.length)], side = rand() < 0.5 ? -1 : 1, off = 3 + rand() * 30;
    at.set([near.x + side * off, near.y - 5 - rand() * 9 - off * 0.05, near.z + (rand() - 0.5) * 12, 7 + rand() * 12], i * 4);
  }
  geo.setAttribute('at', new T.InstancedBufferAttribute(at, 4));
  geo.instanceCount = count;
  const mat = new T.ShaderMaterial({
    uniforms: { map: { value: texture(ctx) }, clock: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 at; uniform float clock; varying vec2 vUv; varying float vFar;
      void main(){ vUv = uv; vec3 c = at.xyz; c.x += sin(clock * 0.05 + at.w * 3.0) * 2.2; vec4 mv = viewMatrix * vec4(c, 1.0); vFar = -mv.z; mv.xy += position.xy * at.w * vec2(1.7, 1.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vFar;
      void main(){ float a = texture2D(map, vUv).a; float up = smoothstep(0.25, 0.8, vUv.y + (a - 0.5) * 0.3);
        vec3 c = mix(vec3(0.56, 0.45, 0.66), vec3(1.0, 0.84, 0.72), up);
        gl_FragColor = vec4(mix(c, vec3(0.76, 0.70, 0.86), smoothstep(20.0, 85.0, vFar) * 0.7), a * 0.62 * smoothstep(3.0, 11.0, vFar) * smoothstep(100.0, 60.0, vFar));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mat.uniforms.clock;
}

export function meadow(rand) {
  const ctx = canvas(512,512);
  ctx.fillStyle='#fffde6';
  ctx.fillRect(0,0,512,512);
  for(let i=0;i<2700;i++){
    ctx.fillStyle=i%2?'#69968457':'#dae09270';
    ctx.beginPath();
    ctx.ellipse(rand()*512,rand()*512,1+rand()*9,1+rand()*3,rand()*3,0,6.29);
    ctx.fill();
  }
  return texture(ctx);
}

export function glow(scene, color, x, y, z, size) {
  const ctx = canvas(64,64);
  gradient(ctx,32,32,32,['#ffffffca','#ffffff42','#ffffff00']);
  const halo = new T.Sprite(new T.SpriteMaterial({
    map:texture(ctx), color, blending:T.AdditiveBlending, depthWrite:false,
  }));
  halo.position.set(x,y,z);
  halo.scale.setScalar(size);
  scene.add(halo);
}

// รวมดอกย่อยเป็นช่อโปร่งหนึ่งแผ่น แทนการสร้าง mesh แยกทุกกลีบ
export function flowerMaterial(rand) {
  const ctx = canvas(256,256);
  for(let i=0;i<115;i++) {
    const angle = i*2.4, r = Math.sqrt(rand())*105;
    const x=128+Math.cos(angle)*r, y=128+Math.sin(angle)*r;
    const size=4+rand()*8;
    ctx.fillStyle = ['#ffd2e7','#fff5fb','#ffa9ca','#ffcfda'][i%4];
    for(let j=0;j<5;j++) {
      const a=j*1.257+angle;
      ctx.beginPath();
      ctx.ellipse(x+Math.cos(a)*size*.78,y+Math.sin(a)*size*.78,size,size*.64,a,0,6.29);
      ctx.fill();
    }
    ctx.fillStyle='#ffb34d';
    ctx.fillRect(x-2,y-2,4,4);
  }
  // หันช่อเข้าหากล้องเพื่อให้ดอกไม้ไม่กลายเป็นเส้นบางเมื่อมองจากด้านข้าง
  const material = new T.MeshBasicMaterial({map:texture(ctx),alphaTest:.48});
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += position.xy * vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
  return material;
}

export function cascadeMaterial() {
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`varying vec2 flow;
      void main(){
        flow=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 flow;
      uniform float clock;
      void main(){
        float v=flow.y-clock*.36;
        float u=flow.x+.013*sin(v*33.+flow.x*9.);
        float streak=sin(u*39.+sin(v*16.))*sin(v*17.+u*14.);
        float foam=pow(abs(streak),5.)+pow(abs(sin(u*18.+v*2.)),14.)*.46;
        float edge=smoothstep(.32,.5,abs(u-.5));
        vec3 water=mix(vec3(.11,.57,.77),vec3(.52,.93,.98),.42+.3*sin(u*22.+v*3.));
        float lip=1.-smoothstep(.04,.15,abs(flow.y-.08));
        gl_FragColor=vec4(mix(water,vec3(.95,1.,1.),clamp(foam+edge*.48+lip*.38,0.,1.)),
          (.81+.12*streak)*(1.-smoothstep(.45,1.,flow.y)));
      }`,
  });
}

export function cascade(scene,material,x,y,z,width) {
  const geo = new T.PlaneGeometry(1,1,10,40);
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++) {
    const v=1-uv.getY(i), u=uv.getX(i)-.5;
    uv.setY(i,v);
    const drop=Math.max(0,v-.075);
    const spill=.44*(1-Math.exp(-v*23))+.36*v;
    position.setXYZ(i, u*width*(1-.22*v),-.21*v-12*drop*drop,
      spill+.025*Math.sin(u*18));
  }
  const mesh = new T.Mesh(geo,material);
  mesh.position.set(x,y+.045,z);
  mesh.rotation.y=.59;
  scene.add(mesh);
}
