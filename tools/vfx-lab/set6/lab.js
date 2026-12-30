import { icon,ICON_CREDIT } from '/game-icons.js';
import { catalog,keys,demo,verdict,furnacePlan } from './catalog.js';
import { stage } from './stage.js';
import { cues } from './vfx/sound.js';
import { synth } from '/duel-six-sound.js';

const el=id=>document.getElementById(id);
const paths={
  play:'M7 4l12 8-12 8z',pause:'M8 5v14M16 5v14',next:'M5 5l10 7-10 7zM19 5v14',
  prev:'M19 5L9 12l10 7zM5 5v14',restart:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  yes:'M4 12l5 5L20 6',no:'M6 6l12 12M6 18L18 6',copy:'M9 8h11v13H9zM5 16H4V3h11v1',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6M22 9l-6 6',
};
const colors={sword:['#dbc0ff','#463356'],dagger:['#ff9fa3','#552329'],hammer:['#ffc095','#543421'],
  bow:['#8ee3b8','#1a4638'],staff:['#ffdc88','#574628']};
function glyph(name){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round" d="'+paths[name]+'"/></svg>';
}
for(const node of document.querySelectorAll('[data-icon]'))node.insertAdjacentHTML('afterbegin',glyph(node.dataset.icon));
const press=(id,on)=>el(id).setAttribute('aria-pressed',String(on));
function button(id,name,text){
  el(id).innerHTML=glyph(name);el(id).title=text;el(id).setAttribute('aria-label',text);
}
let key=keys.includes(location.hash.slice(1))?location.hash.slice(1):keys[0];
const savedKey='chok:skills:set6:v1';
let answers={};
try{answers=JSON.parse(localStorage.getItem(savedKey)||'{}')??{};}catch{el('saved').textContent='อ่านคำตอบเดิมไม่ได้';}
const answer=k=>answers[k]??{mark:'',note:''};
const voteName={yes:'เอา',no:'ไม่เอา','':'ยังไม่เลือก'};
function updateVotes(){
  let count=0;
  for(const k of keys){
    const mark=answer(k).mark;
    if(mark)count++;
    const node=el(k),status=node.querySelector('i');
    node.setAttribute('aria-current',String(k===key));
    status.innerHTML=mark?glyph(mark):'';
    status.dataset.mark=mark;
    node.setAttribute('aria-label',catalog[k].name+' '+voteName[mark]);
  }
  for(const mark of ['yes','no'])press(mark,answer(key).mark===mark);
  el('count').textContent=count+' / 10';
}
function change(patch){
  answers[key]={...answer(key),...patch};
  el('summary').hidden=true;el('status').textContent='';
  try{localStorage.setItem(savedKey,JSON.stringify(answers));el('saved').textContent='บันทึกในเครื่องแล้ว';}
  catch{el('saved').textContent='เก็บได้ถึงปิดหน้านี้ · คัดลอกก่อนออก';}
  updateVotes();
}
for(const mark of ['yes','no'])el(mark).onclick=()=>change({mark:answer(key).mark===mark?'':mark});
el('comment').oninput=e=>change({note:e.target.value});
el('copy').onclick=async()=>{
  const rows=keys.map(k=>{
    const {mark,note}=answer(k);
    return catalog[k].name+' ('+k+') · '+voteName[mark]+(note.trim()?' — '+note.trim():'');
  });
  const text=['สกิลชุด 6',...rows].join('\n');
  try{await navigator.clipboard.writeText(text);el('status').textContent='คัดลอกผลทั้ง 10 ท่าแล้ว';}
  catch{el('summary').value=text;el('summary').hidden=false;el('summary').select();el('status').textContent='เลือกข้อความไว้แล้ว กดคัดลอกได้เลย';}
};
el('credit').textContent=ICON_CREDIT;
for(const k of keys){
  const m=catalog[k],b=document.createElement('button');
  b.id=k;
  const [dye,ink]=colors[m.cls];
  b.style.setProperty('--dye',dye);b.style.setProperty('--ink',ink);
  b.innerHTML='<span class="badge">'+icon(m.cls)+'</span><span><b>'+m.name+'</b><small>'+m.job+' · '+(m.ult?'ไม้ตาย':'ธรรมดา')+'</small></span><i></i>';
  b.onclick=()=>select(k,'hit',true);
  el('list').append(b);
}

const canvas=document.querySelector('canvas');
const audio=synth();
let theater,run,events,mode='hit',loading=true,playing=false,speed=1,time=0,previous=0;
let signalAt=null,seq=0,lite=false;
function pause(){
  playing=false;audio.silence();
  el('action').disabled=true;
  button('play','play','เล่น');
}
function timeline(){
  events=cues(run);
  el('seek').max=run.duration;
  el('ticks').replaceChildren();
  for(const [at] of run.meta.beats){
    if(at>=run.duration||run.live)continue;
    const tick=document.createElement('i');
    tick.style.left=at/run.duration*100+'%';el('ticks').append(tick);
  }
}
function show(at){
  if(loading)return;
  time=Math.max(0,Math.min(at,run.duration));
  const info=theater.draw(time);
  el('seek').value=time;
  el('clock').textContent=time.toFixed(2)+' / '+run.duration.toFixed(2)+' วิ';
  el('caption').textContent=info.caption;
  const duel=key==='flashduel';
  if(run.live){
    el('action').disabled=!playing||(duel?!!run.result:time<.5||time>=run.stop);
    el('action').textContent=run.meta.action+' (F)';
    if(duel&&time>=run.signal&&signalAt===null)signalAt=performance.now();
  }
}
function resolveDuel(ms){
  run.result=verdict(ms,run.bot);run.ms=ms;
  run.strike=run.result==='early'?time:run.signal+Math.min(ms,run.bot)/1000;
  run.duration=run.strike+1.86;
  timeline();theater.cue();
}
function action(){
  if(loading||!playing||!run.live||el('action').disabled)return;
  if(key==='flashduel')resolveDuel(signalAt===null?0:Math.round(performance.now()-signalAt));
  else{
    Object.assign(run,furnacePlan(run.counter,time,true));
    timeline();theater.cue();
  }
  show(time);
}
function tick(now){
  if(!playing)return;
  const from=time;
  let to=time+Math.max(0,Math.min(now-previous,100))*.001*speed;
  previous=now;
  if(run.live&&key==='flashduel'&&!run.result){
    // เริ่มจับปฏิกิริยาหลังวาดประกายจริง ให้เวลาบอทและคนอิงเฟรมเดียวกัน
    if(signalAt===null&&to>=run.signal)to=run.signal;
    if(signalAt!==null){
      const ms=Math.max(0,performance.now()-signalAt);
      if(ms>run.bot+60)resolveDuel(Infinity);
      to=run.signal+ms/1000;
    }
  }
  show(to);audio.tick(events,from,time,speed);
  if(time>=run.duration)pause();
  else pending=requestAnimationFrame(tick);
}
let pending;
function start(){
  if(loading)return;
  if(time>=run.duration||run.live&&!playing&&time>0){select(key,mode,true);return;}
  playing=true;previous=performance.now();
  if(run.live)show(time);
  button('play','pause',run.live?'หยุดทดลอง':'พัก');
  cancelAnimationFrame(pending);pending=requestAnimationFrame(tick);
}
function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;
  theater.resize(w,h,devicePixelRatio);show(time);
}
function revealActive(){
  const list=el('list');
  if(list.scrollWidth<=list.clientWidth)return;
  const item=el(key).getBoundingClientRect();
  const box=list.getBoundingClientRect();
  if(item.left<box.left||item.right>box.right){
    list.scrollLeft+=item.left-box.left+(item.width-box.width)/2;
  }
}
function settings(){
  const m=run.meta;
  el('title').textContent=m.name;el('line').textContent=mode==='counter'?m.counter:m.line;
  el('manual').hidden=!m.action;
  el('challenge').hidden=!run.live;
  el('bot').hidden=key!=='flashduel';
  el('prompt').textContent=key==='flashduel'?'รอประกายแล้วกด F ก่อนบอท · กดก่อนแพ้ทันที':'กด F ตอนแรงดัน 80–99 · ถึง 100 เตาแตก';
  for(const id of ['hit','counter','manual'])press(id,mode===id);
  for(const id of ['prev','next','seek','slow'])el(id).disabled=run.live;
  if(run.live){speed=1;press('slow',false);}
  el('comment').value=answer(key).note;
  el('saved').textContent='';el('status').textContent='';el('summary').hidden=true;
  updateVotes();revealActive();
}
function failure(error){
  loading=true;pause();el('note').textContent='เปิดเวทีไม่ได้ · '+error.message;console.error(error);
}
async function select(k,kind,autoplay){
  const token=++seq;
  pause();loading=true;time=0;signalAt=null;mode=kind;key=k;
  history.replaceState(null,'','#'+key);
  run=demo(key,kind==='counter',kind==='manual',Number(el('bot').value));
  settings();timeline();
  el('note').textContent='เตรียมตัวละคร…';
  try{
    if(!await theater.load(run)||token!==seq)return;
    loading=false;el('note').textContent='';
    show(autoplay?0:run.meta.still);
    if(autoplay)start();
  }catch(e){if(token===seq)failure(e);}
}
for(const id of ['hit','counter','manual'])el(id).onclick=()=>select(key,id,true);
el('bot').onchange=()=>select(key,'manual',true);
el('action').onclick=action;
el('play').onclick=()=>{
  if(playing)pause();
  else if(run.live||time===run.meta.still)select(key,mode,true);
  else start();
};
el('restart').onclick=()=>select(key,mode,true);
function seek(at){if(!run.live){pause();show(at);}}
el('seek').oninput=e=>seek(Number(e.target.value));
el('prev').onclick=()=>seek(time-1/60);
el('next').onclick=()=>seek(time+1/60);
el('view').onchange=e=>{theater.camera(e.target.value);show(time);};
el('theme').onchange=e=>{theater.theme(e.target.value);show(time);};
el('slow').onclick=()=>{speed=speed===1?.25:1;press('slow',speed!==1);if(!playing)el('play').click();};
el('audio').onclick=async()=>{
  try{
    await audio.toggle(!audio.on);
    button('audio',audio.on?'sound':'mute',audio.on?'ปิดเสียง':'เปิดเสียง');press('audio',audio.on);
  }catch{el('status').textContent='เบราว์เซอร์นี้เปิดเสียงไม่ได้';}
};
el('lite').onclick=()=>{lite=!lite;theater.lite(lite);press('lite',lite);show(time);};
addEventListener('keydown',e=>{
  if(e.repeat||e.target.matches('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyF')action();
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();el('play').click();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
try{
  theater=stage(canvas);resize();new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(revealActive).observe(el('list'));
  window.__fx={step:seconds=>seek(time+seconds),seek,select,get time(){return time;}};
  await select(key,'hit',false);
}catch(error){failure(error);}
