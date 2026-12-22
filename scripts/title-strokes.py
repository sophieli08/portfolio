"""Hand-lettered project titles: cuts the words out of the iPad export, brings them to one size, and works out
when the pen reaches each bit of ink, so assets/js/ink.js can write them on in handwriting order.

Each assets/titles/<name>.webp is data, not a picture: red = ink coverage, green = when it is written (0-255),
blue = which of the two inks (0 = downstroke blue, 255 = upstroke lavender).

Run from the repo root:  python3 scripts/title-strokes.py             -> writes assets/titles/*.webp, prints the sizes
                         python3 scripts/title-strokes.py preview.png -> also draws the pen paths to check them
Needs pillow, numpy, scipy.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from scipy.spatial import cKDTree

X = 64  # height of a lowercase letter in the output, in px; every title shares it

# The dormant lettering grows from left to right: its lowercase letters are about 51px tall at the d and 72px at
# the n, on a flat baseline. Stretch each column about the baseline so they all stand X tall, like the other titles.
LEVEL = {'dormant': (51, .085, 18)}  # height of a lowercase letter at the left edge, its growth per px, rows added on top

def level(out, base, grow):
    h0, slope, pad = grow
    H, W = out.shape[:2]
    out = np.concatenate([np.zeros((pad, W, 3)), out]); base += pad
    yy, xx = np.mgrid[0:H + pad, 0:W].astype(float)
    src = base + (yy - base) * (h0 + slope * xx) / X  # where each output pixel comes from
    fit = lambda m, order: ni.map_coordinates(m, [src, xx], order=order, mode='constant')
    out = np.dstack([fit(out[..., 0], 1), fit(out[..., 1], 0), fit(out[..., 2], 0)])
    out[out[..., 0] < 1] = 0
    return out, pad

# The d of dormant rises in a tall, narrow loop. Above the lowercase letters, squash it toward them and widen it a
# little, fading both out toward the stem and the letters beside it. Then trim the rows it no longer reaches.
LOOP = {'dormant': dict(line=70, x0=12, x1=86, cx=49, squash=.78, widen=1.15, crop=14)}

def loop(out, k):
    H, W = out.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    across = np.clip(np.minimum(xx - k['x0'], k['x1'] - xx) / 14, 0, 1)  # 0 outside the d, 1 over its loop
    up = np.clip((k['line'] - yy) / 20, 0, 1)                            # 0 at the lowercase height, 1 well above it
    sy = np.where(yy < k['line'], k['line'] - (k['line'] - yy) * (1 + (1 / k['squash'] - 1) * across), yy)
    sx = k['cx'] + (xx - k['cx']) / (1 + (k['widen'] - 1) * across * up)
    fit = lambda m, order: ni.map_coordinates(m, [sy, sx], order=order, mode='constant')
    out = np.dstack([fit(out[..., 0], 1), fit(out[..., 1], 0), fit(out[..., 2], 0)])[k['crop']:]
    out[out[..., 0] < 1] = 0
    return out, -k['crop']

# Strokes in the order they are written, as points along the middle of the brush. A new string is a pen lift.
DORMANT = """347,189 325,172 305,185 290,215 288,240 300,270 315,262 330,230 345,192
370,168 395,130 407,80 400,48 385,45 365,90 357,150 358,210 370,260 385,278 400,250
440,168 418,185 412,230 420,265 432,278 448,262 460,230 462,200 455,175 442,170 432,180 436,200 450,213 470,207 490,180 499,150 494,130 482,124 472,132 478,146 495,150 520,148 530,160 528,200 527,250 535,280 545,288 560,260 570,225
582,140 580,200 590,255 595,267 605,225 615,180 632,140 642,145 642,180 636,220 645,235 655,225 670,185 690,150 708,147 712,175 702,220 703,260 712,278 725,260 735,225
790,147 772,142 755,165 742,200 745,230 755,246 768,235 780,190 790,160
812,130 803,180 800,220 808,260 825,282 840,265 855,225 862,205
880,130 875,190 878,240 881,257 888,225 905,165 930,118 945,120 948,150 937,190 938,230 950,251 965,240 980,205 990,170
1021,75 1012,130 1005,190 1005,240 1015,280 1028,297 1045,270 1065,220 1077,175
905,103 912,88 940,83 985,95 1030,104 1060,105 1080,95 1085,83"""
CULTURAL = """1235,401 1225,393 1205,392 1185,415 1172,460 1178,510 1198,538 1215,533 1245,490 1265,440
1296,398 1285,420 1281,450 1288,485 1300,500 1315,480 1335,425
1363,385 1352,420 1345,470 1350,520 1365,546 1385,530 1408,475 1422,425
1465,392 1490,345 1503,290 1503,255 1490,243 1470,260 1450,310 1440,370 1438,430 1442,490 1460,532 1480,522 1505,475 1523,435
1568,265 1555,310 1545,370 1540,430 1542,490 1552,535 1563,546 1580,525 1605,470 1615,445
1645,390 1637,410 1630,450 1633,490 1643,505 1655,495 1675,445
1712,382 1700,410 1690,460 1692,500 1705,535 1718,539 1740,505 1758,450 1768,390 1765,355 1757,350 1753,360 1770,370 1800,375 1805,395 1795,430 1788,480 1792,530 1807,553 1825,540 1850,505 1860,485
1935,412 1918,403 1900,410 1880,440 1870,475 1880,506 1895,500 1915,460 1940,408
1958,395 1945,440 1935,500 1940,540 1950,555 1968,535 1995,475 2015,425
2058,402 2085,365 2110,305 2115,275 2105,263 2090,280 2065,335 2045,400 2035,455 2032,500 2040,535 2052,542 2080,520 2115,480 2145,441
1507,368 1550,363 1590,356 1602,351"""
SHOW = """1834,1100 1833,1088 1820,1085 1800,1092 1790,1120 1800,1155 1812,1190 1805,1215 1785,1228 1770,1215 1770,1200 1785,1182 1825,1160 1862,1135
1900,1110 1925,1075 1943,1030 1945,1005 1932,993 1915,1005 1895,1055 1882,1110 1875,1170 1880,1232 1890,1200 1910,1150 1930,1115 1950,1103 1958,1120 1945,1160 1942,1195 1955,1217 1970,1205 1985,1185
2040,1106 2015,1115 2000,1150 2005,1195 2025,1218 2045,1205 2057,1170 2059,1135 2050,1112 2040,1118 2034,1145 2045,1175 2058,1180 2080,1160 2100,1128
2120,1115 2112,1150 2105,1195 2112,1230 2125,1240 2140,1220 2158,1165
2175,1122 2175,1160 2185,1205 2205,1235 2222,1235 2238,1205 2241,1150 2232,1095 2212,1058 2190,1042 2172,1050 2180,1060 2215,1064 2260,1060 2300,1058 2312,1070 2306,1098"""
SIGNAL = """405,665 398,710 393,760 393,810 400,850 412,860 428,835 439,790
488,688 508,665 521,640 512,632 495,645 470,700 456,750 452,800 455,850 457,862 465,835 480,800 500,765 515,765 525,775 515,810 512,840 525,858 540,840 553,805
588,803 605,785 608,768 597,759 580,775 570,810 577,840 590,856 610,848 635,815 648,793
325,765 315,752 325,740 370,725 410,715 453,705
772,748 763,740 745,745 738,765 745,800 752,830 745,855 720,872 700,865 695,850 705,835 740,820 780,800 798,785
820,755 812,790 808,830 815,855 825,860 840,840 862,795
924,748 905,742 888,760 875,790 875,815 883,829 895,820 910,780 927,742
944,735 940,780 933,830 920,880 905,925 880,950 860,953 850,940 855,920 880,890 915,860 950,830 978,793
1000,735 992,780 990,830 1000,872 1010,840 1022,800 1040,760 1058,738 1072,740 1070,770 1055,805 1053,840 1070,860 1085,850 1100,828
1160,756 1145,752 1125,770 1112,800 1115,830 1128,843 1140,830 1158,795
1188,738 1178,780 1172,830 1180,860 1192,869 1208,850 1227,800
1270,745 1295,715 1312,680 1310,663 1295,662 1275,690 1255,740 1243,790 1243,840 1255,868 1270,870 1290,845 1322,797
812,711 832,711
1465,740 1458,730 1445,735 1437,755 1447,790 1457,820 1450,850 1428,869 1413,860 1412,845 1425,825 1460,803 1498,770
1540,745 1520,760 1513,795 1520,835 1535,850 1550,835 1562,800 1563,770 1553,748 1545,752 1538,775 1545,805 1560,817 1580,808 1597,795
1660,758 1655,745 1640,743 1622,765 1612,800 1618,835 1635,856 1655,840 1677,805
1708,742 1698,775 1692,810 1697,845 1712,858 1730,840 1750,805
1783,795 1802,780 1812,755 1805,738 1790,740 1772,770 1767,800 1775,832 1790,839 1812,822 1835,785
1875,672 1862,710 1850,770 1848,820 1855,860 1868,875 1885,850 1905,805
1918,752 1913,780 1915,812 1928,828 1942,800 1958,750
1974,732 1975,780 1968,840 1955,890 1935,940 1905,972 1875,985 1850,975 1848,960 1870,940 1910,928 1955,926 2000,928 2040,935 2063,928
1755,710 1757,698 1780,694 1830,700 1890,714 1925,718 1945,710 1955,699
1690,702 1711,702"""
SPARK = """363,1038 360,1090 362,1150 368,1210 380,1265 390,1302 385,1290 380,1240 382,1170 392,1110 410,1065 425,1052 438,1070 435,1100 425,1140 405,1175 392,1178 388,1160 405,1138 440,1127 470,1118
503,1117 520,1095 527,1070 517,1055 500,1060 487,1090 487,1130 497,1158 510,1164 530,1145 550,1095 560,1060
578,1048 572,1090 564,1140 565,1195 578,1150 600,1095 625,1058 645,1060 648,1080 635,1120 632,1150 642,1168 660,1145 683,1097
705,1048 700,1090 695,1140 699,1192 712,1155 735,1100 765,1058 785,1060 785,1085 772,1130 770,1158 782,1174 800,1160 828,1115
1002,1047 990,1044 975,1055 972,1080 980,1115 985,1145 975,1175 945,1195 920,1190 913,1178 925,1160 970,1142 1010,1120 1032,1093
1055,1045 1048,1100 1040,1180 1035,1260 1040,1342 1045,1320 1050,1240 1060,1180 1075,1130 1095,1085 1120,1063 1135,1075 1135,1105 1122,1145 1100,1180 1080,1188 1068,1175 1078,1155 1110,1138 1150,1120 1168,1110
1243,1065 1222,1057 1200,1070 1185,1105 1187,1135 1198,1153 1212,1143 1228,1110 1243,1075
1268,1045 1255,1090 1243,1140 1240,1180 1250,1210 1262,1210 1285,1175 1305,1120 1322,1060 1328,1025 1320,1017 1312,1021 1335,1030 1362,1042 1368,1055 1350,1090 1335,1140 1333,1180 1347,1208 1365,1195 1385,1155 1398,1120
1438,1088 1460,1055 1480,1010 1480,982 1465,978 1445,1005 1425,1060 1412,1120 1407,1160 1410,1190
1470,1097 1455,1115 1432,1134 1445,1160 1470,1170 1500,1165 1518,1152"""
RISING = """347,1580 360,1540 372,1480 376,1420 370,1393 357,1390 355,1396 390,1398 425,1402 433,1415 420,1450 412,1500 415,1550 430,1580 445,1560 465,1520 482,1470
507,1425 500,1460 493,1510 497,1550 508,1565 525,1545 550,1490 568,1455
620,1422 615,1412 600,1410 583,1425 583,1450 597,1490 602,1530 595,1562 575,1576 560,1565 562,1548 580,1525 625,1492 670,1445
687,1422 682,1460 678,1510 683,1550 698,1565 715,1545 745,1475
767,1425 762,1470 762,1520 770,1568 780,1530 800,1475 835,1425 850,1425 852,1445 832,1490 830,1530 842,1560 860,1550 893,1500
972,1440 955,1430 930,1440 912,1480 907,1510 915,1525 935,1510 965,1462
992,1425 980,1470 968,1530 955,1580 935,1615 900,1638 865,1643 848,1630 852,1612 880,1603 920,1605 960,1617 1006,1625
503,1388 519,1388
674,1385 695,1385
1167,1433 1155,1424 1138,1425 1125,1445 1128,1480 1143,1520 1150,1550 1140,1573 1120,1581 1105,1570 1105,1553 1130,1525 1165,1490 1188,1468
1225,1342 1215,1400 1205,1460 1203,1520 1210,1570 1227,1590 1243,1570 1265,1525
1335,1447 1315,1440 1295,1455 1278,1490 1280,1530 1292,1550 1305,1535 1325,1490
1365,1425 1350,1460 1338,1510 1340,1560 1360,1588 1380,1570 1405,1510 1425,1450 1430,1405 1420,1388 1410,1392 1430,1402 1465,1412 1480,1425 1462,1460 1445,1510 1440,1555 1455,1587 1475,1570 1505,1530 1538,1488
1105,1398 1105,1380 1125,1371 1165,1373 1215,1383 1255,1391 1285,1383 1295,1365
1698,1436 1730,1405 1757,1360 1765,1325 1755,1310 1735,1318 1705,1370 1675,1440 1660,1510 1655,1580 1662,1625 1675,1645 1692,1635 1702,1600 1695,1560 1675,1538 1695,1541 1725,1528 1750,1507
1775,1442 1768,1480 1768,1525 1780,1552 1795,1535 1808,1490
1840,1425 1825,1470 1818,1520 1822,1570 1838,1595 1860,1585 1878,1550 1890,1515
1920,1422 1910,1470 1907,1520 1921,1580 1932,1540 1950,1490 1975,1448 2000,1432 2005,1450 1990,1490 1985,1535 1998,1562 2020,1545 2048,1505
2128,1440 2108,1427 2085,1440 2068,1480 2065,1525 2080,1552 2095,1540 2112,1495 2127,1447
2163,1446 2200,1405 2225,1350 2232,1320 2222,1307 2200,1318 2170,1370 2150,1430 2140,1490 2142,1545 2160,1580 2180,1590 2205,1575 2240,1515 2272,1447
1595,1430 1615,1450 1640,1458 1662,1453"""
# name: pieces of (file, strokes, letter height in the source, baseline in the source, left edge in letter heights)
TITLES = {
    'dormant': [('lettering', DORMANT, 140, 282, 0)],
    'the-signal-society': [('lettering', SIGNAL, 125, 866, 0)],
    'penn-spark': [('lettering', SPARK, 145, 1200, 0)],
    'cultural-show': [('lettering', CULTURAL, 160, 550, 0), ('lettering', SHOW, 143, 1236, 6.5)],
    'rising-star-fund': [('lettering', RISING, 160, 1580, 0)],
}

def ink(file):
    """coverage and lavender-ness of every pixel of a source"""
    a = np.array(Image.open(f'scripts/titles/{file}.png').convert('RGBA')).astype(float)
    cover = np.clip((255 - a[..., 0]) / 95, 0, 1)                     # cyan and blue ink share a red of about 160
    green = 255 - (255 - a[..., 1]) / np.maximum(cover, .05)          # cyan has full green, the blue hairlines less
    return cover, np.clip((250 - green) / 55, 0, 1) * (cover > .05)

def curve(pts):
    """Catmull-Rom curve through the points, about one sample per px"""
    p = np.array([pts[0], *pts, pts[-1]], float); out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        t = np.linspace(0, 1, max(int(np.hypot(*(c - b))), 2), endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack([*out, p[-1:]])

sheets = []
for name, pieces in TITLES.items():
    parts, clock = [], 0
    for file, strokes, size, base, left in pieces:
        cover, tone = ink(file)
        strokes = [[tuple(map(float, q.split(','))) for q in s.split()] for s in strokes.splitlines()]
        # keep only the ink these strokes run through, so neighboring words stay out
        labels, _ = ni.label(cover > .02, np.ones((3, 3)))
        paths = [curve(s) for s in strokes]
        near = np.zeros(cover.shape, bool)
        allp = np.rint(np.vstack(paths)).astype(int)
        near[np.clip(allp[:, 1], 0, cover.shape[0] - 1), np.clip(allp[:, 0], 0, cover.shape[1] - 1)] = True
        keep = np.isin(labels, np.setdiff1d(np.unique(labels[near]), [0]))
        cover = cover * keep; edge = ni.distance_transform_edt(cover > .5)
        pts, when, width = [], [], []
        for path in paths:
            step = np.hypot(*np.diff(path, axis=0, prepend=path[:1]).T) / size
            when.append(clock + np.cumsum(step)); clock = when[-1][-1] + .35   # a beat for each pen lift
            i = np.rint(path).astype(int)
            pts.append(path); width.append(edge[np.clip(i[:, 1], 0, edge.shape[0] - 1), np.clip(i[:, 0], 0, edge.shape[1] - 1)])
        pts, when, width = np.vstack(pts), np.concatenate(when), np.concatenate(width)
        # each bit of ink belongs to the stroke whose edge is closest, counting how wide the brush was there
        yy, xx = np.nonzero(cover > 0)
        dist, idx = cKDTree(pts).query(np.c_[xx, yy], k=160)
        time = np.zeros(cover.shape)
        gap = dist - width[idx]; best = when[np.take_along_axis(idx, np.argmin(gap, 1)[:, None], 1)[:, 0]]
        # where strokes cross, the ink went down with the first of them
        time[yy, xx] = np.minimum(best, np.where(gap < -3, when[idx], np.inf).min(1))
        time = time[tuple(ni.distance_transform_edt(cover == 0, return_distances=False, return_indices=True))]
        box = np.s_[yy.min():yy.max() + 1, xx.min():xx.max() + 1]
        parts.append((cover[box], time[box], tone[box], size, (base - yy.min()) / size, left))
        sheets.append((name, cover, paths))
    end = max(p[1].max() for p in parts)
    up = max(p[4] for p in parts); down = max(p[0].shape[0] / p[3] - p[4] for p in parts)
    W = int(np.ceil(max(p[5] + p[0].shape[1] / p[3] for p in parts) * X)) + 4; H = int(np.ceil((up + down) * X)) + 4
    out = np.zeros((H, W, 3))
    for cover, time, tone, size, rise, left in parts:
        k = X / size; w, h = round(cover.shape[1] * k), round(cover.shape[0] * k)
        fit = lambda m, how: np.array(Image.fromarray(m.astype(np.float32)).resize((w, h), how))
        c = fit(cover, Image.LANCZOS)
        y, x = round((up - rise) * X) + 2, round(left * X) + 2
        soft = fit(tone * cover, Image.BOX) / np.maximum(fit(cover, Image.BOX), .01)
        piece = np.dstack([np.clip(c, 0, 1) * 255, fit(time, Image.NEAREST) / end * 255, np.clip(soft, 0, 1) * 255])
        out[y:y + h, x:x + w] = np.maximum(out[y:y + h, x:x + w], piece)
    out[out[..., 0] < 1] = 0
    pad = 0
    if name in LEVEL:
        out, pad = level(out, round(up * X) + 2, LEVEL[name]); H += pad
    if name in LOOP:
        out, trim = loop(out, LOOP[name]); pad += trim; H += trim
    Image.fromarray(np.rint(out).astype(np.uint8)).save(f'assets/titles/{name}.webp', lossless=True, exact=True, method=6)
    print(f'{name}: --w:{W / X:.2f};--h:{H / X:.2f};--up:{up + (2 + pad) / X:.2f}   {W}x{H}, {clock:.0f} letter heights of pen travel')

if len(sys.argv) > 1:
    rows = []
    for name, cover, paths in sheets:
        im = Image.fromarray(np.uint8(255 - cover * 70)).convert('RGB'); d = ImageDraw.Draw(im)
        for i, p in enumerate(paths):
            d.line([tuple(q) for q in p], fill=[(220, 40, 40), (30, 140, 60), (230, 130, 0), (130, 40, 190)][i % 4], width=4)
        ys, xs = np.nonzero(cover > .1); rows.append(im.crop((xs.min() - 5, ys.min() - 5, xs.max() + 5, ys.max() + 5)))
    sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), 'white'); y = 0
    for r in rows: sheet.paste(r, (0, y)); y += r.height
    sheet.save(sys.argv[1])
