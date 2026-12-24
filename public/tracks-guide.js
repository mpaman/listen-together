// กล่องกติกาและกฎเสริมของโต๊ะ UNO กับตัวช่วยสร้างปุ่ม/รูปไพ่ที่ HUD ใช้ร่วมกัน
import { cardSheet, urlOf } from './uno-art.js';

export function element(tag, parent, text, cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

export function button(parent, text, run) {
  const b = element('button', parent, text);
  b.type = 'button';
  b.onclick = run;
  return b;
}

export function cardImage(parent, code, alt = '') {
  const image = element('img',parent,'');
  image.alt = alt;
  image.draggable = false;
  image.src = urlOf(cardSheet(code));
}

function ruleRow(parent, badge, heading, description) {
  const row = element('div',parent,'','rule-row');
  if (badge.length === 2) cardImage(row,badge);
  else element('b',row,badge);
  const copy = element('div',row,'');
  element('h3',copy,heading);
  element('p',copy,description);
}

function basics(body) {
  element('h3',body,'ใครไพ่หมดมือก่อน ชนะทันที','rule-lead');
  element('p',body,'เล่น 2–10 คน แจกคนละ 7 ใบ ดูตัวเลือกของรอบนี้ที่ “กฎเสริม”');
  const sample = element('div',body,'','rule-example');
  for (const [code, caption, alt] of [['r5','ไพ่กลาง','แดง 5'],['r9','สีเดียวกัน','แดง 9'],['b5','เลขเดียวกัน','น้ำเงิน 5']]) {
    const fig = element('figure',sample,'');
    cardImage(fig,code,alt);
    element('figcaption',fig,caption);
  }
  ruleRow(body,'1','เลือกไพ่ลง','จับคู่สี เลข 0–9 หรือสัญลักษณ์กับไพ่กลาง ในตัวอย่างนี้ลงแดง 9 หรือน้ำเงิน 5 ได้');
  ruleRow(body,'2','ถ้าลงไม่ได้ ให้จั่ว 1 ใบ','ถ้าใบที่จั่วลงได้ จะลงใบนั้นเลยหรือกดผ่านก็ได้ ถ้าลงไม่ได้ เกมจะข้ามตาให้');
  ruleRow(body,'3','หุบไพ่และดูไพ่','แตะกองไพ่เพื่อเปิดค้างไว้ หรือกดค้างเพื่อดูแล้วปล่อยให้หุบเอง บนคอมใช้ Space ได้');
  ruleRow(body,'4','หมุนดูรอบโต๊ะ','ลากเพื่อหมุน เลื่อนล้อเมาส์หรือถ่างสองนิ้วเพื่อซูม ไพ่ในมือเพื่อนเห็นแค่หลังไพ่ทุกมุม');
}

function specials(body) {
  for (const row of [
    ['rS','ข้ามตา','คนถัดไปเสียตา 1 ครั้ง'],
    ['bR','ย้อนทิศ','สลับทิศการเล่น ถ้าเล่น 2 คน คุณได้ลงอีกครั้ง'],
    ['g+','จั่ว 2 ใบ','เพิ่มโทษจั่ว 2 ใบให้คนถัดไป'],
    ['*W','เลือกสี','ลงได้ทุกสี แล้วเลือกสีที่คนถัดไปต้องเล่น'],
    ['*4','เลือกสีและจั่ว 4 ใบ','ใช้เมื่อไม่มีสีตรง หรือเมื่อต่อโทษได้ เลือกสีใหม่และเพิ่มโทษจั่ว 4 ใบ']
  ]) ruleRow(body,...row);
  element('p',body,'หลังไพ่พิเศษ ลงได้ทั้งสีปัจจุบันและเลขของใบก่อนหน้า เช่น แดง 5 แล้วแดง +2 คนถัดไปลง 5 สีไหนก็ได้ · จั่วตามโทษแล้วเสียตา ต่อโทษได้เฉพาะคู่ที่เปิดใน “กฎเสริม”','rule-tip');
}

function lastCard(body) {
  element('h3',body,'เหลือ 2 ใบ เตรียมประกาศ','rule-lead');
  ruleRow(body,'1','กด “ประกาศ UNO”','กดก่อนลงใบรองสุดท้าย พอเหลือใบเดียว ป้ายชื่อจะเปลี่ยนเป็นสีเขียว');
  ruleRow(body,'2','ลืมกด ยังแก้ตัวได้','รีบกด “UNO!” ก่อนเพื่อนจับ');
  const demo = element('div',body,'','rule-demo');
  element('strong',demo,'DJ6 ไม่ได้ประกาศ');
  element('b',demo,'จับ DJ6 +2');
  ruleRow(body,'3','เห็นป้ายแดง กดจับได้เลย','ทุกคนที่เล่นอยู่จับได้โดยไม่ต้องรอถึงตา คนที่ลืมต้องจั่วเพิ่ม 2 ใบ');
  element('p',body,'หมดสิทธิ์จับเมื่อเจ้าตัวประกาศ หรือผู้เล่นถัดไปลงไพ่หรือจั่ว','rule-tip');
}

// แยกจาก HUD ที่วาดใหม่ทุกตา เพื่อให้เปิดอ่านหน้าเดิมได้ระหว่างคนอื่นลงไพ่
export function createGuide(container) {
  const dialog = element('dialog',container,'','track-guide');
  dialog.setAttribute('aria-label','กติกา UNO');
  dialog.addEventListener('keydown', e => e.stopPropagation());
  const head = element('header',dialog,'');
  element('h2',head,'กติกา UNO');
  button(head,'ปิด',() => dialog.close());
  const nav = element('div',dialog,'','rule-nav');
  const body = element('div',dialog,'','rule-body');
  body.tabIndex = 0;
  function select(active,draw) {
    for (const item of nav.children) item.setAttribute('aria-pressed',String(item === active));
    body.replaceChildren();
    draw(body);
    body.scrollTop = 0;
  }
  for (const [title,draw] of [['วิธีเล่น',basics],['ไพ่พิเศษ',specials],['เหลือ 1 ใบ',lastCard]]) {
    const item = button(nav,title,() => select(item,draw));
  }
  return {
    show() {
      select(nav.firstChild,basics);
      dialog.showModal();
    },
    close() { if (dialog.open) dialog.close(); }
  };
}

const optionsList = [
  ['multi','เลขเดียวกันหลายใบ','เลือกใบแรกที่ลงได้ แล้วแตะเพิ่มทีละใบ สีใบสุดท้ายเป็นสีถัดไป'],
  ['plusTwo','ต่อ +2 ด้วย +2','ส่งโทษต่อ เช่น +2 สองใบรวมเป็นจั่ว 4'],
  ['plusFour','ต่อ +4 ด้วย +4','เลือกสีใหม่ทุกครั้งที่ต่อ +4'],
  ['upgrade','ใช้ +4 ทับ +2','เปลี่ยนโทษจาก 2 เป็น 6 ห้ามใช้ +2 ทับ +4'],
  ['jump','แทรกไพ่เลขที่เหมือนกัน','นอกตาก็ลงได้ 1 ใบเมื่อตรงทั้งสีและเลข ยกเว้นตอนรอรับโทษหรือเลือกไพ่ที่จั่ว']
];

export function tableOptions(container,send) {
  const dialog = element('dialog',container,'','track-guide track-options');
  dialog.setAttribute('aria-label','กฎเสริม');
  dialog.addEventListener('keydown',e => e.stopPropagation());
  const head = element('header',dialog,'');
  element('h2',head,'กฎเสริม');
  button(head,'ปิด',() => dialog.close());
  const body = element('div',dialog,'','rule-body');
  const note = element('p',body,'','rule-tip');
  const items = optionsList.map(([key,title,hint]) => {
    const row = element('label',body,'','rule-row');
    const copy = element('div',row,'');
    element('strong',copy,title);
    element('p',copy,hint);
    const input = element('input',row,'');
    input.type = 'checkbox';
    input.name = key;
    input.setAttribute('role','switch');
    input.setAttribute('aria-label',title);
    input.onchange = () => send('rule',{key,value:input.checked});
    return input;
  });
  element('p',body,'เมื่อต่อโทษ ใช้ +4 ได้แม้มีสีตรง ผู้รับโทษเลือกจั่วทั้งหมดแล้วเสียตาได้เสมอ','rule-tip');
  return {
    show:() => dialog.showModal(),
    sync(state,host,visible) {
      if (!visible) return dialog.close();
      const edit = host && !state.live;
      note.textContent = state.live ? 'ล็อกกฎจนกว่าจะจบรอบ' : edit ? 'เปิดหรือปิดได้ก่อนเริ่มเกม ทุกคนเห็นทันที' : 'เจ้าของโต๊ะเป็นผู้เลือกกฎก่อนเริ่มเกม';
      for (const input of items) {
        input.checked = Boolean(state.rules?.[input.name]);
        input.disabled = !edit;
      }
    }
  };
}
