"""Pen paths for the hand-lettered name (assets/name.png, 746x240), in the order it was written.

Each stroke is a list of waypoints along the middle of the brush stroke. They are smoothed into
curves and used as a mask that "writes" the lettering on: see the .name svg in index.html.
Run:  python3 scripts/name-strokes.py            -> prints the <mask> markup to paste
      python3 scripts/name-strokes.py preview.png -> draws the paths over the lettering to check them
"""
import math, sys

# (name, width, waypoints, pause before) -- width: how thick the "pen" is, enough to cover the ink
STROKES = [
    ('s',        30, [(93,75),(86,70),(76,63),(64,63),(55,72),(51,92),(49,118),(47,140),(42,158),(32,170),(20,172),(11,164),(14,150),(28,138),(48,131),(64,126),(85,116),(108,106)], 0),
    ('o',        30, [(108,106),(118,96),(132,86),(147,86),(156,95),(155,118),(148,138),(134,151),(120,150),(113,132),(114,110),(122,96),(138,87),(152,92),(150,112),(156,121),(176,118),(194,110),(204,86)], 0),
    ('p stem',   30, [(207,70),(204,82),(203,100),(200,125),(195,150),(188,175),(180,200),(172,225),(169,234)], 0),
    ('p bowl',   28, [(199,124),(206,108),(220,92),(238,84),(252,90),(254,108),(246,130),(232,146),(214,151),(201,143),(214,132),(236,128),(258,116),(280,106),(293,103)], 0.08),
    ('h loop',   30, [(293,103),(306,80),(318,50),(330,24),(338,15),(346,20),(346,40),(336,60),(318,72),(306,92),(299,115),(293,138),(287,163),(284,170)], 0),
    ('h hump, i',28, [(289,148),(304,126),(322,108),(344,99),(356,98),(349,112),(343,135),(345,155),(354,162),(372,152),(388,134),(398,110),(402,92),(410,91),(404,110),(402,135),(401,155),(410,163),(426,154),(442,140),(455,130)], 0),
    ('e',        28, [(455,130),(470,120),(486,104),(497,95),(488,88),(470,92),(457,112),(455,135),(462,154),(478,160),(498,152),(514,138),(524,126)], 0),
    ('i dot',    16, [(418,60),(426,63)], 0.12),
    ('l',        30, [(570,97),(590,99),(608,101),(622,93),(640,80),(658,60),(672,36),(676,24),(668,17),(658,22),(645,45),(630,72),(618,96),(608,122),(603,150),(604,172),(613,186),(628,184),(644,166),(660,140),(672,116),(678,104)], 0.15),
    ('i',        28, [(670,102),(684,104),(676,122),(672,140),(670,155),(678,163),(694,162),(712,150),(728,138),(737,131)], 0),
    ('i dot',    18, [(683,81),(704,82)], 0.12),
]
SPEED = 1500   # image px per second of "writing"
START = 0.25   # pause before the first stroke

def catmull(pts):
    """smooth cubic bezier path through the points"""
    d = f"M{pts[0][0]},{pts[0][1]}"
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]},{p2[1]}"
    return d

def length(pts):
    return sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))

def timeline():
    t = START
    for name, w, pts, pause in STROKES:
        t += pause
        dur = max(length(pts) / SPEED, 0.08)
        yield name, w, pts, t, dur
        t += dur

if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    im = Image.open('assets/name.png').convert('RGBA')
    bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im)
    over = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(over)
    colors = [(230, 60, 60, 90), (60, 170, 80, 90), (240, 150, 30, 90), (150, 60, 200, 90)]
    for i, (name, w, pts, t, dur) in enumerate(timeline()):
        d.line(pts, fill=colors[i % 4], width=w, joint='curve')
        d.text(pts[0], str(i + 1), fill=(0, 0, 0, 255))
    bg.alpha_composite(over); bg.convert('RGB').resize((im.width * 2, im.height * 2)).save(sys.argv[1])
else:
    for name, w, pts, t, dur in timeline():
        print(f'        <path pathLength="1" d="{catmull(pts)}" stroke-width="{w}" style="animation-duration:{dur:.2f}s;animation-delay:{t:.2f}s"/>  <!-- {name} -->')
    print(f'<!-- total {t + dur:.2f}s -->', file=sys.stderr)
