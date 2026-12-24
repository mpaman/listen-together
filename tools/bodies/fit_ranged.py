"""ชุดนักธนูและจอมเวท"""
import numpy as np
from parts import *
from cut_kit import *
from armor import *

def bow(sex):
    w = wear('bow', sex, tone('#3f7d4a', 'cloth', 0, 'main'), tone('#7a4d2c', 'leather'), tone('#efe4cc', 'cloth'), tone('#2f5e3a', 'cloth', 0, 'deep'), tone('#e0a743', 'gold'), tone('#51382a', 'leather'), tone('#6a5a48', 'cloth'), tone('#e4573d', 'cloth'))
    under = shirt(sex, .020, None, .60, (.115, .085, .14), .0); w.add(under, 2, 3400)
    coat = vest(sex, .036, .60, vee(.88, 1.12, .070, .012), arm=.004); w.add(coat, 0, 3000)
    rows = [(.700, WAIST[sex] + .032, .156), (.58, .242, .186), (.45, .272, .214), (.36, .290, .230)]; tail = skirt(rows, 7, .024, sex=sex); w.add(tail, 0, 2800, weigh=skirt_weights()); w.add(skirt_edge(tail, .348, .378, .008), 4, 1700, weigh=skirt_weights(), h=.0075)
    w.add(laced(coat, (.90, .84, .78, .72)), 1, 700, h=.0055)
    w.add(cape(.42, 1.12, .165, .285, -.185, -.255), 3, 2400, weigh=cape_weights, lo=(-.42, .34, -.46), hi=(.42, 1.20, .10)); w.add(hood_down(sex, .050), 3, 1900, (-.32, .85, -.36), (.32, 1.35, .24)); w.add(ball(on(coat, 0, 1.085, .024), (.022, .026, .014)), 4, 200, h=.0055)
    w.add(cut(shell(coat.outer, -.012, .011), lambda p: np.abs((p[:, 0] * .72 + (p[:, 1] - .86) * .69)) - .020, above(.66), below(1.12), sleeve(sex, -.01), k=.008), 5, 1300, sym=False, h=.0074)
    q0, q1 = np.array([.075, .66, -.330]), np.array([-.150, 1.115, -.290]); w.add(minus(cone(q0, q1, .052, .060), cone(q1, q1 + (q1 - q0) * .3, .044, .046), k=.008), 1, 900, (-.36, .55, -.46), (.36, 1.3, -.1), sym=False, rigid='chest')
    u = (q1 - q0) / np.linalg.norm(q1 - q0); w.add(union(*[cone(q0 + u * t, q0 + u * (t + .022), .064 + t * .012, .064 + t * .012) for t in (.05, .46)]), 5, 700, (-.36, .55, -.46), (.36, 1.3, -.1), sym=False, rigid='chest', h=.007); arrows = []
    for dx, dz in ((0, .012), (.026, -.010), (-.022, -.016), (.004, -.030)):
        o = q1 + np.array([dx, 0, dz]); arrows += [cone(o, o + u * .07, .007, .007), box(o + u * .085, (.004, .034, .016), .003, np.stack([np.array([u[1], -u[0], 0]), u, [0, 0, 1]], 1))]
    w.add(union(*arrows), 7, 900, (-.4, 1.0, -.46), (.1, 1.4, -.1), .0060, sym=False, rigid='chest')
    w.add(cut(shell(trunk(sex), .0, .060), below(.700), above(.645), k=.010), 1, 1300); w.add(box(front(grow(trunk(sex), .060), 0, .672) + [0, 0, .004], (.031, .028, .010), .008), 4, 260, h=.006); w.add(mirror(box((.245, .600, .040), (.026, .044, .036), .014)), 5, 500, rigid='hips')
    gloves(w, sex, 5, end=ARM_LEN - .05); arm = on_arm(sex, .036, UPPER + .060, ARM_LEN - .025); w.add(arm, 1, 1300); w.add(union(*[cuff(arm, UPPER + a, UPPER + a + .016, .008) for a in (.085, .150, .215)]), 5, 1500, h=.0070)
    w.add(pants(sex, .016, .60, .03), 6, 2800); boots(w, sex, 1, 5, .065, 5, .028); return w
def staff(sex):
    w = wear('staff', sex, tone('#5b3fa6', 'cloth', 0, 'main', 'stars', '#f3d27a', .125, .26), tone('#e6b450', 'gold'), tone('#3b2873', 'cloth', 0, 'deep'), tone('#f4ecdf', 'cloth'), tone('#6fe3ff', 'gem', .55), tone('#4a3029', 'leather'), tone('#5b3fa6', 'cloth', 0, 'main', 'stars', '#f3d27a', .125, .26))
    w.pack.meta['tones'][6][4]['drape'] = 1
    under = shirt(sex, .014, None, .62, (.108, .070, .13), .0); w.add(under, 3, 2600)
    wide = lambda p: .032 + .056 * ease(UPPER + .02, ARM_LEN, (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D) * (np.abs(p[:, 0]) > .30)
    robe = cloth(shirt_base(sex), wide, above(.62), sleeve(sex, ARM_LEN - .045), holes=[lambda p: np.maximum(np.abs(p[:, 0]) - .012 - .080 * np.clip((p[:, 1] - .86) / .24, 0, 2), .01 - p[:, 2])]); w.add(robe, 0, 4200, (-.90, .30, -.32), (.90, 1.3, .32))
    w.add(cuff(robe, ARM_LEN - .068, ARM_LEN - .036, .010), 1, 1400, (-.95, .30, -.32), (.95, 1.0, .32), .0078)
    rows = [(.700, WAIST[sex] + .034, .158), (.58, .244, .188), (.40, .304, .240), (.18, .365, .296), (-.02, .410, .336), (-.12, .430, .350)]
    slit = lambda p: np.where(p[:, 2] > 0, .012 + .13 * ease(.62, -.12, p[:, 1]) - np.abs(p[:, 0]), -1)
    gown_ = skirt(rows, 8, .030, sex=sex, gap=.042); w.add(cut(gown_, slit), 6, 5000, (-.52, -.18, -.45), (.52, .74, .45), .0100, weigh=skirt_weights())
    w.add(skirt_edge(gown_, -.136, -.090, .008, slit), 1, 2200, (-.52, -.18, -.45), (.52, .0, .45), .0092, weigh=skirt_weights())
    inner = skirt([(.68, WAIST[sex] + .012, .134), (.58, .216, .162), (.45, .254, .194), (.20, .316, .250), (-.08, .360, .290)], 7, .020, sex=sex, gap=.020); w.add(inner, 3, 3000, (-.45, -.14, -.36), (.45, .72, .36), .0100, weigh=skirt_weights())
    cap = cloth(shirt_base(sex), lambda p: .050 + .022 * ease(1.10, .97, p[:, 1]), above(.985), sleeve(sex, .125), below(1.25), lambda p: open_front(p), holes=[ball(NECK, (.105, .080, .14))])
    open_front = lambda p: np.where(p[:, 2] > 0, .35 * (1.10 - p[:, 1]) - np.abs(p[:, 0]), -1)
    w.add(cap, 2, 3200, (-.50, .88, -.34), (.50, 1.32, .34)); w.add(union(edge(cap, .975, 1.003, .008, only=(open_front, sleeve(sex, .115))), cut(cuff(cap, .108, .134, .008), above(.985))), 1, 1800, (-.52, .86, -.34), (.52, 1.25, .34), .0074); w.add(neck_stand(sex, .024, 1.176, 0, .116), 1, 1000, (-.25, 1.0, -.25), (.25, 1.35, .25))
    gem = on(cap, 0, 1.092, .012); w.add(ball(gem, (.030, .034, .018)), 1, 320, h=.0065); w.add(ball(gem + [0, 0, .010], (.020, .024, .016)), 4, 220, h=.0055)
    w.add(cut(shell(trunk(sex), .0, .062), below(.712), above(.645), k=.012), 1, 1500); w.add(ball(front(grow(trunk(sex), .062), 0, .678), (.024, .024, .014)), 4, 200, h=.0055); w.add(mirror(box((.250, .585, .045), (.030, .046, .036), .016)), 5, 500, rigid='hips')
    boots(w, sex, 5, 5, .03, 1, .018); return w
