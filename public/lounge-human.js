import { CLASS_WEAPONS, forge } from './lounge-arsenal.js';
import { costumeMaterial, surfaceFor } from './lounge-fabric.js';
import * as T from 'three';
import { GEAR_COLOR_KEYS } from './gear-slots.js';
import { BODY_COLORS } from './lounge-avatar.js';

const V = T.Vector3;
const tau = Math.PI * 2;
const gold = 0xe5aa50, steel = 0xb3bbc8, ink = 0x211928, hide = 0x673829, skin = 0xf2ac79;
const palettes = [
  [0x313952, gold, 0x922338, 0x525f7a],
  [0x643324, 0xca8744, 0xa44027, 0x9a5b39],
  [0x4a1a4f, gold, 0x741e60, 0x803e98],
  [0x39573b, 0xca9148, 0x606a29, 0x758149],
  [0x211e2c, steel, 0x522c72, 0x524865],
];
const cache = new Map();
// รวมชิ้นประดับตามกระดูกในท่ากางแขน ให้ทุกคนใช้ข้อมูลจุดยอดร่วมกันได้
function workshop(slot,id) {
  const bins = new Map();
  let bin;
  function joint(name) {
    if (!bins.has(name)) bins.set(name, { p: [], c: [], i: [], n: [], finish: [] });
    bin = bins.get(name);
  }
  function add(g, color) {
    const col = new T.Color(color);
    const spec=surfaceFor(slot,id,color);
    const start = bin.p.length / 3;
    const {position,normal} = g.attributes;
    for (let i=0; i<position.count; i++) {
      bin.p.push(position.getX(i),position.getY(i),position.getZ(i));
      bin.n.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      bin.c.push(col.r,col.g,col.b);
      bin.finish.push(...spec);
    }
    if(g.index) {
      for(const index of g.index.array) bin.i.push(start+index);
    } else {
      for(let i=0;i<position.count;i++) bin.i.push(start+i);
    }
    g.dispose();
  }
  function oval(c,x,y,z,w,h,d,tilt=0,yaw=0) {
    add(new T.SphereGeometry(1,w>.29?28:12,w>.29?18:9).scale(w,h,d).rotateZ(tilt).rotateY(yaw).translate(x,y,z),c);
  }
  function line(c,r,...points) {
    const path = new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    add(new T.TubeGeometry(path,points.length*3,r,7),c);
  }
  function lock(c,r,...points) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    const g=new T.TubeGeometry(curve,12,r,9);
    const a=g.attributes.position,v=new V();
    for(let j=0;j<=12;j++) {
      const t=j/12, center=curve.getPointAt(t);
      for(let k=0;k<=9;k++) {
        const i=j*10+k;
        v.fromBufferAttribute(a,i).sub(center).multiplyScalar((1-.993*t**3)*(.86+.14*Math.sin(t*6)));
        v.add(center);
        a.setXYZ(i,v.x,v.y,v.z);
      }
    }
    const index=Array.from(g.index.array);
    for(let k=1;k<8;k++) index.push(0,k+1,k);
    g.setIndex(index);
    g.computeVertexNormals();
    const first=bin.c.length;
    add(g,c);
    // แถบแสงกับเงาตามแนวปอย ช่วยให้เห็นชั้นผมแม้ย่อเต็มตัว
    for(let i=0;i<a.count;i++) {
      const j=i%10;
      const light=j===3 || j===7?1.42:j===1 || j===5?.58:1;
      for(let k=0;k<3;k++) bin.c[first+i*3+k]*=light;
    }
  }
  function spike(c,r,a,b,end=.002) {
    const from = new V(...a), to = new V(...b), axis = to.clone().sub(from);
    const g = new T.CylinderGeometry(end,r,axis.length(),10);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
    add(g.translate(...from.lerp(to,.5).toArray()),c);
  }
  // วงตัดรีปรับความลึกและความสูงของขอบด้านหน้าได้ เช่น คาง เกราะ และชายฮู้ด
  function shell(c,rows,arc=Math.PI,offset=0) {
    const p=[],i=[], count=32;
    for (const [y,w,d,z=0,dip=0,x=0] of rows) {
      for (let j=0;j<=count;j++) {
        const a=offset+arc*(2*j/count-1);
        const k=p.length/3;
        p.push(x+w*Math.sin(a),y-dip*Math.pow(Math.max(0,Math.cos(a-offset)),6),z+d*Math.cos(a));
        if(j && k>count) i.push(k-34,k-33,k,k-34,k,k-1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(i);
    g.computeVertexNormals();
    add(g,c);
  }
  function band(c,y,w,d,h,z=0,dip=0) {
    shell(c,[[y-h,w*.96,d*.96,z,dip],[y-h*.75,w,d,z,dip],[y+h*.75,w,d,z,dip],[y+h,w*.96,d*.96,z,dip]]);
  }
  function finish() {
    return [...bins].map(([name,{p,c,i,n,finish}])=>{
      const g=new T.BufferGeometry();
      for(const [key,data] of Object.entries({position:p,color:c,normal:n,finish})) g.setAttribute(key,new T.Float32BufferAttribute(data,3));
      g.setIndex(i);
      fitGeometry(g,name,slot,id);
      return [name,g];
    });
  }
  return {joint,add,oval,line,lock,spike,shell,band,finish};
}
const sides=[-1,1];
function person({joint,oval,line,shell,band,spike}) {
  joint('hips');
  oval(0x29283a,0,.515,0,.288,.17,.186);
  joint('spine');
  oval(0x394050,0,.75,0,.26,.265,.18);
  band(hide,.654,.269,.192,.037);
  joint('chest');
  oval(0x394050,0,1,0,.305,.213,.207);
  oval(skin,0,1.22,0,.146,.18,.135);
  band(ink,1.158,.227,.164,.023);
  for(const s of sides) {
    const f=s>0?'l':'r',x=.171*s;
    joint('upperleg'+f);
    oval(0x323042,x,.415,0,.137,.206,.145);
    joint('lowerleg'+f);
    oval(0x292739,x,.22,0,.11,.16,.107);
    joint('foot'+f);
    oval(hide,x,.102,.046,.126,.104,.18);
    oval(ink,x,.038,.052,.128,.038,.181);
    joint('upperarm'+f);
    oval(0x40475a,s*.326,1.107,0,.213,.119,.12);
    joint('lowerarm'+f);
    oval(skin,s*.572,1.107,-.007,.196,.089,.09);
    joint('hand'+f);
    oval(skin,s*.819,1.107,0,.138,.082,.093);
    oval(0xe99d6c,s*.813,1.055,.081,.073,.046,.048);
    for(let i=0;i<4;i++) oval(skin,s*.909,1.083,(i-1.5)*.041,.075-.006*Math.abs(i-1),.051,.025);
  }
  joint('head');
  shell(skin,[[1.276,.01,.02,.074],[1.312,.135,.197,.079],[1.398,.277,.292,.054],[1.526,.381,.357,.014],[1.738,.416,.373],[1.923,.38,.35],[2.06,.252,.241],[2.119,.001,.001]]);
  for(const s of sides) {
    oval(0xffebdb,s*.162,1.601,.342,.124,.083,.028,s*.232,s*.37);
    oval(0x321b21,s*.151,1.614,.365,.069,.074,.021,0,s*.36);
    oval(0x739434,s*.15,1.603,.38,.051,.061,.012,0,s*.36);
    oval(ink,s*.148,1.615,.39,.031,.042,.009);
    oval(0xfff9ef,s*.146-.013,1.634,.398,.014,.016,.006);
    line(0x502319,.012,[s*.065,1.631,.38],[s*.152,1.675,.366],[s*.276,1.686,.305]);
    spike(0x381918,.023,[s*.042,1.682,.382],[s*.209,1.768,.345],.022);
    spike(0x442019,.022,[s*.209,1.768,.345],[s*.307,1.751,.264]);
    oval(0xe58d68,s*.218,1.512,.31,.055,.022,.013,0,s*.55);
  }
  spike(0xf2ac79,.025,[0,1.628,.342],[0,1.527,.393],.035);
  oval(0xe89769,0,1.522,.381,.035,.025,.027);
  line(0x8b423b,.008,[-.071,1.438,.354],[0,1.447,.364],[.071,1.438,.354]);
}
// ปอยผมใช้หน้าตัดรีที่ค่อย ๆ เรียวตามเส้นโค้ง จึงยังเห็นแนวปอยจากด้านข้าง
function hair({joint,oval,spike,lock,line},id) {
  joint('head');
  for(const s of sides) {
    oval(skin,s*.396,1.577,0,.085,.121,.063,-s*.29);
    oval(0xc77554,s*.427,1.576,.044,.039,.072,.024,-s*.29);
  }
  oval(0x2d1919,0,1.869,-.057,.447,.319,.416);
  oval(0x39201d,0,1.685,-.157,.419,.332,.314);
  const umber=0x381d1c, chestnut=0x532e25;
  for(let j=0;j<15;j++){
    const angle=1.04+j*.3;
    const pt=(r,y,a)=>[Math.sin(angle+a)*r,y,Math.cos(angle+a)*r-.04];
    const h=1.52+.15*Math.cos(angle)+.036*Math.sin(j*5);
    lock(j%2?umber:0x632d1c,.117,pt(.274,2.05,-.18),pt(.413,1.849,-.25),pt(.421,h+.134,.004),pt(.46,h,.24));
    lock(j%2?0x52261b:0x703323,.089,pt(.09,2.141,-.58),pt(.314,2.074,-.55),pt(.447,1.865,-.024),pt(.484,1.672+.087*Math.sin(j*2),.27));
    lock(chestnut,.081,pt(.188,2.118,-.28),pt(.428,1.97,-.1),pt(.454,1.862,.18),pt(.517,1.836,.29));
  }
  for(const f of sides) {
    for(let j=0;j<4;j++){
      const y=2.11-j*.082,x=f*(.447+.035*Math.sin(j*2));
      lock(j%2?umber:chestnut,.093,[.104,y+.08,.092],[.045*f,y+.07,.324],[x*.76,y-.098,.27],[x*1.15,y-.052,.099]);
    }
    lock(umber,.066,[f*.327,1.927,.25],[f*.36,1.794,.226],[f*.349,1.669,.263],[f*.398,1.579,.248]);
    if(id===3){
      spike(skin,.099,[f*.383,1.571,.003],[f*.626,1.733,.015]);
      spike(0xc97755,.061,[f*.413,1.596,.06],[f*.585,1.704,.033]);
      line(0xffc18a,.013,[f*.395,1.654,.081],[f*.491,1.677,.055],[f*.614,1.729,.022]);
    }
  }
  lock(0x63311e,.096,[.188,2.011,.113],[.106,2.181,.145],[-.129,2.172,.104],[-.237,2.259,.026]);
  lock(0x773621,.074,[.197,2.018,.056],[.086,2.208,.053],[-.059,2.266,-.026],[-.171,2.267,-.075]);
  for(let j=0;j<4;j++){
    const y=j*.054;
    lock(j%2?0x43221b:0x59332a,.074,[.133,2.001+y,.212],[.017,2.076+y,.374],[-.249,1.936+y,.401],[-.441,1.919+y,.265],[-.532,1.993+y,.166]);
  }
  lock(0x44201b,.076,[.162,1.944,.326],[.11,2.017,.426],[-.073,1.945,.487],[-.127,1.796,.438],[-.058,1.72,.418]);
  lock(0x652719,.075,[.189,2.069,.285],[.1,1.985,.43],[-.037,1.875,.415],[.004,1.725,.394]);
  if(id!==3) return;
  oval(0x944c2b,.47,2.101,.116,.069,.226,.038,-.537);
  for(let j=0;j<7;j++) {
    const y=1.962+j*.042,x=.375+.026*j;
    line(j%2?gold:0x572319,.009,[x-.04,y+.031,.149],[x,y,.16],[x+.06,y-.008,.15]);
  }
  line(gold,.009,[.29,1.832,.245],[.437,2.05,.162],[.577,2.289,.135]);
  oval(gold,.349,1.912,.268,.049,.049,.026);
  oval(0x208561,.349,1.912,.295,.029,.029,.012);
}
function headTrim({line,oval,lock,spike},id) {
  const [,trim,cloth]=palettes[id];
  for(const s of sides) {
    if(id===0) {
      line(trim,.009,[0,1.85,.45],[s*.106,1.937,.435],[s*.236,1.97,.353],[s*.401,1.92,.182]);
      line(trim,.008,[s*.034,1.805,.452],[s*.114,1.869,.44],[s*.157,1.841,.426],[s*.103,1.821,.448]);
      for(let j=0;j<3;j++) {
        const h=1.688+j*.058;
        lock(trim,.037,[s*.452,h,.048],[s*.542,h+.024,.025],[s*.594,h+.064,-.04],[s*.63,h+.14,-.109]);
      }
      line(0x11101b,.019,[s*.05,1.596,.435],[s*.163,1.638,.418],[s*.298,1.703,.334]);
      line(0xff521d,.012,[s*.066,1.6,.453],[s*.163,1.638,.433],[s*.283,1.694,.354]);
      for(let i=0;i<3;i++) oval(gold,s*(.30+i*.029),1.467+i*.026,.341-i*.028,.012,.015,.013);
    }
    if(id===1) {
      line(trim,.012,[s*.041,1.775,.446],[s*.136,1.905,.424],[s*.234,1.884,.378],[s*.157,1.841,.419]);
      lock(0x713218,.038,[s*.032,1.695,.384],[s*.121,1.718,.368],[s*.217,1.757,.333],[s*.315,1.746,.27]);
      lock(0x9a4620,.049,[s*.01,1.485,.405],[s*.146,1.47,.43],[s*.255,1.414,.381],[s*.309,1.356,.32]);
      for(let i=0;i<4;i++) {
        const x=.507+.033*i,y=1.951+.016*i;
        spike(i===0?gold:0xb78759,.112-.009*i,[s*x,y,0],[s*(x+.009),y+.005,0],.111-.009*i);
      }
    }
    if(id===2 || id===4) {
      line(trim,.011,[0,1.855,.46],[s*.139,1.931,.423],[s*.293,1.995,.323],[s*.395,1.935,.221]);
      line(trim,.009,[s*.021,1.897,.456],[s*.113,2.007,.402],[s*.23,2.026,.363],[s*.168,1.968,.413]);
      line(trim,.007,[s*.066,2.024,.407],[s*.142,2.114,.334],[s*.226,2.103,.285]);
      line(trim,.009,[0,1.66,-.49],[s*.156,1.748,-.47],[s*.164,1.852,-.446],[s*.065,1.815,-.486],[s*.115,1.772,-.48]);
      if(id===2) {
        line(0x846348,.006,[s*.098,1.754,.406],[s*.055,1.718,.428],[s*.074,1.698,.431],[s*.051,1.665,.437]);
        oval(0xe6c691,s*.251,1.532,.344,.083,.046,.067,s*.4);
        line(0x483024,.009,[0,1.408,.456],[s*.106,1.415,.449],[s*.202,1.449,.389]);
      } else {
        line(0x766780,.012,[0,1.562,.464],[s*.123,1.52,.448],[s*.268,1.54,.379]);
        line(0x51435f,.008,[0,1.405,.456],[s*.118,1.434,.433],[s*.214,1.49,.405]);
      }
    }
  }
  if(id!==1) {
    oval(trim,0,1.862,.45,.039,.078,.021);
    oval(cloth,0,1.862,.47,.021,.051,.016);
  }
}
function helm(w,id) {
  const {joint,oval,line,shell,band,spike,lock}=w;
  joint('head');
  if(id<0 || id===3) return hair(w,id);
  headTrim(w,id);
  const [base,trim,cloth,light]=palettes[id];
  if(id===0 || id===1) {
    for(const f of sides) {
      line(trim,.011,[0,2.136,.267],[f*.218,2.036,.309],[f*.371,1.971,.188],[f*.42,1.918,.091]);
      line(trim,.011,[0,2.136,-.267],[f*.218,2.036,-.309],[f*.371,1.971,-.188],[f*.42,1.918,-.091]);
    }
    band(ink,1.304,.222,.194,.078);
    for(const f of sides) {
      line(trim,.012,[0,1.495,-.388],[f*.21,1.58,-.352],[f*.376,1.691,-.199]);
      for(let i=0;i<3;i++) oval(trim,f*(.05+i*.09),1.87,-.429+i*i*.014,.017,.018,.029);
    }
    shell(base,[[1.744,.45,.428,0,.024],[1.85,.458,.431],[2.018,.397,.38],[2.146,.25,.25],[2.207,.001,.001]]);
    band(trim,1.785,.463,.442,.021,0,.037);
    band(light,1.839,.468,.445,.028,0,.035);
    line(trim,.021,[0,1.777,.449],[0,2.012,.394],[0,2.21,0],[0,2.02,-.391],[0,1.787,-.443]);
    shell(base,[[1.382,.391,.364],[1.72,.454,.426],[1.823,.455,.43]],2.04,Math.PI);
    for(const s of sides) {
      oval(trim,s*.447,1.718,0,.057,.123,.117);
      oval(light,s*.488,1.718,0,.038,.082,.083);
      if(id===0) {
        for(let j=0;j<3;j++) spike(trim,.055,[s*.47,1.699+j*.045,0],[s*(.648-.022*j),1.824+j*.112,-.154]);
      } else {
        lock(0xf1d4a3,.117,[s*.4,1.917,0],[s*.603,1.995,0],[s*.66,2.124,-.018],[s*.559,2.267,-.027]);
        spike(0x46291c,.119,[s*.41,1.917,0],[s*.484,1.943,0],.118);
        spike(gold,.122,[s*.472,1.939,0],[s*.489,1.945,0],.119);
        oval(0xce8051,s*.197,1.502,.303,.122,.046,.054,s*.24,s*.52);
        oval(0x592618,s*.157,1.737,.351,.16,.042,.041,s*.41,s*.34);
        lock(0x763418,.079,[s*.263,1.535,.25],[s*.304,1.41,.313],[s*.296,1.227,.34],[s*.234,1.053,.338]);
        for(let j=0;j<5;j++){
          const y=1.393-j*.072;
          const x=s*(.258-.008*j);
          lock(j%2?0xad5023:0x803217,.059,[x-s*.058,y+.045,.356],[x,y,.409],[x+s*.06,y-.042,.337]);
          if(j===2||j===4) oval(gold,x,y-.036,.345,.092,.022,.099);
        }
        oval(0x8a3d1a,s*.141,1.433,.354,.165,.05,.069,-s*.312);

      }
    }
    if(id===1) {
      oval(0xbf7247,0,1.548,.374,.084,.062,.061);
      for(const s of sides){
        oval(0x7c351d,s*.144,1.617,.383,.064,.072,.017,0,s*.32);
        oval(0x2d1620,s*.139,1.623,.402,.029,.039,.012);
        oval(0xffe4cb,s*.136,1.649,.414,.011,.011,.006);
        line(0x75251b,.014,[s*.195,1.553,.338],[s*.224,1.528,.338],[s*.249,1.487,.343]);
      }
      for(let j=0;j<6;j++){
        const y=1.383-.073*j;
        const f=j%2?1:-1;
        lock(j%2?0x8f391a:0xa94d22,.087,[f*.071,y+.072,.364],[0,y,.437],[-f*.081,y-.068,.354]);
      }
      oval(gold,0,1.047,.38,.104,.036,.112);
      lock(0x823717,.09,[0,1.026,.377],[.018,.957,.391],[0,.85,.328]);
      oval(0x713019,0,1.317,.299,.228,.155,.123);
      spike(0x8f4121,.131,[0,1.333,.344],[0,1.075,.33],.034);
      oval(trim,0,1.161,.339,.083,.035,.081);
      return;
    }
    shell(ink,[[1.38,.366,.404],[1.599,.446,.437],[1.798,.455,.437]]);
    shell(base,[[1.437,.414,.444,0,.16],[1.616,.46,.479,0,.128]],1.41);
    for(const y of [1.437,1.619]) band(trim,y,y>1.5?.464:.416,y>1.5?.484:.447,.014,0,y>1.5?.128:.16);
    line(trim,.016,[0,1.282,.45],[0,1.495,.491],[0,1.773,.449]);
    for(const s of sides) {
      oval(0xff371e,s*.167,1.633,.412,.134,.024,.023,s*.324,s*.393);
      line(gold,.013,[0,1.572,.455],[s*.197,1.65,.413],[s*.349,1.727,.296]);
      for(let j=1;j<5;j++) {
        const x=j*.057;
        oval(ink,s*x,1.389+j*.025,.465-1.15*x*x,.014,.074,.012,0,s*x*2.4);
      }
    }
    oval(trim,0,2.204,0,.113,.062,.104);
    for(let i=-4;i<=4;i++) spike(cloth,.021,[i*.011,2.21,0],[i*.034,2.397-i*i*.002,-.065],.036);
    return;
  }
  // ช่องหน้าฮู้ดเปิดจริง ขอบโค้งต่อไปถึงท้ายทอย
  shell(base,[[1.32,.406,.398],[1.47,.505,.472],[1.756,.523,.487],[1.92,.47,.454]],2.32,Math.PI);
  shell(base,[[1.92,.47,.454,0,.151],[2.05,.388,.391,0,.115],[2.192,.214,.244,-.045,.061],[id===2?2.47:2.276,.001,.001,-.112]]);
  for(const s of sides) {
    const edge=id===4?0x493d59:0x81366e;
    line(edge,.047,[0,1.81,.463],[s*.238,1.917,.414],[s*.376,1.843,.345],[s*.45,1.61,.311],[s*.397,1.387,.274],[s*.247,1.326,.218]);
    line(trim,.011,[0,1.81,.51],[s*.238,1.917,.46],[s*.376,1.843,.39],[s*.45,1.61,.355],[s*.397,1.387,.314],[s*.247,1.326,.263]);
    line(trim,.017,[0,1.776,.456],[s*.23,1.868,.402],[s*.353,1.913,.309],[s*.398,1.527,.339],[s*.316,1.335,.269]);
    line(light,.021,[0,1.87,.451],[s*.22,1.961,.381],[s*.348,1.981,.293],[s*.492,1.637,.153]);
  }
  band(cloth,1.302,.334,.269,.091,0,.044);
  band(light,1.292,.343,.283,.019,0,.051);
  for(const f of sides) {
    line(trim,.009,[f*.398,1.509,.312],[f*.501,1.457,.069],[f*.475,1.434,-.141],[f*.319,1.418,-.336],[0,1.405,-.455]);
    line(light,.013,[0,2.182,-.305],[f*.207,1.996,-.408],[f*.334,1.816,-.353],[f*.351,1.554,-.343],[f*.225,1.335,-.362]);
    line(trim,.009,[0,1.478,-.463],[f*.143,1.588,-.473],[f*.229,1.534,-.427]);
  }
  line(light,.012,[0,2.198,-.295],[0,2.015,-.469],[0,1.751,-.487],[0,1.328,-.401]);
  const mask=id===2?0xd3b791:0x171321;
  oval(0x100c17,0,1.641,.044,.456,.39,.373);
  oval(mask,0,1.63,.097,id===2?.345:.38,.324,.338);
  oval(mask,0,1.755,.022,.35,.268,.398);
  if(id===4) {
    for(const f of sides) {
      line(0x44384e,.01,[0,1.369,.45],[f*.134,1.426,.422],[f*.24,1.471,.389]);
      line(0x493750,.012,[0,1.73,.423],[f*.125,1.769,.411],[f*.267,1.803,.342]);
    }
  }
  oval(mask,0,1.442,.25,id===2?.236:.319,.151,.201);
  if(id===4) {
    spike(0x2b2334,.064,[0,1.54,.411],[0,1.317,.391],.009);
    for(const f of sides) line(0x493a57,.012,[0,1.555,.465],[f*.208,1.501,.414],[f*.351,1.576,.31]);
  }
  for(const s of sides) {
    oval(0x130e1c,s*.162,1.635,.407,.145,id===2?.102:.057,.042,s*.36,s*.269);
    oval(id===2?0xc1fa50:0xcb89ff,s*.146,1.628,.449,id===2?.015:.066,id===2?.012:.028,.014,s*.285,s*.26);
    if(id===2) {
      lock(0xe9cd9b,.052,[s*.008,1.719,.417],[s*.104,1.743,.437],[s*.244,1.796,.378],[s*.314,1.816,.291]);
      spike(ink,.035,[s*.031,1.503,.451],[0,1.596,.447],.009);
      oval(0xe0c6a5,s*.237,1.515,.349,.079,.044,.063,s*.48);
      for(let i=0;i<4;i++) oval(0xffe5ae,s*(.022+.045*i),1.418,.451-i*i*.004,.021,.047,.02);
    } else line(light,.009,[0,1.325,.403],[s*.115,1.471,.438],[s*.342,1.574,.328]);
  }
}
function armor({joint,oval,line,band,spike},id) {
  const [base,trim,cloth,light]=palettes[id];
  joint('spine');
  oval(base,0,.777,0,.284,.285,.208);
  band(id===4?ink:hide,.672,.304,.221,.065);
  for(const f of sides) {
    line(trim,.012,[f*.087,.717,.233],[f*.093,.632,.233],[0,.628,.235]);
    for(let j=0;j<4;j++){
      const x=.118+.036*j;
      oval(trim,f*x,.693,.213-j*.014,.009,.009,.01);
    }
  }
  oval(id===4?steel:gold,0,.674,.237,.042,.033,.012);
  oval(cloth,0,.674,.248,.022,.022,.009);
  for(const y of [.622,.724]) band(trim,y,.305,.225,.009);
  for(let i=0;i<14;i++) oval(trim,.304*Math.sin(tau*i/14),.672,.223*Math.cos(tau*i/14),.014,.014,.014);
  for(const s of sides) {
    oval(hide,s*.272,.614,.099,.082,.097,.095);
    oval(trim,s*.272,.626,.19,.016,.016,.014);
    line(trim,.012,[.096*s,.622,.229],[.096*s,.72,.229],[-.096*s,.72,.229]);
  }
  joint('chest');
  oval(base,0,1,0,.333,.245,.234);
  for(const s of sides) {
    for(const z of [-1,1]) {
      line(id===0?trim:hide,.027,[s*.22,1.143,.106*z],[0,1,.244*z],[-s*.215,.863,.135*z]);
      for(let j=0;j<3;j++) {
        const x=.053+j*.053;
        oval(trim,s*x,1+x*.71,(.26-x*x*2)*z,.014,.014,.013);
      }
    }
  }
  band(cloth,1.169,.323,.245,.061,0,.067);
  band(light,1.208,.302,.231,.018,0,.042);
  if(id===3) {
    for(let j=0;j<3;j++) band(j===1?light:cloth,1.181+j*.053,.335-j*.023,.261-j*.013,.056,0,.089-j*.012);
    for(const f of sides) for(let j=0;j<4;j++) oval(trim,f*(.036+.047*j),1.141+.012*j,.255-j*j*.003,.011,.024,.01,f*.59);
  }
  if(id===1) for(const f of sides) {
    oval(0xd8b489,f*.295,1.169,0,.164,.105,.213);
    for(let j=0;j<9;j++) {
      const a=(j-4)*.515;
      spike(j%2?0xefd3a5:0xc69768,.073,[f*.308,1.209,.174*Math.sin(a)],[f*(.336+.129*Math.cos(a)),1.048+.068*Math.sin(j*3),.257*Math.sin(a)]);
    }
  }
  if(id===1) for(let j=0;j<34;j++) {
    const a=tau*j/34;
    const x=Math.sin(a),z=Math.cos(a);
    const y=1.183+.029*Math.sin(j*4);
    const c=[0xe6c396,0xf4dcb0,0xbd936b][j%3];
    spike(c,.066,[x*.303,y,z*.204],[x*.451,y-.115,z*.27],.004);
    oval(c,x*.311,y,z*.206,.081,.071,.088);
  }
  if(id===1) for(let j=0;j<19;j++) {
    const a=tau*j/19;
    spike(j%2?0xe3bb86:0xb7885b,.075,[.284*Math.sin(a),1.182,.194*Math.cos(a)],[.397*Math.sin(a),1.025,.284*Math.cos(a)]);
  }
  for(const f of sides) {
    if(id===0 || id===4) {
      for(let i=0;i<3;i++) {
        const y=.897+i*.045;
        line(i===1?trim:light,.008,[f*.069,y-.014,.221],[f*.135,y+.025,.22],[f*.22,y+.029,.176],[f*.257,y+.052,.139]);
      }
    }
  }
  if(id===3) {
    for(let j=0;j<6;j++) {
      const x=.041+j*.036;
      oval(gold,x,1.107+j*.014,.257-x*x*.78,.008,.026,.009,-.48,x*2);
    }
    line(hide,.042,[-.237,1.163,.145],[0,.963,.26],[.229,.869,.159]);
    for(let i=-2;i<=2;i++) oval(trim,i*.059,.969-i*.043,.302-.009*i*i,.012,.015,.011);
    return;
  }
  if(id===4) {
    for(let i=0;i<9;i++) {
      const a=i*.52;
      oval(steel,.139+.061*Math.sin(a),1.133+.067*Math.cos(a),.269,.025,.026,.017);
    }
    for(const f of sides) {
      line(light,.014,[0,.816,.222],[f*.083,.96,.239],[f*.226,1.117,.158]);
      for(let i=0;i<4;i++) oval(steel,f*.042,.862+.051*i,.224+i*.006,.012,.012,.013);
    }
    return;
  }
  if(id===2) {
    oval(0xeed4a4,0,1.076,.26,.086,.078,.052);
    for(const f of sides) oval(ink,f*.031,1.074,.31,.02,.026,.01);
    return;
  }
  oval(trim,0,1.02,.253,.094,.094,.041);
  oval(cloth,0,1.02,.288,.058,.062,.023);
  for(let j=0;j<8;j++) {
    const a=tau*j/8;
    spike(trim,.024,[.071*Math.sin(a),1.02+.071*Math.cos(a),.277],[.125*Math.sin(a),1.02+.125*Math.cos(a),.258]);
  }
}
function arms({joint,oval,spike,line},id) {
  const [base,trim,,light]=palettes[id];
  for(const s of sides) {
    const side=s>0?'l':'r';
    joint('upperarm'+side);
    if(id===1) {
      oval(skin,s*.35,1.107,0,.184,.144,.154);
      for(const f of sides) line(hide,.01,[s*.436,1.139,f*.131],[s*.382,1.188,f*.127],[s*.306,1.149,f*.144],[s*.354,1.085,f*.155],[s*.384,1.131,f*.152]);
      for(const f of sides) for(let j=0;j<3;j++) oval(hide,s*(.329+.025*j),1.107,f*.135,.008,.044,.008,.4);
    } else if(id===2) {
      spike(base,.125,[s*.211,1.107,0],[s*.5,1.107,0],.142);
    } else for(let j=0;j<3;j++) {
      const x=s*(.284+j*.059),r=.164-j*.016;
      oval(trim,x,1.107,0,.084,r,r);
      oval(j%2?base:light,x-s*.016,1.107,0,.085,r+.003,r+.003);
    }
    if(id===0 || id===3) {
      for(let i=0;i<3;i++){
        const radius=.181-i*.021, x=s*(.271+.064*i);
        const plate=id===0?base:hide;
        oval(plate,x,1.126,0,.096,radius,radius);
        for(const f of sides){
          line(trim,.009,[x-s*.057,1.162,f*radius*.84],[x,1.197,f*radius*.911],[x+s*.044,1.13,f*radius*.905]);
          oval(trim,x+.024*s,1.152,f*radius*.975,.014,.014,.013);
        }
        const arc=Array.from({length:7},(_,j)=>[x+s*.046,1.126+radius*.89*Math.cos((j-3)*.53),radius*.89*Math.sin((j-3)*.53)]);
        line(trim,.009,...arc);
      }
    }
    if(id===4) for(let i=0;i<3;i++) {
      for(let j=0;j<7;j++){
        const a=(j-3)*.48+.18*(i%2),r=.17-i*.015;
        const x=s*(.283+i*.062);
        oval(i%2?0x70697d:0x91899c,x,1.112+r*Math.cos(a),r*Math.sin(a),.06,.031,.049);
      }
    }
    if(id===3){
      joint('hand'+side);
      oval(0x38232b,s*.802,1.107,0,.109,.091,.097);
      oval(hide,s*.756,1.107,0,.019,.105,.107);
    }
    if(id===0 || id===4) {
      joint('hand'+side);
      oval(light,s*.819,1.107,0,.155,.096,.108);
      for(let i=0;i<4;i++) oval(base,s*.925,1.081,(i-1.5)*.045,.075,.061,.026);
      oval(light,s*.813,1.055,.081,.081,.056,.055);
    }
    joint('lowerarm'+side);
    const r=id===2?.176:.111;
    const cuff=id===2?.637:.706;
    spike(base,.111,[s*.449,1.107,-.012],[s*cuff,1.107,0],r);
    for(const j of [0,1,4,5]) {
      const a=.114+(r-.11)*j/5;
      oval(j%4?trim:light,s*(.49+j*(cuff-.506)/5),1.107,0,.021,a,a);
    }
    for(let j=0;j<8;j++) {
      const a=j*tau/8,d=(r+.113)/2;
      oval(trim,s*.593,1.107+d*Math.sin(a),d*Math.cos(a)-.004,.03,.013,.014);
    }
  }
}
function legs({joint,oval,band,spike,line,shell},id) {
  const [base,trim,cloth,light]=palettes[id];
  joint('hips');
  band(base,.557,.327,.219,.058);
  for(const s of sides) {
    const side=s>0?'l':'r',x=.171*s;
    joint('upperleg'+side);
    oval(base,x,.437,0,.153,.19,.159);
    // ผ่าชายซ้ายขวาให้แต่ละแผ่นยกตามต้นขาได้เมื่อก้าวยาว
    for(const z of sides) {
      const point=[.059,.004,.107,.083,.075][id];
      const lower=[.344,.378,.386,.407,.393][id];
      const baseY=lower-point;
      const edge=id===1?0x52251f:trim;
      const fabric=[cloth,0x8e3826,base,0x485727,0x372440][id];
      const mid=x+s*.009;
      const patch=(c,y,w,d,tip)=>shell(c,[
        [y,w,.047,z*d,tip,mid],
        [y+.026,w-.004,.047,z*(d-.001),tip,mid],
        [.59,.113,.04,z*(d-.018),0,mid],
        [.63,.103,.032,z*(d-.023),0,mid],
      ],1.48,z>0?0:Math.PI);
      patch(edge,lower,.159,.147,point);
      patch(fabric,lower+.017,.146,.154,point);
      if(id===1) {
        for(let j=-1;j<=1;j++) {
          line(0x38232b,.009,[mid+j*.064,.39,z*(.202-.004*Math.abs(j))],[mid+j*.056,.596,z*(.179-.005*Math.abs(j))]);
          line(0xd19254,.005,[mid-.131,.49+.062*j,z*.164],[mid,.49+.062*j,z*(.192-.006*j)],[mid+.131,.49+.062*j,z*.164]);
        }
      } else {
        for(const f of sides) {
          line(trim,.007,[mid,baseY+.052,z*.201],[mid+f*.078,lower+.049,z*.197],[mid+f*.093,.552,z*.174]);
          if(id===3 || id===4) for(let j=0;j<3;j++) oval(trim,mid+f*.028,.424+j*.04,z*(.199-.005*j),.009,.037,.008,-f*.72);
        }
        if(id===0 || id===2) {
          spike(trim,.016,[mid,.524,z*.19],[mid,baseY+.066,z*.206]);
          oval(trim,mid,.487,z*.195,.049,.012,.009);
          oval(light,mid,.484,z*.2,.018,.021,.014);
        }
      }
    }
    joint('lowerleg'+side);
    if(id===0) {
      for(const z of sides) {
        spike(base,.118,[x,.296,z*.054],[x,.163,z*.052],.072);
        for(const f of sides) line(trim,.009,[x,.19,z*.145],[x+f*.108,.269,z*.119],[x,.33,z*.144]);
      }
    }
    oval(id===0?light:id===4?base:hide,x,.227,0,.134,.149,.132);
    if(id===3 || id===4) {
      for(const f of sides) for(let i=0;i<3;i++) line(id===4?light:trim,.01,[x-f*.079,.143+i*.044,.102],[x,.18+i*.044,.136],[x+f*.079,.215+i*.044,.105]);
    } else if(id===1) {
      for(let i=0;i<11;i++) spike(0x8a5134,.047,[x+.117*Math.sin(i*.571),.312,.117*Math.cos(i*.571)],[x+.154*Math.sin(i*.571),.187,.154*Math.cos(i*.571)]);
    } else if(id===2) {
      for(let i=0;i<4;i++) oval(i%2?0x4a2b25:0x855037,x,.168+.032*i,0,.136,.024,.139,i%2?.144:-.145);
    } else {
    for(const y of [.159,.254,.292]) oval(trim,x,y,0,.141,.027,.137);
    oval(base,x,.276,.107,.116,.101,.055);
    oval(trim,x,.276,.158,.037,.041,.014);
    }
    joint('foot'+side);
    if(id===0){
      for(let i=0;i<3;i++){
        oval(base,x,.157-i*.023,.037+i*.053,.142,.061,.075);
        oval(trim,x,.153-i*.023,.054+i*.053,.143,.051,.073);
      }
    }
    oval(id===0?steel:id===4?base:hide,x,.108,.056,.144,.111,.197);
    oval(trim,x,.057,.06,.149,.04,.205);
    oval(ink,x,.035,.06,.15,.036,.205);
  }
}
const patterns=new Map();
// ใช้พิกัด UV ที่ติดกับผ้า ลายปักจึงพับไปพร้อมชายผ้าแม้เปลี่ยนสีหลัก
function embroidery(id,color) {
  const key=id*12+(color||0);
  if(patterns.has(key)) return patterns.get(key);
  const [,trim,cloth,light]=palettes[id];
  const size=256,data=new Uint8Array(size*size*4);
  const dyes=[BODY_COLORS[color-1]??cloth,trim,light,0xffe2a4,0x211724];
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=Math.abs(x-127.5)/128,v=(y-127.5)/128;
    const r=Math.hypot(u,v),theta=Math.atan2(v,u);
    const edge=1-Math.max(u,v);
    let tone=0;
    const ring=(a,b,w=.018)=>Math.abs(a-b)<w;
    if(id===0) {
      const ray=Math.cos(8*theta);
      if(r<.21+.28*((ray+1)/2)**3||ring(r,.297)) tone=1;
      if(r<.126) tone=4;
      if(r<.082) tone=3;
      if(v<.69 && v>.32 && ring(u,.38-.53*v,.021)) tone=1;
    } else if(id===1) {
      if(u% .38<.104 || (v+1)% .38<.11) tone=4;
      if(ring(u% .38,.059,.009)||ring((v+1)% .38,.055,.009)) tone=1;
      if(r<.56) tone=0;
      if(ring(r,.51,.036)||ring(Math.hypot(u-.17,v),.25,.044)) tone=1;
    } else if(id===2) {
      if(ring(r,.44)||ring(r,.51,.009)||ring(u+Math.abs(v)*.57,.31)) tone=1;
      if(u*.88+Math.abs(v)*.45<.111) tone=3;
      if(ring(r,.65,.026)&&Math.cos(theta*12)>.83) tone=1;
    } else if(id===3) {
      const l=v+.54;
      if(l>0 && l<1.12 && u<.39*Math.sin(l*2.8)) tone=2;
      if(ring(u,.39*Math.sin(l*2.8))&&v>-.54&&v<.57) tone=1;
      if(v>-.51&&v<.71&&u<.02) tone=1;
      if(r<.39&&ring((v+u*.86+1)%.21,.1,.014)) tone=1;
    } else {
      if(ring(r,.405,.073)&&Math.hypot(u,v+.143)>.371) tone=1;
      if(u+Math.abs(v+.091)*.51<.118||ring(u+Math.abs(v)*.735,.478)) tone=1;
    }
    if(edge<.133) tone=4;
    if(ring(edge,.027,.016)||ring(edge,.119,.009)||ring(edge,.073+.023*Math.cos((u+v)*43),.011)) tone=1;
    const dye=dyes[tone],i=(y*size+x)*4;
    const sheen=.88+.074*Math.sin(x*.13+y*.017)+.039*((x+y)%2);
    for(let k=0;k<3;k++) data[i+k]=((dye>>(16-8*k))&255)*sheen;
    data[i+3]=255;
  }
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  patterns.set(key,map);
  return map;
}
// ประมาณแนวด้านหลังของไหล่ ศอกและปลายแขนในพิกัดตัวละคร ก่อนดันผ้าออกอย่างต่อเนื่อง
function clothBounds(model,mounts) {
  const volumes=[],inverse=new T.Matrix4();
  function volume(name,x,y,z,radius) {
    const mount=mounts.get(name);
    if(mount) volumes.push({mount,rest:new V(x,y,z),center:new V(),radius});
  }
  volume('chest',0,1,-.064,.275);
  volume('spine',0,.77,-.038,.236);
  volume('hips',0,.56,-.044,.225);
  for(const s of sides) {
    const side=s>0?'l':'r';
    volume('upperarm'+side,s*.298,1.107,0,.231);
    volume('upperarm'+side,s*.418,1.107,0,.207);
    volume('upperarm'+side,s*.541,1.107,0,.178);
    volume('lowerarm'+side,s*.537,1.107,0,.181);
    volume('lowerarm'+side,s*.724,1.107,0,.244);
    volume('hand'+side,s*.853,1.107,0,.162);
    volume('upperleg'+side,s*.171,.463,0,.227);
    volume('lowerleg'+side,s*.171,.24,0,.173);
  }
  function refresh() {
    inverse.copy(model.matrixWorld).invert();
    for(const {mount,rest,center} of volumes) {
      mount.updateWorldMatrix(true,false);
      center.copy(rest).applyMatrix4(mount.matrixWorld).applyMatrix4(inverse);
    }
  }
  function resolve(v,t) {
    if(t<.001) return;
    let z=v.z;
    for(const {center,radius} of volumes) {
      if(center.z-radius>z) continue;
      const dx=v.x-center.x,dy=v.y-center.y;
      const d=(dx*dx+dy*dy)/(radius*radius);
      if(d<2.25) z=Math.min(z,center.z-radius*(1.123-.477*d));
    }
    v.z+=(z-v.z)*Math.min(1,t*8);
  }
  return {refresh,resolve};
}
const cols=24,rows=20;
function cape(model,mounts,material) {
  const chest=mounts.get("chest"), bounds=clothBounds(model,mounts);
  const g=new T.BufferGeometry(), indices=[], uv=[];
  const pos=new T.BufferAttribute(new Float32Array((cols+1)*(rows+1)*3),3);
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
    const k=j*(cols+1)+i;
    uv.push(i/cols,j/rows);
    if(i&&j) indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
  }
  material.vertexColors=false;
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('position',pos);
  g.setIndex(indices);
  const mesh=new T.Mesh(g,material);
  mesh.name='mantle';
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  model.add(mesh);
  const mat=new T.Matrix4(),v=new V();
  let speed=0,id=0;
  function dress(style,color) {
    mesh.visible=style>=0;
    if(!mesh.visible) return;
    id=style;
    material.map=embroidery(id,color);
    material.needsUpdate=true;
  }
  const hems=[
    u=>.063*u*u,
    u=>.025*Math.cos(u*12),
    u=>.113*Math.abs(u),
    u=>.073*Math.sin(8*u)**2,
    u=>.147*(1-Math.abs(u)),
  ];
  function update(dt,time,move,sit,lean,air) {
    if(!mesh.visible) return;
    speed+=((air?1:Math.min(1,move/1.65))-speed)*(1-Math.exp(-7*dt));
    chest.updateWorldMatrix(true,false);
    mat.copy(model.matrixWorld).invert().multiply(chest.matrixWorld);
    bounds.refresh();
    const length=[.867,.512,.82,.671,.734][id]*(1-.56*sit);
    for(let j=0;j<=rows;j++) {
      const t=j/rows, wave=Math.sin(time*7-5*t);
      for(let i=0;i<=cols;i++) {
        const u=i/cols*2-1;
        const fold=Math.cos(u*12+.45*Math.sin(4*t-time*3))*(.007+.041*t);
        v.set(u*(.188+.228*t)+lean*t*t*.122,1.163-.038*u*u,-.218+.051*u*u);
        v.applyMatrix4(mat);
        const trail=.20+.18*t+speed*(.37+.34*t)+sit*.64+wave*.113*speed;
        const flutter=t*t*(.019+.043*speed)*Math.sin(time*5.5-6*t+u*3);
        v.x+=t*t*speed*.047*Math.sin(4*time-3*t);
        v.z+=flutter*.56;
        v.y+=flutter;
        v.z-=t*length*Math.sin(trail)+t*(.056+u*u*.104)+.063*Math.sin(t*Math.PI)+fold;
        v.y-=t*length*Math.cos(trail)+t*(.028*wave*(speed+.18)-.064*u*u);
        const scallop=hems[id](u);
        v.y+=t**5*scallop;
        bounds.resolve(v,t);
        pos.setXYZ(j*(cols+1)+i,v.x,v.y,v.z);
      }
    }
    pos.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {dress,update};
}
const builders={person,helm,armor,arms,legs};
// ขยายช่วงต้นขาและหน้าแข้งจากจุดหมุนเดิม รักษาตำแหน่งข้อเท้าในท่าลงน้ำหนัก
const thigh=1.49, shin=1.62;
function fitGeometry(g,bone,slot,id) {
  const pivot=(x,y,sx,sy,sz)=>g.translate(-x,-y,0).scale(sx,sy,sz).translate(x,y,0);
  const side=bone.endsWith('l')?1:-1;
  if(bone==='head') {
    const width=slot==='helm' && id===1?.905:slot==='helm' && id===0?.76:.82;
    pivot(0,1.26,width,.925,.878);
    g.translate(0,-.042,0);
    if(slot==='helm' && id===0) {
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i);
        if(y<1.656 && z>.14) pos.setZ(i,z+.101*Math.max(0,1-Math.abs(x)*4.4)*Math.max(0,1.67-y)*2.3);
      }
      g.computeVertexNormals();
    }
  } else if(bone.startsWith('upperleg')) {
    const sy=slot==='legs'?1.28:thigh;
    pivot(side*.171,.519,id===1?1:.89,sy,.95);
  } else if(bone.startsWith('lowerleg')) {
    pivot(side*.171,.292,id===1?1:.87,shin,.96);
  } else if(bone==='chest'||bone==='spine'||bone==='hips') {
    pivot(0,.92,slot==='armor' && id===1?1.055:.932,1,.975);
  } else if(bone.startsWith('upperarm')) {
    pivot(.212*side,1.107,1.18,1,1);
  } else if(bone.startsWith('lowerarm')) {
    pivot(.454*side,1.107,1.19,.98,.98);
  } else if(bone.startsWith('hand')) {
    pivot(.82*side,1.107,.97,.89,.88);
  }
}

function longerLegs(model) {
  const arms=[];
  for(const side of ['l','r']) {
    for(const [name,ratio] of [['lowerarm',1.18],['wrist',1.19]]) {
      const b=model.getObjectByName(name+side);
      if(b) arms.push([b,b.position.clone().multiplyScalar(ratio)]);
    }
  }
  const legs=['l','r'].map(side=>({
    hip:model.getObjectByName('upperleg'+side),
    knee:model.getObjectByName('lowerleg'+side),
    foot:model.getObjectByName('foot'+side),
  }));
  const local=new T.Matrix4(),point=new V();
  const height=bone=>point.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(local).y;
  function pose(sit=0) {
    for(const [bone,position] of arms) bone.position.copy(position);
    model.updateWorldMatrix(true,false);
    local.copy(model.matrixWorld).invert();
    let offset=0;
    for(const {hip,knee,foot} of legs) {
      if(!hip || knee?.parent!==hip || foot?.parent!==knee) continue;
      knee.position.y=.2270775*thigh;
      foot.position.y=.149437*shin;
      foot.updateWorldMatrix(true,false);
      const extension=(height(hip)-height(knee))*(1-1/thigh)+(height(knee)-height(foot))*(1-1/shin);
      offset=Math.max(offset,extension);
    }
    model.position.y=offset*model.scale.y*(1-sit);
  }
  return pose;
}

const weapons=new Map();
export function classWeapon(kind) {
  const id=CLASS_WEAPONS.indexOf(kind);
  if(id<0) return null;
  if(!weapons.has(kind)) {
    const mesh=new T.Mesh(forge(workshop('weapon',id),kind),costumeMaterial(false));
    mesh.name='relic-'+kind;
    mesh.castShadow=mesh.receiveShadow=true;
    weapons.set(kind,mesh);
  }
  return weapons.get(kind).clone();
}
function parts(slot,id) {
  const key=slot+id;
  if(!cache.has(key)) {
    const w=workshop(slot,id);
    builders[slot](w,id);
    cache.set(key,w.finish());
  }
  return cache.get(key);
}
export function createHuman(model) {
  model.updateMatrixWorld(true);
  const mounts=new Map(), worn=new Map(), materials={};
  model.traverse(b=>{
    if(!b.isBone) return;
    const anchor=new T.Group();
    anchor.matrixAutoUpdate=false;
    anchor.matrix.copy(b.matrixWorld).invert().multiply(model.matrixWorld);
    mounts.set(b.name,anchor);
  });
  for(const [name,anchor] of mounts) model.getObjectByName(name).add(anchor);
  for(const key of [...Object.keys(builders),'mantle']) materials[key]=costumeMaterial(key==='mantle');
  const mantle=cape(model,mounts,materials.mantle);
  function equip(slot,id) {
    if(worn.get(slot)?.id===id) return;
    for(const obj of worn.get(slot)?.items??[]) obj.removeFromParent();
    const items=[];
    worn.set(slot,{id,items});
    if(id<0 && slot!=='helm') return;
    for(const [bone,g] of parts(slot,id)) {
      const obj=new T.Mesh(g,materials[slot]);
      obj.name=slot+'-'+bone;
      obj.castShadow=obj.receiveShadow=true;
      mounts.get(bone).add(obj);
      items.push(obj);
    }
  }
  equip('person',0);
  const pose=longerLegs(model);
  pose();
  function dress(look) {
    const pick=key=>look[key]?look[key]-2:look.cls??0;
    const helmId=look.hat?-1:pick('helm');
    equip('helm',helmId);
    // ซ่อนผิวด้านในเฉพาะหมวกปิดเต็มใบ ถอดแล้วใบหน้าเดิมกลับมา
    model.getObjectByName('person-head').visible=![0,2,4].includes(helmId);
    for(const slot of ['armor','arms','legs']) equip(slot,pick(slot));
    for (const [slot, key] of Object.entries(GEAR_COLOR_KEYS)) {
      if (slot === 'mantle') continue; // ผ้าคลุมย้อมตอนสร้างลายเพื่อเก็บสีขอบเดิม
      const tint = BODY_COLORS[look[key] - 1];
      materials[slot].userData.dye.value.setHex(tint ?? 0xffffff);
      materials[slot].userData.dyeMix.value = tint === undefined ? 0 : .76;
    }
    mantle.dress(look.back?-1:pick('mantle'),look.outfit);
  }
  // วัดขอบล่างของพื้นรองเท้าทรงรีหลังบิดข้อเท้า เฉพาะเฟรมที่จมจึงยกทั้งตัว
  const feet=[mounts.get('footl'),mounts.get('footr')];
  const inv=new T.Matrix4(),local=new T.Matrix4();
  function lift() {
    const boots=worn.get('legs').id>=0;
    const [w,h,d,z]=boots?[.15,.036,.205,.06]:[.128,.038,.181,.052];
    model.parent.updateWorldMatrix(true,false);
    inv.copy(model.parent.parent.matrixWorld).invert();
    let low=0;
    for(const [i,foot] of feet.entries()) {
      foot.updateWorldMatrix(true,false);
      const e=local.multiplyMatrices(inv,foot.matrixWorld).elements;
      const center=e[13]+e[1]*(i===0?.171:-.171)+e[5]*(boots?.035:.038)+e[9]*z;
      const toe=e[13]+e[1]*(i===0?.171:-.171)+e[5]*(boots?.108:.102)+e[9]*(boots?.056:.046);
      const edge=Math.hypot((boots?.144:.126)*e[1],(boots?.111:.104)*e[5],(boots?.197:.18)*e[9]);
      low=Math.min(low,center-Math.hypot(w*e[1],h*e[5],d*e[9]),toe-edge);
    }
    return Math.min(.075,-low);
  }
  return {dress,pose,lift,update:mantle.update,mats:Object.values(materials)};
}
