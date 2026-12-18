export const defaults = Object.freeze({
  multi:true, plusTwo:true, plusFour:true, upgrade:false, jump:false
});

export function numbered(card) {
  return /^[rbgy][0-9]$/.test(card);
}

export function canJump(s, card) {
  return s.rules?.jump && !s.pending && !s.drawn && numbered(card) && card === s.top;
}

export function canStack(rules, top, card) {
  if (top === '*4') return rules.plusFour && card === '*4';
  if (top[1] !== '+') return false;
  return card === '*4' ? rules.upgrade : rules.plusTwo && card[1] === '+';
}

export function playable(s, hand, card) {
  if (s.pending) return canStack(s.rules,s.top,card);
  if (card === '*4') return !hand.some(c => c[0] === s.suit);
  // ไพ่สัญลักษณ์ไม่มีเลข จึงยึดเลขของใบก่อนหน้าให้ลงต่อได้นอกจากสี
  if (numbered(card) && card[1] === s.beat) return true;
  return card === '*W' || card[0] === s.suit || (s.top[0] !== '*' && card[1] === s.top[1]);
}
