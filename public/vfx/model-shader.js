// ผิวของโมเดล 3 มิติในท่าใหม่: หินหลอม เกล็ดมังกร หมากหินอ่อน เหล็กดำ วุ้นใส · ตัวมืดขอบเรือง ให้เข้ากับแผ่นเอฟเฟกต์เดิม
import * as THREE from 'three';
import { HEAD } from './art-shaders.js';
import { STONE } from './rock-geo.js';

const VERTEX = (move) => `varying vec2 vUv;varying vec3 vN,vV,vO,vS;varying float vG;attribute float glow;uniform float uT,uP;
void main(){vUv=uv;vG=glow;vec3 q=position;vec3 nn=normal;${move}
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=modelMatrix*instanceMatrix;
#endif
vO=q;vec4 w=M*vec4(q,1.);vec4 v=viewMatrix*w;vV=v.xyz;vN=mat3(viewMatrix)*mat3(M)*nn;vS=mat3(viewMatrix)*vec3(.37,.82,.44);gl_Position=projectionMatrix*v;}`;

// uP = ความร้อน/ความสว่างในตัว · uK = สลายไปแล้วแค่ไหน (0..1) · uA = ความสว่างรวมของฉาก · uS = สุ่มลาย · uInk = วาบขาว
const SURFACE = {
  // หินจริง: หน้าตัดเหลี่ยม ชั้นหิน ร่องแตก ฝุ่นเกาะด้านบน · uP = ร้อนแค่ไหน (0 = หินเย็นล้วน ไม่มีแสงเลย)
  rock: `vec2 st=stoneAt(vO*uR+uS*.37);float up=clamp(dot(N,normalize(mat3(viewMatrix)*vec3(0.,1.,0.))),0.,1.);float day=.35+.65*uA;
    c=vec3(.44,.40,.365)*st.x*(li*li*1.05+.05)*day;c*=mix(.34,1.,smoothstep(.012,.06,st.y));c+=vec3(.17,.155,.135)*smoothstep(.5,.95,up)*st.x*day*.6;
    float glow=uP*(1.-smoothstep(.015,.045+.2*uP,st.y));c=mix(c,heatColor(glow*1.15),smoothstep(.03,.28,glow));c+=vec3(.42,.075,.01)*uP*uP*(.25+.75*pw(f,2.));`,
  scale: `vec2 g=vec2(vUv.x*14.,vUv.y);g.x+=step(1.,mod(g.y,2.))*.5;vec2 s=fract(g)-vec2(.5,.1);float sc=smoothstep(.62,.5,length(s*vec2(1.,.9)));float ed=smoothstep(.07,.0,abs(length(s*vec2(1.,.9))-.5));
    float skin=step(vG,.25);float belly=smoothstep(.35,.0,abs(vUv.x-.75))*skin;float run=smoothstep(.75,1.,sin(vUv.y*.35+uT*9.));
    c=uB*li*(.55+sc*.6*skin+.35*(1.-skin))*(.35+.65*uA);c=mix(c,uC2*.26*li,belly*.7);c+=uC1*ed*skin*(.22+run*1.3)+uC1*pw(f,2.2)*(.9+uP);c+=(uC1*.55+uC2*.12)*step(.25,vG)*step(vG,.75)*(.35+f*.7);c+=uC2*step(.75,vG)*1.5;`,
  marble: `float v=smoothstep(.47,.5,fbm(vO.xy*2.2+vO.z*1.7+uS))*smoothstep(.56,.5,fbm(vO.xy*2.2+vO.z*1.7+uS));c=mix(uB,uB*.45,v)*li*(.4+.6*uA);c+=uC2*v*.25*uP;c+=uC1*pw(f,2.4)*(.35+uP*.8);c+=uC2*step(.5,vG)*(.5+uP*.7);`,
  steel: `c=uB*li*(.4+.6*uA)+uC1*pw(f,1.7)*(.9+uP)+uC2*pw(max(0.,dot(reflect(-normalize(vS),N),V)),18.)*.55+uC2*step(.5,vG)*uP;`,
  // ขนเหยี่ยว: ลายขวางสลับเข้มอ่อน แกนขนกลางใบ ปลายขนเรืองลม · glow 0.75 = ปากกับเล็บ, 1 = ตา
  feather: `float y=vUv.y;float bar=smoothstep(.35,.6,sin(y*21.+vn(vec2(vUv.x*4.,y*5.))*2.));float quill=smoothstep(.05,.0,abs(vUv.x-.5));float hair=.8+.35*vn(vec2(vUv.x*3.+y*4.,y*44.));
    vec3 dark=uB,pale=uB*2.6+vec3(.10,.09,.07);c=mix(dark,pale,bar*.55+.12)*li*hair*(.45+.55*uA);c+=pale*quill*.12;float tip=smoothstep(.72,1.,y);c+=uC1*(tip*.5+pw(f,2.4)*.45)*(.5+uP);
    float horn=step(.6,vG)*step(vG,.9);c=mix(c,vec3(.75,.56,.16)*li,horn);c+=uC2*step(.9,vG)*1.6;`,
  fang: `float tip=vUv.y;float gr=vn(vec2(vUv.x*30.,tip*5.+uS));c=mix(vec3(.012,.004,.008),vec3(.72,.64,.55)*(.7+gr*.4),smoothstep(.22,.85,tip))*li*(.6+.4*uA);c+=uC1*pw(f,2.4)*.6*smoothstep(.12,.5,tip);c*=smoothstep(.02,.4,tip);`,
  // วุ้นใส: ส่วนที่หันตรงหน้าโปร่ง ขอบสว่าง · glow 0 = หัวร่ม, 0.5 = หนวด, 1 = แกนใน
  jelly: `float bell=step(vG,.25),core_=step(.75,vG);float rib=smoothstep(.8,1.,abs(sin(vUv.x*TAU*8.)))*bell;vec2 dg=vec2(vUv.x*54.,vUv.y*17.);float dh=h21(floor(dg)+uS);float dots=step(.8,dh)*smoothstep(.34,.1,length((fract(dg)-.5)*vec2(1.,1.3)))*bell;
    float ten=(1.-bell)*(1.-core_);float run=smoothstep(.2,1.,sin(vUv.y*8.-uT*6.+vUv.x*30.));c=uC1*(pw(f,2.2)*.62+.045)*bell+uC2*(rib*.10+dots*.55)*bell*(.4+.6*f)+uC2*smoothstep(.07,.0,vUv.y)*bell*.25;
    vec3 rose=vec3(1.15,.26,.85);c+=(mix(uC1,rose,step(.48,vUv.x)*.75)*.24+uC2*run*.16)*ten*(1.-vUv.y*.9);c+=(uC2*.5+rose*.4)*core_*(.6+.4*sin(uT*8.));c+=rose*bell*(1.-f)*.05;c*=.8+uP*1.1;al=(bell*(.16+f*.3)+ten*.12+core_*.5);`,
  petal: `vec2 s=vUv*2.-1.;float w=.62*sqrt(max(0.,1.-s.y*s.y))*(1.-.28*s.y);float cut=smoothstep(.16,.0,abs(s.x))*smoothstep(.72,1.,s.y);if(abs(s.x)>w||cut>.5)discard;c=mix(uC1*.5,mix(uC1,uC2,.55)*.62,smoothstep(-1.,.7,s.y))*(.6+.55*li)+uC2*.1*step(abs(s.x),.04);`,
};
const JELLY_MOVE = `if(glow<.25){float b=smoothstep(.75,0.,position.y);float s=1.+b*.17*sin(uT*4.4-position.y*2.);q.xz*=s;q.y-=b*.1*sin(uT*4.4);}
else if(glow<.75){float t=uv.y;float ph=uv.x*37.;q.x+=sin(uT*2.3+t*4.2+ph)*.24*t;q.z+=cos(uT*1.9+t*3.7+ph*1.3)*.24*t;}`;

export function surface(kind, { flat = false, rough = 1.6 } = {}) {
  const glass = kind === 'jelly';
  const color = () => ({ value: new THREE.Color() });
  return new THREE.ShaderMaterial({
    uniforms: { ...Object.fromEntries(['uT', 'uK', 'uS', 'uP', 'uInk'].map((n) => [n, { value: 0 }])), uA: { value: 1 }, uR: { value: rough }, uC1: color(), uC2: color(), uB: color() },
    vertexShader: VERTEX(glass ? JELLY_MOVE : ''),
    fragmentShader: `${HEAD}${kind === 'rock' ? STONE : ''}varying vec3 vN,vV,vO,vS;varying float vG;uniform float uR;uniform vec3 uB;
void main(){${flat ? 'vec3 N=normalize(cross(dFdx(vV),dFdy(vV)));' : 'vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;'}vec3 V=normalize(-vV);float f=1.-abs(dot(N,V));float li=.4+.75*max(0.,dot(N,normalize(vS)));vec3 c=vec3(0.);float al=1.;
${SURFACE[kind]}
if(uK>0.){float d=fbm(vO.xy*4.+vO.z*3.+uS)-uK*1.05+.02;if(d<0.)discard;c+=uC2*smoothstep(.07,0.,d)*${kind === 'rock' ? '.25' : '1.6'};}
c+=uC2*uInk;gl_FragColor=vec4(max(c,0.),al)${glass ? '*uA' : ''};}`,
    side: glass || kind === 'petal' || kind === 'scale' || kind === 'feather' ? THREE.DoubleSide : THREE.FrontSide,
    ...(glass ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}),
  });
}
