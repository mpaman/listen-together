"""ชุดทั้งตัว · blender ... --python build_wear.py -- <โฟลเดอร์ออก> <ชื่อชุด>-<m|f> ...
สีหนึ่งช่อง = [สี, เนื้อผ้า, เรืองแสง, กลุ่มสีแยกฝั่งในลานประลอง, ลาย]"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *

def tone(hex, finish='cloth', glow=0, key=None, kind=None, color=None, size=.1, width=.3):
    return [hex, finish, glow, key, dict(kind=kind, color=color, size=size, width=width) if kind else None]
def wear(name, sex, *tones): return Wear('outfit', name, sex, list(tones))
WAIST = {'m': .186, 'f': .172}

def base(sex):
    """ชุดรองพื้น ใช้ตอนตรวจร่างเปล่า"""
    w = wear('base', sex, tone('#f3efe8', 'knit'), tone('#5b6b86'))
    w.add(cloth(shirt_base(sex), .010, above(.56), holes=[ball((0, 1.21, .03), (.120, .125, .17)), mirror(ball(SHOULDER + [.030, -.030, 0], (.085, .115, .30))), mirror(lambda p: .245 - p[:, 0])]), 0, 2200)
    w.add(cloth(pants_base(sex), .017, below(.655), above(.285)), 1, 2400)
    return w

# ---------- สตรีทและลำลอง ----------
def hoodie(sex):
    w = wear('hoodie', sex, tone('#2fa7a0', 'knit'), tone('#247f7c', 'knit'), tone('#3b4263'), tone('#f6f1e7', 'rubber'), tone('#ffc23d', 'leather'), tone('#f6f1e7', 'knit'))
    b = shirt_base(sex); top = shirt(sex, .034, hem=.545, drop=.020)
    w.add(top, 0, 3400); w.add(hood_down(sex, .056), 0, 1500, (-.3, .85, -.32), (.3, 1.3, .22))
    w.add(band(trunk(sex), .050, .515, .575), 1, 700); w.add(on_arm(sex, .036, ARM_LEN - .060, ARM_LEN - .004), 1, 600)
    pocket = cut(shell(b, .02, loose(.050, .020)), below(.76), above(.605), mirror(lambda p: p[:, 0] - .125 + np.maximum(0, p[:, 1] - .66) * .7), lambda p: .02 - p[:, 2], k=.012)
    w.add(pocket, 1, 700)
    w.add(mirror(tube([(.040, 1.085, .165), (.045, 1.02, .182), (.043, .955, .190), (.043, .925, .190)], [.0075, .0075, .0075, .012])), 5, 260, h=.007)
    w.add(pants(sex, .024, .64, -.080, .012), 2, 2600); w.add(band(mirror(H.leg(sex)), .040, -.115, -.066), 2, 600)
    shoe(w, sex, 4, 3, lace=5, toe=3); return w
def denim(sex):
    w = wear('denim', sex, tone('#4a78b0', 'cloth', 0, None, 'pin', '#4270a6', .010, .5), tone('#f4efe6', 'knit', 0, None, 'hoop', '#d9534f', .062, .30), tone('#2f3447'), tone('#e6ad4a', 'gold'), tone('#f7f3ea', 'rubber'), tone('#d9534f', 'leather'), tone('#3c659a'))
    w.add(shirt(sex, .014, .10, .56), 1, 2200)
    w.add(shirt(sex, .034, None, .585, (.140, .085, .16), open_w=lambda y: .050 + .10 * np.clip((y - .6) / .5, 0, 1) ** 1.4), 0, 3200)
    jb = grow(shirt_base(sex), .034)
    w.add(cut(band(trunk(sex), .044, .575, .630), lambda p: np.where(p[:, 2] > 0, .046 - np.abs(p[:, 0]), -1)), 6, 700)
    w.add(on_arm(sex, .042, ARM_LEN - .055, ARM_LEN - .010), 6, 500)
    w.add(mirror(union(*[tube([(.150, 1.108, .072), (.118, 1.150, .040), (.105, 1.168, -.03), (.085, 1.168, -.095), (0, 1.165, -.122)], [.016, .026, .026, .026, .026]), tube([(.140, 1.120, .085), (.150, 1.060, .135), (.120, 1.030, .158)], [.018, .026, .010])], k=.02)), 6, 900, (-.3, .95, -.2), (.3, 1.25, .25))
    w.add(mirror(union(ribbon(front(jb, .135, .955), 0, .042, .036, .010, .008), ribbon(front(jb, .135, .990), 0, .046, .011, .014, .006))), 6, 420, h=.0075)
    w.add(mirror(union(*[ball(front(jb, .135, .985) + [0, 0, .012], .008), ball(front(jb, .078, .72) + [0, 0, .004], .010), ball(front(jb, .088, .82) + [0, 0, .004], .010)])), 3, 200, h=.006)
    w.add(pants(sex, .018, .64, -.135, .010), 2, 2600)
    shoe(w, sex, 5, 4, lace=4, toe=4); return w
def flannel(sex):
    w = wear('flannel', sex, tone('#b93a35', 'cloth', 0, None, 'plaid', '#2b2230', .092, .34), tone('#f2ece0', 'knit'), tone('#7b6a52'), tone('#6b4128', 'leather'), tone('#efe3cd', 'rubber'), tone('#2b2230', 'leather'))
    w.add(shirt(sex, .012, .12, .57), 1, 2200)
    w.add(shirt(sex, .030, None, .475, (.135, .085, .16), .020, open_w=lambda y: .045 + .060 * np.clip((y - .55) / .5, 0, 1) + .04 * np.clip((.62 - y) / .15, 0, 1)), 0, 3400)
    w.add(moved(shirt_collar(sex, .012), np.array([[1.16, 0, 0, 0], [0, 1, 0, -.012], [0, 0, 1.12, 0], [0, 0, 0, 1.]])), 0, 900, (-.3, .95, -.2), (.3, 1.3, .25))
    w.add(on_arm(sex, .040, ARM_LEN * .52, ARM_LEN * .52 + .06), 0, 500)
    w.add(pants(sex, .018, .64, -.080, .004), 2, 2600); w.add(band(pants_base(sex), .025, .615, .650), 5, 600)
    boots(w, sex, 3, 4, -.005, 3); return w

# ---------- กีฬา ----------
def jersey(sex):
    w = wear('jersey', sex, tone('#d83a45', 'satin', 0, None, 'pin', '#b92935', .074, .5), tone('#fdf8ef', 'satin'), tone('#20305c', 'satin'), tone('#fdf8ef', 'knit', 0, None, 'hoop', '#d83a45', .050, .4), tone('#ffd23f', 'plastic'), tone('#22242e', 'rubber'))
    b = shirt_base(sex); num = strokes([((-.052, .985), (.052, .985)), ((.052, .985), (-.012, .815))], .017)
    w.add(shirt(sex, .024, .175, .50, drop=.040), 0, 3000); w.add(collar(sex, .012), 1, 400); w.add(on_arm(sex, .032, .150, .180), 1, 400)
    w.add(on_chest(b, loose(.026, .040), num), 1, 700, h=.007)
    w.add(cut(shell(b, .014, loose(.031, .040)), lambda p: strokes([((-.055, 1.0), (.055, 1.0)), ((.055, 1.0), (-.015, .80))], .019)(p * [-1, 1, 1]), lambda p: p[:, 2], k=.004), 1, 700, h=.0075)
    w.add(pants(sex, .030, .62, .255, .022), 2, 2200)
    w.add(cut(shell(pants_base(sex), .02, lambda p: .036 + .022 * ease(.40, .255, p[:, 1])), below(.61), above(.262), lambda p: .150 - np.abs(p[:, 0]), lambda p: np.abs(p[:, 2]) - .022), 1, 500)
    w.add(socks(sex, .150, .013), 3, 1700, (-.36, -.3, -.2), (.36, .24, .32))
    shoe(w, sex, 4, 5, lace=1, r=.021); return w
def track(sex):
    w = wear('track', sex, tone('#24407c', 'satin'), tone('#fbf6ec', 'satin'), tone('#ef4a4a', 'satin'), tone('#fbf6ec', 'rubber'), tone('#dfe5ee', 'steel'), tone('#1b2f5e', 'knit'))
    b = shirt_base(sex)
    w.add(shirt(sex, .030, None, .550, (.108, .070, .13), .014), 0, 3400); w.add(collar(sex, .024, 1.150), 5, 700)
    w.add(cut(shell(b, .018, .036), lambda p: np.abs(p[:, 1] - .955 - .28 * np.abs(p[:, 0])) - .030, mirror(lambda p: (p - SHOULDER) @ D - .10)), 1, 1200)
    w.add(cut(shell(b, .018, .038), lambda p: np.abs(p[:, 1] - .895 - .28 * np.abs(p[:, 0])) - .013, mirror(lambda p: (p - SHOULDER) @ D - .10)), 2, 900, h=.008)
    side = mirror(lambda p: np.maximum(np.abs(p[:, 2]) - .016, -((p - SHOULDER) @ np.array([np.sin(H.ARM_DOWN), np.cos(H.ARM_DOWN), 0]))))
    w.add(cut(shell(mirror(H.arm(sex)), .018, .0365), side, sleeve(ARM_LEN - .05), mirror(lambda p: .10 - (p - SHOULDER) @ D), k=.004), 1, 700, h=.008)
    w.add(tube([front(b, 0, y) + [0, 0, .033] for y in (.56, .70, .82, .94, 1.04, 1.09)], .0065), 4, 260, h=.006)
    w.add(band(trunk(sex), .042, .520, .568), 5, 600); w.add(on_arm(sex, .034, ARM_LEN - .050, ARM_LEN - .004), 5, 500)
    w.add(pants(sex, .024, .60, -.100, .010), 0, 2600); w.add(band(mirror(H.leg(sex)), .034, -.130, -.088), 5, 500)
    w.add(cut(shell(pants_base(sex), .012, lambda p: .031 + .010 * ease(.40, -.100, p[:, 1])), below(.55), above(-.085), mirror(lambda p: leg_side(sex, p)), k=.004), 1, 900, h=.008)
    shoe(w, sex, 1, 3, lace=2, toe=2, r=.019); return w
def leg_side(sex, p):
    y = np.clip(p[:, 1], -.06, .55); pts = np.array(H.leg_line(sex))[::-1]
    return np.maximum(np.abs(p[:, 2] - np.interp(y, pts[:, 1], pts[:, 2])) - .017, np.interp(y, pts[:, 1], pts[:, 0]) - p[:, 0])
def hoops(sex):
    w = wear('hoops', sex, tone('#6b3fb5', 'satin'), tone('#ffc93c', 'satin'), tone('#fbf6ec', 'knit'), tone('#fbf6ec', 'leather'), tone('#6b3fb5', 'rubber'))
    b = shirt_base(sex); arm_hole = [mirror(ball(SHOULDER + [.034, -.030, 0], (.090, .125, .30))), mirror(lambda p: .250 - p[:, 0])]
    w.add(cloth(b, loose(.012), above(.56), sleeve(.085)), 2, 2000)
    w.add(cloth(b, loose(.026, .040), above(.49), holes=[ball((0, 1.20, .05), (.112, .130, .15)), *arm_hole]), 0, 2600)
    w.add(cut(shell(b, .012, loose(.031, .040)), lambda p: np.abs(p[:, 1] - .512) - .014), 1, 500)
    zero = lambda p: np.abs(np.hypot((p[:, 0] - .044) / .034, (p[:, 1] - .90) / .070) - 1) * .036 - .013
    w.add(on_chest(b, loose(.028, .040), lambda p: np.minimum(zero(p), strokes([((-.046, .965), (-.046, .835)), ((-.046, .965), (-.072, .940))], .014)(p))), 1, 900, h=.0068, sym=False)
    w.add(pants(sex, .036, .62, .150, .034), 0, 2400); w.add(cut(shell(pants_base(sex), .02, lambda p: .042 + .034 * ease(.40, .15, p[:, 1])), below(.180), above(.156)), 1, 600)
    w.add(on_arm(sex, .010, ARM_LEN - .085, ARM_LEN - .035), 1, 400)
    w.add(socks(sex, .02, .012), 2, 1500, (-.36, -.3, -.2), (.36, .1, .32)); boots(w, sex, 3, 4, -.060, None, .022)
    return w

# ---------- สูทและปาร์ตี้ ----------
def suit(sex):
    w = wear('suit', sex, tone('#2b3352', 'cloth', 0, None, 'pin', '#39436a', .030, .10), tone('#fbf8f2', 'cloth'), tone('#8f2440', 'satin'), tone('#3b4468', 'satin'), tone('#e4b04c', 'gold'), tone('#1b1a22', 'plastic'), tone('#5d2b1f', 'leather'))
    b = shirt_base(sex)
    w.add(shirt(sex, .010, None, .60, (.112, .085, .14), .0), 1, 2400); w.add(shirt_collar(sex, .010), 1, 800, (-.25, 1.0, -.2), (.25, 1.3, .22), h=.0085)
    w.add(cloth(b, .020, above(.585), sleeve(.02), mirror(lambda p: p[:, 0] - .215), holes=[lambda p: np.maximum(np.abs(p[:, 0]) - .085 * np.clip((p[:, 1] - .86) / .28, 0, 2), .01 - p[:, 2])]), 3, 1800)
    w.add(shirt(sex, .032, ARM_LEN - .030, .470, (.150, .090, .17), .014, open_w=lambda y: .012 + .125 * np.clip((y - .76) / .36, 0, 1) + .05 * np.clip((.62 - y) / .15, 0, 1)), 0, 3400)
    jacket = grow(b, .032)
    lapel = [front(jacket, x, y) + [0, 0, .004] for x, y in ((.030, .775), (.080, .885), (.118, 1.000), (.135, 1.075))]
    w.add(mirror(union(tube(lapel, [.008, .026, .034, .022], flat=2.6, flat_axis=(0, .1, 1)), tube([(.128, 1.085, .10), (.125, 1.140, .03), (.095, 1.165, -.06), (0, 1.165, -.12)], .018), k=.015)), 3, 1300, (-.3, .7, -.2), (.3, 1.25, .3))
    tie = [front(grow(b, .021), 0, y) + [0, 0, .004] for y in (1.085, 1.04, .95, .87)]
    w.add(union(ball(tie[0], (.026, .022, .018)), tube(tie[1:], [.014, .021, .025], flat=1.7, flat_axis=(0, 0, 1)), k=.006), 2, 500, h=.007)
    w.add(union(buttons(jacket, (.735,), .012), buttons(grow(b, .021), (.83, .70, .64), .009)), 4, 260, h=.005)
    w.add(ribbon(front(jacket, .125, .955) + [0, 0, .004], 0, .032, .012, .008, .004), 1, 160, h=.006, sym=False)
    w.add(pants(sex, .018, .64, -.150, .010), 0, 2800); shoe(w, sex, 6, 5, r=.013, sole_h=.026); return w
def gown(sex):
    w = wear('gown', sex, tone('#7a2352', 'satin', 0, None, 'sequin', '#ff9ec4', .026, .3), tone('#a83a6e', 'satin'), tone('#f0c061', 'gold'), tone('#f7dbe6', 'gem', .15), tone('#d9a441', 'gold'))
    b = shirt_base(sex)
    w.add(cloth(b, .014, above(.62), sleeve(.10), mirror(lambda p: p[:, 1] - 1.125), holes=[ball((0, 1.165, .06), (.120, .110, .15))]), 0, 2400)
    rows = [(.680, WAIST[sex] + .014, .134), (.60, .235, .170), (.45, .300, .225), (.25, .365, .285), (.02, .430, .340), (-.10, .455, .360)]
    w.add(skirt(rows, 11, .045, sex=sex), 1, 4200, (-.55, -.16, -.45), (.55, .72, .45), .0105, weigh=skirt_weights(.66, -.10))
    w.add(band(trunk(sex), .026, .655, .715), 2, 700)
    w.add(union(*[ball(front(grow(b, .014), .034 * i, 1.052 - .007 * abs(i) ** 1.5) + [0, 0, .006], .011) for i in range(-3, 4)]), 3, 420, h=.006)
    w.add(mirror(union(tube([(.0, .70, -.150), (.075, .745, -.175), (.110, .695, -.170), (.04, .675, -.160), (0, .70, -.150)], [.018, .036, .034, .020, .018]), tube([(0, .69, -.160), (.050, .58, -.215), (.075, .47, -.262)], [.018, .026, .030]), k=.012)), 1, 900, (-.2, .4, -.36), (.2, .82, -.08), weigh=skirt_weights(.66, -.1))
    shoe(w, sex, 4, 4, top=H.FLOOR + .075, r=.012, sole_h=.030); w.add(on_arm(sex, .012, ARM_LEN - .050, ARM_LEN - .030), 2, 300); return w
def glam(sex):
    w = wear('glam', sex, tone('#1f2f5e', 'satin', 0, None, 'sequin', '#8fd0ff', .024, .3), tone('#fbf8f2', 'satin'), tone('#ff6f91', 'satin'), tone('#efbf5a', 'gold'), tone('#20202c', 'cloth'), tone('#20202c', 'plastic'))
    b = shirt_base(sex)
    w.add(shirt(sex, .024, None, .60, (.110, .085, .14), .010), 1, 3000); w.add(shirt_collar(sex, .011), 1, 800, (-.25, 1.0, -.2), (.25, 1.3, .22), h=.0085)
    w.add(cloth(b, .034, above(.565), sleeve(.0), mirror(lambda p: p[:, 0] - .205), holes=[lambda p: np.maximum(np.abs(p[:, 0]) - .100 * np.clip((p[:, 1] - .80) / .30, 0, 2), .01 - p[:, 2])]), 0, 2200)
    bow = front(grow(b, .024), 0, 1.090) + [0, 0, .012]
    w.add(union(mirror(tube([bow, bow + [.034, .012, .002], bow + [.062, 0, -.008], bow + [.034, -.012, .002]], [.012, .021, .024, .021], closed=True)), ball(bow, (.015, .017, .016)), k=.006), 2, 700, h=.007)
    w.add(buttons(grow(b, .034), (.78, .71, .64), .012), 3, 240, h=.005); w.add(on_arm(sex, .032, ARM_LEN - .045, ARM_LEN - .010), 1, 400); w.add(mirror(ball(at_arm(ARM_LEN - .028) - [0, .055, 0], .011)), 3, 100, h=.005)
    w.add(band(pants_base(sex), .034, .570, .640), 2, 700); w.add(pants(sex, .018, .62, -.148, .012), 4, 2600); shoe(w, sex, 5, 3, r=.014, sole_h=.026); return w

# ---------- เทศกาลและชุดนอน ----------
def santa(sex):
    w = wear('santa', sex, tone('#c9282f', 'knit'), tone('#fff7ec', 'knit'), tone('#2a2226', 'leather'), tone('#efbf5a', 'gold'), tone('#2a2226', 'rubber'))
    b = shirt_base(sex); fur = .036
    w.add(shirt(sex, .034, None, .455, (.105, .070, .13), .030), 0, 3400)
    rim = lambda p: loose(.050, .030)(p)
    w.add(cut(shell(pants_base(sex), .01, rim), below(.505), above(.430)), 1, 1100); w.add(collar(sex, fur, 1.150, .118 if sex == 'm' else .104), 1, 900, (-.3, .95, -.25), (.3, 1.3, .25))
    w.add(tube([front(grow(b, loose(.036, .030)), 0, y) for y in (.50, .60, .72, .84, .96, 1.07)], .025), 1, 700); w.add(on_arm(sex, .056, ARM_LEN - .075, ARM_LEN - .012), 1, 800)
    w.add(cut(shell(trunk(sex), .03, loose(.050, .030)), below(.715), above(.650)), 2, 900)
    k = front(grow(b, .066), 0, .685); w.add(minus(ribbon(k, 0, .046, .040, .012, .010), box(k, (.026, .021, .05), .004), k=.004), 3, 400, h=.006)
    w.add(pants(sex, .026, .52, .02, .010), 0, 2400); boots(w, sex, 2, 4, .040, 1, .024); return w
def songkran(sex):
    w = wear('songkran', sex, tone('#ff8a3d', 'cloth', 0, None, 'flowers', '#fff3d6', .098, .40), tone('#fff3d6', 'cloth'), tone('#2f9fb5', 'cloth'), tone('#fdf6e6', 'rubber'), tone('#2f9fb5', 'rubber'), tone('#ffd84d', 'cloth'), tone('#ff5f7e', 'cloth'))
    b = shirt_base(sex)
    w.add(shirt(sex, .030, .160, .495, (.125, .100, .16), .040, open_w=lambda y: .10 * np.clip((y - .985) / .13, 0, 1)), 0, 3000)
    w.add(mirror(tube([(.052, 1.02, .165), (.095, 1.075, .140), (.128, 1.130, .070), (.110, 1.160, -.02), (.075, 1.160, -.100), (0, 1.155, -.125)], [.012, .026, .024, .020, .020, .020])), 0, 900, (-.3, .95, -.2), (.3, 1.25, .25))
    w.add(buttons(grow(b, loose(.032, .040)), (.93, .83, .73, .63), .011), 1, 260, h=.005)
    lei = []; a = np.linspace(0, 2 * np.pi, 17)[:-1]
    for i, t in enumerate(a):
        x, y = .150 * np.sin(t), 1.055 - .115 * np.cos(t) * (1 if np.cos(t) > 0 else .75); z = front(grow(b, .040), x, min(y, 1.06))[2] if np.cos(t) > -.2 else -.105 - .02 * np.cos(t); lei.append(ball((x, y, z if np.cos(t) > -.2 else z), .030))
    w.add(union(*lei[::2], k=.006), 5, 900, (-.25, .85, -.25), (.25, 1.25, .30)); w.add(union(*lei[1::2], k=.006), 6, 900, (-.25, .85, -.25), (.25, 1.25, .30))
    w.add(pants(sex, .032, .61, .215, .026), 2, 2200)
    foot = mirror(H.foot(sex, False)); w.add(cut(grow(foot, .020), below(H.FLOOR + .030), above(H.FLOOR - .003)), 3, 700, (-.36, -.3, -.2), (.36, -.1, .36), .008)
    s = 1 if sex == 'm' else .9
    w.add(mirror(union(*[tube([front(foot, .170, H.FLOOR + .066) + [0, .010, .006], (.170 + q * .066 * s, H.FLOOR + .058, .045), (.170 + q * .070 * s, H.FLOOR + .028, .0)], [.011, .012, .012]) for q in (-1, 1)], k=.008)), 4, 400, (-.36, -.3, -.1), (.36, -.05, .36), .006); return w
def pajama(sex):
    w = wear('pajama', sex, tone('#6f8fd8', 'knit', 0, None, 'stars', '#ffe58a', .085, .34), tone('#f8f3e6', 'knit'), tone('#f7b7c8', 'knit'), tone('#f7b7c8', 'knit'))
    b = shirt_base(sex)
    w.add(shirt(sex, .032, None, .485, (.118, .095, .15), .034), 0, 3400)
    w.add(mirror(tube([(.020, 1.055, .160), (.075, 1.095, .140), (.112, 1.140, .070), (.105, 1.160, -.02), (.070, 1.160, -.095), (0, 1.155, -.118)], [.012, .026, .022, .019, .019, .019])), 1, 900, (-.3, .95, -.2), (.3, 1.25, .25))
    w.add(tube([front(grow(b, loose(.034, .034)), 0, y) for y in (.50, .64, .76, .88, 1.0, 1.05)], .008), 1, 300, h=.007); w.add(buttons(grow(b, loose(.040, .034)), (.96, .85, .74, .63), .014), 2, 280, h=.006)
    w.add(on_arm(sex, .040, ARM_LEN - .045, ARM_LEN - .006), 1, 500); w.add(pants(sex, .030, .60, -.120, .016), 0, 2600); w.add(cut(shell(mirror(H.leg(sex)), .01, .058), below(-.090), above(-.125)), 1, 500)
    foot = mirror(H.foot(sex, False)); w.add(cloth(foot, .032, below(H.FLOOR + .100, .30)), 3, 1700, (-.40, -.3, -.24), (.40, .02, .40), .009)
    for x in (-1, 1):
        ears = [cone((x * .170 + q * .030, H.FLOOR + .105, .150), (x * .170 + q * .042, H.FLOOR + .165, .085), .017, .014) for q in (-1, 1)]
        w.add(union(*ears), 1, 300, (-.36, -.3, 0), (.36, .02, .3), .007, sym=False)
    return w

# ---------- อาชีพ (เฉพาะลานประลอง) ----------
def pauldron(size=(.112, .088, .118), at=(.030, .030, 0), ridge=0):
    c = SHOULDER + np.array(at); f = cut(minus(ball(c, size), ball(c - [.018, .030, 0], np.array(size) - .016)), lambda p: (p - c) @ np.array([-.45, -.89, 0]) - .012, k=.012)
    return mirror(union(f, *[ball(c + [.052 * np.cos(a) + .03, .058, .062 * np.sin(a)], .013) for a in ()], k=.01))
def sword(sex):
    w = wear('sword', sex, tone('#2f56a6', 'cloth', 0, 'main'), tone('#d5dbe6', 'steel'), tone('#e6b450', 'gold'), tone('#5b3a29', 'leather'), tone('#2a4a94', 'cloth', 0, 'deep'), tone('#30344a', 'cloth'), tone('#e6b450', 'gold'), tone('#ff4b4b', 'gem', .25))
    b = shirt_base(sex)
    w.add(shirt(sex, .016, None, .60, (.110, .080, .14), .0), 5, 2000)
    rows = [(.690, WAIST[sex] + .024, .146), (.58, .232, .172), (.44, .262, .200), (.30, .285, .222)]
    w.add(cut(skirt(rows, 6, .020, sex=sex), lambda p: .030 + .10 * ease(.62, .30, p[:, 1]) * 0 - np.abs(p[:, 0]) * np.where(p[:, 2] > 0, 1, 9)), 0, 2200, weigh=skirt_weights(.66, .30))
    plate = cut(shell(trunk(sex), .010, lambda p: .036 + .014 * np.exp(-(p[:, 0] / .05) ** 2) * (p[:, 2] > 0)), above(.735), below(1.120), mirror(lambda p: p[:, 0] - .205), k=.014)
    plate = minus(plate, ball((0, 1.20, .05), (.110, .115, .15)), k=.012); w.add(plate, 1, 2200)
    w.add(band(trunk(sex), .046, .722, .752), 2, 700); w.add(collar(sex, .018, 1.140), 2, 500)
    gem = front(grow(trunk(sex), .045), 0, .965); w.add(union(*[tube([gem + [0, 0, .002], gem + [s * .045, .040, -.004], gem + [s * .085, .055, -.016]], [.013, .011, .005]) for s in (-1, 1)], tube([gem, gem - [0, .07, .0]], [.012, .004])), 2, 500, h=.006); w.add(ball(gem + [0, 0, .008], (.017, .021, .012)), 7, 160, h=.005)
    w.add(pauldron(), 1, 1400, rigid='shoulderhalf'); w.add(mirror(tube([SHOULDER + [.030 + .108 * np.cos(a) * .8, -.028 + 0 * a, .118 * np.sin(a)] for a in np.linspace(-1.5, 1.5, 9)], .011)), 2, 500, rigid='shoulderhalf', h=.0075)
    w.add(band(trunk(sex), .036, .640, .690, .01), 3, 700); w.add(ribbon(front(grow(b, .036), 0, .665), 0, .030, .028, .010, .008), 2, 240, h=.006)
    gloves(w, sex, 3); w.add(on_arm(sex, .026, UPPER + .070, ARM_LEN - .030), 1, 1000); w.add(union(on_arm(sex, .032, UPPER + .066, UPPER + .086), on_arm(sex, .032, ARM_LEN - .046, ARM_LEN - .026)), 2, 600)
    w.add(pants(sex, .012, .62, -.02), 5, 2000); boots(w, sex, 3, 5, .005)
    w.add(cut(shell(mirror(H.leg(sex)), .012, .034), below(H.KNEE[1] - .030), above(-.040), k=.012), 1, 1000); w.add(mirror(ball(front(H.leg(sex), .160, H.KNEE[1] - .012) + [0, 0, .010], (.056, .058, .034))), 1, 400, weigh=knee_w); w.add(band(mirror(H.leg(sex)), .040, H.KNEE[1] - .052, H.KNEE[1] - .030), 2, 400)
    w.add(cape(.02), 4, 2600, (-.42, -.06, -.46), (.42, 1.20, .10), .0095, weigh=cape_weights); w.add(mirror(ball((.128, 1.105, -.028), (.026, .026, .030))), 2, 200, h=.007)
    return w
def knee_w(p):
    w = np.zeros((len(p), len(H.BONES)))
    for s, k in (('l', p[:, 0] >= 0), ('r', p[:, 0] < 0)): w[k, H.IDX['kneehalf' + s]] = 1
    return w
def dagger(sex):
    w = wear('dagger', sex, tone('#2c2b3b', 'cloth', 0, 'deep'), tone('#b52a3a', 'knit', 0, 'main'), tone('#4a3029', 'leather'), tone('#1f1e2a', 'leather'), tone('#c9ccd6', 'steel'), tone('#3b3a50', 'cloth'))
    b = shirt_base(sex)
    w.add(shirt(sex, .016, None, .600, (.110, .080, .14), .0), 0, 2600)
    vest = cloth(b, .026, above(.585), sleeve(.03), mirror(lambda p: p[:, 0] - .222), holes=[lambda p: np.maximum(np.abs(p[:, 0] - .02) - .085 * np.clip((p[:, 1] - .90) / .22, 0, 2), .01 - p[:, 2])]); w.add(vest, 5, 2000, sym=False)
    k = 1 if sex == 'm' else .9
    wrap = union(tube([(.112 * k * np.sin(a), 1.150 + .014 * np.sin(2 * a), .108 * k * np.cos(a) + .004) for a in np.linspace(0, 6.28, 25)[:-1]], .040, closed=True), tube([(.120 * k * np.sin(a), 1.112 - .016 * np.cos(a), .118 * k * np.cos(a) + .006) for a in np.linspace(0, 6.28, 25)[:-1]], .034, closed=True), k=.012)
    w.add(wrap, 1, 1800, (-.3, .95, -.25), (.3, 1.30, .28), sym=False)
    def tails(p):
        out = np.full(len(p), 9.)
        for s, L in ((-1, .56), (1, .44)):
            y = p[:, 1]; t = np.clip((1.13 - y) / L, 0, 1); cx = s * (.045 + .055 * t) + .012 * np.sin(t * 7); d = np.abs(p[:, 2] + .150 + .080 * np.sqrt(t) + .010 * np.cos(p[:, 0] * 60) * t) * .85 - .009
            out = np.minimum(out, smax2(smax2(d, np.abs(p[:, 0] - cx) - (.030 + .022 * t), .01), smax2(y - 1.13, 1.13 - L + .5 * np.abs(p[:, 0] - cx) - y, .01), .01))
        return out
    w.add(tails, 1, 1400, (-.22, .52, -.36), (.22, 1.18, -.08), .0085, sym=False, weigh=cape_weights)
    strap = cut(shell(b, .012, .036), lambda p: np.abs((p[:, 0] * .72 + (p[:, 1] - .86) * .69)) - .021, above(.62), below(1.10), sleeve(.01)); w.add(strap, 2, 800, sym=False)
    for i in (-1, 0, 1):
        c = front(grow(b, .036), -.055 * i * 1.0 - .0, .86 + .055 * i * 1.04); w.add(tube([c + [0, .022, .004], c + [0, -.030, .006]], [.008, .012]), 4, 120, h=.006, sym=False)
    w.add(band(trunk(sex), .036, .610, .655, .008), 2, 700); w.add(ribbon(front(grow(b, .036), 0, .632), 0, .026, .024, .010, .007), 4, 200, h=.006); w.add(mirror(ribbon((.205, .585, .060), 0, .030, .042, .030, .014)), 2, 400, rigid='hips')
    gloves(w, sex, 3); w.add(on_arm(sex, .022, UPPER + .050, ARM_LEN - .020), 2, 900); w.add(union(*[on_arm(sex, .029, UPPER + a, UPPER + a + .014) for a in (.085, .145, .205)]), 3, 700, h=.008)
    w.add(pants(sex, .018, .62, .0, .006), 0, 2400); w.add(union(*[band(mirror(H.leg(sex)), .030, y, y + .022) for y in (.29, .335)]), 2, 600)
    boots(w, sex, 3, 3, .055, 2, .020); w.add(union(*[band(mirror(H.leg(sex)), .032, y, y + .016) for y in (-.045, .0)]), 2, 500, h=.008); return w
def hammer(sex):
    w = wear('hammer', sex, tone('#a8552c', 'cloth', 0, 'main'), tone('#6a4229', 'leather'), tone('#e9d9bd', 'knit'), tone('#aeb6c4', 'steel'), tone('#e0a743', 'gold'), tone('#5b4a3a', 'cloth', 0, 'deep'), tone('#3f2a20', 'leather'))
    b = shirt_base(sex)
    w.add(shirt(sex, .016, .13, .60, (.120, .095, .15), .0), 5, 2200); w.add(cloth(b, .032, above(.60), sleeve(.02), mirror(lambda p: p[:, 0] - .225), holes=[ball((0, 1.19, .06), (.120, .150, .15))]), 1, 2200)
    rng = np.random.default_rng(3); a = np.linspace(0, 6.28, 19)[:-1]; k = 1 if sex == 'm' else .9
    fur = [ball((.165 * k * np.sin(t), 1.115 + .012 * rng.standard_normal(), .128 * np.cos(t) - .008), .052 + .007 * rng.random()) for t in a] + [ball((.215 * k * np.sin(t), 1.085, .120 * np.cos(t) - .01), .044) for t in a[::2]]
    w.add(union(*fur, k=.022), 2, 2200, (-.38, .95, -.3), (.38, 1.28, .3), sym=False)
    for s in (-1, 1): w.add(cut(shell(b, .02, .042), lambda p, s=s: np.abs((p[:, 0] * .74 * s + (p[:, 1] - .84) * .67)) - .024, above(.66), below(1.08), mirror(lambda p: p[:, 0] - .222)), 6, 700, sym=False)
    c = front(grow(b, .044), 0, .840); w.add(ball(c, (.046, .046, .018)), 4, 300, h=.007); w.add(ball(c + [0, 0, .012], (.024, .024, .014)), 3, 160, h=.006)
    w.add(pauldron((.126, .100, .132), (.040, .036, 0)), 3, 1400, rigid='shoulderhalf'); w.add(mirror(union(*[cone(SHOULDER + [.075, .105, z], SHOULDER + [.112, .170, z * 1.2], .022, .004) for z in (-.055, .0, .055)])), 4, 500, (-.5, 1.0, -.2), (.5, 1.4, .2), rigid='shoulderhalf')
    rows = [(.680, WAIST[sex] + .030, .152), (.58, .240, .180), (.42, .280, .216), (.27, .305, .240)]; w.add(skirt(rows, 10, .040, sex=sex), 0, 2800, weigh=skirt_weights(.66, .27)); w.add(cut(skirt([(y, a + .012, d + .012) for y, a, d in rows], 10, .040, sex=sex, gap=.042), below(.330)), 2, 1300, weigh=skirt_weights(.66, .27))
    w.add(band(trunk(sex), .050, .625, .700, .01), 6, 800); w.add(ball(front(grow(b, .050), 0, .662), (.050, .042, .018)), 4, 300, h=.007)
    gloves(w, sex, 6); w.add(on_arm(sex, .032, UPPER + .070, ARM_LEN - .020), 3, 900); w.add(union(on_arm(sex, .046, UPPER + .055, UPPER + .090), ), 2, 600)
    w.add(pants(sex, .014, .40, .0), 5, 1500); boots(w, sex, 1, 6, .060, None, .026); w.add(union(*[band(mirror(H.leg(sex)), .054, y, y + .055) for y in (.030,)]), 2, 800); w.add(union(*[band(mirror(H.leg(sex)), .036, y, y + .018) for y in (-.050, -.005)]), 6, 500, h=.008); return w
def bow(sex):
    w = wear('bow', sex, tone('#3f7d4a', 'cloth', 0, 'main'), tone('#7a4d2c', 'leather'), tone('#efe4cc', 'cloth'), tone('#2f5e3a', 'cloth', 0, 'deep'), tone('#e0a743', 'gold'), tone('#51382a', 'leather'), tone('#6a5a48', 'cloth'), tone('#e4573d', 'cloth'))
    b = shirt_base(sex)
    w.add(shirt(sex, .024, None, .60, (.115, .085, .14), .0), 2, 2800)
    w.add(cloth(b, .036, above(.60), sleeve(.02), mirror(lambda p: p[:, 0] - .222), holes=[lambda p: np.maximum(np.abs(p[:, 0]) - .012 - .070 * np.clip((p[:, 1] - .88) / .24, 0, 2), .01 - p[:, 2])]), 0, 2200)
    rows = [(.680, WAIST[sex] + .030, .150), (.58, .238, .178), (.45, .268, .206), (.36, .285, .220)]; w.add(skirt(rows, 7, .030, sex=sex), 0, 2200, weigh=skirt_weights(.66, .36)); w.add(cut(skirt([(y, a + .008, d + .008) for y, a, d in rows], 7, .030, sex=sex, gap=.042), below(.388)), 4, 700, weigh=skirt_weights(.66, .36), h=.0085)
    lace = [front(grow(b, .037), 0, y) for y in (.90, .84, .78, .72)]; w.add(union(*[tube([q + [-.030, .010, 0], q + [.030, -.010, 0]], .006) for q in lace] + [tube([q + [.030, .010, 0], q + [-.030, -.010, 0]], .006) for q in lace]), 1, 500, h=.006)
    w.add(cape(.42, 1.12, .165, .285, -.120, -.215), 3, 2000, weigh=cape_weights, lo=(-.42, .34, -.42), hi=(.42, 1.20, .10)); w.add(hood_down(sex, .050), 3, 1500, (-.3, .85, -.32), (.3, 1.3, .22)); w.add(ball((0, 1.080, .150), (.022, .026, .014)), 4, 160, h=.006)
    w.add(cut(shell(b, .02, .046), lambda p: np.abs((p[:, 0] * .72 + (p[:, 1] - .86) * .69)) - .020, above(.66), below(1.09), sleeve(.01)), 5, 800, sym=False)
    q0, q1 = np.array([.075, .66, -.255]), np.array([-.150, 1.115, -.215]); w.add(minus(cone(q0, q1, .052, .060), cone(q1, q1 + (q1 - q0) * .3, .044, .046), k=.008), 1, 700, (-.36, .55, -.4), (.36, 1.3, -.1), sym=False, rigid='chest')
    u = (q1 - q0) / np.linalg.norm(q1 - q0); arrows = []
    for dx, dz in ((0, .012), (.026, -.010), (-.022, -.016), (.004, -.030)):
        o = q1 + np.array([dx, 0, dz]); arrows += [cone(o, o + u * .07, .007, .007), box(o + u * .085, (.004, .034, .016), .003, np.stack([np.array([u[1], -u[0], 0]), u, [0, 0, 1]], 1))]
    w.add(union(*arrows), 7, 700, (-.4, 1.0, -.4), (.1, 1.4, -.1), .0065, sym=False, rigid='chest')
    w.add(band(trunk(sex), .046, .640, .690, .01), 1, 800); w.add(ribbon(front(grow(b, .046), 0, .665), 0, .030, .027, .010, .008), 4, 220, h=.006); w.add(mirror(ribbon((.212, .600, .040), 0, .028, .044, .036, .014)), 5, 400, rigid='hips')
    gloves(w, sex, 5, end=ARM_LEN - .04); w.add(on_arm(sex, .032, UPPER + .060, ARM_LEN - .025), 1, 900); w.add(union(*[on_arm(sex, .038, UPPER + a, UPPER + a + .013) for a in (.085, .150, .215)]), 5, 600, h=.008)
    w.add(pants(sex, .016, .46, .0), 6, 1700); boots(w, sex, 1, 5, .075, 5, .022); return w
def staff(sex):
    w = wear('staff', sex, tone('#5b3fa6', 'cloth', 0, 'main', 'stars', '#f3d27a', .125, .26), tone('#e6b450', 'gold'), tone('#3b2873', 'cloth', 0, 'deep'), tone('#f4ecdf', 'cloth'), tone('#6fe3ff', 'gem', .55), tone('#4a3029', 'leather'))
    b = shirt_base(sex)
    w.add(shirt(sex, .016, None, .62, (.108, .070, .13), .0), 3, 2000)
    w.add(cloth(b, lambda p: .030 + .060 * ease(UPPER + .02, ARM_LEN, (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D) * (np.abs(p[:, 0]) > .30), above(.62), sleeve(ARM_LEN - .045), holes=[lambda p: np.maximum(np.abs(p[:, 0]) - .012 - .080 * np.clip((p[:, 1] - .86) / .24, 0, 2), .01 - p[:, 2])]), 0, 3200, (-.90, .30, -.32), (.90, 1.3, .32))
    w.add(cut(shell(mirror(H.arm(sex)), .070, .098), sleeve(ARM_LEN - .040), mirror(lambda p: ARM_LEN - .066 - (p - SHOULDER) @ D)), 1, 800, (-.95, .30, -.32), (.95, 1.0, .32))
    rows = [(.690, WAIST[sex] + .030, .150), (.58, .240, .180), (.40, .300, .232), (.18, .365, .290), (-.02, .410, .330), (-.12, .430, .345)]
    slit = lambda p: np.where(p[:, 2] > 0, .012 + .13 * ease(.62, -.12, p[:, 1]) - np.abs(p[:, 0]), -1)
    w.add(cut(skirt(rows, 9, .038, sex=sex), slit), 0, 4200, (-.52, -.18, -.45), (.52, .74, .45), .0105, weigh=skirt_weights(.66, -.12)); w.add(cut(skirt([(y, a + .008, d + .008) for y, a, d in rows], 9, .038, sex=sex, gap=.042), slit, below(-.075)), 1, 1500, (-.52, -.18, -.45), (.52, .0, .45), .010, weigh=skirt_weights(.66, -.12))
    w.add(skirt([(.66, WAIST[sex] + .016, .138), (.45, .250, .185), (.20, .310, .240), (-.06, .350, .275)], 7, .025, sex=sex, gap=.022), 3, 2200, (-.45, -.12, -.36), (.45, .70, .36), .0105, weigh=skirt_weights(.66, -.06))
    k = 1 if sex == 'm' else .9
    mantle = slices([(.985, 0, -.010, .305 * k, .200), (1.04, 0, -.012, .275 * k, .185), (1.10, 0, -.014, .205 * k, .150), (1.150, 0, -.014, .135 * k, .115)], 2.1); mf = cut(minus(mantle, ball(NECK, (.100, .10, .14))), lambda p: np.where(p[:, 2] > 0, .35 * (1.09 - p[:, 1]) - np.abs(p[:, 0]) + .004, -1), k=.012)
    w.add(mf, 2, 1800, (-.40, .90, -.3), (.40, 1.25, .3)); w.add(cut(grow(mantle, .007), below(1.012), lambda p: np.where(p[:, 2] > 0, .35 * (1.09 - p[:, 1]) - np.abs(p[:, 0]) + .004, -1)), 1, 900, (-.42, .90, -.3), (.42, 1.1, .3)); w.add(collar(sex, .024, 1.158), 1, 600)
    gem = front(grow(mantle, .01), 0, 1.085); w.add(ball(gem, (.030, .034, .018)), 1, 260, h=.007); w.add(ball(gem + [0, 0, .010], (.020, .024, .016)), 4, 180, h=.006)
    w.add(band(trunk(sex), .050, .640, .700, .01), 1, 800); w.add(ball(front(grow(b, .050), 0, .670), (.024, .024, .014)), 4, 180, h=.006); w.add(mirror(ribbon((.215, .585, .045), 0, .030, .046, .036, .016)), 5, 400, rigid='hips')
    boots(w, sex, 5, 5, .03, 1, .018); return w

FASHION = dict(base=base, hoodie=hoodie, denim=denim, flannel=flannel, jersey=jersey, track=track, hoops=hoops, suit=suit, gown=gown, glam=glam, santa=santa, songkran=songkran, pajama=pajama)
CLASSES = dict(sword=sword, dagger=dagger, hammer=hammer, bow=bow, staff=staff)
GLOVED = {'sword', 'dagger', 'hammer', 'bow'}
OUTFITS = {**FASHION, **CLASSES}

if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for job in ARGS[1:]:
        t0 = time.time(); name, sex = job.rsplit('-', 1)
        print('BUILT', job, OUTFITS[name](sex).save(os.path.join(ARGS[0], f'{name}-{sex}.bin'), **({'gloves': True} if name in GLOVED else {})), round(time.time() - t0, 1), 's')
