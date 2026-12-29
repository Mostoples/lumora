# Adegan studio untuk film company profile, kacamata H3 dengan garis LED.
# blender -b 3d/final/h2-final.blend -P 3d/film2.py -- klip folder lebar tinggi sampel [frame,...]
# Teknik: derau prosedural, bump, peta kekasaran, AO (GI), bayangan lembut, SSS penyebar LED, pantulan air, kaustik, Fresnel, kabut volumetrik, pendar, ACES.
import bpy, sys, math, os, re, json
HERE = os.path.dirname(os.path.abspath(__file__)); arg = sys.argv[sys.argv.index("--") + 1:]; KLIP, DIR = arg[0], os.path.abspath(arg[1]); W_, H_, SPP = map(int, arg[2:5]); PILIH = [int(x) for x in arg[5].split(",")] if len(arg) > 5 and not arg[5].endswith("json") else None
G = dict(__name__="led", __file__=HERE + "/led.py"); exec(compile(open(HERE + "/led.py", encoding="utf8").read(), HERE + "/led.py", "exec"), G)
from mathutils import Vector
S, O, mt, LED, WARNA, warnai = (G[k] for k in ("S", "O", "mt", "LED", "WARNA", "warnai")); G["bayang"](); T = math.pi; tau = 2 * T
def hal(x, p=0, q=1): x = min(1, max(0, (x - p) / (q - p))); return x * x * (3 - 2 * x)
lerp = lambda a, b, t: a + (b - a) * t
kls = open(HERE + "/kelas.py", encoding="utf8").read(); exec(re.search(r"^def akhir\(.*?(?=^S\.cycles)", kls, re.S | re.M)[0], G["ns"]); G["ns"]["akhir"](0, .55)
S.view_settings.look = "None"; S.view_settings.view_transform = "ACES 1.3"; S.view_settings.exposure = .25
C = O.new("k", bpy.data.cameras.new("k")); S.collection.objects.link(C); S.camera = C; C.data.dof.use_dof = True
def lihat(p, q, mm, f=2.8, fokus=None): p, q = Vector(p), Vector(q); C.location = p; C.rotation_euler = (q - p).to_track_quat("-Z", "Y").to_euler(); C.data.lens = mm; C.data.dof.aperture_fstop = f / 100 * 12; C.data.dof.focus_distance = ((Vector(fokus) if fokus else q) - p).length
LOGO = [o for o in O if o.name.startswith("led logo")]; ASLI = {o.name: [tuple(d.color) for d in o.data.color_attributes["cahaya"].data] for o in LOGO}
def logo(k):
    for o in LOGO:
        for d, c in zip(o.data.color_attributes["cahaya"].data, ASLI[o.name]): d.color = (*(v * k for v in c[:3]), 1)
P_ = Vector(WARNA["putih"])
def strip(fase, warna, buka=1.0, k=1.0, baterai=.8):
    """buka 0..1: cahaya menyapu dari tengah depan ke ujung gagang."""
    def jalan(c): return abs(c.x) / 8 * .62 if c.y < .9 else .62 + (c.y - .9) / 11.3 * .38
    def sapu(c): u = jalan(c); d = buka * 1.12 - u; return (hal(d, 0, .10), math.exp(-(d / .05) ** 2) * (buka < .999))
    def tubuh(c):
        a, tepi = sapu(c); d = (fase - jalan(c) * .55) % 1; j = lambda q: min(abs(d - q), 1 - abs(d - q)); g = math.exp(-(j(.10) / .10) ** 2) + .55 * math.exp(-(j(.36) / .09) ** 2); return warna.lerp(P_, min(1, .2 * g + tepi)), k * (a * (.42 + .95 * g) + 2.2 * tepi)
    def daya(c):
        a, tepi = sapu(c); t = (c.y - 1) / 11.2; s = (t * 16) % 1; return P_, k * (a * ((1 if .06 < s < .94 else .55) if t < baterai else .035) + 2 * tepi)
    for o in LED: warnai(o, daya if o.name.startswith("led gagang kiri") else tubuh)
def air():
    """Lantai berupa lapisan air tipis: riak (bump derau bergerak), Fresnel, dan jala kaustik."""
    m = mt["putih"]; t = m.node_tree; b = t.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.006, .014, .022, 1)
    for l in list(b.inputs["Roughness"].links): t.links.remove(l)
    b.inputs["Roughness"].default_value = .045; b.inputs["IOR"].default_value = 1.33; N, L = t.nodes, t.links; x = N.new("ShaderNodeTexCoord"); B = []; n1 = None
    for sc, s in ((.32, .5), (1.1, .22)):
        z = N.new("ShaderNodeTexNoise"); z.noise_dimensions = "4D"; z.inputs["Scale"].default_value = sc; z.inputs["Detail"].default_value = 2; L.new(x.outputs["Object"], z.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = s; bp.inputs["Distance"].default_value = .35; L.new(z.outputs[0], bp.inputs["Height"])
        if n1: L.new(n1.outputs[0], bp.inputs["Normal"])
        n1 = bp; B.append(z)
    L.new(n1.outputs[0], b.inputs["Normal"]); q = []
    for sc in (.42, .60):
        d = N.new("ShaderNodeTexNoise"); d.inputs["Scale"].default_value = .5; L.new(x.outputs["Object"], d.inputs["Vector"]); mx = N.new("ShaderNodeVectorMath"); mx.operation = "MULTIPLY_ADD"; mx.inputs[1].default_value = (1.6,) * 3; L.new(d.outputs["Color"], mx.inputs[0]); L.new(x.outputs["Object"], mx.inputs[2]); v = N.new("ShaderNodeTexVoronoi"); v.voronoi_dimensions = "4D"; v.feature = "SMOOTH_F1"; v.inputs["Smoothness"].default_value = .25; v.inputs["Scale"].default_value = sc; L.new(mx.outputs[0], v.inputs["Vector"]); w = N.new("ShaderNodeMath"); w.operation = "POWER"; w.inputs[1].default_value = 5; L.new(v.outputs["Distance"], w.inputs[0]); q.append(w); B.append(v)
    s = N.new("ShaderNodeMath"); s.operation = "MULTIPLY"; L.new(q[0].outputs[0], s.inputs[0]); L.new(q[1].outputs[0], s.inputs[1]); g = N.new("ShaderNodeTexGradient"); g.gradient_type = "SPHERICAL"; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.038,) * 3; mp.inputs["Location"].default_value = (0, -.1, 0); L.new(x.outputs["Object"], mp.inputs[0]); L.new(mp.outputs[0], g.inputs[0]); s2 = N.new("ShaderNodeMath"); s2.operation = "MULTIPLY"; L.new(s.outputs[0], s2.inputs[0]); L.new(g.outputs[1], s2.inputs[1]); s3 = N.new("ShaderNodeMath"); s3.operation = "MULTIPLY"; s3.inputs[1].default_value = 5.0; L.new(s2.outputs[0], s3.inputs[0]); L.new(s3.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (.10, .55, 1, 1)
    def gerak(t):
        for i, z in enumerate(B): z.inputs["W"].default_value = t * (1.0 + .25 * i) + i * 3
    return gerak
def kabut(d=.0042):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 6, 14)); o = bpy.context.object; o.scale = (110, 90, 33.2); m = mt.new("kabut"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); v = N.new("ShaderNodeVolumePrincipled"); v.inputs["Color"].default_value = (.6, .8, 1, 1); v.inputs["Anisotropy"].default_value = .45; z = N.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 3; r = N.new("ShaderNodeMapRange"); r.inputs[1].default_value = .35; r.inputs[2].default_value = .7; r.inputs[3].default_value = d * .3; r.inputs[4].default_value = d * 1.6; x = N.new("ShaderNodeTexCoord"); L.new(x.outputs["Object"], z.inputs[0]); L.new(z.outputs[0], r.inputs[0]); L.new(r.outputs[0], v.inputs["Density"]); u = N.new("ShaderNodeOutputMaterial"); L.new(v.outputs[0], u.inputs["Volume"]); o.data.materials.append(m); S.cycles.volume_bounces = 0
    for x_, e, c in ((-14, 42000, (.45, .75, 1)), (15, 30000, (.55, .8, 1))):
        l = bpy.data.lights.new("sorot", "SPOT"); l.energy = e; l.color = c; l.spot_size = .34; l.spot_blend = .6; l.shadow_soft_size = .4; q = O.new("sorot", l); q.location = (x_, 34, 29); q.rotation_euler = (Vector((x_ * -.25, 2, 0)) - q.location).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(q)
TEN, FOK, LEL = (Vector(WARNA[k]) for k in ("tenang", "fokus", "lelah"))
if KLIP == "nyala":                       # gelap, garis cahaya menyapu, logo menyala
    N = 132; riak = air(); kabut(); L0 = [(l, l.energy) for l in bpy.data.lights]
    def langkah(t):
        b = hal(t, .10, .55); strip(t * 4.2, TEN, b * .9985 if b < 1 else 1); logo(hal(t, .30, .52)); riak(t * 1.5)
        for l, e in L0: l.energy = e * (.10 + .90 * hal(t, .12, .72))
        a = lerp(-.10, -.50, hal(t)); r = lerp(29, 38, hal(t)); lihat((r * math.sin(a), 1 - r * math.cos(a), lerp(3.2, 9.5, hal(t))), (0, lerp(-2, 3, hal(t)), lerp(1.4, .3, t)), 62, 2.8, (0, -3, 1.5))
elif KLIP == "denyut":                    # gagang kanan: biru tenang menjadi amber lelah
    N = 156; riak = air(); fase = [0]
    def langkah(t):
        k = hal(t, .42, .62); s = t * 6.5; f = 68 / 60 * min(s, 3.2) + 93 / 60 * max(0, s - 3.2); strip(f, TEN.lerp(LEL, k)); riak(t * 1.6); a = lerp(-1.25, -.82, hal(t)); r = lerp(33, 37, t); lihat((r * math.sin(a), 3 - r * math.cos(a), lerp(5.5, 8, t)), (-1.5, 4.2, .4), 66, 2.8, (-7.5, 3, 1.2))
elif KLIP == "daya":                      # gagang kiri: baterai terisi
    N = 72
    def langkah(t): strip(t * 3.4, TEN, 1, 1, lerp(.12, .92, hal(t, .1, .85))); a = lerp(1.18, 1.02, t); r = 33; lihat((r * math.sin(a), 4 - r * math.cos(a), 5.5), (1.8, 5.6, .5), 78, 2.8, (8, 6, 1.4))
elif KLIP == "teman":                     # teman bicara muncul sebagai lingkar cahaya di atas kacamata
    N = 192; riak = air(); amp = json.load(open(arg[-1])) if arg[-1].endswith("json") else None; pus = Vector((0, .5, 8.9)); CU = []; kabut(.004)
    for i in range(4):
        c = bpy.data.curves.new("lingkar", "CURVE"); c.dimensions = "3D"; c.bevel_depth = .055 - i * .009; s = c.splines.new("POLY"); s.points.add(159); s.use_cyclic_u = True; m = mt.new("lingkar"); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new("ShaderNodeEmission"); e.inputs[0].default_value = (*(TEN.lerp(P_, .15) if i % 2 == 0 else TEN), 1); u = n.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(e.outputs[0], u.inputs[0]); c.materials.append(m); o = O.new("lingkar", c); S.collection.objects.link(o); CU.append((s, e, i))
    l = bpy.data.lights.new("lingkar", "POINT"); l.color = (.35, .72, 1); l.shadow_soft_size = 2.4; q = O.new("lingkar", l); q.location = pus; S.collection.objects.link(q)
    def langkah(t):
        i = round(t * (N - 1)); h = (amp[min(i, len(amp) - 1)] if amp else .5 + .5 * math.sin(t * 30)); b = hal(t, 0, .14); w = t * 8
        for s, e, k in CU:
            for j, p in enumerate(s.points): a = j / 160 * tau; r = b * (2.9 + k * .34 * (.4 + h) + (.10 + .55 * h) * math.sin(a * 3 + w * 2.1 + k) + .42 * h * math.sin(a * 5 - w * 3.2 + k * 2) + .12 * math.sin(a * 2 - w)); p.co = (pus.x + r * math.cos(a), pus.y + .5 * math.sin(a * 2 + w + k), pus.z + r * math.sin(a), 1)
            e.inputs[1].default_value = b * (5.5 - k * 1.1) * (.7 + h)
        l.energy = b * (1400 + 4200 * h); strip(t * 8, TEN, 1, .8); riak(t * 2); a = lerp(-.30, .16, hal(t)); r = 46; lihat((r * math.sin(a), 2 - r * math.cos(a), lerp(8.0, 7.0, t)), (0, 2, 5.1), 47, 4, (0, -2, 5))
elif KLIP == "urai":                      # bagian dalam
    N = 84; src = open(HERE + "/urai.py", encoding="utf8").read(); ns = {}; exec(re.search(r"^def geser\(.*?(?=^G = )", src, re.S | re.M)[0], ns); B_ = []
    for o in list(O):
        if o.type not in ("MESH", "CURVE") or o.name in ("Plane",): continue
        w = [o.matrix_world @ Vector(c) for c in o.bound_box]; c = sum(w, Vector()) / 8; n = o.name
        g = ns["geser"]("badan gagang", c.x) if n.startswith(("led gagang", "badan logo")) or (n.startswith("led logo") and abs(c.x) > 6) else (0, 0, 0) if n.startswith("led") else None if n.startswith("kabel") else ns["geser"](n, c.x); B_.append((o, None if g is None else Vector(g), o.matrix_world.copy()))
    O["Plane"].location.z -= 5
    def langkah(t):
        k = hal(t, .04, .80); strip(t * 4, TEN)
        for o, g, m in B_:
            if g is None: o.hide_render = k > .02; continue
            q = m.copy(); q.translation = m.translation + g * k; o.matrix_world = q
        a = math.radians(lerp(-32, -14, hal(t))); r = lerp(50, 66, k); lihat((r * math.sin(a), 3 - r * math.cos(a), lerp(12, 19, k)), (0, 3.2, .4 + .9 * k), 74, 8)
elif KLIP == "tutup":                     # penutup di atas air, ruang kosong di atas untuk teks
    N = 132; riak = air(); kabut()
    def langkah(t): strip(t * 5.4, TEN); riak(t * 1.6); r = lerp(45, 41, hal(t)); lihat((0, -r, lerp(3.9, 4.6, t)), (0, 0, 4.2), 60, 4, (0, -4, 1.5))
for o in O:
    if o.type == "LIGHT": o.visible_camera = False; o.visible_glossy = o.name.split(".")[0] not in ("hangat", "sorot", "lingkar")
S.cycles.device = "GPU"; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoising_use_gpu = True; S.cycles.adaptive_threshold = .03; S.cycles.max_bounces = 6; S.cycles.transparent_max_bounces = 14; S.render.use_persistent_data = True; S.render.film_transparent = False
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W_, H_, 100; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGB"; os.makedirs(DIR, exist_ok=True)
N = int(os.environ.get("N", N)); URUT = (list(range(0, N, 2)) + (list(range(1, N, 2)) if os.environ["GENAP"] != "saja" else [])) if os.environ.get("GENAP") else range(N)   # genap dulu, jadi pratinjau cepat tersedia
for i in PILIH if PILIH is not None else URUT:
    if PILIH is None and os.path.exists(f"{DIR}/{i:04d}.png"): continue
    langkah(i / (N - 1)); S.render.filepath = f"{DIR}/{i:04d}.png"; bpy.ops.render.render(write_still=True)
