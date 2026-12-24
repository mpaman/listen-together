// ปกเพลงจาก YouTube · รูปเล็ก (mqdefault 320×180) พอสำหรับแถวเพลงเท่านั้น วางใหญ่กว่านั้นจะแตก
const SMALL_HEIGHT = 180;
const MISSING_WIDTH = 120; // คลิปที่ไม่มีรูปใหญ่ YouTube ส่งรูปเทา 120×90 มาแทน ไม่ได้ขึ้น error

export const coverOf = (videoId) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
export const bigCoverOf = (videoId) => `https://i.ytimg.com/vi_webp/${videoId}/hq720.webp`;

/** side = ความสูงที่จะแสดง (px) ใช้เลือกว่าต้องโหลดรูปใหญ่ไหม · ไม่มีรูปใหญ่ก็ถอยไปรูปเล็กเอง */
export function setCover(img, videoId, side) {
  const big = side * (globalThis.devicePixelRatio || 1) > SMALL_HEIGHT;
  img.onerror = null;
  img.onload = null;
  if (big) {
    const small = () => {
      img.onerror = null;
      img.onload = null;
      img.src = coverOf(videoId);
    };
    img.onerror = small;
    img.onload = () => img.naturalWidth <= MISSING_WIDTH && small();
  }
  img.src = big ? bigCoverOf(videoId) : coverOf(videoId);
  return img;
}

export function coverImg(videoId, side, { className = '', lazy = true } = {}) {
  const img = document.createElement('img');
  Object.assign(img, { className, alt: '', width: side, height: side, decoding: 'async' });
  if (lazy) img.loading = 'lazy'; // ต้องตั้งก่อน src ไม่งั้นโหลดทันที
  return setCover(img, videoId, side);
}

/** url ที่ใช้ได้จริงของรูปใหญ่ สำหรับที่ใช้เป็นพื้นหลัง CSS */
export async function loadedCover(videoId) {
  const img = new Image();
  setCover(img, videoId, SMALL_HEIGHT + 1);
  await new Promise((resolve) => {
    img.addEventListener('load', () => (img.naturalWidth > MISSING_WIDTH || img.src === coverOf(videoId)) && resolve());
    img.addEventListener('error', () => img.src === coverOf(videoId) && resolve());
  });
  return img.src;
}
