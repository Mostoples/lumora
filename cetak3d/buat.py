"""LUMORA H3 untuk dicetak di Bambu Lab A1 mini (180 x 180 x 180 mm, nozzle 0,4 mm).
Semua ukuran mm. x < 0 = sisi kanan pemakai, y negatif = depan, z ke atas.
python cetak3d/buat.py  ->  cetak3d/stl/*.stl (posisi cetak) dan cetak3d/rakitan/*.stl (posisi terpasang)
"""
import math, json
from pathlib import Path
import numpy as np, trimesh
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box as kotak
from shapely.ops import unary_union
from shapely import affinity as af
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
A = Path(__file__).resolve().parent; GAP = .2                         # celah antar bagian
Z0, ZF, ZL0, ZL1, ZT, ZP, ZR = 13.4, 15.0, 17.2, 20.2, 23.4, 25.0, 28.4   # dasar, lantai, garis bawah/atas, tepi badan, pelat tutup, puncak sirip

# ---------- alat ----------
def pad(p, z0, z1): 
    ps = [q for q in (p.geoms if hasattr(p, "geoms") else [p]) if q.geom_type == "Polygon" and q.area > .02]; ps = [r for q in ps for r in (lambda g: g.geoms if hasattr(g, "geoms") else [g])(q.simplify(.004).buffer(0)) if r.area > .02]
    M = [trimesh.creation.extrude_polygon(q, z1 - z0, engine="earcut") for q in ps]; [m.apply_translation((0, 0, z0)) for m in M]
    return gabung(*M)
def gabung(*m): m = [x for x in m if x is not None and len(x.faces)]; return m[0] if len(m) == 1 else trimesh.boolean.union(m, engine="manifold")
def potong(a, *b): b = [x for x in b if x is not None]; return trimesh.boolean.difference([a, *b], engine="manifold")
def bulat(p, z0, z1, atas=0, bawah=0):
    """Tebalkan dengan tepi membulat (tangga 0,2 mm, setipis satu lapis cetak)."""
    M = []; n = lambda r: max(1, round(r / .2))
    for k in range(n(bawah)) if bawah else []: h = (k + .5) / n(bawah); M.append(pad(p.buffer(-bawah * (1 - math.sqrt(1 - (1 - h) ** 2))), z0 + bawah * k / n(bawah), z0 + bawah * (k + 1) / n(bawah) + .001))
    M.append(pad(p, z0 + bawah, z1 - atas))
    for k in range(n(atas)) if atas else []: h = (k + .5) / n(atas); M.append(pad(p.buffer(-atas * (1 - math.sqrt(1 - h ** 2))), z1 - atas + atas * k / n(atas) - .001, z1 - atas + atas * (k + 1) / n(atas)))
    return gabung(*M)
def tabung(x, y, r, z0, z1): return pad(Point(x, y).buffer(r, 24), z0, z1)
def hermite(P):
    X, Y = zip(*P); n = len(P); D = [(Y[min(i + 1, n - 1)] - Y[max(i - 1, 0)]) / (X[min(i + 1, n - 1)] - X[max(i - 1, 0)]) for i in range(n)]
    def f(x):
        x = min(max(x, X[0]), X[-1]); i = max(k for k in range(n - 1) if X[k] <= x); h = X[i + 1] - X[i]; t = (x - X[i]) / h
        return (2*t**3 - 3*t*t + 1) * Y[i] + (t**3 - 2*t*t + t) * h * D[i] + (3*t*t - 2*t**3) * Y[i + 1] + (t**3 - t*t) * h * D[i + 1]
    return f
FP = FontProperties(fname=str(A.parent / "3d/tekstur/familjen.ttf"), weight="bold")
def teks(s, h, spasi=1.08):
    """Huruf sebagai poligon; tinggi huruf besar = h, sudut kiri bawah di (0, 0)."""
    x, H = 0, []; k = h / TextPath((0, 0), "H", 100, prop=FP).get_extents().height
    for c in s:
        t = TextPath((0, 0), c, 100, prop=FP); p = Polygon()
        for q in t.to_polygons(closed_only=True): p = p.symmetric_difference(Polygon(q).buffer(0))
        b = p.bounds; H.append(af.translate(af.scale(p, k, k, origin=(0, 0)), x - b[0] * k, 0)); x += (b[2] - b[0]) * k + h * .14 * spasi
    return unary_union(H)
def logo(h):
    k = h / 78 * 1.35; f = lambda P: Polygon([((x - 8) * k, (84 - y) * k) for x, y in P]).buffer(.01)
    L = unary_union([f(p) for p in ([(24, 10), (38, 10), (38, 58), (52, 58), (38, 72), (24, 58)], [(56, 58), (88, 58), (88, 72), (42, 72)], [(8, 52), (18, 42), (22, 60), (36, 74), (28, 84)])])
    return unary_union([L, af.translate(teks("LUMORA", h), 80 * k + h * .45, 12 * k)])

# ---------- garis bentuk depan (sama dengan konsep H) ----------
e = lambda c, q: math.copysign(abs(c) ** (2 / q), c); T = math.pi; n = 360
O = [(79.5 * e(math.cos(T + T * k / n), 2.5), 10 + 52.5 * e(math.sin(T + T * k / n), 2.5)) for k in range(n + 1)]
I = [(69.5 * e(math.cos(T + T * k / n), 3.2), 10 + 8.5 * e(math.sin(T + T * k / n), 3.2)) for k in range(n + 1)]
fy = lambda x: 10 - 52.5 * max(0, 1 - (abs(x) / 79.5) ** 2.5) ** .4
DEPAN = Polygon(O + [(79.5, 40), (-79.5, 40)]).buffer(0)             # setengah bidang di belakang garis depan
jarak = lambda a, b: DEPAN.buffer(-a).difference(DEPAN.buffer(-b))    # pita sejajar garis depan, a..b mm ke dalam
BX, BY = 32.0, -10.8                                                  # pusat board di depan mata kanan (dicerminkan untuk ruang kiri)
tonjol = lambda s: kotak(s * BX - 23.6, -20, s * BX + 23.6, 8.2).buffer(-3).buffer(3)
DEK = unary_union([Polygon(O + I[::-1]).buffer(0), tonjol(-1), tonjol(1)]).buffer(2).buffer(-4).buffer(2)
DEK = DEK.intersection(DEPAN)
TENGAH = 23.5                                                          # |x| di bawah ini: dinding logo; di luar: garis cahaya
UJUNG = 5.0                                                            # garis cahaya berhenti sebelum ujung (y maks)
GARIS = [kotak(-90, -60, -TENGAH, UJUNG), kotak(TENGAH, -60, 90, UJUNG)]
SEKRUP = [(-7, -31), (7, -31), (-59.8, -13.6), (59.8, -13.6), (0, -4)]

# ---------- 1. badan depan ----------
def badan_depan():
    b = bulat(DEK, Z0, ZT, bawah=1.0)
    ruang = DEK.buffer(-2.0).difference(DEPAN.difference(DEPAN.buffer(-5.4)))                # ruang utama, di belakang jalur LED
    ruang = ruang.buffer(-.6).buffer(.6)
    b = potong(b, pad(ruang, ZF, ZT + 1))
    b = potong(b, pad(jarak(2.0, 4.2).intersection(kotak(-90, -60, 90, 7.6)), ZL0 - 1.0, ZT + 1))        # jalur strip LED (celah 2,2 mm)
    b = potong(b, *[pad(DEPAN.difference(DEPAN.buffer(-2.05)).buffer(.3).intersection(g), ZL0, ZT + 1) for g in GARIS])   # dudukan penyebar cahaya
    b = potong(b, *[pad(jarak(.75, 1.65).intersection(g.buffer(-1)), ZL0 - .9, ZL0 + .1) for g in GARIS])                 # alur pengunci
    # jendela layar menghadap ke bawah, lubang USB-C di belakang, lubang kabel
    b = potong(b, pad(kotak(-BX - 17.0, BY - 14.6, -BX + 17.0, BY + 14.6).buffer(-1.5).buffer(1.5), Z0 - 1, ZF + 1), pad(kotak(-BX - 6, 4, -BX + 6, 12), 17.6, 22.6))
    b = potong(b, *[pad(kotak(s * 74.5 - 2.2, 3, s * 74.5 + 2.2, 14), 20.4, ZT + 1) for s in (-1, 1)], *[pad(jarak(4, 6.2).intersection(kotak(min(s * 60, s * 78), -8, max(s * 60, s * 78), 3)), 18.5, ZT + 1) for s in (-1, 1)])
    # huruf menyala: dinding depan ditipiskan 0,7 mm dari dalam mengikuti huruf
    L = logo(5.4); w = L.bounds[2]; ada = []
    for q in (L.geoms if hasattr(L, "geoms") else [L]):
        m = pad(af.translate(q, -w / 2, ZL0 - 1.2), 30, 60); m.apply_transform(trimesh.transformations.rotation_matrix(T / 2, (1, 0, 0))); ada.append(m)   # (x, z) -> bidang depan
    huruf = gabung(*ada); sel = pad(jarak(.7, 2.3).intersection(kotak(-TENGAH, -60, TENGAH, 0)), Z0, ZT)
    b = potong(b, trimesh.boolean.intersection([huruf, sel], engine="manifold"))
    # alur kaca di sisi bawah
    b = potong(b, *[pad(jarak(1.5, 2.95).intersection(kotak(min(s * 8.8, s * 76.8), -60, max(s * 8.8, s * 76.8), 1.6)), Z0 - 1, Z0 + 1.9) for s in (-1, 1)])
    # lidah penyambung gagang, tiang sekrup, lubang bridge dan hidung
    b = gabung(b, *[pad(kotak(s * 76.0 - 2.7, 6, s * 76.0 + 2.7, 22.6), Z0, 19.4) for s in (-1, 1)], *[tabung(x, y, 2.6, Z0 + .5, ZT) for x, y in SEKRUP])
    b = potong(b, *[tabung(x, y, .85, ZF, ZT + 1) for x, y in SEKRUP], *[tabung(x, y, 1.15, Z0 - 1, ZF + 1) for x, y in ((-5, -20), (5, -20), (-5, -1.5 - 8), (5, -9.5))], *[silang(s * 76.0, y, 16.6, .85) for s in (-1, 1) for y in (14, 19)])
    return b
def silang(x, y, z, r, p=14): c = trimesh.creation.cylinder(r, p, sections=32); c.apply_transform(trimesh.transformations.rotation_matrix(T / 2, (0, 1, 0))); c.apply_translation((x, y, z)); return c

# ---------- 2. tutup bersirip ----------
def tutup():
    p = DEK.buffer(0); t = gabung(pad(p, ZT, ZP), bulat(jarak(0, 4.4).intersection(DEK).intersection(kotak(-90, -60, 90, 6)), ZP - .01, ZR, atas=1.0))
    dalam = DEPAN.buffer(-4.2).intersection(kotak(-64, -60, 64, -2)).difference(DEPAN.buffer(-21.5)); t = gabung(t, bulat(DEPAN.buffer(-20.5).difference(DEPAN.buffer(-23.6)).intersection(kotak(-62, -60, 62, 0)).intersection(DEK), ZP - .01, ZR, atas=1.0))
    L = LineString([q for q in O if abs(q[0]) < 66 and q[1] < 0]); N = 47; sirip, celah = [], []
    for k in range(N + 1):
        for daftar, geser, leb in ((sirip, 0, .5), (celah, .5, .95)):
            if daftar is celah and k == N: continue
            d = L.length * (k + geser) / N; a, b = L.interpolate(max(d - .1, 0)), L.interpolate(min(d + .1, L.length)); u = np.array([b.x - a.x, b.y - a.y]); u /= np.linalg.norm(u); q = L.interpolate(d)
            daftar.append(LineString([(q.x, q.y), (q.x - u[1] * 30, q.y + u[0] * 30)]).buffer(leb, cap_style=2))
    t = gabung(t, pad(unary_union(sirip).intersection(dalam), ZP - .01, ZR)); hindar = unary_union([Point(q).buffer(3.6) for q in SEKRUP])
    t = potong(t, pad(unary_union(celah).intersection(DEPAN.buffer(-6.4).difference(DEPAN.buffer(-19.4))).intersection(kotak(-60, -60, 60, -4)).difference(hindar), ZT - 1, ZR + 1))   # celah udara, juga jalan suara ke mic
    bibir = [pad(DEPAN.difference(DEPAN.buffer(-2.0)).intersection(g.buffer(-GAP)), ZL1 + .05, ZT + .01) for g in GARIS]; t = gabung(t, *bibir)
    pasak = DEK.buffer(-2.0 - GAP).difference(DEK.buffer(-3.2)).difference(DEPAN.difference(DEPAN.buffer(-7))).difference(hindar).difference(kotak(-BX - 23, -40, -BX + 23, 20)).intersection(kotak(-60, -60, 60, 20)); t = gabung(t, pad(pasak, ZT - 1.4, ZT + .01))
    return potong(t, *[tabung(x, y, 1.2, ZT - 3, ZR + 1) for x, y in SEKRUP], *[tabung(x, y, 2.3, ZP + .2, ZR + 1) for x, y in SEKRUP])

# ---------- 3. penyebar cahaya depan ----------
def penyebar(s):
    g = GARIS[0 if s < 0 else 1].buffer(-GAP); return gabung(pad(DEPAN.difference(DEPAN.buffer(-1.9)).intersection(g), ZL0 + .05, ZL1), pad(jarak(.85, 1.55).intersection(g.buffer(-1.2)), ZL0 - .7, ZL0 + .06))

# ---------- 4. gagang: dicetak rebah, sisi luar menempel di alas ----------
up = hermite([(7, 22), (25, 23.6), (55, 23.4), (85, 21), (106, 16.5), (126, 5.5), (150, -13.5)]); dn = hermite([(7, -2.4), (30, -2.4), (64.5, -2.2), (72, 4.6), (79, 9.2), (90, 9.4), (106, 6.4), (126, -3.2), (150, -22)])
Y = np.linspace(10.3, 149, 180); SISI = Polygon([(y, up(y)) for y in Y] + [(y, dn(y)) for y in Y[::-1]]).buffer(-1.5).buffer(1.5)       # (y, z)
TENG = LineString([(y, 17.0 if y < 60 else 17.0 + ((up(y) + dn(y)) / 2 - 17.0) * min(1, (y - 60) / 24)) for y in np.linspace(27, 121, 120)])
KULIT, TB, TE, TT = 2.0, 10.4, 5.8, 1.4; BATAS = 74.0                    # kulit luar, tebal badan depan, tebal ekor, tebal tutup
RUANG = SISI.buffer(-2.0).intersection(kotak(10, -40, BATAS - 1.6, 40)); JALUR = TENG.buffer(2.75, cap_style=2).intersection(SISI.buffer(-1.3)); LG = logo(6.6); LW = LG.bounds[2]; Y0L = 28.0
SEK_G = [(14, 16.6), (19, 16.6), (71.0, 13.4), (14.6, 2.0)]; TIANG = [(71.0, 13.4), (14.6, 2.0)]
ALUR = TENG.intersection(kotak(Y0L + LW + 3.5, -60, 121, 60)).buffer(1.5)
def gagang(s):
    """Koordinat lokal: u = y, v = z, tinggi = dari sisi luar ke dalam."""
    b = gabung(bulat(SISI.intersection(kotak(0, -60, BATAS, 60)), 0, TB, bawah=1.2), bulat(SISI, 0, TE, bawah=1.2))
    b = potong(b, pad(RUANG, KULIT, TB + 1), pad(JALUR, KULIT, TB + 1), pad(kotak(5, 13.2, 27, 19.6), 2.1, TB + 1))     # ruang baterai/speaker, jalur LED, mulut untuk lidah
    b = gabung(b, *[tabung(x, y, 2.5, KULIT - .1, TB) for x, y in TIANG]); b = potong(b, *[tabung(x, y, .85, KULIT + .8, TB + 1) for x, y in TIANG])
    L = af.translate(LG, Y0L, 17.0 - 6.6 / 2 - 1.37); 
    if s > 0: L = af.translate(LG, Y0L, 17.0 - 6.6 / 2 - 1.37)
    else: L = af.scale(L, -1, 1, origin=((2 * Y0L + LW) / 2, 0))                                                         # gagang kanan dibaca dari sisi kanan
    b = potong(b, pad(L, .6, KULIT + .5), pad(ALUR, -1, KULIT + 1))
    if s > 0: b = potong(b, pad(kotak(17.6, -6, 27, 1), 4.2, 7.8))                                                       # USB-C pengisi daya di bawah gagang kiri
    return b
def tutup_gagang(s):
    p = SISI.intersection(kotak(0, -60, BATAS, 60)); t = bulat(p, 0, TT, atas=.8); t = gabung(t, pad(RUANG.buffer(-GAP).difference(RUANG.buffer(-1.4)).difference(kotak(5, 11, 28, 22)).difference(unary_union([Point(q).buffer(3) for q in TIANG])), -1.2, .01))
    t = potong(t, *[tabung(x, y, 1.2, -2, 3) for x, y in SEK_G])
    if s < 0: t = potong(t, tabung(42, 9.5, 4.6, -2, 3), *[tabung(56 + 2.6 * math.cos(a), 11 + 2.6 * math.sin(a), .7, -2, 3) for a in np.arange(6) * T / 3], tabung(56, 11, .7, -2, 3))   # jendela sensor denyut dan lubang speaker
    return t
def tutup_ekor():
    p = SISI.intersection(kotak(BATAS + GAP, -60, 200, 60)); return gabung(bulat(p, 0, TT, atas=.8), pad(JALUR.buffer(-GAP - .05).difference(JALUR.buffer(-1.3)).intersection(kotak(BATAS + 1.5, -60, 119, 60)), -1.0, .01))
def penyebar_gagang(): return gabung(pad(ALUR.buffer(-.12), 0, KULIT), pad(ALUR.buffer(.7).intersection(JALUR.buffer(-.15)), KULIT, KULIT + .6))
def pasang(m, s, h0=0):
    """Dari koordinat lokal gagang ke posisi terpasang."""
    m = m.copy(); M = np.eye(4); M[:3, :3] = [[0, 0, -s], [1, 0, 0], [0, 1, 0]]; M[0, 3] = s * (81.8 - h0); m.apply_transform(M)
    if m.volume < 0: m.invert()
    return m

# ---------- 5. kaca, hidung, jembatan ----------
zb = hermite([(9.2, 3.5), (11.5, -7.5), (16, -17.2), (24, -23.2), (35, -25.2), (47, -23.8), (58, -18.5), (67, -8.5), (72.5, 2.5), (76.2, 11)])
def kaca(s, tebal=1.2):
    xs = np.linspace(9.2, 76.2, 90); g = 40; atas = Z0 + 1.7; V, F = [], []
    for d in (0, tebal):
        for q in range(g + 1):
            for x in xs: z = atas + (zb(x) - atas) * q / g; V.append((s * x, fy_dalam(x, 1.62 + d) + .06 * (atas - z), z))
    m, c = (g + 1) * len(xs), len(xs); f = lambda a, b, c_, d: F.extend([(a, b, c_), (a, c_, d)])
    for q in range(g):
        for j in range(c - 1): a = q * c + j; f(a, a + 1, a + c + 1, a + c); f(m + a, m + a + c, m + a + c + 1, m + a + 1)
    for j in range(c - 1): f(j, m + j, m + j + 1, j + 1); a = g * c + j; f(a, a + 1, m + a + 1, m + a)
    for q in range(g): a = q * c; f(a, a + c, m + a + c, m + a); a += c - 1; f(a, m + a, m + a + c, a + c)
    t = trimesh.Trimesh(V, F, process=True); trimesh.repair.fix_normals(t); return t
_pita = {}
def fy_dalam(x, d):
    if d not in _pita: _pita[d] = DEPAN.buffer(-d)
    g = _pita[d].intersection(LineString([(x, -70), (x, 9.5)])); return g.bounds[1] if not g.is_empty else 9
def hidung():
    luar = Polygon([(-11, Z0), (11, Z0), (12.5, 6), (16.2, -7), (14.4, -8.2), (8.2, 4.4), (5, 6.9), (-5, 6.9), (-8.2, 4.4), (-14.4, -8.2), (-16.2, -7), (-12.5, 6)]).buffer(-.8).buffer(.8)
    m = bulat(luar, 0, 13, atas=1.2, bawah=1.2); M = np.array([[1, 0, 0, 0], [0, 0, 1, -13.5], [0, 1, 0, 0], [0, 0, 0, 1.]]); m.apply_transform(M); m.invert() if m.volume < 0 else None
    return potong(m, *[tabung(x, -9.5, .85, 7.6, Z0 + 1) for x in (-5, 5)])
def jembatan():
    p = DEPAN.buffer(-1.3).intersection(kotak(-8.4, -60, 8.4, -16)); b = bulat(p.buffer(-1).buffer(1), 4.2, Z0, bawah=1.2); L = kotak(-5.2, -60, 5.2, -36)
    b = potong(b, pad(p.buffer(-2), 6.2, Z0 - 2.4)); j = trimesh.creation.box((10.4, 12, 4.6)); j.apply_translation((0, -41, 8.4)); b = potong(b, j)
    return potong(b, *[tabung(x, -20, .85, 7, Z0 + 1) for x in (-5, 5)])

R = {"01-badan-depan": (badan_depan(), None), "02-tutup-sirip": (tutup(), "balik"), "03-penyebar-depan-kanan": (penyebar(-1), "balik"), "04-penyebar-depan-kiri": (penyebar(1), "balik")}
for s, nm in ((-1, "kanan"), (1, "kiri")):
    i = 0 if s < 0 else 1; R[f"{5 + i:02d}-gagang-{nm}"] = (gagang(s), ("g", s, 0)); R[f"{7 + i:02d}-tutup-gagang-{nm}"] = (tutup_gagang(s), ("g", s, TB, "balik"))
for s, nm in ((-1, "kanan"), (1, "kiri")): R[f"{9 + (s > 0):02d}-tutup-ekor-{nm}"] = (tutup_ekor(), ("g", s, TE, "balik")); R[f"{11 + (s > 0):02d}-penyebar-gagang-{nm}"] = (penyebar_gagang(), ("g", s, 0))
R["13-kaca-kanan"] = (kaca(-1), "balik"); R["14-kaca-kiri"] = (kaca(1), "balik"); R["15-hidung"] = (hidung(), "balik"); R["16-jembatan-depan"] = (jembatan(), "balik")
if __name__ == "__main__":
    for d in ("stl", "rakitan"): (A / d).mkdir(exist_ok=True); [f.unlink() for f in (A / d).glob("*.stl")]
    pas = {}
    for n_, (m, cara) in R.items():
        c = m.copy()
        if cara == "balik" or (isinstance(cara, tuple) and cara[-1] == "balik"): c.apply_transform(trimesh.transformations.rotation_matrix(T, (1, 0, 0)))
        if isinstance(cara, tuple) and cara[1] > 0:                      # sisi kiri adalah cermin sisi kanan
            c.apply_transform(np.diag([-1., 1, 1, 1])); c.invert() if c.volume < 0 else None
        lo, hi = c.bounds
        if hi[0] - lo[0] > 175 or hi[1] - lo[1] > 175: c.apply_transform(trimesh.transformations.rotation_matrix(T / 4, (0, 0, 1)))
        c.apply_translation(-np.array([(c.bounds[0][0] + c.bounds[1][0]) / 2, (c.bounds[0][1] + c.bounds[1][1]) / 2, c.bounds[0][2]])); c.export(A / f"stl/{n_}.stl"); u = c.extents
        if isinstance(cara, tuple):
            pas[n_] = pasang(m, cara[1], cara[2])
        else: pas[n_] = m
        print(f"{n_:28s} {u[0]:6.1f} x {u[1]:6.1f} x {u[2]:5.1f} mm  {m.volume / 1000:5.1f} cm3  rapat={c.is_watertight}  bagian={len(c.split(only_watertight=False))}")
    for k, m in pas.items(): m.export(A / f"rakitan/{k}.stl")
    K = list(pas); print("tabrakan antar bagian (mm3):")
    for i in range(len(K)):
        for j in range(i + 1, len(K)):
            a, b = pas[K[i]], pas[K[j]]
            if (a.bounds[0] < b.bounds[1]).all() and (b.bounds[0] < a.bounds[1]).all():
                x = trimesh.boolean.intersection([a, b], engine="manifold"); v = abs(x.volume) if len(x.faces) else 0
                if v > .5: print(f"  {K[i]} x {K[j]}: {v:.1f}  di {np.round(x.bounds, 1).tolist()}")
