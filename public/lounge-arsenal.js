import * as T from 'three';

const gold=0xe5aa50, silver=0xb3bbc8, iron=0x313952, leather=0x673829;
const wood=0x45231a, coal=0x211e2c, amethyst=0x9550df, ruby=0xcf253a;
const sides=[-1,1];
export const CLASS_WEAPONS=['sword','hammer','staff','bow','dagger'];

// สันกลางกับคมสองข้างแยกหน้ากัน ให้แต่ละด้านสะท้อนแสงต่างกันเวลาแกว่ง
function edge(w,rows,dark) {
  for(const side of sides) for(const face of sides) {
    for(let n=1;n<rows.length;n++) {
      const strip=(row,k)=>{
        const [x,y,width,thick]=row;
        return [x+side*width*k,y,face*thick*(1-k)];
      };
      for(const [lo,hi,color] of [[0,.68,dark],[.68,1,silver]]) {
        const a=strip(rows[n-1],lo),b=strip(rows[n-1],hi),c=strip(rows[n],hi),d=strip(rows[n],lo);
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
        g.setIndex([0,1,2,0,2,3]);
        g.computeVertexNormals();
        w.add(g,color);
      }
    }
  }
}
function handle(w,from,to,r,metal,core) {
  w.spike(core,r,[0,from,0],[0,to,0],r);
  for(const y of [from,to]) w.band(metal,y,r*1.46,r*1.46,.017);
  for(let j=0;j<6;j++) w.band(leather,-.106+.04*j,r*1.08,r*1.08,.009);
}
function badge(w,y,z,metal,stone,r) {
  for(const s of sides) {
    w.oval(metal,0,y,z*s,r,r,.026);
    w.oval(stone,0,y,(z+.021)*s,r*.61,r*.7,.025);
  }
}
function sword(w) {
  handle(w,-.17,.176,.039,gold,iron);
  edge(w,[[0,.17,.077,.035],[0,.28,.107,.044],[0,.352,.083,.035],[0,1.006,.051,.019],[0,1.16,0,0]],0x525f7a);
  for(const s of sides) {
    w.line(gold,.013,[0,.256,.045*s],[0,.56,.036*s],[0,.949,.022*s]);
    w.lock(gold,.046,[0,.187,0],[s*.126,.177,0],[s*.229,.259,0],[s*.262,.338,0]);
    for(let j=0;j<3;j++) w.spike(gold,.024,[s*(.068+.042*j),.194+.014*j,0],[s*(.119+.059*j),.31+.008*j,0]);
    w.spike(gold,.022,[0,.161,0],[s*.192,.096,0]);
  }
  badge(w,.196,.042,gold,ruby,.077);
  w.oval(gold,0,-.202,0,.055,.063,.055);
  badge(w,-.206,.035,gold,ruby,.031);
}
function hammer(w) {
  handle(w,-.238,.747,.046,gold,wood);
  for(const y of [.199,.25,.523])w.band(gold,y,.062,.062,.02);
  const bar=(c,x,r,h)=>w.add(new T.CylinderGeometry(r,r,h,8,1,false,Math.PI/8).rotateZ(Math.PI/2).translate(x,.725,0),c);
  bar(iron,0,.178,.533);
  for(const s of sides) {
    bar(gold,s*.221,.196,.047);
    bar(0x525f7a,s*.298,.209,.104);
    bar(gold,s*.343,.215,.021);
    bar(iron,s*.365,.194,.032);
    w.lock(0xf1d4a3,.064,[s*.102,.834,0],[s*.185,.918,0],[s*.209,.976,0],[s*.148,1.037,0]);
    for(let j=-1;j<=1;j++) w.oval(gold,s*.162,.725+j*.082,.167,.019,.02,.018);
  }
  badge(w,.725,.166,gold,leather,.119);
  for(const f of sides) {
    w.oval(0xd99b55,0,.717,.214*f,.075,.079,.03);
    for(const s of sides) w.oval(coal,s*.035,.731,.241*f,.021,.012,.009,s*.36);
    w.oval(wood,0,.681,.241*f,.027,.02,.014);
  }
}
function staff(w) {
  handle(w,-.49,.806,.033,gold,wood);
  w.spike(gold,.045,[0,-.49,0],[0,-.58,0]);
  for(let j=0;j<3;j++) w.band(j===1?amethyst:gold,.684+j*.042,.058,.058,.021);
  for(const s of sides) {
    w.lock(gold,.048,[0,.75,0],[s*.178,.922,0],[s*.201,1.079,0],[s*.113,1.192,0]);
    w.lock(0x4a1a4f,.039,[0,.758,0],[s*.105,.875,0],[s*.12,1.001,0],[s*.157,1.113,0]);
    w.spike(gold,.026,[s*.185,.939,0],[s*.303,1.028,0]);
  }
  w.spike(gold,.012,[0,.887,0],[0,.957,0],.026);
  w.add(new T.OctahedronGeometry(.106,0).scale(1,1.43,1).translate(0,1.034,0),amethyst);
  w.oval(0xd3b791,0,.836,0,.091,.095,.083);
  for(const s of sides) for(const f of sides) w.oval(coal,s*.036,.845,f*.073,.03,.025,.014,s*.21);
  w.oval(0xffe5ae,0,.781,0,.06,.04,.071);
}
function bow(w) {
  handle(w,-.119,.119,.038,gold,wood);
  for(const s of sides) {
    const pt=(y,z)=>[0,s*y,z];
    w.line(wood,.033,pt(.105,0),pt(.256,.042),pt(.503,-.16),pt(.622,-.264),pt(.714,-.235));
    w.line(gold,.01,pt(.105,.032),pt(.256,.072),pt(.503,-.128),pt(.622,-.231),pt(.714,-.205));
    w.lock(0x39573b,.06,pt(.126,0),pt(.248,.039),pt(.359,-.016),pt(.452,.038));
    for(const f of sides) {
      w.line(gold,.008,[f*.046,s*.156,.02],[f*.054,s*.238,.033],[f*.041,s*.309,.018]);
      for(let i=0;i<3;i++) w.oval(gold,f*.049,s*(.193+i*.053),.03,.009,.034,.012,f*s*.47);
    }
    w.oval(gold,0,s*.689,-.248,.043,.05,.045);
    w.oval(0x208561,0,s*.689,-.222,.026,.037,.025);
  }
}
function dagger(w) {
  handle(w,-.139,.139,.034,silver,coal);
  edge(w,[[0,.142,.054,.03],[-.018,.269,.08,.031],[.009,.454,.063,.025],[.13,.657,0,0]],0x524865);
  w.lock(silver,.033,[-.127,.237,0],[-.083,.146,0],[.049,.148,0],[.182,.223,0]);
  for(const f of sides) w.line(amethyst,.009,[0,.2,.033*f],[-.018,.298,.033*f],[.022,.481,.021*f],[.099,.61,.009*f]);
  badge(w,.154,.026,silver,amethyst,.05);
  w.add(new T.TorusGeometry(.051,.013,8,24).translate(0,-.192,0),silver);
}

const designs={sword,hammer,staff,bow,dagger};
export function forge(w,kind) {
  w.joint('grip');
  designs[kind](w);
  const g=w.finish()[0][1];
  // เก็บธนูให้พ้นพื้นเมื่อแขนเหวี่ยงต่ำขณะวิ่ง
  if(kind==='bow') g.scale(1,.89,.44);
  return g;
}
