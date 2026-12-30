# Google Login สำหรับเว็บฟังเพลง

เข้าด้วยปุ่ม Google Identity Services แบบป๊อปอัป ใช้บัญชี Google ส่วนตัวเดิมได้ ใช้ Client ID ประเภท Web application ของเว็บเพลงโดยเฉพาะ ไม่ต้องใส่ Client Secret หรือขอสิทธิ์อ่าน YouTube, Drive หรือข้อมูลเว็บอื่น

เมื่อเปิดระบบบัญชี ฟังคนเดียว หัวใจ เพลย์ลิสต์ และคลังต้องล็อกอินเท่านั้น (เซิร์ฟเวอร์ปฏิเสธห้องฟังคนเดียวของผู้ที่ไม่ล็อกอินด้วย) เข้าห้องเพื่อนด้วยชื่อเล่นได้เหมือนเดิม ถ้าเซิร์ฟเวอร์ยังไม่ตั้งค่า Google ทุกอย่างใช้ได้โดยเก็บในเบราว์เซอร์

## ทดลองในเครื่อง

1. ไปที่ [Google Auth Platform](https://console.cloud.google.com/auth/clients) เลือกโปรเจกต์สำหรับทดลองเว็บเพลง ตั้ง Branding และ Audience หากยังไม่เคยตั้ง ถ้าอยู่ในโหมดทดสอบให้เพิ่มบัญชีทดสอบตามการตั้งค่าของโปรเจกต์
2. เลือก Create client → Web application ใส่ Authorized JavaScript origins เป็น `http://localhost` และ `http://localhost:3000` ไม่มี path หรือ query หากใช้พอร์ตอื่น ให้เพิ่ม origin พร้อมพอร์ตนั้น และแก้ PORT กับ ACCOUNT_ORIGIN ให้ตรงกัน ปุ่มแบบป๊อปอัปของเว็บนี้ไม่มี redirect URI สำหรับ Google
3. เพิ่มค่าต่อไปนี้ในไฟล์ `.env` เดิม โดยคงค่าเพลงและพอร์ตเดิมไว้ อย่าใส่ข้อมูลลับใน Git

```dotenv
GOOGLE_CLIENT_ID=ใส่ค่าเว็บไคลเอนต์จากGoogle.apps.googleusercontent.com
ACCOUNT_ORIGIN=http://localhost:3000
ACCOUNT_STORE=memory
```

4. ใช้ `npm start` แล้วเปิด [ห้องทดลอง](http://localhost:3000/?room=logintest) ด้วย localhost ตรงตาม origin ห้ามสลับไปใช้ 127.0.0.1 แทน หากมีเซิร์ฟเวอร์เก่าอยู่ให้เลือกพอร์ตทดลองแยก
5. กดปุ่ม Google แล้วเลือกบัญชี บัญชีใหม่รับชื่อและชุดที่ใช้อยู่ในเครื่องมาให้ ครั้งต่อไปกดเข้าฟังได้เลย ชื่อบันทึกเมื่อเข้าฟัง ชุดบันทึกทันทีที่เปลี่ยน ออกจากบัญชีได้ที่หน้าเข้าห้องหรือไอคอนบัญชีบนแถบหัว การออกจากเว็บนี้ไม่ออกจาก Gmail
6. ทดลองสองแท็บและอีกเบราว์เซอร์หนึ่งด้วยบัญชีเดียวกัน โปรไฟล์ต้องเหมือนกัน การออกจากระบบมีผลทุกแท็บในเซสชันนั้น เครื่องอื่นยังใช้ได้ โหมด memory ใช้ได้เฉพาะ localhost ที่ไม่ใช่ production และข้อมูลหายเมื่อปิดเซิร์ฟเวอร์

## ตั้งค่าเก็บถาวร

- รอเจ้าของยืนยันก่อนรัน [sql/accounts.sql](sql/accounts.sql) บนฐาน PostgreSQL สำหรับเว็บเพลง สคริปต์สร้างสคีมา listen_auth แยกจากคลังเพลง ใช้บัญชี DB ที่เข้าถึงเฉพาะสคีมาที่จำเป็น ห้ามใช้ service role หรือฐานของเว็บอื่น
- ฐานสำหรับพัฒนาใช้แล้วตั้งแต่ 2026-12-18: Neon โปรเจกต์ `listen-together` (สิงคโปร์) สาขา `development` ฐาน `listen_together` เว็บเชื่อมด้วย role `listen_app` แบบ pooled และ `sslmode=verify-full` เว็บจริงให้แยกสาขาหรือโปรเจกต์
- ตั้งฐานใหม่ให้รัน sql/accounts.sql ด้วยเจ้าของฐาน แล้วสร้าง `listen_app` ด้วย `CREATE ROLE ... LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE` (Neon รับเฉพาะรหัสผ่านแบบข้อความตรง ไม่รับ SCRAM hash) และให้สิทธิ์เท่านี้:

```sql
GRANT CONNECT ON DATABASE listen_together TO listen_app;
GRANT USAGE ON SCHEMA listen_auth TO listen_app;
GRANT SELECT, INSERT (google_sub), UPDATE (name, look, avatar, last_login) ON listen_auth.accounts TO listen_app;
GRANT SELECT, INSERT, DELETE ON listen_auth.sessions TO listen_app;
GRANT SELECT, INSERT, UPDATE ON listen_auth.libraries TO listen_app;
GRANT SELECT, INSERT, UPDATE ON listen_auth.plays TO listen_app;
```

- ตั้ง ACCOUNT_DATABASE_URL บนเซิร์ฟเวอร์และนำ ACCOUNT_STORE=memory ออก ใช้การเชื่อมต่อที่ตรวจใบรับรอง TLS ตามผู้ให้บริการฐานข้อมูล สำหรับเว็บจริงใช้ ACCOUNT_ORIGIN เป็น HTTPS ที่ตรงกับ origin ของเว็บจริงและใช้ Google Cloud project สำหรับ production แยกจากการพัฒนา
- เซิร์ฟเวอร์ตรวจลายเซ็น issuer, audience, เวลา และ nonce ก่อนสร้างบัญชีจาก Google sub ใช้ cookie HttpOnly อายุ 7 วัน เก็บเฉพาะ hash ของ session ในฐานข้อมูล ไม่มีการเก็บอีเมลหรือรูป Google คลังเพลงและการตั้งค่าเก็บแยกบัญชีละหนึ่งแถว ดู MUSIC.md
- รุ่นนี้ใช้เซิร์ฟเวอร์เดียว หากเพิ่มหลาย instance ต้องย้ายการตรวจ nonce และการตัด socket ข้าม instance ไปใช้กลไกส่วนกลาง
- หากไม่มีค่า Client ID หรือการตั้งค่าที่จำเป็น ระบบจะแสดงทางเข้า Guest เดิม ตรวจสถานะด้วย GET /api/auth/me จาก origin เดียวกัน โดยไม่ส่งผลตอบกลับที่มีข้อมูลบัญชีไปที่อื่น
- ทดสอบอัตโนมัติด้วย `node --test test/accounts.test.js` และ `npm test` ใช้กุญแจจำลองและหน่วยความจำ ต้องทดสอบ Google และ PostgreSQL จริงแยกหลังตั้งค่า

[เอกสารตั้งค่า Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) · [การตรวจ ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
