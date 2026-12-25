// รูปทรงของสกิลชุดที่ 3 (พอร์ตจากหน้าข้อเสนอที่ Man เลือก 2026-12-25) · ทุกตัวคืน vec4(สี, ความทึบ) แบบ premultiplied: ทึบ 0 = บวกแสง, ทึบ 1 = บังฉากหลัง
// ผสมสองแบบในชิ้นเดียวได้ จึงทำหลุมดำ (ดำสนิท ขอบเรือง) กับรอยแยกมิติได้โดยไม่ต้องซ้อนหลายแผ่น
export const HEAD = /* glsl */ `
varying vec2 vUv; uniform float uT,uK,uA,uS,uP,uInk; uniform vec3 uC1,uC2;
#define TAU 6.2831853
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.3)*.3+vn(p*4.3+3.1)*.15;}
float cr(vec2 p){vec2 n=floor(p),f=fract(p);float a=9.,b=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=vec2(h21(n+g),h21(n+g+17.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
float ln(float d,float w){return smoothstep(w,0.,abs(d));}
// ลายริ้วรอบวงแบบไม่มีรอยต่อที่มุม 180 องศา
float swirl(float a,float r,float n,float tw,float sp){float t=a+log(r+.05)*tw-uT*sp;return fbm(vec2(cos(t),sin(t))*n+vec2(r*2.,uS));}
// ห้ามใช้ pow ของ GLSL: ฐานติดลบได้ NaN แล้วแสงฟุ้งทำจอดำทั้งลาน
float pw(float b,float e){return exp2(e*log2(max(b,1e-5)));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;
// uInk = บังพื้นหลังตามความสว่างของชิ้นนั้น · บนหิมะถ้าบวกแสงอย่างเดียวจะซีดจนมองไม่เห็น
export const TAIL = `void main(){vec2 p=vUv*2.-1.;vec4 c=fx(p,length(p),atan(p.y,p.x));c.rgb=max(c.rgb,0.);float l=min(1.,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(c.rgb*uA,clamp(max(c.a,l*uInk),0.,1.)*min(uA,1.));}`;
export const VERT = `varying vec2 vUv;uniform float uB,uR;uniform vec2 uW;uniform vec3 uE0,uE1;
void main(){vUv=uv;
if(uB<.5){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);return;}
if(uB<1.5){float c=cos(uR),s=sin(uR);vec2 q=position.xy*uW;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y);gl_Position=projectionMatrix*m;return;}
vec3 a=(viewMatrix*vec4(uE0,1.)).xyz,b=(viewMatrix*vec4(uE1,1.)).xyz,d=b-a;float L=length(d);
vec3 x=cross(d,a);x=x/max(length(x),1e-4);vec3 z=cross(x,d/max(L,1e-4));
gl_Position=projectionMatrix*vec4(mix(a,b,uv.y)+x*(position.x*uW.x+normal.x*L)+z*normal.y*L,1.);}`;

export const F = {
  glow: `vec4 fx(vec2 p,float r,float a){float k=max(0.,1.-r);return vec4(uC1*k*k*.8,0.);}`,
  dark: `vec4 fx(vec2 p,float r,float a){float k=smoothstep(1.,.1,r+fbm(p*3.+uS)*.35);return vec4(uC1*.02*k,k*.85);}`,
  rune: `vec4 fx(vec2 p,float r,float a){
    float dr=smoothstep(0.,.05,uK*6.-(a/TAU+.5));
    float k=ln(r-.95,.014)+ln(r-.8,.01)*.8+ln(r-.46,.01)*.7;
    k+=step(.5,fract(a*30./TAU+uT*.1))*step(.83,r)*step(r,.915)*step(.35,h21(vec2(floor(a*30./TAU+uT*.1),uS)));
    float s=0.;vec2 q=rot(uT*.5)*p;for(int i=0;i<4;i++){float t=float(i)*TAU/8.;vec2 n=vec2(cos(t),sin(t));s+=ln(abs(dot(q,n))-.325,.01)*step(r,.8)*step(.3,r);}
    k+=s*.7+exp(-abs(r-.95)*16.)*.25;return vec4(mix(uC1,uC2,k*.3)*k*dr,0.);}`,
  crack: `vec4 fx(vec2 p,float r,float a){float R=1.-exp(-uK*22.);vec2 q=p*uP+vec2(fbm(p*3.+uS),fbm(p*3.+uS+5.))*1.5;float e=cr(q);
    float w=.02+.09*max(0.,1.-r);float l=1.-smoothstep(0.,w,e);float hot=exp(-uK*5.);float in_=smoothstep(R,R-.25,r+vn(vec2(a*3.,uS))*.35);
    float ray=smoothstep(.86,1.,sin(a*9.+fbm(p*3.+uS)*6.))*max(0.,1.-r*1.3);
    float g=(l+ray*.6)*in_;return vec4(mix(uC1,uC2,hot*.7)*g*(.35+hot*1.6),in_*.4*(1.-uK));}`,
  wave: `vec4 fx(vec2 p,float r,float a){float R=1.-(1.-uK)*(1.-uK)*(1.-uK);R*=.92;float w=.05+.1*(1.-uK);float d=r-R+(vn(vec2(a*6.,uS))-.5)*.05;
    float k=ln(d,w*.35)*1.4+smoothstep(-w*3.5,0.,d)*step(d,0.)*(.25+.6*vn(vec2(a*26.,r*3.+uS)));return vec4(mix(uC1,uC2,ln(d,w*.3))*k*(1.-uK),0.);}`,
  flare: `vec4 fx(vec2 p,float r,float a){float s=pw(abs(sin(a*4.+uS)),26.)+pw(abs(sin(a*7.+uS*1.7)),36.)*.65+pw(abs(sin(a*2.)),90.)*1.2;
    float ray=smoothstep(1.,0.,r/(.1+min(s,1.)*.88));float c=exp(-r*11.);return vec4(uC1*ray*ray*1.2+uC2*c*1.3,0.);}`,
  spiral: `vec4 fx(vec2 p,float r,float a){float n=swirl(a,r,2.6,uP,5.);float n2=swirl(a,r,6.,uP*1.2,8.);
    float k=smoothstep(.52,.78,n)*1.1+smoothstep(.6,.8,n2)*.8;float m=smoothstep(1.,.75,r)*smoothstep(.02,.2,r);
    return vec4(mix(uC1,uC2,smoothstep(.7,.95,n)+max(0.,.4-r))*k*m,m*.35);}`,
  hole: `vec4 fx(vec2 p,float r,float a){
    vec2 q=rot(-.32)*p;float core=.3;float R=length(q);
    vec2 d=vec2(q.x,q.y*4.6);float dr=length(d);float da=atan(d.y,d.x);
    float n=swirl(da,dr,3.,2.2,3.2);float disk=smoothstep(1.02,.55,dr)*smoothstep(.3,.42,dr)*(.12+.95*smoothstep(.38,.78,n));
    float bend=length(vec2(q.x,q.y*1.05));float halo=ln(bend-.38,.06)*(.25+.55*swirl(atan(q.y,q.x),bend,3.,1.,2.6));
    float photon=ln(R-core-.012,.014)*1.5;float blk=1.-smoothstep(core-.012,core,R);
    float front=step(q.y,0.);float dk=disk*(front+(1.-front)*(1.-blk));
    vec3 c=mix(uC1,uC2,smoothstep(.75,.35,dr))*dk+mix(uC1,uC2,.55)*halo*(1.-blk)+uC2*photon;
    float air=exp(-max(0.,R-core)*5.)*.22;return vec4(c+uC1*air*(1.-blk),max(blk*(1.-dk*front),smoothstep(.75,.25,R)*.5));}`,
  rift: `vec4 fx(vec2 p,float r,float a){
    float j=(vn(vec2(p.x*7.,uS))-.5)*.10+(vn(vec2(p.x*24.,uS+4.))-.5)*.04;float taper=max(0.,1.-p.x*p.x);
    float w=taper*uP;float y=p.y+j*taper;float d=abs(y)-w;float in_=smoothstep(.012,-.012,d)*step(.0001,uP);
    float ed=exp(-max(d,0.)*20.)*taper;float line=ln(d,.022+.02*taper)*smoothstep(0.,.12,taper);
    float neb=fbm(vec2(p.x*3.+uT*.2,p.y*7.-uT*.15)+uS);float st=step(.985,h21(floor(p*vec2(90.,45.))+uS));
    vec3 inC=uC1*(.012+smoothstep(.5,.85,neb)*.32)+vec3(1.4)*st;
    float tear=smoothstep(.62,.8,vn(vec2(p.x*9.+uS,p.y*3.-uT*2.)))*exp(-max(d,0.)*7.)*taper*step(0.,d);
    return vec4(inC*in_+uC2*line*1.5+uC1*(ed*.55+tear*.6),in_);}`,
  slash: `vec4 fx(vec2 p,float r,float a){float x=vUv.x,y=vUv.y;float h=min(1.,uK*4.5)*1.02;float tail=max(0.,uK*1.5-.35);
    float vis=smoothstep(h,h-.03,x)*smoothstep(tail-.05,tail+.35,x);float th=sin(min(1.,max(0.,x))*3.14159);
    float in_=1.-th*.92;float q=(y-in_)/max(.001,1.-in_);if(q<0.)return vec4(0.);
    float s=vn(vec2(x*3.-uT*2.,y*26.+uS));float s2=vn(vec2(x*8.-uT*4.,y*60.+uS));
    float e=smoothstep(.86,.98,q)*smoothstep(1.,.985,q);float body=q*q*(.35+.95*smoothstep(.35,.8,s))+smoothstep(.72,.9,s2)*q*.8;
    return vec4((uC1*body*1.3+uC2*e*2.2)*vis*(1.-uK*.5),body*vis*.35);}`,
  beam: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float w=sqrt(max(0.,y*(1.-y)))*2.*(1.-uK*.9);float d=abs(p.x);
    float head=step(y,uK*9.);float c=smoothstep(w*.28,0.,d);float g=smoothstep(w,0.,d);float n=.5+.8*vn(vec2(p.x*7.+uS,y*5.-uT*9.));
    return vec4((uC1*g*n+uC2*c*1.7)*head,g*.15*head);}`,
  pillar: `vec4 fx(vec2 p,float r,float a){float s=vn(vec2(vUv.x*22.,vUv.y*2.-uT*6.+uS));float t=vn(vec2(vUv.x*60.,vUv.y*3.-uT*10.+uS));
    float k=(smoothstep(.45,.9,s)+smoothstep(.65,.95,t)*.8)*pw(max(0.,1.-vUv.y),1.6)*(1.-uK);return vec4(mix(uC1,uC2,smoothstep(.8,1.,s)*.5)*k*.55,0.);}`,
  tornado: `vec4 fx(vec2 p,float r,float a){float t=vUv.x*TAU-uT*7.+vUv.y*5.;vec2 q=vec2(cos(t),sin(t));float n=fbm(q*2.+vec2(vUv.y*3.,uS));float n2=fbm(q*6.+vec2(vUv.y*9.,uS+3.));
    float k=smoothstep(.5,.72,n)*.85+smoothstep(.62,.78,n2)*.8;float m=smoothstep(0.,.08,vUv.y)*smoothstep(1.,.6,vUv.y);
    return vec4(mix(uC1,uC2,smoothstep(.65,.85,n))*k*m,k*m*.3);}`,
  moon: `vec4 fx(vec2 p,float r,float a){float in_=smoothstep(.62,.605,r);float n=fbm(p*5.+uS);float cra=smoothstep(.55,.7,n);
    float lit=.45+.55*smoothstep(.7,-.6,p.x+p.y*.6);vec3 c=mix(uC1,uC1*.35,cra*.8)*lit*in_*.85;float rim=ln(r-.61,.02);
    float cloud=smoothstep(.5,.8,fbm(vec2(p.x*2.-uT*.12,p.y*7.)))*.6;
    float halo=exp(-max(0.,r-.6)*8.)*(1.-in_)*.5*smoothstep(1.,.8,r);return vec4(c*(1.-cloud)+uC2*rim*.5+uC1*halo,in_);}`,
  clock: `vec4 fx(vec2 p,float r,float a){
    float teeth=.045*smoothstep(-.25,.25,sin((a+uT*.12)*36.));float k=ln(r-.9-teeth,.012)+ln(r-.82,.012)+ln(r-.55,.008)*.8;
    float an=a*12./TAU;float num=step(abs(fract(an+.5)-.5)*r,.028*1.2)*step(.62,r)*step(r,.78);float mi=step(abs(fract(a*60./TAU+.5)-.5),.12)*step(.775,r)*step(r,.81);
    float ig=.04*smoothstep(-.2,.2,sin((a-uT*.6)*16.));k+=num*1.1+mi+ln(r-.32-ig,.01)+ln(r-.22,.008);
    float sp=step(abs(fract((a-uT*.6)*5./TAU+.5)-.5)*r,.012)*step(.2,r)*step(r,.32);k+=sp;
    vec2 h1=rot(uP)*p,h2=rot(uP/12.)*p;float ha=smoothstep(.022*(1.-h1.y*.9),.0,abs(h1.x))*step(0.,h1.y)*step(h1.y,.76);float hb=smoothstep(.035,.0,abs(h2.x))*step(0.,h2.y)*step(h2.y,.48);
    float sw=mod(-(atan(p.x,p.y)-uP),TAU)/TAU;float trail=exp(-(1.-sw)*0.)*smoothstep(.22,0.,mod(uP-atan(p.x,p.y),TAU)/TAU)*step(r,.78)*.28;
    float dr=smoothstep(0.,.08,uK*5.-(a/TAU+.5));vec3 c=uC1*k*.95+uC2*(ha+hb)*1.4+uC1*trail+uC1*exp(-abs(r-.86)*14.)*.25;
    return vec4(c*dr,smoothstep(.95,.9,r)*.45*dr);}`,
  orb: `vec4 fx(vec2 p,float r,float a){float n=swirl(a,r,3.,1.5,6.);float k=smoothstep(.75,.2,r+(n-.5)*.35);float c=smoothstep(.4,.05,r+(n-.5)*.2);
    return vec4(uC1*k*(.5+n)+uC2*c*1.6+uC1*exp(-r*4.)*.6,k*.3);}`,
  bolt: `vec4 fx(vec2 p,float r,float a){float d=abs(p.x);float c=smoothstep(.22,.02,d),g=exp(-d*3.6)*smoothstep(1.,.7,d);return vec4(uC1*g*1.1+uC2*c*2.2,g*.1);}`,
  comet: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float w=.95*sqrt(min(y/.09,1.))*pw(1.-y,.75);float d=abs(p.x);
    float n=vn(vec2(p.x*6.+uS,y*7.-uT*10.));float g=smoothstep(w,0.,d)*(1.-y)*(.5+n);float c=smoothstep(w*.4,0.,d)*pw(1.-y,2.5);return vec4(uC1*g*1.2+uC2*c*2.6,g*.2);}`,
  star: `vec4 fx(vec2 p,float r,float a){float t=a+uK*2.;float s=max(pw(abs(cos(t*2.)),60.),pw(abs(sin(t*2.)),200.)*.5);float k=smoothstep(1.,0.,r/(.08+s*.9));return vec4(uC1*k*k*1.5+uC2*exp(-r*14.)*1.7,0.);}`,
  ring: `vec4 fx(vec2 p,float r,float a){float k=ln(r-.94,.03)+exp(-abs(r-.94)*18.)*.35;return vec4(mix(uC1,uC2,ln(r-.94,.012))*k,0.);}`,
  hand: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float w=mix(.9,.15,y)*smoothstep(1.,.9,y);float d=abs(p.x);float k=smoothstep(w,w*.6,d);float e=smoothstep(w*.55,w*.85,d)*k;return vec4(uC1*(k*.35+e*1.3)+uC2*smoothstep(.12,.0,d)*k,k*.5);}`,
  smoke: `vec4 fx(vec2 p,float r,float a){float n=fbm(p*2.2+uS+vec2(0.,-uK*.8));float d=r+(n-.5)*1.1;float k=smoothstep(.75,.35,d)*smoothstep(0.,.35,1.-uK-(1.-n)*.35);
    float rim=smoothstep(.45,.62,d)*k;return vec4(uC2*.04*k+uC1*rim*.35*(1.-uK),k*.8);}`,
  // ---------- รูปทรงของท่าที่เพิ่ม 2026-12-26 ----------
  // ดาบแสง (เส้นจากด้ามถึงปลาย)
  sword: `vec4 fx(vec2 p,float r,float a){float y=vUv.y,d=abs(p.x);float w=.34*smoothstep(1.,.82,y);float bl=step(.2,y);
    float in_=smoothstep(w,w-.05,d)*bl*step(.001,w);float edge=smoothstep(w-.17,w-.02,d)*in_;float ridge=smoothstep(.05,0.,d)*in_;
    float grip=step(y,.2)*step(.03,y)*smoothstep(.1,.06,d);float guard=smoothstep(.028,.012,abs(y-.2))*smoothstep(.9,.74,d);
    float n=vn(vec2(p.x*5.+uS,y*11.-uT*6.));float air=exp(-max(0.,d-w)*6.5)*smoothstep(1.,.75,d)*smoothstep(.08,.3,y)*(1.-in_);
    return vec4(uC1*(in_*(.5+n*.7)+air*(.3+n*.35))+uC2*(edge*1.1+ridge*1.2+grip*.6+guard*1.2),in_*.6);}`,
  // ใยเลือดบนพื้น · uP = กางถึงไหน (0..1)
  web: `vec4 fx(vec2 p,float r,float a){float s=a/TAU*14.+vn(vec2(floor(a/TAU*14.),uS))*.1;float u=fract(s)-.5;
    float spoke=ln(abs(fract(s+.5)-.5)/14.*TAU*r,.013);float rr=r+(.25-u*u)*.3*r;float ring=ln(abs(fract(rr*5.+.5)-.5)/5.,.011)*step(.1,r);
    float in_=step(r,uP)*smoothstep(1.,.95,r);float k=min(1.4,spoke+ring)*in_;float run=exp(-abs(r-fract(1.-uT*1.1))*12.);
    return vec4(uC1*k*1.1+uC2*k*run*1.5+uC1*exp(-abs(r-uP)*16.)*.7*step(uP,.98),min(1.,k)*.7+in_*.3);}`,
  // กระจกมิติ · uP = ร้าวแค่ไหน
  mirror: `vec4 fx(vec2 p,float r,float a){float R=max(abs(p.x)*.87+abs(p.y)*.5,abs(p.y));float in_=smoothstep(.92,.9,R);
    float e=cr(p*2.3+uS);float line=1.-smoothstep(0.,.03+.14*uP,e);float g=smoothstep(.12,.02,abs(fract((p.x+p.y*.6)*.55-uT*.7+uS)-.5));
    float neb=smoothstep(.45,.8,fbm(p*2.4+vec2(uT*.2,uS)));float rim=ln(R-.89,.04);
    return vec4((uC1*(.07+neb*.4+g*.5)+(uC1+uC2*uP)*line*(.3+uP*1.4))*in_+uC2*rim*1.1,in_*.6);}`,
  // ปีกนกแสงข้างเดียว: ขนคลี่เป็นพัดจากข้อปีก สองชั้น (ขนยาวข้างหลัง ขนคลุมข้างหน้า)
  wing: `float fan(vec2 q,float n,float L,float S,out float q1){float t=atan(q.x,q.y)+.55;float f=t*n;float i=floor(f);q1=fract(f);
    float len=L*(.62+.38*smoothstep(-.2,1.9,t))*(.9+.14*h21(vec2(i,S)));float tip=len-.16*L*abs(q1-.45)*2.;return smoothstep(tip,tip-.05,length(q))*step(0.,t)*step(t,2.15);}
    vec4 fx(vec2 p,float r,float a){vec2 q=vec2(vUv.x-.3,(.8-vUv.y)*.95);float b1,b2;float A=fan(q,6.5,.69,uS,b1);float B=fan(q,8.,.4,uS+3.,b2);
    float n=.45+.7*vn(vec2(b1*2.+uS,length(q)*7.-uT*5.));float edgeA=smoothstep(.14,0.,b1)+smoothstep(.9,1.,b1);float edgeB=smoothstep(.14,0.,b2)+smoothstep(.9,1.,b2);
    float arm=smoothstep(.06,.0,abs(vUv.y-(.8-.25*abs(vUv.x-.3)))) *step(vUv.x,.9);float la=length(q);
    vec3 c=uC1*A*(1.-B)*(.25+n*.75)+uC2*A*(1.-B)*edgeA*.35*smoothstep(.75,.1,la)+B*(uC1*(.35+n*.4)+uC2*edgeB*.45)+uC2*arm*1.1;return vec4(c,max(A,B)*.55);}`,
  // เส้นด้ายตึง · uP = ลากถึงไหน
  thread: `vec4 fx(vec2 p,float r,float a){float d=abs(p.x);float c=smoothstep(.17,.03,d);float g=exp(-d*5.)*smoothstep(1.,.7,d);
    float run=smoothstep(.1,0.,abs(vUv.y-fract(uT*.9+uS)));float on=step(vUv.y,uP);return vec4((uC1*g*.8+uC2*c*(.9+run*2.2))*on,(g*.25+c*.5)*on);}`,
  // ก้อนหินหลอม · uP = ร้อนแค่ไหน
  magma: `vec4 fx(vec2 p,float r,float a){float R=r+(vn(vec2(cos(a),sin(a))*3.+uS)-.5)*.14;float in_=smoothstep(.8,.775,R);float z=sqrt(max(0.,1.-r*r/.64));
    vec2 q=p/(.5+z)*1.9+vec2(uS,uT*.15);float e=cr(q*1.5);float hot=1.-smoothstep(0.,.05+.16*uP,e);
    float sh=.3+.7*max(0.,dot(vec3(p/.8,z),vec3(-.4,.7,.59)));vec3 rock=vec3(.17,.12,.13)*sh*(.5+fbm(q*3.));
    float air=exp(-max(0.,R-.78)*8.)*(1.-in_)*smoothstep(1.,.86,r);return vec4((mix(rock,uC1*1.3,hot)+uC2*hot*hot*.7)*in_+uC1*air*(.3+uP*.6),in_);}`,
  // เปลวไฟหนึ่งลิ้น
  flame: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float n=fbm(vec2(p.x*2.2+uS,y*2.4-uT*2.6));float w=(.66*(1.-y)+.06)*smoothstep(0.,.18,y);
    float d=abs(p.x+(n-.5)*.8*y)-w*(.5+n*.8);float k=smoothstep(.1,-.28,d)*smoothstep(1.,.55,y+(n-.5)*.5);
    return vec4(mix(uC1,uC2,smoothstep(.35,1.,k)*(1.-y))*k*1.15,k*.4);}`,
  // ลำแสงต่อเนื่อง · uP = ยาวกี่เมตร (ให้ลายริ้วไม่ยืด)
  laser: `vec4 fx(vec2 p,float r,float a){float d=abs(p.x),y=vUv.y;float n=vn(vec2(p.x*4.+uS,y*uP*.9-uT*13.));float n2=vn(vec2(p.x*9.+uS,y*uP*1.7-uT*21.));
    float w=.6+.18*n;float ends=smoothstep(0.,.015,y)*smoothstep(1.,.96,y);float body=smoothstep(w,w*.3,d);float core=smoothstep(.3+.1*n2,.08,d);
    return vec4((uC1*(body*(.45+n*.85)+exp(-abs(d-w)*11.)*.6*smoothstep(1.,.8,d))+uC2*core*1.5)*ends,body*.45*ends);}`,
  // สัญญาณเตือนแทนวงแดง: พื้นคล้ำทั้งเขตที่จะโดน แล้วรอยร้าวเรืองแสงลามจากขอบเข้ากลาง เต็มพอดีตอนท่าเข้า
  // uP = 0 วงกลม · มากกว่า 0 = แถบยาว (ยาวเป็นกี่เท่าของกว้าง) รอยลามจากสองข้างเข้าหาเส้นกลาง
  omen: `vec4 fx(vec2 p,float r,float a){float strip=step(.01,uP);vec2 g=mix(p*4.2,vec2(p.x*2.2,p.y*2.2*max(uP,1.)),strip);
    float m=mix(r,abs(p.x),strip);float wob=(fbm(g*.9+uS)-.5)*.1;float in_=smoothstep(1.,.965,m+max(0.,wob)*.5)*mix(1.,smoothstep(1.,.97,abs(p.y)),strip);
    float front=1.-uK*1.04;float lit=smoothstep(front-.03,front+.1,m+wob);vec2 q=g+vec2(fbm(g+uS),fbm(g+uS+5.))*1.1;float e=cr(q);
    float vein=1.-smoothstep(0.,.05+.05*uK,e);float rim=smoothstep(.86,.985,m)*in_;float head=exp(-abs(m+wob-front)*13.)*step(.02,uK);
    float last=smoothstep(.86,1.,uK);float glow=vein*lit*(.75+last*.8)+head*.5+rim*(.32+.5*vein)+lit*(.07+last*.12);
    return vec4(mix(uC1,uC2,vein*lit*.35+last*.25)*glow*in_,in_*(.34+.3*lit+.3*vein*lit));}`,
  // เงาร่างคน (ร่างแยกของนักฆ่า / จุดที่จอมเวทจะย้อนกลับไป)
  echo: `float cap(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-w;}
    vec4 fx(vec2 p,float r,float a){p.x*=.62;p.x+=(vn(vec2(p.y*7.-uT*2.,uS))-.5)*.05;float d=length(p-vec2(0.,.52))-.27;d=min(d,cap(p,vec2(0.,.12),vec2(0.,-.3),.17));
    d=min(d,cap(vec2(abs(p.x),p.y),vec2(.13,.12),vec2(.31,-.2),.065));d=min(d,cap(vec2(abs(p.x),p.y),vec2(.09,-.4),vec2(.12,-.86),.08));
    float in_=smoothstep(.015,-.015,d);float rim=exp(-abs(d)*24.);float s=smoothstep(.45,.8,fbm(vec2(p.x*5.,p.y*4.-uT*1.4)+uS));
    return vec4(uC1*(in_*(.16+s*.5)+rim*.9)+uC2*exp(-abs(d)*70.)*.7,in_*.6);}`,
};
