import test from 'node:test';
import assert from 'node:assert/strict';
import { table, act, view, fits, look } from '../server/tracks.js';

function make(n,rules={}) {
  const t = table();
  for (let i=0; i<n; i++) assert.ok(act(t,String(i),'P'+i,{type:'join'}));
  for(const [key,value] of Object.entries(rules)) assert.ok(act(t,'0','',{type:'rule',key,value}));
  assert.equal(act(t,'1','',{type:'start'}),false);
  assert.ok(act(t,'0','',{type:'start'}));
  return t;
}
const doMove = (t,type,extra={}) => act(t,t.turn,'',{type,version:t.version,...extra});
for (let n=2; n<=10; n++) test(n+' คน เล่นจนหมดมือ', () => {
  const t = make(n);
  assert.equal(view(t,'guest').hand.length,0);
  assert.ok(view(t,'0').players.every(p => p.count === 7 && !p.hand));
  assert.equal(act(t,'guest','',{type:'join'}),false);
  for (let i=0; t.live && i<3000; i++) {
    const h = view(t,t.turn).hand;
    const index = h.findIndex((c,j) => fits(t,h,c) && (!t.drawn || j===h.length-1));
    assert.ok(index < 0 ? doMove(t,'draw') : doMove(t,'play',{index,suit:'b',call:true}));
    assert.equal(t.deck.length+t.pile.length+t.players.reduce((s,p)=>s+p.hand.length,0),112);
  }
  assert.ok(!t.live);
  const winner = t.players.find(p => !p.hand.length);
  assert.equal(t.notice,winner.name+' ชนะรอบนี้');
  assert.equal(t.turn,null);
});
test('เลข 0 ถึง 9 ครบทุกสีและไม่มีแต้ม', () => {
  const t = make(10);
  const all = [...t.deck,...t.pile,...t.players.flatMap(p => p.hand)];
  for (const suit of 'rbgy') {
    for (let digit=0; digit<=9; digit++) assert.equal(all.filter(c => c === suit+digit).length,2);
  }
  assert.ok(view(t,'0').players.every(p => !('score' in p)));
});
test('ต่อเลขข้ามสีได้โดยไม่คิดแต้มและจบทันทีเมื่อลงใบสุดท้าย', () => {
  const t = make(2);
  t.turn = '0';
  t.pile = ['r0'];
  t.suit = 'r';
  t.players[0].hand = ['b0','b9'];
  assert.ok(doMove(t,'play',{index:0,call:true}));
  assert.ok(!('score' in t.players[0]));
  t.players[1].hand = ['b1','g7'];
  assert.ok(doMove(t,'play',{index:0,call:true}));
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(t.live,false);
  assert.equal(t.notice,'P0 ชนะรอบนี้');
  assert.equal(doMove(t,'draw'),false);
});
test('ออกกลางตาและยุบโต๊ะ', () => {
  const t=make(3);
  doMove(t,'leave');
  assert.ok(view(t,t.turn).hand.length);
  doMove(t,'leave');
  assert.equal(t.live,false);
  assert.equal(t.players.length,1);
});
test('ห้ามลงซ้ำ ห้ามบวกสี่เมื่อมีสีตรง และจับลืมประกาศ', () => {
  const t=make(3,{plusTwo:false});
  t.turn='0';
  t.suit='r';
  t.players[0].hand=['*4','r+'];
  assert.equal(doMove(t,'play',{index:0,suit:'g'}),false);
  assert.ok(doMove(t,'play',{index:1}));
  assert.equal(t.players[1].hand.length,9);
  assert.equal(t.turn,'2');
  assert.equal(doMove(t,'draw',{version:0}),false);
  assert.ok(doMove(t,'catch'));
  assert.equal(t.players[0].hand.length,3);
});
test('ย้อนทิศสองคนและเลือกสี', () => {
  const t=make(2);
  t.turn='0';
  t.players[0].hand=['rR','*W'];
  t.suit='r';
  assert.ok(doMove(t,'play',{index:0,call:true}));
  assert.equal(t.turn,'0');
  assert.equal(t.exposed,null);
  assert.equal(doMove(t,'play',{index:0}),false);
  assert.ok(doMove(t,'play',{index:0,suit:'b'}));
  assert.equal(t.suit,'b');
});

function missedCall() {
  const t = make(3);
  t.turn='0';
  t.players[0].hand=['r1','b2'];
  t.players[1].hand=['r5','g2','y7'];
  t.suit='r';
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(view(t,'2').exposed,'0');
  return t;
}
test('จับคนลืมได้ครั้งเดียว ผู้จับไม่ต้องเป็นเจ้าของตา', () => {
  const t=missedCall();
  const a={type:'catch',version:t.version};
  assert.equal(act(t,'guest','',a),false);
  assert.equal(act(t,'0','',a),false);
  assert.ok(act(t,'2','',a));
  assert.equal(t.turn,'1');
  assert.equal(t.players[0].hand.length,3);
  assert.equal(t.exposed,null);
  assert.equal(doMove(t,'catch'),false);
  assert.equal(act(t,'0','',{...a,type:'call'}),false);
});
test('ประกาศทันหลังลงไพ่ ป้องกันการจับได้', () => {
  const t=missedCall();
  assert.ok(act(t,'0','',{type:'call',version:t.version}));
  assert.equal(doMove(t,'catch'),false);
  assert.equal(t.players[0].hand.length,1);
});
for (const type of ['play','draw']) test('หมดสิทธิ์จับหลังคนถัดไป '+type, () => {
  const t=missedCall();
  assert.ok(doMove(t,type,{index:0}));
  assert.equal(t.exposed,null);
  assert.equal(doMove(t,'catch'),false);
  assert.equal(t.players[0].hand.length,1);
});

const rule = (t,key,value,id='0') => act(t,id,'',{type:'rule',key,value});
function round(rules={}) {
  const t = make(3,rules);
  t.turn='0';
  t.pile=['r5'];
  t.beat='5'; // ไพ่เปิดโต๊ะสุ่มเลขไว้ ไม่ตั้งให้ตรงใบบน เทสต์จะล้มเมื่อสุ่มได้เลข 7
  t.suit='r';
  t.players[0].hand=['r7','b7','g7','*4'];
  t.players[1].hand=['r5','b5','r+','*4'];
  t.players[2].hand=['y+','*4','g9'];
  return t;
}
test('เจ้าของตั้งกฎก่อนเริ่ม คนอื่นดูได้และรับสิทธิ์เมื่อเจ้าของออก', () => {
  const t=table();
  for(const id of ['0','1','2']) act(t,id,id,{type:'join'});
  assert.deepEqual(view(t,'1').rules,{multi:true,plusTwo:true,plusFour:true,upgrade:false,jump:false});
  assert.equal(rule(t,'multi',false,'1'),false);
  assert.equal(rule(t,'jump',1),false);
  assert.equal(rule(t,'__proto__',true),false);
  assert.ok(rule(t,'jump',true));
  assert.ok(view(t,'1').rules.jump);
  act(t,'0','',{type:'leave'});
  assert.ok(rule(t,'multi',false,'1'));
  assert.ok(act(t,'1','',{type:'start'}));
  assert.equal(rule(t,'jump',false,'1'),false);
  assert.equal(table().rules.jump,false);
});
test('ลงหลายใบตามลำดับที่เลือก เหลือใบเดียวต้องประกาศ', () => {
  const t=round();
  assert.ok(doMove(t,'play',{index:0,extra:[2,1]}));
  assert.deepEqual(t.pile,['r5','r7','g7','b7']);
  assert.equal(t.suit,'b');
  assert.equal(t.exposed,'0');
  assert.equal(t.turn,'1');
  assert.ok(doMove(t,'catch'));
  assert.equal(t.players[0].hand.length,3);
});
test('เลขเดียวกันลงหมดได้ทันทีและจบรอบแล้วเปลี่ยนกฎได้', () => {
  const t=round();
  t.players[0].hand.pop();
  assert.ok(doMove(t,'play',{index:0,extra:[1,2]}));
  assert.equal(t.live,false);
  assert.ok(rule(t,'multi',false));
});
test('ห้ามลงซ้ำ ผิดเลข ผิดใบแรก ไพ่พิเศษ หรือหลายใบหลังจั่ว', () => {
  const t=round();
  for(const extra of [[0],[1,1],[3],[99],['1'],{}]) assert.equal(doMove(t,'play',{index:0,extra}),false);
  assert.equal(doMove(t,'play',{index:1,extra:[0]}),false);
  assert.equal(doMove(round({multi:false}),'play',{index:0,extra:[1]}),false);
  t.drawn=true;
  t.players[0].hand[3]='r7';
  assert.equal(doMove(t,'play',{index:3,extra:[0]}),false);
  assert.equal(t.pile.length,1);
});
test('ต่อ +2 แล้วจั่วสี่และข้ามตา ห้าม +4 ทับถ้าไม่ได้เปิด', () => {
  const t=round();
  t.players[0].hand[0]='r+';
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(t.pending,2);
  assert.equal(doMove(t,'play',{index:0}),false);
  assert.equal(doMove(t,'play',{index:3,suit:'b'}),false);
  assert.ok(doMove(t,'play',{index:2}));
  assert.equal(t.pending,4);
  assert.ok(doMove(t,'draw'));
  assert.equal(t.players[2].hand.length,7);
  assert.equal(t.pending,0);
  assert.equal(t.turn,'0');
});
test('เปิด +4 ทับ +2 และต่อ +4 แบบสะสม ห้ามลดโทษ', () => {
  const t=round({upgrade:true,plusTwo:false});
  t.players[0].hand[0]='r+';
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(doMove(t,'play',{index:2}),false);
  assert.ok(doMove(t,'play',{index:3,suit:'g'}));
  assert.equal(t.pending,6);
  assert.equal(doMove(t,'play',{index:0}),false);
  assert.ok(doMove(t,'play',{index:1,suit:'b'}));
  assert.equal(t.pending,10);
  assert.equal(t.suit,'b');
  assert.ok(doMove(t,'draw'));
  assert.equal(t.players[0].hand.length,13);
});
test('ปิด +4 หรือเล่นใบสุดท้าย เก็บโทษทันที', () => {
  for(const winning of [false,true]){
    const t=round({plusFour:winning});
    t.players[0].hand=winning?['*4']:['*4','b7'];
    assert.ok(doMove(t,'play',{index:0,suit:'y'}));
    assert.equal(t.pending,0);
    assert.equal(t.live,!winning);
    assert.equal(t.players[1].hand.length,8);
  }
});
test('แทรกได้เฉพาะเลขและสีเดียวกัน ทีละใบ แล้วเดินต่อจากผู้แทรก', () => {
  const t=round({jump:true});
  const jump=(index,extra=[])=>act(t,'1','',{type:'play',index,extra,version:t.version});
  assert.equal(jump(1),false);
  assert.equal(jump(0,[1]),false);
  t.drawn=true;
  assert.equal(jump(0),false);
  t.drawn=false;
  t.pending=2;
  assert.equal(jump(0),false);
  t.pending=0;
  assert.ok(jump(0));
  assert.equal(t.turn,'2');
  const other=round();
  assert.equal(act(other,'1','',{type:'play',index:0,version:other.version}),false);
});

for (const top of ['r+','rS','rR','*W','*4']) test('หลัง ' + top + ' ยังลงตามเลขใบก่อนหน้าได้', () => {
  const t=make(3,{plusTwo:false,plusFour:false});
  t.turn='0';
  t.suit='r';
  t.players[0].hand=['r5','g1','g2'];
  assert.ok(doMove(t,'play',{index:0}));
  t.players[1].hand=[top,'y1','y2'];
  assert.ok(doMove(t,'play',{index:0,suit:'g'}));
  // กองถูกสับกลับเข้าสำรับจนเหลือใบบน เลขก่อนหน้าต้องไม่หาย
  t.pile=[top];
  const p=t.players.find(x => x.id === t.turn);
  p.hand=['b5','b6','y7'];
  assert.equal(view(t,p.id).beat,'5');
  assert.equal(doMove(t,'play',{index:1}),false);
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(t.suit,'b');
});
test('มีโทษค้างต้องรับหรือต่อก่อน แล้วคนถัดไปลงตามเลขก่อนหน้าได้', () => {
  const t=round();
  t.players[0].hand=['r5','r+','b1','b2'];
  t.players[1].hand=['b5','y1','y2'];
  t.players[2].hand=['g5','g9','y2'];
  assert.ok(doMove(t,'play',{index:0}));
  t.turn='0';
  assert.ok(doMove(t,'play',{index:0}));
  assert.equal(doMove(t,'play',{index:0}),false);
  assert.ok(doMove(t,'draw'));
  assert.equal(doMove(t,'play',{index:1}),false);
  assert.ok(doMove(t,'play',{index:0}));
});

test('ท่าหุบและเปิดไพ่ส่งต่อได้โดยไม่เผยไพ่และไม่ขัดตาที่กำลังเล่น', () => {
  const t = make(3), version = t.version;
  assert.ok(view(t,'0').players.every(p => p.open === false));
  assert.deepEqual(look(t,'0',{ open:true, hand:['x'] }),{ id:'0', open:true });
  assert.equal(t.version,version);
  const seen = view(t,'1').players[0];
  assert.deepEqual(Object.keys(seen).sort(),['count','id','name','open']);
  for (const bad of [null,{},{ open:'yes' }]) assert.equal(look(t,'0',bad),null);
  assert.equal(look(t,'guest',{ open:true }),null);
  assert.equal(look(table(),'0',{ open:true }),null);
});
