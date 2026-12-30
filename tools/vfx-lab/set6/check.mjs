// โปรไฟล์ทดสอบทิ้งหลังจบ เพื่อไม่ปนผลโหวตกับของจริง
import assert from 'node:assert/strict';
import {openPage,sleep} from '../cdp.mjs';
import {keys} from './catalog.js';
import {join} from 'node:path';
const output=process.argv[2];
const page=await openPage('http://127.0.0.1:3196/lab/set6/index.html',{width:1366,height:850});
const run=code=>page.run('const $=id=>document.getElementById(id);'+code);
const press=async id=>run("$('"+id+"').click()");
async function waitFor(expression){
  const done=await run('const until=Date.now()+14000;while(Date.now()<until){if('+expression+')return true;await new Promise(r=>setTimeout(r,30));}return false;');
  assert.ok(done,expression);
}
try{
  assert.equal(await page.ready(),true);
  const alignment=await run(`
    const {frame}=await import('./script.js');
    const {demo}=await import('./catalog.js');
    const {stagPoint}=await import('./vfx/arts-set6-bow.js');
    const ride=demo('windstag');
    let max=0;
    for(let t=.05;t<6.45;t+=.013){
      if(Math.abs(t-.7)<.001||Math.abs(t-5.7)<.001)continue;
      const f=frame(ride,t),p=f.path(t-.001),q=f.path(t+.001);
      const nose=stagPoint(f,1,0);
      const length=Math.hypot(q[0]-p[0],q[2]-p[2]);
      for(const i of [0,2])max=Math.max(max,Math.abs(nose[i]-f.deer[i]-(q[i]-p[i])/length));
    }
    return max;`);
  assert.ok(alignment<.00001,'หัวกวางต้องตรงกับทิศทางวิ่ง');
  for(const [i,key] of keys.entries()){
    await press(key);
    await waitFor("!$('note').textContent && window.__fx.time>0");
    await press('play');
    const dt=await run("const t=window.__fx.time;$('next').click();const d=window.__fx.time-t;$('prev').click();return [d,window.__fx.time-t];");
    assert.ok(Math.abs(dt[0]-1/60)<1e-6&&Math.abs(dt[1])<1e-6);
    await press(i%2?'no':'yes');
    await run("$('comment').value='ไทย long "+key+"'.repeat(12);$('comment').dispatchEvent(new Event('input'));");
    await press('counter');
    await waitFor("!$('note').textContent&&window.__fx.time>0");
    await run("window.__fx.seek(Number($('seek').max)-.06)");
    console.log(key,await run("return $('caption').textContent"));
  }
  await page.send('Page.reload');
  await sleep(500);
  await waitFor("window.__fx && !$('note').textContent");
  assert.equal(await run("return $('count').textContent"),'10 / 10');
  // จำลองปลายทางคัดลอกในหน้าทดสอบเท่านั้น ไม่เปลี่ยนคลิปบอร์ดของผู้ใช้
  const summary=await run("let copied='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{copied=s}}});await $('copy').onclick();return copied;");
  assert.ok(keys.every(k=>summary.includes('ไทย long '+k)));
  assert.equal(summary.split('\n').length,11);
  // เบราว์เซอร์ยอมเริ่มเสียงเมื่อมีการกดจริงเท่านั้น
  const pt=await run("const r=$('audio').getBoundingClientRect();return {x:r.x+22,y:r.y+22};");
  for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount:1});
  await waitFor("$('audio').getAttribute('aria-pressed')==='true'");
  assert.equal(await run("return $('audio').getAttribute('aria-pressed')"),'true');
  await press('slow');await sleep(450);
  assert.ok(await run("return $('slow').getAttribute('aria-pressed')==='true'&&window.__fx.time<1"));
  await press('slow');await press('audio');
  await press('flashduel');await waitFor("!$('note').textContent");
  await press('manual');await waitFor("!$('note').textContent&&!$('action').disabled");
  await press('action');await waitFor("$('caption').textContent.includes('เร็วไป')");
  await run("$('bot').value='0'");await press('manual');
  const score=await run("const until=Date.now()+11000;while(Date.now()<until&&!$('caption').textContent.includes('ชักดาบ'))await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>setTimeout(r,170));$('action').click();await new Promise(r=>setTimeout(r,650));return $('caption').textContent;");
  console.log('duel',score);assert.match(score,/ชนะ/);
  await press('furnace');await waitFor("!$('note').textContent");
  await press('manual');await waitFor("window.__fx.time>3.8&&!$('action').disabled");
  await press('action');await waitFor("$('caption').textContent.includes('ไหม้')");
  console.log('furnace',await run("return $('caption').textContent"));
  await press('manual');await waitFor("$('caption').textContent.includes('เตาแตก')");
  await press('hit');await waitFor("!$('note').textContent");
  await run('window.__fx.seek(5.82)');
  for(const [width,height] of [[1366,850],[375,812],[320,758],[768,1024]]){
    await page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<800});
    await page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:width===375?'light':'dark'}]});
    await sleep(180);
    await page.shot(join(output,'layout-'+width+'.jpg'));
    const metrics=await run("const ids=['play','yes','no','prev','next','audio','copy'];return {overflow:document.body.scrollWidth-innerWidth,bad:ids.filter(id=>{const el=$(id),r=el.getBoundingClientRect();return r.height<44||r.width<44||[[r.x+2,r.y+22],[r.x+r.width/2,r.y+2],[r.x+22,r.y+22]].some(([x,y])=>y<innerHeight&&!el.contains(document.elementFromPoint(x,y)))})}");
    const visible=await run("const r=$('furnace').getBoundingClientRect();return r.x>=0&&r.right<=innerWidth");
    assert.ok(visible,'รายการท่าที่เลือกต้องอยู่ในจอ');
    console.log(width,metrics);
    assert.ok(metrics.overflow<=0&&metrics.bad.length===0);
  }
  console.log('storage, summary, transport, duel, heat, layout OK');
}finally{
  await page.close();
  console.log('browser errors/warnings',page.logs);
  if(page.logs.length)process.exitCode=1;
}
