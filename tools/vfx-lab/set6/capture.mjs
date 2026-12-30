// ใช้ Chrome ชั่วคราวของแล็บเดิม เก็บภาพในโฟลเดอร์ที่ผู้ทดสอบระบุ
import { openPage } from '../cdp.mjs';
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [dir,mode='full',subset]=process.argv.slice(2);
await mkdir(dir,{recursive:true});
const page=await openPage('http://127.0.0.1:3196/lab/set6/inspect.html');
try{
  const ready=await page.ready();
  if(ready!==true)throw Error('โหลดไม่สำเร็จ '+ready);
  const keys=subset?.split(',')??await page.run('return window.sheets.keys');
  const quick=mode==='quick',gear=mode==='gear'||mode==='wardrobe';
  const rounds=mode==='full'?['stone','snow','counter']:gear?[1.83,2.46]:[mode];
  const pages=[{}];
  if(gear){
    const count=await page.run('return window.sheets.count');
    pages.length=0;
    for(const sex of [0,1]){
      if(mode==='gear')pages.push({sex});
      else for(let first=0;first<count;first+=8)pages.push({sex,first});
    }
  }
  for(const theme of rounds)for(const key of keys)for(const outfit of pages){
    const job={...outfit,key,counter:theme==='counter',theme:theme==='snow'?'snow':'stone',w:gear?316:quick?376:314,h:gear?193:quick?218:186,quick,gear,at:theme};
    const {url,stats}=await page.run('return await window.sheets.sheet('+JSON.stringify(job)+')');
    const suffix=gear?'-'+outfit.sex+'-'+(outfit.first??'arena'):'';
    await writeFile(join(dir,key+'-'+theme+suffix+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
    console.log(key,theme,stats.length,'frames, calls',Math.min(...stats.map(s=>s[1])),Math.max(...stats.map(s=>s[1])));
  }
}finally{
  await page.close();
  if(page.logs.length){console.log(page.logs.slice(0,8));process.exitCode=1;}
}
