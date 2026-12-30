import { mix,add,env,ramp,rand,white,ink,tau } from './brush.js';

function portal(B,f,i){
  const {t,cuts}=f,sign=i?1:-1;
  const center=[sign*2.15,1.14,0];
  const life=env(t,i*.12,3.99,.097,.2);
  const open=.018+.73*env(t,.3,3.89,.19,.14);
  const edge=Math.max(...cuts.map(c=>env(t,c.at,c.at+.45,.23,.18)));
  B.sheet(i,center,[open,life*1.21,1],-sign*.88,life);
  const outline=k=>{
    const dx=open*Math.sin(k*tau);
    return add(center,dx*.64,life*1.16*Math.cos(k*tau),dx*sign*.77);
  };
  B.arc(outline,.032+edge*.031,B.c,life,48);
  B.arc(k=>add(outline(k),0,0,.032),.013+edge*.012,B.h,life,48);
  for(let j=0;j<33;j++){
    if(t<(i*.12)+.27)continue;
    const scatter=rand(j+6),z=t<.77?1-ramp(t,.3,.47):ramp(t,3.8,.45);
    const p=outline(j/33);
    const q=add(p,(scatter-.5)*z*1.2,.15*Math.sin(3*t+j)+z*(rand(j)-.5),.12);
    B.solid(q,[.046,.13*scatter+.045,.029],j%4?B.c:white,life,[j,t*2,j+.37*t]);
  }
  B.burst(center,t-3.89,1.49,{life:.68,count:45});
}
function blade(B,c){
  const age=B.t-c.at,sign=c.reverse?-1:1;
  const source=[-sign*2.15,1.03,.58],dest=[2.15*sign,1,.42];
  B.star(source,.68,env(age,0,.33,.02,.3),5);
  const v=env(age,.25,.7,.049,.34);
  const head=add(dest,sign*2*ramp(age,.25,.19),0,0);
  if(v){
    const arc=k=>add(head,-sign*(k-.5)**2*2.4,(k-.5)*2.1,(k-.5)*.8);
    B.arc(k=>add(arc(k),-sign*.19,0,-.031),.15,ink,v,19,true);
    B.arc(arc,.107,B.c,v,19,true);
    B.arc(k=>add(arc(k),sign*.051,0,.081),.048,white,v,19,true);
    B.star(head,c.wave?.93:.72,v,5,sign*.21);
    for(let i=0;i<5;i++)B.line(add(dest,0,(i-2)*.4),head,.028,B.c,v,true);
  }
  const p=add(dest,sign*1.23);
  B.burst(p,age-.33,1.45,{dir:sign,count:36});
  const scar=k=>add(p,sign*(k-.5)*2,-.94,.12*Math.sin(k*27));
  B.arc(scar,.034,B.c,env(age,.33,1.46),15,true);
}
export function riftgate(B,f){
  portal(B,f,0);portal(B,f,1);
  f.cuts.forEach(c=>blade(B,c));
}
export function flashduel(B,f){
  const {t,signal,strike,result,a,b}=f;
  const age=t-strike;
  const tie=result==='tie';
  const v=env(t,.91,f.end+1.21,.45,.47);
  const beckon=env(t,0,.98,.25,.17);
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    B.line([-2.42,.04,.37*s],[-2.42+7*ramp(t,0,.9),.04,.37*s],.052,[.21,.025,.48],beckon,true);
    const h=[s*2.02,.84,.32];
    B.line([s*2.84,.58,.32],h,.061,ink,v*(1-ramp(age,0,.09)));
    B.line([s*2.23,.773,.32],h,.035,white,v*(1-ramp(age,0,.09)));
    if(result!=='early')B.star(h,.99,env(t,signal,signal+.32,.024,.26),4);
  }
  if(v)for(let i=0;i<(B.light?155:310);i++){
    const x=rand(i)*13-6.5,z=rand(i+27)*9-6;
    const wind=.12*Math.sin(t*2+x);
    const p=[x,.029,z],tip=add(p,wind,.16+rand(i+4)*.46,-.12);
    const cut=tie?0:ramp(age,.31+.05*x/6.5,.6);
    B.line(p,mix(p,tip,1-cut*.65),.018,[.52,.55,.64],v,true);
    const head=add(tip,cut*(rand(i+7)-.5)*3,cut*(1.5*rand(i)-.44),cut*.46);
    B.line(head,add(head,.05+cut*.15,.14,0),.021,[.79,.81,.86],v*(1-cut),true);
  }
  if(!result)return;
  if(tie){
    for(const who of [a,b])B.burst(add(who.p,0,.92),age,1.36);
    return;
  }
  const sign=result==='win'?1:-1;
  const slash=env(age,.31,.99,.092,.57);
  const edge=k=>[sign*(k-.5)*8.31,.44+k*1.13,.51-.33*k];
  B.arc(edge,.097,ink,slash,16,true);
  B.arc(k=>add(edge(k),0,.046,.077),.066,B.c,slash,16,true);
  B.arc(k=>add(edge(k),0,.059,.127),.028,white,slash,16,true);
  B.star(edge(.78),1.19,slash,5,.14);
  B.burst(edge(.78),age-.32,2.14,{dir:sign});
}
