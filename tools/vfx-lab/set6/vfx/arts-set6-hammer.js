import { add, mix, polar, tau, env, rand, ramp, out, ink, slate, white } from './brush.js';

function veins(B,f){
  const {t,a,pressure,stop,impact}=f;
  const level=pressure/100,alpha=env(t,0,impact,.24,.12);
  const beat=1+.19*Math.sin(t*(6+level*6));
  B.sheet(3,add(a.p,0,.86),[.9,1.18,1],0,level*alpha);
  for(let i=0;i<7;i++){
    const angle=i*tau/7;
    const point=k=>{
      const y=k*level*1.7;
      return polar(a.p,(.27+.11*Math.sin(y*6)**2)*beat,angle+y*1.51+Math.sin(k*24)*.16,y+.04);
    };
    B.arc(point,.039,[.41,.028,.003],alpha,13);
    B.arc(k=>add(point(k),0,0,.026),.021,B.c,alpha,13);
    B.solid(point(1),[.044,.12,.05],B.h,alpha);
  }
  const chest=add(a.p,0,.93,.34);
  B.solid(chest,[.12,.19,.14].map(x=>x*beat),B.h,alpha);
  B.star(chest,.45*level,alpha,4,t);
  for(let i=0;i<72;i++){
    const k=(t*(.32+rand(i)*.35)+rand(i+3))%1;
    const p=polar(a.p,(.45+rand(i+5)*.89)*(1-ramp(t,stop,.34)),i*2.4+k,k*1.96);
    B.line(p,add(p,0,.07+rand(i)*.17),.023,i%4?B.c:B.h,alpha*Math.sin(k*Math.PI),true);
  }
}
export function furnace(B,f){
  const {a,b,t,stop,impact,broken,radius,heat,hit}=f;
  const age=t-impact;
  if(age<0)veins(B,f);
  const k=ramp(t,stop,.35);
  for(let i=0;i<24;i++){
    const angle=i*tau/24;
    const p=polar(a.p,radius,angle,.048);
    B.line(p,polar(a.p,radius*(1-.73*k),angle+.06,.055),.064,[.17,.066,.052],env(t,stop,impact,.03,.05),true);
    B.line(p,add(a.p,0,.94),.048,B.c,env(t,stop,impact-.05,.18,.1),true);
  }
  const r=radius*out(ramp(age,0,.245));
  const alpha=env(age,0,.51,.045,.27);
  B.sheet(2,a.p,[r,r*.73,r],0,alpha);
  if(age<0)return;
  B.star(add(a.p,0,1),1.03,1-ramp(age,0,.21),7);
  for(let i=0;i<29;i++){
    const angle=i*2.4;
    const p=polar(a.p,r*(.82+.18*rand(i)),angle,.05);
    const v=env(age,.14,.83+rand(i)*.24,.15,.51);
    const h=(.6+2.79*rand(i+5))*v;
    const tip=polar(a.p,r*1.03,angle+.13,h*(Math.sin(angle)>.4?.64:1));
    B.line(p,tip,.23*v,[.81,.048,.002],v,true);
    B.line(add(p,0,.06,.09),mix(p,tip,.89),.18*v,B.c,v,true);
    B.line(add(p,0,.03,.17),mix(p,tip,.65),.09*v,B.h,v,true);
    if(i%4===0)B.star(tip,.71*v,v,5,angle);
  }
  B.burst(add(a.p,0,1.34),age-.12,radius*1.34,{life:1.32,count:125});
  const burn=heat>=80&&!broken&&hit?env(age,.12,3,.23,.54):0;
  if(burn)for(let i=0;i<15;i++){
    const p=polar(b.p,.31,i*2.4,.09+rand(i)*.51);
    B.line(p,add(p,.07,.41+.23*Math.sin(i+t*13)),.094,i%3?B.c:B.h,burn,true);
  }
}
export * from '/vfx/arts-set6-hammer.js';
