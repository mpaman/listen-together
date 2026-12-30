// เวลาบนแถบเลื่อนและในสมุดเอฟเฟกต์มาจากบทเดียวกัน หน่วยวินาที
const jobs = {
  sword: ['นักดาบ', 'void'], dagger: ['นักฆ่า', 'blood'], hammer: ['คนเถื่อน', 'magma'],
  bow: ['นักธนู', 'gale'], staff: ['จอมเวท', 'gold'],
};
function move(cls, name, line, counter, duration, span, beats, options = {}) {
  const [job, tint] = jobs[cls];
  return { cls, job, tint, name, line, counter, duration, span, beats, ...options };
}
export const catalog = {
  riftgate: move('sword','ประตูคมดาบ','ฟันใส่ประตู คมโผล่อีกฝั่ง','ฟันสวนเข้าช่องไกล คมย้อนกลับหาคนเปิด',4.65,10,
    [[.06,'กรีด A'],[.18,'กรีด B'],[.54,'ถ่างช่อง'],[1.09,'คมเข้าประตู'],[1.39,'ทะลุ'],[2.62,'คลื่นดาบ'],[3.94,'หุบแตก']],{ still:1.4 }),
  flashduel: move('sword','ดวลชั่วพริบตา','รอประกายที่ฝัก แล้วชักดาบก่อนบอท','คู่ชักเร็วกว่า พุ่งผ่านแล้วฟันสวน 14',4.85,8.8,
    [[.55,'ท้าดวล'],[1.31,'จันทร์ขึ้น'],[2.12,'นิ่งรอ'],[2.73,'ประกาย'],[3.06,'ชักผ่าน'],[3.35,'เส้นตัด'],[3.96,'หญ้าขาด']],{ult:true,still:3.35,action:'ชักดาบ'}),
  bloodtrail: move('dagger','ตามรอยเลือด','ยิ่งหนีไกล ยิ่งทิ้งรอยให้ตามแทง','หยุดหลังสองก้าว ยกการ์ดรับมีดปิดท้าย',4.4,10.4,
    [[.18,'แทงเปิด'],[1.27,'ทิ้งรอย'],[2.68,'เรืองไล่'],[3.03,'พุ่งตาม'],[3.17,'หยุดคม'],[3.28,'แทงปิด'],[3.67,'เลือดตก']],{still:3.05}),
  blooddoll: move('dagger','ตุ๊กตาเลือดสาป','แทงหุ่นส่งแผล เตะหุ่นลากตัวจริง','แตะหุ่นค้างครึ่งวินาที ทำลายคำสาปให้คนใช้มึน',7.1,9.8,
    [[.53,'เล็งเข็ม'],[.91,'ปัก'],[1.21,'ถักเลือด'],[1.86,'เปิดม่าน'],[2.56,'แทงหุ่น'],[3.48,'กระชาก'],[4.83,'เตะกลับ'],[6.51,'ตัดด้าย']],{ult:true,still:2.22}),
  seesaw: move('hammer','กระดานหกศิลา','ทุบปลายใกล้ ดีดคู่ลอยเข้าหาค้อน','คู่ดิ่งใส่ปลายไกลก่อน ดีดคนใช้กลับไปหาเขา',5.32,9.1,
    [[.39,'ทุบ'],[.62,'ปริ'],[1.09,'ยกแผ่น'],[1.64,'เตือน'],[1.79,'ปลายจม'],[1.96,'ดีด'],[2.34,'ค้อนกลางอากาศ'],[4.58,'ร่วง']],{tint:'slate',still:2.06}),
  furnace: move('hammer','เตาหลอมใกล้แตก','ปล่อยที่แรงดัน 80–99 ก่อนเตาแตกที่ 100','คู่เร่งแรงดันด้วยการตี ปล่อยไม่ทันเจ็บเอง 18',8.8,10.8,
    [[.32,'กลืนลาวา'],[2.33,'ขึ้นเอว'],[4.77,'เดือด'],[5.51,'ดูดเข้าอก'],[5.82,'โดม'],[6.01,'เปลวแตก'],[6.74,'หยดดับ']],{ult:true,still:5.84,action:'ปล่อยเตา'}),
  stillair: move('bow','ศรค้างฟ้า','วางศร 5 มุม แล้วหันเข้าจุดเดียว','สไลด์ด้านข้างตอนหัวศรหัน หลุดแนวทั้งห้า',4.5,10.3,
    [[.23,'หยุดลม'],[.64,'ดอกแรก'],[2.41,'ครบห้า'],[2.82,'หันพร้อมกัน'],[3.13,'ปล่อยไล่'],[3.34,'ตัดกัน'],[3.73,'ลมตาม']],{still:3.23}),
  windstag: move('bow','ขี่กวางพายุ','ขี่แล้วยิงกลับหลัง ตีลังกาลงส่งกวางพุ่ง','ตีด้านข้าง 3 ครั้ง เขาหักทีละกิ่งจนตกกวาง',7.46,12.7,
    [[.36,'ผิวปาก'],[.81,'คว้าเขา'],[1.42,'ขวิด'],[2.53,'ยิงกลับหลัง'],[4.32,'โค้งกลับ'],[5.88,'ตีลังกา'],[6.22,'พุ่งตรง'],[6.61,'เกล็ดลม']],{ult:true,still:1.52}),
  timedebt: move('staff','หนี้เวลา','พักดาเมจ 3 วิ ยิงโดนโอนหนี้ได้ครั้งละ 6','หลบลูกไฟทุกลูก หนี้ทั้งก้อนกลับเข้าคนใช้',8.25,8.5,
    [[.27,'หน้าปัด'],[.86,'เก็บแผล'],[2.94,'หกเข็ม'],[3.39,'เริ่มเดิน'],[3.94,'ย้อนเข็ม'],[5.14,'จ่ายคืน'],[7.1,'เข็มท้าย']],{still:3.93}),
  timeloop: move('staff','วงเวลาซ้อน','อัด 3 วิ เล่นพร้อมอดีต แล้วระเบิดที่จุดเริ่ม','ฟันร่างอดีตสองที วงแตก คนใช้มึน',10.85,10.3,
    [[.45,'ไขลาน'],[2.36,'บันทึก'],[3.44,'เตือนวาร์ป'],[4.93,'หนึ่งอดีต'],[8.32,'สองอดีต'],[9.45,'ซ้อนร่าง'],[9.66,'เสาแสง'],[9.87,'ระเบิด']],{ult:true,still:8.32}),
};
export const keys = Object.keys(catalog);
export const botRange = [[420,600],[300,450],[230,330]];
export function verdict(ms, bot) {
  if (ms < 120) return 'early';
  if (ms > 700) return bot > 700 ? 'tie' : 'lose';
  if (bot > 700) return 'win';
  return Math.abs(ms - bot) <= 60 ? 'tie' : ms < bot ? 'win' : 'lose';
}
export const chargeHits = [[1.3,10],[2.25,12],[3.56,10]];
export const heatAt = (t, counter) => Math.min(100,20+9*Math.max(0,t-.5)+
  chargeHits.reduce((n,[at,points])=> n+(t>=at?points:0),0)+(counter&&t>=4.26?12:0));
export function furnacePlan(counter, release, live) {
  const limit = counter ? 4.5 : .5+48/9;
  const stop = Math.max(.5,Math.min(release ?? (live || counter ? limit : 5.24),limit));
  const broken = stop >= limit, heat = broken ? 100 : Math.floor(heatAt(stop,counter));
  const impact = stop + (broken ? 0 : .4);
  return { stop, impact, heat, broken, radius:broken?2.5:2+2.2*(heat-20)/79,
    damage:broken?14:Math.round(12+28*(heat-20)/79),duration:impact+(heat>=80&&!broken?3.18:1.85) };
}
export function demo(key,counter=false,live=false,level=1) {
  const meta=catalog[key];
  const run={key,counter,live,meta,duration:meta.duration};
  if(key==='furnace') Object.assign(run,furnacePlan(counter,null,live));
  if(key==='flashduel'){
    const [lo,hi]=botRange[level];
    const signal=live?2.3+Math.random()*1.1:2.7;
    const bot=live?Math.round(lo+Math.random()*(hi-lo)):counter?255:440;
    Object.assign(run,{signal,bot,ms:live?null:counter?415:280,result:live?null:counter?'lose':'win',
      strike:signal+(live?bot/1000:counter?.255:.28),duration:signal+2.15});
  }
  if(counter && !live) run.duration=({timeloop:6.2,blooddoll:3.96,windstag:5.12})[key]??run.duration;
  return run;
}
