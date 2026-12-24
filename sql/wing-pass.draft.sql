-- ร่างเท่านั้น ยังไม่ได้รัน และโค้ดยังไม่อ่านคอลัมน์นี้
-- ใช้เมื่ออยากให้สิทธิ์ปีกติดกับบัญชีข้ามเครื่องและข้ามการรีสตาร์ต แทนใบผ่านด่านที่เก็บในเบราว์เซอร์
BEGIN;
ALTER TABLE listen_auth.accounts ADD COLUMN IF NOT EXISTS wings_at timestamptz;
COMMENT ON COLUMN listen_auth.accounts.wings_at IS 'เวลาที่เซิร์ฟเวอร์ยืนยันว่าผ่านด่านปีก ว่าง = ยังไม่ผ่าน';
COMMIT;
-- ย้อนกลับ: ALTER TABLE listen_auth.accounts DROP COLUMN wings_at;
