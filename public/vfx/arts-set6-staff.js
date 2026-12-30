import { add,mix,polar,tau,ramp,env,rand,white,ink } from './set6-brush.js';
const purple=[.54,.15,1.17];
function dial(B,p,r,hand,alpha){
  const clock=(a,d)=>add(p,Math.sin(a)*r*d,Math.cos(a)*r*d);
  for(const radius of [.83,1]){
    B.arc(k=>clock(k*tau,radius),.044,ink,alpha,56);
    B.arc(k=>add(clock(k*tau,radius),0,0,.035),.022,B.c,alpha,56);
  }
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    B.line(clock(a,i%4?.89:.78),clock(a,.99),i%4?.012:.035,i%4?B.c:B.h,alpha);
    if(!(i%4))B.solid(clock(a,.7),[.049,.07,.046],B.c,alpha,[0,0,-a]);
  }
  for(const a of [hand,hand*.125-1.36]){
    B.line(p,clock(a,.76),.06,B.c,alpha,true);
    B.line(add(p,0,0,.043),clock(a,.72),.023,white,alpha,true);
  }
  B.star(p,.27,alpha);
}
function comet(B,from,to,age,duration){
  if(age<0||age>duration+.56)return;
  const k=ramp(age,0,duration);
  const q=mix(from,to,k);
  const v=env(age,0,duration+.28,.09,.27);
  B.line(mix(from,to,Math.max(0,k-.51)),q,.069,B.c,v,true);
  B.solid(q,[.13,.13,.13],B.h,v);
  B.burst(to,age-duration,1.12,{count:24,life:.54});
}
export function timedebt(B,f){
  const {a,t,needles,counter}=f;
  const p=add(a.p,0,1.21,-.54);
  dial(B,p,1.31*ramp(t,0,.33),Math.max(0,t-3.2)*tau,env(t,0,7.68,.3,.67));
  for(const [i,{at,due,send}] of needles.entries()){
    const angle=(i/5-.5)*3.92;
    const chest=add(a.p,0,1,.28);
    const slot=add(chest,1.35*Math.sin(angle),1.15*Math.cos(angle)+.26);
    const hold=mix(chest,slot,ramp(t,at,.22));
    const target=send?add(f.destination??[2,1,0],0,-.05+Math.cos(i*2)*.84,.37):chest;
    const k=ramp(t,due,send?.38:.26);
    const q=add(mix(hold,target,k),0,(send?.91:.33)*Math.sin(Math.PI*k));
    const turn=angle-k*3.14;
    const v=env(t,at,due+(send?1.16:.49),.06,.21);
    if(t>=at-.24&&t<at)comet(B,f.destination??[2,1,0],chest,t-at+.24,.24);
    B.star(chest,.46,env(t,at,at+.32,.03,.24),5);
    const tip=add(q,-.57*Math.sin(turn),-.57*Math.cos(turn));
    B.line(q,tip,.105,ink,v,true);B.line(add(q,0,0,.055),add(tip,0,0,.024),.079,B.c,v,true);
    B.solid(q,[.09,.09,.084],B.h,v);
    if(i%2===0)comet(B,chest,f.destination??[2,1,0],t-due+.33,.32);
    if(send&&t>=due&&t<due+1.46){
      const flight=s=>add(mix(slot,target,k*s),0,.91*Math.sin(Math.PI*k*s));
      B.arc(flight,.048,ink,v,20,true);
      B.arc(s=>add(flight(s),0,.037,.032),.03,B.c,v,20,true);
      B.line(target,f.destination??[2,1,0],.037,white,env(t,due+.82,due+1.15),true);
    }
    B.burst(target,t-due-(send?.93:.26),1.18,{count:22,life:.6});
  }
  if(counter)B.ring(add(f.b.p,0,.07),.49,.039,purple,env(t,3.21,7.41),t*4,3);
}
function timeRing(B,f,r,i){
  const {t,start,end,lap}=f;
  const v=env(t,.27,end+.28,.45,.26);
  const strength=i<=lap?1:.18;
  const p=add(start,0,.05+i*.01);
  B.ring(p,r,.046,ink,v);
  B.ring(add(p,0,.027),r,.022,B.c,v*strength);
  for(let n=0;n<36;n++){
    const angle=tau*n/36;
    const q=polar(p,r,angle,.017);
    B.line(q,polar(p,r-.17,angle,.02),.023,B.h,v*strength,true);
    if(i===(f.rings??3)-1&&n%3===0)B.line(q,add(q,0,.51+rand(n)*1.22),.023,B.c,v*strength,true);
  }
}
export function timeloop(B,f){
  const {t,end,lap,tracks,start,u,counter,path,span=3,rings=3}=f;
  const age=t-end;
  for(let i=0;i<rings;i++)timeRing(B,f,2.2+i*.73,i);
  dial(B,add(start,0,1.7,-.78),.99,u*tau/span,env(t,0,1.21,.23,.46));
  for(const {shots,i,who} of tracks){
    const v=env(t,.6,end+.22,.19,.22);
    B.arc(k=>add(path(i,k*(i<lap?span-.4:Math.min(span-.4,u))),0,.11),.027,B.c,v,24);
    if(i<lap){
      for(let j=0;j<4;j++)B.arc(k=>polar(who.p,.48,j*1.57+k*1.1+.6*t,k*1.8),.014,B.h,v*.66,10,true);
      for(let j=1;j<=3;j++)B.ring(add(path(i,Math.max(0,u-j*.074)),0,.61),.38,.029,B.c,v/(j+1),t,4);
    }
    if(age<0)for(const shot of shots)comet(B,shot.from,shot.to,t-shot.at,.38);
  }
  if(u>span-.4&&age<0)for(let i=0;i<12;i++){
    const p=polar(start,2.2,i*tau/12,.092);
    B.line(p,mix(p,add(start,0,.1),ramp(u,span-.4,.4)),.043,purple,1,true);
  }
  if(counter){
    for(const at of f.cracks??[4.74,5.16])B.burst(add(tracks[0].who.p,0,1),t-at,1.52);
    for(let i=0;i<3;i++)B.star(polar(f.a.p,.48,t*5+i*2,1.89),.176,env(age,0,.63));
    return;
  }
  const v=env(age,0,.88,.038,.55);
  if(!v)return;
  B.line(start,add(start,0,9),.128,B.c,v);
  B.line(add(start,0,0,.11),add(start,0,9,.11),.051,white,v);
  const radius=ramp(age,0,.31)*2.2;
  B.ring(add(start,0,.14),radius,.097,purple,v);
  for(let i=0;i<28;i++){
    const q=polar(start,radius,tau*i/28,.1);
    const tip=add(q,0,rand(i)*2.33);
    B.line(add(start,0,.86),tip,.112,purple,v,true);
    B.line(add(start,0,.9,.038),add(tip,0,.12),.071,i%3?B.c:B.h,v,true);
  }
  B.burst(add(start,0,.92),age,2.94,{life:1.15,count:119});
}
