import { clamp, ease, ramp, add, mix, polar, tau } from './vfx/brush.js';
import { chargeHits, heatAt } from './catalog.js';

const home=x=>[x,0,0];
const right=Math.PI/2;
function actor(p,yaw=right){
  return {p,yaw,actions:[],speed:0,lean:0,scale:1};
}
function act(a,hit,name='flinch',wind=.05,tail=.31){
  a.actions.push({at:hit-wind,hit,name,sec:wind+tail});
}
function finish(f,impact,end=impact){
  f.impact=impact;f.end=end;
  return f;
}
function furnace(f){
  const {a,b,t,impact,stop,counter,heat,broken,radius}=f;
  a.p=home(-.6);b.p=home(counter?1.12:1.5);
  f.pressure=t>=stop?heat:Math.floor(heatAt(t,counter));
  act(a,.5,'cast',.5);
  for(const [at,n] of [...chargeHits,...(counter?[[4.26,12]]:[])]){
    if(at>stop)continue;
    act(n===10?a:b,at,n===10?'slam':'slash',.34);
    act(n===10?b:a,at);
  }
  act(a,impact,broken?'flinch':'slam',broken?.01:.35,broken?1:.43);
  a.lean=.44*ramp(t,stop,.28)*(1-ramp(t,impact,.24));
  if(t<impact&&f.pressure>78)a.p[2]=.035*Math.sin(t*90);
  const hit=radius>=b.p[0]-a.p[0];
  if(hit){act(b,impact);b.p[0]+=1.12*ease(ramp(t,impact,.36));}
  f.caption=t<stop?'แรงดัน '+f.pressure+' / 100':t<impact?'ย่อตัว · '+heat:
    broken?'เตาแตก · เรา −18  คู่ −14':!hit?'คู่พ้นระยะ':'คู่ −'+f.damage+(heat>=80?' · ไหม้ 3 วิ':'');
  f.hit=hit;return finish(f,impact);
}
function bloodtrail(f){
  const {a,b,t,counter}=f;
  const count=counter?2:12;
  // ระยะของจุดกลางเท้าคงที่แม้เปลี่ยนทิศ
  const trail=[home(-2.42)];
  for(let i=0;i<count;i++)trail.push(polar(trail[i],.5,Math.cos(i*.55)*.88));
  const path=k=>{
    const u=clamp(k)*count,i=Math.min(count-1,Math.floor(u));
    return mix(trail[i],trail[i+1],u-i);
  };
  const chase=2.87,arrival=chase+count*.5/22,impact=arrival+.06;
  const u=ramp(t,chase,arrival-chase);
  a.p=mix(home(-3.94),add(trail[0],-.68),ramp(t,2.72,.15));
  if(t>=chase)a.p=add(path(u),-.68);
  b.p=path((t-.29)/(.172*count));
  b.speed=t>.29&&t<.29+.172*count?3:0;
  a.speed=u>0&&u<1?5:0;
  act(a,.16,'jab',.16);act(b,.16);act(a,impact,'dchop',.18);
  b.guard=counter&&t>1.2;
  if(!counter){act(b,impact);b.p[0]+=.57*ease(ramp(t,impact,.23));}
  Object.assign(f,{trail,path,chase,arrival,u,count});
  f.caption=t<.16?'แทงเปิด':t<impact?'ทิ้งรอย '+Math.floor(ramp(t,.29,.172*count)*count)+' / 12':counter?'หยุดเดินแล้วบล็อก · โดนแค่ 5':'แทงปิด 15 · รวม 20';
  return finish(f,impact);
}
function timedebt(f){
  const {a,b,t,counter}=f;
  a.p=home(-2);b.p=home(2);
  act(a,.2,'cast',.2);
  f.needles=Array.from({length:6},(_,i)=>{
    const at=.63+i*.409, due=3.78+i*.636,send=i%2===0&&!counter;
    if(i%2===0){act(b,at,'shoot',.22);act(a,due-.04,'cast',.32);}
    act(a,at);
    if(!send)act(a,due+.26);
    if(send)act(b,due+.48);
    if(counter&&i%2===0)b.p[2]+=1.65*Math.sin(Math.PI*ramp(t,due-.31,.89));
    return {at,due,send};
  });
  const debt=f.needles.filter(n=>t>=n.at&&t<n.due+.26).length*6;
  const sent=f.needles.filter(n=>n.send&&t>=n.due+.38).length*6;
  f.caption='หนี้คงเหลือ '+debt+' · โอนแล้ว '+sent+(t>=7.3?' · จ่ายเอง '+(36-sent):'');
  return finish(f,4.18,7.2);
}
function stillair(f){
  const {a,b,t,counter}=f;
  const start=i=>[-2.75,0,-2.4+1.2*i];
  a.p=mix(start(0),start(4),ramp(t,.25,1.84));a.speed=t>.25&&t<2.09?2.6:0;
  b.p=[2,0,0];if(counter)b.p[2]=2.35*ease(ramp(t,2.73,.29));
  f.arrows=[.88,-.52,.37,.4,-.93].map((angle,i)=>{
    const at=.25+i*.46,p=add(start(i),0,.99),q=polar(p,4.5,angle);
    if(Math.abs(t-at)<.23)a.yaw=right-angle;
    act(a,at,'shoot',.2,.23);
    const fire=2.99+.07*i;
    const land=fire+Math.hypot(2-q[0],q[2])/21;
    if(!counter)act(b,land);
    return {at,p,q,angle,fire,land};
  });
  if(counter)act(b,2.88,'roll',.16);
  f.caption=t<2.69?'ศรค้าง '+f.arrows.filter(r=>t>r.at+.23).length+' / 5':t<3?'หันหัวศร · หลบได้ 0.3 วิ':counter?'สไลด์พ้นแนวศร':'ดอกละ 4 · รวม 20';
  return finish(f,3.21);
}
function riftgate(f){
  const {a,b,t,counter}=f;
  a.p=home(-3.35);b.p=home(3.37);
  act(a,.3,'slash',.3);
  f.cuts=[1.05,2.29].map((at,i)=>{
    const reverse=counter;
    act(reverse?b:a,at,i?'hslice':'slash',.29);
    act(reverse?a:b,at+.34);
    return {at,reverse,wave:!!i};
  });
  f.caption=t<.3?'เปิดช่อง A และ B':t>3.8?'ประตูปิด':counter?'คู่ฟันเข้า B · คมกลับมาที่ A':'ฟันเข้า A · ออก B หลังเตือน 0.25 วิ';
  return finish(f,1.39,3.8);
}
function seesaw(f){
  const {a,b,t,counter}=f;
  a.p=home(-2.24);b.p=home(2.24);
  const striker=counter?b:a,flyer=counter?a:b;
  act(a,.4,'slam',.4);
  act(striker,1.76,'slam',.52);act(striker,2.34,'spinslam',.32);
  const side=counter?-1:1;
  const k=ramp(t,1.81,.7);
  f.tilt=side*(.13*ease(ramp(t,1.75,.05))+.31*ease(ramp(t,1.81,.1)))*(1-ease(ramp(t,1.95,.62)));
  f.top=.69*ease(ramp(t,.48,.54))*(1-ease(ramp(t,4.4,.38)));
  striker.p[1]=Math.max(0,f.top-2.24*Math.abs(f.tilt))+(counter?1.32*Math.sin(Math.PI*ramp(t,1.17,.59)):0);
  flyer.p[1]=k===0?f.top+2.24*Math.abs(f.tilt):f.top+1.93*Math.sin(Math.PI*k)+.24*(1-k);
  flyer.p[0]=side*(2.24-3.56*k);
  if(t>=2.34)flyer.p[0]+=side*.65*ease(ramp(t,2.34,.26));
  act(flyer,1.83,'flinch',.02,.57);act(flyer,2.34);
  flyer.lean=-.64*Math.sin(k*Math.PI);
  f.caption=t<1.5?'แผ่นหิน 5 × 1.2 ม.':t<1.81?'ปลายปริ · กระโดดหลบได้':(counter?'คู่แย่งดีด':'ดีดคู่')+(t<2.34?' · 9':' · 9 + ค้อน 7');
  return finish(f,1.81,4.4);
}
function blooddoll(f){
  const {a,b,t,counter}=f;
  a.p=home(-2.92);b.p=home(1.77);
  const kick=counter?0:3*(ease(ramp(t,3.29,.38))-ease(ramp(t,4.65,.38)));
  const doll=actor([-1.65,.48+Math.sin(t*5)*.06,kick],-right);
  const end=counter?3:6.36;
  doll.scale=.36*ease(ramp(t,1,.4))*(1-ramp(t,end+.17,.35));
  doll.lean=1.1*ease(ramp(t,end,.23));
  doll.p[1]*=1-ramp(t,end,.44);
  f.doll=doll;
  act(a,.8,'dchop',.8);act(b,.99);
  if(counter){
    b.p[0]-=3.28*ease(ramp(t,1.5,1));b.speed=t>1.5&&t<2.5?3:0;
    act(a,end,'flinch',.05,.8);
  }else{
    b.p[2]=kick;
    for(const at of [2.5,3.29,4.65,5.7]){
      act(a,at,at===2.5||at===5.7?'jab':'kick',.22);
      act(b,at);act(doll,at);
    }
    a.p[2]=3*(ease(ramp(t,3.68,.81))-ease(ramp(t,5,.55)));
    a.speed=Math.abs(a.p[2]-kick)>.06?3:0;
  }
  f.caption=t<1.4?'ปักเข็ม · ถักหุ่นจากตัวจริง':counter?(t<3?'คู่เข้าชิงหุ่น':'คำสาปขาด · นักฆ่ามึน 0.8 วิ'):'ส่งแผล 40% · เตะแล้ว '+Number(t>=3.29)+' / 2';
  if(!counter&&t>=4.65)f.caption=t<end?'ส่งแผล 40% · เตะแล้ว 2 / 2':'ด้ายขาด';
  return finish(f,counter?end:2.5,end);
}
function timeloop(f){
  const {a,b,t,counter}=f;
  const elapsed=clamp((t-.6)/9)*9;
  const lap=Math.min(2,Math.floor(elapsed/3)),u=elapsed-3*lap;
  const end=counter?5.16:9.6;
  const start=home(-1.55);
  b.p=home(1.98);
  if(counter)b.p=mix(b.p,[-1.3,0,-1.64],ease(ramp(t,3.53,1.04)));
  const path=(n,s)=>add(start,Math.sin(s*1.46)*1.08,0,[-2.31,2.42,.5][n]*Math.sin(s*.87));
  const tracks=Array.from({length:lap+1},(_,i)=>{
    const p=mix(path(i,u),start,ease(ramp(u,2.6,.4)));
    const who=i===lap?a:actor(p);
    who.p=p;who.speed=u>0&&u<2.61?2:0;
    if(i<lap)who.scale=1-ease(ramp(t,end,.23));
    const shots=[.72,1.97].map(s=>{
      const at=.6+lap*3+s;
      const from=add(path(i,s),0,.95);
      const to=[2,.96,0];
      act(who,at,'cast',.31);
      if(!counter)act(b,at+.38);
      return {at,from,to};
    });
    who.yaw=Math.atan2(2-p[0],-p[2]);return {who,shots,i};
  });
  if(counter){
    for(const at of [4.74,5.16])act(b,at,'slash',.16);
    if(t>=end){act(a,end,'flinch',.01,.6);a.speed=0;a.p=path(1,1.56);}
  }else act(b,9.6);
  Object.assign(f,{start,path,tracks,lap,u});
  f.caption=t<.6?'ไขลาน':t>=end?(counter?'ร่างโดนสองครั้ง · วงแตก':'ซ้อนร่าง · ระเบิด 12'):'รอบ '+(lap+1)+' / 3 · ร่างอดีต '+lap;
  return finish(f,end);
}
function flashduel(f){
  const {a,b,t,signal,strike,result}=f;
  a.p=home(-2.42);b.p=home(2.42);
  act(a,.9,'hslice',.9);
  const won=result==='win',winner=won?a:b,loser=won?b:a;
  const k=ease(ramp(t,strike,.064));
  if(result==='tie'){
    a.p[0]-=.77*k;b.p[0]+=.77*k;act(a,strike);act(b,strike);
  }else if(result){
    winner.p[0]=(won?1:-1)*(-2.42+5.79*k);
    act(winner,strike,'slash',.08,.39);act(loser,strike+.31);
  }
  f.caption=t<.9?'ท้าเป็นแนวตรง':t<strike||!result?(t<signal?'รอประกายที่ฝัก':'ชักดาบ !'):
    ({win:'ชนะ · คู่ −34',early:'กดเร็วไป · เรา −14',lose:'บอทไวกว่า · เรา −14',tie:'เสมอ · คนละ 8'})[result];
  if(result&&t>=strike&&f.live)f.caption+='  ('+(Number.isFinite(f.ms)?f.ms:'–')+' / '+f.bot+' ms)';
  return finish(f,strike+.31,strike+.31);
}
function windstag(f){
  const {a,b,t,counter}=f;
  const end=counter?3.88:5.7;
  const omega=2.17,initial=-1.56,finalAngle=initial+5*omega;
  const theta=(t-.7)*omega+initial;
  const orbit=s=>[.77+6.5/omega*Math.sin(s),0,6.5/omega*Math.cos(s)];
  const yaw=right+theta;
  const path=u=>u<.7?add(orbit(initial),0,0,(u-.7)*6.5):
    u<end?orbit((u-.7)*omega+initial):counter?orbit((end-.7)*omega+initial):
      add(orbit(finalAngle),Math.cos(finalAngle)*9*ramp(u,end,.76),0,-Math.sin(finalAngle)*9*ramp(u,end,.76));
  const mount=ease(ramp(t,.49,.39)),jump=ramp(t,end,.54);
  const stride=(t-.7)*15,dy=.067*Math.sin(stride),seat=.91+dy;
  const deer=path(t);
  const ride=add(deer,0,seat);
  a.p=t<end?mix(home(-2.24),ride,mount):mix(add(path(end),0,seat),counter?[.18,0,1.68]:[1.61,0,-2.36],jump);
  a.p[1]+=.61*Math.sin(Math.PI*mount)+1.19*Math.sin(Math.PI*jump);
  a.ride=mount*(1-jump);a.flip=(counter?-.71:tau)*Math.sin(jump*Math.PI*.5);
  if(jump===1)a.flip=0;
  a.yaw=t<.7?0:t<end?yaw:right;
  a.turn=Math.PI*envValue(t,2.06,2.95);
  b.p=[.77,0,2.79];
  if(counter){
    const at=[1.67,2.83,3.88];
    const point=i=>mix(path(at[i]),[.77,0,0],.41);
    const i=t<at[1]?0:1;
    b.p=mix(point(i),point(i+1),ease(ramp(t,at[i]+.09,at[i+1]-at[i]-.23)));
    b.yaw=Math.atan2(deer[0]-b.p[0],deer[2]-b.p[2]);
    b.speed=t>1.77&&t<3.8?3:0;
  }
  act(a,.44,'wave',.44);act(a,2.44,'shoot',.31);
  if(counter){for(const at of [1.67,2.83,3.88])act(b,at,'slash',.22);act(a,end,'flinch',.03,.8);}
  else {act(b,1.42);act(b,4.32);}
  f.caption=t<.7?'เรียกกวาง':t>=end?(counter?'กิ่งหักครบ · ตกกวาง':'กระโดดลง · กวางพุ่ง 9 ม.'):
    counter?'โดนด้านข้าง '+[1.67,2.83,3.88].filter(at=>t>at).length+' / 3':'วิ่ง 6.5 ม./วิ · ยิงกลับหลัง';
  Object.assign(f,{stride,dy,deer,path,yaw:t<.7?0:t<end?yaw:right+finalAngle,jump});
  return finish(f,counter?end:6.46,counter?end:6.46);
}
const envValue=(t,l,r)=>ease(ramp(t,l,.32))*(1-ease(ramp(t,r-.28,.28)));
const scripts={furnace,seesaw,bloodtrail,blooddoll,timedebt,timeloop,riftgate,flashduel,stillair,windstag};
export function frame(run,t){
  return scripts[run.key]({...run,t,a:actor(home(-2)),b:actor(home(2),-right)});
}
