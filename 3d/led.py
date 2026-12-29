# H3 "Garis cahaya": H2 dengan satu strip LED menerus. Depan + gagang kanan = denyut tubuh, gagang kiri = baterai, tulisan LUMORA ikut menyala.
# blender -b 3d/final/h2-final.blend -P 3d/led.py -- <folder> [hero samping atas baterai lelah] [--px 1600] [--sampel 96]
import bpy, sys, math, os, re
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
S = bpy.context.scene; O = bpy.data.objects; mt = bpy.data.materials; T = math.pi; HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
src = open(os.path.join(HERE, "konsep.py"), encoding="utf-8").read(); ns = {"bpy": bpy, "math": math, "Vector": Vector}
def ambil(nama):                                          # pakai ulang fungsi geometri konsep.py tanpa menjalankan berkasnya
    m = re.search(rf"^def {nama}\(.*?(?=^def |^# |^if |\Z)", src, re.S | re.M); exec(m[0], ns); return ns[nama]
mesh, hermite, sweep = ambil("mesh"), ambil("hermite"), ambil("sweep")
WARNA = dict(tenang=(.03, .45, 1.0), fokus=(.03, 1.0, .28), lelah=(1.0, .20, .01), putih=(.80, .93, 1.0))
def pancar(nama, kuat):
    """Penyebar cahaya dari resin buram: warna dan terang diambil dari atribut 'cahaya' per titik."""
    m = mt.new(nama); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (.75, .80, .83, 1); b["Roughness"].default_value = .35; b["Subsurface Weight"].default_value = .4; b["Subsurface Radius"].default_value = (.1, .1, .1)
    v = t.nodes.new("ShaderNodeVertexColor"); v.layer_name = "cahaya"; t.links.new(v.outputs[0], b["Emission Color"]); b["Emission Strength"].default_value = kuat; return m
STRIP, HURUF = pancar("strip led", 4.2), pancar("huruf led", 4.5)
def warnai(o, f):
    at = o.data.color_attributes.get("cahaya") or o.data.color_attributes.new("cahaya", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(o.data.vertices): c, k = f(v.co); at.data[i].color = (*(q * k for q in c), 1)
# geometri depan sama dengan konsep_H
e = lambda c, q: math.copysign(abs(c) ** (2 / q), c); m = 240
F = [(7.95 * e(math.cos(T + T * k / m), 2.5), 1.0 + 5.25 * e(math.sin(T + T * k / m), 2.5)) for k in range(m + 1)]; N = []
for k in range(m + 1):
    p, q = F[max(k - 1, 0)], F[min(k + 1, m)]; t = Vector((q[0] - p[0], q[1] - p[1])).normalized(); N.append(Vector((t.y, -t.x)))
off = lambda k, d: (F[k][0] - N[k].x * d, F[k][1] - N[k].y * d)
Z, TINGGI = 1.83, .30; xo = hermite([(.7, 7.97), (3, 8.12), (7, 8.16), (10, 8.02), (12.6, 7.55), (15, 6.95)]); zg = hermite([(.7, Z), (4, Z), (7, 1.80), (9, 1.60), (10.6, 1.22), (12.2, .42)])
LED = []
def jalur_depan(nama, R): R = list(R); LED.append(sweep(nama, [off(k, -.018) for k in R], [off(k, .2) for k in R], [Z] * len(R), [TINGGI * min(1, (min(i, len(R) - 1 - i) + .6) / 3) ** .5 for i in range(len(R))], STRIP, 3.2, 28))
def jalur_gagang(nama, s, y0, y1, n=60):
    Y = [y0 + (y1 - y0) * i / n for i in range(n + 1)]; LED.append(sweep(nama, [(s * (xo(y) + .018), y) for y in Y], [(s * (xo(y) - .2), y) for y in Y], [zg(y) for y in Y], [TINGGI * min(1, (min(i, n - i) + .6) / 3) ** .5 for i in range(n + 1)], STRIP, 3.2, 28))
R = [k for k in range(m + 1) if abs(F[k][0]) > 2.02 and 7 <= k <= m - 7]
jalur_depan("led depan kanan", [k for k in R if F[k][0] < 0]); jalur_depan("led depan kiri", [k for k in R if F[k][0] > 0])
for s, n in ((-1, "kanan"), (1, "kiri")): jalur_gagang(f"led gagang {n} muka", s, 1.02, 1.62, 20); jalur_gagang(f"led gagang {n}", s, 6.75, 12.2)
# logo menyala menggantikan logo tinta
for o in [o for o in O if o.name.startswith("badan logo")]: O.remove(o)
bpy.context.view_layer.update(); fsrc = open(os.path.join(HERE, "final.py"), encoding="utf-8").read(); FT = bpy.data.fonts.load(os.path.join(HERE, "tekstur/familjen.ttf")); dg = bpy.context.evaluated_depsgraph_get(); ns.update(S=S, O=O, FT=FT, dg=dg)
for f in ("bentuk_teks", "tempel"): exec(re.search(rf"^def {f}\(.*?(?=^def |^merek|^# )", fsrc, re.S | re.M)[0], ns)
BENTUK = [([(24, 10), (38, 10), (38, 58), (52, 58), (38, 72), (24, 58)], (.9, .96, 1)), ([(56, 58), (88, 58), (88, 72), (42, 72)], (1, .36, .08)), ([(8, 52), (18, 42), (22, 60), (36, 74), (28, 84)], (.10, .62, 1))]
def merek(titik, arah, tinggi):
    k = tinggi / 78 * 1.35; baru = lambda: next(q for q in O if q.name.startswith('badan logo'))
    for poly, w in BENTUK: ns["tempel"]([((x - 8) * k, (66 - y) * k) for x, y in poly], [tuple(range(len(poly)))], HURUF, titik, arah); o = baru(); warnai(o, lambda c, w=w: (w, 1)); o.name = "led logo"
    v, f = ns["bentuk_teks"](tinggi / .70); ns["tempel"]([(x + 80 * k + tinggi * .42, y - .06 * tinggi) for x, y in v], f, HURUF, titik, arah); o = baru(); warnai(o, lambda c: ((.86, .95, 1), 1)); o.name = "led logo"
merek(lambda u, w: Vector((-1.62 + u, 0, Z - .13 + w)), (0, 1, 0), .40); merek(lambda u, w: Vector((0, 6.42 - u, Z - .24 + w)), (1, 0, 0), .62); merek(lambda u, w: Vector((0, 1.95 + u, Z - .24 + w)), (-1, 0, 0), .62)
def keadaan(tubuh="tenang", fase=.2, baterai=.8, k=1.0):
    """Warna strip untuk satu saat. fase 0..1 = satu denyut; gelombang bergerak dari tengah depan ke gagang kanan."""
    W = Vector(WARNA[tubuh]); P = Vector(WARNA["putih"])
    def tubuhku(c):
        s = abs(c.x) / 8 * .62 if c.y < .9 else .62 + (c.y - .9) / 11.3 * .38; d = (fase - s * .55) % 1
        j = lambda q: min(abs(d - q), 1 - abs(d - q)); g = math.exp(-(j(.10) / .10) ** 2) + .55 * math.exp(-(j(.36) / .09) ** 2); return (W.lerp(P, min(.22, g * .2)), k * (.42 + .95 * g))
    def dayaku(c):
        t = (c.y - 1.0) / 11.2; seg = (t * 16) % 1; nyala = t < baterai; w = Vector((1, .16, .04)) if baterai < .2 else P; return (w, k * ((1.0 if .06 < seg < .94 else .55) if nyala else .035))
    for o in LED: warnai(o, dayaku if o.name.startswith("led gagang kiri") else tubuhku)
keadaan()
def bayang():
    """Studio malam: lantai gelap mengilap, dua lampu tepi lembut, kabut tipis."""
    p = O["Plane"]; w = mt["putih"]; b = w.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (.018, .030, .042, 1); b["Roughness"].default_value = .22
    n = w.node_tree; z = n.nodes.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 2.2; z.inputs["Detail"].default_value = 6; q = n.nodes.new("ShaderNodeMapRange"); q.inputs[3].default_value = .12; q.inputs[4].default_value = .38; x = n.nodes.new("ShaderNodeTexCoord"); n.links.new(x.outputs["Object"], z.inputs[0]); n.links.new(z.outputs[0], q.inputs[0]); n.links.new(q.outputs[0], b["Roughness"])
    for o in [o for o in O if o.type == "LIGHT"]: O.remove(o)
    t = S.world.node_tree; t.nodes.clear(); g = t.nodes.new("ShaderNodeBackground"); g.inputs[0].default_value = (.012, .022, .034, 1); u = t.nodes.new("ShaderNodeOutputWorld"); t.links.new(g.outputs[0], u.inputs[0])
    for n_, at, to, uk, en, c in (("tepi", (18, 24, 16), (0, 4, 1), (20, 5), 5200, (.62, .82, 1)), ("isi", (-26, -22, 20), (0, 2, 0), (18, 12), 3600, (.80, .90, 1)), ("hangat", (-20, 26, 7), (0, 6, 1), (8, 8), 1500, (1, .72, .46)), ("atas", (0, -4, 30), (0, 2, 0), (26, 3), 2600, (.9, .96, 1))):
        l = bpy.data.lights.new(n_, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = uk; l.energy = en; l.color = c; o = O.new(n_, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)
def opsi(n, d): return type(d)(a[a.index(n) + 1]) if n in a else d
if __name__ == "__main__" and a:
    OUT = os.path.abspath(a[0]); os.makedirs(OUT, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "final/h3-putih.blend")); bayang(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "final/h3-malam.blend"))
    kls = open(os.path.join(HERE, 'kelas.py'), encoding='utf-8').read(); exec(re.search(r'^def akhir\(.*?(?=^S\.cycles)', kls, re.S | re.M)[0], ns); ns['akhir'](0, .55); S.view_settings.view_transform = 'ACES 1.3' if 'ACES 1.3' in [i.name for i in S.view_settings.bl_rna.properties['view_transform'].enum_items] else S.view_settings.view_transform; S.cycles.samples = opsi("--sampel", 96); S.cycles.use_denoising = True; S.cycles.denoising_use_gpu = True; px = opsi("--px", 1600)
    CAM = dict(hero=((-15, -33, 11), (.2, 3.4, -.1), 66), samping=((-43, -10, 6), (0, 5.8, .2), 72), baterai=((41, -14, 7), (0, 5.8, .2), 72), atas=((0, -26, 25), (0, 3.6, 0), 60), lelah=((-15, -33, 11), (.2, 3.4, -.1), 66))
    for v in [v for v in a[1:] if v in CAM] or ["hero"]:
        at, to, mm = CAM[v]; C = bpy.data.cameras.new(v); C.lens = mm; o = O.new(v, C); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o); keadaan("lelah" if v == "lelah" else "tenang", .2, .12 if v == "lelah" else .8)
        S.camera = o; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = px, int(px * .5625), 100; S.render.film_transparent = False; S.render.image_settings.color_mode = "RGB"; S.render.filepath = f"{OUT}/h3-{v}.png"; bpy.ops.render.render(write_still=True)
