import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {catalog,keys,demo,verdict,furnacePlan,heatAt,botRange} from './catalog.js';
import {cues} from './vfx/sound.js';

test('แยก 5 อาชีพอย่างละสองท่า',()=>{
  assert.equal(keys.length,10);
  for(const cls of ['sword','dagger','bow','hammer','staff']){
    const list=Object.values(catalog).filter(m=>m.cls===cls);
    assert.equal(list.length,2);
    assert.equal(list.filter(m=>m.ult).length,1);
  }
});
for(const key of keys)test(key+' มีจังหวะและเสียงทั้งสองบท',()=>{
  const a=demo(key),b=demo(key,true);
  assert.ok(b.counter&&!a.counter&&a.meta.counter.length);
  assert.ok(a.meta.beats.length>=6);
  assert.ok(a.meta.beats.every(([t],i,beats)=>t<a.duration&&(!i||beats[i-1][0]<t)));
  for(const run of [a,b]){
    const events=cues(run);
    assert.ok(events.length>=3);
    assert.ok(events.every(e=>e.at>=0&&e.at<run.duration&&Number.isFinite(e.pitch)));
  }
});
test('กรอบกดดวล รวมเสมอที่ 60 ms และกดก่อน 120 ms',()=>{
  for(const [ms,bot,result] of [[0,320,'early'],[119,300,'early'],[120,420,'win'],
    [240,300,'tie'],[360,300,'tie'],[361,300,'lose'],[750,760,'tie'],
    [Infinity,350,'lose'],[500,Infinity,'win']])assert.equal(verdict(ms,bot),result);
  for(const [i,[lo,hi]] of botRange.entries())for(let j=0;j<100;j++){
    const run=demo('flashduel',false,true,i);
    assert.ok(run.signal>=2.3&&run.signal<=3.4&&run.bot>=lo&&run.bot<=hi);
  }
});
test('แรงดันหยุดตอนปล่อย ถึง 100 จึงแตกและแรงไม่เกินเพดาน',()=>{
  for(const counter of [false,true]){
    const limit=furnacePlan(counter,null,true).stop;
    assert.equal(heatAt(limit,counter),100);
    for(let t=.5;t<limit;t+=.01){
      const plan=furnacePlan(counter,t,true);
      assert.equal(plan.heat,Math.floor(heatAt(t,counter)));
      assert.ok(plan.heat<=99&&!plan.broken&&plan.damage<=40&&plan.radius<=4.2);
      assert.equal(plan.impact,t+.4);
    }
    assert.equal(furnacePlan(counter,limit,true).damage,14);
  }
  assert.equal(furnacePlan(false,.5,true).damage,12);
  assert.equal(furnacePlan(false,5.8,true).damage,40);
});
test('งบไฟล์ รูปแบบเชดเดอร์ และลงเกมเฉพาะท่าที่เลือก',()=>{
  for(const dir of ['./','./vfx/']){
    const root=new URL(dir,import.meta.url);
    for(const name of readdirSync(root).filter(x=>/\.(js|mjs|css|html)$/.test(x))){
      const src=readFileSync(new URL(name,root),'utf8');
      assert.ok(src.split('\n').length<=400,name);
      assert.doesNotMatch(src,/\p{Extended_Pictographic}/u);
      assert.doesNotMatch(src,/\bpow\(/);
      if(dir==='./vfx/')assert.doesNotMatch(src,/new T\.\w+Light\(|document\.|\.\.\/script\.js/);
    }
  }
  const rules=readFileSync(new URL('../../../public/arena-rules.js',import.meta.url),'utf8');
  const chosen=['bloodtrail','blooddoll','seesaw','stillair','windstag','timedebt','timeloop'];
  for(const k of keys)assert.equal(rules.includes(k),chosen.includes(k),k);
});
