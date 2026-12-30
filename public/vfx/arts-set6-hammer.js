import { add, mix, polar, tau, env, rand, ramp, out, ink, slate, white } from './set6-brush.js';
const dark=[.064,.073,.097],dust=[.55,.56,.59];
export function seesaw(B,f){
  const {t,top,tilt,counter,impact,a,b}=f,sign=counter?-1:1;
  const alpha=env(t,.42,4.94,.33,.46);
  const point=(x,z,y=0)=>[x*Math.cos(tilt),top+x*Math.sin(tilt)+y,z];
  const edge=[[-2.5,-.6],[2.5,-.6],[2.5,.6],[-2.5,.6],[-2.5,-.6]];
  for(let i=0;i<4;i++){
    const ground=([x,z])=>[x,.046,z];
    B.arc(k=>add(mix(ground(edge[i]),ground(edge[i+1]),k*ramp(t,.23,.43)),0,0,.043*Math.sin(k*67)),.042,ink,env(t,.12,4.98),24);
  }
  if(alpha){
    B.solid([0,.25,0],[.48,.43,.61],slate,alpha,[0,0,.3],'body');
    for(let i=-2;i<=2;i++){
      B.solid(point(i,0,-.145),[.988,.29,1.2],i%2?slate:dust,alpha,[0,0,tilt],'stone');
      for(const s of [-1,1]){
        B.line(point(i-.4,s*.47,.015),point(i+.4,s*.47,.015),.027,dark,alpha);
        B.line(point(i,s*.32,.025),point(i+.31,0,.025),.033,dark,alpha);
        B.line(point(i-.31,0,.025),point(i,s*.32,.025),.033,dark,alpha);
      }
    }
    for(let i=0;i<8;i++){
      const v=env(t,impact-.25,impact+.18,.2,.11);
      B.line(point(sign*2,.02,.049),point(sign*(1.55+rand(i)),rand(i+1)-.5,.055),.045,dark,v,true);
    }
  }
  const p=point(sign*2.17,0,.18);
  B.burst([-2,.13,0],t-.4,1.61,{stone:true});
  B.burst(p,t-impact,2.57,{stone:true,life:1.08,count:93});
  const age=t-impact;
  if(age>=0&&age<.62)for(let i=0;i<19;i++){
    const q=add(p,0,0,rand(i)-.5);
    B.line(q,add(q,-sign*(.69+rand(i)*2),rand(i+2)*1.64,.14),.069,dust,1-age/.62,true);
  }
  const hit=add((counter?a:b).p,0,.81);
  B.star(hit,.74,env(t,impact+.53,impact+.85,.02,.3),6);
  B.burst(hit,t-impact-.53,1.44,{stone:true,count:25});
  B.burst([0,.77,0],t-(f.end??4.4),2.7,{stone:true,life:.8});
}
