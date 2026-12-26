// รูปทรงธีมภาพวาดหมึกจีน (Man ขอ 2026-12-26: ขาวดำแบบพู่กันสังหาร) · หมึกเป็นชิ้นทึบสีดำ มีแค่ตราแดงที่มีสี ไม่มีแสงเรือง
import { F } from './art-shaders.js';

Object.assign(F, {
  // กระดาษวงกลมที่มีภูเขาหมึกวาดอยู่ข้างใน · uP = แผ่ถึงไหน 0..1
  inkland: `vec4 fx(vec2 p,float r,float a){float n=fbm(p*3.+uS);float e=r+(n-.5)*.10;float in_=smoothstep(uP*.98,uP*.98-.03,e);
    float fib=vn(vec2(p.x*80.,p.y*7.))*.05+vn(vec2(p.x*7.,p.y*90.))*.04;vec3 c=vec3(.66,.63,.55)*(.95+fib);
    for(int i=0;i<3;i++){float f=float(i);float h=.42-f*.36+(vn(vec2(p.x*(2.3+f)+uS+f*5.,f))-.5)*.62+(vn(vec2(p.x*8.+uS,f+3.))-.5)*.16;float d=h-p.y;float m=smoothstep(-.008,.012,d+(vn(p*46.)-.5)*.014);
      float wet=exp(-max(0.,d)*(4.6-f*.6));float fold=smoothstep(.52,.8,vn(vec2(p.x*13.+d*7.,d*6.+f*4.)));c=mix(c,vec3(.035,.035,.04),m*clamp(wet*(.38+.24*f)+fold*wet*.42,0.,.92));}
    float river=smoothstep(.05,.0,abs(p.y+.62+.09*sin(p.x*6.+uS)))*.16;c*=1.-river;float s=length(p-vec2(-.42,.56));c=mix(c,vec3(.62,.045,.025),smoothstep(.115,.105,s+(vn(p*50.)-.5)*.012));
    float tide=smoothstep(uP*.98-.12,uP*.98-.02,e)*.34;return vec4(max(c-tide,0.)*in_,in_*.97);}`,
  // วงพู่กันตวัดครั้งเดียว เส้นหนา ปลายแห้งเป็นริ้วขน มีหยดกระเซ็น · uP = ลากถึงไหน
  brushring: `vec4 fx(vec2 p,float r,float a){float t=atan(p.x,p.y)/TAU+.5;float on=smoothstep(uP*1.03,uP*1.03-.010,t);float br=vn(vec2(t*16.,r*58.+uS))*.6+vn(vec2(t*42.,r*120.+uS))*.4;
    float w=.115*(1.12-.55*t)*(.78+.5*vn(vec2(t*7.,uS)));float mid=.86-.03*sin(t*7.+uS);float d=abs(r-mid)-w+(vn(vec2(t*90.,uS+step(mid,r)*9.))-.5)*.030;float dry=smoothstep(.30,1.,t);
    float k=smoothstep(.010,-.010,d)*mix(1.,smoothstep(.34,.52,br),dry)*on;vec2 g=p*11.;vec2 i=floor(g);float o=h21(i+uS);float drop=smoothstep(.34*o,.26*o,length(fract(g)-.5-(vec2(h21(i+2.),h21(i+4.))-.5)*.4))*step(.80,o)*smoothstep(.26,.08,abs(r-.88))*on;
    k=max(k,drop);float sheen=smoothstep(.66,.92,br)*.055;return vec4((vec3(.010,.010,.014)+sheen)*k,k);}`,
  // ม่านภูเขาหมึกลุกรอบวง (ท่อ): เข้มที่สันเขา จางลงพื้นเหมือนหมอก
  inkmist: `vec4 fx(vec2 p,float r,float a){float x=vUv.x*TAU,y=vUv.y;vec2 q=vec2(cos(x),sin(x));float k=0.;for(int i=0;i<2;i++){float f=float(i);float h=(.42+f*.12)*(.35+1.15*vn(q*(2.6+f*1.9)+uS+f*4.))+.12*vn(q*14.+uS)+.03*sin(uT*1.4+x*3.);float d=h-y;
    float m=smoothstep(-.012,.02,d+(vn(vec2(vUv.x*150.,y*18.))-.5)*.05);k=max(k,m*(.20+.72*exp(-max(0.,d)*4.2))*(.78-.24*f));}float bristle=.72+.4*vn(vec2(vUv.x*210.,y*5.+uS));return vec4(vec3(.018)*k,clamp(k*bristle,0.,.9));}`,
  // เส้นฟันพู่กัน (แผ่นโค้ง): ดำทึบ ริ้วขน ขอบกระดาษขาวบาง ๆ ให้เห็นชัดบนพื้นมืด
  brush: `vec4 fx(vec2 p,float r,float a){float x=vUv.x,y=vUv.y;float h=min(1.,uK*5.)*1.02;float tail=max(0.,uK*1.45-.45);float vis=smoothstep(h,h-.02,x)*smoothstep(tail-.05,tail+.12,x);float th=sin(clamp(x,0.,1.)*3.14159);float in_=1.-th*.80;float q=(y-in_)/max(.001,1.-in_);if(q<0.)return vec4(0.);
    float br=vn(vec2(x*5.+uS,y*70.))*.6+vn(vec2(x*11.,y*150.+uS))*.4;float k=smoothstep(0.,.10,q)*smoothstep(1.,.93,q+(vn(vec2(x*50.,uS))-.5)*.10)*mix(smoothstep(.30,.50,br),1.,smoothstep(.95,.25,abs(x-.38)*1.7))*vis;
    float edge=smoothstep(.90,.985,q)*smoothstep(1.,.99,q)*vis;return vec4(vec3(.012)*k+vec3(1.05,1.,.9)*edge*.85,max(k,edge*.8));}`,
  // หมึกสาดแตกกระจาย หันหากล้อง
  inksplash: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*9.);float arm=pw(vn(vec2(cos(a),sin(a))*6.5+uS),2.4)*1.7+vn(vec2(cos(a),sin(a))*17.+uS)*.16;float e=r-(.20+arm*.62)*R;float body=smoothstep(.02,-.02,e);
    vec2 g=p*8.5/max(R,.2);vec2 i=floor(g);float o=h21(i+uS);float drop=smoothstep(.36*o,.28*o,length(fract(g)-.5-(vec2(h21(i+1.),h21(i+6.))-.5)*.4))*step(.64,o)*smoothstep(.98*R,.72*R,r)*step(.2*R,r);float k=max(body,drop)*(1.-smoothstep(.55,1.,uK));
    float rim=smoothstep(.05,.0,abs(e+.02))*body;return vec4(vec3(.012)*k+vec3(.9,.86,.78)*rim*.16*(1.-uK),k);}`,
});
