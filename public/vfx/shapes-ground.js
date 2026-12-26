// ลายบนพื้นชุดใหม่ (Man ขอ 2026-12-26: พื้นแตกสีเหลืองเหมือนกันทุกท่าดูจำเจ) · แต่ละอาชีพมีลายของตัวเอง ทั้งตอนเตือนและตอนโดน
// คืน vec4(สี, ความทึบ) แบบ premultiplied เหมือน art-shaders.js · ใส่ลงตาราง F ก่อนตัววาดเตรียมวัสดุ
import { F } from './art-shaders.js';

// แผ่นหินแตก: x = ห่างจากรอยแยก, yz = เลขสุ่มของแผ่นนั้น (ใช้ทำให้แต่ละแผ่นเอียงคนละทาง)
const CELL = `vec3 cell(vec2 p){vec2 n=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=vec2(h21(n+g),h21(n+g+17.7));float d=length(g+o-f);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec3(b-a,h21(id+3.1),h21(id+9.4));}`;
// สีลาวาตามอุณหภูมิ: แดงคล้ำ → ส้ม → เหลืองขาว
const HEAT = 'vec3 heat(float t){return vec3(1.9,.2,.015)*smoothstep(0.,.4,t)+vec3(.3,.62,.04)*smoothstep(.35,.8,t)+vec3(.1,.45,.5)*smoothstep(.8,1.2,t);}';
// ระยะถึงขอบเขตที่โดน 0 กลาง 1 ขอบ · uP > 0 = แถบยาว (เทียบจากเส้นกลาง) · g = พิกัดลายที่ไม่ยืดตามแถบ
const ZONE = `float strip=step(.01,uP);vec2 g=mix(p*4.,vec2(p.x*2.2,p.y*2.2*max(uP,1.)),strip);float m=mix(r,abs(p.x),strip);
    float tip=mix(1.,smoothstep(1.,.97,abs(p.y)),strip);float rag=(vn(g*1.7+uS)-.5)*.07;float in_=smoothstep(1.,.97,m+max(0.,rag))*tip;float front=1.-uK*1.04;`;

Object.assign(F, {
  // พื้นหินแตกมีความลึก: แผ่นหินเอียงคนละทาง ร่องดำ ขอบแผ่นรับแสง · แสงร้อนอยู่แค่ก้นร่องแล้วเย็นลง · uP = ความถี่ของแผ่น
  crack: `${CELL}
    vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*26.);vec2 q=p*uP*1.15+vec2(fbm(p*3.+uS),fbm(p*3.+uS+5.))*.75+uS;
    float reach=R*(.72+.4*vn(vec2(cos(a),sin(a))*2.3+uS));float in_=smoothstep(reach,reach-.16,r);vec3 c=cell(q),c2=cell(q+vec2(.05,.075));
    float w=.02+.15*max(0.,1.-r*1.1);float gap=1.-smoothstep(w*.55,w,c.x);float lip=smoothstep(w,w+.05,c.x)*(1.-smoothstep(w,w+.06,c2.x));
    float tilt=(c.y-.5)*1.+(c.z-.5)*.7;float dust=fbm(p*9.+uS);float near=smoothstep(1.,.1,r);
    vec3 slab=vec3(.33,.30,.27)*(.62+tilt*.75+dust*.35);float cover=(.3+.5*near)*(1.-gap);
    float hot=exp(-uK*3.2)*near;vec3 lava=(uC1*.95+uC2*smoothstep(.5,0.,c.x/w)*hot*.7)*gap*hot;
    return vec4((slab*cover+vec3(.75,.7,.62)*lip*.22*near+lava)*in_,in_*max(gap*.92,cover)*(1.-uK*uK*.6));}`,
  // แอ่งลาวาจริง: เปลือกดำลอยเคลื่อนช้า ๆ รอยต่อเรืองตามความร้อน ขอบเย็นเป็นสันดำ · uP = แผ่ถึงไหน
  lavapool: `${CELL}${HEAT}
    vec4 fx(vec2 p,float r,float a){float e=r+(fbm(p*2.6+uS)-.5)*.34;float edge=uP-e;float in_=smoothstep(0.,.02,edge);vec2 flow=vec2(uT*.11,uT*.07);
    vec2 q=p*3.1+vec2(fbm(p*2.+flow),fbm(p*2.-flow+4.))*1.5+uS;vec3 c=cell(q);float old=smoothstep(.62,1.,uK);
    float body=fbm(p*4.-flow*2.+uS);float t=(1.-smoothstep(.0,.16+.2*body*(1.-old),c.x))*(1.05-old*.7)+smoothstep(.5,.85,body)*.55*(1.-old)*smoothstep(0.,.3,edge);
    t*=.8+.25*sin(uT*3.+c.y*9.);vec3 crust=vec3(.055,.038,.034)*(.6+1.1*vn(q*7.))+vec3(.32,.05,.01)*c.y*(1.-old)*.6;
    float rim=smoothstep(.09,.02,edge);vec3 col=mix(crust,heat(t),smoothstep(.04,.35,t));col=mix(col,vec3(.05,.036,.03)+heat(.35)*.16*(1.-old),rim);
    float air=exp(-max(0.,-edge)*9.)*(1.-in_)*smoothstep(1.,.8,r);return vec4(col*in_+vec3(.7,.13,.015)*air*(1.-old)*.55,in_);}`,
  // เตือนของคนเถื่อน: แผ่นหินถูกงัดขึ้นทีละแผ่นจากขอบเข้ากลาง สีหินล้วน มีแสงร้อนแค่ในร่องตรงแนวที่กำลังลาม
  omenRock: `${CELL}
    vec4 fx(vec2 p,float r,float a){${ZONE}vec2 q=g*1.5+vec2(fbm(g*1.3+uS),fbm(g*1.3+uS+5.))*1.5;vec3 c=cell(q),c2=cell(q+vec2(.07,.11));float fine=cell(q*2.7+4.).x;
    float lift=smoothstep(front-.02,front+.2,m+rag+(c.y-.5)*.22);float w=.02+.06*lift;float gap=max(1.-smoothstep(w,w*2.2,c.x),(1.-smoothstep(.0,.05,fine))*.55*lift);float lip=(1.-smoothstep(.05,.14,c2.x))*(1.-gap);
    float tilt=(c.y-.5)*1.3+(c.z-.5)*.8;float grit=vn(g*17.)*.5+vn(g*41.)*.5;vec3 slab=vec3(.25,.225,.2)*(.62+tilt*lift*.85+.5*grit);float head=exp(-abs(m+rag-front)*13.)*step(.02,uK);float last=smoothstep(.84,1.,uK);
    float chip=vn(vec2(mix(a*13.,g.y*4.,strip),uS));float rim=smoothstep(.93-.05*chip,.965,m)*in_*step(.22,chip);vec3 col=slab*(.2+.8*lift)*(1.-gap)*.75+vec3(.62,.57,.5)*(lip*lift*.28+rim*.8);
    col+=uC1*gap*(head*.55+last*.5);return vec4(col*in_,in_*max(gap*.92,.42+.4*lift));}`,
  // เตือนของจอมเวท: ท้องฟ้ากลางคืนบนพื้น วงโคจรเงินหดเข้ากลาง
  omenStar: `vec4 fx(vec2 p,float r,float a){${ZONE}float sky=fbm(g*.7+uS);vec2 s=g*3.2;vec2 i=floor(s);float o=h21(i+uS);vec2 f=fract(s)-.5-(vec2(h21(i+2.),h21(i+8.))-.5)*.7;
    float star=smoothstep(.10*o,.0,length(f))*step(.72,o)*(.6+.4*sin(uT*5.+o*40.));float lit=smoothstep(front-.02,front+.12,m);
    float ring=ln(m-front,.022)*step(.02,uK)+exp(-abs(m-front)*16.)*.35;float rim=ln(m-.955,.02);float tick=step(.5,fract(mix(a*24./TAU,g.y*1.6,strip)+uT*.12))*step(.89,m)*step(m,.935);
    float last=smoothstep(.86,1.,uK);vec3 c=vec3(.012,.014,.05)+uC1*(.07+.22*smoothstep(.45,.8,sky))*(.5+lit)+uC2*(star*.9+ring*.75+rim*.8+tick*.5)+uC1*last*.35;return vec4(c*in_,in_*(.62+.18*lit));}`,
  // เตือนของนักดาบ: พู่กันลากเส้นรอบเขต ครบรอบเมื่อไหร่โดนเมื่อนั้น
  omenInk: `vec4 fx(vec2 p,float r,float a){${ZONE}float turn=mix(atan(p.x,p.y)/TAU+.5,p.y*.5+.5,strip);float done=smoothstep(uK*1.03,uK*1.03-.015,turn);
    float hair=vn(vec2(turn*60.,m*26.+uS));float w=.075*(.55+.6*vn(vec2(turn*7.,uS)))*(1.-.35*turn);float d=abs(m-.9)-w;float brush=smoothstep(.02,-.02,d+(hair-.5)*.07)*done;
    float wash=smoothstep(.35,.75,fbm(g*.9+uS))*.16;float edge=smoothstep(.03,.0,abs(d))*done;float pen=exp(-abs(turn-uK)*46.)*smoothstep(.2,.0,abs(m-.9));float guide=ln(m-.955,.012);float last=smoothstep(.86,1.,uK);
    vec3 c=uC1*(guide*.55+edge*.5+last*.16)+uC2*(pen*1.2+edge*.35);return vec4(c*tip,max(in_*(.24+wash+.2*last),brush*.93)*tip);}`,
  // เตือนของนักฆ่า: บ่อเงาดำ ควันเลื้อยเข้ากลาง
  omenShade: `vec4 fx(vec2 p,float r,float a){${ZONE}float n=fbm(g*1.1+vec2(uT*.25,-uT*.2)+uS);float wisp=smoothstep(.5,.72,fbm(vec2(mix(a*2.2,g.y,strip),m*5.-uT*1.4)+uS));
    float lit=smoothstep(front-.02,front+.2,m+(n-.5)*.22);float head=exp(-abs(m+(n-.5)*.2-front)*12.)*step(.02,uK);float rim=smoothstep(.055,.0,abs(m-.93+(n-.5)*.07));float last=smoothstep(.86,1.,uK);
    vec3 c=uC1*(rim*.95+head*.65+wisp*lit*.4+last*.25)+uC2*rim*.22;return vec4(c*in_,in_*(.62+.28*n));}`,
  // เตือนของนักธนู: ลมหมุนวนเข้ากลาง หญ้าลู่ตามแนว
  omenWind: `vec4 fx(vec2 p,float r,float a){${ZONE}float t=mix(a+log(r+.06)*1.9+uT*2.6,g.y*1.4-uT*4.,strip);float n=fbm(mix(vec2(cos(t),sin(t))*2.6+r,vec2(g.x*3.+uS,t),strip)+uS);
    float n2=vn(mix(vec2(cos(t*1.),sin(t*1.))*7.+r*3.,vec2(g.x*9.+uS,t*1.6),strip));float streak=smoothstep(.55,.74,n)+smoothstep(.74,.9,n2)*.7;float lit=smoothstep(front-.05,front+.15,m);
    float rim=ln(m-.95,.022)*(.55+.45*step(.4,fract(mix(a*9./TAU,g.y,strip)-uT*.5)));float head=exp(-abs(m-front)*13.)*step(.02,uK);float last=smoothstep(.86,1.,uK);
    vec3 c=uC1*(streak*(.16+lit*.75)+head*.4+last*.25)+uC2*(rim*.8+streak*lit*.22);return vec4(c*in_,in_*(.3+.16*lit));}`,

  // ---------- รอยที่เหลือบนพื้นหลังโดน แยกตามพลัง (แทนพื้นแตกแบบเดียวทุกอาชีพ) ----------
  // ลมกวาด: รอยครูดเป็นเกลียว
  gust: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*18.);float t=a+log(r+.08)*2.4;float n=fbm(vec2(cos(t),sin(t))*5.+uS);float s=smoothstep(.54,.7,n)*smoothstep(R,R-.3,r)*smoothstep(.04,.22,r);
    float hot=exp(-uK*4.);return vec4(uC1*s*(.12+hot*.6)+uC2*s*hot*.25,s*.42*(1.-uK));}`,
  // แผนที่ดาวไหม้ติดพื้น
  astral: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*16.);float k=0.;for(int i=0;i<3;i++){float q=.34+float(i)*.27;k+=ln(r-q*R,.011)*(.6+.4*step(.35,fract(a*(5.+float(i)*4.)/TAU+uS+uT*.06*(float(i)-1.))));}
    float st=0.;for(int i=0;i<9;i++){float q=float(i)*2.4+uS;vec2 c=vec2(cos(q),sin(q))*(.2+.075*float(i))*R;float d=length(p-c);st+=smoothstep(.045,.0,d)+exp(-d*26.)*.35;}
    float scorch=smoothstep(1.,.2,r)*.5;float cool=1.-uK;return vec4((uC1*k*.5+uC2*st*.8)*cool,(scorch+k*.2)*cool*smoothstep(1.,.9,r));}`,
  // เลือดกับเงาสาด
  splat: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*20.);float arm=vn(vec2(a*3.2,uS))*.5+vn(vec2(a*9.,uS+4.))*.32;float e=r-(.34+arm*.62)*R;float in_=smoothstep(.03,-.02,e);
    vec2 g=p*7.;vec2 i=floor(g);float o=h21(i+uS);float dot_=smoothstep(.3*o,.2*o,length(fract(g)-.5))*step(.7,o)*smoothstep(R,R-.2,r)*step(.3,r);float k=max(in_,dot_);float wet=smoothstep(.55,.8,fbm(p*5.+uS));
    float edge=exp(-abs(e)*26.);return vec4((uC1*(.13+wet*.14+edge*.3*exp(-uK*5.)))*k*(1.-uK*.4),k*.8*(1.-uK*uK));}`,
  // ไหม้เกรียม (สายฟ้า แสงอรุณ)
  scorch: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*24.);float ray=vn(vec2(cos(a),sin(a))*6.+uS)*.55+vn(vec2(cos(a),sin(a))*15.+uS)*.3;float in_=smoothstep(R,R-.5,r+(ray-.4)*.55);
    float vein=smoothstep(.05,.0,abs(fbm(vec2(a*2.6,r*2.2)+uS)-.5))*smoothstep(1.,.2,r);float hot=exp(-uK*5.);return vec4((uC1*vein*(.15+hot)+uC2*vein*hot*.6)*in_,in_*(.45+vein*.3)*(1.-uK));}`,
  // ฝุ่นหินหรือควันภูเขาไฟ: ก้อนฟุ้งมีแสงด้านบน เงาด้านล่าง ไม่เรืองแสง
  dust: `vec4 fx(vec2 p,float r,float a){float n=fbm(p*1.9+uS+vec2(0.,-uK*.7));float n2=fbm(p*4.6+uS+vec2(uK*.5,-uK));float d=r+(n-.5)*.95;float k=smoothstep(.82,.25,d)*smoothstep(0.,.45,1.-uK-(1.-n2)*.3);
    float day=.45+.6*smoothstep(-.7,.8,p.y+(n2-.5)*1.4);return vec4(uC1*day*k*.62,k*.62);}`,
  // ลำลาวาพุ่ง (เส้นจากปากหลุมถึงยอด) · ก้อนหลอมไหลขึ้น เย็นเป็นเปลือกดำตรงขอบ
  geyser: `${HEAT}
    vec4 fx(vec2 p,float r,float a){float y=vUv.y;float n=fbm(vec2(p.x*2.6+uS,y*4.2-uT*5.5));float n2=fbm(vec2(p.x*7.+uS,y*10.-uT*9.));float w=mix(.42,.95,y*y)*(.62+.55*n);
    float d=abs(p.x+(n-.5)*.5*y)/w;float top=1.-smoothstep(.55,1.,y+(n2-.5)*.7+uK*.55);float k=smoothstep(1.,.78,d)*top*smoothstep(1.,.75,uK);float t=(1.15-d*.75)*(.62+.6*n2)*(1.-uK*.55)*(1.1-y*.45);
    vec3 c=mix(vec3(.05,.03,.025),heat(t),smoothstep(.12,.45,t));return vec4(c*k,k);}`,
  // วงหมึกที่ตวัดครั้งเดียว (เอ็นโซ) · uP = ลากถึงไหน 0..1 · หมึกสดมีแสงม่วงวิ่งตามเส้น บอกว่ายังบาดอยู่
  enso: `vec4 fx(vec2 p,float r,float a){float t=atan(p.x,p.y)/TAU+.5;float on=smoothstep(uP*1.03,uP*1.03-.012,t);float hair=vn(vec2(t*70.,r*34.+uS));float hair2=vn(vec2(t*22.,r*60.+uS));
    float w=.082*(1.15-.62*t)*(.8+.45*vn(vec2(t*9.,uS)));float d=abs(r-.88-.016*sin(t*9.+uS))-w;float dry=smoothstep(.45,1.,t);float k=smoothstep(.014,-.014,d+(hair-.5)*.055)*mix(1.,smoothstep(.34,.6,hair2),dry)*on;
    vec2 g=p*13.;vec2 i=floor(g);float o=h21(i+uS);float drop=smoothstep(.32*o,.2*o,length(fract(g)-.5))*step(.86,o)*smoothstep(.2,.06,abs(r-.88))*on;float run=smoothstep(.93,1.,sin((t-uT*.45)*TAU*2.))*k;
    float rim=exp(-abs(d)*46.)*on;float wash=smoothstep(.88,.2,r)*.16*on*smoothstep(.35,.75,fbm(p*3.+uS));k=max(k,drop);return vec4(uC1*(rim*.62+run*.5)+uC2*run*.45,max(k*.95,wash));}`,
  // ม่านหมึกบาง ๆ ลุกขึ้นจากเส้น (ท่อรอบวง)
  veil: `vec4 fx(vec2 p,float r,float a){float x=vUv.x*TAU,y=vUv.y;vec2 q=vec2(cos(x),sin(x));float n=fbm(q*4.+vec2(uS,y*1.5-uT*.9));float n2=vn(vec2(vUv.x*90.,y*6.-uT*3.+uS));float h=.2+.75*n;
    float k=smoothstep(h,h-.4,y)*(.55+.45*n2);float edge=smoothstep(.12,.0,abs(y-h+.12))*k;return vec4(uC1*(edge*.8+.05*k)+uC2*edge*.12,k*.62*(1.-y*.6));}`,
  // ตราประหาร: กากบาทเลือดในวง วงนอกหดตามเวลาที่เหลือ
  doom: `vec4 fx(vec2 p,float r,float a){float t=atan(p.x,p.y)/TAU+.5;float arc=step(t,1.-uK);float ring=ln(r-.86,.045)*arc+ln(r-.86,.012)*.35;vec2 q=rot(.785)*p;float j=(vn(q*9.+uS)-.5)*.05;
    float arm=max(smoothstep(.085*(1.-abs(q.y)/.72),.0,abs(q.x+j))*step(abs(q.y),.7),smoothstep(.085*(1.-abs(q.x)/.72),.0,abs(q.y+j))*step(abs(q.x),.7));float beat=.75+.25*sin(uT*(7.+uK*22.));
    float drip=smoothstep(.03,.0,abs(p.x-.42+j))*step(-.95,p.y)*step(p.y,-.4)*.6;float k=max(max(arm,ring),drip);return vec4(uC1*(k*beat+exp(-r*3.2)*.28)+uC2*(arm*.55+ring*.25)*beat,k*.6);}`,
  // วงบอกเวลาใต้เท้า: เส้นหดตามเข็มจนหมด
  timer: `vec4 fx(vec2 p,float r,float a){float t=atan(p.x,p.y)/TAU+.5;float arc=smoothstep(1.-uK,1.-uK-.01,t);float k=smoothstep(.075,.04,abs(r-.88))*arc;float base=ln(r-.88,.02)*.4;float head=exp(-length(p-vec2(sin((.5-uK)*TAU),cos((.5-uK)*TAU))*.88)*13.);
    float low=smoothstep(.7,1.,uK)*(.5+.5*sin(uT*16.));return vec4(uC1*(k*.9+base)+uC2*(k*(.25+low*.6)+head*.7),max(k*.7,base*.4));}`,
  // ทรายดูด: คลื่นทรายไหลลงกลาง
  quicksand: `vec4 fx(vec2 p,float r,float a){float e=r+(fbm(p*3.+uS)-.5)*.2;float in_=smoothstep(uP,uP-.05,e);float t=a+r*1.6+uT*.9;float rip=sin((r*15.+uT*3.4)+fbm(vec2(cos(t),sin(t))*2.+uS)*5.);
    float grain=vn(p*90.+uS)*.5+vn(p*46.-uT*.6)*.5;float hole=smoothstep(.42,.02,r);vec3 sand=vec3(.62,.47,.28)*(.6+.24*rip*smoothstep(.05,.3,r)+.32*grain)*(1.-hole*.8);
    float shine=step(.955,grain)*(1.-hole);float rim=smoothstep(.12,.02,uP-e);return vec4((sand+uC2*shine*.5+vec3(.85,.7,.45)*rim*.25)*in_,in_*.94);}`,
});
