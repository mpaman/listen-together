// รูปทรงแผ่นที่ท่าเสนอใหม่ต้องใช้เพิ่ม · ใส่ลงตารางเดิมก่อนตัววาดเริ่มทำงาน จึงใช้ put() ของเกมได้ทันที
import { F } from './art-shaders.js';

Object.assign(F, {
  // กระดาษที่แผ่ทับพื้น · uP = แผ่ถึงไหน
  paper: `vec4 fx(vec2 p,float r,float a){float n=fbm(p*3.+uS);float e=r+(n-.5)*.3;float in_=smoothstep(uP,uP-.04,e);float ed=smoothstep(uP-.2,uP-.02,e)*in_;
    float fib=vn(vec2(p.x*70.,p.y*8.))*.06+vn(p*110.)*.05;float wash=smoothstep(.5,.8,fbm(p*1.7+uS+9.))*.12;
    vec3 c=vec3(.60,.57,.50)*(.94+fib-wash)-ed*.3;return vec4(max(c,0.)*in_,in_*.97);}`,
  // รอยพู่กัน (เส้น) · uP = ลากถึงไหน ปลายเส้นหมึกแห้งเป็นริ้วขน
  ink: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float sg=p.x>0.?1.:0.;float w=mix(.86,.5,y)*smoothstep(-.02,.05,y)*(1.-.35*smoothstep(.85,1.,y));
    float ed=abs(p.x)+(vn(vec2(y*16.,uS+sg*7.))-.5)*.34+(vn(vec2(y*60.,uS+sg*3.))-.5)*.12;float in_=smoothstep(w,w-.07,ed)*step(y,uP);
    float br=vn(vec2(p.x*26.+uS,y*4.))*.7+vn(vec2(p.x*60.,y*9.+uS))*.3;float dry=smoothstep(.3,1.,y);float k=in_*mix(1.,smoothstep(.38,.56,br),dry);
    float sheen=smoothstep(.62,.9,br)*.05;return vec4(vec3(.012,.012,.02)*k+sheen*k+uC2*exp(-abs(y-uP)*26.)*in_*.5*step(uP,.99),k);}`,
  // หมึกสาดเป็นกำแพงตั้ง · uK = เวลาของการสาด
  inkwall: `vec4 fx(vec2 p,float r,float a){float x=vUv.x,y=vUv.y;float up=sin(min(1.,uK*1.25)*3.14159);float env=smoothstep(0.,.12,x)*smoothstep(1.,.86,x);
    float h=(.25+.75*pw(vn(vec2(x*9.+uS,1.)),1.6)+.35*vn(vec2(x*31.,uS)))*.8*up*env;float body=smoothstep(h,h-.03,y);
    vec2 c=floor(vec2(x*22.,y*11.-uK*4.));float o=h21(c+uS);vec2 f=fract(vec2(x*22.,y*11.-uK*4.))-.5-(vec2(h21(c+uS+3.),h21(c+uS+8.))-.5)*.55;f.y*=.7;float dr=smoothstep(.34*o,.30*o,length(f))*step(.62,o)*smoothstep(h+.42*up,h,y)*env*step(.05,up);
    float k=max(body,dr);float rim=smoothstep(h-.07,h-.01,y)*body;return vec4(vec3(.012,.012,.02)*k+uC2*rim*.22*up,k);}`,
  // ตราประทับชาด
  seal: `float bar(vec2 q,vec2 c,vec2 s){vec2 d=abs(q-c)-s;return smoothstep(.02,-.02,max(d.x,d.y));}
    vec4 fx(vec2 p,float r,float a){float R=max(abs(p.x),abs(p.y));float rough=vn(p*14.+uS)*.09;float sq=smoothstep(.93,.88,R+rough);
    float cut=smoothstep(.02,.0,abs(R-.74)-.03);cut=max(cut,bar(p,vec2(0.,.0),vec2(.05,.6)));cut=max(cut,bar(p,vec2(0.,.42),vec2(.42,.045)));cut=max(cut,bar(p,vec2(0.,.05),vec2(.52,.045)));
    cut=max(cut,bar(rot(.75)*(p-vec2(.27,-.33)),vec2(0.),vec2(.3,.045)));cut=max(cut,bar(rot(-.75)*(p-vec2(-.27,-.33)),vec2(0.),vec2(.3,.045)));
    float k=sq*(1.-cut)*(.75+.35*vn(p*30.));return vec4(uC1*k,k);}`,
  // ดอกซากุระยักษ์ · uP = บานแค่ไหน
  flower: `float petal(float a,float r,float off,float S,out float u,out float R){float s=a/TAU*5.+off;u=(fract(s)-.5)*2.;R=S*(.3+.66*sqrt(max(0.,1.-u*u*1.02)))-S*.12*smoothstep(.2,0.,abs(u));return smoothstep(R,R-.012,r);}
    vec4 fx(vec2 p,float r,float a){float u1,R1,u2,R2;a+=(1.-uP)*1.6;float A=petal(a,r,0.,uP*.99,u1,R1);float B=petal(a,r,.5,uP*.8,u2,R2);
    float t1=r/max(R1,.01),t2=r/max(R2,.01);float v1=smoothstep(.72,.95,vn(vec2(u1*13.+uS,r*2.)))*.35,v2=smoothstep(.72,.95,vn(vec2(u2*12.+uS+4.,r*2.)))*.35;
    vec3 deep=uC1*.42,pale=mix(uC1,uC2,.42)*.62;vec3 c1=mix(deep*.55,pale,t1*t1)+uC2*(v1*t1*.35+smoothstep(.93,.995,t1)*.55);vec3 c2=mix(deep,pale*1.12,t2)+uC2*(v2*.3+smoothstep(.93,.995,t2)*.7);
    float seam=smoothstep(.86,1.,abs(u2));c2*=1.-seam*.5;c1*=1.-smoothstep(.8,1.,abs(u1))*.55;vec3 c=mix(c1*A,c2,B);
    float st=smoothstep(.1,.0,abs(fract(a/TAU*20.)-.5)*r*3.)*step(r,.3*uP)*step(.05,r);float dotk=smoothstep(.022,.012,abs(r-.3*uP))*smoothstep(.2,.1,abs(fract(a/TAU*20.)-.5));
    c+=uC2*(st*.45+dotk*1.3+exp(-r*14.)*1.1);float in_=max(A,B);return vec4(c*in_+uC1*exp(-max(0.,r-uP*.9)*9.)*(1.-in_)*.3*smoothstep(1.,.9,r),in_*.95);}`,
  // กระดานหมากดวงดาว 9x9 ช่อง · uP = แผ่ถึงไหน
  board: `vec4 fx(vec2 p,float r,float a){float m=max(abs(p.x),abs(p.y));vec2 g=(p*.5+.5)*9.;vec2 c=floor(g),f=fract(g);float ck=mod(c.x+c.y,2.);float d=length(c+.5-4.5)/6.4;
    float on=smoothstep(d-.02,d+.08,uP*1.15);vec2 e2=min(f,1.-f);float e=min(e2.x,e2.y);float tile=smoothstep(.0,.03,e-(1.-on)*.5)*step(m,.998);
    float vein=smoothstep(.62,.86,fbm(p*5.+uS+c*.37));vec3 lo=vec3(.022,.03,.085)+uC1*.05*vein;vec3 hi=vec3(.44,.45,.56)*(.86+.2*vn(p*40.))-vein*.13;
    float st=step(.988,h21(floor(p*140.)+uS))*(.5+.5*sin(uT*3.+c.x*2.+c.y));vec3 col=mix(lo+vec3(1.1,1.,.7)*st,hi,ck);
    float ln_=smoothstep(.045,.0,e);float edge=smoothstep(.028,.0,abs(m-.975));float fl=exp(-abs(uP*1.15-d)*11.)*step(uP,.98);
    return vec4((col*tile+uC1*ln_*.3+uC2*fl*.7*tile)*on+uC1*edge*on*.75,on*.96*step(m,.998));}`,
  // ช่องที่จะโดน · uP = ชนิดหมาก*10000 + (ช่องx+50)*100 + (ช่องz+50) (1 เรือ 2 ม้า 3 ควีน) · uK เต็มพอดีตอนหมากลง
  moves: `vec4 fx(vec2 p,float r,float a){float m=max(abs(p.x),abs(p.y));vec2 g=(p*.5+.5)*9.;vec2 c=floor(g)-4.,f=fract(g)-.5;float ty=floor(uP/10000.);float rest=uP-ty*10000.;
    vec2 o=vec2(floor(rest/100.+.001)-50.,mod(rest,100.)-50.);vec2 d=abs(c-vec2(o.x,-o.y));float line_=step(min(d.x,d.y),.1);float dia=step(abs(d.x-d.y),.1);
    float kn=step(abs(d.x-1.)+abs(d.y-2.),.1)+step(abs(d.x-2.)+abs(d.y-1.),.1)+step(d.x+d.y,.1);float on=ty<1.5?line_:(ty<2.5?min(kn,1.):max(line_,dia));
    float far=max(d.x,d.y);float q=max(abs(f.x),abs(f.y));float fill=smoothstep(uK*.62-far*.012,uK*.62-far*.012-.05,q);float rim=smoothstep(.05,.0,abs(q-.44));float last=smoothstep(.8,1.,uK);
    float k=on*step(m,.999)*(fill*(.5+last*.22)+rim*.8+.1);return vec4(mix(uC1,uC2,rim*.4+last*.35)*k,k*.55);}`,
  // หัวอสูรในความมืด: เงาควันมีเขา ตาเรียวสองข้าง กับรอยแยกปากที่มีแสงลอดซี่ฟัน · uP = ลืมตาแค่ไหน
  beast: `float cap(vec2 p,vec2 a,vec2 b,float w,float e){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-mix(w,e,h);}
    vec4 fx(vec2 p,float r,float a){vec2 q=vec2(abs(p.x),p.y);float n=fbm(vec2(p.x*3.,p.y*3.-uT*.45)+uS);float n2=fbm(vec2(p.x*7.,p.y*7.-uT*.9)+uS+3.);
    float hd=length(vec2(q.x*1.05,(p.y+.08)*1.05))-.42;hd=min(hd,length(vec2(q.x*1.5,(p.y+.42)*1.1))-.3);
    hd=min(hd,cap(q,vec2(.24,.16),vec2(.56,.34),.15,.09));hd=min(hd,cap(q,vec2(.56,.34),vec2(.62,.66),.09,.045));hd=min(hd,cap(q,vec2(.62,.66),vec2(.46,.95),.045,.004));
    hd=min(hd,cap(q,vec2(.36,-.02),vec2(.72,.1),.1,.008));hd=min(hd,cap(q,vec2(.34,-.24),vec2(.6,-.3),.1,.006));
    float e0=hd+(n-.5)*.13+(n2-.5)*.07;float in_=smoothstep(.03,-.05,e0);float air=smoothstep(.42,.0,hd+(n-.5)*.55)*.75;
    vec2 e=rot(-.42)*(q-vec2(.2,-.0));float w=.19;float s=clamp(e.x/w,-1.,1.);float up=.075*(1.-s*s)*uP,lo=-.045*(1.-s*s)*uP;float eye=smoothstep(.006,-.004,max(e.y-up,lo-e.y))*step(abs(e.x),w)*step(.03,uP);
    float d=length(vec2(e.x-.01,e.y-.01));float iris=smoothstep(.075,.01,d);float slit=smoothstep(.013,.004,abs(e.x-.01)+abs(e.y)*.05);float glow=exp(-length(vec2(e.x*.6,e.y*1.2))*9.)*uP;
    float my=-.41+q.x*q.x*1.15;float open=.055*uP*smoothstep(.34,.1,q.x);float md=abs(p.y-my)-open;float teeth=abs(fract(p.x*15.)-.5)*2.;float mouth=smoothstep(.01,-.01,md)*step(teeth,.35+.65*(1.-abs(p.y-my)/max(open,.001)))*step(q.x,.34);
    vec3 c=(uC1*(.35+iris*1.1)+uC2*iris*.75)*(1.-slit)*eye+uC1*glow*.38*(1.-eye);c+=uC1*mouth*(.5+n)+uC1*exp(-max(0.,md)*22.)*smoothstep(.36,.1,q.x)*.22*uP;
    float edge=smoothstep(.06,.0,abs(e0+.01))*(.1+.35*smoothstep(.5,.8,n2));c+=uC1*edge*.55*smoothstep(-.7,.4,p.y);
    return vec4(c*smoothstep(1.,.9,r),max(in_*.985,air)*smoothstep(1.,.8,r));}`,
  // ศรวิญญาณ (เส้นจากหางถึงปลาย)
  arrow: `vec4 fx(vec2 p,float r,float a){float y=vUv.y,d=abs(p.x);float sh=smoothstep(.09,.03,d)*step(.08,y)*step(y,.86);float hw=.62*(1.-y)/.2;float hd=smoothstep(hw,hw-.1,d)*step(.8,y)*step(.18*smoothstep(.8,.86,y)*0.,d);
    float notch=step(.8+(.62-d)*.0+d*.09,y);hd*=notch;float fy=fract(y*1.);float fl=smoothstep(.5,.44,d)*step(d*.16,y)*step(y,.2+d*.16);float feather=fl*(.55+.45*step(.5,fract(y*46.-d*3.)));
    float air=exp(-d*4.5)*smoothstep(1.,.6,d)*smoothstep(0.,.4,y);return vec4(uC1*(air*.55+feather*.9+hd*.6)+uC2*(sh*1.1+hd*.9*smoothstep(.0,.3,d/max(hw,.01))),max(max(sh,hd),feather)*.6);}`,
  // รอยกรงเล็บสี่เส้น ฉีกจากบนลงล่าง
  claw: `vec4 fx(vec2 p,float r,float a){vec3 c=vec3(0.);float al=0.;for(int i=0;i<4;i++){float o=(float(i)-1.5)*.4;float x=p.x-o-p.y*p.y*.16+p.y*.1;float len=.92-abs(float(i)-1.4)*.12;
    float t=(len-p.y)/(2.*len);float hd=uK*5.;float w=.085*sin(clamp(t,0.,1.)*3.14159)*(1.-uK*.55)+.0005;float j=(vn(vec2(p.y*13.,uS+float(i)*3.))-.5)*.045;float d=abs(x+j)-w;
    float in_=smoothstep(.012,-.01,d)*step(0.,t)*step(t,min(1.,hd));float g=exp(-max(d,0.)*17.)*step(0.,t)*step(t,min(1.,hd))*sin(clamp(t,0.,1.)*3.14159);
    c+=uC1*g*.7+uC2*smoothstep(.022,.0,abs(d))*in_*1.2;al=max(al,in_);}return vec4(c*(1.-uK*.6),al*.9);}`,
  // ตราล่าเหยื่อ: หัวศรสามอันล้อมเป้า · uP = ติดกี่อัน (0..3)
  sigil: `vec4 fx(vec2 p,float r,float a){float k=0.,h=0.;vec2 q=rot(uT*.35)*p;for(int i=0;i<3;i++){vec2 s=rot(float(i)*TAU/3.)*q;s.y-=.62;float on=smoothstep(float(i),float(i)+.35,uP);
    float d=abs(s.x)*1.5+abs(s.y+.02)*.72-.17;float hole=abs(s.x)*1.5+(s.y-.16)*-1.1-.02;float in_=smoothstep(.012,-.012,max(d,-hole*step(0.,s.y)));k+=ln(d,.022)*.9+in_*on*.8;h+=in_*on*smoothstep(.1,.0,abs(s.x));}
    vec2 w=rot(-uT*.8)*p;float an=atan(w.y,w.x);float dash=step(.3,fract(an*6./TAU));k+=ln(r-.4,.018)*dash+ln(r-.9,.013)*(1.-dash)*.8+ln(r-.94,.01)*.6;
    float cr_=(ln(p.x,.012)*step(abs(p.y),.24)+ln(p.y,.012)*step(abs(p.x),.24))*step(.07,r);k+=cr_*1.1+smoothstep(.055,.03,r)*step(.5,uP);
    return vec4(uC1*k+uC2*(h*.9+cr_*.5)+uC1*exp(-r*3.4)*.16,min(1.,k)*.35);}`,
});
