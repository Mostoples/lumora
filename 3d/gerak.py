# Semua gerak LUMORA dari satu ruang kelas prosedural: animasi materi, latar, transisi, pembuka, dan adegan film.
# blender -b 3d/final/h2-final.blend -P 3d/gerak.py -- klip folder lebar tinggi sampel [frame,frame,...]
import bpy, sys, math, os
HERE = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(HERE + "/kelas.py", encoding="utf8").read(), HERE + "/kelas.py", "exec"))
a = sys.argv[sys.argv.index("--") + 1:]; KLIP, DIR = a[0], a[1]; S.render.resolution_x, S.render.resolution_y, S.cycles.samples = map(int, a[2:5]); PILIH = [int(x) for x in a[5].split(",")] if len(a) > 5 else None
FONT = bpy.data.fonts.load(HERE + "/tekstur/familjen.ttf"); SIMBOL = bpy.data.fonts.load("C:/Windows/Fonts/seguisb.ttf")
V3 = Vector; tau = 2 * math.pi
def hal(x, p=0, q=1): x = min(1, max(0, (x - p) / (q - p))); return x * x * (3 - 2 * x)
def lerp(p, q, t): return p + (q - p) * t
def cahaya(n, c, e):
    """Bahan bercahaya dengan keburaman yang bisa dianimasikan: atur(m, kekuatan, alfa)."""
    x = bpy.data.materials.new(n); x.use_nodes = True; N, L = x.node_tree.nodes, x.node_tree.links; N.clear(); E = N.new("ShaderNodeEmission"); E.inputs[0].default_value = (*c, 1); e *= .34; E.inputs[1].default_value = e; T = N.new("ShaderNodeBsdfTransparent"); m = N.new("ShaderNodeMixShader"); m.inputs[0].default_value = 1; L.new(T.outputs[0], m.inputs[1]); L.new(E.outputs[0], m.inputs[2]); L.new(m.outputs[0], N.new("ShaderNodeOutputMaterial").inputs[0]); x["e"] = e; x["E"], x["M"] = E.name, m.name; return x
def atur(m, al=1, k=1): N = m.node_tree.nodes; N[m["E"]].inputs[1].default_value = m["e"] * k; N[m["M"]].inputs[0].default_value = al
OR, BI, PU = (1, .19, .012), (.07, .42, 1), (.85, .93, 1)
def garis(n, m, r=.0018, k=2):
    c = bpy.data.curves.new(n, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.use_fill_caps = True; s = c.splines.new("POLY"); s.points.add(k - 1); o = O.new(n, c); c.materials.append(m); bpy.context.collection.objects.link(o); return o
def isi(o, P, u=1, p=0):
    """Isi titik garis dan tampilkan bagian p..u dari panjangnya."""
    P = [V3(q) for q in P]; s = o.data.splines[0]
    if len(s.points) != len(P): o.data.splines.clear(); s = o.data.splines.new("POLY"); s.points.add(len(P) - 1)
    for q, w in zip(s.points, P): q.co = (*w, 1)
    o.data.bevel_factor_mapping_start = o.data.bevel_factor_mapping_end = "SPLINE"; o.data.bevel_factor_start, o.data.bevel_factor_end = p, max(u, p + 1e-4); o.hide_render = u <= p + 1e-3
def putus(n, A, B, m, k=13, r=.0009):
    A, B = V3(A), V3(B); L = []
    for i in range(k): o = garis(n, m, r); isi(o, [A.lerp(B, (i + .2) / k), A.lerp(B, (i + .8) / k)]); L.append(o)
    return L
def tulis(t, at, h, m, al="CENTER", rot=(math.pi / 2, 0, 0), f=None):
    c = bpy.data.curves.new("teks", "FONT"); c.body = {"Cermin cekung": "Concave mirror", "benda": "object", "bayangan": "image"}.get(t, t) if os.environ.get("BAHASA") == "en" else t; c.font = f or FONT; c.size = h; c.align_x = al; c.align_y = "CENTER"; c.materials.append(m); o = O.new("teks", c); o.location = at; o.rotation_euler = rot; bpy.context.collection.objects.link(o); return o
def bola(at, r, m): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=at, segments=24, ring_count=12); o = bpy.context.object; o.data.materials.append(m); o.data.shade_smooth(); return o
REDUP = 1
def redup(k):
    """Lampu kelas diredupkan seperti saat proyektor menyala."""
    global REDUP; REDUP = k
    for l in bpy.data.lights: l.energy *= k
    N = bpy.data.materials["berkas udara"].node_tree.nodes; N["Emission"].inputs[1].default_value *= k
    for n in ("led", "luar", "layar depan", "layar kanan", "layar kios"): i = bpy.data.materials[n].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]; i.default_value *= max(k, .3) if n != "luar" else k
    S.world.node_tree.nodes["Background"].inputs[1].default_value *= k
def sembunyi(*n):
    for o in O:
        if o.name.startswith(n): o.hide_render = True
def tanpa_h2():
    for o in KACA: o.hide_render = True
def bening(c, g):
    x = bpy.data.materials.new("bening"); x.use_nodes = True; N, L = x.node_tree.nodes, x.node_tree.links; N.clear(); T = N.new("ShaderNodeBsdfTransparent"); T.inputs[0].default_value = (*c, 1); G = N.new("ShaderNodeBsdfGlossy"); G.inputs[1].default_value = .03; X = N.new("ShaderNodeMixShader"); W_ = N.new("ShaderNodeLayerWeight"); W_.inputs[0].default_value = .5; pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 4; L.new(W_.outputs["Facing"], pw.inputs[0]); ma = N.new("ShaderNodeMath"); ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value = .55; ma.inputs[2].default_value = g; L.new(pw.outputs[0], ma.inputs[0]); L.new(ma.outputs[0], X.inputs[0]); L.new(T.outputs[0], X.inputs[1]); L.new(G.outputs[0], X.inputs[2]); L.new(X.outputs[0], N.new("ShaderNodeOutputMaterial").inputs[0]); return x
CX, CY, CZ = 1.32, .62, .905
def panggung(jarak=.60, mm=38, geser=0):
    redup(.32); tanpa_h2(); sembunyi("tablet depan", "layar tablet"); C = kamera((CX + geser, CY - jarak, CZ + .035), (CX + geser, CY, CZ - .012), mm, 2.2, (CX + geser, CY, CZ)); return C
def cermin(V, R=.24, ap=.088):
    """Cermin cekung menghadap kiri: mangkuk perak dengan punggung gelap dan tiang."""
    pk = mat("perak", (.93, .95, .97), .04, 1); pg = mat("punggung", (.03, .06, .09), .35, coat=.4); n, s = 10, 48
    for nm, off, m in (("cermin", 0, pk), ("punggung", .006, pg)):
        v = [(V - (ap * i / n) ** 2 / (2 * R) + off, CY + ap * i / n * math.cos(tau * j / s), CZ + ap * i / n * math.sin(tau * j / s)) for i in range(1, n + 1) for j in range(s)] + [(V + off, CY, CZ)]
        jadi(nm, v, [((i) * s + j, i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j) for i in range(n - 1) for j in range(s)] + [(n * s, (j + 1) % s, j) for j in range(s)], m, True)
    x = V - ap * ap / (2 * R) + .003; bpy.ops.mesh.primitive_torus_add(location=(x, CY, CZ), rotation=(0, math.pi / 2, 0), major_radius=ap, minor_radius=.0042, major_segments=64); bpy.context.object.data.materials.append(M["putih"]); bpy.context.object.data.shade_smooth()
    z0 = CZ - ap; tab("tiang cermin", (x, CY, (z0 + .75) / 2), .005, z0 - .75, M["logam"]); tab("alas cermin", (x, CY, .755), .045, .01, M["putih"], r2=.042)
def busur(P, r, p, q, k=24): return [(P[0] + r * math.sin(lerp(p, q, i / k)), CY, P[2] + r * math.cos(lerp(p, q, i / k))) for i in range(k + 1)]
def panah(m, r=.0032):
    b = tab("batang", (0, 0, 0), r, 1, m); c = tab("ujung", (0, 0, 0), r * 2.6, 1, m, r2=.0002)
    def set(x, h): k = min(.02, h * .32); b.location = (x, CY, CZ + (h - k) / 2); b.scale = (1, 1, h - k); c.location = (x, CY, CZ + h - k / 2); c.scale = (1, 1, k); 
    return set
def keburaman(t): return hal(t, 0, .05) * (1 - hal(t, .93, 1))
N = 96
if KLIP == "c1":        # sinar sejajar mengumpul di fokus
    V = CX + .13; F = V - .12; panggung(); cermin(V); m = cahaya("sinar", OR, 5); mp = cahaya("titik", (1, .34, .06), 8); ax = cahaya("sumbu", PU, .5); putus("sumbu", (CX - .27, CY, CZ), (V, CY, CZ), ax, 26); Q = [garis("sinar", m, k=3) for _ in range(5)]; HH = (-.066, -.034, .001, .034, .066); T = bola((F, CY, CZ), .0055, mp); tl = cahaya("label", PU, 2.2); lab = tulis("F", (F, CY, CZ - .034), .034, tl)
    def langkah(t):
        al = keburaman(t); k = hal(t, .03, .55); g = hal(t, .50, .62); atur(m, al); atur(mp, al * g, 1 + .35 * math.sin(tau * t * 4) * g); atur(tl, al * g); T.scale = (.4 + .6 * g + .12 * math.sin(tau * t * 4) * g,) * 3
        for o, h in zip(Q, HH): hit = V3((V - h * h / .48, CY, CZ + h)); isi(o, [(CX - .29, CY, CZ + h), hit, V3((F, CY, CZ)) + (V3((F, CY, CZ)) - hit) * .0], k)
elif KLIP == "c2":      # f = R / 2
    V = CX + .14; F = V - .12; Cc = V - .24; panggung(); cermin(V); ax = cahaya("sumbu", PU, .5); putus("sumbu", (CX - .27, CY, CZ), (V, CY, CZ), ax, 26); b, o_, w = cahaya("biru", BI, 5), cahaya("oranye2", OR, 5), cahaya("putih", PU, 2.2); lk = garis("lingkar", cahaya("lk", BI, 1.1), .0009); jr = garis("R", b, .0024); fr = garis("f", o_, .0032); pC, pF = bola((Cc, CY, CZ), .005, b), bola((F, CY, CZ), .0055, o_); tR = tulis("R", (lerp(Cc, V, .27), CY, CZ + .066), .036, b); tF = tulis("f = R / 2", (lerp(F, V, .30), CY, CZ - .058), .034, o_); tC = tulis("C", (Cc, CY, CZ - .03), .026, w)
    def langkah(t):
        al = keburaman(t); atur(ax, 1); atur(w, al); atur(b, al); r = hal(t, .04, .34); an = lerp(.36, 0, hal(t, .22, .44)); E = (Cc + .24 * math.cos(an), CY, CZ + .24 * math.sin(an)); isi(jr, [(Cc, CY, CZ), E], r); isi(lk, [(Cc + .24 * math.cos(q), CY, CZ + .24 * math.sin(q)) for q in [lerp(-1.0, 1.0, i / 40) for i in range(41)]], 1); lk.hide_render = True
        g = hal(t, .50, .68); atur(o_, al * hal(t, .48, .54)); isi(fr, [(V, CY, CZ), (F, CY, CZ)], max(g, .01)); pF.scale = (max(.01, g),) * 3; tR.location.z = lerp(CZ + .072, CZ + .034, hal(t, .22, .44)); tF.scale = (.8 + .2 * g,) * 3
elif KLIP == "c3":      # benda di dalam fokus: bayangan maya, tegak, diperbesar
    V = CX - .02; f = .12; F = V - f; panggung(geser=.0); cermin(V); ax = cahaya("sumbu", PU, .5); putus("sumbu", (CX - .27, CY, CZ), (CX + .27, CY, CZ), ax, 40); o_, b, w = cahaya("benda", OR, 4.5), cahaya("maya", BI, 2.6), cahaya("putih", PU, 2); r1, r2 = cahaya("s1", (1, .34, .06), 4), cahaya("s2", BI, 1.5); A, B = panah(o_), panah(b); bola((F, CY, CZ), .0045, w); tulis("F", (F, CY, CZ - .024), .024, w); tb, tm = tulis("benda", (0, CY, 0), .021, o_), tulis("bayangan", (0, CY, 0), .021, b); q1, q2 = garis("q1", r1, .0013, 3), garis("q2", r1, .0013, 3); d1 = [garis("d", r2, .0009) for _ in range(9)]; d2 = [garis("d", r2, .0009) for _ in range(9)]; h = .032
    def langkah(t):
        s = f * lerp(.26, .58, .5 - .5 * math.cos(tau * t)); m = f / (f - s); i = s * m; xo, xi = V - s, V + i; A(xo, h); B(xi, h * m); atur(b, .72); tb.location = (xo - .002, CY, CZ - .024 if abs(xo - F) > .03 else CZ - .045); tm.location = (xi, CY, CZ - .024); tip, im = V3((xo, CY, CZ + h)), V3((xi, CY, CZ + h * m))
        for q, d, hm in ((q1, d1, h), (q2, d2, h * (.24) / (.24 - s))):
            hit = V3((V - hm * hm / .48, CY, CZ + hm)); keluar = hit + (hit - im).normalized() * .24; isi(q, [tip, hit, keluar])
            for k, o in enumerate(d): isi(o, [hit.lerp(im, (k + .25) / 9), hit.lerp(im, (k + .8) / 9)])
elif KLIP in ("t1", "t2"):       # materi tata surya: berdiri di antara planet
    redup(.30); tanpa_h2(); HS = tata_surya((.0, 3.6, 1.62), 1, 20 if KLIP == "t1" else 13); C = kamera((0, -.1, 2.05), (0, 3.6, 1.55), 27, 5.6, (0, 3.6, 1.6))
    if KLIP == "t2": C = kamera((-.55, 2.05, 1.52), (.15, 3.7, 1.60), 24, 4, (0, 3.4, 1.6))
    def langkah(t): HS(t); C.location.x = (0 if KLIP == "t1" else -.55) + .06 * math.sin(tau * t)
elif KLIP == "s3":       # mata masuk ke lensa, tata surya mekar memenuhi kelas
    ex, ez = .0, 1.22; H2.location = (ex, .02, ez); H2.rotation_euler = (0, 0, math.pi); EX, EZ = ex + .033, ez - .003; tembus = bening((.95, .975, .985), .025); sembunyi("badan pipi", "Sphere"); N = 72
    for n in ("combiner", "cermin", "kaca", "kaca.001", "kaca gelap", "kaca gelap.001"): O[n].data.materials.clear(); O[n].data.materials.append(tembus)
    HS = tata_surya((.12, 3.5, 1.52), .94, 14); C = kamera((EX, -.10, EZ), (EX, 3, EZ + .10), 22, 8, (EX, 3.2, EZ)); Lm = [l for l in bpy.data.lights if l.name != "holo cahaya"]; E0 = [l.energy for l in Lm]
    def langkah(t):
        g = hal(t, .20, .62); g = g + .06 * math.sin(math.pi * g) ; HS(.10 + t * .22, g); C.location.y = lerp(-.11, .075, hal(t, 0, .70)); q = 1 - .45 * hal(t, .15, .6)
        for l, e in zip(Lm, E0): l.energy = e * q
elif KLIP in ("c4", "s3"):   # pandangan dari balik kacamata; gambar maya 1,6 m di depan
    redup(.55); ex, ez = .0, 1.22; H2.location = (ex, .02, ez); H2.rotation_euler = (0, 0, math.pi); lebar = KLIP == "s3"; EX, EZ = ex + .033, ez - .003; tembus = bening((.95, .975, .985), .025); sembunyi("badan pipi", "Sphere")
    for n in ("combiner", "cermin", "kaca", "kaca.001", "kaca gelap", "kaca gelap.001"): O[n].data.materials.clear(); O[n].data.materials.append(tembus)   # dari sisi mata, cermin setengah tembus
    C = kamera((EX, -.03, EZ), (EX, 1.6, EZ), 24 if lebar else 27, 11, (ex, 1.6, ez))
    bpy.data.materials["layar depan"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .10
    pn = cahaya("panel", (.35, .72, 1), .30); tp = cahaya("isi panel", (1, .86, .70), 2.6); to = cahaya("oranye panel", OR, 3.4); tb = cahaya("tepi panel", BI, 2.2); rs = cahaya("berkas", (.45, .78, 1), 1.0); px, py, pz, pw, ph = EX, 1.62, EZ - .01, .78, .46
    pp = papan("panel maya", (px, py, pz), pw, ph, .03, .002, pn); tepi = garis("tepi", tb, .0022); K = [(px + x, py - .004, pz + z) for x, z in rr(pw, ph, .03)]; K.append(K[0]); T1 = tulis("Cermin cekung", (px - pw / 2 + .05, py - .01, pz + ph / 2 - .07), .055, tp, "LEFT"); T2 = tulis("f = R / 2", (px - pw / 2 + .05, py - .01, pz - ph / 2 + .075), .078, to, "LEFT")
    mc = garis("mini cermin", tp, .004); isi(mc, [(px + .27 - (z / .1) ** 2 * .03, py - .01, pz + .0 + z) for z in [i / 10 * .1 for i in range(-10, 11)]]); ms = [garis("mini sinar", to, .0022, 3) for _ in range(4)]; bk = [garis("berkas", rs, .0011) for _ in range(4)]; L0 = V3((ex + .032, .05, ez))
    def langkah(t):
        k = hal(t, .04, .22); g = hal(t, .16, .34); al = 1 - (hal(t, .94, 1) if not lebar else 0); atur(pn, .34 * g * al); atur(tb, g * al); atur(tp, hal(t, .26, .4) * al); atur(to, hal(t, .34, .48) * al); atur(rs, .55 * (1 - .75 * hal(t, .4, .7)) * al); isi(tepi, K, max(.01, g)); u = hal(t, .38, .8)
        for o, z in zip(ms, (-.075, -.035, .035, .075)): hit = (px + .27 - (z / .1) ** 2 * .03, py - .012, pz + z); isi(o, [(px - .02, py - .012, pz + z), hit, (px + .13, py - .012, pz)], u)
        for o, (sx, sz) in zip(bk, ((-1, 1), (1, 1), (1, -1), (-1, -1))): isi(o, [L0 + V3((sx * .016, 0, sz * .012)), (px + sx * (pw / 2 - .008), py, pz + sz * (ph / 2 - .008))], k)
        C.location = (EX + .002 * math.sin(tau * t), (lerp(-.10, -.012, hal(t, 0, .6)) if lebar else -.03), EZ)
    N = 72 if lebar else 96
elif KLIP in ("b1", "b2", "b3"):   # pembiasan di bak air
    panggung(.58, 38); P = (CX, CY, CZ - .012); al = .757; w, d = .36, .13; air, kc = bening((.60, .86, .95), .07), bening((.93, .97, .98), .07)
    box("air", (CX, CY, (al + P[2]) / 2), (w - .008, d - .008, P[2] - al), air, 0); top = P[2] + .022
    for s in (-1, 1): box("kaca", (CX + s * w / 2, CY, (al + top) / 2), (.004, d, top - al), kc, .001); box("kaca", (CX, CY + s * d / 2, (al + top) / 2), (w, .004, top - al), kc, .001)
    tepi = cahaya("tepi air", (.55, .85, 1), 1.3); mk = garis("muka air", tepi, .0008); isi(mk, [(CX - w / 2 + .004, CY - d / 2, P[2]), (CX + w / 2 - .004, CY - d / 2, P[2])])
    for s in (-1, 1): e = garis("tepi bak", tepi, .0006); isi(e, [(CX + s * w / 2, CY - d / 2, al), (CX + s * w / 2, CY - d / 2, top)])
    ks = bpy.data.materials.new("kaustik"); ks.use_nodes = True; N_, L_ = ks.node_tree.nodes, ks.node_tree.links; N_.clear(); gg = N_.new("ShaderNodeNewGeometry"); MP, D_ = [], []
    for sc in (24, 33):
        mp = N_.new("ShaderNodeMapping"); L_.new(gg.outputs["Position"], mp.inputs[0]); nn_ = N_.new("ShaderNodeTexNoise"); nn_.inputs["Scale"].default_value = 14; L_.new(mp.outputs[0], nn_.inputs["Vector"]); mm = N_.new("ShaderNodeMix"); mm.data_type = "VECTOR"; mm.inputs[0].default_value = .045; L_.new(mp.outputs[0], mm.inputs[4]); L_.new(nn_.outputs[1], mm.inputs[5]); vo = N_.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = sc; L_.new(mm.outputs[1], vo.inputs["Vector"]); e = N_.new("ShaderNodeMapRange"); e.inputs[1].default_value, e.inputs[2].default_value, e.inputs[3].default_value, e.inputs[4].default_value = 0, .16, 1, 0; L_.new(vo.outputs[0], e.inputs[0]); q = N_.new("ShaderNodeMath"); q.operation = "POWER"; q.inputs[1].default_value = 3; L_.new(e.outputs[0], q.inputs[0]); MP.append(mp); D_.append(q.outputs[0])
    q = N_.new("ShaderNodeMath"); q.operation = "ADD"; L_.new(D_[0], q.inputs[0]); L_.new(D_[1], q.inputs[1]); q2 = N_.new("ShaderNodeMath"); q2.operation = "MULTIPLY"; q2.inputs[1].default_value = .08; L_.new(q.outputs[0], q2.inputs[0]); E_ = N_.new("ShaderNodeEmission"); E_.inputs[0].default_value = (.55, .90, 1, 1); E_.inputs[1].default_value = 1.1; T_ = N_.new("ShaderNodeBsdfTransparent"); X_ = N_.new("ShaderNodeMixShader"); L_.new(q2.outputs[0], X_.inputs[0]); L_.new(T_.outputs[0], X_.inputs[1]); L_.new(E_.outputs[0], X_.inputs[2]); L_.new(X_.outputs[0], N_.new("ShaderNodeOutputMaterial").inputs[0])
    y_, h_ = CY + d / 2 - .005, P[2] - .004; jadi("kaustik", [(CX - w / 2 + .006, CY - d / 2 + .006, al), (CX + w / 2 - .006, CY - d / 2 + .006, al), (CX + w / 2 - .006, y_, al), (CX - w / 2 + .006, y_, al), (CX - w / 2 + .006, y_, h_), (CX + w / 2 - .006, y_, h_)], [(0, 1, 2, 3), (3, 2, 5, 4)], ks)
    m = cahaya("sinar", OR, 5.5); mb = cahaya("bias", (1, .28, .03), 5.5); q1, q2 = garis("datang", m, .0024), garis("bias", mb, .0024); lanjut = cahaya("lurus", PU, .8); L2 = [garis("lurus", lanjut, .0009) for _ in range(8)]; nn = cahaya("normal", PU, 1.1); putus("normal", (CX, CY, P[2] - .085), (CX, CY, P[2] + .125), nn, 14); b = cahaya("sudut", BI, 4); a1, a2 = garis("a1", b, .0014, 25), garis("a2", b, .0014, 25); tt = cahaya("tanda", PU, 2.6); tq = tulis("?", (CX + .075, CY - .02, P[2] - .045), .07, tt); L1, Lb = tulis("θ", (0, CY, 0), .027, b, f=SIMBOL), tulis("θ", (0, CY, 0), .023, b, f=SIMBOL); s1, s2 = tulis("1", (0, CY, 0), .013, b), tulis("2", (0, CY, 0), .012, b); kd = al + .001
    def langkah(t):
        for i, mp in enumerate(MP): mp.inputs["Location"].default_value = (.014 * math.cos(tau * t + 2 * i), .014 * math.sin(tau * t + 2 * i), .008 * math.sin(tau * t + i))
        A1 = math.radians(48 if KLIP == "b3" else lerp(24, 64, .5 - .5 * math.cos(tau * t))); A2 = math.asin(math.sin(A1) / 1.333); u = 1; r = .15
        if KLIP == "b3": u = hal(t, .04, .40); k = keburaman(t); atur(m, k); atur(tt, hal(t, .42, .52) * k); tq.scale = (1 + .08 * math.sin(tau * t * 3),) * 3
        else: tq.hide_render = True
        isi(q1, [(CX - r * math.sin(A1), CY, P[2] + r * math.cos(A1)), P], u); z = P[2] - kd; isi(q2, [P, (CX + z * math.tan(A2), CY, kd)], 0 if KLIP == "b3" else 1); ar = V3((math.sin(A1), 0, -math.cos(A1))); lp = min(.13, z / math.cos(A1))
        for i, o in enumerate(L2): isi(o, [V3(P) + ar * lp * (i + .2) / 8, V3(P) + ar * lp * (i + .75) / 8], 1 if KLIP == "b1" else 0)
        two = KLIP == "b2"; isi(a1, busur(P, .052, 0, -A1), 1 if two else 0); isi(a2, busur(P, .046, math.pi, math.pi - A2), 1 if two else 0)
        for o, i, ra, an, dx in ((L1, s1, .072, -A1 / 2, .012), (Lb, s2, .066, math.pi - A2 / 2, .010)): o.hide_render = i.hide_render = not two; x, zz = P[0] + ra * math.sin(an), P[2] + ra * math.cos(an); o.location = (x, CY - .01, zz); i.location = (x + dx, CY - .01, zz - .008)
elif KLIP in ("latar", "masuk", "web"):
    suasana(); HS = tata_surya(PUSAT, 1, 21, False)
    C = kamera(*KAM["hp"]); C.data.sensor_fit = "VERTICAL"; C.data.sensor_height = 36; A, B = V3(KAM["hp"][0]), V3(KAM["hp"][1]); led = bpy.data.materials["led"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]; e0 = led.default_value; N = 30 if KLIP == "masuk" else 144
    if KLIP == "web": C = kamera(*KAM["web"]); C.data.sensor_fit = "AUTO"; C.data.sensor_height = 24
    lens = H2.matrix_basis @ V3((-3.3, 0, 0)); 
    def langkah(t):
        HS(t if KLIP != "masuk" else t * .12)
        if KLIP == "web": led.default_value = e0 * (1 + .15 * math.sin(tau * t * 3)); return
        if KLIP == "latar": p = A + V3((.020 * math.sin(tau * t), .012 * (1 - math.cos(tau * t)), .006 * math.sin(tau * t))); q = B; led.default_value = e0 * (1 + .22 * math.sin(tau * t * 3))
        else: k = t * t * (2.2 - 1.2 * t); tj = V3((lens.x, .70, lens.z - .003)); p = A.lerp(tj, k); q = B.lerp(V3((lens.x + .05, 3, .93)), k)
        C.location = p; C.rotation_euler = (q - p).to_track_quat("-Z", "Y").to_euler(); C.data.dof.focus_distance = max(.08, (V3((1.02, .56, .78)) - p).length) if KLIP == "latar" else lerp((V3((1.02, .56, .78)) - A).length, 2.5, hal(t, .35, 1))
elif KLIP in ("pembuka", "s5"):    # jalur cahaya membentuk logo
    redup(.28); w = KLIP == "s5"; N = 48 if w else 40; X0, Z0 = 1.02, 1.0; Y0 = .62; sk = .16 / 96
    C = kamera((X0, .05, 1.0), (X0, 1.0, .985), 27, 2.5, (X0, Y0, Z0))
    if not w: C.data.sensor_fit = "VERTICAL"; C.data.sensor_height = 36
    warna = [cahaya("l1", (.93, .97, 1), 2.6), cahaya("l2", (.20, .62, .90), 2.4), cahaya("l3", (1, .42, .10), 2.8)]; Pl = [[(24, 10), (38, 10), (38, 58), (52, 58), (38, 72), (24, 58)], [(12.5, 57.5), (38.5, 83.5), (34, 88), (8, 62)], [(56, 58), (88, 58), (88, 72), (42, 72)]]; X = []
    for i, p in enumerate(Pl): k = len(p); X.append(jadi("logo", [(0, 0, 0)] * (2 * k), [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(j, k + j, k + (j + 1) % k, (j + 1) % k) for j in range(k)], warna[i]))
    if w: HS = tata_surya((X0 - .85, 4.2, 1.42), 1.0, 16, False)
    bk = garis("berkas logo", cahaya("bl", (1, .72, .45), 4), .0012, 3)
    def langkah(t):
        u = [hal(t, .06, .34), hal(t, .30, .42), hal(t, .38, .68)]
        for i, (o, p) in enumerate(zip(X, Pl)):
            if i == 0: q = [(x, min(y, lerp(10, 72, u[0]))) for x, y in p]
            elif i == 2: q = [(min(x, lerp(42.1, 88, u[2])), y) for x, y in p]
            else: q = p
            k = len(q); o.hide_render = u[i] <= .01
            for j, (x, y) in enumerate(q):
                for s in (0, 1): o.data.vertices[j + s * k].co = (X0 + (x - 48) * sk, Y0 + s * .010, Z0 + (48 - y) * sk)
            o.data.update(); atur(warna[i], u[i] if i == 1 else 1, 1 + .5 * (1 - hal(t, .7, .95)))
        if w: HS(.5 + t * .15)
        isi(bk, [(X0 + (31 - 48) * sk, Y0 - .001, Z0 + .40), (X0 + (31 - 48) * sk, Y0 - .001, Z0 + (48 - 65) * sk), (X0 + .5, Y0 - .001, Z0 + (48 - 65) * sk)], hal(t, 0, .5), hal(t, .25, .8)); z = .06 * hal(t); C.location.y = .05 - (z if w else z * .4)
elif KLIP == "s1":      # masuk ke kelas, turun ke kacamata
    N = 96; C = kamera(*KAM["web"]); P0, P1, Q0, Q1 = V3((.05, -1.95, 1.62)), V3(KAM["web"][0]), V3((.1, 6, 1.45)), V3(KAM["web"][1])
    def langkah(t): k = hal(t, 0, .97); k = lerp(k, hal(k), .25); p = P0.lerp(P1, k); p.z += .10 * math.sin(math.pi * k); q = Q0.lerp(Q1 + (Q1 - P1) * 2, k); C.location = p; C.rotation_euler = (q - p).to_track_quat("-Z", "Y").to_euler(); C.data.lens = lerp(22, 24, k); C.data.dof.focus_distance = lerp(5, (V3((1.02, .56, .78)) - P1).length, hal(k, .25, 1))
elif KLIP == "s2":      # dekat, cahaya hangat berjalan di atas sirip
    N = 72; redup(.6); C = kamera((1, .3, .84), (1.02, .58, .785), 50, 5.6, (1.0, .54, .785)); W0 = area("lampu jalan", (.8, .45, .95), (1.0, .6, .78), .28, (.05, .22), (1, .42, .12))
    def langkah(t): an = lerp(-.62, -.05, hal(t)); r = lerp(.30, .26, t); p = V3((1.0 + r * math.sin(an), .56 - r * math.cos(an), lerp(.875, .835, hal(t)))); C.location = p; C.rotation_euler = (V3((1.012, .57, .782)) - p).to_track_quat("-Z", "Y").to_euler(); C.data.dof.focus_distance = (V3((1.0, .53, .785)) - p).length; W0.location = (lerp(.86, 1.20, t), .50, .92); W0.rotation_euler = (V3((lerp(.9, 1.12, t), .57, .785)) - W0.location).to_track_quat("-Z", "Y").to_euler()
elif KLIP in ("s4", "mockup"):      # ponsel di samping kacamata, riak denyut
    N = 72 if KLIP == "s4" else 1; redup(.8); HS = tata_surya((1.12, 3.3, 1.16), .74, 17, False); sembunyi("tablet depan", "layar tablet"); hp, badan = (.152, .0725), mat("badan hp", (.05, .06, .07), .25, .8)
    def ponsel(x, y, rz, img, mir=-.42):
        q = layar("kanan", 1.05); q.name = "layar ponsel"; [k for k in q.node_tree.nodes if k.type == "TEX_IMAGE"][0].image = bpy.data.images.load(f"{HERE}/tekstur/{img}.png"); h, w = hp; R = Matrix.Translation((x, y, .7535)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(mir, 4, "X")
        for n, dy, ww, hh, r, d, m, uv in (("ponsel", 0, w, h, .011, .008, badan, False), ("layar hp", -.0046, w - .004, h - .004, .0095, .0006, q, True)): papan(n, (0, 0, 0), ww, hh, r, d, m, uv=uv, bev=.002).matrix_world = R @ Matrix.Translation((0, dy, h / 2))
        box("penyangga", (0, 0, 0), (.03, .012, .075), M["putih"], .005).matrix_world = Matrix.Translation((x, y, .75)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Translation((0, .046, .036)) @ Matrix.Rotation(.12, 4, "X")
    if KLIP == "s4": ponsel(1.205, .60, -.16, "hp"); C = kamera((1.09, .10, .90), (1.11, .62, .80), 34, 5.6, (1.12, .56, .79))
    else: ponsel(1.185, .60, -.10, "hp"); ponsel(1.285, .575, -.22, "hp2"); C = kamera((1.11, .08, .90), (1.128, .62, .800), 37, 9, (1.13, .55, .79))
    RI = []
    for i in range(4 if KLIP == "s4" else 0): bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.008, major_segments=96, minor_segments=8, location=(1.02, .57, .7512)); o = bpy.context.object; m = cahaya(f"riak{i}", OR if i % 2 == 0 else BI, 3.2); o.data.materials.append(m); RI.append((o, m, i / 4))
    def langkah(t):
        for o, m, p in RI: k = (t * 1.5 + p) % 1; r = lerp(.05, .30, k); o.scale = (r, r, .12); atur(m, (1 - k) ** 1.5 * hal(k, 0, .12))
        HS(.3 + t * .22 if KLIP == "s4" else .16)
        if KLIP == "s4": C.location = (1.09 + .025 * hal(t), .10 + .03 * t, .90)
S.cycles.adaptive_threshold = .03; akhir(.06 * REDUP, .5); S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 3; S.cycles.glossy_bounces = 3; S.cycles.transmission_bounces = 6; S.cycles.transparent_max_bounces = 14; S.render.use_persistent_data = True; S.render.image_settings.file_format = "PNG"; os.makedirs(DIR, exist_ok=True)
N = int(os.environ.get("N", N)); URUT = (list(range(0, N, 2)) + (list(range(1, N, 2)) if os.environ["GENAP"] != "saja" else [])) if os.environ.get("GENAP") else range(N)   # genap dulu, jadi pratinjau cepat tersedia
for i in PILIH if PILIH is not None else URUT:
    if PILIH is None and os.path.exists(f"{DIR}/{i:04d}.png"): continue   # lanjutkan render yang terputus
    langkah(i / (N if KLIP in ("latar", "web", "t1", "t2", "c3", "b1", "b2") else max(1, N - 1))); S.render.filepath = f"{DIR}/{i:04d}.png"; bpy.ops.render.render(write_still=True)
