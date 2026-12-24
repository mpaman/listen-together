"""ชุดนักดาบ มีดคู่ และค้อน"""
import numpy as np
from parts import *
from cut_kit import *
from armor import *

def sword(sex):
    w = wear('sword', sex, tone('#2f56a6', 'cloth', 0, 'main'), tone('#d5dbe6', 'steel'), tone('#e6b450', 'gold'), tone('#5b3a29', 'leather'), tone('#2a4a94', 'cloth', 0, 'deep'), tone('#30344a', 'cloth'), tone('#e6b450', 'gold'), tone('#ff4b4b', 'gem', .25))
    under = shirt(sex, .016, None, .60, (.110, .080, .14), .0); w.add(under, 5, 3000)
    rows = [(.700, WAIST[sex] + .026, .150), (.58, .240, .180), (.44, .270, .212), (.30, .292, .236)]; slit = lambda p: np.where(p[:, 2] > 0, .026 - np.abs(p[:, 0]), -1)
    tab = skirt(rows, 6, .018, sex=sex); w.add(cut(tab, slit), 0, 3000, weigh=skirt_weights()); w.add(skirt_edge(tab, .285, .318, .007, slit), 2, 1500, weigh=skirt_weights(), h=.0075)
    plate = vest(sex, lambda p: .038 + .014 * np.exp(-(p[:, 0] / .05) ** 2) * (p[:, 2] > 0), .728, holes=[ball((0, 1.20, .05), (.118, .115, .16))], arm=-.03); w.add(plate, 1, 3000)
    w.add(edge(plate, .716, .752, .012), 2, 1400); w.add(neck_stand(sex, .018, 1.150, 0, .112), 2, 800, (-.2, 1.0, -.2), (.2, 1.3, .2), .007)
    gem = on(plate, 0, .965, .004); w.add(union(*[tube([on(plate, 0, .965), on(plate, s * .045, 1.005), on(plate, s * .085, 1.020)], [.013, .012, .006]) for s in (-1, 1)], tube([on(plate, 0, .965), on(plate, 0, .895)], [.012, .005])), 2, 600, h=.0058); w.add(ball(gem + [0, 0, .006], (.017, .021, .012)), 7, 160, h=.005)
    w.add(pauldron(), 1, 1600, rigid='shoulderhalf'); w.add(pauldron(rim=True), 2, 1000, rigid='shoulderhalf', h=.007)
    w.add(cut(shell(trunk(sex), .0, .058), below(.708), above(.655), k=.010), 3, 1300); w.add(box(front(grow(trunk(sex), .058), 0, .682) + [0, 0, .004], (.032, .028, .010), .008), 2, 260, h=.006)
    gloves(w, sex, 3); arm = on_arm(sex, .030, UPPER + .070, ARM_LEN - .030); w.add(arm, 1, 1400); w.add(union(cuff(arm, UPPER + .062, UPPER + .086, .009), cuff(arm, ARM_LEN - .050, ARM_LEN - .026, .009)), 2, 1300, h=.0072)
    w.add(pants(sex, .012, .62, -.02), 5, 2600); boots(w, sex, 3, 5, .005, None, .022)
    w.add(greave(sex, .038, -.040, H.KNEE[1] - .030), 1, 1400); w.add(mirror(ball(front(H.leg(sex), .160, H.KNEE[1] - .004) + [0, 0, .008], (.058, .060, .036))), 1, 600, weigh=knee_w); w.add(greave(sex, .048, H.KNEE[1] - .056, H.KNEE[1] - .030), 2, 1000, h=.0072)
    w.add(cape(.02), 4, 3200, (-.42, -.06, -.50), (.42, 1.20, .10), .0092, weigh=cape_weights); w.add(mirror(ball((.128, 1.120, -.128), (.028, .028, .032))), 2, 260, h=.007, weigh=chest_w)
    return w
def dagger(sex):
    w = wear('dagger', sex, tone('#2c2b3b', 'cloth', 0, 'deep'), tone('#b52a3a', 'knit', 0, 'main'), tone('#5a3a30', 'leather'), tone('#1f1e2a', 'leather'), tone('#c9ccd6', 'steel'), tone('#45435e', 'cloth'))
    top = shirt(sex, .016, None, .600, (.110, .080, .14), .0); w.add(top, 0, 3200)
    coat = vest(sex, .030, .600, vee(.90, 1.12, .085, .004), arm=-.015); w.add(coat, 5, 3000)
    k = 1 if sex == 'm' else .9
    wrap = union(tube([(.118 * k * np.sin(a), 1.165 + .014 * np.sin(2 * a), .114 * k * np.cos(a) + .004) for a in np.linspace(0, 6.28, 25)[:-1]], .040, closed=True), tube([(.128 * k * np.sin(a), 1.122 - .016 * np.cos(a), .128 * k * np.cos(a) + .006) for a in np.linspace(0, 6.28, 25)[:-1]], .036, closed=True), k=.012)
    w.add(wrap, 1, 2200, (-.3, .95, -.28), (.3, 1.32, .30), sym=False)
    def tails(p):
        out = np.full(len(p), 9.)
        for s, L in ((-1, .56), (1, .44)):
            y = p[:, 1]; t = np.clip((1.14 - y) / L, 0, 1); cx = s * (.045 + .055 * t) + .012 * np.sin(t * 7); d = np.abs(p[:, 2] + .172 + .090 * np.sqrt(t) + .010 * np.cos(p[:, 0] * 60) * t) * .85 - .010
            out = np.minimum(out, smax2(smax2(d, np.abs(p[:, 0] - cx) - (.030 + .022 * t), .01), smax2(y - 1.14, 1.14 - L + .5 * np.abs(p[:, 0] - cx) - y, .01), .01))
        return out
    w.add(tails, 1, 1800, (-.22, .52, -.40), (.22, 1.20, -.08), .0078, sym=False, weigh=cape_weights)
    w.add(cut(shell(coat.outer, -.012, .011), lambda p: np.abs((p[:, 0] * .72 + (p[:, 1] - .86) * .69)) - .021, above(.62), below(1.13), sleeve(sex, -.02), k=.008), 2, 1300, sym=False, h=.0074)
    for i in (-1, 0, 1):
        x, y = -.055 * i, .86 + .057 * i; w.add(tube([on(coat, x, y + .024, .014), on(coat, x, y - .030, .014)], [.008, .012]), 4, 160, h=.0055, sym=False)
    leg = pants(sex, .018, .62, .0, .0); w.add(leg, 0, 3000)
    w.add(cut(shell(trunk(sex), .0, .046), below(.662), above(.610), k=.010), 2, 1300); w.add(box(front(grow(trunk(sex), .046), 0, .636) + [0, 0, .004], (.028, .025, .010), .007), 4, 240, h=.006); w.add(mirror(box((.232, .580, .060), (.026, .042, .030), .014)), 2, 500, rigid='hips')
    gloves(w, sex, 3); w.add(on_arm(sex, .026, UPPER + .050, ARM_LEN - .020), 2, 1300); w.add(union(*[on_arm(sex, .036, UPPER + a, UPPER + a + .017) for a in (.085, .145, .205)]), 3, 1500, h=.0070)
    w.add(union(*[edge(leg, y, y + .024, .010) for y in (.285, .335)]), 2, 1500, h=.0072)
    boots(w, sex, 3, 3, .055, 2, .030); w.add(union(*[band(mirror(H.leg(sex)), .042, y, y + .018, .018) for y in (-.045, .0)]), 2, 1200, h=.0072); return w
def hammer(sex):
    w = wear('hammer', sex, tone('#a8552c', 'cloth', 0, 'main'), tone('#6a4229', 'leather'), tone('#e9d9bd', 'knit'), tone('#aeb6c4', 'steel'), tone('#e0a743', 'gold'), tone('#5b4a3a', 'cloth', 0, 'deep'), tone('#3f2a20', 'leather'))
    top = shirt(sex, .016, .13, .60, (.120, .095, .15), .0); w.add(top, 5, 2800); w.add(cuff(top, .112, .138, .008), 6, 900, h=.0072)
    coat = vest(sex, .034, .60, arm=-.012); w.add(coat, 1, 3000)
    rng = np.random.default_rng(3); a = np.linspace(0, 6.28, 19)[:-1]; k = 1 if sex == 'm' else .9
    fur = [ball((.165 * k * np.sin(t), 1.135 + .012 * rng.standard_normal(), .135 * np.cos(t) - .010), .052 + .007 * rng.random()) for t in a] + [ball((.215 * k * np.sin(t), 1.110, .130 * np.cos(t) - .01), .044) for t in a[::2]]
    w.add(union(*fur, k=.022), 2, 2600, (-.38, .95, -.32), (.38, 1.30, .32), sym=False)
    for s in (-1, 1): w.add(cut(shell(coat.outer, -.012, .010), lambda p, s=s: np.abs((p[:, 0] * .74 * s + (p[:, 1] - .84) * .67)) - .024, above(.66), below(1.10), sleeve(sex, -.02), k=.008), 6, 1200, sym=False, h=.0075)
    c = on(coat, 0, .840, .010); w.add(ball(c, (.046, .046, .018)), 4, 360, h=.0065); w.add(ball(c + [0, 0, .012], (.024, .024, .014)), 3, 180, h=.0055)
    w.add(pauldron((.126, .100, .132), (.040, .036, 0)), 3, 1700, rigid='shoulderhalf'); w.add(pauldron((.126, .100, .132), (.040, .036, 0), rim=True), 4, 1000, rigid='shoulderhalf', h=.007); w.add(mirror(union(*[cone(SHOULDER + [.075, .105, z], SHOULDER + [.112, .170, z * 1.2], .022, .004) for z in (-.055, .0, .055)])), 4, 600, (-.5, 1.0, -.2), (.5, 1.4, .2), rigid='shoulderhalf')
    rows = [(.700, WAIST[sex] + .032, .158), (.58, .244, .186), (.42, .284, .224), (.27, .310, .250)]; kilt = skirt(rows, 9, .032, sex=sex); w.add(kilt, 0, 3400, weigh=skirt_weights()); w.add(skirt_edge(kilt, .245, .320, .017), 2, 2400, weigh=skirt_weights())
    w.add(cut(shell(trunk(sex), .0, .064), below(.715), above(.635), k=.012), 6, 1500); w.add(ball(front(grow(trunk(sex), .064), 0, .674), (.050, .042, .018)), 4, 360, h=.0065)
    gloves(w, sex, 6); arm = on_arm(sex, .032, UPPER + .070, ARM_LEN - .020); w.add(arm, 3, 1300); w.add(cuff(arm, UPPER + .052, UPPER + .092, .016, .014), 2, 1000)
    w.add(pants(sex, .014, .60, .02), 5, 2600); boots(w, sex, 1, 6, .050, None, .028); w.add(band(mirror(H.leg(sex)), .056, .022, .086, .010, .014), 2, 1400); w.add(union(*[band(mirror(H.leg(sex)), .040, y, y + .020, .014) for y in (-.060, -.015)]), 6, 1200, h=.0072); return w
