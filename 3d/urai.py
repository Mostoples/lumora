# Kacamata H2 terurai untuk animasi gulir di web, plus posisi label (JSON).
# blender -b 3d/final/h2-final.blend -P 3d/urai.py -- folder lebar tinggi sampel [frame,...]
import bpy, sys, math, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as wtc
a = sys.argv[sys.argv.index("--") + 1:]; DIR = os.path.abspath(a[0]); S = bpy.context.scene; O = bpy.data.objects; S.render.resolution_x, S.render.resolution_y, S.cycles.samples = map(int, a[1:4]); N = 40; PILIH = [int(x) for x in a[4].split(",")] if len(a) > 4 else range(N)
for o in list(O):
    if o.type in ("LIGHT", "CAMERA") or o.name == "Plane": O.remove(o)
# arah urai (cm) tiap kelompok; x < 0 = sisi kanan pemakai
def geser(n, x):
    s = -1 if x < 0 else 1
    if n.startswith(("badan rusuk", "badan sirip", "badan sekrup")): return (0, 1.0, 5.6)
    if n.startswith("badan gagang"): return (s * 4.6, 3.5, 0)
    if n.startswith("badan jembatan") or n.startswith("badan jendela"): return (0, -2.6, -1.2)
    if n.startswith(("kaca", )): return (s * .9, -5.4, -1.7)
    if n in ("oled", "pcb"): return (0, .4, 3.0 if n == "pcb" else 1.9)
    if n == "combiner" or n == "cermin" or n.startswith("badan pipi"): return (0, -1.6 if n == "cermin" else 0, -1.3)
    if n.startswith("baterai") or n == "badan usb-c": return (7.6, 1.0, 2.2)
    if n.startswith("papan layar"): return (-7.6, 1.0, 2.2)
    if n.startswith("sensor denyut"): return (-1.9, 3.2, -.6)
    if n.startswith("Sphere"): return (0, 2.6, -2.2)
    return (0, 0, 0)
G = []
for o in O:
    if o.type not in ("MESH", "CURVE"): continue
    if o.name.startswith("kabel"): G.append((o, None, o.matrix_world.copy())); continue
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]; c = sum(w, Vector()) / 8; g = geser(o.name, c.x)
    if o.name.startswith("badan logo"): g = geser("badan gagang", c.x) if abs(c.x) > 6 else (0, 0, 0)
    G.append((o, Vector(g), o.matrix_world.copy()))
S.world.node_tree.nodes.clear(); n = S.world.node_tree.nodes.new("ShaderNodeBackground"); n.inputs[0].default_value = (.020, .036, .052, 1); n.inputs[1].default_value = 1; S.world.node_tree.links.new(n.outputs[0], S.world.node_tree.nodes.new("ShaderNodeOutputWorld").inputs[0])
def area(at, to, e, sz, col):
    l = bpy.data.lights.new("a", "AREA"); l.energy = e; l.shape = "RECTANGLE"; l.size, l.size_y = sz; l.color = col; o = O.new("a", l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; bpy.context.collection.objects.link(o)
area((-26, -26, 34), (0, 2, 0), 15000, (26, 12), (.86, .94, 1)); area((34, 8, 14), (0, 3, 0), 11000, (8, 26), (.45, .74, 1)); area((-34, 20, 6), (0, 3, 0), 8000, (6, 24), (1, .62, .34)); area((0, -34, -10), (0, 0, 0), 2600, (30, 8), (.7, .85, 1))
S.view_settings.look = "None"; S.view_settings.view_transform = "ACES 1.3"; S.view_settings.exposure = .1; S.cycles.denoising_use_gpu = True; S.cycles.denoising_prefilter = "FAST"; S.cycles.max_bounces = 8; S.render.film_transparent = True; S.render.image_settings.color_mode = "RGBA"; S.cycles.adaptive_threshold = .02
C = O.new("k", bpy.data.cameras.new("k")); bpy.context.collection.objects.link(C); S.camera = C; C.data.lens = 80
LABEL = dict(badan="badan rusuk depan", layar="oled", cermin="cermin", lensa="kaca.001", denyut="sensor denyut", baterai="baterai", depan="badan jembatan")
hal = lambda x: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, x))); J = []
os.makedirs(DIR, exist_ok=True); S.render.use_persistent_data = True
for i in PILIH:
    t = i / (N - 1); k = hal(t / .92); an = math.radians(-24 + 14 * hal(t)); r = 62 + 14 * k; to = Vector((0, 3.2, .4 + .9 * k)); C.location = to + Vector((r * math.sin(an), -r * math.cos(an), 15 + 6 * k)); C.rotation_euler = (to - C.location).to_track_quat("-Z", "Y").to_euler()
    for o, g, m in G:
        if g is None: o.hide_render = k > .02; continue
        q = m.copy(); q.translation = m.translation + g * k; o.matrix_world = q
    bpy.context.view_layer.update(); L = {}
    for n, ob in LABEL.items(): o = O[ob]; c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8; c = c + Vector((3.4, -1.6, 0)) if n == "badan" else c; p = wtc(S, C, c); L[n] = [round(p.x, 4), round(1 - p.y, 4)]
    J.append(L); S.render.filepath = f"{DIR}/{i:04d}.png"; bpy.ops.render.render(write_still=True)
json.dump(J, open(DIR + "/label.json", "w"))
