"""ชุดสูท ปาร์ตี้ เทศกาล และชุดนอน"""
import numpy as np
from parts import *
from cut_kit import *

# ---------- สูทและปาร์ตี้ ----------
def suit(sex):
    w = wear('suit', sex, tone('#2b3352', 'cloth', 0, None, 'pin', '#39436a', .030, .10), tone('#fbf8f2', 'cloth'), tone('#a82648', 'satin'), tone('#3b4468', 'satin'), tone('#e4b04c', 'gold'), tone('#1b1a22', 'plastic'), tone('#5d2b1f', 'leather'))
    under = shirt(sex, .010, None, .60, (.112, .085, .14), .0); w.add(under, 1, 2400); w.add(shirt_collar(sex, under, 0, 1.060, .012), 1, 1300, (-.25, .98, -.2), (.25, 1.32, .24), .0075)
    waist = vest(sex, .022, .575, vee(.86, 1.14, .085), arm=-.02); w.add(waist, 3, 2600)
    gap = lambda y: .012 + .125 * np.clip((y - .76) / .36, 0, 1) + .05 * np.clip((.62 - y) / .15, 0, 1)
    coat = shirt(sex, .036, ARM_LEN - .036, .470, (.150, .090, .17), .008, open_w=gap); w.add(coat, 0, 4600)
    lap = lambda y: .010 + .062 * ease(.775, 1.02, y) - .024 * ease(1.030, 1.040, y)
    w.add(union(neck_stand(sex, .020, 1.172, .098, .126), facing(coat, lambda y: gap(y) - .004, lap, .775, 1.20, .011), k=.014), 3, 2200, (-.3, .74, -.24), (.3, 1.32, .30), .0074)
    knot = on(waist, 0, 1.075, .004); w.add(union(tube([knot + [0, .016, 0], knot - [0, .018, 0]], [.024, .016], flat=1.4, flat_axis=(0, 0, 1)), tube([on(waist, 0, y, .003) for y in (1.05, .98, .90, .855)], [.014, .022, .028, .012], flat=2.2, flat_axis=(0, 0, 1)), k=.005), 2, 800, h=.0062)
    w.add(union(studs(coat, (.735,), .013), studs(waist, (.83, .78), .009)), 4, 260, h=.0048)
    w.add(box(on(coat, .150, .960, .005), (.030, .011, .008), .004), 1, 160, h=.006, sym=False)
    w.add(cuff(under, ARM_LEN - .046, ARM_LEN - .006, .012), 1, 900)
    w.add(pants(sex, .020, .64, -.150, .008), 0, 3600); shoe(w, sex, 6, 5, r=.015, sole_h=.026); return w
def gown(sex):
    w = wear('gown', sex, tone('#7a2352', 'satin', 0, None, 'sequin', '#ff9ec4', .026, .3), tone('#a83a6e', 'satin'), tone('#f0c061', 'gold'), tone('#f7dbe6', 'gem', .15), tone('#d9a441', 'gold'))
    top = cloth(shirt_base(sex), .014, above(.62), sleeve(sex, .115), mirror(lambda p: p[:, 1] - 1.128), holes=[ball((0, 1.165, .06), (.120, .110, .15))]); w.add(top, 0, 3200)
    w.add(cuff(top, .092, .122, .008), 1, 900, h=.0072)
    rows = [(.700, WAIST[sex] + .020, .140), (.60, .238, .178), (.45, .300, .230), (.25, .365, .290), (.02, .430, .345), (-.10, .455, .365)]
    full = skirt(rows, 9, .036, sex=sex, bare=.30); w.add(full, 1, 5200, (-.56, -.18, -.46), (.56, .74, .46), .0100, weigh=skirt_weights()); w.add(skirt_edge(full, -.115, -.080, .006), 2, 2200, (-.56, -.18, -.46), (.56, -.02, .46), .0095, weigh=skirt_weights())
    w.add(cut(shell(trunk(sex), .0, .046), below(.722), above(.655), k=.012), 2, 1300)
    w.add(union(*[ball(on(top, .034 * i, 1.046 - .007 * abs(i) ** 1.5, .006), .011) for i in range(-3, 4)]), 3, 500, h=.0055)
    z = back(lambda p: trunk(sex)(p) - .046, 0, .69)[2]
    w.add(mirror(union(tube([(.0, .70, z - .012), (.075, .748, z - .030), (.112, .695, z - .026), (.04, .675, z - .018), (0, .70, z - .012)], [.018, .036, .034, .020, .018]), k=.012)), 1, 900, (-.2, .6, -.36), (.2, .82, -.08), rigid=None, weigh=lambda p: H.weights(p * [0, 1, 1], sex))
    w.add(mirror(tube([(0, .69, z - .018), (.045, .58, z - .070), (.066, .47, z - .110)], [.018, .026, .030], flat=1.8, flat_axis=(0, 0, 1))), 1, 700, (-.2, .4, -.42), (.2, .76, -.08), weigh=skirt_weights())
    shoe(w, sex, 4, 4, top=H.FLOOR + .085, r=.013, sole_h=.030); w.add(on_arm(sex, .013, ARM_LEN - .055, ARM_LEN - .030), 2, 500, h=.007); return w
def glam(sex):
    w = wear('glam', sex, tone('#1f2f5e', 'satin', 0, None, 'sequin', '#8fd0ff', .024, .3), tone('#fbf8f2', 'satin'), tone('#ff6f91', 'satin'), tone('#efbf5a', 'gold'), tone('#20202c', 'cloth'), tone('#20202c', 'plastic'))
    top = shirt(sex, .020, None, .59, (.110, .085, .14), .0); w.add(top, 1, 3600); w.add(shirt_collar(sex, top, .004, 1.055, .012), 1, 1300, (-.25, .98, -.2), (.25, 1.32, .26), .0075)
    waist = vest(sex, .034, .600, vee(.80, 1.10, .100, .004), arm=-.02); w.add(waist, 0, 3000)
    bow = on(top, 0, 1.088, .016)
    w.add(union(mirror(tube([bow, bow + [.036, .014, .002], bow + [.066, 0, -.008], bow + [.036, -.014, .002]], [.012, .022, .026, .022], closed=True)), ball(bow, (.015, .018, .017)), k=.006), 2, 900, h=.0065)
    w.add(studs(waist, (.80, .74, .68), .012, .014), 3, 260, h=.0048, sym=False); w.add(cuff(top, ARM_LEN - .052, ARM_LEN - .006, .010), 1, 1000); w.add(mirror(ball(at_arm(ARM_LEN - .030) - [0, .066, 0], .011)), 3, 120, h=.0048)
    leg = pants(sex, .020, .62, -.148, .010); w.add(leg, 4, 3400)
    sash = cut(shell(pants_base(sex), .0, .048), below(.645), above(.570), k=.012); w.add(sash, 2, 1500); shoe(w, sex, 5, 3, r=.016, sole_h=.026); return w

# ---------- เทศกาลและชุดนอน ----------
def santa(sex):
    w = wear('santa', sex, tone('#c9282f', 'knit'), tone('#fff7ec', 'knit'), tone('#2a2226', 'leather'), tone('#efbf5a', 'gold'), tone('#2a2226', 'rubber'))
    coat = shirt(sex, .034, None, .455, (.105, .070, .13), .018); w.add(coat, 0, 4400)
    w.add(edge(coat, .420, .492, .020, .016), 1, 2000); w.add(neck_stand(sex, .038, 1.165, 0, .124), 1, 1400, (-.3, .95, -.28), (.3, 1.38, .28))
    w.add(line(coat, (.47, 1.09), .026, out=-.004), 1, 900); w.add(cuff(coat, ARM_LEN - .078, ARM_LEN - .006, .020, .016), 1, 1500)
    belt = edge(coat, .655, .718, .013); w.add(belt, 2, 1500)
    k = on(coat, 0, .687, .022); w.add(minus(box(k, (.046, .040, .012), .010), box(k, (.026, .021, .05), .004), k=.004), 3, 500, h=.0055)
    leg = pants(sex, .026, .52, .045, .0); w.add(leg, 0, 3000); boots(w, sex, 2, 4, .055, 1, .040); return w
def camp(sex, g, gap, w=.075, lo=.965):
    """ปกแบะแบบเชิ้ตฮาวาย"""
    return union(neck_stand(sex, .017, 1.160, .070, .112), facing(g, lambda y: gap(y) - .003, lambda y: .004 + w * ease(lo, lo + .10, y), lo, 1.20, .012), k=.012)
def songkran(sex):
    w = wear('songkran', sex, tone('#ff8a3d', 'cloth', 0, None, 'flowers', '#fff3d6', .098, .40), tone('#fff3d6', 'cloth'), tone('#2f9fb5', 'cloth'), tone('#fdf6e6', 'rubber'), tone('#2f9fb5', 'rubber'), tone('#ffd84d', 'cloth'), tone('#ff5f7e', 'cloth'))
    gap = lambda y: .10 * np.clip((y - .985) / .13, 0, 1)
    top = shirt(sex, .030, .160, .485, (.125, .100, .16), .020, open_w=gap); w.add(top, 0, 4200)
    w.add(camp(sex, top, gap), 0, 1600, (-.3, .93, -.22), (.3, 1.32, .28)); w.add(cuff(top, .138, .168, .007), 0, 1000, h=.0072)
    w.add(studs(top, (.93, .83, .73, .63), .011), 1, 280, h=.0048)
    lei = []; chest = lambda p: top.outer(p) - .016
    for t in np.linspace(0, 2 * np.pi, 21)[:-1]:
        x, y = .150 * np.sin(t), 1.062 - .115 * np.cos(t) * (1 if np.cos(t) > 0 else .75); f = front if np.cos(t) > -.05 else back
        z = f(chest, x, min(y, 1.115))[2] if abs(np.cos(t)) > .25 else np.cos(t) * .20; lei.append(ball((x, y + (.030 if abs(np.cos(t)) <= .25 else 0), z), .027))
    w.add(union(*lei[::2], k=.004), 5, 1200, (-.28, .85, -.30), (.28, 1.28, .32)); w.add(union(*lei[1::2], k=.004), 6, 1200, (-.28, .85, -.30), (.28, 1.28, .32))
    leg = pants(sex, .032, .61, .215, .020); w.add(leg, 2, 3000); w.add(edge(leg, .207, .232, .007), 4, 1200, h=.0072)
    foot = mirror(H.foot(sex, False)); sole = last(sex); w.add(cut(grow(sole, .014), below(H.FLOOR + .026), above(H.FLOOR - .003)), 3, 1100, (-.36, H.FLOOR - .03, -.2), (.36, H.FLOOR + .08, .36), .0072)
    s = 1 if sex == 'm' else .9; skin = mirror(H.foot(sex)); lie = lambda x, z: next(np.array([x, y, z]) for y in np.linspace(H.FLOOR + .16, H.FLOOR, 160) if skin(np.array([[x, y, z]]))[0] < 0)
    w.add(mirror(union(*[tube([lie(.170 + q * a * s, z) + [0, .004, 0] for a, z in ((.004, .128), (.026, .095), (.046, .055), (.062, .015))] + [np.array([.170 + q * .070 * s, H.FLOOR + .024, -.010])], [.012, .013, .014, .013, .011]) for q in (-1, 1)], k=.008)), 4, 900, (-.36, H.FLOOR - .02, -.1), (.36, H.FLOOR + .2, .36), .0062); return w
def pajama(sex):
    w = wear('pajama', sex, tone('#6f8fd8', 'knit', 0, None, 'stars', '#ffe58a', .085, .34), tone('#f8f3e6', 'knit'), tone('#f7b7c8', 'knit'), tone('#f7b7c8', 'knit'), tone('#3b3040', 'plastic'))
    gap = lambda y: .004 + .085 * np.clip((y - 1.02) / .11, 0, 1); top = shirt(sex, .032, None, .485, (.118, .095, .15), .018); w.add(top, 0, 4400)
    w.add(camp(sex, top, gap, .062, 1.005), 1, 1500, (-.3, .93, -.22), (.3, 1.32, .28)); w.add(edge(top, .474, .498, .006), 1, 1300, h=.0072)
    w.add(line(top, (.50, 1.01), .0085), 1, 420, h=.006); w.add(studs(top, (.96, .85, .74, .63), .014), 2, 320, h=.0055)
    w.add(cuff(top, ARM_LEN - .050, ARM_LEN - .004, .009), 1, 1100); leg = pants(sex, .030, .60, -.120, .008); w.add(leg, 0, 3400); w.add(edge(leg, -.135, -.100, .009), 1, 1100)
    foot = last(sex); s = 1 if sex == 'm' else .9; r = .030  # รองเท้ากระต่าย: หน้าอยู่บนหัวรองเท้า หูลู่ไปข้างหลัง
    w.add(cloth(union(foot, mirror(cut(H.leg(sex), below(H.ANKLE[1] + .02))), k=.03), r, below(H.ANKLE[1] - .035, .10)), 3, 2600, (-.42, H.FLOOR - .05, -.24), (.42, H.ANKLE[1] + .06, .42), .0085)
    skin = grow(foot, r); at = lambda x, z: next(np.array([x, y, z]) for y in np.linspace(H.FLOOR + .30, H.FLOOR, 240) if skin(np.array([[x, y, z]]))[0] < 0)
    w.add(mirror(union(*[tube([at(.168 + q * .026 * s, .125 * s) - [0, .004, 0], at(.168 + q * .040 * s, .095 * s) + [0, .030, 0], at(.168 + q * .056 * s, .060 * s) + [0, .034, 0]], [.013, .019, .010]) for q in (-1, 1)])), 1, 800, (-.36, H.FLOOR, -.05), (.36, H.FLOOR + .34, .34), .0065)
    w.add(mirror(union(*[ball(front(skin, .168 + q * .030 * s, H.FLOOR + .066), .0085) for q in (-1, 1)])), 4, 200, (-.36, H.FLOOR, .1), (.36, H.FLOOR + .16, .36), .0045)
    w.add(mirror(ball(front(skin, .168, H.FLOOR + .052), (.010, .008, .008))), 2, 120, (-.36, H.FLOOR, .1), (.36, H.FLOOR + .16, .36), .0045); return w
