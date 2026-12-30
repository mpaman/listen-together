import { tau,add,polar,mix,env,ramp,rand,ink,white } from './set6-brush.js';

const wine=[.28,.002,.025];
function wound(B,p,age,dir){
  const alpha=env(age,0,.32,.02,.27);
  if(alpha>0){
    B.line(add(p,-.81,-.41),add(p,.86,.41),.118,wine,alpha,true);
    B.line(add(p,-.77,-.37,.055),add(p,.97,.46,.088),.051,B.h,alpha,true);
    B.star(p,.67,alpha,5);
  }
  B.burst(p,age,1.33,{dir,life:.79});
}
export function bloodtrail(B,f){
  const {t,b,path,trail,u,count,chase,arrival,impact,counter}=f;
  wound(B,f.live?add(trail[0],0,1):[-2.42,1,0],t-.16,1);
  if(f.live){
    const mark=add(b.p,0,1.35);
    const v=env(t,.16,Math.min(f.end+.2,chase+.15),.12,.2);
    for(let i=-1;i<=1;i++){
      const tip=add(mark,.23*i,-.12*Math.abs(i),.2);
      B.line(tip,add(tip,0,-.38+.08*Math.sin(9*t+i)),.078,B.c,v,true);
      B.solid(tip,[.059,.097,.059],B.h,v);
    }
  }
  for(let i=1;i<=count;i++){
    const at=f.times?.[i]??(.29+.172*i),age=t-at;
    const jump=t-chase-(arrival-chase)*i/count;
    const p=add(trail[i],0,.053,(i%2?1:-1)*.11);
    const alpha=env(age,0,Math.min(impact-at+.24,chase+(arrival-chase)*i/count-at+.39),.04,.18);
    const pulse=1+.13*Math.sin(t*10-i*.45);
    const warm=env(t,chase-.3+i*.26/count,chase+.36,.08,.11);
    if(alpha>0){
      const lift=Math.sin(Math.PI*ramp(jump,0,.37));
      const q=add(p,0,lift*.88);
      B.solid(q,[.22,.042,.126],wine,alpha,[0,-.88*Math.cos(i*.55),0]);
      B.solid(add(q,.02,.027),[.144*pulse,.069,.09],warm>.48?B.h:B.c,alpha);
      for(let j=0;j<5;j++){
        const tip=polar(q,.2+.13*rand(i+j),j*2.4,lift*.32);
        B.line(q,tip,.056,wine,alpha,true);
      }
    }
    if(jump>0)B.burst(p,jump,.78,{count:9,gravity:.6,life:.52});
  }
  const alpha=env(t,chase-.01,impact+.54,.08,.5);
  if(alpha>0){
    for(let i=0;i<5;i++){
      const curve=k=>add(path(k*u),-.68,.32+i*.16+.19*Math.sin(k*8+i+t*6),.08*i);
      B.arc(curve,i===2?.095:.05,i%2?B.c:wine,alpha,32,true);
    }
    B.arc(k=>add(path(k*u),-.68,.71,.42),.023,white,alpha,36,true);
  }
  const q=add(b.p,0,1,.14);
  if(!counter)wound(B,q,t-impact,-1.28);
  else B.star(add(q,-.53),.6,env(t,impact,impact+.3,.01,.26));
}
function strings(B,f){
  const {t,end,b}=f;
  const fade=env(t,1.22,end+.52,.64,.47);
  if(!fade)return;
  for(let i=0;i<119;i++){
    const x=(rand(i)-.5)*16+(f.live?b.p[0]:0),z=-1.92-rand(i+3)*5+(f.live?b.p[2]:0);
    const h=rand(i+9)*4+ramp(t,end,.45)*5;
    B.line([x,h,z],[x+.16*Math.sin(i+t),11,z],.009,i%5?wine:B.c,fade*.85);
    if(i%9===0)B.solid([x,h,z],[.042,.164,.042],B.c,fade);
  }
  for(const at of f.kicks??[3.29,4.65]){
    const v=env(t,at-.13,at+.65,.14,.21);
    if(!v||f.counter)continue;
    for(const [x,y] of [[-.26,.18],[.26,.18],[-.39,1.1],[.39,1.1]]){
      const q=add(b.p,x,y,x);
      B.line(q,add(q,x,7,(at<4?1:-1)*2.7),.016,B.c,v);
      B.star(q,.19,v);
    }
  }
}
export function blooddoll(B,f){
  const {a,b,t,doll,counter,end}=f;
  const hand=add(a.p,.42,.97,.2),body=add(b.p,0,1,.25),p=add(doll.p,0,.32,.14);
  const v=env(t,.12,.81,.51,.03);
  B.star(hand,.61,v,4,.18);
  if(v)B.arc(k=>mix(add(a.p,.5,.04),[4.08,.04,0],k),.046,ink,v,13,true);
  const needle=mix(hand,body,ramp(t,.8,.19));
  const flight=env(t,.8,1.29,.022,.29);
  B.line(hand,needle,.117,B.c,flight,true);
  B.line(add(hand,0,0,.044),add(needle,.25,0,.04),.05,white,flight,true);
  wound(B,f.live?body:[1.77,.95,0],t-.99,1);
  strings(B,f);
  const alpha=env(t,1,end+.37,.2,.36);
  const pull=counter?0:Math.max(0,...(f.hits??[2.5,3.29,4.65,5.7]).map(at=>env(t,at,at+.41,.038,.27)));
  const thread=k=>add(mix(body,p,k*ramp(t,1,.4)),0,Math.sin(k*Math.PI)*(-.36*(1-pull)+.082*pull*Math.sin(76*t+k*27)));
  B.arc(thread,.026,wine,alpha);
  B.arc(k=>add(thread(k),0,.019,.014),.012,B.c,alpha);
  if(alpha){
    for(let i=0;i<4;i++){
      const c=add(p,0,(i-2.6)*.044,-.14);
      B.arc(k=>polar(c,.12,k*tau,Math.sin(k*tau+i)*.047),.011,i%2?wine:B.c,alpha,14);
    }
    B.line(add(p,-.29,.21,.22),p,.026,white,alpha,true);
    B.line(add(p,-.1,0,-.14),add(p,-.21,7),.009,B.c,alpha);
  }
  if(!counter)for(const at of f.hits??[2.5,3.29,4.65,5.7]){
    wound(B,body,t-at,1);B.star(add(p,-.21),.29,env(t,at,at+.28,.025,.22),5);
  }
  if(counter){
    const v=env(t,2.5,3.21,.17,.22);
    B.arc(k=>polar(p,.48,k*tau*ramp(t,2.5,.5)),.032,white,v);
    for(let i=0;i<3;i++)B.star(polar(a.p,.4,t*6+i*tau/3,1.92),.17,env(t,end,end+.8),4);
  }
  B.burst(p,t-end,1.82,{life:.71});
}
