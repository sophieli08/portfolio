"""Pen paths for the hand-lettered name (assets/name.png, 746x240), in the order it was written.

Each stroke is a list of waypoints along the middle of the brush stroke. They are smoothed into
curves and used as a mask that "writes" the lettering on: see the .name svg in index.html.
Run:  python3 scripts/name-strokes.py            -> prints the <mask> markup to paste
      python3 scripts/name-strokes.py preview.png -> draws the paths over the lettering to check them
"""
import math, sys

# (name, width, waypoints, pause before) -- width: how thick the "pen" is, enough to cover the ink
# (name, waypoints, pen lifts before it?) in writing order. Strokes that follow without a pen
# lift are one continuous movement; the pen only slows down at real lifts.
STROKES = [
    ('s',         [(93,75),(86,70),(76,63),(64,63),(55,72),(51,92),(49,118),(47,140),(42,158),(32,170),(20,172),(11,164),(14,150),(28,138),(48,131),(64,126),(85,116),(108,106)], True),
    ('o',         [(108,106),(118,96),(132,86),(147,86),(156,95),(155,118),(148,138),(134,151),(120,150),(113,132),(114,110),(122,96),(138,87),(152,92),(150,112),(156,121),(176,118),(194,110),(204,86)], False),
    ('p stem',    [(204,86),(207,70),(204,82),(203,100),(200,125),(195,150),(188,175),(180,200),(172,225),(169,234)], False),
    ('p bowl',    [(199,124),(206,108),(220,92),(238,84),(252,90),(254,108),(246,130),(232,146),(214,151),(201,143),(214,132),(236,128),(258,116),(280,106),(293,103)], True),
    ('h loop',    [(293,103),(306,80),(318,50),(330,24),(338,15),(346,20),(346,40),(336,60),(318,72),(306,92),(299,115),(293,138),(287,163),(284,170)], False),
    ('h hump, i', [(284,170),(289,148),(304,126),(322,108),(344,99),(356,98),(349,112),(343,135),(345,155),(354,162),(372,152),(388,134),(398,110),(402,92),(410,91),(404,110),(402,135),(401,155),(410,163),(426,154),(442,140),(455,130)], False),
    ('e',         [(455,130),(470,120),(486,104),(497,95),(488,88),(470,92),(457,112),(455,135),(462,154),(478,160),(498,152),(514,138),(524,126)], False),
    ('l',         [(570,97),(590,99),(608,101),(622,93),(640,80),(658,60),(672,36),(676,24),(668,17),(658,22),(645,45),(630,72),(618,96),(608,122),(603,150),(604,172),(613,186),(628,184),(644,166),(660,140),(672,116),(678,104)], True),
    ('i',         [(678,104),(670,102),(684,104),(676,122),(672,140),(670,155),(678,163),(694,162),(712,150),(728,138),(737,131)], False),
    ('i dot',     [(418,60),(426,63)], True),
    ('i dot',     [(683,81),(704,82)], True),
]
SPEED = 1900   # image px per second while the pen moves
LIFT = 0.05    # seconds the pen is off the paper between lifts
EASE = 0.06    # seconds to speed up / slow down at each lift
START = 0.2    # pause before the first stroke
TIP = 0.07     # how long a pixel takes to fade in once the pen reaches it (the soft pen tip)

def catmull(pts):
    """smooth cubic bezier path through the points"""
    d = f"M{pts[0][0]},{pts[0][1]}"
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]},{p2[1]}"
    return d

def sample(pts, step=1.5):
    """dense points along the smoothed curve through the waypoints"""
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        n = max(2, int(math.dist(p1, p2) / step))
        for k in range(n):
            t = k / n; u = 1 - t
            out.append((u**3*p1[0] + 3*u*u*t*c1[0] + 3*u*t*t*c2[0] + t**3*p2[0],
                        u**3*p1[1] + 3*u*u*t*c1[1] + 3*u*t*t*c2[1] + t**3*p2[1]))
    out.append(pts[-1])
    return out

def pen_times():
    """(x, y, time) for every sampled pen position: constant speed within a movement,
    easing in and out only where the pen lifts"""
    groups = []
    for name, pts, lift in STROKES:
        if lift or not groups: groups.append([])
        groups[-1].extend(sample(pts))
    out, t = [], START
    for g in groups:
        d = [0.0]
        for i in range(1, len(g)): d.append(d[-1] + math.dist(g[i - 1], g[i]))
        L = d[-1]; cruise = L / SPEED
        # time to cover distance x with a smooth ramp of EASE seconds at each end
        dur = cruise + EASE
        for (x, y), dist in zip(g, d):
            f = dist / L if L else 1.0
            # invert a trapezoid speed profile: slow start/end, steady middle
            a = EASE / dur
            # position fraction p(t) for trapezoid; solve t for given f by bisection
            lo, hi = 0.0, 1.0
            for _ in range(30):
                m = (lo + hi) / 2
                if m < a: pf = (m * m / (2 * a)) / (1 - a)
                elif m > 1 - a: pf = 1 - ((1 - m) ** 2 / (2 * a)) / (1 - a)
                else: pf = (m - a / 2) / (1 - a)
                lo, hi = (m, hi) if pf < f else (lo, m)
            out.append((x, y, t + lo * dur))
        t += dur + LIFT
    return out, t - LIFT

def length(pts):
    return sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))

def timeline():
    t = START
    for name, w, pts, pause in STROKES:
        t += pause
        dur = max(length(pts) / SPEED, 0.08)
        yield name, w, pts, t, dur
        t += dur

if __name__ == '__main__':
    import numpy as np
    from PIL import Image
    from scipy.spatial import cKDTree
    im = np.asarray(Image.open('assets/name.png').convert('RGBA'))
    pts, total = pen_times()
    tree = cKDTree([(x, y) for x, y, _ in pts])
    times = np.array([t for _, _, t in pts])
    ys, xs = np.nonzero(im[:, :, 3] > 0)
    dist, _ = tree.query(np.c_[xs, ys])
    # where strokes cross, ink sits about as close to both pens: give it to whichever pen got
    # there first (any pen within a few px of the closest one), so an earlier stroke never has
    # holes waiting on a later one
    t_px = np.empty(len(xs))
    for k, (x, y, d0) in enumerate(zip(xs, ys, dist)):
        near = tree.query_ball_point((x, y), d0 + 6)
        t_px[k] = times[near].min()
    tmap = np.full(im.shape[:2], 255, np.uint8)
    tmap[ys, xs] = np.clip(np.round(t_px / total * 254), 0, 254).astype(np.uint8)
    # smooth out single-pixel speckles in the timing (median over inked neighbours only)
    from scipy.ndimage import generic_filter
    ink = im[:, :, 3] > 0
    def med(v):
        v = v[v < 255]
        return np.median(v) if len(v) else 255
    sm = generic_filter(tmap.astype(float), med, size=5)
    tmap[ink] = sm[ink].astype(np.uint8)
    Image.fromarray(tmap).save('assets/name-time.png', optimize=True)
    print(f'assets/name-time.png written: writing takes {total:.2f}s (data-duration), tip {TIP}s')
    if len(sys.argv) > 1:  # preview: color every ink pixel by when it appears
        import colorsys
        rgb = np.zeros((*tmap.shape, 3), np.uint8) + 255
        for v in range(255):
            r, g, b = colorsys.hsv_to_rgb(0.75 * v / 254, 0.9, 0.9)
            rgb[tmap == v] = (int(r * 255), int(g * 255), int(b * 255))
        Image.fromarray(rgb).resize((im.shape[1] * 2, im.shape[0] * 2)).save(sys.argv[1])
