"""ร่างคนชายและหญิง: ข้อต่อ รูปทรง และน้ำหนักกระดูก ใช้ร่วมกับทุกชุด
หน่วยเป็นของโมเดลก่อนย่อ .72 · +x ซ้ายของตัว · +y ขึ้น · +z หน้า · ปั้นในท่า A (แขนลง 50 องศา)"""
import numpy as np
from sdf import *
from sdf import _len

THIGH, SHIN = .2271 * 1.62, .1494 * 1.78  # ต้องตรงกับ lounge-motion-pose.js
TALL = THIGH + SHIN - .2271 * 1.49 - .1494 * 1.62
FLOOR = -.2035 - TALL
ARM_DOWN = np.radians(50)
UPPER, FORE = .2425 * 1.18, .2595 * 1.19
D = np.array([np.cos(ARM_DOWN), -np.sin(ARM_DOWN), 0])   # ทิศแขนซ้าย
BACKHAND = np.array([np.sin(ARM_DOWN), np.cos(ARM_DOWN), 0])  # หลังมือ
SHOULDER = np.array([.212, 1.107, 0]); ELBOW = SHOULDER + D * UPPER; WRIST = ELBOW + D * FORE
HIP = np.array([.171, .519, 0]); KNEE = HIP - [0, THIGH, 0]; ANKLE = KNEE - [0, SHIN, 0]
HEAD = np.array([0, 1.241, 0]); SKULL = HEAD + [0, .375, .012]

BONES = ['hips', 'spine', 'chest', 'head'] + [b + s for s in 'lr' for b in
         ('upperarm', 'lowerarm', 'wrist', 'upperleg', 'lowerleg', 'foot', 'shoulderhalf', 'elbowhalf', 'hiphalf', 'kneehalf')] + ['cape1', 'cape2', 'cape3', 'tail1', 'tail2'] + [a + b for a in ('skirt', 'hem') for b in ('fl', 'fr', 'bl', 'br')]
IDX = {b: i for i, b in enumerate(BONES)}

# (y, cx, cz, ครึ่งกว้าง, ครึ่งลึก)
TORSO = {
    'm': [(.42, 0, -.006, .150, .112), (.48, 0, -.008, .194, .138), (.56, 0, -.004, .205, .140), (.66, 0, 0, .186, .128), (.76, 0, .004, .184, .126),
          (.88, 0, .006, .208, .138), (.99, 0, .004, .226, .140), (1.08, 0, -.004, .205, .118), (1.15, 0, -.012, .130, .090), (1.19, 0, -.012, .085, .078)],
    'f': [(.42, 0, -.008, .158, .118), (.48, 0, -.014, .206, .148), (.55, 0, -.012, .214, .146), (.66, 0, 0, .166, .118), (.745, 0, .004, .150, .110),
          (.86, 0, .008, .174, .122), (.97, 0, .008, .194, .126), (1.07, 0, -.004, .180, .106), (1.145, 0, -.012, .112, .080), (1.19, 0, -.012, .072, .068)],
}
ARM_R = {'m': (.078, .074, .058, .058, .044), 'f': (.064, .060, .049, .049, .037)}
LEG_R = {'m': (.122, .112, .080, .082, .080, .056), 'f': (.126, .113, .076, .076, .072, .049)}

def at_arm(t): return SHOULDER + D * t
def leg_line(sex):
    x = .134 if sex == 'm' else .136
    return [np.array(p) for p in ((x, .50, -.004), (x + .012, .33, .004), (x + .024, KNEE[1] + .015, .010), (x + .028, KNEE[1] - .05, .0), (x + .029, KNEE[1] - .13, -.012), (.166, ANKLE[1], -.018))]

def torso(sex, yoke=True):
    """yoke = เนื้อบ่าจากคอถึงไหล่ ไหล่จึงลาดลง ไม่โป่งเป็นสองลูกข้างคอ"""
    f = slices(TORSO[sex], 2.3)
    if yoke:
        k = 1 if sex == 'm' else .90
        f = union(f, mirror(cone((.060, 1.122, -.012), (.186 * k, 1.104, -.004), .046 * k, .044 * k)), k=.05)
    if sex == 'f':
        f = union(f, mirror(ball((.082, .955, .082), (.080, .078, .064))), k=.06)
    else:
        f = union(f, mirror(ball((.088, 1.005, .070), (.100, .070, .068))), k=.07)
    return f
def neck(sex): return cone((0, 1.12, -.014), (0, 1.32, .0), *((.082, .074) if sex == 'm' else (.066, .060)))
def arm(sex):
    r = (ARM_R[sex][0] * .84, *ARM_R[sex][1:])
    return tube([at_arm(.0), at_arm(.13), at_arm(UPPER), at_arm(UPPER + .07), at_arm(UPPER + FORE)], r)
def near_arm(sex, q):
    """ใกล้แขนกว่าลำตัวแค่ไหน (บวก = เป็นของแขน) · วัดระยะแขนจริง ไม่ใช้ arm() ที่ตัดกรอบ ชายเสื้อตรงสะโพกจึงไม่ถูกแขนดึง"""
    r = ARM_R[sex]; at = np.array([0, .13, UPPER, UPPER + .07, UPPER + FORE]); t = np.clip((q - SHOULDER) @ D, 0, at[-1])
    return torso(sex, False)(q) - (_len(q - SHOULDER - t[:, None] * D) - np.interp(t, at, r))
def leg(sex):
    f = tube(leg_line(sex), LEG_R[sex])
    calf = ball((.163, KNEE[1] - .10, -.030), (.058, .095, .052) if sex == 'm' else (.050, .095, .046))
    return union(f, calf, k=.05)

def frame(origin, x, y):
    """เมทริกซ์จากแกน x กับ y"""
    x = np.asarray(x, float) / np.linalg.norm(x); z = np.cross(x, y); z /= np.linalg.norm(z); m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, np.cross(z, x), z, origin
    return m
HAND_AT = frame(WRIST, D, BACKHAND)  # ในมือ: +x ปลายนิ้ว, +y หลังมือ, +z ไปทางนิ้วโป้ง (หน้าตัว)

def hand(sex, grip):
    """แบมือหรือกำรอบด้าม ด้ามผ่านที่ (.17, -.058) ขนานแกน z"""
    s = 1 if sex == 'm' else .88
    palm = ball((.085 * s, -.004, 0), (.088 * s, .038 * s, .066 * s))
    parts = [palm, cone((-.03, 0, 0), (.05, 0, 0), .043 * s, .044 * s)]
    fingers = []
    for i, (z, L) in enumerate(((.046, .92), (.016, 1), (-.015, .95), (-.044, .78))):
        z *= s; r = (.0205 if i < 3 else .0185) * s
        if grip:
            c = np.array([.158, -.052]); R = .050 * s
            turn = np.radians([78, 20, -45, -112, -165]); pts = [(c[0] + np.cos(a) * R - .008, c[1] + np.sin(a) * R, z * 1.02) for a in turn]
            fingers.append(tube([(.12 * s, .008, z)] + pts, [r * 1.08] + [r * 1.05, r * 1.05, r, r, r * .95]))
        else:
            fingers.append(tube([(.13 * s, .003, z), (.13 * s + .038 * L * s, .001, z * 1.06), (.13 * s + .072 * L * s, -.011, z * 1.08), (.13 * s + .100 * L * s, -.027, z * 1.08)], [r * 1.08, r * 1.05, r, r * .92]))
    if grip: thumb = tube([(.05 * s, -.012, .050 * s), (.095 * s, -.050, .066 * s), (.140 * s, -.094, .056 * s), (.178 * s, -.106, .040 * s)], [.026 * s, .025 * s, .023 * s, .020 * s])
    else: thumb = tube([(.04 * s, -.008, .042 * s), (.082 * s, -.020, .082 * s), (.122 * s, -.026, .104 * s)], [.027 * s, .025 * s, .021 * s])
    f = union(*parts, k=.03)
    for g in fingers: f = union(f, g, k=.012)
    return moved(union(f, thumb, k=.022), HAND_AT)

def foot(sex, toes=True):
    s = 1 if sex == 'm' else .9
    f = union(cone((.166, -.05 - TALL, -.02), (.166, -.13 - TALL, -.022), .055 * s, .056 * s),
              ball((.168, -.150 - TALL, -.030), (.056 * s, .054, .062 * s)),
              ball((.172, -.158 - TALL, .055 * s), (.070 * s, .046, .100 * s)),
              ball((.166, -.168 - TALL, .118 * s), (.068 * s, .034, .060 * s)), k=.05)
    if not toes: return cut(f, half((0, -1, 0), (0, FLOOR, 0)), k=.018)
    toes = [ball((.166 + (-.044 + i * .026) * s, -.180 - TALL, (.166 - .004 * i - .0045 * i * i) * s), ((.025 - .0024 * i) * s, .021, .030 * s)) for i in range(5)]
    f = union(union(f, *toes, k=.014), k=0)
    return cut(f, half((0, -1, 0), (0, FLOOR, 0)), k=.018)

def head(sex):
    """กะโหลกกลม แก้มป่อง คางเล็ก ตามหลักหัวเป็นลูกบอลก่อนแล้วค่อยเติมหน้า"""
    c = SKULL; m = sex == 'm'
    f = union(ball(c + [0, .035, -.012], (.352, .335, .335)),
              ball(c + [0, -.100, .028], (.305, .232, .278) if m else (.292, .232, .272)),
              ball(c + [0, -.215, .075], (.150, .105, .150) if m else (.120, .105, .145)), k=.18)
    cheeks = mirror(ball(c + [.165, -.150, .150], (.120, .100, .110)))
    f = union(f, cheeks, k=.12)
    chin = ball(c + [0, -.262, .165], (.060, .036, .052) if m else (.044, .032, .046))  # คางเป็นปุ่มเล็ก เห็นรูปหน้าจากด้านข้าง
    f = union(f, chin, k=.075)
    nose = union(ball(c + [0, -.094, .322], (.030, .023, .028) if m else (.024, .019, .025)), cone(c + [0, -.075, .316], c + [0, .015, .306], .017 if m else .013, .010), k=.03)
    f = union(f, nose, k=.050)
    def g(p):  # เบ้าตาตื้น ๆ รับเงา ดวงตาที่วาดจึงดูนั่งอยู่ในหน้า ไม่แปะบนลูกบอล
        x = np.abs(p[:, 0]) - .138; y = p[:, 1] - c[1] + .052; d = f(p); on = (p[:, 2] > .1) & (np.abs(d) < .1)
        return d + np.where(on, .0085 * np.exp(-(x / .062) ** 2 - (y / .058) ** 2), 0)
    return g
def ears(sex):
    """ใบหูมีขอบม้วน แอ่งหู สันใน ติ่งหน้ารูหู และติ่งหู · แกนในหู: x ออกจากหน้าใบหู y ขึ้น z ไปหน้า"""
    k = 1 if sex == 'm' else .92; out = np.array([.86, .06, .50]); out /= np.linalg.norm(out); up = np.array([-.10, 1, -.10])
    up = up - out * (up @ out); up /= np.linalg.norm(up); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2] = out, up, np.cross(out, up); m[:3, 3] = SKULL + [.352, -.064, -.022]
    p = lambda *q: np.array(q) * k
    shape = union(ball(p(0, .012, 0), np.array((.026, .076, .056)) * k), ball(p(.002, -.056, .012), np.array((.021, .032, .030)) * k), k=.03)
    shape = minus(shape, ball(p(.034, .006, .006), np.array((.030, .054, .038)) * k), k=.014)
    a = np.radians([-35, 5, 45, 90, 135, 180, 215, 238]); rim = tube([p(.013, .014 + .064 * np.sin(q), -.046 * -np.cos(q)) for q in a], np.array([.007, .010, .012, .013, .013, .012, .010, .006]) * k)
    fold = tube([p(.010, .046, .008), p(.013, .024, -.016), p(.014, -.004, -.021), p(.011, -.030, -.008)], np.array([.006, .009, .010, .007]) * k)
    tragus = ball(p(.012, -.006, .038), np.array((.012, .016, .010)) * k)
    return mirror(moved(union(union(shape, rim, k=.010), fold, tragus, k=.012), m))

def body(sex, grip=False):
    """ร่างเต็มตัวไม่มีชุด"""
    limbs = union(torso(sex), mirror(leg(sex)), k=.075)
    limbs = union(limbs, neck(sex), k=.055)
    arms = mirror(arm(sex)); hands = mirror(hand(sex, grip)); feet = mirror(foot(sex))
    skull, ear = head(sex), ears(sex)
    def f(p):
        d = smin2(limbs(p), arms(p), .060)
        d = smin2(d, hands(p), .022)
        d = smin2(d, feet(p), .030)
        return smin2(d, smin2(skull(p), ear(p), .018), .030)
    return f

# ---------- น้ำหนักกระดูก ----------
def _joint(t, width):
    """แบ่งน้ำหนักสามส่วนรอบข้อ: ท่อนบน ข้อครึ่งมุม ท่อนล่าง ข้อครึ่งมุมกันเนื้อยุบตอนงอมาก"""
    x = np.clip(t / width, -1, 1); low = ease(0, 1, x); up = ease(0, 1, -x)
    return up, 1 - up - low, low

def weights(p, sex='m', soft=1.0):
    """คืนตาราง (N, จำนวนกระดูก) · ชุดใช้สูตรเดียวกับร่าง ผ้าจึงขยับไปกับผิวพอดี"""
    w = np.zeros((len(p), len(BONES))); left = p[:, 0] >= 0
    q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]
    along = (q - SHOULDER) @ D
    # จุดนี้เป็นของแขนหรือลำตัว ดูว่าใกล้ผิวไหนกว่ากัน ข้างลำตัวใต้รักแร้จึงไม่ถูกแขนดึง
    k = ease(-.035, .050, near_arm(sex, q)) * ease(-.06, .04, along)
    k = np.where(q[:, 1] > 1.24, 0, k)
    up, mid, _ = _joint(along - .045, .10 * soft)
    ua, eh, la = _joint(along - UPPER, .090 * soft); hand_k = ease(-.030, .030, along - UPPER - FORE)
    # ขา
    legk = ease(.565, .405, q[:, 1]) * (1 - k)
    _, hh, tl = _joint(HIP[1] - .035 - q[:, 1], .125 * soft)
    ul, kh, ll = _joint(KNEE[1] - q[:, 1], .105 * soft); ft = ease(.035, -.035, q[:, 1] - ANKLE[1] - .010)
    for side, sel in (('l', left), ('r', ~left)):
        i = lambda n: IDX[n + side]
        a = np.where(sel, k, 0); shoulder_soft = np.clip(up + mid, 0, 1)
        w[:, i('shoulderhalf')] += a * shoulder_soft
        rest = a * (1 - shoulder_soft)
        w[:, i('upperarm')] += rest * ua; w[:, i('elbowhalf')] += rest * eh
        w[:, i('lowerarm')] += rest * la * (1 - hand_k); w[:, i('wrist')] += rest * la * hand_k
        g = np.where(sel, legk, 0); hip_soft = np.clip(1 - tl, 0, 1)
        w[:, i('hiphalf')] += g * hip_soft; g = g * (1 - hip_soft)
        w[:, i('upperleg')] += g * ul; w[:, i('kneehalf')] += g * kh
        w[:, i('lowerleg')] += g * ll * (1 - ft); w[:, i('foot')] += g * ll * ft
    # กลางตัว: ซ้ายขวาไหลเข้าหากันที่เป้า ไม่งั้นผ้าตรงเป้าแตกเป็นเส้น
    s = ease(-.055, .055, p[:, 0])
    for n in ('hiphalf', 'upperleg'):
        both = w[:, IDX[n + 'l']] + w[:, IDX[n + 'r']]; near = ease(.10, .0, np.abs(p[:, 0])) * ease(.36, .46, q[:, 1])
        w[:, IDX[n + 'l']] = w[:, IDX[n + 'l']] * (1 - near) + both * s * near
        w[:, IDX[n + 'r']] = w[:, IDX[n + 'r']] * (1 - near) + both * (1 - s) * near
    rest = np.clip(1 - w.sum(1), 0, 1); y = q[:, 1]
    sp, ch, hd = ease(.53, .67, y), ease(.80, 1.00, y), ease(1.19, 1.30, y)
    w[:, IDX['hips']] += rest * (1 - sp); w[:, IDX['spine']] += rest * sp * (1 - ch)
    w[:, IDX['chest']] += rest * ch * (1 - hd); w[:, IDX['head']] += rest * hd
    return w / w.sum(1, keepdims=True)

# ---------- แถบผิวที่ชุดสั่งซ่อนได้ ----------
BANDS = ['head', 'neck', 'chest', 'belly', 'hips', 'arm1', 'arm2', 'arm3', 'arm4', 'hand', 'leg1', 'leg2', 'leg3', 'leg4', 'foot', 'handr']
def bands(p):
    q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; y = q[:, 1]; along = (q - SHOULDER) @ D
    out = np.full(len(p), BANDS.index('chest'))
    out[y < .80] = BANDS.index('belly'); out[y < .60] = BANDS.index('hips')
    out[y > 1.145] = BANDS.index('neck'); out[y > 1.27] = BANDS.index('head')
    for name, a in (('leg1', .43), ('leg2', .27), ('leg3', KNEE[1] - .04), ('leg4', KNEE[1] - .16), ('foot', ANKLE[1] - .025)): out[y < a] = BANDS.index(name)
    limb = (q[:, 0] > .235) & (along > .07) & (y < 1.2) & (y > .30) & (_len(q - SHOULDER - along[:, None] * D) < .15)
    for name, a in (('arm1', .07), ('arm2', .17), ('arm3', .31), ('arm4', .46), ('hand', UPPER + FORE - .012)): out[limb & (along > a)] = BANDS.index(name)
    out[(out == BANDS.index('hand')) & (p[:, 0] < 0)] = BANDS.index('handr')  # สองมือกำแบไม่พร้อมกันได้
    return out
