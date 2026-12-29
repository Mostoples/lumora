# Ruang kelas LUMORA, seluruhnya prosedural. Satuan meter; -Y = belakang ruang, +Y = papan depan.
# blender -b 3d/final/h2-final.blend -P 3d/kelas.py -- keluaran.png lebar tinggi sampel [web|hp|...] [peta]
import bpy, sys, math, random, os
from mathutils import Vector, Matrix
random.seed(5); S = bpy.context.scene; O = bpy.data.objects; HERE = os.path.dirname(os.path.abspath(__file__))
for o in list(O):
    if o.type in ("LIGHT", "CAMERA") or o.name == "Plane": O.remove(o)
KACA = list(O); H2 = O.new("H2", None); bpy.context.collection.objects.link(H2)
for o in KACA:
    if not o.parent: o.parent = H2
H2.scale = (.01,) * 3

def mat(n, c, r=.5, m=0, e=0, coat=0):
    x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (*c, 1); b["Roughness"].default_value = r; b["Metallic"].default_value = m; b["Coat Weight"].default_value = coat
    if e: b["Emission Color"].default_value = (*c, 1); b["Emission Strength"].default_value = e
    return x
def layar(n, e):
    x = mat("layar " + n, (0, 0, 0), .15); N, L = x.node_tree.nodes, x.node_tree.links; t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{HERE}/tekstur/{n}-en.png" if os.environ.get("BAHASA") == "en" and os.path.exists(f"{HERE}/tekstur/{n}-en.png") else f"{HERE}/tekstur/{n}.png"); g = N.new("ShaderNodeGamma"); g.inputs[1].default_value = 1.6; L.new(t.outputs[0], g.inputs[0]); L.new(g.outputs[0], N["Principled BSDF"].inputs["Emission Color"]); N["Principled BSDF"].inputs["Emission Strength"].default_value = e; return x
def kayu(n, c1, c2, sk, papan=0, r=.3):
    x = mat(n, c1, r, coat=.25); N, L = x.node_tree.nodes, x.node_tree.links; P = N["Principled BSDF"]; g = N.new("ShaderNodeNewGeometry" if papan else "ShaderNodeTexCoord"); src = g.outputs["Position" if papan else "Object"]
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = sk; L.new(src, mp.inputs[0]); z = N.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 1; z.inputs["Detail"].default_value = 8; z.inputs["Distortion"].default_value = .6; L.new(mp.outputs[0], z.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = .3; cr.color_ramp.elements[0].color = (*c1, 1); cr.color_ramp.elements[1].position = .7; cr.color_ramp.elements[1].color = (*c2, 1); L.new(z.outputs[0], cr.inputs[0]); out = cr.outputs[0]
    if papan:
        m2 = N.new("ShaderNodeMapping"); m2.inputs["Rotation"].default_value = (0, 0, math.pi / 2); L.new(src, m2.inputs[0]); b = N.new("ShaderNodeTexBrick"); b.inputs["Scale"].default_value = 1; b.inputs["Brick Width"].default_value = 2.1; b.inputs["Row Height"].default_value = .15; b.inputs["Mortar Size"].default_value = .0022; b.inputs["Color1"].default_value = (.72, .72, .72, 1); b.inputs["Color2"].default_value = (1.1, 1.1, 1.1, 1); b.inputs["Mortar"].default_value = (.15, .15, .15, 1); L.new(m2.outputs[0], b.inputs["Vector"])
        k = N.new("ShaderNodeMix"); k.data_type = "RGBA"; k.blend_type = "MULTIPLY"; k.inputs[0].default_value = 1; L.new(out, k.inputs[6]); L.new(b.outputs[0], k.inputs[7]); out = k.outputs[2]
    L.new(out, P.inputs["Base Color"]); return x
M = dict(lantai=kayu("lantai", (.20, .115, .075), (.36, .23, .155), (7, .55, 7), 1, .2), meja=kayu("meja", (.50, .25, .11), (.68, .38, .18), (1.4, 16, 9), 0, .28), putih=mat("putih2", (.74, .77, .80), .35), kursi=mat("kursi", (.60, .64, .68), .4), abu=mat("abu", (.20, .235, .27), .55), gelap=mat("gelap", (.035, .05, .065), .4), biru=mat("biru tua", (.045, .085, .125), .5),
         dinding=mat("dinding", (.46, .51, .56), .7), plafon=mat("plafon", (.27, .30, .34), .75), logam=mat("logam", (.55, .58, .62), .25, 1), led=mat("led", (.30, .66, 1), .5, 0, 9), oranye=mat("oranye", (1, .30, .06), .4, 0, 6), tablet=mat("tablet", (.02, .03, .04), .08), depan=layar("depan", .85), kanan=layar("kanan", 1.7), kios=layar("kios", 1.6))
# ketidaksempurnaan permukaan: noise prosedural -> warna, kekasaran, dan tonjolan halus (normal)
def alami(x, sk=6, ton=.15, jarak=.002, kasar=.10, warna=.05, halus=90):
    N, L = x.node_tree.nodes, x.node_tree.links; P = N["Principled BSDF"]; g = N.new("ShaderNodeNewGeometry"); z = N.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = sk; z.inputs["Detail"].default_value = 6; L.new(g.outputs["Position"], z.inputs["Vector"])
    r0 = P.inputs["Roughness"].default_value; m = N.new("ShaderNodeMapRange"); m.inputs[1].default_value, m.inputs[2].default_value, m.inputs[3].default_value, m.inputs[4].default_value = .3, .7, max(.03, r0 - kasar), min(1, r0 + kasar); L.new(z.outputs[0], m.inputs[0]); L.new(m.outputs[0], P.inputs["Roughness"])
    if warna and not P.inputs["Base Color"].is_linked: c = P.inputs["Base Color"].default_value[:]; k = N.new("ShaderNodeMix"); k.data_type = "RGBA"; k.inputs[6].default_value = (*[q * (1 - warna) for q in c[:3]], 1); k.inputs[7].default_value = (*[min(1, q * (1 + warna)) for q in c[:3]], 1); L.new(z.outputs[0], k.inputs[0]); L.new(k.outputs[2], P.inputs["Base Color"])
    f = N.new("ShaderNodeTexNoise"); f.inputs["Scale"].default_value = halus; f.inputs["Detail"].default_value = 3; L.new(g.outputs["Position"], f.inputs["Vector"]); b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = ton; b.inputs["Distance"].default_value = jarak; L.new(f.outputs[0], b.inputs["Height"]); L.new(b.outputs[0], P.inputs["Normal"])
def serat(x, ton):
    N, L = x.node_tree.nodes, x.node_tree.links; z = next(q for q in N if q.type == "TEX_NOISE"); P = N["Principled BSDF"]; b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = ton; b.inputs["Distance"].default_value = .0015; L.new(z.outputs[0], b.inputs["Height"]); L.new(b.outputs[0], P.inputs["Normal"])
    g = N.new("ShaderNodeNewGeometry"); q = N.new("ShaderNodeTexNoise"); q.inputs["Scale"].default_value = 3.5; q.inputs["Detail"].default_value = 7; L.new(g.outputs["Position"], q.inputs["Vector"]); r0 = P.inputs["Roughness"].default_value; m = N.new("ShaderNodeMapRange"); m.inputs[1].default_value, m.inputs[2].default_value, m.inputs[3].default_value, m.inputs[4].default_value = .32, .68, r0 - .09, r0 + .14; L.new(q.outputs[0], m.inputs[0]); L.new(m.outputs[0], P.inputs["Roughness"])
serat(M["lantai"], .35); serat(M["meja"], .22)
for n, k in dict(dinding=(1.6, .25, .003, .08, .06, 160), plafon=(1.4, .3, .004, .08, .10, 120), biru=(1.8, .2, .002, .10, .10, 160), putih=(5, .08, .001, .08, .02, 260), kursi=(6, .18, .001, .10, .03, 420), abu=(4, .15, .002, .1, .08, 200), gelap=(8, .1, .001, .12, .1, 260)).items(): alami(M[n], *k)
for n, k in (("olive", (55, .06, .0002, .07, .015, 1500)), ("graphite", (55, .10, .0002, .08, .04, 1500))): alami(bpy.data.materials[n], *k)
for n, w, sr in (("olive", .10, .003), ("silicone", .35, .004)):   # cahaya sedikit menembus plastik putih dan bantalan hidung
    if n in bpy.data.materials: q = bpy.data.materials[n].node_tree.nodes["Principled BSDF"].inputs; q["Subsurface Weight"].default_value = w; q["Subsurface Scale"].default_value = sr; q["Subsurface Radius"].default_value = (1, .7, .5)
def jadi(n, v, f, m, hal=False, bev=0, M4=None):
    me = bpy.data.meshes.new(n); me.from_pydata(v, [], f); me.materials.append(m); o = O.new(n, me); bpy.context.collection.objects.link(o)
    if hal:
        for q in me.polygons: q.use_smooth = True
    if bev: b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; b.limit_method = "ANGLE"
    if M4: o.matrix_world = M4
    return o
def box(n, at, s, m, bev=.006, rot=(0, 0, 0)):
    x, y, z = (k / 2 for k in s); v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    o = jadi(n, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bev=min(bev, min(s) * .45)); o.location = at; o.rotation_euler = rot; return o
def rr(w, h, r, n=10): return [(sx * (w / 2 - r) + r * math.cos(a), sz * (h / 2 - r) + r * math.sin(a)) for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in [math.pi / 2 * (q + k / n) for k in range(n + 1)]]
def papan(n, at, w, h, r, d, m, rot=(0, 0, 0), uv=False, bev=.004):
    """Lempeng bersudut bulat, tegak, muka ke -Y."""
    q = rr(w, h, r); k = len(q); o = jadi(n, [(x, -d / 2, z) for x, z in q] + [(x, d / 2, z) for x, z in q], [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)], m, bev=0 if uv else bev); o.location = at; o.rotation_euler = rot
    if uv:
        u = o.data.uv_layers.new()
        for l in o.data.loops: c = o.data.vertices[l.vertex_index].co; u.data[l.index].uv = (c.x / w + .5, c.z / h + .5)
    return o
def tab(n, at, R, h, m, seg=24, r2=None, rot=(0, 0, 0)):
    r2 = R if r2 is None else r2; v = [(q * math.cos(2 * math.pi * k / seg), q * math.sin(2 * math.pi * k / seg), z) for q, z in ((R, -h / 2), (r2, h / 2)) for k in range(seg)]
    o = jadi(n, v, [tuple(range(seg))[::-1], tuple(range(seg, 2 * seg))] + [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)], m); o.location = at; o.rotation_euler = rot
    for q in o.data.polygons: q.use_smooth = len(q.vertices) == 4
    return o
W, D0, D1, HT = 4.3, -2.2, 13.2, 3.45
# cangkang ruang
box("lantai", (0, (D0 + D1) / 2, -.05), (2 * W, D1 - D0, .1), M["lantai"], 0); box("plafon", (0, (D0 + D1) / 2, HT + .35), (2 * W, D1 - D0, .1), M["plafon"], 0); box("dinding", (0, D1 + .05, HT / 2), (2 * W, .1, HT + .8), M["dinding"], 0); box("dinding", (0, D0 - .05, HT / 2), (2 * W, .1, HT + .8), M["dinding"], 0); box("dinding", (W + .05, (D0 + D1) / 2, HT / 2), (.1, D1 - D0, HT + .8), M["dinding"], 0)
for s in (-1, 1):
    box("plafon tepi", (s * (W - .75), (D0 + D1) / 2, HT - .05), (1.5, D1 - D0, .16), M["putih"], .02)
    for k in range(5): box("ventilasi", (s * (W - .8), 1.2 + k * 2.6, HT - .135), (.5, .16, .02), M["gelap"], .004)
for k in range(6): box("balok", (0, .4 + k * 2.4, HT + .14), (2 * W - 3, .22, .3), M["abu"], .015)
for x in (-1.9, 1.9): box("rel", (x, (D0 + D1) / 2, HT + .02), (.07, D1 - D0, .07), M["gelap"], .01)
# lampu LED: dua garis panjang dan bingkai melintang, digantung
for s in (-1, 1):
    for k in range(6): y = -.4 + k * 2.4; box("led", (s * 1.78, y, HT - .42), (.045, 1.75, .04), M["led"], .008); box("rumah led", (s * 1.78, y, HT - .385), (.07, 1.85, .035), M["putih"], .008); box("gantungan", (s * 1.78, y + .9, HT - .02), (.012, .012, .74), M["gelap"], 0)
for k in range(6):
    y = .62 + k * 2.4
    for s in (-1, 1): box("led", (s * .88, y, HT - .42), (1.35, .04, .035), M["led"], .008)
    box("rumah led", (0, y, HT - .39), (3.6, .055, .03), M["putih"], .006)
    for s in (-1, 1): tab("sorot", (s * 2.15, y + .5, HT - .3), .065, .17, M["putih"], rot=(.5, s * .5, 0)); box("tiang sorot", (s * 2.15, y + .5, HT - .1), (.015, .015, .28), M["gelap"], 0)
for y in (4.2, 8.9): papan("proyektor", (0, y, HT - .62), .52, .2, .06, .42, M["putih"], bev=.02); tab("lensa", (.15, y - .22, HT - .62), .055, .05, M["oranye"], rot=(math.pi / 2, 0, 0)); box("tiang", (0, y, HT - .2), (.05, .05, .7), M["gelap"], .01); box("kisi", (-.1, y - .212, HT - .62), (.2, .01, .1), M["abu"], .003)
# jendela kiri dan cahaya siang
lu = mat("luar", (.70, .86, 1), 1, 0, 1); N, L = lu.node_tree.nodes, lu.node_tree.links; g = N.new("ShaderNodeNewGeometry"); z = N.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = .75; z.inputs["Detail"].default_value = 7; L.new(g.outputs["Position"], z.inputs["Vector"]); sx = N.new("ShaderNodeSeparateXYZ"); L.new(g.outputs["Position"], sx.inputs[0]); mr = N.new("ShaderNodeMapRange"); mr.inputs[1].default_value = 3.4; mr.inputs[2].default_value = .4; L.new(sx.outputs[2], mr.inputs[0]); mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(z.outputs[0], mu.inputs[0]); L.new(mr.outputs[0], mu.inputs[1])
cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = .24; cr.color_ramp.elements[0].color = (.72, .87, 1, 1); cr.color_ramp.elements[1].position = .44; cr.color_ramp.elements[1].color = (.13, .26, .16, 1); q = cr.color_ramp.elements.new(.33); q.color = (.46, .66, .50, 1); L.new(mu.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], N["Principled BSDF"].inputs["Emission Color"]); N["Principled BSDF"].inputs["Emission Strength"].default_value = 1.7
box("luar", (-W - 2.6, 6, 1.6), (.1, 26, 6), lu, 0); box("dinding bawah", (-W - .06, (D0 + D1) / 2, .4), (.14, D1 - D0, .8), M["biru"], 0); box("dinding atas", (-W - .06, (D0 + D1) / 2, HT - .22), (.14, D1 - D0, 1.05), M["biru"], 0); box("ambang", (-W + .12, (D0 + D1) / 2, .82), (.4, D1 - D0, .05), M["putih"], .012)
for k in range(5):
    y = -1.0 + k * 3.0; box("pilar", (-W, y, HT / 2), (.26, .42, HT), M["biru"], .01)
    for j in range(1, 6): box("kusen", (-W - .02, y + j * .5, 1.78), (.045, .035, 1.95), M["gelap"], .004)
    for zz in (1.35, 1.85, 2.35): box("kusen", (-W - .02, y + 1.5, zz), (.04, 2.9, .035), M["gelap"], .004)
# dinding depan
papan("bingkai", (-.15, D1 - .05, 1.72), 3.9, 1.72, .14, .08, M["biru"], bev=.015); papan("layar depan", (-.15, D1 - .1, 1.72), 3.75, 1.5, .10, .02, M["depan"], uv=True)
for k in range(26): box("bilah", (-W + .28 + k * .062, D1 - .03, HT / 2), (.03, .07, HT), M["abu"], .005)
for s in (-1, 1): papan("pintu", (2.75 + s * .36, D1 - .02, 1.3), .7, 2.6, .12, .06, M["putih"], bev=.01)
# dinding kanan
box("panel kanan", (W - .03, 5.4, 1.75), (.06, 9.6, 2.5), M["biru"], .01); R9 = (0, 0, -math.pi / 2)
papan("bingkai", (W - .09, 3.7, 1.85), 2.5, 1.9, .05, .06, M["gelap"], R9, bev=.01); papan("layar kanan", (W - .13, 3.7, 1.85), 2.4, 1.8, .04, .02, M["kanan"], R9, True)
papan("layar kecil", (W - .12, 7.9, 2.0), 1.25, .82, .05, .03, M["kios"], R9, True); papan("kotak", (W - .12, 9.8, 1.3), .7, .5, .1, .14, M["putih"], R9, bev=.03)
box("lemari", (W - .3, 5.4, .4), (.55, 9.4, .06), M["putih"], .015); box("lemari", (W - .3, 5.4, .2), (.5, 9.3, .34), M["abu"], .01)
# kios asisten: kepala segi enam di atas tiang
for s in (-1, 1):
    x, y = s * 2.35, 11.9; h = [(.36, 0), (.2, .42), (-.2, .42), (-.36, 0), (-.2, -.42), (.2, -.42)]
    o = jadi("kios", [(a, -.09, b) for a, b in h] + [(a, .09, b) for a, b in h], [tuple(range(6)), tuple(range(11, 5, -1))] + [(i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6) for i in range(6)], M["putih"], bev=.05); o.location = (x, y, 1.35)
    papan("layar kios", (x, y - .1, 1.33), .42, .29, .05, .02, M["kios"], uv=True); tab("leher", (x, y, .6), .05, 1.0, M["putih"]); tab("alas", (x, y, .04), .26, .08, M["putih"], r2=.2); tab("mata", (x, y - .02, 1.84), .07, .1, M["gelap"]); tab("mata led", (x, y - .085, 1.85), .025, .02, M["oranye"], rot=(math.pi / 2, 0, 0))
# meja dan kursi, sekali dibuat lalu diduplikasi
def kelompok(f):
    a = set(O); f(); return [o for o in O if o not in a]
def buat_meja():
    q = rr(1.5, .58, .04); k = len(q); o = jadi("daun meja", [(x, y, .72) for x, y in q] + [(x, y, .75) for x, y in q], [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], M["meja"], bev=.008)
    box("rangka meja", (0, .02, .68), (1.36, .42, .07), M["gelap"], .02)
    for s in (-1, 1): box("kaki meja", (s * .62, 0, .36), (.07, .11, .64), M["putih"], .018); box("telapak", (s * .62, 0, .035), (.075, .62, .05), M["putih"], .02)
def buat_kursi():
    v = []; U, V = 14, 16
    for i in range(V + 1):
        t = i / V
        for j in range(U + 1):
            u = 2 * j / U - 1
            if t < .45: y, zz, w = .20 - .40 * t / .45, .45 + .015 * u * u, .22
            else: a = (t - .45) / .55; y, zz, w = -.20 - .10 * a + .05 * u * u * a, .45 + .46 * a ** 1.05 + .02 * u * u, .22 + .015 * a
            e = min(1, min(t, 1 - t) / .10); w *= .80 + .20 * math.sqrt(max(0, 1 - (1 - e) ** 2)); v.append((u * w, y, zz))
    o = jadi("sandaran", v, [(i * (U + 1) + j, i * (U + 1) + j + 1, (i + 1) * (U + 1) + j + 1, (i + 1) * (U + 1) + j) for i in range(V) for j in range(U)], M["kursi"], True); q = o.modifiers.new("s", "SOLIDIFY"); q.thickness = .022; q = o.modifiers.new("u", "SUBSURF"); q.levels = q.render_levels = 1
    tab("tiang kursi", (0, 0, .28), .025, .34, M["logam"])
    for k in range(5): a = 2 * math.pi * k / 5 + .3; box("kaki kursi", (.14 * math.cos(a), .14 * math.sin(a), .085), (.28, .035, .03), M["gelap"], .01, (0, 0, a)); tab("roda", (.28 * math.cos(a), .28 * math.sin(a), .035), .03, .03, M["gelap"], 12, rot=(math.pi / 2, 0, a))
mj, kr = kelompok(buat_meja), kelompok(buat_kursi)
def salin(L, x, y, r=0):
    for o in L: c = o.copy(); c.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(r, 4, "Z") @ o.matrix_basis; bpy.context.collection.objects.link(c)
MEJA = (1.32, .62)
for i in range(7):
    for s in (-1, 1):
        for q in ((1.32, 2.98) if i else (1.32,)):
            y = .62 + i * 1.5; salin(mj, s * q, y)
            if i == 1 and s == 1 and q < 2: pass  # kursi tepat di depan kamera dikosongkan
            elif q < 2:
                for e in (-.36, .36): salin(kr, s * q + e, y - .56 + random.uniform(-.05, .05), random.uniform(-.12, .12) ) if i else None
            else:
                for e in (-.36, .36): salin(kr, s * q + e, y - .56, random.uniform(-.1, .1))
            if i:
                for e in (-.36, .36): box("tablet", (s * q + e, y - .02, .757), (.26, .18, .012), M["tablet"] if random.random() < .5 else M["putih"], .005, (0, 0, random.uniform(-.1, .1)))
for o in mj + kr: O.remove(o)
# kacamata H2 di meja depan kanan, buku tulis dan tablet di sampingnya
H2.location = (1.02, .60, .75 + .0262); H2.rotation_euler = (0, 0, math.radians(-14))
papan("tablet depan", (1.52, .64, .757), .30, .21, .018, .01, M["tablet"], (-math.pi / 2, 0, .22)); papan("layar tablet", (1.52, .64, .7635), .28, .19, .012, .002, M["kios"], (-math.pi / 2, 0, .22), True)
# cahaya
def area(n, at, to, e, sz, col):
    l = bpy.data.lights.new(n, "AREA"); l.energy = e; l.shape = "RECTANGLE"; l.size, l.size_y = sz; l.color = col; o = O.new(n, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; bpy.context.collection.objects.link(o); return o
for k in range(5): area("jendela", (-W + .1, .5 + k * 3, 1.85), (0, .5 + k * 3, .8), 62, (2.6, 1.9), (.80, .91, 1))
area("isian", (0, -1.8, 2.7), (.6, 3, .8), 20, (4, 1.4), (.86, .93, 1)); area("hangat", (2.6, -.4, 1.7), (1.0, .6, .8), 7, (.8, .8), (1, .74, .5))
sl = bpy.data.lights.new("matahari", "SUN"); sl.energy = 17; sl.angle = math.radians(2.2); sl.color = (1, .86, .68); so = O.new("matahari", sl); ARAH = Vector((math.cos(.34), .20, -math.sin(.34))); so.rotation_euler = ARAH.to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(so)
for o in O:
    if o.name.startswith("luar"): o.visible_shadow = False
# berkas cahaya di udara: lembar tipis bergradasi sepanjang arah matahari, jauh lebih ringan daripada volume
bs = bpy.data.materials.new("berkas udara"); bs.use_nodes = True; N, L = bs.node_tree.nodes, bs.node_tree.links; N.clear(); uvn = N.new("ShaderNodeUVMap"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(uvn.outputs[0], sp.inputs[0])
def mt(op, a, b=None):
    q = N.new("ShaderNodeMath"); q.operation = op
    for i, k in enumerate((a, b)):
        if k is None: continue
        if hasattr(k, "links"): L.new(k, q.inputs[i])
        else: q.inputs[i].default_value = k
    return q.outputs[0]
tp = mt("POWER", mt("SINE", mt("MULTIPLY", sp.outputs[0], math.pi)), 1.6); pj = mt("POWER", mt("SUBTRACT", 1, sp.outputs[1]), 1.7); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.3; g = N.new("ShaderNodeNewGeometry"); L.new(g.outputs["Position"], nz.inputs["Vector"]); fa = mt("MULTIPLY", mt("MULTIPLY", tp, pj), mt("MULTIPLY", nz.outputs[0], .11)); E = N.new("ShaderNodeEmission"); E.inputs[0].default_value = (1, .90, .76, 1); E.inputs[1].default_value = 1.5; T = N.new("ShaderNodeBsdfTransparent"); X = N.new("ShaderNodeMixShader"); L.new(fa, X.inputs[0]); L.new(T.outputs[0], X.inputs[1]); L.new(E.outputs[0], X.inputs[2]); L.new(X.outputs[0], N.new("ShaderNodeOutputMaterial").inputs[0])
for k in range(4):
    for zz in (1.1, 1.6, 2.1, 2.6):
        y0 = -1.0 + k * 3.0 + .25; pj_ = zz / -ARAH.z; o = jadi("berkas udara", [(-W, y0, zz), (-W, y0 + 2.5, zz), (-W + ARAH.x * pj_, y0 + 2.5 + ARAH.y * pj_, 0), (-W + ARAH.x * pj_, y0 + ARAH.y * pj_, 0)], [(0, 1, 2, 3)], bs); u = o.data.uv_layers.new(name="UVMap")
        for l, c in zip(u.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
S.world.node_tree.nodes.clear(); n = S.world.node_tree.nodes.new("ShaderNodeBackground"); n.inputs[0].default_value = (.5, .65, .8, 1); n.inputs[1].default_value = .12; S.world.node_tree.links.new(n.outputs[0], S.world.node_tree.nodes.new("ShaderNodeOutputWorld").inputs[0])
S.view_settings.look = "None"; S.view_settings.view_transform = "ACES 1.3"; S.view_settings.exposure = EKS = .62; S.cycles.max_bounces = 10; S.render.film_transparent = False
def kamera(at, to, mm, f=0, fokus=None):
    C = O.get("kam") or O.new("kam", bpy.data.cameras.new("kam"))
    if "kam" not in bpy.context.collection.objects: bpy.context.collection.objects.link(C)
    C.data.lens = mm; C.data.clip_start = .01; C.location = at; C.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); S.camera = C; C.data.dof.use_dof = bool(f)
    if f: C.data.dof.aperture_fstop = f; C.data.dof.focus_distance = (Vector(fokus or (1.02, .56, .78)) - Vector(at)).length
    return C
exec(compile(open(HERE + "/holo.py", encoding="utf8").read(), HERE + "/holo.py", "exec")); PUSAT = (.66, 3.75, 1.46)
def suasana(k=.62):
    for l in bpy.data.lights: l.energy *= k if l.name != 'hangat' else 1
    for n, q in (('layar depan', .5), ('luar', .75), ('led', .8)): i = bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; i.default_value *= q
KAM = dict(web=((.85, .16, .92), (.88, 1.2, .875), 24, 13), hp=((.985, .16, .94), (1.005, 1.2, .72), 28, 13), poster=((.945, .14, .955), (.985, 1.2, .765), 25, 13), ruang=((0, -1.7, 1.55), (0, 6, 1.45), 22, 0))
def akhir(kabut=.06, kilau=.5):
    """Kabut tipis menurut jarak dan pendar lembut di sekitar lampu, dikerjakan kompositor dalam ruang linear."""
    vl = S.view_layers[0]; vl.use_pass_mist = True; S.world.mist_settings.start = 1.5; S.world.mist_settings.depth = 15; S.world.mist_settings.falloff = "LINEAR"
    t = bpy.data.node_groups.new("akhir", "CompositorNodeTree"); t.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); N, L = t.nodes, t.links; R = N.new("CompositorNodeRLayers"); G = N.new("CompositorNodeGlare"); G.inputs["Type"].default_value = "Bloom"; G.inputs["Threshold"].default_value = 1.6; G.inputs["Smoothness"].default_value = .4; G.inputs["Strength"].default_value = kilau; G.inputs["Size"].default_value = .55; G.inputs["Maximum"].default_value = 8; G.inputs["Clamp"].default_value = True
    m = N.new("ShaderNodeMath"); m.operation = "MULTIPLY"; m.inputs[1].default_value = kabut; L.new(R.outputs["Mist"], m.inputs[0]); K = N.new("ShaderNodeMix"); K.data_type = "RGBA"; K.inputs[7].default_value = (.42, .54, .66, 1); L.new(m.outputs[0], K.inputs[0]); L.new(R.outputs["Image"], K.inputs[6]); L.new(K.outputs[2], G.inputs["Image"]); L.new(G.outputs["Image"], N.new("NodeGroupOutput").inputs[0]); S.compositing_node_group = t; S.render.use_compositing = True
S.cycles.denoising_use_gpu = True; S.cycles.denoising_prefilter = "FAST"; S.cycles.transparent_max_bounces = 24
def peta(out, w, h):
    """Merah = kedekatan, hijau = benda bercahaya; untuk paralaks dan denyut lampu di web."""
    import numpy as np
    [setattr(o, "hide_viewport", True) for o in O if o.name.startswith(("berkas udara", "holo"))]; bpy.context.view_layer.update(); C = S.camera; dg = bpy.context.evaluated_depsgraph_get(); T = C.matrix_world; tr, br, bl, tl = [T @ v for v in C.data.view_frame(scene=S)]; o0 = T.translation; A = np.zeros((h, w, 4), "f"); A[..., 3] = 1
    for y in range(h):
        for x in range(w):
            u, v = (x + .5) / w, (y + .5) / h; ok, loc, _, _, ob, _ = S.ray_cast(dg, o0, (bl.lerp(br, u).lerp(tl.lerp(tr, u), v) - o0).normalized())
            if ok: A[y, x, 0] = min(1, .55 / (loc - o0).length); A[y, x, 1] = ob.name.startswith(("led", "layar"))
    im = bpy.data.images.new("peta", w, h); im.colorspace_settings.name = "Non-Color"; im.pixels = A.ravel(); im.filepath_raw = out; im.file_format = "PNG"; im.save()
if __name__ == "__main__" and "--" in sys.argv and sys.argv[sys.argv.index("--") + 1].endswith(".png"):
    a = sys.argv[sys.argv.index("--") + 1:]; v = next((k for k in KAM if k in a), "web"); C = kamera(*KAM[v]); S.render.resolution_x, S.render.resolution_y, S.cycles.samples = map(int, a[1:4]); S.render.filepath = a[0]
    if v in ("hp", "poster"): C.data.sensor_fit = "VERTICAL"; C.data.sensor_height = 36
    if "polos" not in a: suasana(); tata_surya(PUSAT, 1, 21, False)
    akhir(); bpy.ops.render.render(write_still=True)
    if "peta" in a: C.data.dof.use_dof = False; bpy.context.view_layer.update(); peta(a[0].replace(".png", "-peta.png"), S.render.resolution_x // 4, S.render.resolution_y // 4)
