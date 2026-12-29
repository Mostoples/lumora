# Finalisasi H2: satu layar di mata kanan, baterai + USB-C di gagang kiri, logo di gagang. Studio putih.
# blender -b 3d/konsep/H.blend -P 3d/final.py -- <folder_output> [hero samping isi alfa]
import bpy, sys, math, re
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]; import os; OUT = os.path.abspath(a[0]); WHICH = a[1:] or ["hero", "samping", "isi", "alfa"]
S = bpy.context.scene; O = bpy.data.objects; mt = bpy.data.materials
for o in list(O):                                      # layar hanya di mata kanan pemakai (x < 0)
    n = o.name.split(".")[0]
    if n in ("oled", "pcb", "combiner", "cermin", "papan layar", "kabel dalam") or (n == "badan pipi"):
        xs = [(o.matrix_world @ Vector(c)).x for c in o.bound_box]
        if sum(xs) > 0: bpy.data.objects.remove(o)
def flat(name, col, em=0):
    m = mt.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (*col, 1); b["Roughness"].default_value = .35
    if em: b["Emission Color"].default_value = (*col, 1); b["Emission Strength"].default_value = em
    return m
for n, c in (("battery", (.35, .42, .46)), ("cable", (.75, .42, .18)), ("pcb", (.012, .016, .02))):   # material tak terpakai hilang saat .blend disimpan
    if n not in mt: flat(n, c)
def box(name, at, size, m, bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; o.data.materials.append(m); return o
box("baterai", (7.62, 3.2, 1.2), (.55, 4.0, 1.9), mt["battery"], .1)          # LiPo tipis, sekitar 40 x 19 x 5,5 mm
box("badan usb-c", (7.66, 3.4, -.2), (.34, .95, .06), mt["pcb"], .02)
def cable(pts):
    c = bpy.data.curves.new("kabel dalam", "CURVE"); c.dimensions = "3D"; c.bevel_depth = .05; s = c.splines.new("NURBS"); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    c.materials.append(mt["cable"]); o = O.new("kabel dalam", c); bpy.context.collection.objects.link(o)
cable([(7.6, 1.4, 1.5), (7.2, .3, 1.75), (5.4, -.4, 1.85), (2.5, -.6, 1.9), (-1.6, -.8, 1.92)])
# logo A menggantikan titik indikator di gagang kanan, dan ada juga di gagang kiri
for o in [o for o in O if o.name.startswith("badan titik")]: O.remove(o)
for n, c, r in (("olive", (.80, .82, .84), .32), ("graphite", (.30, .33, .36), .4), ("gloss", (.55, .58, .61), .25)):   # badan putih, aksen abu
    b = mt[n].node_tree.nodes["Principled BSDF"].inputs
    for q in ("Base Color", "Roughness"):
        for l in list(b[q].links): mt[n].node_tree.links.remove(l)
    b["Base Color"].default_value = (*c, 1); b["Roughness"].default_value = r; b["Metallic"].default_value = 0; b["Coat Weight"].default_value = .3
TINTA = flat("logo putih", (.012, .035, .055)); L = [([(24, 10), (38, 10), (38, 58), (52, 58), (38, 72), (24, 58)], TINTA), ([(56, 58), (88, 58), (88, 72), (42, 72)], flat("logo cahaya", (1, .30, .04), .5)), ([(12.5, 57.5), (38.5, 83.5), (34, 88), (8, 62)], flat("logo es", (.06, .38, .66)))]
FT = bpy.data.fonts.load(re.sub(r"[^/\\]*$", "", __file__) + "tekstur/familjen.ttf"); dg = bpy.context.evaluated_depsgraph_get()
def bentuk_teks(h):
    c = bpy.data.curves.new("t", "FONT"); c.body = "LUMORA"; c.font = FT; c.size = h; c.space_character = 1.04; c.resolution_u = 4; o = O.new("t", c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); O.remove(o); v = [(q.co.x, q.co.y) for q in me.vertices]; return v, [tuple(q.vertices) for q in me.polygons]
def tempel(v, f, m, titik, arah, tebal=.03):
    """Tempelkan bentuk datar (u, v) ke permukaan badan dengan menembakkan sinar."""
    W = [titik(*q) for q in v]; H = []
    for w in W:
        d = Vector(arah); ok, loc, *_ = S.ray_cast(dg, w - d * 12, d, distance=24); H.append(loc - d * .012 if ok else None)
    ada = [h for h in H if h is not None]; assert ada, "teks tidak mengenai badan"
    k = 1 if arah[1] else 0; t = sorted(h[k] for h in ada)[len(ada) // 2]
    for i, w in enumerate(W):
        if H[i] is None or abs(H[i][k] - t) > .35: H[i] = Vector([t if q == k else w[q] for q in range(3)])
    me = bpy.data.meshes.new("badan logo"); me.from_pydata(H, [], f); me.materials.append(m); o = O.new("badan logo", me); bpy.context.collection.objects.link(o); q = o.modifiers.new("s", "SOLIDIFY"); q.thickness = tebal; q.offset = 0
def merek(titik, arah, tinggi, jarak):
    k = tinggi / 78 * 1.35
    for poly, m in L: tempel([((x - 8) * k, (66 - y) * k) for x, y in poly], [tuple(range(len(poly)))], m, titik, arah)
    v, f = bentuk_teks(tinggi / .70); tempel([(x + 88 * k - 8 * k + jarak, y - .06 * tinggi) for x, y in v], f, TINTA, titik, arah)
merek(lambda u, w: Vector((-1.62 + u, 0, 1.72 + w)), (0, 1, 0), .40, .16)            # depan, di atas jembatan
merek(lambda u, w: Vector((0, 6.45 - u, 1.06 + w)), (1, 0, 0), .62, .25)               # gagang kanan
merek(lambda u, w: Vector((0, 1.5 + u, 1.06 + w)), (-1, 0, 0), .62, .25)              # gagang kiri
# studio putih
p = O["Plane"]; w = flat("putih", (.64, .70, .75)); w.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .22; p.data.materials[0] = w
r = [n for n in S.world.node_tree.nodes if n.type == "VALTORGB"][0].color_ramp
for e, c in zip(r.elements, ((.66, .72, .77, 1),) * 3): e.color = c
for o in O:
    if o.type == "LIGHT": o.data.energy *= .62; o.data.color = (.95, .98, 1)
if __name__ == "__main__":
    CAM = dict(hero=((-15, -33, 13), (.2, 3.6, -.2), 66, (2400, 1500)), samping=((-44, -9, 5), (0, 5.6, -.1), 74, (2000, 1100)), isi=((-20, -31, 17), (0, 5.2, -.2), 62, (2000, 1250)), alfa=((-15, -33, 13), (.2, 3.6, -.2), 66, (2000, 1250)))
    S.cycles.samples = 160; S.cycles.denoising_use_gpu = True
    for v in WHICH:
        at, to, mm, res = CAM[v]; C = bpy.data.cameras.new(v); C.lens = mm; o = O.new(v, C); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
        S.camera = o; S.render.resolution_x, S.render.resolution_y = res; S.render.filepath = f"{OUT}/h2-{v}.png"
        for q in O: 
            if q.name.startswith("badan"): q.hide_render = v == "isi"
        S.render.film_transparent = v == "alfa"; p.hide_render = v == "alfa"; S.render.image_settings.color_mode = "RGBA" if v == "alfa" else "RGB"
        bpy.ops.render.render(write_still=True)
    p.hide_render = False; S.render.film_transparent = False
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/h2-final.blend")
