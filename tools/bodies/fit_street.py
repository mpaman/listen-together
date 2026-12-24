"""ชุดลำลองและกีฬา"""
import numpy as np
from parts import *
from cut_kit import *

# ---------- สตรีทและลำลอง ----------
def hoodie(sex):
    w = wear('hoodie', sex, tone('#2fa7a0', 'knit'), tone('#247f7c', 'knit'), tone('#3b4263'), tone('#f6f1e7', 'rubber'), tone('#ffc23d', 'leather'), tone('#f6f1e7', 'knit'))
    top = shirt(sex, .034, hem=.520, drop=.014)
    w.add(top, 0, 4400); w.add(hood_down(sex, .054), 0, 2000, (-.32, .85, -.36), (.32, 1.35, .24))
    w.add(edge(top, .500, .562, .009), 1, 1500); w.add(cuff(top, ARM_LEN - .062, ARM_LEN - .002, .009), 1, 1300)
    w.add(cut(shell(top.outer, -.010, .011), below(.765), above(.610), mirror(lambda p: p[:, 0] - .125 + np.maximum(0, p[:, 1] - .665) * .7), lambda p: .02 - p[:, 2], k=.010), 1, 900)
    w.add(mirror(tube([on(top, x, y, .004) for x, y in ((.036, 1.075), (.044, 1.02), (.043, .955), (.043, .915))], [.0075, .0075, .0075, .012])), 5, 320, h=.006)
    leg = pants(sex, .024, .64, -.090, .012); w.add(leg, 2, 3400); w.add(edge(leg, -.125, -.068, .009), 2, 1100)
    shoe(w, sex, 4, 3, lace=5, toe=3); return w
def denim(sex):
    w = wear('denim', sex, tone('#4a78b0', 'cloth', 0, None, 'pin', '#4270a6', .010, .5), tone('#f4efe6', 'knit', 0, None, 'hoop', '#d9534f', .062, .30), tone('#2f3447'), tone('#e6ad4a', 'gold'), tone('#f7f3ea', 'rubber'), tone('#d9534f', 'leather'), tone('#3c659a'), tone('#8a5a3a', 'leather'))
    w.add(shirt(sex, .012, .10, .58, drop=0), 1, 2600)
    gap = lambda y: .050 + .10 * np.clip((y - .6) / .5, 0, 1) ** 1.4
    top = shirt(sex, .036, None, .565, (.140, .085, .16), open_w=gap); w.add(top, 0, 4200)
    w.add(edge(top, .548, .612, .010, only=(lambda p: np.where(p[:, 2] > 0, gap(.60) - .003 - np.abs(p[:, 0]), -1),)), 6, 1400)
    w.add(cuff(top, ARM_LEN - .060, ARM_LEN - .006, .010), 6, 1200)
    w.add(union(neck_stand(sex, .022, 1.165, .085, .118), facing(top, lambda y: gap(y) - .004, lambda y: .062 * ease(.985, 1.06, y) + .004, .985, 1.20, .014), k=.016), 6, 1500, (-.3, .95, -.22), (.3, 1.32, .28))
    w.add(facing(top, lambda y: gap(y) - .003, lambda y: .020 + 0 * y, .560, 1.03, .006), 6, 900)
    pocket = lambda p: np.maximum(np.abs(np.abs(p[:, 0]) - .158) - .040, np.abs(p[:, 1] - .925) - .040)
    w.add(cut(shell(top.outer, -.01, .009), pocket, lambda p: .02 - p[:, 2], k=.008), 0, 700)
    w.add(cut(shell(top.outer, -.01, .015), lambda p: np.maximum(np.abs(np.abs(p[:, 0]) - .158) - .045, np.abs(p[:, 1] - .966) - .014), lambda p: .02 - p[:, 2], k=.006), 6, 600)
    w.add(mirror(union(*[ball(on(top, .158, .962, .014), (.009, .009, .006))] + [ball(on(top, gap(y) + .008, y, .006), (.010, .010, .006)) for y in (.66, .76, .86)])), 3, 300, h=.005)
    leg = pants(sex, .020, .625, -.135, .008); w.add(leg, 2, 3400); w.add(edge(leg, .590, .632, .008), 7, 1300)
    shoe(w, sex, 5, 4, lace=4, toe=4); return w
def flannel(sex):
    w = wear('flannel', sex, tone('#b93a35', 'cloth', 0, None, 'plaid', '#2b2230', .092, .34), tone('#f2ece0', 'knit'), tone('#7b6a52'), tone('#6b4128', 'leather'), tone('#efe3cd', 'rubber'), tone('#2b2230', 'leather'), tone('#efbf5a', 'gold'))
    w.add(shirt(sex, .012, .12, .57, drop=0), 1, 2600)
    gap = lambda y: .045 + .060 * np.clip((y - .55) / .5, 0, 1) + .04 * np.clip((.62 - y) / .15, 0, 1)
    top = shirt(sex, .032, None, .475, (.135, .085, .16), .014, open_w=gap); w.add(top, 0, 4400)
    w.add(union(neck_stand(sex, .018, 1.162, .080, .116), facing(top, lambda y: gap(y) - .004, lambda y: .070 * ease(1.00, 1.09, y) + .003, 1.00, 1.21, .014), k=.014), 0, 1600, (-.3, .95, -.2), (.3, 1.32, .28))
    w.add(facing(top, lambda y: gap(y) - .003, lambda y: .022 + 0 * y, .490, 1.04, .006), 0, 1000)
    w.add(cuff(top, ARM_LEN - .062, ARM_LEN - .008, .009), 0, 1200)
    leg = pants(sex, .020, .620, -.050, .0); w.add(leg, 2, 3200); w.add(edge(leg, .583, .628, .008), 5, 1300); w.add(box(on(leg, 0, .605, .010), (.024, .019, .006), .004), 6, 160, h=.005)
    boots(w, sex, 3, 4, .005, 3, .034); return w

# ---------- กีฬา ----------
def jersey(sex):
    w = wear('jersey', sex, tone('#d83a45', 'satin', 0, None, 'pin', '#b92935', .074, .5), tone('#fdf8ef', 'satin'), tone('#20305c', 'satin'), tone('#fdf8ef', 'knit', 0, None, 'hoop', '#d83a45', .050, .4), tone('#ffd23f', 'plastic'), tone('#22242e', 'rubber'))
    top = shirt(sex, .024, .175, .490, drop=.022); num = strokes([((-.052, .985), (.052, .985)), ((.052, .985), (-.012, .815))], .017); big = strokes([((-.058, 1.0), (.058, 1.0)), ((.058, 1.0), (-.015, .80))], .020)
    w.add(top, 0, 4200); w.add(neck_stand(sex, .013, 1.140, 0, .116), 1, 700, (-.2, 1.0, -.2), (.2, 1.3, .2), .0065); w.add(cuff(top, .148, .182, .009), 1, 1000); w.add(edge(top, .478, .502, .008), 1, 1300, h=.0072)
    w.add(cut(shell(top.outer, -.010, .006), num, lambda p: .0 - p[:, 2], k=.004), 1, 800, h=.0065)
    w.add(cut(shell(top.outer, -.010, .006), lambda p: big(p * [-1, 1, 1]), lambda p: p[:, 2], k=.004), 1, 900, h=.0068)
    leg = pants(sex, .030, .62, .255, .018); w.add(leg, 2, 3000); w.add(edge(leg, .248, .272, .008), 1, 1200, h=.0072)
    w.add(cut(shell(leg.outer, -.010, .006), below(.61), above(.262), mirror(lambda p: leg_side(sex, p)), k=.005), 1, 800, h=.0070)
    sock = socks(sex, .140, .013); w.add(sock, 3, 2400, (-.36, -.4, -.2), (.36, .24, .32)); w.add(edge(sock, .112, .146, .007), 1, 900, h=.0072)
    shoe(w, sex, 4, 5, lace=1, r=.024); return w
def track(sex):
    w = wear('track', sex, tone('#24407c', 'satin'), tone('#fbf6ec', 'satin'), tone('#ef4a4a', 'satin'), tone('#fbf6ec', 'rubber'), tone('#dfe5ee', 'steel'), tone('#1b2f5e', 'knit'))
    top = shirt(sex, .030, None, .525, (.108, .070, .13), .012)
    w.add(top, 0, 4400); w.add(neck_stand(sex, .026, 1.172, 0, .112), 5, 1100, (-.3, 1.0, -.25), (.3, 1.35, .25))
    chev = lambda y0, half_w: cut(shell(top.outer, -.010, .006), lambda p: (np.abs(p[:, 1] - y0 - .28 * np.abs(p[:, 0])) - half_w) * .9, sleeve(sex, .060), k=.005)
    w.add(chev(.955, .030), 1, 1800, h=.0072); w.add(chev(.895, .013), 2, 1500, h=.0066)
    side = mirror(lambda p: np.maximum(np.abs(p[:, 2]) - .017, -((p - SHOULDER) @ np.array([np.sin(H.ARM_DOWN), np.cos(H.ARM_DOWN), 0]))))
    along = lambda p: (p - SHOULDER) @ D
    w.add(cut(shell(top.outer, -.010, .006), side, mirror(lambda p: along(p) - ARM_LEN + .055), mirror(lambda p: .095 - along(p)), mirror(lambda p: .2 - p[:, 0]), k=.005), 1, 1100, h=.0072)
    w.add(line(top, (.57, 1.085), .0075), 4, 420, h=.0055); w.add(box(on(top, 0, 1.05, .010), (.007, .018, .005), .003), 4, 90, h=.0045)
    w.add(edge(top, .505, .562, .008), 5, 1500); w.add(cuff(top, ARM_LEN - .055, ARM_LEN - .002, .008), 5, 1200)
    leg = pants(sex, .024, .60, -.110, .008); w.add(leg, 0, 3400); w.add(edge(leg, -.135, -.088, .008), 5, 1100)
    w.add(cut(shell(leg.outer, -.010, .006), below(.55), above(-.082), mirror(lambda p: leg_side(sex, p)), k=.005), 1, 1300, h=.0072)
    shoe(w, sex, 1, 3, lace=2, toe=2, r=.019); return w
def leg_side(sex, p):
    y = np.clip(p[:, 1], -.06, .55); pts = np.array(H.leg_line(sex))[::-1]
    return np.maximum(np.abs(p[:, 2] - np.interp(y, pts[:, 1], pts[:, 2])) - .017, np.interp(y, pts[:, 1], pts[:, 0]) - p[:, 0])
def hoops(sex):
    w = wear('hoops', sex, tone('#6b3fb5', 'satin'), tone('#ffc93c', 'satin'), tone('#fbf6ec', 'knit'), tone('#fbf6ec', 'leather'), tone('#6b3fb5', 'rubber'))
    w.add(shirt(sex, .012, .115, .56, (.112, .085, .15), 0), 2, 2600)
    top = vest(sex, lambda p: loose(.027, .020)(p), .480, holes=[ball((0, 1.20, .06), (.118, .145, .16))]); w.add(top, 0, 3600)
    w.add(edge(top, .468, .496, .009), 1, 1500, h=.0072)
    zero = lambda p: np.abs(np.hypot((p[:, 0] - .044) / .034, (p[:, 1] - .90) / .070) - 1) * .036 - .013
    w.add(cut(shell(top.outer, -.010, .006), lambda p: np.minimum(zero(p), strokes([((-.046, .965), (-.046, .835)), ((-.046, .965), (-.072, .940))], .014)(p)), lambda p: .0 - p[:, 2], k=.004), 1, 1000, h=.0064, sym=False)
    leg = pants(sex, .034, .62, .165, .024); w.add(leg, 0, 3000); w.add(edge(leg, .150, .178, .009), 1, 1300, h=.0072)
    w.add(on_arm(sex, .012, ARM_LEN - .085, ARM_LEN - .035), 1, 700)
    sock = socks(sex, .030, .010); w.add(sock, 2, 1300, (-.36, -.4, -.2), (.36, .1, .32)); w.add(edge(sock, .008, .036, .007), 1, 800, h=.0072)
    boots(w, sex, 3, 4, -.080, None, .024); return w
