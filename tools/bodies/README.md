# ปั้นตัวละครของเว็บ
- `sdf.py` รูปทรง · `human.py` ร่างชายหญิงและน้ำหนักกระดูก · `wear.py` โครงชุดและผม · `pack.py` ไฟล์ `.bin`
- สร้าง: `bash tools/bodies/build.sh build_body.py m f` · `build_hair.py short bob` · `build_wear.py base-m base-f`
- ดูภาพ: `node tools/bodies/lab-server.mjs` แล้ว `bash tools/bodies/shot.sh out.jpg '[{"sex":"f","hair":"bob","pose":"run2","yaw":60}]' cols=6`
- ในเว็บ: `public/people-pack.js` (กระดูก) `people-material.js` (สี) `people-face.js` (หน้า)
