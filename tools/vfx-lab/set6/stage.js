import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createAvatar } from '/lounge-model.js';
import { createRealms } from '/vfx/realm.js';
import { createWorld } from '../world.js';
import { frame } from './script.js';
import { createSetSix,ridingPose,dressPast } from './vfx/arts.js';
import { installRealms,realmCue } from './vfx/realm-cues.js';
import { env,rand } from './vfx/brush.js';

const looks=[{v:2,sex:0,hair:1,hairColor:0,skin:0,mood:0,glasses:0,fit:0},
  {v:2,sex:1,hair:6,hairColor:2,skin:1,mood:0,glasses:0,fit:0}];
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const angle={side:[-.11,.245],high:[.13,1.09],low:[-.03,.151]};
function place(av,track,t,dt){
  const root=av.root;
  root.visible=!!track&&track.scale>.005;
  if(!root.visible)return null;
  root.position.set(...track.p);
  root.scale.setScalar(track.scale);
  root.rotation.set(track.lean+(track.flip??0),track.yaw,0,'YXZ');
  av.setGuard(track.guard??false);
  const action=track.actions.findLast(o=>t>=o.at&&t<o.at+o.sec);
  const previous=av.root.userData.motion;
  const restart=action?.at!==previous?.at||!previous||t<=previous.time||t-previous.time>.09;
  if(restart)av.stop();
  // กระโดดเวลาได้โดยเริ่มท่าจากส่วนต่างกับเวลาโดน ไม่สะสมความคลาดจากเฟรมก่อน
  if(action&&restart)av.play(action.name,{sec:action.sec,hitAt:action.hit-action.at});
  root.userData.motion={time:t,at:action?.at};
  av.update(action&&restart?Math.max(.00001,t-action.at):dt,{speed:track.speed});
  if(track.ride)ridingPose(av.debugModel().bones,track.ride,track.turn);
  return action;
}
function setCamera(camera,view,f){
  const {key,impact,t,meta}=f;
  if(view==='gear'&&key==='windstag'){
    const saddle=new T.Vector3(f.deer[0],1.4,f.deer[2]);
    camera.position.setFromSphericalCoords(5.32,1.4,f.yaw-Math.PI/2+.21).add(saddle);
    camera.lookAt(saddle);
    return;
  }
  let [yaw,pitch]=angle[view];
  if(key==='timeloop')yaw-=.63;
  if(key==='windstag')yaw-=.23;
  if(key==='stillair')yaw-=.29;
  const k=Math.max(0,t-impact)/.05;
  const push=reduced.matches?0:(meta.ult?.2:.12)*k*Math.exp(1-k);
  const big=meta.ult&&!reduced.matches?env(t,impact-.49,impact+.57,.39,.46)*.054:0;
  const focus=new T.Vector3(push,key==='windstag'?1.39:1.03,0);
  if(key==='blooddoll')focus.z=(f.a.p[2]+f.b.p[2])*.5;
  if(key==='timeloop')focus.x-=.72;
  if(key==='seesaw')focus.y+=.48+.41*env(t,1.48,2.94,.42,.4);
  if(key==='furnace')focus.x-=.52;
  if(key==='windstag')focus.lerp(new T.Vector3(f.deer[0],1.4,f.deer[2]),.59);
  const aspect=Math.min(1.82,camera.aspect);
  const zoom=({seesaw:1.18,timeloop:1.21,windstag:1.06,stillair:1.19,furnace:1.13})[key]??1;
  const dist=(meta.span*zoom*(1+big))/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*aspect);
  camera.position.setFromSphericalCoords(dist,Math.PI/2-pitch,yaw).add(focus);
  camera.lookAt(focus);
}
export function stage(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.info.autoReset=false;
  const camera=new T.PerspectiveCamera(41,1.65,.05,95);
  const world=createWorld(()=>({clear(){}}),null);
  const {scene,actors}=world;
  const sun=scene.children.find(x=>x.isDirectionalLight),hemi=scene.children.find(x=>x.isHemisphereLight);
  const flash=new T.PointLight(0xffffff,0,6);
  scene.add(flash);
  const fx=createSetSix(scene,flash);
  const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2}));
  const bloom=new UnrealBloomPass(new T.Vector2(128,128),.56,.44,.92);
  composer.addPass(new RenderPass(scene,camera));composer.addPass(bloom);composer.addPass(new OutputPass());
  let t=0,seed=1,low=false,view='side',turn=0,run;
  const extras=[0,0,1].map(i=>createAvatar(looks[i]));
  for(const av of extras){av.root.visible=false;scene.add(av.root);}
  installRealms();
  const realms=createRealms(scene,{clock:()=>t,rand:()=>rand(seed++),amount:n=>low?Math.floor(n/2):n,calm:()=>low});
  const anchor={pos:new T.Vector3()};
  function resize(w,h,pixelRatio=1){
    const factor=Math.min(1.6,pixelRatio,1600/w);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    renderer.setPixelRatio(factor);renderer.setSize(w,h,false);
    composer.setPixelRatio(factor);composer.setSize(w,h);
  }
  function cue(){
    realms.clear();
    if(!run.meta.ult)return;
    const until=frame(run,0).end;
    const old=t;t=0;realms.open(run.key,anchor,realmCue(run.key,until));t=old;
  }
  function actorsAt(f,dt){
    for(const [i,a] of actors.entries()){
      const track=i?f.b:f.a;
      a.action=place(a.av,track,t,dt);
      a.pos.copy(a.av.root.position);a.ry=track.yaw;
    }
    const past=f.tracks?.slice(0,-1)??[];
    place(extras[0],past[0]?.who,t,dt);
    place(extras[1],past[1]?.who,t,dt);
    place(extras[2],f.doll,t,dt);
    scene.updateMatrixWorld();
  }
  function draw(at){
    const dt=Math.min(.05,Math.max(.0001,at-t));
    if(at<t)cue();
    t=at;
    const f=frame(run,t);
    actorsAt(f,dt);
    realms.update();
    const {look}=realms;
    const dim=(1-look.k*(1-look.lit))*(1-.22*env(t,0,f.duration,.29,.53)*(1-look.k));
    sun.intensity=2.2*dim;hemi.intensity=1.5*dim;
    sun.color.setHex(0xffe2b0).multiply(look.tint);
    hemi.color.setHex(0xc7d6ff).multiply(look.tint);
    const pieces=fx.draw(f,actors,low);
    setCamera(camera,view,f);
    bloom.strength=low?.17:.55;
    renderer.info.reset();
    composer.render(0);
    return {caption:f.caption,pieces,calls:renderer.info.render.calls,pressure:f.pressure};
  }
  async function load(next){
    const id=++turn,cls=next.meta.cls;
    const foe=next.key==='timedebt'?'bow':'sword';
    const clones=next.key==='timeloop'?extras.slice(0,2):next.key==='blooddoll'?[extras[2]]:[];
    for(const av of clones){
      const kind=av===extras[2]?foe:cls;
      av.setArenaClass(kind,av===extras[2]&&cls===foe?6:0);av.setHeld(kind);
    }
    await world.dress([cls,foe]);
    for(let n=0;n<150&&clones.some(av=>!av.debugModel());n++)await pause(20);
    if(id!==turn)return false;
    if(clones.some(av=>!av.debugModel()))throw Error('โหลดร่างซ้อนไม่สำเร็จ');
    if(next.key==='timeloop')for(const av of clones)dressPast(av);
    run=next;t=0;
    fx.clear();cue();
    if(next.meta.ult)realms.warm([next.key]);
    // อุ่นผ่านทางวาดจริงรวมแสงฟุ้ง ก่อนให้เริ่มจับเวลาปุ่ม
    for(const at of [next.meta.still,next.meta.still+.015,0])draw(at);
    return true;
  }
  async function costume(cls,wing,fit=0,sex=0){
    const av=actors[0].av;
    const look={...looks[sex],wing,fit};
    av.setArenaClass(cls);av.setLook(look);
    // รอโหลดชุดจริงก่อนถ่าย ชุดที่ไม่อยู่ในแคชอาจใช้เวลานานกว่าเฟรมหนึ่ง
    if(!await av.debugPerson.dress(look,{costume:cls}))throw Error('โหลดชุดไม่ทัน');
  }
  return {resize,load,draw,cue,costume,
    camera(v){view=v;},theme(v){world.setTheme(v);},lite(v){low=v;},
    dispose(){fx.dispose();realms.dispose();composer.dispose();bloom.dispose();renderer.dispose();
      for(const av of [...extras,...actors.map(a=>a.av)])av.dispose();}
  };
}
