-- สคีมาส่วนตัวของเว็บเพลง แยกจากระบบกระเป๋าเงิน
BEGIN;
CREATE SCHEMA IF NOT EXISTS listen_auth;
REVOKE ALL ON SCHEMA listen_auth FROM PUBLIC;
CREATE TABLE IF NOT EXISTS listen_auth.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub text UNIQUE NOT NULL,
  name text NOT NULL DEFAULT '',
  look jsonb,
  last_login timestamptz NOT NULL DEFAULT now()
);
-- รูปโปรไฟล์: สัตว์ที่เลือก (a:<สัตว์>:<สี>) หรือรูป JPEG ย่อแล้วแบบ data URL · ว่าง = แจกตามชื่อ
ALTER TABLE listen_auth.accounts ADD COLUMN IF NOT EXISTS avatar text
  CONSTRAINT accounts_avatar_size CHECK (length(avatar) <= 24000);
CREATE TABLE IF NOT EXISTS listen_auth.sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES listen_auth.accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
-- คลังเพลงและการตั้งค่า บัญชีละหนึ่งแถว · revision กันสองเครื่องเขียนทับกัน
CREATE TABLE IF NOT EXISTS listen_auth.libraries (
  account_id uuid PRIMARY KEY REFERENCES listen_auth.accounts(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  library jsonb NOT NULL CHECK (jsonb_typeof(library) = 'object'),
  prefs jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(prefs) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON listen_auth.libraries FROM PUBLIC;
-- ยอดฟังรายวัน แยกแถวตามเครื่อง: แต่ละเครื่องเขียนยอดสะสมของตัวเอง แล้วบวกกันตอนอ่าน ส่งซ้ำจึงไม่นับซ้ำ
CREATE TABLE IF NOT EXISTS listen_auth.plays (
  account_id uuid NOT NULL REFERENCES listen_auth.accounts(id) ON DELETE CASCADE,
  day date NOT NULL,
  video_id text NOT NULL CHECK (length(video_id) = 11),
  device text NOT NULL CHECK (length(device) <= 40),
  title text NOT NULL CHECK (length(title) <= 300),
  channel text NOT NULL DEFAULT '' CHECK (length(channel) <= 200),
  length_sec integer,
  heard_at bigint NOT NULL DEFAULT 0 CHECK (heard_at >= 0),
  rounds integer NOT NULL DEFAULT 0 CHECK (rounds >= 0),
  heard_sec integer NOT NULL DEFAULT 0 CHECK (heard_sec >= 0),
  PRIMARY KEY (account_id, day, video_id, device)
);
REVOKE ALL ON listen_auth.plays FROM PUBLIC;
CREATE INDEX IF NOT EXISTS listen_session_expiry ON listen_auth.sessions(expires_at);
CREATE INDEX IF NOT EXISTS listen_session_owner ON listen_auth.sessions(account_id);
COMMIT;
