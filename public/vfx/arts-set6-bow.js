import { add,polar,mix,tau,rand,env,ramp,white,ink,ease } from './set6-brush.js';

const pine=[.004,.105,.092];
function arrow(B,head,angle,alpha){
  const shift=(r,h=0)=>polar(head,r,angle,h);
  B.line(shift(-1.13),head,.058,pine,alpha);
  B.line(add(shift(-1.09),0,.033),add(head,0,.035),.019,B.h,alpha);
  B.line(shift(-.28),shift(.137),.126,B.c,alpha,true);
  B.line(shift(-.29,.057),shift(.15),.072,white,alpha,true);
  for(const s of [-1,1])B.line(shift(-.79),shift(-1.15,s*.14),.075,B.c,alpha,true);
}
export function stillair(B,f){
  const {t,arrows,counter}=f;
  for(const {at,angle,p,q,fire,land} of arrows){
    const goal=f.goal??[2,1,0],k=ramp(t,fire,land-fire);
    const aim=Math.atan2(goal[2]-q[2],goal[0]-q[0]);
    const turn=ease(ramp(t,f.turnAt??2.69,.3));
    const a=angle+turn*Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle));
    const head=add(t<fire?mix(p,q,ramp(t,at,.225)):mix(q,goal,k),0,Math.sin(51*t)*.018);
    const v=env(t,at,land+.09,.054,.09);
    arrow(B,head,a,v);
    const wind=env(t,at+.19,fire+.12,.08,.09);
    const w=(s,i)=>polar(q,.26*Math.cos(s*tau+t*4+i),a+Math.PI/2,.26*Math.sin(s*tau+t*4+i));
    B.arc(s=>w(s*.71,0),.046,pine,wind,18,true);
    B.arc(s=>add(w(s*.71,0),0,.028),.024,B.c,wind,18,true);
    B.arc(s=>w(s*.41,3),.019,B.h,wind,16,true);
    if(t<fire)continue;
    const fade=env(t,fire,land+.54,.038,.44);
    B.line(q,head,.092,pine,fade,true);
    B.line(add(q,0,.049),add(head,0,.04),.044,B.c,fade,true);
    B.arc(s=>polar(mix(q,head,s),.16*Math.sin(s*Math.PI),s*11,.26*Math.sin(s*8)),.021,white,fade,19,true);
    B.burst(goal,t-land,1.24,{count:15,life:.64});
    if(!counter)B.star(goal,.68,env(t,land,land+.26,.018,.19),5,angle);
  }
  for(let i=0;i<(B.light?39:78);i++){
    const p=[rand(i)*6-3,.16+rand(i+4)*1.83,rand(i+7)*6-3];
    const k=ramp(t,(f.turnAt??2.69)+.31+rand(i)*.31,.75);
    const q=mix(f.live?add(f.a.p,...p):p,f.goal??[2+(2-p[0])*.35,.82,p[2]*-.47],ease(k));
    B.solid(q,[.098,.026,.046],i%3?pine:B.c,env(t,0,4.2,.23,.31),[i,k*5+i,.54]);
  }
}

// หัวกวางใช้แกนหน้าเดียวกับผู้ขี่ ขณะหมุนรอบแกนตั้ง
export function stagPoint({deer,yaw},x,y,z=0){
  return add(deer,x*Math.sin(yaw)+z*Math.cos(yaw),y,x*Math.cos(yaw)-z*Math.sin(yaw));
}
function stagShape(B,f,v){
  const {yaw,t,counter,jump}=f;
  const reach=(f.a.turn??0)/Math.PI;
  const down=counter?0:jump*.44;
  const pos=(x,y,z)=>stagPoint(f,x,y,z);
  const body=(p,scale,turn,c)=>B.solid(p,scale,c,v,[0,yaw,turn,'YXZ'],'body');
  const {stride,dy}=f;
  const antler=(x,y,z)=>pos(x+down*.69+reach*.49,y+dy-down-reach*.28,z);
  body(pos(0,1.02+dy),[.28,.36,.86],0,[.008,.169,.128]);
  body(pos(.48,1.13+dy),[.303,.45,.425],.19,[.04,.42,.29]);
  body(pos(-.56,1.03+dy),[.289,.38,.379],0,[.018,.24,.19]);
  const neck=pos(.48,1.17+dy),head=antler(.95,1.99);
  B.line(neck,head,.345,[.026,.33,.26],v,true);
  body(antler(.92,1.88),[.172,.252,.237],0,[.034,.49,.34]);
  body(antler(1.15,1.78),[.14,.126,.218],0,pine);
  B.line(pos(-.63,1.25+dy),pos(-1.09,1.48+dy),.12,B.h,v,true);
  for(const s of [-1,1]){
    B.solid(antler(1.04,1.94,.156*s),[.044,.037,.045],white,v);
    B.line(antler(.87,2,.115*s),antler(.68,2.18,.32*s),.086,B.c,v,true);
    B.line(antler(.78,1.91,.112*s),pos(.28,1.39+dy,.23*s),.061,B.c,v,true);
    B.arc(k=>pos(k*1.55-.76,1+dy+.18*Math.sin(k*6),s*.286),.031,B.c,v,14,true);
    const horn=k=>antler(.88-.38*k+.17*Math.sin(k*6),2+.78*k,s*(.11+k*.53));
    B.arc(horn,.056,B.c,v,14);
    for(let j=0;j<3;j++){
      if(f.live?j<f.breaks:counter&&t>=[1.67,2.83,3.88][j])continue;
      const base=horn(.25+j*.27);
      const tip=antler(1.29-j*.18,2.47+.193*j,s*(.29+j*.24));
      B.line(base,tip,.069,pine,v,true);
      B.line(add(base,0,.024),add(tip,0,.064),.023,white,v,true);
    }
    for(const front of [-1,1]){
      const phase=stride+s*1.05+(front===1?0:2.19);
      const hip=pos(front*.53,1.02+dy,s*.194);
      const knee=pos(front*.39+.32*Math.cos(phase)+.17*front,.59+Math.max(0,Math.sin(phase))*.23,s*.226);
      const hoof=pos(front*.54+.51*Math.cos(phase-.41),.039+.42*Math.max(0,Math.sin(phase)),s*.235);
      B.line(hip,knee,.157,[.041,.45,.32],v,true);
      B.line(knee,hoof,.086,pine,v,true);
      B.line(add(knee,0,0,.033),hoof,.032,B.c,v,true);
      B.solid(hoof,[.069,.091,.082],B.h,v);
    }
    for(let j=0;j<11;j++){
      const root=pos(.63-j*.13,1.23+dy+.103*Math.sin(j),.21*s);
      const tail=pos(-.28-j*.17,1.38+dy+.24*Math.cos(j+t*7),.32*s);
      B.line(root,tail,.039,j%3?B.c:white,v*.52,true);
    }
  }
}
export function windstag(B,f){
  const {t,end,counter,path,deer}=f;
  const v=env(t,.17,end+.17,.48,.27);
  if(v)stagShape(B,f,v);
  for(let i=0;i<4;i++){
    const curve=k=>add(path(Math.max(0,Math.min(t,end)-k*.48)),0,.88+.21*i+.13*Math.sin(i+k*5+t*4),.32*(i%2?1:-1));
    B.arc(curve,.025,i%2?B.c:white,v*.59,26,true);
  }
  for(let at=.45;at<=end;at+=.209){
    const age=t-at;
    if(age<0||age>.64)continue;
    const p=add(path(at),0,.062);
    B.ring(p,.22+age*1.54,.036,pine,1-age/.64,at,4.5);
    B.ring(add(p,0,.047),.19+age*1.54,.03,B.c,1-age/.64,at,4.4);
    B.burst(p,age,.84,{count:7,life:.47});
  }
  const from=add(path(2.44),0,1.83),to=add(f.b.p,0,.96);
  if(!f.live)arrow(B,mix(from,to,ramp(t,2.44,.26)),Math.atan2(to[2]-from[2],to[0]-from[0]),env(t,2.44,2.75,.04,.07));
  for(const at of f.hits??(counter?[1.67,2.83,3.88]:[1.42,4.32])){
    const q=add(path(at),0,counter?2.29:1);
    B.burst(q,t-at,1.49,{count:38});
    B.star(q,.71,env(t,at,at+.3,.03,.25),5);
  }
  B.burst(add(deer,0,1.23),t-end,2.76,{count:137,life:.94});
}

export function ridingPose(bones,seat,turn){
  if(!seat)return;
  for(const s of ['l','r']){
    bones['upperleg'+s].rotateX(-1.09*seat);
    bones['upperleg'+s].rotateZ((s==='l'?1:-1)*.82*seat);
    bones['lowerleg'+s].rotateX(1.02*seat);
  }
  bones.spine.rotateY(turn*.43);bones.chest.rotateY(turn*.46);
  // ตอนยิงกลับหลังให้เก็บปีกเข้าหาบานพับเพื่อหลบเขา ระบบปีกตั้งระยะกางใหม่ทุกเฟรม
  const wings=bones.chest.getObjectByName('wardrobe-wings');
  if(!wings||!turn)return;
  for(const side of wings.children){
    if(Math.abs(side.position.x)<.01)continue;
    for(const hinge of side.children){
      if(hinge.isGroup)hinge.scale.multiplyScalar(1-.63*Math.abs(turn)/Math.PI);
    }
  }
}
