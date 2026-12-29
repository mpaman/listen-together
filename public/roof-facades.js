// ผนังโค้งและยอดเฉียงใช้แผ่นกระจกที่แชร์วัสดุเดียวกัน ระยะบนผิวเป็นเมตรจึงไม่ยืดหน้าต่างตามความสูง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STREET } from './roof-district.js';

// ภาพสะท้อนใช้ท้องฟ้าของลานร่วมกับเงาตึกหลายระยะ ไม่ต้องวาดฉากทั้งเมืองซ้ำหกด้าน
const OPTICS = `
  varying vec4 vPanel;
  varying vec3 vSite;
  flat varying float vSeed;
  uniform float uNight, uRich;
  uniform mat4 modelMatrix;
  uniform sampler2D tNoise;

  float roomSeed(vec2 p) {
    vec3 k = fract(p.xyx * vec3(.1031,.1030,.0973));
    k += dot(k,k.yzx+33.33);
    return fract((k.x+k.y)*k.z);
  }
  float rim(float x, float w, float aa) {
    return 1.0-smoothstep(w-aa,w+aa,abs(x));
  }

  // กระจกแต่ละบานโก่งตามขอบเล็กน้อย รอยต่อจึงหักภาพตึกแต่ติดอยู่กับกรอบเวลาเลื่อนกล้อง
  vec3 bentRay(vec3 ray,vec2 uv,vec2 key,float detail) {
    vec2 p = uv*2.0-1.0;
    vec2 warp = p*p*p*0.006 + (key-0.5)*0.015;
    vec3 side = vec3(-ray.z,0.0,ray.x);
    return normalize(ray + detail*(side*warp.x+vec3(0.,warp.y,0.)));
  }

  // ฉายแนวเมืองบนกระจกจากตำแหน่งผิวจริงเพื่อให้เกิดระยะเหลื่อมระหว่างชั้นล่างกับยอดตึก
  vec3 skyline(vec3 ray,vec3 sky,float detail) {
    float az = atan(ray.x,ray.z);
    float u = az*5.4+dot(vSite.xz,vec2(ray.z,-ray.x))*0.026;
    float b = roomSeed(vec2(floor(u),1.0));
    float height = 47.+120.*b;
    float dist = 90.+b*52.;
    float y = vSite.y + ${(-STREET).toFixed(1)} + dist*ray.y;
    float dy = max(fwidth(y),0.06);
    float roof = height - 4.*step(.34,abs(fract(u)-.5));
    float mask = 1.0-smoothstep(roof-dy,roof+dy,y);
    vec2 q = vec2(u*13.,y/3.5);
    vec2 f = fract(q);
    float shade = roomSeed(floor(q));
    float slab = smoothstep(.65,.78,f.y);
    float vertical = smoothstep(.07,.12,f.x);
    vec3 wall = mix(vec3(.055,.081,.115),vec3(.32,.30,.27),b);
    wall *= mix(.7, (.42+.5*shade+slab*.58)*(.63+.37*vertical),detail);
    wall *= .55+.45*smoothstep(0.,85.,y);
    wall = mix(wall,wall*.09+step(.83,shade)*vec3(.35,.16,.054)*(1.-slab)*vertical*detail,uNight);
    return mix(sky,wall+sky*.12,mask*.92);
  }

  vec3 roseGlass(vec3 ray, vec3 sky,float detail) {
    // สันอาคารกับระเบียงโค้งของโรงแรมฝั่งตรงข้าม มีชั้นบังแดด คาน และกรอบกระจกแยกกัน
    float slope = max(.24,-ray.z);
    float x = vSite.x + 46.*ray.x/slope;
    float bend = abs(x-41.);
    float depth = 46.+bend*.39+max(0.,bend-16.)*.42;
    float y = vSite.y+${(-STREET).toFixed(1)}+depth*ray.y/slope;
    float high = 34.8 - .035*bend - .75*step(24.,bend);
    float top = (1.-smoothstep(high-.14,high+.14,y))*(1.-smoothstep(31.8,32.,bend));
    vec2 p = vec2(x*.6,y/2.87);
    vec2 f = fract(p);
    float id = roomSeed(floor(p));
    float pane = smoothstep(.13,.20,f.y)*(1.-smoothstep(.40,.45,f.y));
    float lip = rim(f.y-.49,.035,.02);
    float join = rim(f.x-.5,.023,.018);
    vec3 rose = mix(vec3(.24,.16,.36),vec3(.89,.48,.59),smoothstep(-.05,.39,ray.y));
    vec3 window = vec3(.065,.055,.125)*(.55+id*1.6+join*.6);
    vec3 stone = mix(vec3(.69,.29,.27),vec3(1.,.56,.4),smoothstep(0.,42.,x));
    stone *= (.65+.35*smoothstep(.40,.76,f.y)+.16*lip-.11*join);
    vec3 facade = mix(stone,window,pane);
    facade *= .84+.16*step(41.,x);
    float tower = smoothstep(69.,70.,x)*(1.-smoothstep(41.,42.,y));
    vec3 blue = mix(vec3(.04,.10,.20),vec3(.65,.33,.28),.25+pane*.45+join*.26);
    vec3 city = mix(mix(rose,blue,tower),facade,top*detail);
    return mix(city*.89+sky*.19,city*.13+pane*step(.72,id)*vec3(.63,.31,.12)*top,uNight);
  }

  // ม่านพับและกรอบวงกบแยกจากผิวกระจก ระยะยุบของห้องอิงทิศการมอง
  vec3 roomInterior(vec2 uv,vec2 key,vec3 eye,float detail,float hotel) {
    vec2 p = uv+clamp(eye.xy*.18,vec2(-.21),vec2(.21));
    float shade = smoothstep(.0,.32,min(p.x,1.-p.x))*smoothstep(.03,.42,min(p.y,1.-p.y));
    float fold = .62+.24*sin(uv.x*97.+key.y*7.)+.12*sin(uv.x*158.);
    float width = .035+.28*key.y+.15*step(.81,key.x);
    float curtain = 1.-smoothstep(width,width+.02,min(uv.x,1.-uv.x));
    float blind = smoothstep(.95-.68*key.x,.97-.68*key.x,uv.y)*step(.52,key.y);
    float cloth = mix(blind*(.84+.14*sin(uv.y*105.)),curtain*fold,hotel);
    float light = rim(p.y-.67,.023,.021)*rim(p.x-.48,.22,.035);
    vec3 interior = vec3(.25,.22,.19)*(.28+.72*shade)+vec3(.67,.68,.64)*light;
    interior = mix(interior,vec3(.75,.66,.54)*cloth,step(.02,cloth));
    return mix(vec3(.25),interior,detail);
  }
`;
const GLASS = `
  float kind = floor(vPanel.z+.5);
  bool rose = kind==1., hotel = kind==2., porcelain = kind==3., teal = kind==4.;
  vec2 p = vPanel.xy / vec2(rose ? 2.6 : (hotel ? 3.55 : 1.68),vPanel.w);
  vec2 f = fract(p), aa = max(fwidth(p)*.52,vec2(.0006));
  vec2 edge = min(f,1.-f);
  float detail = 1.-smoothstep(.08,.36,max(aa.x,aa.y));
  vec2 seed = floor(p) + vec2(vSeed,0.);
  vec2 key = vec2(roomSeed(seed),roomSeed(seed+vec2(71.,9.)));
  vec3 V = normalize(vViewPosition);
  float grazing = pow(1.-clamp(dot(V,normal),0.,1.),3.);
  vec3 world = inverseTransformDirection(reflect(-V,normal),viewMatrix);
  vec3 ray = bentRay(world*mat3(modelMatrix),f,key,detail);
  vec3 sky = mix(vec3(.64,.7,.77),vec3(.115,.39,.78),smoothstep(0.,.84,ray.y))*(1.-.95*uNight);
  #ifdef USE_ENVMAP
    vec3 dome = getIBLRadiance(V,normal,.075);
    sky = min(dome,vec3(1.45)*(1.-.938*uNight));
  #endif
  float noise = texture2D(tNoise,vPanel.xy*vec2(.19,.017)).g;
  vec3 tint = diffuseColor.rgb;
  vec3 reflection = skyline(ray,sky,detail*uRich);
  if (rose) {
    reflection = roseGlass(ray,sky,detail);
  } else {
    vec3 blue = mix(vec3(.16,.37,.50),vec3(.44,.85,.94),smoothstep(-.4,.6,ray.y));
    if (teal) blue *= vec3(.5,.93,.89);
    if (!teal && !hotel && !porcelain) blue *= clamp(tint*3.+.39,.31,1.);
    reflection = reflection*mix(blue,vec3(1.),.45*grazing)+tint*(.14+.42*max(ray.y,0.))*(1.-.93*uNight);
  }
  vec3 interior = vec3(.27);
  if (uRich>.5) interior = roomInterior(f,key,V,detail,hotel || porcelain ? 1. : 0.);
  float variation = (key.x-.5)*detail;
  float lit = smoothstep(.69,.7,key.x);
  vec3 lamp = mix(vec3(1.,.62,.29),vec3(.48,.76,1.),step(.78,key.y));
  vec3 room = mix(lamp*interior*lit,vec3(.085,.069,.055),1.-detail);
  vec3 glass = reflection*(.83+.22*grazing+.24*variation+.15*(noise-.5));
  if (!rose) {
    float clear = hotel || porcelain ? .54 : .21;
    glass = mix(glass,interior*.30,clear*(1.-uNight)*(1.-.72*grazing));
    glass += room*uNight*1.47;
    float spandrel = smoothstep(.76-aa.y,.79+aa.y,f.y);
    glass *= 1.-.37*spandrel*detail;
    glass *= .60+.40*smoothstep(.0,.08,edge.x);
  }
  float trim = max(rim(edge.x,.016,aa.x),rim(edge.y,.009,aa.y))*detail;
  vec3 frame = vec3(.017,.029,.041);
  if (hotel || porcelain) {
    vec2 open = vec2(hotel ? .105 : .012,hotel ? .158 : .24);
    vec2 aperture = smoothstep(open-aa,open+aa,edge);
    vec2 bevel = smoothstep(open+.024-aa,open+.024+aa,edge);
    float inner = 1.-bevel.x*bevel.y;
    float jamb = rim(f.x-.5,.014,aa.x);
    trim = max(1.-aperture.x*aperture.y,jamb);
    vec3 plaster = hotel ? vec3(.77,.67,.53) : vec3(.87,.865,.82);
    float cavity = min(edge.x-open.x,edge.y-open.y);
    float occlusion = smoothstep(.006,.095,min(f.x-open.x,1.-open.y-f.y));
    glass *= (.23+.77*occlusion)*(1.-.73*inner);
    frame = plaster*(.82+.25*(noise-.5)+.085*variation);
    frame *= 1.-.55*rim(cavity+.013,.015,max(aa.x,aa.y));
    frame *= .44+.56*smoothstep(.0,.135,f.y);
    frame *= 1.-.32*rim(f.y-.91,.009,aa.y);
    frame = mix(frame,vec3(.047,.041,.037),jamb*aperture.y);
    glass *= .8;
  }
  if (teal) {
    float brass = rim(f.y-.045,.044,aa.y);
    trim = max(trim,brass);
    frame = mix(frame,vec3(.63,.42,.19)*(.55+.63*smoothstep(.0,.08,f.y)),brass);
  }
  float tower = smoothstep(4.,15.,vPanel.y);
  if (teal) glass *= .57+.43*tower;
  float heightK = smoothstep(0.,${(-STREET).toFixed(1)},vSite.y+${(-STREET).toFixed(1)});
  float baseShade = .54 + .46*heightK;
  float recess = 1.-.55*rim(f.y-.976,.014,aa.y)*detail;
  diffuseColor.rgb = frame*trim*baseShade;
  totalEmissiveRadiance += (1.-trim)*glass*recess*(rose ? 1. : baseShade);
  totalEmissiveRadiance += trim*frame*uNight*(teal ? .48 : .034);
`;

export function curtainWalls(root, night, landscape, rich) {
  const points = [], panels = [], colors = [], seeds = [], indices = [];
  const tint = new THREE.Color();
  function wall(a, b, bottom, h1, h2, color, kind = 0, floor = 3.5) {
    const start = points.length / 3, w = Math.hypot(b[0]-a[0], b[1]-a[1]);
    const low = STREET + bottom;
    points.push(a[0],low,a[1], b[0],low,b[1], b[0],STREET+h2,b[1], a[0],STREET+h1,a[1]);
    panels.push(0,0,kind,floor, w,0,kind,floor, w,h2-bottom,kind,floor, 0,h1-bottom,kind,floor);
    const seed = Math.floor(a[0]*19+a[1]*27);
    seeds.push(seed,seed,seed,seed);
    tint.set(color);
    for (let i = 0; i < 4; i++) colors.push(tint.r,tint.g,tint.b);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('panel', new THREE.Float32BufferAttribute(panels,4));
    g.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,1));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:0.23 });
    m.userData.env = 0.82;
    landscape.shine(m);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms,{uNight:night, uRich:rich, tNoise:landscape.shared.tNoise});
      s.vertexShader = 'attribute vec4 panel; attribute float seed; flat varying float vSeed; varying vec4 vPanel; varying vec3 vSite;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanel = panel; vSite = position; vSeed = seed;');
      s.fragmentShader = OPTICS + s.fragmentShader.replace('#include <emissivemap_fragment>', GLASS);
    };
    root.add(new THREE.Mesh(g,m));
  }
  return { wall, finish };
}

// ใช้พื้นที่ใหญ่ให้ป้ายที่กล้องเข้าใกล้ที่สุด ป้ายอื่นแชร์แผ่นเดียวกัน
function gradient(g, h, stops) {
  const paint = g.createLinearGradient(0,0,0,h);
  for (const [at,value] of stops) paint.addColorStop(at,value);
  return paint;
}

function raisedText(g,text,x,y,size,depth,width) {
  g.font = '600 '+size+'px "Segoe UI", Tahoma, sans-serif';
  g.shadowColor = '#071628cc';
  g.shadowBlur = depth*2;
  g.shadowOffsetY = depth;
  g.fillStyle = '#071526';
  g.fillText(text,x+depth,y+depth,width);
  g.shadowColor = 'transparent';
  for (let k=depth; k>0; k-=.5) {
    g.fillStyle = k>depth*.48 ? '#101826' : '#3c4652';
    g.fillText(text,x+k*.72,y+k,width);
  }
  g.fillStyle = '#f7faff';
  g.fillText(text,x,y-0.45,width);
  g.fillStyle = '#d8e0e5';
  g.fillText(text,x,y,width);
}

function drawPoster(g,sub) {
  g.fillStyle = gradient(g,128,[[0,'#143658'],[.32,'#686e9b'],[.74,'#ff946e'],[1,'#fac57e']]);
  g.fillRect(0,0,512,128);
  g.fillStyle = '#ffeabd';
  g.beginPath();
  g.ellipse(371,57,61,30,0,0,Math.PI*2);
  g.fill();
  for (let i=0; i<62; i++) {
    const x = (i*57)%512, h = 9+(i*23)%47;
    g.fillStyle = i<32 ? '#824e6566' : '#132743';
    g.fillRect(x,128-h,9+i%15,h);
    g.fillRect(x+5,120-h,1,10);
    g.fillStyle = '#ffcc8c';
    for (let y=133-h;y<127;y+=5) g.fillRect(x+3,y,4,1.1);
  }
  g.fillStyle = '#11264093';
  g.fillRect(0,0,254,128);
  g.fillStyle = '#fffaf2';
  g.font = 'bold 35px Arial';
  g.fillText('BANGKOK',126,56,226);
  g.font = 'bold 16px Tahoma';
  g.fillText(sub,126,85,198);
  g.fillStyle = '#ffba68';
  g.fillRect(70,100,112,1.1);
}

function boardFace(g,{title,sub,bg,ink}) {
  g.fillStyle = bg;
  g.fillRect(0,0,512,128);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (title==='BANGKOK') return drawPoster(g,sub);
  g.fillStyle = gradient(g,128,[[0,'#0c16284d'],[.08,'#d5eaff22'],[.85,'#17202d22'],[1,'#0b101ccd']]);
  g.fillRect(0,0,512,128);
  g.fillStyle = '#09111b44';
  for (let k=0;k<512;k+=21) g.fillRect(k,0,.8,128);
  if (title==='TERMINAL 21') {
    g.save();
    g.translate(256,64);
    g.scale(1,1.17);
    raisedText(g,'TERMINAL',-48,0,67,3,319);
    raisedText(g,'21',166,0,80,3,91);
    g.fillStyle = '#eec281';
    g.fillRect(113,-30,2,66);
    g.restore();
    return;
  }
  g.fillStyle = ink;
  g.font = 'bold '+(sub ? 64 : 74)+'px Arial, sans-serif';
  g.fillText(title,256,sub ? 42 : 64,474);
  if (sub) {
    g.font = 'bold 34px Tahoma, sans-serif';
    g.fillText(sub,256,98,440);
  }
}

export function districtSigns(root, night, boards) {
  const slots = new Map();
  const slot = boards.map(({title,sub}) => {
    const key = title+'|'+sub;
    if (!slots.has(key)) slots.set(key,slots.size);
    return slots.get(key);
  });
  const width = 2048, height = 256*Math.ceil(slots.size/2);
  const canvas = Object.assign(document.createElement('canvas'),{width,height});
  const g = canvas.getContext('2d');
  const panels = boards.map((board,index) => {
    const i = slot[index];
    const { x,y,z,w,h,ry } = board;
    const left = (i%2)*1024;
    const top = Math.floor(i/2)*256;
    const scale = 2;
    if (slot.indexOf(i)===index) {
      g.save();
      g.translate(left,top);
      g.scale(scale,scale);
      boardFace(g,board);
      g.restore();
    }
    const geo = new THREE.PlaneGeometry(w,h), uv = geo.attributes.uv;
    for (let v=0; v<4; v++) {
      const u = left+2+uv.getX(v)*(512*scale-4);
      const t = top+2+(1-uv.getY(v))*(128*scale-4);
      uv.setXY(v,u/width,1-t/height);
    }
    return geo.rotateY(ry).translate(x,y,z);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,roughness:0.45});
  root.add(new THREE.Mesh(mergeGeometries(panels),material));
  return () => { material.emissiveIntensity = .28 + night.value*1.12; };
}
