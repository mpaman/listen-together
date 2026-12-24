import * as T from 'three';
import { TONE_COUNT } from './lounge-palette.js';
import { FASHION_START, inkOf } from './lounge-fashion-tones.js';
import { LENS } from './lounge-face.js';

// ค่าแต่ละกลุ่มคือความเป็นโลหะ ความหยาบ และสัดส่วนเส้นใยผ้า
const iron=[.84,.32,0], brass=[.87,.29,0], cloth=[0,.91,1], leather=[.015,.57,0];
const face=[0,.72,0], hair=[0,.61,0], gem=[.22,.24,0];
const alloys=new Set([0xe5aa50,0xb3bbc8,0xca8744,0xca9148]);
const plate=new Set([0x313952,0x525f7a]);
const straps=new Set([0x673829,0x643324,0x9a5b39,0x52251f,0x38232b]);
const eyes=new Set([0xc1fa50,0xcb89ff,0xff371e,0xff521d,0x208561,0x739434,0xfff9ef]);
const skin=new Set([0xf2ac79,0xe89769,0xe99d6c,0xe58d68,0xc77554,0xffebdb]);
const garments=new Set([0xe6dfcf,0x33425f,0x3a4152,0x272c3a]);
const lenses=new Set(Object.values(LENS));
export function surfaceFor(slot,id,color) {
  if(id>=FASHION_START && inkOf(color)) return inkOf(color)[2];
  if(slot==='glasses' && !alloys.has(color)) return lenses.has(color)?[.35,.16,0]:[0,.30,0];
  if(alloys.has(color)) return brass;
  if(eyes.has(color)) return gem;
  if(skin.has(color)) return face;
  if(slot==='person' || slot==='mood') return color===0xe6dfcf ? [0,.9,.34] : garments.has(color) ? cloth : face;
  if(plate.has(color) || (id===0 && color===0x211928)) return iron;
  if(slot==='helm' && (id===3 || id<0)) return hair;
  if(id===1 && slot==='helm' && color===0x643324) return [.72,.4,0];
  if(id===4 && ['arms','legs'].includes(slot) && color===0x524865) return [.52,.42,0];
  if(straps.has(color)) return leather;
  if(slot==='helm' && id===1) return hair;
  if(slot==='helm' && id===2 && [0xd3b791,0xffe5ae,0xe6c691].includes(color)) return face;
  return cloth;
}

// ผิวแบบวนซ้ำได้ ใช้ภาพเดียวร่วมทุกคนและสร้าง mipmap เพื่อให้ลายไม่สั่นตอนซูมออก
let shared;
function swatch() {
  if(shared) return shared;
  const n=256,bytes=new Uint8Array(n*n*4);
  let seed=91431;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grooves=Array.from({length:n},noise);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const at=(j*n+i)*4,x=i*Math.PI/4,y=j*Math.PI/4;
    const yarn=Math.cos(x)*Math.cos(y);
    bytes[at]=Math.min(255,Math.max(0,120+70*yarn+42*Math.sin(x+y)+26*noise()));
    bytes[at+1]=Math.round(150*grooves[j]+75*noise()+15*Math.sin(x*.25)+15);
    bytes[at+2]=Math.round(110+47*Math.sin(y*.25+Math.cos(x*.5))+86*noise());
    bytes[at+3]=255;
  }
  shared=new T.DataTexture(bytes,n,n);
  shared.generateMipmaps=true;
  shared.minFilter=T.LinearMipmapLinearFilter;
  shared.magFilter=T.LinearFilter;
  shared.wrapS=shared.wrapT=T.RepeatWrapping;
  shared.needsUpdate=true;
  return shared;
}

const varyings=`
varying vec3 vFinish;
varying vec3 vTailor;
varying vec3 vCut;
`;
const detail=`
  // ตัวแข็งใช้พิกัดของกระดูก ผ้าใช้ UV เดิมจึงไม่ลื่นตอนปลิว
  vec3 w=pow(abs(vCut),vec3(4.0));
  w/=max(dot(w,vec3(1.0)),0.00001);
  vec3 grain=texture2D(uTailor,vTailor.zy*2.2).rgb*w.x+
             texture2D(uTailor,vTailor.xz*2.2).rgb*w.y+
             texture2D(uTailor,vTailor.xy*2.2).rgb*w.z-0.5;
  float fiber=vFinish.z;
  float hard=vFinish.x;
  #ifdef USE_MAP
    float braid=smoothstep(.32,.7,diffuseColor.r)*smoothstep(.16,.33,diffuseColor.g);
    hard+=.46*braid;
    fiber*=1.0-.58*braid;
  #endif
  float leatherMask=(1.0-smoothstep(.57,.60,vFinish.y))*(1.0-step(.1,hard));
  float tooth=mix(grain.b,grain.g,hard);
  vec3 fleck=vec3(texture2D(uTailor,vTailor.zy*.23).b,texture2D(uTailor,vTailor.xz*.23).b,texture2D(uTailor,vTailor.xy*.23).b);
  float nap=dot(fleck,w)-.5;
  float weave=grain.r*.87+grain.b*.17+nap*.53;
  float relief=mix(tooth+nap*.31,weave,fiber);
  diffuseColor.rgb*=1.0+relief*(.08+.58*fiber+.29*leatherMask+.28*hard);
  roughnessFactor=clamp(vFinish.y+relief*.29-hard*fiber,.22,.98);
  metalnessFactor=hard;
`;
const shine=`
  // สะท้อนแสงกว้างจากท้องฟ้าและขอบฟ้าในฉากที่ไม่มีแผนที่สภาพแวดล้อม
  vec3 gaze=normalize(vViewPosition);
  vec3 bounce=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
  float sky=smoothstep(-.22,.49,bounce.y);
  float fres=pow(1.0-clamp(dot(normal,gaze),0.0,1.0),3.0);
  vec3 ambient=mix(vec3(.17,.11,.084),vec3(.49,.64,.92),sky);
  float strip=pow(max(0.0,1.0-abs(bounce.y-.31)),12.0);
  float lamp=pow(max(0.0,dot(bounce,normalize(vec3(-.65,.52,.6)))),10.0);
  vec3 studio=ambient+vec3(.93,.96,1.)*strip+vec3(1.,.86,.65)*lamp*1.55;
  float fillLight=clamp(length(irradiance)*.54,.12,1.0);
  reflectedLight.indirectSpecular+=fillLight*hard*studio*(diffuseColor.rgb+vec3(.022+fres*.18))*(1.13-roughnessFactor*.46);
  reflectedLight.indirectSpecular+=fillLight*fiber*(.14+fres)*(diffuseColor.rgb*.39+vec3(.028,.022,.019));
  reflectedLight.indirectSpecular+=fillLight*leatherMask*(.013+.053*fres)*studio;
`;

// สีมาจากหน้าที่ของจุดยอด (แผ่นหลัก ผ้า ขอบ หนัง) จึงเปลี่ยนทั้งโครงสีได้โดยใช้ geometry เดิมร่วมกันทุกคน
const dyeHead=`
varying vec2 vTone;
varying vec3 vPlace;
uniform vec3 uTone[${TONE_COUNT}];
uniform vec2 uSurf[2];
uniform float uMotif;
uniform float uPaint;
float line1(float v,float w){float d=abs(fract(v)-.5)*2.;float a=fwidth(v)*2.;return smoothstep(1.-w-a,1.-w+a,d);}
// ลายทอบนผ้า คำนวณจากพิกัดบนตัวจึงไม่ต้องมี texture เพิ่มต่อคน
float motif(vec3 p){
  vec2 q=vec2(atan(p.x,p.z)*1.6,p.y*9.);
  if(uMotif<.5) return 0.;
  if(uMotif<1.5) return line1(q.x*4.,.20);
  if(uMotif<2.5) return max(line1(q.x*2.4+q.y*.55,.13),line1(q.x*2.4-q.y*.55,.13));
  if(uMotif<3.5) return line1(q.y*.8+abs(fract(q.x*2.)-.5)*1.3,.34);
  if(uMotif<4.5) return .55*line1(q.x*2.2,.42)+.45*line1(q.y*.62,.42);
  if(uMotif<5.5){vec2 c=vec2(q.x*3.+.5*mod(floor(q.y),2.),q.y);vec2 f=fract(c)-vec2(.5,1.);return smoothstep(.10,.02,abs(length(f*vec2(1.,.9))-.62));}
  if(uMotif<6.5){vec2 c=fract(vec2(q.x*2.6+.5*mod(floor(q.y*.8),2.),q.y*.8))-.5;float r=length(c),a=atan(c.y,c.x);return smoothstep(.02,-.02,r-.16-.10*cos(a*4.));}
  return line1(q.y*.7+.22*sin(q.x*9.),.26);
}
`;
const dyeBody=`
  float role=floor(vTone.x+.5);
  float woven=0.;
  if(uPaint>.5 && role>.5){
    int slot=int(role);
    vec3 tone=uTone[1];
    if(slot==2) tone=uTone[2]; else if(slot==3) tone=uTone[3]; else if(slot==4) tone=uTone[4];
    else if(slot==5) tone=uTone[5]; else if(slot==6) tone=uTone[6]; else if(slot==7) tone=uTone[7]; else if(slot==8) tone=uTone[8];
    // แผ่นใหญ่ไล่เงาอ่อนจากบนลงล่าง ให้มีปริมาตรแม้มองไกล
    float rise=smoothstep(.45,1.25,vPlace.y);
    if(slot==1) tone*=mix(.80,1.12,rise);
    if(slot==3){woven=motif(vPlace);tone=mix(tone,mix(uTone[4],uTone[2],.35),woven*.62);}
    else if(slot==1) {woven=motif(vPlace*.86);tone*=1.-.16*woven;}
    diffuseColor.rgb=tone*vTone.y;
  }
`;
const dyeSurface=`
  if(uPaint>.5){
    vec2 surf=role<1.5&&role>.5?uSurf[0]:role>3.5&&role<4.5?uSurf[1]:vec2(-1.);
    if(surf.x>=0. && vFinish.z<.5){hard=surf.x;metalnessFactor=surf.x;roughnessFactor=clamp(surf.y+relief*.24+.10*woven,.18,.98);}
  }
`;
export function costumeMaterial(cape) {
  const mat=new T.MeshStandardMaterial({vertexColors:!cape,side:T.DoubleSide});
  const paint=mat.userData.paint={
    uTone:{value:Array.from({length:TONE_COUNT},()=>new T.Color())},
    uSurf:{value:[new T.Vector2(-1,-1),new T.Vector2(-1,-1)]},
    uMotif:{value:0},
    uPaint:{value:0},
  };
  mat.customProgramCacheKey=()=>cape?'tailor-cape-2':'tailor-body-2';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uTailor={value:swatch()};
    if(!cape) Object.assign(shader.uniforms,paint);
    const coord=cape?'vFinish=vec3(0.,.9,1.); vTailor=vec3(uv*.72,0.); vCut=vec3(0.,0.,1.);':
      'vFinish=finish; vTailor=position*.88; vCut=normal; vTone=tone; vPlace=position;';
    shader.vertexShader=varyings+(cape?'':'attribute vec3 finish;\nattribute vec2 tone;\nvarying vec2 vTone;\nvarying vec3 vPlace;\n')+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+coord);
    shader.fragmentShader=varyings+'uniform sampler2D uTailor;\n'+(cape?'':dyeHead)+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+(cape?'':dyeBody))
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(cape?detail:detail+dyeSurface))
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+vec3(dFdx(relief),dFdy(relief),0.)*(.05+.17*hard+.11*fiber+.22*leatherMask));`)
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+shine);
  };
  return mat;
}
// way = ผลจาก lounge-palette.js · null = สีเดิมของชุด
export function paintCostume(mat,way) {
  const {uTone,uSurf,uMotif,uPaint}=mat.userData.paint;
  uPaint.value=way?1:0;
  if(!way) return;
  way.tones.forEach((hex,i)=>uTone.value[i].setHex(hex));
  uSurf.value[0].set(...(way.finish.base??[-1,-1]));
  uSurf.value[1].set(...way.finish.trim);
  uMotif.value=way.motif;
}
