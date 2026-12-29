# Konsep LUMORA dalam skala nyata (1 unit = 1 cm). X = lebar, -Y = depan, Z = atas.
# blender -b --factory-startup -P 3d/konsep.py -- <folder_output> [A B C D E F G H] [hero front side | E: dalam belakang isi kanan]
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
WHICH = [a for a in args[1:] if a in "ABCDEFGH"] or list("ABCDEFGH")
VIEWS = [a for a in args[1:] if a not in "ABCDEFGH"] or ["hero", "front", "side"]

DIM = dict(panel_w=3.55, panel_d=2.18,  # area aktif AMOLED 1.64 inci, posisi rebah
           ipd=6.4, face_w=14.4, temple=14.0)

def mat(name, color, rough=.3, metal=0, trans=0, ior=1.45, emit=None, power=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; i = b.inputs
    i["Base Color"].default_value = (*color, 1); i["Roughness"].default_value = rough
    i["Metallic"].default_value = metal; i["Transmission Weight"].default_value = trans
    i["IOR"].default_value = ior; i["Coat Weight"].default_value = coat
    if emit: i["Emission Color"].default_value = (*emit, 1); i["Emission Strength"].default_value = power
    return m

def mesh(name, verts, faces, material, smooth=True, bevel=0, solid=0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(material)
    for p in me.polygons: p.use_smooth = smooth
    if solid:
        s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = solid; s.offset = 0
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    return o

def loft(name, path, sizes, material, power=3.5, n=36):
    """Badan membulat sepanjang path; sizes = (lebar samping, tinggi) per titik."""
    v, f = [], []
    pts = [Vector(p) for p in path]
    for k, p in enumerate(pts):
        t = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        side = t.cross(Vector((0, 0, 1))).normalized(); up = side.cross(t)
        w, h = sizes(k / (len(pts) - 1)) if callable(sizes) else sizes
        for j in range(n):
            a = 2 * math.pi * j / n; c, s = math.cos(a), math.sin(a)
            v.append(p + side * math.copysign(abs(c) ** (2 / power), c) * w / 2 + up * math.copysign(abs(s) ** (2 / power), s) * h / 2)
    for k in range(len(pts) - 1):
        for j in range(n):
            a, b = k * n + j, k * n + (j + 1) % n
            f.append((a, b, b + n, a + n))
    f += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    return mesh(name, v, f, material)

def outline(cx, cz, w, h, p=2.8, n=96, shape=None):
    r = []
    for j in range(n):
        a = 2 * math.pi * j / n; c, s = math.cos(a), math.sin(a)
        x = math.copysign(abs(c) ** (2 / p), c) * w / 2; z = math.copysign(abs(s) ** (2 / p), s) * h / 2
        if shape: x, z = shape(x, z)
        r.append((cx + x, cz + z))
    return r

def lens(name, line, wrap, y0, material, thick=.16, rings=14):
    cx = sum(p[0] for p in line) / len(line); cz = sum(p[1] for p in line) / len(line); n = len(line)
    v = [(cx, y0 + wrap(cx), cz)]; f = []
    for r in range(1, rings + 1):
        for x, z in line:
            x, z = cx + (x - cx) * r / rings, cz + (z - cz) * r / rings
            v.append((x, y0 + wrap(x) + .012 * (z - cz) ** 2, z))
    for j in range(n): f.append((0, 1 + j, 1 + (j + 1) % n))
    for r in range(rings - 1):
        for j in range(n):
            a, b = 1 + r * n + j, 1 + r * n + (j + 1) % n
            f.append((a, a + n, b + n, b))
    return mesh(name, v, f, material, bevel=.04, solid=thick)

def spline(pts):
    P = [Vector(p) for p in pts]; P = [P[0]] + P + [P[-1]]
    return [.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3) for i in range(1, len(P) - 2) for t in [k / 12 for k in range(12)]] + [P[-1]]

def tube(name, pts, radius, material, cyclic=False):
    if name == "kabel luar":                           # haluskan dengan Catmull-Rom
        pts = spline(pts)
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = radius; c.bevel_resolution = 5
    s = c.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = cyclic
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    s.use_smooth = True; c.materials.append(material)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); return o

def box(name, at, size, material, rot=(0, 0, 0), bevel=.05):
    x, y, z = (s / 2 for s in size)
    v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = mesh(name, v, f, material, smooth=False, bevel=bevel); o.location = at; o.rotation_euler = rot; return o

def ball(at, scale, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, location=at, rotation=rot)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(material); bpy.ops.object.shade_smooth(); return o

def display(M, side, wrap, z_top, y0, tilt_glass=True, h=2.5):
    """Modul AMOLED rebah menghadap bawah + kaca pemantul 45 derajat di depan mata."""
    cx = side * DIM["ipd"] / 2; yaw = math.atan(2 * wrap.k * cx); y = y0 + wrap(cx)
    box("pcb", (cx, y, z_top + .22), (3.75, 2.3, .16), M["pcb"], (0, 0, yaw))
    box("oled", (cx, y, z_top + .08), (DIM["panel_w"], DIM["panel_d"], .05), M["screen"], (0, 0, yaw), .01)
    if tilt_glass:
        box("combiner", (cx, y, z_top - h / 2 - .05), (3.7, .09, h * 1.38), M["mirror"], (math.radians(45), 0, yaw), .03)

def nose(M, y, z):
    for s in (-1, 1):
        ball((s * .95, y + .95, z), (.16, .36, .62), M["silicone"], (math.radians(8), s * math.radians(20), s * math.radians(-28)))
        ball((s * .83, y + 1.02, z), (.06, .13, .2), M["metal"], (math.radians(8), s * math.radians(20), s * math.radians(-28)))
        tube("arm", [(s * .95, y + .8, z), (s * 1.12, y + .4, z + .35), (s * 1.0, y, z + .8)], .045, M["metal"])

def temples(M, material, y, z, hinge, size0, size1, drop=3.4, tip=True):
    for s in (-1, 1):
        L = DIM["temple"]; pts = []
        for k in range(61):
            u = k / 60; yy = y + u * L
            d = max(u - .66, 0) / .34
            pts.append((s * (hinge - .25 * u - .5 * d), yy - d * d * .7, z - drop * d ** 1.7))
        def sz(u, a=size0, b=size1):
            e = 1 - math.cos(min(u / .6, 1) * math.pi / 2); w = a[0] + (b[0] - a[0]) * e; h = a[1] + (b[1] - a[1]) * e
            if tip and u > .7: h += .35 * math.sin((u - .7) / .3 * math.pi) ** 2; w += .18 * math.sin((u - .7) / .3 * math.pi) ** 2
            q = min(1, (1 - u) / .03 + .35); return w * q, h * q
        loft("temple", pts, sz, material)
        tube("core", [(p[0], p[1], p[2]) for p in pts[2:-3]], .06, M["metal"])
        box("ppg", (s * (hinge - .25 * .45 - size0[0] * .28 - .06), y + L * .42, z), (.07, 1.5, .34), M["metal"], bevel=.03)
        loft("batt", pts[43:54], lambda u, w=size1: ((w[0] + .1) * .55, (w[1] + .25) * .55), M["pcb"])
        ball((s * hinge, y + .05, z), (.13, .13, .42), M["metal"])

class Wrap:
    def __init__(s, k): s.k = k
    def __call__(s, x): return s.k * x * x

def brow(name, wrap, y0, z, half, size, material, taper=.6):
    pts = [(-half + 2 * half * i / 60, y0 + wrap(-half + 2 * half * i / 60), z) for i in range(61)]
    def sz(u):
        e = abs(2 * u - 1); q = min(1, (1 - e) / .03 + .55)
        mid = 1 - .42 * math.exp(-((2 * u - 1) / .1) ** 2)
        d = 1 - (1 - taper) * max(e - .72, 0) / .28
        return size[0] * mid * d * q, size[1] * (1 - .12 * (1 - mid)) * q
    return loft(name, pts, sz, material, power=4.5)

def concept_A(M):  # RAIN: satu visor kaca utuh
    w = Wrap(.030)
    brow("brow", w, 0, 1.55, 7.2, (2.7, 1.0), M["crystal"])
    for s in (-1, 1): display(M, s, w, 1.05, 0, h=2.3)
    def cut(x, z):
        if z < 0:
            z += 1.25 * math.exp(-(x / 1.15) ** 2)
            z *= 1 - .10 * (abs(x) / 7) ** 4
        return x, z
    line = outline(0, -.55, 14.1, 4.3, 4.2, 220, cut)
    lens("visor", line, w, -1.2, M["tint"], .18)
    nose(M, .1, -.9); temples(M, M["crystal"], w(7) - .1, 1.45, 7.15, (.85, 1.0), (.5, .62))

def concept_B(M):  # HALO: bentuk kacamata sehari-hari
    w = Wrap(.017)
    brow("brow", w, .1, 1.72, 7.0, (2.5, .92), M["crystal"], .5)
    for s in (-1, 1):
        display(M, s, w, 1.28, .1, h=2.2)
        shape = lambda x, z, s=s: (x * (1 + .05 * z / 2), z + (.10 * s * x if z > 0 else .04 * s * x))
        line = outline(s * 3.42, -.25, 5.35, 4.3, 2.7, 120, shape)
        lens("lens", line, w, -1.0, M["clear"], .14)
        tube("rim", [(x, -1.0 + w(x) + .012 * (z + .25) ** 2, z) for x, z in line], .2, M["crystal"], True)
        tube("trim", [(x, -1.2 + w(x) + .012 * (z + .25) ** 2, z) for x, z in line], .028, M["metal"], True)
    tube("bridge", [(-.95 + 1.9 * i / 20, -.98, .28 + .3 * math.sin(math.pi * i / 20)) for i in range(21)], .17, M["crystal"])
    nose(M, 0, -.75); temples(M, M["crystal"], w(6.9) - .1, 1.6, 6.95, (.7, .95), (.42, .55))

def concept_C(M):  # DROP: tanpa rangka, kaca pemantul menggantung
    w = Wrap(.010)
    brow("brow", w, 0, 1.6, 7.0, (2.5, .74), M["metal"], .35)
    brow("underglow", w, 0, 1.2, 6.2, (2.3, .14), M["crystal"], .6)
    for s in (-1, 1):
        cx = s * 3.2; display(M, s, w, 1.02, 0, tilt_glass=False)
        n = 90; line = outline(0, 0, 4.7, 3.9, 3.2, n)
        o = lens("drop", line, Wrap(-.018), 0, M["mirror2"], .2)
        o.location = (cx, .12 + w(cx), -.28); o.rotation_euler = (math.radians(38), 0, math.atan(.02 * cx))
    nose(M, .1, -.35); temples(M, M["metal"], w(6.9), 1.6, 6.9, (.42, .62), (.24, .36))

def concept_D(M):  # KLIP: modul optik satu mata untuk kacamata apa pun, ukuran dari optik.py (f = 40 mm)
    w = Wrap(.012)
    for s in (-1, 1):
        shape = lambda x, z, s=s: (x * (1 + .05 * z / 2), z + (.10 * s * x if z > 0 else .04 * s * x))
        line = outline(s * 3.35, -.2, 5.1, 4.1, 2.6, 120, shape)
        lens("lens", line, w, -1.0, M["clear"], .14)
        tube("rim", [(x, -1.0 + w(x) + .012 * (z + .2) ** 2, z) for x, z in line], .19, M["crystal"], True)
        loft("endpiece", [(s * 5.75, -.95 + w(5.75), 1.0), (s * 6.4, -.75 + w(6), 1.05), (s * 6.8, -.2 + w(6.8), 1.05), (s * 6.85, .3 + w(6.8), 1.05)], (.38, .55), M["crystal"])
    tube("bridge", [(-.9 + 1.8 * i / 20, -.98, .3 + .3 * math.sin(math.pi * i / 20)) for i in range(21)], .17, M["crystal"])
    nose(M, 0, -.7); temples(M, M["crystal"], .3 + w(6.8), 1.05, 6.85, (.36, .6), (.3, .5))
    cx, ax = -DIM["ipd"] / 2, -.1                      # mata kanan pemakai, tinggi sumbu mata
    yb, ym, zo = -2.3, -4.5, ax + 1.7                  # kaca 45 derajat, cermin, OLED: 17 + 22 = 39 mm
    n = 40; pod = [(cx - 2.62 + 5.24 * i / n, -2.85, zo + .42) for i in range(n + 1)]
    loft("pod", pod, lambda u: (3.7 * min(1, .82 + min(u, 1 - u) * 3), .95 * min(1, .7 + min(u, 1 - u) * 6)), M["crystal"], 5)
    box("pcb", (cx, yb, zo + .28), (3.75, 2.4, .16), M["pcb"]); box("oled", (cx, yb, zo), (DIM["panel_w"], DIM["panel_d"], .05), M["screen"], bevel=.01)
    box("combiner", (cx, yb, ax), (4.3, .08, 3.3), M["mirror"], (math.radians(-45), 0, 0), .02)
    line = outline(cx, ax, 4.9, 3.2, 3.6, 120); q = lambda x, z: ym + ((x - cx) ** 2 + (z - ax) ** 2) / 16
    v = [(cx, ym, ax)] + [(cx + (x - cx) * k / 12, q(cx + (x - cx) * k / 12, ax + (z - ax) * k / 12), ax + (z - ax) * k / 12) for k in range(1, 13) for x, z in line]
    f = [(0, 1 + j, 1 + (j + 1) % 120) for j in range(120)] + [(1 + k * 120 + j, 121 + k * 120 + j, 121 + k * 120 + (j + 1) % 120, 1 + k * 120 + (j + 1) % 120) for k in range(11) for j in range(120)]
    mesh("cermin", v, f, M["mirror2"], bevel=.03, solid=.2)
    tube("rim cermin", [(x, q(x, z), z) for x, z in line], .11, M["metal"], True)
    for s in (-1, 1):                                  # pipi penyangga cermin
        x = cx + s * 2.42
        mesh("pipi", [(x, -1.35, zo), (x, -4.05, zo), (x, -4.05, ax - 1.2), (x, -3.5, ax - 1.45)], [(0, 1, 2, 3)], M["frost"], smooth=False, solid=.12, bevel=.03)
    box("klip", (cx, -1.05 + w(cx), 1.98), (1.5, .75, .2), M["metal"]); box("klip2", (cx, -.72 + w(cx), 1.8), (1.5, .12, .55), M["metal"])
    loft("pack", [(-6.78 - .012 * k + .0, 1.1 + .16 * k, 1.05) for k in range(26)], lambda u: (.95 * min(1, .55 + min(u, 1 - u) * 5), 1.25 * min(1, .55 + min(u, 1 - u) * 5)), M["frost"], 4)
    box("baterai", (-6.93, 3.1, 1.05), (.4, 2.9, .7), M["pcb"])
    tube("kabel", [(cx - 2.4, -2.2, zo + .5), (-6.3, -1.9, 2.0), (-7.0, -.9, 1.7), (-7.05, .2, 1.25), (-6.85, 1.3, 1.1)], .07, M["pcb"])

def concept_E(M):  # SAMUDRA: headset cincin tertutup, optik konsep D disembunyikan di balik visor
    yc, N = 8.0, 360
    sp = lambda c, p: math.copysign(abs(c) ** (2 / p), c)
    def polar(a, A, B, p):                             # titik superelips pada arah a
        c, s = math.cos(a), math.sin(a); q = (abs(c / A) ** p + abs(s / B) ** p) ** (-1 / p); return Vector((c * q, s * q, 0))
    C0 = Vector((0, yc, 0))
    head = lambda a, k=1: C0 + polar(a, 8.2, 12.2 if math.sin(a) > 0 else 7.9, 2) * k
    def ss(x, a, b): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
    def outer(a):                                      # satu lengkung mulus: tebalnya komputer dan baterai tidak terbaca sebagai kotak
        if math.sin(a) <= 0: return C0 + polar(a, 10.35, 11.9, 4.6)
        o = polar(a, 10.35, 13.2, 2.2); h = head(a) - C0; k = ss(o.y, 1.2, 9.5)
        return C0 + o * (1 - k) + h * (1 + .75 / h.length) * k
    def side(a): y = outer(a).y; return ss(y, -3.4, 2.2) * (1 - ss(y, 9.0, 17.5))
    def inner(a):
        h, o = head(a) - C0, outer(a) - C0
        e = ss(8.6 - abs(o.x), 0, 2.6) if math.sin(a) < 0 else 0
        return C0 + o.normalized() * max(h.length, o.length - .7 - max(3.3 * e, 1.5 * side(a)))
    rear = lambda a: ss(outer(a).y, 9.5, 17.5)
    zc = lambda a: 2.72 - .22 * side(a) - 1.75 * (max(0, math.sin(a)) ** 1.6)
    ht = lambda a: 2.3 + 1.25 * side(a) - 1.0 * rear(a)
    def ring(name, a0, a1, lo, hi, dz, hs, material, power=5, n=48, steps=N, closed=False, fi=None, fo=None):
        """Badan mengikuti cincin; lo..hi = bagian tebal dari sisi kepala (0) ke luar (1)."""
        v, f = [], []; cnt = steps if closed else steps + 1
        for k in range(cnt):
            a = a0 + (a1 - a0) * k / steps; i, o = (fi or inner)(a), (fo or outer)(a); d = o - i
            q = 1 if closed else min(1, .25 + (1 - (1 - min(1, min(k, steps - k) / (steps * .07))) ** 2) ** .5 * .75)
            mid = i + d * (lo + hi) / 2; w = d * (hi - lo) * q; h = ht(a) * hs * q
            for j in range(n):
                t = 2 * math.pi * j / n
                v.append(mid + w * sp(math.cos(t), power) / 2 + Vector((0, 0, zc(a) + dz * ht(a) + h * sp(math.sin(t), power) / 2)))
        for k in range(steps):
            for j in range(n):
                A, B, k2 = k * n + j, k * n + (j + 1) % n, (k + 1) % cnt; f.append((A, B, k2 * n + (j + 1) % n, k2 * n + j))
        if not closed: f += [tuple(range(n))[::-1], tuple(range(steps * n, steps * n + n))]
        return mesh(name, v, f, material)
    T = math.pi
    B = ring("bodi", 0, 2 * T, 0, 1, 0, 1, M["pearl"], closed=True); B.data.materials.append(M["body"])
    for q in B.data.polygons:                          # kulit luar putih; sisi dalam dan ujung belakang hitam
        k, m = divmod(q.index, 48); a = 2 * T * (k + .5) / N
        if 15 <= m <= 32 or .185 * T < a < .815 * T: q.material_index = 1
    ring("bantalan dahi", 1.31 * T, 1.69 * T, 0, 1, .16, 1.12, M["fabric"], 2.8, fi=lambda a: head(a, .90), fo=lambda a: head(a, 1.03))
    ring("bantalan belakang", .30 * T, .70 * T, 0, 1, 0, .84, M["fabric"], 2.8, fi=lambda a: head(a, .94), fo=lambda a: head(a, 1.02))
    # garis cahaya napas: berubah warna mengikuti biofeedback
    def edge(a, z, out=.0): return outer(a) + (outer(a) - inner(a)).normalized() * out + Vector((0, 0, z))
    tube("cahaya", [edge(a, zc(a) - ht(a) * .02, -.01) for a in [T * (1.175 + .65 * k / 160) for k in range(161)]], .035, M["glow"])
    for s in (-1, 1):                                  # sensor denyut di bantalan dahi
        a = 1.5 * T + s * .16; p = head(a, .895); ball((p.x, p.y, zc(a) + .37), (.4, .1, .4), M["metal"])
    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=.6, depth=.4, location=(0, yc + 13.05, zc(T / 2)), rotation=(T / 2, 0, 0)); k = bpy.context.object; k.name = "kenop"; k.data.materials.append(M["metal"]); b = k.modifiers.new("b", "BEVEL"); b.width = .12; b.segments = 4
    # isi gagang, di depan telinga. Kanan pemakai (-X): Cubie A7Z 65 x 30 mm + pendingin 11,5 mm. Kiri (+X): LiPo.
    yp, zp, xp = 5.6, 2.5, 9.2
    circ = lambda R, x, y, z=zp: [(x, y + R * math.cos(2 * T * k / 96), z + R * math.sin(2 * T * k / 96)) for k in range(96)]
    yf = yp - .9
    for nm, a0, a1 in (("celah kanan", 1.155, .90), ("celah kiri", 1.845, 2.10)):   # celah udara: lanjutan garis cahaya, jadi tidak terbaca sebagai kisi
        for d in (-.13, .13): tube(nm, [edge(T * (a0 + (a1 - a0) * k / 80), zc(T * (a0 + (a1 - a0) * k / 80)) + d, -.02) for k in range(81)], .055, M["pcb"])
    box("lubang usb-c", (9.25, yp + .6, zp - 1.74), (.36, 1.0, .08), M["pcb"], bevel=.05)
    xb = -(xp - .55)                                   # isi pod kanan
    box("cubie", (xb, yp, zp), (.16, 6.5, 3.0), M["board"], bevel=.03)
    box("sirip", (xb - .22, yp, zp), (.22, 6.5, 3.0), M["metal"], bevel=.02)
    for k in range(20): box("sirip", (xb - .72, yp - 3.1 + .326 * k, zp), (.8, .08, 3.0), M["metal"], bevel=.01)
    tube("kipas", circ(1.12, xb - 1.2, yf), .1, M["pcb"], True); ball((xb - 1.17, yf, zp), (.14, .4, .4), M["pcb"])
    for k in range(7):
        a = 2 * T * k / 7; box("bilah", (xb - 1.17, yf + .72 * math.cos(a), zp + .72 * math.sin(a)), (.05, .75, .4), M["pcb"], (a, .5, 0), .01)
    box("baterai", (xp, yp, zp), (1.0, 5.9, 3.0), M["battery"], bevel=.12); box("pengisi daya", (xp, yp - 3.15, zp), (.5, .3, 2.4), M["board"], bevel=.02)
    # visor: satu lembar kaca yang jatuh dari bodi seperti tepi air
    U, V = 320, 26; v, f = [], []
    for i in range(U + 1):
        u = 2 * i / U - 1; a = 1.5 * T + u * .275 * T; o = outer(a); top = zc(a) - ht(a) * .30
        bot = -2.25 + 1.45 * math.exp(-(o.x / 1.5) ** 2) + 3.5 * abs(u) ** 9
        for j in range(V + 1):
            t = j / V; z = top + (min(bot, top - .25) - top) * t; tuck = .16 + .22 * t * t
            v.append(o - (o - C0).normalized() * tuck + Vector((0, 0, z)))
    f = [(i * (V + 1) + j, (i + 1) * (V + 1) + j, (i + 1) * (V + 1) + j + 1, i * (V + 1) + j + 1) for i in range(U) for j in range(V)]
    mesh("visor", v, f, M["iris"], solid=.17, bevel=.04)
    # optik lipat, jarak sama dengan optik.py: 17 + 22 = 39 mm
    ax, yb, ym = -.1, -1.1, -3.3; zo = ax + 1.7
    for s in (-1, 1):
        cx = s * DIM["ipd"] / 2
        box("pcb", (cx, yb, zo + .28), (3.75, 2.2, .16), M["pcb"]); box("oled", (cx, yb, zo), (DIM["panel_w"], DIM["panel_d"], .05), M["screen"], bevel=.01)
        box("combiner", (cx, yb, ax), (4.3, .08, 3.3), M["mirror"], (math.radians(-45), 0, 0), .02)
        line = outline(cx, ax, 4.9, 3.2, 3.6, 120); q = lambda x, z: ym + ((x - cx) ** 2 + (z - ax) ** 2) / 16
        v = [(cx, ym, ax)] + [(cx + (x - cx) * k / 12, q(cx + (x - cx) * k / 12, ax + (z - ax) * k / 12), ax + (z - ax) * k / 12) for k in range(1, 13) for x, z in line]
        f = [(0, 1 + j, 1 + (j + 1) % 120) for j in range(120)] + [(1 + k * 120 + j, 121 + k * 120 + j, 121 + k * 120 + (j + 1) % 120, 1 + k * 120 + (j + 1) % 120) for k in range(11) for j in range(120)]
        mesh("cermin", v, f, M["mirror2"], solid=.15)
        tube("rim", [(x, q(x, z), z) for x, z in line], .05, M["metal"], True)
        for t in (-1, 1): box("pipi", (cx + t * 2.4, -1.7, zo - .55), (.08, 2.7, 1.2), M["pcb"], bevel=.02)
    box("papan", (0, -1.6, 2.45), (6.2, 2.4, .16), M["board"]); box("chip", (.6, -1.6, 2.6), (1.5, 1.5, .16), M["metal"], bevel=.02)
    for d in (-.14, .14): tube("kabel", [inner(a) * .45 + outer(a) * .55 + Vector((0, 0, zc(a) + d)) for a in [T * (1.17 + .66 * k / 90) for k in range(91)]], .06, M["cable"])
    M["_shell"] = ["bodi", "bantalan dahi", "bantalan belakang", "cahaya", "kenop", "lubang usb-c", "celah kanan", "celah kanan.001", "celah kiri", "celah kiri.001"]

def prism(name, half, z0, z1, material, bevel=.09, mirror=True):
    """Poligon tampak atas yang diekstrusi; half = sisi x >= 0 bila dicerminkan."""
    q = half + [(-x, y) for x, y in reversed(half) if x > 1e-6] if mirror else half
    n = len(q); v = [(x, y, z0) for x, y in q] + [(x, y, z1) for x, y in q]
    if sum(q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1] for i in range(n)) < 0: v = v[:n][::-1] + v[n:][::-1]
    return mesh(name, v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], material, smooth=False, bevel=bevel)

def beam(name, rows, material, bevel=.09):
    """Batang bersudut; tiap baris = (x luar, x dalam, y, z tengah, tinggi)."""
    v = [p for xo, xi, y, z, h in rows for p in ((xo, y, z - h / 2), (xo, y, z + h / 2), (xi, y, z + h / 2), (xi, y, z - h / 2))]; m = len(rows)
    f = [(0, 1, 2, 3), tuple(4 * m - 4 + k for k in (3, 2, 1, 0))] + [(4 * k + j, 4 * k + 4 + j, 4 * k + 4 + (j + 1) % 4, 4 * k + (j + 1) % 4) for k in range(m - 1) for j in range(4)]
    o = mesh(name, v, f, material, smooth=False, bevel=bevel); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); return o

def cyl(name, at, rad, depth, material, rot=(0, 0, 0), bevel=.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=rad, depth=depth, location=at, rotation=rot); o = bpy.context.object; o.name = name; o.data.materials.append(material)
    for q in o.data.polygons: q.use_smooth = len(q.vertices) == 4
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3
    return o

def komputer(M, K, floor):
    before = set(bpy.data.objects); T = math.pi
    # komputer: Radxa CM5 56 x 41 mm + papan pembawa, sirip pendingin di atas
    bx, by, bz = 0, 8.3, floor
    prism("kotak cm5", [(bx + x, by + y) for x, y in outline(0, 0, 6.6, 4.9, 7, 64)], bz, bz + 1.55, K, .16, mirror=False)
    box("pembawa", (bx, by, bz + .6), (5.9, 4.2, .16), M["board"], bevel=.02); box("cm5", (bx, by, bz + 1.6), (5.6, 4.1, .12), M["board"], bevel=.02)
    box("sirip", (bx, by, bz + 1.76), (5.5, 4.0, .2), K, bevel=.03)
    for i in range(9):
        for j in range(8):
            if not (i == 0 and 4 <= j <= 6): box("sirip", (bx - 2.45 + .6125 * i, by - 1.72 + .492 * j, bz + 2.2), (.42, .34, .8), K, bevel=.03)
    for i in (-1, 1):
        for j in (-1, 1): cyl("sekrup", (bx + i * 2.75, by + j * 2.0, bz + 1.95), .15, .25, M["metal"])
    box("colokan", (bx + 1.7, by - 3.0, bz + .85), (1.5, 1.5, .9), K, bevel=.08); box("usb", (bx - 1.6, by + 2.44, bz + .8), (.95, .06, .34), M["metal"], bevel=.02)
    loft("power bank", [(-4.0 + 8.0 * k / 60, 12.55, floor + 1.3) for k in range(61)], lambda u: (3.4 * (1 - (abs(2 * u - 1)) ** 16 * .22), 2.6 * (1 - (abs(2 * u - 1)) ** 16 * .28)), K, 3.4, 64)
    box("tombol", (.15, 12.1, floor + 2.58), (1.4, .85, .14), M["body"], (.05, 0, 0), .1)
    M["_unit"] = [o.name for o in set(bpy.data.objects) - before]

def concept_F(M):  # RINGAN: kacamata bersudut dengan engsel; komputer CM5 dan power bank di luar
    K, T, floor = M["matte"], math.pi, -2.0
    prism("badan alis", [(0, -2.0), (4.6, -2.0), (6.5, -1.62), (7.35, .95), (6.5, 1.1), (5.35, -.1), (1.6, -.1), (1.2, -.85), (0, -.85)], .86, 1.9, K)
    for s in (-1, 1):
        prism("badan sudut", [(s * x, y) for x, y in [(5.0, -1.92), (6.5, -1.62), (7.35, .95), (6.5, 1.1), (5.35, -.1), (5.0, -.1)]], .28, 1.0, K, mirror=False)
        prism("badan tutup", [(s * x, y) for x, y in [(1.0, -1.85), (4.4, -1.85), (4.75, -1.5), (4.4, -.35), (1.75, -.35), (1.0, -1.0)]], 1.8, 2.06, K, .06, mirror=False)
        for x, y in ((1.35, -1.45), (4.35, -1.45), (5.75, -1.0)): cyl("sekrup", (s * x, y, 2.07 if x < 5 else 1.91), .1, .05, M["metal"], bevel=.01)
        # optik lipat f = 18 mm dari optik.py: OLED mikro 0,39 inci, 9,0 + 8,8 mm
        cx = s * 3.2; yb, ym = -.8, -1.68
        box("oled", (cx, yb, .9), (.79, .6, .05), M["screen"], bevel=.01); box("pcb", (cx, yb, 1.0), (1.5, 1.1, .1), M["pcb"], bevel=.02)
        box("combiner", (cx, yb, 0), (2.4, .05, 2.0), M["mirror"], (-T / 4, 0, 0), .01)
        line = outline(cx, 0, 2.5, 1.62, 6, 96); q = lambda x, z: ym + ((x - cx) ** 2 + z ** 2) / 7.2
        v = [(cx, ym, 0)] + [(cx + (x - cx) * k / 10, q(cx + (x - cx) * k / 10, z * k / 10), z * k / 10) for k in range(1, 11) for x, z in line]
        f = [(0, 1 + j, 1 + (j + 1) % 96) for j in range(96)] + [(1 + k * 96 + j, 97 + k * 96 + j, 97 + k * 96 + (j + 1) % 96, 1 + k * 96 + (j + 1) % 96) for k in range(9) for j in range(96)]
        mesh("cermin", v, f, M["mirror2"], solid=.12)
        for t in (-1, 1): mesh("badan pipi", [(cx + t * 1.3, *p) for p in ((-1.85, .95), (-.12, .95), (-.2, .35), (-1.2, -.86), (-1.85, -.86))], [(0, 1, 2, 3, 4)], K, smooth=False, solid=.1, bevel=.02)
        box("badan bibir", (cx, -1.62, -.86), (2.7, .46, .1), K, bevel=.03)
        cyl("engsel", (s * 6.98, 1.12, 1.08), .17, 1.5, M["metal"]); cyl("sekrup", (s * 6.98, 1.12, 1.9), .11, .06, M["pcb"], bevel=.01)
        beam("badan gagang", [(s * 7.42, s * 6.55, 1.2, 1.12, 1.3), (s * 8.0, s * 7.16, 7.4, 1.12, 1.2)], K)
        beam("badan ujung", [(s * 8.02, s * 7.38, 7.3, 1.14, .98), (s * 7.98, s * 7.42, 10.2, 1.0, .92), (s * 7.55, s * 7.03, 12.6, .05, .85), (s * 7.1, s * 6.62, 14.9, -1.5, .75)], K)
        for y in (2.6, 6.6): cyl("sekrup", (s * (7.0 + .1 * (y - 1.2)), y, 1.76), .1, .05, M["metal"], bevel=.01)
        box("papan layar", (s * 7.2, 4.0, 1.08), (.14, 4.6, 1.1), M["board"], (0, 0, -s * .1), .02)
        tube("kabel dalam", [(cx, -.8, 1.12), (s * 5.2, -.9, 1.3), (s * 6.5, -.2, 1.3), (s * 6.95, 1.1, 1.3), (s * 7.05, 2.2, 1.2)], .06, M["cable"])
        tube("hidung", [(s * 1.35, -.75, .95), (s * 1.3, -.2, .55), (s * 1.12, .12, .1)], .05, M["metal"]); ball((s * 1.02, .2, -.15), (.15, .33, .58), M["silicone"], (.14, s * .35, -s * .45))
    cyl("sensor denyut", (-6.93, 5.4, 1.08), .34, .08, M["metal"], (0, T / 2, .1)); cyl("sensor denyut", (-6.93, 6.3, 1.08), .34, .08, M["metal"], (0, T / 2, .1))
    cyl("konektor", (7.93, 4.5, 1.12), .4, 2.1, M["lilac"], (T / 2, 0, -.1), .06)
    komputer(M, K, floor)
    tube("kabel luar", [(1.7, 4.6, floor + .85), (1.8, 3.7, floor + .5), (3.4, 3.2, floor + .1), (6.5, 4.6, floor + .1), (8.7, 6.9, floor + .2), (9.0, 7.4, -.6), (8.4, 6.7, .8), (8.07, 5.6, 1.1)], .1, K)
    M["_shell"] = [o.name for o in bpy.data.objects if o.name.startswith(("badan", "kotak"))]

def concept_G(M):  # TETES: dek abu-abu dengan dua kaca berbentuk tetes air, memuat optik AMOLED 1,64 inci (f = 40 mm)
    K, T, floor = M["slate"], math.pi, -2.8
    fy = lambda x: -4.05 + .0125 * x * x
    def deck(g):                                       # tampak atas dek, g = pelebaran bibir
        c = [(x * (7.35 + g) / 7.35, fy(x) - g) for x in [7.35 * k / 24 for k in range(25)]]; cx, cy = c[-1]
        c += [(cx + .5 * math.sin(a), cy + .5 * (1 - math.cos(a))) for a in [T / 2 * k / 8 for k in range(1, 9)]]
        return c + [(7.9 + g, 1.5), (6.95, 1.6), (5.9, .25), (1.5, .25), (1.0, -.45), (0, -.45)]
    prism("badan dek", deck(0), 1.72, 2.62, K, .13); prism("badan bibir", deck(.22), 1.36, 1.66, K, .1)
    tube("cahaya", [(x, y - .0, 1.69) for x, y in [(-a, b) for a, b in deck(.06)[1:33]][::-1] + deck(.06)[0:33]], .04, M["glow"])
    def drop(cx, w, H, yf, n=64):                      # tepi atas lurus, bawah melengkung
        q = []
        for k in range(n + 1):
            a = T + T * k / n; c, d = math.cos(a), -math.sin(a); x = cx + w / 2 * math.copysign(abs(c) ** (2 / 2.3), c); q.append((x, yf(x), 1.45 - H * abs(d) ** (2 / 2.2)))
        return q
    for s in (-1, 1):
        A = drop(3.95, 6.7, 4.15, fy); B = drop(4.2, 5.9, 3.3, lambda x: -.25 + 1.5 * (x / 7.2) ** 2); n = len(A); R = 10
        v = [(s * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t ** 1.5) for t in [k / R for k in range(R + 1)] for a, b in zip(A, B)]
        mesh("badan cangkang", v, [(k * n + j, k * n + j + 1, k * n + n + j + 1, k * n + n + j) for k in range(R) for j in range(n - 1)], M["graphite"], solid=.13)
        L = [(s * x, y + .08, z) for x, y, z in A]; tube("bingkai", L + [L[0]], .1, M["gloss"])
        m = 14; v = [(s * a[0], fy(a[0]) + .1 - .010 * (1.45 - (1.45 + (a[2] - 1.45) * k / m)) ** 2 * 0, 1.45 + (a[2] - 1.45) * k / m) for k in range(m + 1) for a in A]
        mesh("kaca", v, [(k * n + j, k * n + j + 1, k * n + n + j + 1, k * n + n + j) for k in range(m) for j in range(n - 1)], M["smoke"], solid=.1)
        cx = s * 3.2; ax, yb, ym = -.1, -1.1, -3.3; zo = ax + 1.7
        box("pcb", (cx, yb, zo + .28), (3.75, 2.2, .16), M["pcb"]); box("oled", (cx, yb, zo), (DIM["panel_w"], DIM["panel_d"], .05), M["screen"], bevel=.01)
        box("combiner", (cx, yb, ax), (3.1, .08, 3.0), M["mirror"], (-T / 4, 0, 0), .02)
        line = outline(cx + s * .1, ax, 4.7, 3.2, 2.5, 96); q = lambda x, z: ym + ((x - cx) ** 2 + (z - ax) ** 2) / 16
        v = [(cx, ym, ax)] + [(cx + (x - cx) * k / 12, q(cx + (x - cx) * k / 12, ax + (z - ax) * k / 12), ax + (z - ax) * k / 12) for k in range(1, 13) for x, z in line]
        f = [(0, 1 + j, 1 + (j + 1) % 96) for j in range(96)] + [(1 + k * 96 + j, 97 + k * 96 + j, 97 + k * 96 + (j + 1) % 96, 1 + k * 96 + (j + 1) % 96) for k in range(11) for j in range(96)]
        mesh("cermin", v, f, M["mirror2"], solid=.15); tube("rim", [(x, q(x, z), z) for x, z in line], .05, M["gloss"], True)
        beam("badan gagang", [(s * 7.9, s * 6.95, 1.56, 2.03, 1.16), (s * 8.1, s * 7.25, 7.2, 2.03, 1.08)], K, .12)
        beam("badan ujung", [(s * 8.02, s * 7.4, 7.1, 2.03, .9), (s * 8.0, s * 7.42, 10.4, 1.8, .85), (s * 7.6, s * 7.06, 12.8, .65, .8), (s * 7.15, s * 6.65, 14.9, -1.0, .72)], M["graphite"], .12)
        for y in (2.6, 6.4): cyl("sekrup", (s * (7.42 + .045 * (y - 1.5)), y, 2.6 - .007 * (y - 1.5)), .09, .05, M["metal"], bevel=.01)
        tube("hidung", [(s * 1.25, -.55, 1.4), (s * 1.2, .1, .8), (s * 1.05, .35, .2)], .05, M["metal"]); ball((s * .98, .42, -.05), (.15, .33, .58), M["silicone"], (.14, s * .35, -s * .45))
        tube("kabel dalam", [(cx, -.9, 2.1), (s * 5.4, -.6, 2.2), (s * 6.9, .6, 2.15), (s * 7.42, 2.0, 2.05), (s * 7.6, 6.8, 2.05)], .06, M["cable"])
    prism("badan jembatan", [(0, -3.6), (.95, -3.6), (.95, -.9), (0, -.9)], .75, 1.5, M["graphite"], .15)
    for y in (4.0, 4.9): cyl("sensor denyut", (-7.03 - .055 * (y - 1.5), y, 2.03), .34, .08, M["metal"], (0, T / 2, .05))
    komputer(M, M["graphite"], floor)
    tube("kabel luar", [(1.7, 4.6, floor + .85), (1.9, 3.4, floor + .5), (4.0, 3.4, floor + .12), (7.0, 5.6, floor + .12), (9.4, 9.5, floor + .12), (9.8, 13.4, floor + .15), (8.7, 16.4, -2.4), (7.2, 16.1, -1.5), (6.9, 14.85, -1.0)], .12, M["graphite"])
    M["_shell"] = [o.name for o in bpy.data.objects if o.name.startswith(("badan", "kotak", "bingkai", "cahaya"))]

def hermite(P):
    """Fungsi mulus lewat titik-titik (x, y)."""
    X, Y = zip(*P); n = len(P); D = [(Y[min(i + 1, n - 1)] - Y[max(i - 1, 0)]) / (X[min(i + 1, n - 1)] - X[max(i - 1, 0)]) for i in range(n)]
    def f(x):
        x = min(max(x, X[0]), X[-1]); i = max(k for k in range(n - 1) if X[k] <= x); h = X[i + 1] - X[i]; t = (x - X[i]) / h
        return (2*t**3 - 3*t*t + 1) * Y[i] + (t**3 - 2*t*t + t) * h * D[i] + (3*t*t - 2*t**3) * Y[i + 1] + (t**3 - t*t) * h * D[i + 1]
    return f

def sweep(name, O, I, zc, h, material, power=6, n=56):
    """Badan mulus di antara garis luar O dan garis dalam I (daftar (x, y)); zc, h per titik."""
    v, f, m = [], [], len(O)
    for k in range(m):
        o, i = Vector((*O[k], 0)), Vector((*I[k], 0)); c, d = (o + i) / 2, o - i
        for j in range(n):
            a = 2 * math.pi * j / n; g = lambda q: math.copysign(abs(q) ** (2 / power), q)
            v.append(c + d * g(math.cos(a)) / 2 + Vector((0, 0, zc[k] + h[k] * g(math.sin(a)) / 2)))
    for k in range(m - 1):
        for j in range(n): f.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    return mesh(name, v, f + [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))], material)

def concept_H(M):  # SIRIP: alis melengkung bersirip pendingin, dua kaca gelap lebar, gagang depan tinggi yang meruncing
    K, T, floor = M["olive"], math.pi, -2.62
    e = lambda c, q: math.copysign(abs(c) ** (2 / q), c)
    fy = lambda x: 1.0 - 5.25 * max(0, 1 - (abs(x) / 7.95) ** 2.5) ** (1 / 2.5)
    m = 240; A = [T + T * k / m for k in range(m + 1)]
    O = [(7.95 * e(math.cos(a), 2.5), 1.0 + 5.25 * e(math.sin(a), 2.5)) for a in A]
    I = [(6.95 * e(math.cos(a), 3.2), 1.0 + .85 * e(math.sin(a), 3.2)) for a in A]
    nrm = []
    for k in range(m + 1):
        a, b = O[max(k - 1, 0)], O[min(k + 1, m)]; t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); nrm.append(Vector((t.y, -t.x)))   # arah keluar
    off = lambda k, d: (O[k][0] - nrm[k].x * d, O[k][1] - nrm[k].y * d)
    # dek dasar, rusuk depan, rusuk belakang; sirip berdiri di antara kedua rusuk
    sweep("badan dek", O, I, [1.83] * (m + 1), [.74] * (m + 1), K, 6)
    end = lambda k: min(1, min(k, m - k) / 22) ** .6
    R = range(4, m - 3)
    sweep("badan rusuk depan", [off(k, .03) for k in R], [off(k, .42) for k in R], [2.18 + .10 * end(k) for k in R], [.5 + .2 * end(k) for k in R], K, 5)
    R = range(34, m - 33); w2 = lambda k: 1.95 - .75 * (abs(k - m / 2) / (m / 2)) ** 3
    sweep("badan rusuk belakang", [off(k, w2(k)) for k in R], [off(k, w2(k) + .34) for k in R], [2.34] * len(R), [.74] * len(R), K, 5)
    L = [0]                                            # jarak sirip dibuat rata menurut panjang busur
    for k in range(m): L.append(L[-1] + math.dist(O[k], O[k + 1]))
    kA, kB, nF = 40, m - 40, 54
    for f in range(nF + 1):
        d = L[kA] + (L[kB] - L[kA]) * f / nF; k = min(range(m + 1), key=lambda q: abs(L[q] - d)); a, b = Vector(off(k, .40)), Vector(off(k, w2(k) + .05)); c = (a + b) / 2; v = b - a
        box("badan sirip", (c.x, c.y, 2.40), (v.length, .075, .54), K, (0, 0, math.atan2(v.y, v.x)), .015)
    for k in (30, 74, m // 2, m - 74, m - 30):
        q = off(k, .22 if k in (74, m - 74, m // 2) else .62); cyl("badan sekrup", (*q, 2.64 if k not in (30, m - 30) else 2.21), .11, .05, M["gloss"], bevel=.01)
    # kaca: perisai asap terang, di belakangnya lensa gelap bergradasi
    top = 1.52; sy = lambda x, z: fy(x) + .16 + .10 * (top - z)
    zb = hermite([(.92, .35), (1.15, -.75), (1.6, -1.72), (2.4, -2.32), (3.5, -2.52), (4.7, -2.38), (5.8, -1.85), (6.7, -.85), (7.25, .25), (7.62, 1.42)])
    zi = hermite([(1.12, .55), (1.4, -.55), (1.9, -1.35), (2.6, -1.82), (3.6, -1.98), (4.7, -1.84), (5.6, -1.35), (6.3, -.5), (6.75, .4), (7.1, 1.45)])
    def sheet(name, xs, lo, material, thick, back, g=20):
        w = [(x, sy(x, z) + back, z) for q in range(g + 1) for x in xs for z in [top + (lo(abs(x)) - top) * q / g]]; c = len(xs)
        return mesh(name, w, [(q * c + j, q * c + j + 1, q * c + c + j + 1, q * c + c + j) for q in range(g) for j in range(c - 1)], material, solid=thick, bevel=.03)
    for s in (-1, 1):
        span = lambda a, b, c=110: [s * (a + (b - a) * k / c) for k in range(c + 1)]
        sheet("kaca", span(.92, 7.62), zb, M["shield"], .12, 0); sheet("kaca gelap", span(1.12, 7.1), zi, M["shade"], .08, .17)
        # optik lipat AMOLED 1,64 inci, f = 40 mm (optik.py)
        cx = s * 3.2; ax, yb, ym = -.1, -1.0, -3.15; zo = ax + 1.62
        box("pcb", (cx, yb, zo + .24), (3.75, 2.1, .16), M["pcb"]); box("oled", (cx, yb, zo), (DIM["panel_w"], DIM["panel_d"], .05), M["screen"], bevel=.01)
        box("combiner", (cx, yb, ax), (3.6, .08, 2.9), M["mirror"], (-T / 4, 0, 0), .02)
        line = outline(cx, ax, 4.4, 3.1, 3, 96); q = lambda x, z: ym + ((x - cx) ** 2 + (z - ax) ** 2) / 16
        v = [(cx, ym, ax)] + [(cx + (x - cx) * k / 12, q(cx + (x - cx) * k / 12, ax + (z - ax) * k / 12), ax + (z - ax) * k / 12) for k in range(1, 13) for x, z in line]
        f = [(0, 1 + j, 1 + (j + 1) % 96) for j in range(96)] + [(1 + k * 96 + j, 97 + k * 96 + j, 97 + k * 96 + (j + 1) % 96, 1 + k * 96 + (j + 1) % 96) for k in range(11) for j in range(96)]
        mesh("cermin", v, f, M["mirror2"], solid=.12)
        for t in (-1, 1): mesh("badan pipi", [(cx + t * 2.0, *q) for q in ((-3.0, 1.5), (.05, 1.5), (-.05, 1.0), (-2.2, -1.2), (-2.9, -1.2))], [(0, 1, 2, 3, 4)], M["graphite"], smooth=False, solid=.09, bevel=.02)
        # gagang: bagian depan tinggi, menyempit miring, ujung menekuk
        ty = [.75 + 14.2 * k / 110 for k in range(111)]
        up = hermite([(.7, 2.2), (2.5, 2.36), (5.5, 2.34), (8.5, 2.1), (10.6, 1.65), (12.6, .55), (15, -1.35)])
        dn = hermite([(.7, .02), (3.0, .02), (5.6, .08), (6.5, .62), (7.4, 1.06), (9.0, 1.06), (10.6, .72), (12.6, -.32), (15, -2.2)])
        xo = hermite([(.7, 7.97), (3, 8.12), (7, 8.16), (10, 8.02), (12.6, 7.55), (15, 6.95)]); th = hermite([(.7, 1.0), (5.5, .98), (7.5, .72), (15, .5)])
        sweep("badan gagang", [(s * xo(y), y) for y in ty], [(s * (xo(y) - th(y)), y) for y in ty], [(up(y) + dn(y)) / 2 for y in ty], [up(y) - dn(y) for y in ty], K, 7)
        box("badan tangga", (s * 7.72, 3.1, -.02), (.82, 4.5, .34), K, bevel=.08)
        cyl("badan sekrup", (s * 7.45, 1.35, 2.27), .13, .06, M["gloss"], bevel=.01); cyl("badan sekrup", (s * 7.6, 6.9, 2.31), .1, .06, M["gloss"], bevel=.01)
        tube("hidung", [(s * .62, -3.0, .75), (s * .95, -1.4, .95), (s * 1.12, -.1, .7), (s * 1.02, .38, .2)], .06, M["graphite"]); ball((s * .96, .45, -.05), (.16, .35, .6), M["silicone"], (.14, s * .35, -s * .45))
        tube("kabel dalam", [(cx, -.8, 1.9), (s * 5.4, -.3, 1.85), (s * 6.9, .3, 1.8), (s * 7.5, 1.3, 1.5), (s * 7.65, 6.0, 1.4)], .06, M["cable"]); box("papan layar", (s * 7.6, 3.3, 1.1), (.14, 3.6, 1.7), M["board"], bevel=.02)
    # jembatan dengan jendela sensor cahaya sekitar
    yf = fy(0); prism("badan jembatan", [(0, yf - .06), (.80, yf - .02), (.92, yf + .35), (.7, yf + 1.3), (0, yf + 1.3)], .62, 1.62, K, .1); prism("badan jembatan", [(0, yf + .10), (.62, yf + .12), (.7, yf + .4), (.5, yf + 1.2), (0, yf + 1.2)], .05, .72, M["graphite"], .12)
    box("badan jendela", (0, yf - .05, 1.02), (1.02, .06, .46), M["window"], bevel=.03)
    # tombol dan titik indikator berbentuk tetes di gagang kanan pemakai
    box("badan tombol", (-7.62, 3.2, 2.42), (.5, .85, .16), M["lilac"], bevel=.06)
    for r0, c in enumerate((1, 2, 3, 4, 3)):
        for q in range(c): box("badan titik", (-(8.135), 2.15 + .19 * (q - (c - 1) / 2), 1.72 - .19 * r0), (.03, .11, .11), M["dot"], bevel=.01)
    for y in (4.0, 4.9): cyl("sensor denyut", (-7.12, y, 1.4), .32, .08, M["metal"], (0, T / 2, 0))
    M["_shell"] = [o.name for o in bpy.data.objects if o.name.startswith(("badan", "kotak"))]

def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene; S.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    S.cycles.device = "GPU"; S.cycles.samples = 160; S.cycles.use_denoising = True
    S.cycles.max_bounces = 20; S.cycles.transmission_bounces = 16; S.cycles.transparent_max_bounces = 16
    S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
    W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; n, l = W.node_tree.nodes, W.node_tree.links
    tc = n.new("ShaderNodeTexCoord"); sx = n.new("ShaderNodeSeparateXYZ"); r = n.new("ShaderNodeValToRGB")
    l.new(tc.outputs["Generated"], sx.inputs[0]); l.new(sx.outputs[2], r.inputs[0]); l.new(r.outputs[0], n["Background"].inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.42, .52, .57, 1); e[1].position = .7; e[1].color = (.035, .07, .10, 1)
    m = e.new(.16); m.color = (.27, .36, .41, 1)
    M = dict(
        crystal=mat("crystal", (.74, .88, .94), .07, trans=1, ior=1.42, coat=.6),
        clear=mat("clear", (.95, .99, 1), .0, trans=1, ior=1.2),
        tint=mat("tint", (.72, .88, .93), .0, trans=1, ior=1.28, coat=1),
        mirror=mat("mirror", (.70, .90, .98), .0, trans=.72, metal=.0, ior=1.9),
        mirror2=mat("mirror2", (.72, .90, .96), .0, trans=.9, ior=1.6, coat=1),
        metal=mat("metal", (.62, .66, .68), .24, metal=1), pcb=mat("pcb", (.012, .016, .02), .35),
        frost=mat("frost", (.80, .91, .95), .3, trans=.9, ior=1.3),
        silicone=mat("silicone", (.80, .88, .90), .35, trans=.5),
        screen=mat("screen", (0, 0, 0), .2, emit=(1., .60, .28), power=5))
    M.update(olive=mat("olive", (.068, .068, .060), .48, metal=.15), shield=mat("shield", (.46, .47, .48), .10, trans=.86, ior=1.2, coat=1), shade=mat("shade", (.1, .1, .1), .02, trans=.72, ior=1.15, coat=1),
        window=mat("window", (.30, .28, .26), .25, metal=.4, coat=1), dot=mat("dot", (.6, .6, .58), .4, emit=(1, .93, .82), power=.25), biru=mat("biru", (.055, .13, .27), .55))
    N, K = M["shade"].node_tree.nodes, M["shade"].node_tree.links       # gelap di atas, lebih terang di bawah
    g, x, c, m = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeMapRange"); m.inputs[1].default_value = -2; m.inputs[2].default_value = 1.5
    K.new(g.outputs["Position"], x.inputs[0]); K.new(x.outputs[2], m.inputs[0]); K.new(m.outputs[0], c.inputs[0]); K.new(c.outputs[0], N["Principled BSDF"].inputs["Base Color"])
    c.color_ramp.elements[0].color = (.20, .205, .21, 1); c.color_ramp.elements[1].color = (.008, .008, .009, 1)
    M.update(slate=mat("slate", (.17, .19, .20), .34, metal=.35, coat=.2), graphite=mat("graphite", (.035, .04, .045), .3, coat=.3), gloss=mat("gloss", (.01, .011, .013), .12, coat=1), smoke=mat("smoke", (.72, .78, .82), 0, trans=1, ior=1.2, coat=1))
    M.update(matte=mat("matte", (.024, .026, .029), .42), lilac=mat("lilac", (.52, .47, .62), .25, metal=1), table=mat("table", (.42, .47, .49), .38), pearl=mat("pearl", (.80, .83, .84), .28, coat=.5), body=mat("body", (.018, .034, .052), .3, coat=.35), fabric=mat("fabric", (.03, .05, .07), .92),
        glow=mat("glow", (0, 0, 0), .3, emit=(1., .50, .17), power=3.2), board=mat("board", (.02, .10, .10), .4),
        battery=mat("battery", (.35, .42, .46), .35, metal=.6), cable=mat("cable", (.75, .42, .18), .4),
        iris=mat("iris", (.62, .82, .92), .0, trans=1, ior=1.32, coat=1))
    b = M["iris"].node_tree.nodes["Principled BSDF"].inputs
    if "Thin Film Thickness" in b: b["Thin Film Thickness"].default_value = 420; b["Thin Film IOR"].default_value = 1.8
    N, K = M["iris"].node_tree.nodes, M["iris"].node_tree.links       # gradasi ungu ke biru es
    g, x, c = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB"); m = N.new("ShaderNodeMapRange")
    m.inputs[1].default_value = -9; m.inputs[2].default_value = 9
    K.new(g.outputs["Position"], x.inputs[0]); K.new(x.outputs[0], m.inputs[0]); K.new(m.outputs[0], c.inputs[0]); K.new(c.outputs[0], N["Principled BSDF"].inputs["Base Color"])
    e = c.color_ramp.elements; e[0].color = (.90, .80, .96, 1); e[1].color = (.74, .93, .96, 1); q = e.new(.5); q.color = (.88, .93, .98, 1)
    N, K = M["fabric"].node_tree.nodes, M["fabric"].node_tree.links
    t, w, bp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexVoronoi"), N.new("ShaderNodeBump"); w.inputs["Scale"].default_value = 9; bp.inputs["Strength"].default_value = .5; bp.inputs["Distance"].default_value = .05
    K.new(t.outputs["Object"], w.inputs["Vector"]); K.new(w.outputs[0], bp.inputs["Height"]); K.new(bp.outputs[0], N["Principled BSDF"].inputs["Normal"])
    # air tenang sebagai alas
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -2.75)); g = bpy.context.object
    wm = mat("water", (.02, .045, .06), .06); g.data.materials.append(wm); n, l = wm.node_tree.nodes, wm.node_tree.links
    tc = n.new("ShaderNodeTexCoord"); nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .22; nz.inputs["Detail"].default_value = 3
    b = n.new("ShaderNodeBump"); b.inputs["Strength"].default_value = .12; b.inputs["Distance"].default_value = .5
    l.new(tc.outputs["Object"], nz.inputs["Vector"]); l.new(nz.outputs[0], b.inputs["Height"]); l.new(b.outputs[0], n["Principled BSDF"].inputs["Normal"])
    for at, size, pw, col in (((-16, -10, 20), 14, 3200, (.86, .95, 1)), ((20, 12, 9), 12, 2600, (.8, .93, 1)), ((-20, 16, 5), 8, 1500, (1, .72, .48)), ((0, -26, 14), 16, 900, (1, 1, 1))):
        L = bpy.data.lights.new("a", "AREA"); L.energy = pw; L.size = size; L.color = col
        o = bpy.data.objects.new("a", L); o.visible_glossy = at[1] < 0; o.visible_transmission = at[1] < 0; o.location = at; o.rotation_euler = (Vector((0, 3, 0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
    return S, M

CAMS = dict(hero=((-19, -30, 9), (.2, 4.2, -.7), 62, (1400, 900)), front=((0, -46, 1.2), (0, 0, -.1), 88, (1000, 560)), side=((46, 5.5, 3), (0, 6.4, -.6), 74, (1000, 560)))
CAMS_E = dict(hero=((-27, -37, 11), (0, 6.2, .1), 66, (1400, 900)), front=((0, -60, 2), (0, 0, .6), 84, (1000, 560)), side=((62, 9.2, 4), (0, 9.2, .3), 66, (1000, 560)), dalam=((-27, -37, 17), (0, 7, .6), 62, (1400, 900)),
    belakang=((25, 58, 13), (0, 13, -.2), 66, (1400, 900)), kanan=((-62, 9.2, 4), (0, 9.2, .3), 66, (1000, 560)), isi=((25, 58, 13), (0, 13, -.2), 66, (1400, 900)))
CAMS_F = dict(foto=((0, 27, 35), (0, 6.9, 0), 58, (1400, 1050)), hero=((-19, -29, 11), (0, 5.4, -.4), 66, (1400, 900)), front=((0, -46, 2.5), (0, 0, .2), 96, (1000, 560)), side=((50, 6.4, 3), (0, 6.6, -.1), 84, (1000, 560)), isi=((-19, -29, 17), (0, 5.8, -.4), 66, (1400, 900)))
CAMS_G = dict(hero=((-17, -36, 6), (.3, 3.4, .1), 72, (1400, 900)), foto=((0, 28, 36), (0, 6.6, 0), 56, (1400, 1050)), front=((0, -46, 1.5), (0, 0, .2), 92, (1000, 560)), side=((50, 5.6, 3), (0, 5.6, 0), 78, (1000, 560)), isi=((-20, -30, 17), (0, 5.4, -.4), 62, (1400, 900)))
CAMS_H = dict(hero=((-13, -35, 23), (.3, 3.4, 0), 70, (1400, 900)), foto=((0, 30, 37), (0, 5.4, 0), 60, (1400, 1050)), front=((0, -46, 3), (0, 0, 0), 92, (1000, 560)), side=((-50, 6.0, 4), (0, 5.6, 0), 78, (1000, 560)), isi=((-20, -31, 17), (0, 5.6, -.4), 60, (1400, 900)))
for c in WHICH:
    S, M = scene(); globals()["concept_" + c](M)
    if c == "E": bpy.data.objects["Plane"].location.z = -3.2; bpy.data.objects["Plane"].scale = (8, 8, 1)
    if c in "FG": q = bpy.data.objects["Plane"]; q.location.z = -2.0 if c == "F" else -2.8; q.scale = (8, 8, 1); q.data.materials[0] = M["table"]
    if c == "H": q = bpy.data.objects["Plane"]; q.location.z = -2.62; q.scale = (8, 8, 1); q.data.materials[0] = M["biru"]
    if c == "H":
        for el, col in zip([n for n in S.world.node_tree.nodes if n.type == "VALTORGB"][0].color_ramp.elements, ((.10, .17, .28, 1), (.12, .18, .28, 1), (.10, .13, .19, 1))): el.color = col
    for v in VIEWS:
        at, look, lensmm, res = {"E": CAMS_E, "F": CAMS_F, "G": CAMS_G, "H": CAMS_H}.get(c, CAMS)[v]
        if c in "EFGH":
            for L in bpy.data.objects:
                if L.type == "LIGHT": L.visible_glossy = L.location.y < 0 and v not in ("belakang", "isi")
            for q in M["_shell"]: bpy.data.objects[q].hide_render = v in ("dalam", "isi")
            if c == "F": bpy.data.objects["kabel luar"].hide_render = v in ("foto", "front", "side")
            if c == "G":
                for q in M["_unit"] + ["kabel luar"]: bpy.data.objects[q].hide_render = v in ("hero", "front", "side")
        C = bpy.data.cameras.new(v); C.lens = lensmm; o = bpy.data.objects.new(v, C); o.location = at
        o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
        S.camera = o; S.render.resolution_x, S.render.resolution_y = res; S.render.filepath = f"{OUT}/{c}_{v}.png"
        bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/{c}.blend")
