import { SKILLS } from './arena-rules.js';

const recipes={
  wind:[360,2700,.27,.084],cut:[3600,430,.2,.14],blast:[860,89,.62,.23],
  stone:[450,120,.57,.19],glass:[6100,1830,.33,.08],boil:[410,990,.16,.076],
  beat:[95,46,.18,.13],bell:[1394,1391,.66,.085],drop:[215,750,.081,.069],
  tick:[2750,890,.062,.065],string:[750,213,.32,.066],hoof:[140,72,.11,.088],call:[1082,541,.72,.081],
};
export function synth(level=()=>1){
  let ctx,master,noise,enabled=false;
  const nodes=new Set();
  function silence(){
    for(const source of nodes)source.stop();
    nodes.clear();
  }
  async function toggle(on){
    if(on&&!ctx){
      ctx=new AudioContext();
      master=ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(on)await ctx.resume();
    if(!on)silence();
    enabled=on;
  }
  function layer(start,end,duration,level,noisy){
    const now=ctx.currentTime;
    const source=noisy?ctx.createBufferSource():ctx.createOscillator();
    const gain=ctx.createGain();
    const tone=noisy?ctx.createBiquadFilter():source;
    if(noisy){
      source.buffer=noise;tone.type='bandpass';tone.Q.value=.9;
      source.connect(tone);
    }
    tone.frequency.setValueAtTime(start,now);
    tone.frequency.exponentialRampToValueAtTime(end,now+duration);
    gain.gain.setValueAtTime(.00001,now);
    gain.gain.linearRampToValueAtTime(level,now+.006);
    gain.gain.exponentialRampToValueAtTime(.00001,now+duration);
    tone.connect(gain).connect(master);
    nodes.add(source);source.onended=()=>nodes.delete(source);
    source.start();source.stop(now+duration+.01);
  }
  function play({key,pitch},speed){
    const [lo,hi,d,amplitude]=recipes[key],life=d/speed;
    const v=amplitude*level();
    if(!v||nodes.size>=30)return;
    const noisy=['wind','cut','stone','blast','glass','boil'].includes(key);
    layer(lo*pitch,hi*pitch,life,v,noisy);
    layer(key==='blast'?145:91,key==='blast'?31:52,life*.96,v*(noisy?.88:.29),false);
    layer(lo*2.1,hi*2.04,life*.55,v*.52,key!=='bell');
  }
  return {toggle,silence,play(key,pitch=1){if(enabled)play({key,pitch},1);},get on(){return enabled;},tick(events,from,to,speed){
    if(enabled)for(const e of events)if(e.at>=from&&e.at<to)play(e,speed);
  }};
}

const steps={
  kick:'string',stab:'beat',claim:'glass',drop:'string',gore:'beat',horn:'glass',
  transfer:'bell',crack:'glass',echo:'wind',lap:'bell',flip:'stone',
};
const open={ bloodtrail:'cut',blooddoll:'wind',seesaw:'stone',stillair:'string',windstag:'call',timedebt:'tick',timeloop:'bell' };
export function duelSound(level) {
  const audio=synth(level);
  const previous=new Map();
  function progress(ev,last) {
    const beat=ms=>Math.floor(ev.age/ms)!==Math.floor((last?.age??-1)/ms);
    switch(ev.skill){
      case 'bloodtrail':
        if(ev.go&&!last?.go) audio.play('wind',1.4);
        else if(ev.path.length>(last?.path?.length??1)) audio.play('drop',1+ev.path.length*.06);
        break;
      case 'blooddoll':
        if(!last)audio.play('bell',.53);
        break;
      case 'stillair':
        if(ev.release&&!last?.release)audio.play('wind');
        else if(ev.arrows.length>(last?.arrows?.length??0))audio.play('string',.75+.12*ev.arrows.length);
        break;
      case 'windstag':
        if(!ev.dash&&beat(210))audio.play('hoof');
        if(ev.dash&&!last?.dash)audio.play('wind',.81);
        break;
      case 'timedebt':
        if(ev.age>=SKILLS.timedebt.deferMs&&beat(500))audio.play('tick');
        if(ev.owed>(last?.owed??0))audio.play('beat');
        break;
    }
  }
  return {
    unlock() {
      if(!audio.on && level()>0 && typeof AudioContext!=='undefined')audio.toggle(true).catch(()=>{});
    },
    clear() {
      previous.clear();
      audio.silence();
    },
    cast(ev) {
      if (open[ev.skill] && !ev.again && !ev.denied) audio.play(open[ev.skill]);
    },
    event(ev) {
      const id=ev.by+'-'+ev.skill;
      if(ev.step==='state'){
        progress(ev,previous.get(id));
        previous.set(id,ev);
      }else if(ev.step==='end'){
        previous.delete(id);
        if(ev.reason==='burst')audio.play('blast');
        else if(ev.reason==='stab')audio.play('cut',.72);
        else if(ev.reason==='claim'||ev.reason==='break')audio.play('glass');
      }else if(steps[ev.step])audio.play(steps[ev.step]);
    },
  };
}
