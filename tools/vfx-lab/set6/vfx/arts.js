import * as T from 'three';
import { createTrails } from '/vfx/trails.js';
import { brush } from './brush.js';
import { furnace,seesaw } from './arts-set6-hammer.js';
import { blooddoll,bloodtrail } from './arts-set6-dagger.js';
import { riftgate,flashduel } from './arts-set6-sword.js';
import { timedebt,timeloop } from './arts-set6-staff.js';
import { stillair,windstag } from './arts-set6-bow.js';

const art={furnace,seesaw,bloodtrail,blooddoll,riftgate,flashduel,timedebt,timeloop,stillair,windstag};
// เพิ่มแสงเฉพาะขอบ เสื้อผ้ากับใบหน้าจึงยังเป็นของคนใช้
export function dressPast(av){
  for(const mat of av.debugPerson.mats()){
    if(mat.userData.past)continue;
    const base=mat.onBeforeCompile;
    mat.onBeforeCompile=function(shader,renderer){
      base.call(this,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float pastRim=1.-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.);
        outgoingLight=outgoingLight*.86+vec3(1.54,.64,.063)*(.08+pastRim*pastRim);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=> 'person-set6-past';
    mat.userData.past=true;
    mat.needsUpdate=true;
  }
}
const swings=new Set(['slash','hslice','dslice','dchop','slam','spinslam','jab']);

// ท่าขี่เสริมจากท่าถือธนูจริงทุกเฟรม ช่วงเอี้ยวแบ่งมุมให้เอวและอก
export { ridingPose } from '/vfx/arts-set6-bow.js';
export function createSetSix(scene,light){
  const B=brush(scene),trail=createTrails(scene,{order:8});
  let last=-1;
  function follow(entry,action){
    if(!action||!swings.has(action.name))return;
    if(last>=action.at||B.t>action.hit+.1)return;
    trail.start({entry,from:action.at,to:action.hit+.1,body:new T.Color(...B.c),core:new T.Color(...B.h),glow:.66});
  }
  return {
    draw(f,actors,low=false){
      const {t,impact,key,meta}=f;
      B.begin(t,meta.tint,low);
      if(t<last||t-last>.12){trail.clear();last=-1;}
      for(const e of actors) follow(e,e.action);
      trail.update(t);last=t;
      if(t<f.duration-.035)art[key](B,f);
      const pos=key==='furnace'?f.a.p:f.b.p;
      light.position.set(pos[0],1.94,pos[2]+.69);
      light.color.setRGB(...B.lit);
      light.intensity=low?0:(meta.ult?11:4.8)*Math.exp(-Math.abs(t-impact)*11);
      return B.flush();
    },
    clear(){last=-1;trail.clear();B.begin(0,'void');B.flush();light.intensity=0;},
    dispose(){trail.dispose();B.dispose();}
  };
}
