// ตัวเลือกแต่งตัวละคร: ชื่อ ลำดับ และสีของแต่ละส่วน (ลำดับ = ลำดับแท็บในหน้าโปรไฟล์)
// ความหมายของตัวเลขดู lounge-model.js § แต่งตัว · จำนวนต้องตรงกับ LOOK_PARTS
// หน้า/สีผิวไม่มี: หน้าโมเดลวาดอยู่ใน texture เดียวกับผม ย้อมสีผิวจะย้อมผมกับตาไปด้วย
import { BODY_COLORS } from './lounge-avatar.js';
import { BACK_NAMES } from './lounge-outfit.js';
import { CLASSES } from './lounge-model.js';

const COLOR_NAMES = ['สีเดิม', 'แดง', 'ฟ้า', 'เขียว', 'เหลืองทอง', 'ม่วงชมพู', 'ฟ้าอ่อน', 'ส้ม', 'เทา', 'เขียวเข้ม', 'ม่วงเข้ม'];
const HAT_NAMES = ['ของตัวละคร', 'ไหมพรม', 'แก๊ป', 'ปาร์ตี้', 'หูแมว', 'หูฟัง', 'มงกุฎ', 'ไม่ใส่'];
const swatch = index => (index > 0 ? `#${BODY_COLORS[index - 1].toString(16).padStart(6, '0')}` : null);

// back: true = ของอยู่ด้านหลัง ต้องหันหลังให้ดูตอนเลือก
export const LOOK_OPTIONS = [
  { key: 'cls', label: 'ตัวละคร', names: CLASSES.map(c => c.name) },
  { key: 'body', label: 'สีเสื้อ', names: COLOR_NAMES, swatch },
  { key: 'outfit', label: 'ผ้าคลุม', names: COLOR_NAMES, swatch, back: true },
  { key: 'hat', label: 'หมวก', names: HAT_NAMES },
  { key: 'back', label: 'หลัง', names: BACK_NAMES, back: true },
];

// ใส่ของบนหลังอยู่ โมเดลจะซ่อนผ้าคลุม เปลี่ยนสีแล้วไม่เห็นผล ต้องบอกไว้
export const capeHidden = look => Boolean(look.back);
