// ผังส่วนที่มองเห็นชัดจากชั้นบน วัดระยะบนแนวสุขุมวิทก่อนหมุนเข้าหาลานเดิม
import { DISTRICT_YAW, LANDMARKS, STATION, STREET, SUKHUMVIT } from './roof-district.js';
import { ROOF } from './roof-land.js';

const SILVER = 0xadbbc3, STONE = 0xe7e3d8, DARK = 0x263641, GOLD = 0xd3a057;
const PI = Math.PI;

export function landmarks(wall) {
  const solids = [], lights = [], boards = [], poles = [], crowns = [];
  const box = (x,y,z,w,h,d,color,ry=0,light=false) => {
    (light ? lights : solids).push({x,y:STREET+y,z,w,h,d,color,ry});
  };
  const sign = (x,y,z,w,h,ry,title,sub='',bg='#142637',ink='#fffcf0') => {
    boards.push({x,y:STREET+y,z,w,h,ry,title,sub,bg,ink});
  };
  const pin = (x,y,z,r,h,color) => poles.push({x,y:STREET+y,z,w:r,h,d:r,color});
  const edge = (a,b,y,h,d,color,lit=false) => {
    const x = b[0]-a[0], z = b[1]-a[1];
    box((a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(x,z)+0.07,h,d,color,-Math.atan2(z,x),lit);
  };
  const block = (x,z,base,top,w,d,color,kind=0,floor=3.5,ry=0) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const corners = [[-w,d],[w,d],[w,-d],[-w,-d]].map(([u,v]) => [x+(u*c+v*s)/2,z+(v*c-u*s)/2]);
    corners.forEach((p,i) => wall(p,corners[(i+1)%4],base,top,top,color,kind,floor));
    box(x,top-0.28,z,w+0.12,0.56,d+0.12,SILVER,ry);
  };
  const mast = (x,z,top,h) => {
    pin(x,top-h/2,z,0.24,h,0xaab5ab);
    box(x,top,z,0.55,0.55,0.55,0xff3725,0,true);
  };

  const garden = (x,y,z,size,seed) => {
    const height = size*(.75+.30*Math.sin(seed*7.91));
    pin(x,y+height*.64,z,.075*size,height*1.28,0x544135);
    crowns.push({x,y:STREET+y+height,z,w:size,h:height,d:size*.89,ry:seed*3.782});
  };

  // บังแดดเป็นชิ้นจริงเพื่อให้แนวสันกับเงาใต้บานแยกจากกระจกเมื่อมองเฉียง
  function sheratonFins(x,z,top) {
    const a = -.53, c = Math.cos(a), s = Math.sin(a);
    const detail = (u,v,y,w,h,d,color) => box(x+c*u+s*v,y,z-s*u+c*v,w,h,d,color,a);
    for (const side of [-1,1]) {
      for (let i=0;i<=24;i++) {
        const y = 26+i*3.6;
        detail(0,side*29.63,y,30.75,.31,.71,0xc3af90);
        detail(0,side*29.59,y-.26,30.55,.2,.38,0x645a51);
        detail(side*15.14,0,y,.72,.31,59.48,0xcbbaa0);
        detail(side*15.11,0,y-.26,.39,.21,59.22,0x6e6257);
      }
      for (let i=0;i<=8;i++) detail(-14.6+i*3.55,side*29.58,70,.23,88,.37,0xdcc8a5);
      for (let i=0;i<=16;i++) detail(side*15.08,-29.1+i*3.55,70,.34,88,.26,0xdbcca9);
      for (let k=0;k<6;k++) {
        detail(0,side*29.61,top-5.2+k*.57,30.4,.185,.42,0x80735d);
        detail(side*15.09,0,top-5.2+k*.57,.44,.185,59.3,0x80735d);
      }
    }
  }

  function mallGarden() {
    // ทางเดินชั้นสระกับแนวรั้วโปร่งเปิดให้เห็นสวนเมื่อมองลงจากลาน
    box(171,49.86,-78,114,.1,4.4,0xbdac91);
    box(118,49.86,-128,5,.1,104,0xa89479);
    box(172,49.86,-104,110,.1,1.9,0xa5957e);
    for (let i=0;i<16;i++) {
      const z = -78-i*6.3;
      box(113.2,50.14,z,3.2,.59,5.95,0x536640);
      garden(113.22,50.45,z,1.72+(i%3)*.27,i);
    }
    for (let i=0;i<19;i++) {
      const x=116+i*6;
      garden(x,49.87,-73.7,1.45+.61*Math.sin(i*8.7),i+3);
      box(x,50.42,-72.5,.1,1.3,.1,SILVER);
      box(x,50.42,-72.5,6.04,.08,.08,SILVER);
      box(x,51,-72.5,6.04,.08,.08,SILVER);
    }
    for (let i=0;i<15;i++) {
      const x = 125+i%5*6, z = -84-Math.floor(i/5)*6;
      garden(x,49.87,z,2.+.84*Math.cos(i*2.73),i+30);
    }
    for (let i=0;i<7;i++) {
      box(166.7+i*8.3,50.23,-88.8,.12,.05,11.65,0xc8f5f3);
    }
    for (const z of [-97,-82]) {
      box(194,50.13,z,57,.18,.32,STONE);
    }
    for (const s of [-1,1]) box(194+s*28,50.1,-89.45,.28,.14,14.8,STONE);
    for (let i=0;i<6;i++) {
      const x = 180+i*7;
      box(x,50.97,-109,5.8,2.15,4,0x97a3a5);
      for (let j=0;j<2;j++) {
        pin(x-1.35+2.7*j,52.2,-109,1.13,.25,0x23323d);
        pin(x-1.35+2.7*j,52.36,-109,.34,.16,0x9aa3a1);
      }
    }
  }

  function concourse() {
    // รอยแบ่งโมดูลผิวอลูมิเนียม ครีบหน้าโถงกระจก และกันสาดชั้นทางเชื่อม
    for (let j=0;j<18;j++) {
      const z=-72.-j*6.45;
      for (const x of [107.58,108.14]) box(x,22.7,z,.19,30,.29,SILVER);
      box(107.4,47.12,z,.24,2.7,.38,DARK);
      box(106.8,9.2,z,3.5,.29,6.48,0x84949c);
    }
    for (const y of [7.94,10.2,22.91,31.5,34.4,45.24,47.7]) {
      box(107.97,y,-127,.44,.23,110,0x566570);
      box(107.72,y+.15,-127,.32,.13,110,0xdde2e1);
    }
    for (const y of [10.,24.]) box(107.04,y,-93,.55,.38,30.6,DARK);
    for (const z of [-108.1,-77.9]) box(107.04,17,z,.55,14.45,.41,DARK);
    for (let k=0;k<7;k++) {
      const x=125+k*13;
      box(x,11.8,-67.7,.45,22,1.9,0xb4b9bb);
      box(x,25,-67.7,.28,4,1.4,GOLD);
    }
  }

  // ตึกใต้ลาน: ใช้ขนาดกับทิศของลานเอง ไม่ใช่แนวถนน มุมลานจึงไม่ยื่นพ้นผนัง
  function homeTower(top) {
    const base = 18, rim = 0.3, ry = -DISTRICT_YAW; // rim = ฐานปูนของลานกว้างกว่าแนวขอบข้างละเท่านี้ (buildRoofFloor)
    const c = Math.cos(ry), s = Math.sin(ry);
    const w = ROOF.x1-ROOF.x0+rim*2, d = ROOF.z1-ROOF.z0+rim*2;
    const cx = (ROOF.x0+ROOF.x1)/2, cz = (ROOF.z0+ROOF.z1)/2;
    const local = (u,v) => [(cx+u)*c+(cz+v)*s, (cz+v)*c-(cx+u)*s];
    const part = (u,v,y,pw,ph,pd,color) => { const [x,z] = local(u,v); box(x,y,z,pw,ph,pd,color,ry); };
    const [x,z] = local(0,0), tall = top-base, mid = base+tall/2;
    block(x,z,base,top,w,d,0x2784b1,0,3.55,ry);
    for (const side of [-1,1]) {
      for (let i=1; i<13; i++) part(-w/2+i*w/13,side*(d/2+.03),mid,.09,tall,.15,DARK);
      for (let i=1; i<10; i++) part(side*(w/2+.03),-d/2+i*d/10,mid,.15,tall,.09,DARK);
    }
    part(0,0,base+.3,w+.5,.6,d+.5,SILVER);
  }

  function timesSquare() {
    const {h} = LANDMARKS.times;
    block(0,3,0,18,65,61,0x678294,0,4.5);
    box(0,16.5,-27.6,65.4,4,0.75,SILVER);
    box(0,8.8,-27.85,65.2,0.58,0.9,DARK);
    // กระจกสีชาอมชมพูที่สะท้อนโรงแรมฝั่งตรงข้าม
    wall([32.5,-28],[-32.5,-28],9.1,14.55,14.55,0xce7c88,1,1.82);
    for (const y of [8.7,9.03,14.5,14.62,18.43,18.62]) {
      box(0,y,-28.13,65.45,.095,.32,y<14.6 ? 0x131a24 : 0x667c8d);
    }
    for (let i=0;i<=25;i++) {
      const x = 32.5-i*2.6;
      box(x,11.8,-28.043,.049,5.4,.096,0x131923);
      box(x,16.54,-27.985,.019,3.83,.042,0x5b6f81);
    }
    for (const y of [10.92,12.74]) box(0,y,-28.05,65.2,.041,.1,0x1e2330);
    for (const x of [-9,-3,5,11]) {
      box(x,18.97,-28.4,0.09,0.68,0.13,0x2b343d);
      box(x,19.15,-28.5,.48,.23,.29,DARK);
      box(x,19.12,-28.67,.37,.12,.045,0xfff4cd,0,true);
      box(x,18.91,-28.31,.26,.39,.19,0x68757e);
    }
    homeTower(h-0.36);
    for (const x of [-29,-22,-15,-8,-1,6,13,20,27]) box(x,4,-28.1,0.56,8,0.56,STONE);
    box(0,7.7,-29,63,0.28,3.5,SILVER);
  }

  function westin() {
    const {x,z,h} = LANDMARKS.westin;
    // ฐาน Robinson และสวนชั้นสระว่ายน้ำ
    block(x,z,0,24,68,80,0x49535e,3,4,0.4);
    box(x,24.2,z,66,0.6,78,0x647754,0.4);
    box(x-18,24.65,z-12,12,0.25,30,0x32a4af,0.4);
    sign(57,19,-78.8,27,4,0.4,'ROBINSON','','#166247');
    // ปีกโรงแรมเป็นส่วนโค้ง วงแหวนสีขาวคั่นแถบกระจกทุกชั้น
    const arc = (a,r) => [x+Math.cos(a)*r-52,z+Math.sin(a)*r+24];
    for (let i=0; i<15; i++) {
      const a = -1.05+i*0.075, b = a+0.075;
      const p = arc(a,70), q = arc(b,70), u = arc(a,48), v = arc(b,48);
      wall(q,p,24,h,h,0x395566,3,3.55);
      wall(u,v,24,h,h,0x466676,3,3.55);
      if (i===0) wall(p,u,24,h,h,0xaac4ca,3);
      if (i===14) wall(v,q,24,h,h,0xaac4ca,3);
      edge(arc(a,59),arc(b,59),h-0.16,0.35,22.2,0x677479);
      edge(p,q,h,1.1,0.7,STONE);
      for (let y=27; y<h; y+=3.55) edge(p,q,y,0.4,0.95,STONE);
    }
    for (let i=0;i<12;i++) {
      const a = -1.02+i*.086;
      const [px,pz] = arc(a,51);
      pin(px,h+.78,pz,.051,1.48,SILVER);
      edge(arc(a,51),arc(a+.086,51),h+1.38,.074,.095,SILVER);
    }
    for (let i=0; i<5; i++) {
      const [px,pz] = arc(-.25-i*.115,59);
      box(px,h+1.1,pz,8.4,2.1,5.1,0x748186,.25+i*.115);
      for (const j of [-1,1]) {
        pin(px+j*1.74,h+2.18,pz,1.31,.24,0x18262d);
        pin(px+j*1.74,h+2.34,pz,.55,.17,0x6d7779);
      }
    }
    box(x-1,h+0.55,z,11,1.2,29,0x737e84,0.45);
    for (let i=0; i<5; i++) pin(x-2+i*1.8,h+1.7,z+6,0.74,1.2,SILVER);
    sign(x+11,h+2.7,z+30.4,18,4,0.09,'WESTIN','','#233038');
    box(x+11,h+2.6,z+30.1,18.2,5,0.5,DARK,0.09);
    mast(x-1,z,h+10,8.9);
  }

  function sheraton() {
    const {x,z,h} = LANDMARKS.sheraton;
    block(x,z,0,26,54,87,0x63554f,3,3.7);
    sheratonFins(x,z,h);
    block(x,z,26,h-6,30,59,0x413c38,2,3.6,-0.53);
    box(x,h-4,z,30,4,59,0xe1c99e,-0.53);
    box(x,h-1,z,20,2,28,0xbda882,-0.53);
    for (const s of [-1,1]) box(x+s*10.6,71,z-s*25,9,91,7,0xe4cea5,-0.53);
    // โถงทรงกลมหลังคาดินเผาหน้าโรงแรมและสวนสระน้ำ
    pin(58,13,-15,13,26,0xe1c9a3);
    for (let i=0; i<36; i++) {
      const a = PI*2*i/36;
      const point = angle => [58+13.18*Math.sin(angle),-15+13.18*Math.cos(angle)];
      wall(point(a),point(a+PI/18),6,23.5,23.5,0x486876,0,4);
      box(58+13.22*Math.sin(a),15,-15+13.22*Math.cos(a),.09,17.6,.23,0x313c44,a);
      if (i%3===0) box(58+13.25*Math.sin(a),15,-15+13.25*Math.cos(a),0.34,18,0.46,GOLD,a,true);
    }
    for (const y of [6,10,14,18,22,25]) pin(58,y,-15,13.42,0.45,STONE);
    for (let i=0;i<6;i++) pin(58,24.05+i*.28,-15,13.26,.13,0x656667);
    for (let i=0;i<5;i++) pin(58,26.18+i*.22,-15,13.68,.057,0x7c4836);
    for (let i=0;i<9;i++) garden(40+i*4.7,26.82,-7,1.72+.43*Math.sin(i),i+50);
    pin(58,26.6,-15,13.6,1.2,0xb56043);
    pin(58,27.5,-15,10,1,0xbf7654);
    box(x,26.4,z-20,47,0.65,30,0x435c35);
    box(x+6,26.85,z-19,19,0.28,9,0x43a5aa);
    box(48,h-4,0,19,4,0.5,0x7e664d,-0.53);
    sign(48.18,h-4,-0.3,18,3.8,-0.53+PI,'Sheraton','','#7e664d');
    mast(x+4,z,h+8,8);
  }

  function terminal() {
    const {x,z,h} = LANDMARKS.terminal;
    // ศูนย์การค้าถอยจากซอย 19 หน้าห้างตัดโค้ง มีดาดฟ้าสวนและสระเหนือฐานห้าง
    block(171,-127,0,49,120,112,0x4e7185,0,5.4);
    // แผงอลูมิเนียมทรงโค้งและช่องแสงแนวตั้งเหนือทางเข้า
    for (let j=0;j<17;j++) {
      const z = -74.8-j*6.54;
      const panelX = 110.6-Math.sin(j*0.196)*1.35;
      const opening = j>=7 && j<=10;
      if (!opening) box(panelX,28,z,2.1,40,6.42,j%2 ? 0xc2c4bf : 0xd0d1cd);
      box(panelX-1.2,23,z-3.24,0.22,32,0.32,opening ? GOLD : SILVER,0,opening);
    }
    for (const y of [10,17,24,31]) box(107.8,y,-99,0.28,0.34,46,SILVER);
    box(108.1,17,-93,0.44,19,32,0x32415a);
    sign(106.94,17,-93,30,14,-PI/2,'BANGKOK','สุขุมวิท 19','#1b5274');
    box(108.1,48.8,-127,0.65,0.42,111,0xffebbb,0,true);
    box(171,49.4,-127,118,0.8,110,0x4b6440);
    for (let j=0;j<4;j++) {
      box(145,49.88,-95+j*2.55,22,.12,1.45,0x998672);
      for (const x of [134,156]) box(x,50.39,-95+j*2.55,.22,.93,.23,DARK);
    }
    for (let i=0;i<7;i++) {
      box(146+i*1.26,52.98,-91.2,.57,.15,8.8,0x857864);
      if(i%3===0) for(const z of [-95,-87.4]) box(146+i*1.26,51.38,z,.18,3.2,.2,DARK);
    }
    box(194,50,-89,53,0.32,12,0x42a5bd);
    box(126,50,-162,19,0.3,33,0x38765f);
    for (let i=0; i<=5; i++) box(116.6,50.2,-178+i*6,18,0.1,0.2,STONE);
    // ขอบสระ ทางเดิน และแถวเก้าอี้บนสวนชั้นฟ้าซึ่งเห็นเต็มแผ่นจากอีกฝั่ง
    box(194,49.9,-89,56,0.32,15,STONE);
    for (let i=0; i<10; i++) {
      box(172+i*5,50,-79,2.1,0.45,4.2,STONE);
      box(172+i*5,50.6,-79.8,2.1,0.95,0.5,STONE);
    }
    mallGarden();
    concourse();
    const front = (u) => [171+60*u, -66.4-6.2*u*u];
    for (let i=0; i<20; i++) {
      const p = front(i/10-1), q = front((i+1)/10-1);
      wall(p,q,0,29,29,0x466579,0,4.1);
      edge(p,q,38.5,20,1.2,STONE);
      for (const y of [29.42,32.9,45.32,47.85]) edge(p,q,y,.19,1.54,0x6c7981);
      box(p[0],18,p[1]+.24,.19,21,.54,SILVER);
      box(p[0],38.5,p[1]+.49,.15,19,.21,0x818987);
      edge(p,q,48.6,0.45,1.42,0xffe6a4,true);
      edge(p,q,48,0.2,11,0x768463);
      for (const y of [8,15,22,28]) edge(p,q,y,0.68,1.1,0xbab6a7);
    }
    sign(161,40,-64.9,55,9,-0.045,'TERMINAL 21','','#333b44');
    sign(107.18,40,-111,54,9,-PI/2,'TERMINAL 21','','#373f4b');
    sign(145,19,-66.1,22,14,-0.085,'BANGKOK','ASOK','#0f607b');
    // สามปีกกางจากแกนกลาง ยอดกระจกไล่สูงขึ้นปลายปีก มีคิ้วทองและเสากลาง
    for (let wing=0; wing<3; wing++) {
      const a = 1.36 + wing*PI*2/3;
      const at = (r,t) => [x+Math.cos(a)*r-Math.sin(a)*t,z+Math.sin(a)*r+Math.cos(a)*t];
      const tip = h-17, base = h-32;
      for (const side of [-1,1]) {
        const p = at(1,side*10), q = at(39,side*8);
        wall(p,q,49,base,tip,0x178594,4,4.02);
        const top = at(39,side*8);
        box(top[0],(tip+49)/2,top[1],0.9,tip-49,0.9,GOLD);
        for (let y=53; y<base; y+=4.02) {
          edge(p,q,y,.26,.69,0xc2a777);
          edge(p,q,y-.235,.16,.60,0x2c4149);
        }
        for (let j=1;j<12;j++) {
          const t = j/12, hi = base+(tip-base)*t;
          const [px,pz] = at(1+38*t,side*(10.14-2*t));
          box(px,(hi+49)*.5,pz,.19,hi-49,.29,j%3===0 ? 0xc4ab78 : 0x495d65,-a);
          const next = at(1+38*(t+.083),side*(10-2*t));
          edge([px,pz],next,hi+.38,1.08,.63,0x92a1a5);
        }
      }
      const p = at(39,-8), q = at(39,8);
      wall(p,q,49,tip,tip,0x247081,0,4);
      edge(p,q,tip,0.54,0.8,GOLD);
      for (const u of [-5,0,5]) {
        const [px,pz] = at(39.2,u);
        box(px,(49+tip)/2,pz,0.54,tip-49,0.54,SILVER);
      }
      for (let i=0; i<10; i++) {
        const [px,pz] = at(2+i*3.8,0);
        box(px,base-1.6+i*1.5,pz,3.85,2.3,19-i*0.36,0x607f89,-a);
      }
    }
    pin(x,h-34,z,10,25,0xba8647);
    for (const [width,top] of [[23,h-20],[18,h-16],[12,h-12],[6,h-9]]) {
      box(x,top-10,z,width,20,width,0x846746);
      for (let i=1; i<width; i+=1.3) {
        box(x-width/2+i,top-2.5,z+width/2,.32,4.85,.34,0xc99c54);
        box(x-width/2,top-2.5,z-width/2+i,.33,4.85,.32,0xc99c54);
      }
      for (const s of [-1,1]) box(x+s*width/2,top-9,z+width/2,0.56,18,0.56,0xffc965,0,true);
      box(x,top-0.3,z,width+0.4,0.6,width+0.4,0xffbc55,0,true);
    }
    mast(x,z,h,9);
  }

  function surroundings() {
    const {ashton,interchange,exchange,sofitel,hilton} = LANDMARKS;
    block(ashton.x,ashton.z,0,ashton.h,53,23,0x263849,0,3.32,0.88);
    for (let i=0;i<=12;i++) {
      const u = i*4.08-24.5;
      const x = ashton.x+u*Math.cos(.88)+11.63*Math.sin(.88);
      const z = ashton.z-u*Math.sin(.88)+11.63*Math.cos(.88);
      box(x,96,z,.41,192,.69,0x65737a,.88);
    }
    for (let i=0;i<29;i++) box(ashton.x,3+i*6.57,ashton.z,53.44,.31,23.54,0x70818b,.88);
    block(95,-251,0,181,53,21,0x354557,0,3.32,0.88);
    for (const x of [88,119]) box(x,96,-260,3,192,16,0x24303c,0.88);
    const {x,z,h} = interchange;
    block(x,z,0,31,82,71,0x616878,0,4,0.66);
    block(x,z,31,h-8,90,31,0x557884,0,3.8,0.66);
    box(x,h-4,z,91,8,31,SILVER,0.66);
    sign(343,148,-85,22,5,-0.92,'INTERCHANGE 21');
    block(exchange.x,exchange.z,0,33,68,62,0x345476);
    block(exchange.x,exchange.z,33,exchange.h,48,41,0x335965,0,3.64,0.45);
    for (const n of [-1,1]) box(395+n*15,99,21+n*10,6,155,20,0x426472,0.45);
    block(sofitel.x,sofitel.z,0,sofitel.h,40,54,0x486076,2,3.7);
    sign(-187,129,-70.8,22,4,0,'SOFITEL');
    block(hilton.x,hilton.z,0,hilton.h,52,35,0x628c94,0,3.5,0.56);
    // สุขุมวิทพลาซ่าฝั่งเดียวกับเรา ร้านเรียงรอบลานเปิด
    for (const x of [-135,-92]) block(x,0,0,18,19,56,0x6f777d,3,4.5);
    block(-113,34,0,18,63,14,0x747683,3,4.5);
    sign(-114,17,-28.5,26,4.8,PI,'KOREA TOWN','สุขุมวิท พลาซ่า','#452c2b');
    box(-114,14.4,-28.4,26,0.6,1.5,SILVER);
    for (const x of [-126,-102]) box(x,7.2,-28.4,0.5,14.4,0.6,SILVER);
    // เครื่องหมายสถานีติดด้านข้างหลังคาทั้งสองทาง
    for (const s of [-1,1]) {
      sign(STATION-33,18.6,SUKHUMVIT+s*9.6,16,3,s===1 ? 0 : PI,'E4   อโศก','ASOK','#153468');
    }
  }

  timesSquare();
  westin();
  sheraton();
  terminal();
  surroundings();
  return { solids, lights, boards, poles, crowns };
}
