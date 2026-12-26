// ฉากของไม้ตาย (Man ขอ 2026-12-26: ไม้ตายทุกท่าต้องเปลี่ยนแมพชั่วขณะ) · แต่ละท่ามีท้องฟ้ากับพื้นของตัวเอง
// sky(d) d = ทิศที่มอง (+z = ทางที่คนออกท่าหันไป, y = สูง) · ground(p, glow) p = เมตรจากคนออกท่า คืนสีพื้นที่รับแสงและเงาจริง, glow = ส่วนที่เรืองเอง
export const REALM_LIB = `
float az(vec3 d){return atan(d.x,d.z);}
// เงาภูเขารอบขอบฟ้า ต่อกันสนิทตอนครบรอบ
float rg(float a,float f,float s){vec2 c=vec2(cos(a),sin(a))*f+s;return vn(c)*.58+vn(c*2.7+3.)*.28+vn(c*7.1+9.)*.14;}
vec2 up(vec3 d){return d.xz/(max(d.y,0.)+.28);}
float stars(vec3 d,float n){vec2 g=vec2(az(d)*n*.5,d.y*n);vec2 i=floor(g);float h=h21(i+3.);vec2 f=fract(g)-.5-(vec2(h21(i),h21(i+9.))-.5)*.6;return smoothstep(.11*h,0.,length(f))*step(.86,h)*(.6+.4*sin(uT*3.+h*60.));}
float orbAt(vec3 d,vec3 at){return length(d-normalize(at));}
`;
const DARK = 'glow=vec3(0.);';

export const REALMS = {
  // ---------- นักดาบ ----------
  // ผ่ามิติ: ห้วงมิติแตกเป็นเศษกระจก
  riftcut: { tint: [0.72, 0.6, 1.25], lit: 0.5, air: { n: 90, c1: [0.7, 0.4, 1.6], c2: [1.6, 1.3, 2], fall: -0.5, size: 0.05, shape: 1 },
    sky: `float n=fbm(up(d)*.9+uT*.02);float n2=fbm(up(d)*2.3-uT*.03+5.);vec3 c=vec3(.012,.006,.03)+vec3(.16,.05,.38)*smoothstep(.4,.8,n)+vec3(.03,.10,.30)*smoothstep(.5,.85,n2);
      float e=cr(vec2(az(d)*2.2,d.y*4.5));c+=vec3(.55,.3,1.4)*smoothstep(.05,0.,e)*(.35+.65*n)+vec3(.9,.8,1.3)*smoothstep(.012,0.,e)*.6;return c+stars(d,38.)*vec3(.8,.7,1.);`,
    ground: `vec2 q=p*.42;vec2 n=floor(q);float e=cr(q);float t=vn(p*.42+7.);float neb=fbm(p*.22+uT*.03);glow=vec3(.5,.22,1.3)*(smoothstep(.055,0.,e)*.75+smoothstep(.3,0.,e)*.10)+vec3(.10,.03,.26)*smoothstep(.45,.8,neb);
      return vec3(.05,.035,.10)*(.6+t*1.2);` },
  // ดาบรุ่งอรุณ: ผิวน้ำตอนพระอาทิตย์ขึ้น
  daybreak: { tint: [1.2, 0.95, 0.72], lit: 0.62, air: { n: 80, c1: [1.7, 0.8, 0.2], c2: [2, 1.6, 0.9], fall: -0.7, size: 0.045, shape: 0 },
    sky: `float s=orbAt(d,vec3(0.,.10,1.));vec3 c=mix(vec3(1.05,.42,.14),vec3(.16,.17,.36),smoothstep(-.02,.62,d.y));c+=vec3(.75,.36,.11)*exp(-s*3.4);c=mix(c,vec3(1.25,.80,.36),smoothstep(.235,.215,s));
      float ray=smoothstep(.55,.9,vn(vec2(atan(d.x,d.y-.10)*5.,uT*.12)));c+=vec3(.9,.5,.2)*ray*exp(-s*2.2)*.55;float cl=smoothstep(.5,.75,fbm(vec2(az(d)*2.4+uT*.02,d.y*13.)))*smoothstep(.5,.05,abs(d.y-.16));return mix(c,vec3(.62,.24,.18)+vec3(.9,.5,.2)*exp(-s*2.),cl*.6);`,
    ground: `float w=vn(vec2(p.x*1.1,p.y*3.4-uT*.8))*.5+vn(vec2(p.x*2.6+4.,p.y*7.+uT*1.1))*.5;float path=exp(-abs(p.x+(w-.5)*2.6)*.42);float g=smoothstep(.56,.86,w);
      glow=vec3(1.05,.45,.12)*path*(.06+g*.6)+vec3(.9,.4,.16)*smoothstep(.76,.88,w)*.16;return mix(vec3(.085,.075,.13),vec3(.50,.24,.13),.2+.6*path)*(.7+.6*w);` },
  // ซากุระ: สวนซากุระยามค่ำ
  sakura: { tint: [1.12, 0.78, 1.0], lit: 0.62, air: { n: 200, c1: [1.4, 0.45, 0.8], c2: [1.7, 1.1, 1.35], fall: 0.9, size: 0.09, shape: 2 },
    sky: `vec3 c=mix(vec3(.46,.13,.27),vec3(.045,.02,.09),smoothstep(-.02,.55,d.y));float a=az(d);float hill=.02+.10*rg(a,2.2,1.);c=mix(c,vec3(.10,.025,.08),smoothstep(hill,hill-.012,d.y));
      float crown=.10+.26*rg(a,5.,7.);vec2 w=rot(.7)*vec2(a*11.,d.y*15.);float puff=fbm(w)*.6+fbm(w*2.6+4.)*.4;float t=smoothstep(crown,crown-.10,d.y+(puff-.5)*.16)*smoothstep(-.02,.05,d.y);c=mix(c,mix(vec3(.30,.05,.16),vec3(1.05,.42,.66),smoothstep(.35,.75,puff)),t*.9);return c+stars(d,30.)*.5*(1.-t);`,
    ground: `vec3 c=mix(vec3(.05,.035,.055),vec3(.10,.10,.06),vn(p*1.7));for(int i=0;i<2;i++){float f=float(i);vec2 g=rot(.6+f)*p*(2.6+f*1.9);vec2 k=floor(g);float h=h21(k+f*5.);vec2 q=rot(h*TAU)*(fract(g)-.5-(vec2(h21(k+2.),h21(k+4.))-.5)*.5);
      float pt=smoothstep(.17,.12,length(q*vec2(1.,1.9)))*step(.38,h);c=mix(c,mix(vec3(.85,.34,.52),vec3(1.,.72,.82),h),pt);}glow=vec3(.16,.03,.08)*smoothstep(.5,.8,fbm(p*.3+uT*.05));return c;` },
  // ม้วนภาพหมึก: ทั้งลานเป็นภาพวาดหมึกจีนบนกระดาษ มีดวงอาทิตย์แดงดวงเดียว
  inkworld: { tint: [1.12, 1.08, 1.0], lit: 1, grey: 0.92, keep: 1, edge: [0.95, 0.16, 0.09], air: { n: 70, c1: [0.02, 0.02, 0.02], c2: [0.05, 0.05, 0.05], fall: 0.35, size: 0.06, shape: 3 },
    sky: `float a=az(d);float e=d.y;vec3 paper=vec3(.74,.70,.61)*(.90+.12*fbm(up(d)*7.));vec3 c=paper;
      float s=orbAt(d,vec3(.55,.42,1.));c=mix(c,vec3(.78,.06,.03),smoothstep(.135,.128,s+(vn(d.xy*60.)-.5)*.008)*.92);
      for(int i=0;i<4;i++){float f=float(i);float h=.40-f*.105+(rg(a,1.5+f*.8,f*7.3+2.)-.5)*(.62-f*.09);float in_=smoothstep(h+.006,h-.006,e+(vn(vec2(a*60.,e*50.))-.5)*.012);
        float deep=max(0.,h-e);float wet=exp(-deep*(6.5-f*.7));float rough=.62+.5*vn(vec2(a*22.+f*9.,deep*26.));float fold=smoothstep(.55,.8,vn(vec2(a*30.+deep*18.,f*5.+deep*9.)))*.5;c=mix(c,vec3(.035,.035,.04),in_*clamp(wet*(.34+f*.19)*rough+fold*wet*.5,0.,.93));}
      float mist=smoothstep(.16,.0,abs(e-.02+.05*vn(vec2(a*4.+uT*.05,1.))));c=mix(c,paper*1.05,mist*.8);
      float bird=0.;for(int i=0;i<5;i++){float f=float(i);vec2 q=vec2(a+.42-f*.055+.02*sin(uT*.3+f),e-.50-.022*f*(1.-.4*f))*34.;q.y+=abs(q.x)*(-.5+.25*sin(uT*6.+f*2.));bird+=smoothstep(.13,.04,abs(q.y))*step(abs(q.x),.62);}return mix(c,vec3(.04),min(1.,bird)*.85);`,
    ground: `float fiber=vn(p*vec2(38.,3.))*.5+vn(p*vec2(4.,42.))*.5;vec3 c=vec3(.86,.82,.73)*(.93+.10*fiber);float f=fbm(p*.17+vec2(3.1,8.4));float g=fbm(p*.33+vec2(12.,2.));
      float wash=smoothstep(.50,.74,f)*(.35+.45*g);float tide=ln(f-.50,.013)*(.35+.4*vn(p*2.1));float r=length(p);float a=atan(p.x,p.y);float t=a/TAU+.5;float hair=vn(vec2(t*120.,r*7.));
      float w=.62*(1.15-.65*t)*(.75+.5*vn(vec2(t*10.,3.)));float ring=smoothstep(.10,-.10,abs(r-7.6-.25*sin(a*3.))-w+(hair-.5)*.55)*mix(1.,smoothstep(.36,.62,vn(vec2(t*30.,r*16.))),smoothstep(.45,1.,t));
      vec2 g2=rot(.4)*p*1.9;vec2 k=floor(g2);float h=h21(k);float dots=smoothstep(.22,.12,length(fract(g2)-.5-(vec2(h21(k+3.),h21(k+7.))-.5)*.5)/(.35+h21(k+1.)))*step(.95,h);${DARK}return mix(c,vec3(.03,.03,.035),clamp(wash*.55+tide*.6+ring*.85+dots*.8,0.,.94));` },

  // ---------- นักฆ่า ----------
  // คืนจันทร์เลือด: จันทร์แดงดวงใหญ่ พื้นเปียกสะท้อนจันทร์
  bloodmoon: { tint: [1.35, 0.5, 0.55], lit: 0.6, air: { n: 90, c1: [1.2, 0.05, 0.1], c2: [1.6, 0.4, 0.35], fall: 0.4, size: 0.04, shape: 0 },
    sky: `float s=orbAt(d,vec3(.10,.27,1.));vec3 c=mix(vec3(.17,.018,.03),vec3(.012,.003,.012),smoothstep(0.,.6,d.y));float n=fbm(d.xy*13.+2.)*.7+fbm(d.xy*34.)*.3;float in_=smoothstep(.232,.226,s);
      c+=vec3(1.05,.07,.06)*exp(-max(0.,s-.22)*6.)*.6*(1.-in_)+vec3(1.5,.35,.25)*ln(s-.229,.008)*.5;c=mix(c,mix(vec3(1.35,.13,.09),vec3(.50,.02,.03),smoothstep(.44,.60,n))*(1.15-s*1.9),in_);
      float cl=smoothstep(.48,.72,fbm(vec2(az(d)*2.6+uT*.05,d.y*11.)));c=mix(c,vec3(.03,.004,.012),cl*.72*(1.-in_*.55));float h=.03+.12*rg(az(d),4.,3.);float roof=max(h,.02+.09*step(.62,vn(vec2(az(d)*7.,2.))));return mix(c,vec3(.008,.002,.006),smoothstep(roof,roof-.006,d.y));`,
    ground: `float w=vn(p*2.2+vec2(0.,uT*.5))*.5+vn(p*5.1-vec2(uT*.4,0.))*.5;vec2 q=p-vec2(0.,3.4);q.x+=(w-.5)*.85;q.y*=.72;float r=length(q);float moon=smoothstep(2.35,2.15,r);float n=fbm(q*.9+4.);
      glow=vec3(.85,.05,.05)*moon*(.55-.33*smoothstep(.42,.68,n))*(.6+.6*w)+vec3(.55,.02,.04)*exp(-max(0.,r-2.2)*.55)*.17+vec3(.7,.05,.06)*smoothstep(.72,.86,w)*.12;return vec3(.075,.022,.032)*(.7+.6*vn(p*.8));` },
  // ตราประหาร: โลกเงา มีดวงตาจ้อง
  deathmark: { tint: [1.15, 0.55, 0.8], lit: 0.52, air: { n: 80, c1: [0.9, 0.02, 0.2], c2: [1.4, 0.3, 0.5], fall: -0.8, size: 0.05, shape: 0 },
    sky: `float a=az(d);float n=fbm(vec2(cos(a),sin(a))*2.2+vec2(d.y*3.-uT*.22,uT*.05));vec3 c=vec3(.010,.004,.012)+vec3(.20,.008,.055)*smoothstep(.45,.8,n)*smoothstep(.75,.0,d.y);
      vec2 q=vec2(abs(a)-.34,d.y-.15-.12*(abs(a)-.34));float open=.075*smoothstep(-1.,-.93,sin(uT*1.1));float lid=abs(q.y)-open*(1.-pw(abs(q.x)/.22,2.));float eye=smoothstep(.006,-.006,lid)*step(abs(q.x),.22);
      float slit=smoothstep(.020,.012,abs(q.x));return c+vec3(1.5,.04,.10)*eye*(1.-slit)*(.5+.6*exp(-abs(q.x)*9.))+vec3(.75,.01,.07)*exp(-max(0.,lid)*13.)*smoothstep(.45,.1,abs(q.x))*.35;`,
    ground: `float r=length(p);float n=fbm(rot(r*.22-uT*.12)*p*.42+3.);float vein=smoothstep(.030,.0,abs(fbm(p*.45+vec2(uT*.04,0.))-.5));
      glow=vec3(.85,.015,.12)*vein*.42+vec3(.32,.005,.06)*smoothstep(.55,.8,n)*.5;return vec3(.035,.022,.036)*(.5+n);` },
  // ราตรีอสูร: ป่ามืด มีตาแดงในพุ่มไม้
  nightbeast: { tint: [0.72, 0.72, 1.12], lit: 0.52, air: { n: 70, c1: [0.35, 0.3, 0.8], c2: [0.8, 0.8, 1.4], fall: 0.15, size: 0.05, shape: 0 },
    sky: `float a=az(d);vec3 c=mix(vec3(.075,.07,.17),vec3(.008,.008,.03),smoothstep(0.,.7,d.y))+stars(d,34.)*.5;for(int i=0;i<3;i++){float f=float(i);float n=11.+f*7.;float x=a*n/TAU*2.;float k=floor(x);float h=h21(vec2(k,f+2.));float w=(.10+.13*h)*(1.-d.y*.6);
      float bend=(vn(vec2(k,d.y*5.))-.5)*.35;float trunk=smoothstep(w,w-.05,abs(fract(x)-.5+bend));float leaf=smoothstep(.42,.60,vn(vec2(a*9.+f*4.,d.y*9.))*.6+vn(vec2(a*25.,d.y*26.))*.4+d.y*.55-.02*f);c=mix(vec3(.035,.035,.09)*(1.-f*.42),c,1.-max(trunk,leaf)*(.70+f*.13));}
      for(int i=0;i<6;i++){float f=float(i);float at=f*1.05-2.6+.12*sin(f*9.);vec2 q=vec2(abs(a-at)-.035,d.y-.10-.05*fract(f*.37));q.y-=q.x*.35;float blink=step(.12,fract(uT*.31+f*.27));c+=vec3(1.9,.10,.05)*smoothstep(.022,.008,length(q*vec2(1.,2.1)))*blink;}return c;`,
    ground: `float leaf=vn(p*3.1)*.5+vn(p*8.3)*.5;float mist=fbm(p*.32+vec2(uT*.10,uT*.05));vec2 q=rot(.5)*p;float claw=0.;for(int i=0;i<3;i++){float x=q.x-(float(i)-1.)*1.05+.05*q.y*q.y*.3;claw+=smoothstep(.11*(1.-abs(q.y)/4.2),.0,abs(x))*step(abs(q.y),4.2);}
      glow=vec3(.75,.03,.05)*claw*.55+vec3(.09,.09,.24)*smoothstep(.45,.75,mist)*.55;return mix(vec3(.045,.05,.055),vec3(.10,.085,.10),leaf);` },
};
