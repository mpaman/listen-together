import { SKILLS } from '../arena-rules.js';
import { brush, mix, clamp, ramp } from './set6-brush.js';
import { blooddoll, bloodtrail } from './arts-set6-dagger.js';
import { seesaw } from './arts-set6-hammer.js';
import { stillair, windstag } from './arts-set6-bow.js';
import { timedebt, timeloop } from './arts-set6-staff.js';

const tone = { bloodtrail:'blood', blooddoll:'blood', seesaw:'slate', stillair:'gale', windstag:'gale', timedebt:'gold', timeloop:'gold' };
const xyz = (p, y = 0) => [p.x, y, p.z];
const actor = (e, base) => ({ p: [e.pos.x-base.x, e.viewY || 0, e.pos.z-base.z] });
function sample(list, u) {
  const v = clamp(u) * (list.length-1), i = Math.floor(v);
  return mix(list[i],list[Math.min(i+1,list.length-1)],v-i);
}
function shade(r, index, e, scale, at, lit) {
  if (!e || r.reason) return;
  r.spots[index] = at;
  r.ghosts[index] ??= r.stage.ghost(e, {
    x: at.x+r.base.x, z: at.z+r.base.z, scale, life: 12, lit, glow: .83, echo: true,
    move: () => {
      const p = r.spots[index];
      return [p.x+r.base.x, p.y??0, p.z+r.base.z, p.ry??Math.PI];
    },
  });
}
const draw = {
  bloodtrail(B,r,f,d) {
    const trail = d.path.map(p=>xyz(p));
    const count = trail.length-1, chase = d.go ? r.time(d.go) : 99;
    const arrival = chase + (.9+count*.5)/22;
    while (r.times.length < trail.length) r.times.push(f.t);
    bloodtrail(B,{ ...f,trail,count,times:r.times,chase,arrival,
      impact:r.reason==='stab'?f.end:99,u:ramp(f.t,chase,arrival-chase),path:k=>sample(trail,k) });
  },
  blooddoll(B,r,f,d) {
    shade(r,0,r.foe,.31,{...d.at,y:.45,ry:r.foe?.ry},[1,.018,.073]);
    blooddoll(B,{ ...f,doll:{p:xyz(d.at,.45)},counter:r.reason==='claim' });
  },
  seesaw(B,r,f,d) {
    const [near,far]=d.ends;
    B.root.position.set(r.base.x+(near.x+far.x)/2,0,r.base.z+(near.z+far.z)/2);
    B.root.rotation.y=d.ry-Math.PI/2;
    B.root.scale.x=Math.hypot(far.x-near.x,far.z-near.z)/4;
    const impact = d.flip ? r.time(d.flip.at) : r.flip??99;
    const age = f.t-impact, counter=Boolean(d.flip?.side??r.side);
    const tilt = (counter?-1:1)*(.26*Math.sin(Math.PI*ramp(age,0,.49))-.054*Math.sin(Math.PI*ramp(age,-.25,.25)));
    seesaw(B,{ ...f,impact,counter,top:.48+Math.abs(tilt),tilt,a:{p:[-2,0,0]},b:{p:[2,0,0]} });
  },
  stillair(B,r,f,d) {
    const s=SKILLS.stillair, turnAt=d.release?r.time(d.release):99;
    const arrows=d.arrows.map((p,i)=>{
      const fire=turnAt+(s.warn+i*s.gap)/1000;
      const dist=d.goal?Math.hypot(p.x-d.goal.x,p.z-d.goal.z):1;
      return { at:r.time(p.at),angle:Math.PI/2-p.ry,p:xyz(p.from,1),q:xyz(p,1),fire,land:fire+Math.max(.01,dist/s.speed) };
    });
    stillair(B,{ ...f,arrows,turnAt,goal:d.goal&&xyz(d.goal,1) });
  },
  windstag(B,r,f,d) {
    const path=(d.path?.length?d.path:[d.at]).map(p=>xyz(p));
    const stride=f.t*13;
    windstag(B,{ ...f,path:v=>sample(path,1-(f.t-v)/.52),deer:xyz(d.at),yaw:d.ry,stride,dy:.079*Math.sin(stride),
      breaks:d.breaks,jump:d.dash?ramp(f.t,r.time(d.dash),.24):0,counter:r.reason==='fall' });
  },
  timedebt(B,r,f,d) {
    const count=Math.ceil((d.owed+d.sent+d.paid)/6);
    while (r.needles.length<count) r.needles.push({at:f.t,due:99});
    for (const [i,n] of r.needles.entries()) {
      if (i*6<d.sent) n.send=true;
      if (i*6<d.sent+d.paid && n.due===99) n.due=f.t;
    }
    timedebt(B,{ ...f,needles:r.needles,destination:[f.b.p[0],1,f.b.p[2]] });
  },
  timeloop(B,r,f,d) {
    const lap=d.lap, span=SKILLS.timeloop.lap/1000, u=(f.t-r.wind)-span*lap;
    const start=xyz(d.origin), tracks=[];
    for(let i=0;i<=lap;i++) {
      const past=d.past[i];
      if(past) shade(r,i,r.e,1,past,[1,.58,.108]);
      const who=past?{p:xyz(past,past.y??0)}:f.a;
      const list=r.trails[i]??=[start];
      if(list.length<120 && f.t>=(list.tick??0)) {
        list.push(who.p);
        list.tick=f.t+.07;
      }
      tracks.push({who,i,shots:[]});
    }
    timeloop(B,{ ...f,lap,u,start,tracks,span,rings:2,path:(i,v)=>sample(r.trails[i],v/Math.max(.01,i<lap?span:u)),
      counter:r.reason==='break',cracks:r.hits });
  },
};

// ใช้ชุดวาดซ้ำหลังท่าจบ เพื่อลดการจองหน่วยความจำระหว่างต่อสู้
export function createSix(scene,core,stage) {
  const active=new Set(), idle=[];
  function warm(keys) {
    if(idle.length || active.size || !keys.some(k=>tone[k])) return;
    const B=brush(scene);
    // ให้ WebGL อัปโหลดบัฟเฟอร์และเตรียม shader ทุกทรงตั้งแต่ช่วงนับถอยหลัง
    for(const mesh of B.root.children) {
      mesh.count=1;
      mesh.position.y=-100;
    }
    idle.push(B);
  }
  function retire(r) {
    for(const ghost of r.ghosts) ghost?.end(0);
    r.B.root.visible=false;
    idle.push(r.B);
    active.delete(r);
  }
  function begin(key,{e,ev,toWorld}) {
    const B=idle.pop()??brush(scene);
    const base=toWorld(0,0), wind=SKILLS[key].windup/1000;
    for(const mesh of B.root.children) mesh.position.y=0;
    B.root.visible=true;
    B.root.position.set(base.x,0,base.z);
    B.root.rotation.y=0;
    B.root.scale.setScalar(1);
    const r={ key,e,base,B,wind,stage,ghosts:[],spots:[],trails:[],hits:[],times:[],needles:[],kicks:[],
      time:ms=>wind+(ms-ev.since)/1000 };
    active.add(r);
    return r;
  }
  function receive(key,step,ctx) {
    if(!ctx?.ev || !tone[key]) return;
    const {ev,foe,e}=ctx, now=core.clock();
    let r=Array.from(active).find(x=>x.key===key && x.e===e);
    if(step==='state') {
      if(r && r.data.since!==ev.since) { retire(r); r=null; }
      r??=begin(key,ctx);
      r.data=ev;
      r.foe=foe??r.foe;
      r.start=now-ev.age/1000-r.wind;
      r.end=now+ev.left/1000;
      return;
    }
    if(!r)return;
    const t=now-r.start;
    if(step==='end') {
      if(ev.reason==='clear')return retire(r);
      r.reason=ev.reason;
      r.end=now;
      for(const ghost of r.ghosts)ghost?.end(.22);
    }
    if(step==='echo') r.ghosts[ev.index]?.play('cast');
    if(step==='flip') { r.flip=t; r.side=ev.side; }
    if(step==='transfer') r.foe=foe;
    if(step==='kick') r.kicks.push(t);
    if(['stab','kick','horn','crack','gore'].includes(step)) r.hits.push(t);
  }
  function update() {
    const now=core.clock();
    for (const r of active) {
      if (now>r.end+.78) { retire(r); continue; }
      const {key,e,base,B,hits,kicks}=r;
      const t=now-r.start, end=r.end-r.start;
      B.begin(t,tone[key],active.size>2);
      B.budget=Math.floor(500/active.size);
      draw[key](B,r,{t,end,a:actor(e,base),b:actor(r.foe??e,base),live:true,hits,kicks},r.data);
      B.flush();
    }
  }
  function clear(){active.forEach(retire);for(const B of idle)B.root.visible=false;}
  return {warm,receive,update,clear,alive:()=>active.size,dispose(){clear();for(const b of idle)b.dispose();idle.length=0;}};
}
