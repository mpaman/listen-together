import { REALMS } from '/vfx/realm-shaders-2.js';

// ลงทะเบียนเฉพาะหน้าแล็บที่นำเข้าโมดูลนี้ ตัวเกมยังไม่รู้จักทั้งห้าท่า
const definitions={
  furnace:{
    tint:[1.31,.71,.55],lit:.68,air:{n:138,fall:-1.3,size:.051,shape:1,c1:[.97,.12,.03],c2:[1.6,.62,.08]},
    sky:`float a=az(d);float f=fbm(vec2(sin(a)*6.+cos(a)*3.,d.y*2.-uT*.17));
      float veins=ln(f-.58,.12);float rim=1.-smoothstep(.15,.85,d.y);
      return vec3(.062,.013,.018)+rim*(vec3(.22,.026,.004)+vec3(1.4,.21,.024)*veins*veins);`,
    ground:`float f=fbm(p*.55+vec2(0.,uT*.29));float a=ln(f-.52,.054);
      glow=vec3(1.,.135,.008)*(.04+a*.55)*smoothstep(1.,6.,length(p));
      return vec3(.19,.019,.014)*(.32+f);`},
  flashduel:{
    tint:[.89,.93,1.07],lit:.8,grey:.83,air:{n:103,fall:.31,size:.054,swirl:.1,shape:2,c1:[.45,.51,.58],c2:[1.,1.,1.]},
    sky:`float d0=orbAt(d,vec3(-.13,.085,-1.));float a=az(d);
      float mountain=rg(a,3.,.9)*.15-.048;
      vec3 fog=vec3(.22,.236,.26)*exp(-abs(d.y)*5.);
      vec3 c=vec3(.012,.014,.024)+fog+vec3(.37)*exp(-d0*6.);
      c+=vec3(1.1)*(1.-smoothstep(.132,.139,d0))*(.66+.34*vn(d.xy*42.));
      return mix(vec3(.031,.037,.046),c,smoothstep(mountain-.012,mountain,d.y));`,
    ground:`float grass=vn(p*vec2(6.,2.)+uT*.04);
      glow=vec3(.07,.08,.1)*grass;return vec3(.22,.23,.27)*(.32+grass*.6);`},

};
export const END={flashduel:.88,furnace:.91,blooddoll:.25,timeloop:.51,windstag:.32};
const openAt={flashduel:.9,furnace:.17,blooddoll:1.36,timeloop:.17,windstag:.04};
export function installRealms(){Object.assign(REALMS,definitions);}
export function realmCue(key,end){
  return {wait:openAt[key],sec:end+END[key]-openAt[key],ry:0};
}
