// ใช้ Chrome โปรไฟล์ชั่วคราวกับเกมจริง กำหนดจุดเกิดและเกจในหน่วยความจำเพื่อถ่ายจังหวะเดิมซ้ำได้
import { registerHooks } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { openPage, sleep } from '../cdp.mjs';
import { createMatch, attack } from '../../../server/duel.js';
import { GAUGE, SKILLS } from '../../../public/arena-rules.js';

const output=resolve(process.argv[2]??'set6-report');
await mkdir(output,{recursive:true});
const modes=process.argv[3]?.split(',')??['solo','teams','ffa'];
const gaps={bloodtrail:1.6,blooddoll:4,seesaw:5,stillair:6,windstag:4,timedebt:3,timeloop:1.8};
const keys=process.argv[4]?.split(',')??Object.keys(gaps);
assert.ok(keys.every(key=>Object.hasOwn(gaps,key)));
assert.ok(modes.every(mode=>['solo','teams','ffa'].includes(mode)));
process.env.PORT='3236';
process.env.YTMUSIC_PROBE='0';
for(const k of ['ACCOUNT_DATABASE_URL','DATABASE_URL','YOUTUBE_API_KEY','LASTFM_API_KEY','ACCOUNT_TEMP'])delete process.env[k];
// เปิดเฉพาะ loopback ไม่เพิ่ม API ควบคุมเกมใน server/index.js
const hook=registerHooks({load(url,c,next){
  const data=next(url,c);
  if(!url.endsWith('/server/index.js'))return data;
  const source=String(data.source).replace('httpServer.listen(PORT, () =>','httpServer.listen(PORT, "127.0.0.1", () =>')
    .replace('new Server(httpServer);','new Server(httpServer, {pingTimeout:120000});');
  assert.ok(source.includes('listen(PORT, "127.0.0.1"'));
  return {...data,source:source+'\nexport {io,rooms,emitDuelEvents,httpServer};'};
}});
const {io,rooms,emitDuelEvents,httpServer}=await import('../../../server/index.js');
hook.deregister();
const p=await openPage('http://127.0.0.1:3236/?debug=1&room=qa-six',{width:1080,height:690});
const run=p.run;
async function until(fn,n=300){
  for(let i=0;i<n;i++){
    if(await fn())return;
    await sleep(120);
  }
  throw Error(String(fn));
}
const keyEvent=(letter,type)=>p.send('Input.dispatchKeyEvent',{type,code:'Key'+letter,key:letter.toLowerCase(),windowsVirtualKeyCode:letter.charCodeAt(0)});
async function press(letter) {
  await keyEvent(letter,'keyDown');
  await keyEvent(letter,'keyUp');
}
async function enter(){
  await until(()=>io.sockets.sockets.size>0,500);
  await sleep(1400);
  await run("document.getElementById('gate-name').value='ManQA';document.getElementById('gate-form').requestSubmit()");
  await until(()=>rooms.size>0);
  await sleep(1350);
  await run("document.getElementById('game-open').click()");
  await until(()=>run("return !!window.__lounge?.debugAv()"),550);
  await until(()=>[...rooms.values()].some(r=>r.users.size>0));
  const [roomId,room]=[...rooms].find(([,r])=>r.users.size>0);
  const [[id,user]]=room.users;
  const socket=io.sockets.sockets.get(id);
  const sent=[],received=[];
  socket.onAny((type,data)=>{if(['duel:skill','duel:attack'].includes(type))sent.push({...data,type});});
  socket.onAnyOutgoing((type,data)=>{if(['duel:skill','duel:six','duel:hit'].includes(type))received.push({...data,type});});
  await sleep(1400);
  return {id,user,roomId,room,sent,received};
}
const other='npc:1';
function start({roomId,room,id,user},mode,key) {
  const s=SKILLS[key], slot=s.gauge?'v':'q';
  const players=[{id,cls:s.cls,skills:{[slot]:key},team:0,name:'ManQA'}];
  for(let i=1;i<(mode==='solo'?2:4);i++)players.push({id:'npc:'+i,cls:'staff',look:user.look,name:'Guest'+i,team:i%2});
  const now=Date.now();
  const m=createMatch(room.arena,players,now,{map:mode==='ffa'?'colosseum':'stone',teams:mode!=='solo',ffa:mode==='ffa'});
  for(const [i,f] of Object.values(m.fighters).entries()){
    f.gauge=GAUGE.max;
    f.pose={x:i>1?(i===2?8:-4):mode==='ffa'?4.2:0,z:i%2?gaps[key]-2:-2,y:0,ry:i%2?Math.PI:0};
  }
  emitDuelEvents(roomId,room,[{type:'start',match:m}],now);
  return m;
}
const beats = {
  bloodtrail: e => e.step === 'state' && e.go,
  blooddoll: e => e.step === 'kick',
  seesaw: e => e.step === 'flip',
  stillair: e => e.step === 'state' && e.release,
  windstag: e => e.step === 'state' && e.dash,
  timedebt: e => e.step === 'transfer',
  timeloop: e => e.step === 'echo',
};
async function check(ctx,mode,key){
  const {roomId,room,id,sent,received}=ctx;
  const m=start(ctx,mode,key);
  const s=SKILLS[key], hot=s.gauge?'V':'Q';
  const a=m.fighters[id];
  await until(()=>run("return __lounge.debugDuel().phase==='fight'"));
  await sleep(900);
  sent.length=0;received.length=0;
  // วัดหลังกดและตอนรับภาพชุดแรกแยกกัน เพื่อให้เห็นทั้งค่าเตรียมท่าและค่าภาพที่เซิร์ฟเวอร์สั่ง
  const base=await run(`
    const lounge=window.__lounge;
    window.firstSix=null;
    const original=lounge.duel.six;
    lounge.duel.six=ev=>{
      original(ev);
      if(ev.step!=='state'||window.firstSix)return;
      lounge.duel.six=original;
      window.firstSix=lounge.debugFrames(8);
    };
    return lounge.debugFrames(9);
  `);
  await press(hot);
  const frames=await run("return __lounge.debugFrames(9)");
  await sleep(s.windup+230);
  const shot=()=>p.shot(join(output,mode+'-'+key+'.jpg'));
  if (!a.six[key] && !received.some(e => e.step === 'state' && e.skill === key)) {
    throw Error('กดไม่ติด '+mode+' '+key+JSON.stringify({sent,pose:a.pose}));
  }
  if (key === 'timedebt') attack(m, other, Math.PI, Date.now());
  await until(() => received.some(e => e.skill === key && beats[key](e)), 60);
  await shot();
  await until(() => received.some(e => e.skill === key && e.step === 'end'), 65);
  const more=received.filter(e=>e.type==='duel:skill'&&e.again).length;
  const states=received.filter(e=>e.step==='state').length;
  const firstSix=await run("return window.firstSix");
  const summary={key,mode,base,frames,firstSix,sent:sent.map(e=>e.type),more,states,
    hits:received.filter(e=>e.type==='duel:hit'&&e.weapon===key&&e.target===other).map(e=>e.dmg),denied:received.filter(e=>e.denied).length};
  console.log(key,mode,more,states,summary.hits,summary.denied,frames.max);
  await writeFile(join(output,'qa-'+mode+'-'+key+'.json'),JSON.stringify(summary));
  room.arena.matches.delete(m.id);
  emitDuelEvents(roomId,room,[{type:'close',matchId:m.id}],Date.now());
  await sleep(550);
  return summary;
}
try {
  const ctx=await enter();
  const results=[];
  for(const mode of modes)for(const key of keys)results.push(await check(ctx,mode,key));
  for(const r of results){
    assert.equal(r.denied,0,r.mode+r.key);
    assert.ok(r.states>0 && r.firstSix);
    assert.deepEqual(r.sent, ['duel:skill'], r.mode + r.key);
    assert.equal(r.more, 0, r.mode + r.key);
    assert.ok(r.hits.some(dmg => dmg > 0), r.mode + r.key);
  }
  assert.equal(p.logs.filter(s=>/Uncaught|THREE.WebGLProgram|TypeError|ReferenceError|SyntaxError/.test(s)).length,0);
  console.log('ตรวจครบ',results.length);
} catch(e){
  console.error(e.stack);
  await p.shot(join(output,'issue.jpg')).catch(()=>{});
  process.exitCode=1;
} finally {
  console.log('logs',p.logs.slice(0,4).map(x=>x.slice(0,340)));
  await p.close();
  io.close();
  httpServer.close();
  process.exit(process.exitCode??0);
}
