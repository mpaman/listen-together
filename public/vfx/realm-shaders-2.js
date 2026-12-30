// ฉากของไม้ตาย: คนเถื่อน นักธนู จอมเวท (หน้าตาฟังก์ชันอยู่ที่หัวไฟล์ realm-shaders.js)
import { REALMS } from './realm-shaders.js';

Object.assign(REALMS, {
  blooddoll:{
    tint:[1.35,.68,.77],lit:.7,air:{n:72,fall:-.45,size:.061,shape:3,c1:[.66,.009,.057],c2:[1.5,.12,.21]},
    sky:`float a=az(d);float fold=.5+.5*sin(a*46.+d.y*1.5+2.*sin(7.*a));
      float velvet=.18+.82*pw(fold,2.);float light=1.-smoothstep(-.2,.65,d.y);
      return vec3(.022,.002,.012)+vec3(.58,.005,.04)*velvet*light;`,
    ground:`float cloth=vn(p*2.);float line=ln(fract(p.x*.8)-.5,.013);
      glow=vec3(.52,.003,.025)*line*.26;
      return vec3(.16,.016,.047)*(.45+.4*cloth+.2*sin(p.x*5.));`},
  windstag:{
    tint:[.84,1.08,1.04],lit:.89,air:{n:167,fall:.93,size:.038,swirl:.16,shape:0,c1:[.66,.91,1.],c2:[1.,1.,1.]},
    sky:`float a=az(d);float h=d.y-.18*sin(a*3.+uT*.38)-.1*sin(a*7.+uT*.2);
      float v=ln(h-.18,.31)*(.55+vn(vec2(a*76.,uT*.33))*.55);
      vec3 c=vec3(.018,.035,.087)+vec3(.012,.71,.36)*v+vec3(.08,.44,.37)*ln(h-.12,.054);
      float m=rg(a,4.,2.)*.23-.05;
      return mix(vec3(.115,.23,.27),c+stars(d,51.)*.85,smoothstep(m-.01,m,d.y));`,
    ground:`float f=fbm(p*.56+vec2(uT*.12,0.));glow=vec3(.02,.14,.17)*f;
      return vec3(.43,.62,.74)*(.67+f*.45);`},
  timeloop:{
    tint:[1.12,.96,.76],lit:.74,air:{n:96,fall:-.44,size:.048,shape:1,c1:[1.,.48,.05],c2:[1.5,1.1,.64]},
    sky:`float a=az(d);vec2 uv=vec2(fract(a/TAU*12.+.5)-.5,d.y*1.65);
      vec3 c=vec3(.043,.021,.064);for(int i=0;i<7;i++){
        float sc=1.+float(i)*.83;vec2 q=uv*sc;
        float arc=length(vec2(q.x,max(0.,q.y-.26)));
        float floorLine=ln(q.y+.18,.021)*step(abs(q.x),.42);
        float glow=ln(arc-.415,.045)+.55*ln(arc-.33,.012)+floorLine;
        c+=vec3(1.22,.58,.077)*glow/sc;
      }return c+stars(d,41.)*.3;`,
    ground:`vec2 q=p*.75;float tiles=ln(abs(fract(q.x)-.5),.017)+ln(abs(fract(q.y)-.5),.017);
      glow=vec3(.83,.41,.062)*tiles*.25;return vec3(.15,.086,.173)*(.42+.32*vn(q));`},
  // ---------- คนเถื่อน ----------
  // ภูผาถล่ม: ฟ้าถล่ม ควันเถ้า หินร่วงไกล ๆ
  gravity: { tint: [1.12, 0.86, 0.7], lit: 0.55, edge: [1.5, 0.5, 0.12], air: { n: 110, c1: [0.30, 0.27, 0.25], c2: [1.6, 0.5, 0.1], fall: 1.4, size: 0.04, shape: 3 },
    sky: `float n=fbm(up(d)*1.1-uT*.05);float n2=fbm(up(d)*2.7+uT*.04+3.);vec3 c=mix(vec3(.23,.12,.075),vec3(.035,.028,.028),smoothstep(0.,.55,d.y))*(.55+n*.9);c+=vec3(.95,.25,.04)*smoothstep(.62,.85,n2)*smoothstep(.5,.0,d.y)*.4;
      for(int i=0;i<2;i++){float f=float(i);vec2 g=rot(.35)*vec2(az(d)*(3.+f*2.),d.y*(3.2+f)+uT*(.9+f*.4));vec2 k=floor(g);float h=h21(k+f*7.);vec2 q=fract(g)-vec2(.3+.4*h,.3);float head=smoothstep(.055,.03,length(q))*step(.72,h);float tail=smoothstep(.04,.0,abs(q.x))*smoothstep(.62,.0,q.y)*step(0.,q.y)*step(.72,h);c+=vec3(1.7,.55,.12)*tail*.45;c=mix(c,vec3(.12,.06,.04),head);}
      float h=.05+.20*rg(az(d),2.6,4.);return mix(c,vec3(.028,.020,.018),smoothstep(h,h-.01,d.y));`,
    ground: `vec2 q=p*.62+vec2(fbm(p*.7),fbm(p*.7+5.))*.9;float e=cr(q);float e2=cr(q*2.7+3.);float tone=vn(floor(q)+.5)*.4+vn(p*4.)*.3;vec3 c=vec3(.30,.265,.235)*(.55+tone);c*=mix(.22,1.,smoothstep(.02,.10,e))*mix(.72,1.,smoothstep(.0,.06,e2));
      glow=vec3(1.1,.24,.03)*smoothstep(.05,.0,e)*smoothstep(.45,.8,fbm(p*.28+uT*.06))*.8;return c;` },
  // เสาอัสนี: เมฆฝนฟ้าคะนอง พื้นเปียกมีวงฝน
  stormpillar: { tint: [0.68, 0.85, 1.25], lit: 0.55, air: { n: 240, c1: [0.12, 0.18, 0.28], c2: [0.22, 0.32, 0.45], fall: 13, size: 0.07, shape: 4 },
    sky: `vec2 u=up(d);float n=fbm(u*1.2+uT*.06);float n2=fbm(u*3.1-uT*.10+4.);float beat=floor(uT*2.2);float go=step(.55,h21(vec2(beat,3.)));float fl=go*exp(-fract(uT*2.2)*4.5);float a=az(d);float at=(h21(vec2(beat,8.))-.5)*2.6;
      vec3 c=mix(vec3(.10,.14,.20),vec3(.018,.025,.045),smoothstep(0.,.6,d.y))*(.45+n*1.1);c+=vec3(.42,.62,1.)*fl*smoothstep(.35,.8,n2)*exp(-abs(a-at)*1.1)*.9;
      float path=a-at+(vn(vec2(d.y*7.,beat))-.5)*.34+(vn(vec2(d.y*24.,beat+4.))-.5)*.10;c+=vec3(1.1,1.5,2.1)*smoothstep(.014,.002,abs(path))*fl*smoothstep(.0,.05,d.y);float h=.02+.09*rg(a,3.,6.);return mix(c,vec3(.010,.014,.022),smoothstep(h,h-.01,d.y));`,
    ground: `float stone=cr(p*.55+2.);vec3 c=vec3(.10,.125,.16)*(.55+.7*vn(p*2.4));c*=mix(.4,1.,smoothstep(.01,.06,stone));float rip=0.;for(int i=0;i<2;i++){float f=float(i);vec2 g=p*(1.1+f*.7)+f*3.;vec2 k=floor(g);float h=h21(k+f);float t=fract(uT*(.9+h*.5)+h*7.);vec2 q=fract(g)-.5-(vec2(h21(k+3.),h21(k+6.))-.5)*.4;rip+=smoothstep(.030,.0,abs(length(q)-t*.34))*(1.-t);}
      float beat=floor(uT*2.2);float fl=step(.55,h21(vec2(beat,3.)))*exp(-fract(uT*2.2)*4.5);float pud=smoothstep(.45,.7,fbm(p*.35+6.));glow=vec3(.25,.42,.62)*rip*.35+vec3(.20,.34,.55)*fl*(.18+.7*pud);return mix(c,vec3(.045,.065,.095),pud*.8);` },
  // หัตถ์ปฐพี: ก้นหุบผาลึก ผนังหินชั้น ๆ สูงท่วมหัว
  titanhand: { tint: [1.05, 0.95, 0.82], lit: 0.62, air: { n: 80, c1: [0.34, 0.30, 0.25], c2: [0.55, 0.48, 0.38], fall: 0.5, size: 0.05, shape: 0 },
    sky: `float a=az(d);vec3 c=mix(vec3(.62,.50,.36),vec3(.95,.86,.66),smoothstep(.5,.95,d.y));for(int i=0;i<3;i++){float f=float(i);float h=.74-f*.17+(rg(a,2.4+f*1.6,f*5.+1.)-.5)*.42;float in_=smoothstep(h,h-.008,d.y);
      float y=d.y*(13.+f*6.)+vn(vec2(a*6.,f))*2.4+vn(vec2(a*23.,d.y*9.))*.7;float band=vn(vec2(floor(y),f*3.))*.55+.45*smoothstep(.0,.25,fract(y));float col=vn(vec2(a*(16.+f*8.),d.y*2.+f));vec3 rock=mix(vec3(.30,.235,.175),vec3(.115,.085,.065),f*.5)*(.40+band*.55+col*.45);
      c=mix(c,rock*(.55+.8*smoothstep(-.1,h,d.y)),in_);}return c;`,
    ground: `float h=fbm(p*.42);float y=h*9.;float step_=smoothstep(.0,.16,fract(y));float tone=vn(vec2(floor(y),2.))*.35;vec3 c=vec3(.34,.275,.21)*(.50+tone+.35*vn(p*5.))*mix(.35,1.,step_);float moss=smoothstep(.55,.75,fbm(p*.6+9.));c=mix(c,vec3(.13,.16,.07),moss*.55);${'glow=vec3(0.);'}return c;` },

  // ---------- นักธนู ----------
  // ศรทะลวงนภา: ฟ้าเปิดมีลำแสง ทุ่งหญ้าเขียวลู่ลม
  skybeam: { tint: [0.95, 1.12, 0.92], lit: 0.78, air: { n: 90, c1: [0.4, 1.3, 0.6], c2: [1.6, 1.7, 0.9], fall: -0.5, size: 0.05, shape: 0 },
    sky: `float s=orbAt(d,vec3(0.,.95,.75));vec3 c=mix(vec3(.30,.52,.42),vec3(.05,.17,.24),smoothstep(0.,.7,d.y));float n=fbm(up(d)*1.0+uT*.03);float cl=smoothstep(.42,.72,n)*smoothstep(.18,.55,s);c=mix(c,vec3(.13,.23,.25)*(.6+n),cl*.85);
      vec2 q=vec2(dot(d,normalize(vec3(1.,0.,0.))),d.y);float fan=atan(q.x,1.15-q.y);float ray=smoothstep(.45,.85,vn(vec2(fan*11.,uT*.16)))*smoothstep(1.25,.1,s);c+=vec3(.85,1.0,.55)*(ray*.42+exp(-s*4.2)*.85);float h=.02+.12*rg(az(d),2.4,8.);return mix(c,vec3(.05,.13,.09),smoothstep(h,h-.02,d.y)*.9);`,
    ground: `float gust=smoothstep(.35,.8,vn(vec2(p.x*.35+uT*.9,p.y*.22-uT*.5)));float blade=vn(vec2(p.x*13.+gust*2.,p.y*4.))*.6+vn(p*vec2(29.,8.))*.4;vec3 c=mix(vec3(.05,.15,.05),vec3(.24,.44,.13),blade*.75+gust*.35);
      vec2 g=p*1.7;vec2 k=floor(g);float h=h21(k);float fl=smoothstep(.10,.06,length(fract(g)-.5-(vec2(h21(k+1.),h21(k+5.))-.5)*.6))*step(.80,h);c=mix(c,mix(vec3(.9,.85,.5),vec3(.9,.95,1.),step(.9,h)),fl);glow=vec3(.10,.20,.06)*gust*.35;return c;` },
  // เหยี่ยวพายุ: ลานลอยอยู่เหนือทะเลเมฆ
  hawk: { tint: [0.96, 1.02, 1.08], lit: 0.8, air: { n: 70, c1: [0.7, 0.85, 0.95], c2: [1, 1, 1], fall: 0.2, size: 0.07, shape: 2 },
    sky: `vec3 c=mix(vec3(.52,.74,.92),vec3(.07,.24,.56),smoothstep(0.,.75,d.y));float s=orbAt(d,vec3(-.5,.6,1.));c+=vec3(.9,.8,.55)*(exp(-s*5.)*.35+smoothstep(.10,.08,s));float a=az(d);
      for(int i=0;i<3;i++){float f=float(i);float h=.26-f*.10+(rg(a+uT*.006*(f+1.),2.6+f*1.5,f*4.+2.)-.5)*.52;float puff=vn(vec2(a*(14.+f*6.),d.y*22.))*.5+vn(vec2(a*34.,d.y*50.))*.3;float in_=smoothstep(h+.02,h-.05,d.y+(puff-.4)*.09);vec3 cl=mix(vec3(.55,.66,.80),vec3(1.0,.98,.94),smoothstep(h-.26,h+.02,d.y)*.75+puff*.35);c=mix(c,cl*.66,in_*.93);}return c;`,
    ground: `vec2 v=vec2(uT*.35,uT*.8);float n=fbm(p*.24+v*.24);float n2=fbm(p*.62+v*.62+4.);float cl=smoothstep(.34,.62,n+(n2-.5)*.45);float shade=smoothstep(.2,.9,n2+n*.5);vec2 q=p*.13+v*.07;float land=fbm(q*2.+3.);vec3 deep=mix(vec3(.05,.17,.30),mix(vec3(.10,.24,.10),vec3(.30,.32,.18),smoothstep(.5,.75,land)),smoothstep(.46,.50,land));
      ${'glow=vec3(0.);'}return mix(deep,mix(vec3(.46,.55,.68),vec3(.90,.91,.92),shade),cl);` },
  // มังกรบัญชา: ตาพายุ เมฆเขียวหมุนเป็นเกลียว
  winddrake: { tint: [0.78, 1.12, 1.0], lit: 0.62, air: { n: 150, c1: [0.15, 0.9, 0.65], c2: [0.9, 1.5, 1.2], fall: 0.6, size: 0.07, shape: 2, swirl: 1.6 },
    sky: `vec2 u=up(d);float r=length(u);float a=atan(u.y,u.x);float t=a+log(r+.06)*2.1-uT*.55;float n=fbm(vec2(cos(t),sin(t))*2.4+vec2(r*1.1,2.));float n2=fbm(vec2(cos(t),sin(t))*6.+vec2(r*2.6,7.));vec3 c=vec3(.012,.055,.060)+vec3(.05,.36,.29)*smoothstep(.38,.75,n)+vec3(.35,.75,.60)*smoothstep(.62,.85,n2)*.5;
      c+=vec3(.55,1.15,.85)*exp(-r*2.4)*.85;float h=.02+.16*rg(az(d),2.2,5.);return mix(c,vec3(.010,.040,.042),smoothstep(h,h-.012,d.y));`,
    ground: `float r=length(p);float a=atan(p.y,p.x);float t=a+log(r+.4)*2.2+uT*.8;float n=fbm(vec2(cos(t),sin(t))*3.+r*.18);float n2=vn(vec2(cos(t),sin(t))*9.+r*.7);float s=smoothstep(.50,.70,n);vec3 c=mix(vec3(.035,.11,.095),vec3(.12,.33,.22),s*.7+.3*vn(p*vec2(9.,5.)));
      glow=vec3(.10,.62,.44)*smoothstep(.70,.88,n2)*smoothstep(.3,2.,r)*.42;return c;` },

  // ---------- จอมเวท ----------
  // นาฬิกาหยุดโลก: ในกลไกนาฬิกา หน้าปัดยักษ์อยู่ใต้เท้า เข็มเดินถอยหลัง
  timestop: { tint: [1.15, 1.0, 0.74], lit: 0.6, air: { n: 80, c1: [1.2, 0.75, 0.25], c2: [1.8, 1.5, 0.9], fall: -0.25, size: 0.05, shape: 1 },
    sky: `vec3 c=mix(vec3(.17,.115,.055),vec3(.030,.022,.018),smoothstep(0.,.7,d.y));for(int i=0;i<5;i++){float f=float(i);vec3 at=normalize(vec3(sin(f*1.27-.1),.30+.22*fract(f*.61),cos(f*1.27-.1)));vec3 x=normalize(cross(vec3(0.,1.,0.),at)),y=cross(at,x);float in0=step(0.,dot(d,at));vec2 q=vec2(dot(d,x),dot(d,y))/(.30+.13*fract(f*.43));float r=length(q);float a=atan(q.y,q.x)+uT*.35*(mod(f,2.)*2.-1.);
      float teeth=.055*smoothstep(-.3,.3,sin(a*18.));float ring=smoothstep(.02,.0,abs(r-.80-teeth)-.075);float hub=smoothstep(.02,.0,r-.20);float spoke=smoothstep(.02,.0,abs(fract(a*5./TAU+.5)-.5)*r*1.25-.035)*step(r,.8);float k=max(max(ring,hub),spoke)*in0;c=mix(c,vec3(.40,.25,.09)*(.45+.75*smoothstep(-.8,.8,q.y))+vec3(.35,.2,.06)*smoothstep(.02,.0,abs(r-.875-teeth)),k*.85);}return c;`,
    ground: `float r=length(p);float a=atan(p.x,p.y);float k=0.;k+=ln(r-9.2,.10)+ln(r-8.4,.05)+ln(r-5.6,.05)+ln(r-2.1,.05);float num=step(abs(fract(a*12./TAU+.5)-.5)*r*TAU/12.,.16)*step(6.6,r)*step(r,8.);float mi=step(abs(fract(a*60./TAU+.5)-.5)*r*TAU/60.,.045)*step(8.5,r)*step(r,9.1);
      vec2 h1=rot(-uT*.8)*p,h2=rot(-uT*.10-1.)*p;float ha=smoothstep(.16*(1.-h1.y/7.6)+.02,.0,abs(h1.x))*step(-.9,h1.y)*step(h1.y,7.4);float hb=smoothstep(.24*(1.-h2.y/5.)+.03,.0,abs(h2.x))*step(-.7,h2.y)*step(h2.y,4.8);k=min(1.,k+num+mi+ha+hb);float wear=vn(p*3.)*.5+vn(p*9.)*.5;
      glow=vec3(1.0,.56,.16)*k*.42;return mix(vec3(.15,.105,.065)*(.55+wear*.8),vec3(.62,.42,.17),k*.8);` },
  // ทอชะตา: ท้องฟ้าขึงด้วยด้ายทอง พื้นเป็นผืนผ้าทอ
  loom: { tint: [1.1, 0.98, 0.85], lit: 0.58, air: { n: 90, c1: [1.3, 0.75, 0.2], c2: [2, 1.6, 0.9], fall: -0.3, size: 0.045, shape: 1 },
    sky: `float a=az(d);vec3 c=mix(vec3(.065,.045,.13),vec3(.010,.010,.035),smoothstep(0.,.7,d.y))+stars(d,34.)*.6;float k=0.;for(int i=0;i<7;i++){float f=float(i);float w=a+f*.9;float y=.10+.075*f+.16*sin(w*(1.+mod(f,3.))+f*1.7+uT*.10)+.03*sin(w*7.+uT*.6);float dl=abs(d.y-y);float run=smoothstep(.9,1.,sin(w*2.-uT*1.6+f));k+=smoothstep(.0055,.001,dl)*(.45+run*1.6)+exp(-dl*70.)*.07;}
      return c+vec3(1.25,.74,.22)*k;`,
    ground: `vec2 g=rot(.785)*p*3.4;vec2 f=fract(g)-.5;vec2 n=floor(g);float over=mod(n.x+n.y,2.);float warp=smoothstep(.48,.30,abs(f.x)),weft=smoothstep(.48,.30,abs(f.y));float th=mix(warp*(.65+.35*cos(f.y*3.1)),weft*(.65+.35*cos(f.x*3.1)),over);vec2 m=rot(.785)*p*.42;vec2 z=abs(fract(m)-.5);float dia=abs(z.x+z.y-.36);float gold=smoothstep(.055,.03,dia)+smoothstep(.10,.07,z.x+z.y);
      vec3 c=mix(vec3(.060,.045,.13),vec3(.62,.40,.13),min(1.,gold))*(.35+th*.85);glow=vec3(.9,.5,.12)*min(1.,gold)*th*(.10+.32*smoothstep(.9,1.,sin(p.x*.8+p.y*.5-uT*1.8)));return c;` },
  // หมากสวรรค์: กระดานดาว ทางช้างเผือกพาดฟ้า
  starchess: { tint: [0.85, 0.92, 1.2], lit: 0.58, air: { n: 110, c1: [0.5, 0.7, 1.6], c2: [1.6, 1.7, 2], fall: -0.35, size: 0.05, shape: 1 },
    sky: `float band=dot(d,normalize(vec3(.55,.62,-.56)));float n=fbm(vec2(az(d)*1.6,band*5.)+3.);float n2=fbm(d.xy*6.+d.z*4.);vec3 c=vec3(.008,.012,.040)+vec3(.13,.16,.42)*exp(-band*band*9.)*(.35+n)+vec3(.45,.20,.42)*exp(-band*band*26.)*smoothstep(.45,.8,n2)*.7;c+=(stars(d,30.)+stars(d.zyx,52.)*.7+stars(d,85.)*.5)*vec3(1.,1.05,1.3);
      float s=orbAt(d,vec3(-.62,.44,.9));float ball=smoothstep(.150,.144,s);c=mix(c,mix(vec3(.75,.55,.32),vec3(.35,.20,.14),smoothstep(.3,.7,vn(vec2(d.y*46.,d.x*4.))))*(.25+1.1*smoothstep(.20,-.1,s-d.x*.2)),ball);vec2 q=rot(.35)*vec2(az(d)+.60,d.y-.37);float ring=smoothstep(.05,.0,abs(length(q*vec2(1.,3.6))-.255)-.022);return c+vec3(.75,.62,.42)*ring*(1.-ball*step(0.,q.y))*.75;`,
    ground: `float r=length(p);float neb=fbm(p*.22+vec2(uT*.02,0.));vec3 c=vec3(.026,.032,.085)*(.6+neb*1.3);float k=0.;for(int i=0;i<4;i++){float f=float(i);float R=2.6+f*2.15;k+=ln(r-R,.028);float a=uT*(.32-.06*f)+f*2.1;k+=smoothstep(.20,.10,length(p-vec2(cos(a),sin(a))*R))*2.;}
      vec2 g=p*.62;vec2 n=floor(g);float st=0.;for(int j=0;j<=1;j++)for(int i=0;i<=1;i++){vec2 o=n+vec2(float(i),float(j));vec2 at=vec2(h21(o),h21(o+7.));vec2 to=o+vec2(1.,0.);vec2 b=vec2(1.,0.)+vec2(h21(to),h21(to+7.));vec2 q=g-o-at,v=b-at;float h=clamp(dot(q,v)/dot(v,v),0.,1.);st+=smoothstep(.014,.004,length(q-v*h))*step(.5,h21(o+2.))*.35+smoothstep(.075,.0,length(q))*(.6+.4*sin(uT*3.+h21(o)*30.));}
      glow=vec3(.42,.58,1.15)*k*.38+vec3(.75,.85,1.2)*st*.55+vec3(.05,.05,.16)*smoothstep(.5,.8,neb);return c;` },
});
export { REALMS };
