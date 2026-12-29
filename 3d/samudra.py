# Adegan utama LUMORA: H2 sebagai monumen di atas laut berkabut saat fajar, sesudah hujan.
# blender -b 3d/final/h2-final.blend -P 3d/samudra.py -- keluaran.png [lebar tinggi sampel]
import bpy, sys, math, random
from mathutils import Vector, noise
random.seed(11); S = bpy.context.scene; O = bpy.data.objects; SEA = -7.2
for o in list(O):
    if o.type in ("LIGHT", "CAMERA") or o.name == "Plane": O.remove(o)
DAWN, COOL, SUN = (1.0, .66, .40), (.30, .42, .54), Vector((-.62, .76, .13)).normalized()

def langit(nt, vec):
    """Warna kabut dan langit menurut arah pandang; dipakai bersama supaya cakrawala menyatu."""
    N, L = nt.nodes, nt.links
    d = N.new("ShaderNodeVectorMath"); d.operation = "DOT_PRODUCT"; d.inputs[1].default_value = SUN; L.new(vec, d.inputs[0])
    r = N.new("ShaderNodeValToRGB"); L.new(d.outputs["Value"], r.inputs[0]); e = r.color_ramp.elements
    e[0].position = .0; e[0].color = (.13, .23, .33, 1); e[1].position = 1; e[1].color = (3.2, 2.0, 1.15, 1)
    for p, c in ((.42, (.27, .37, .46, 1)), (.76, (.74, .58, .47, 1)), (.94, (1.25, .80, .50, 1))): q = e.new(p); q.color = c
    return r.outputs[0]

# langit dengan awan tipis
W = S.world; nt = W.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links
tc = N.new("ShaderNodeTexCoord"); base = langit(nt, tc.outputs["Generated"]); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sx.inputs[0])
mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.3, 1.3, 7); L.new(tc.outputs["Generated"], mp.inputs[0])
nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.1; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = .58; nz.inputs["Distortion"].default_value = .5; L.new(mp.outputs[0], nz.inputs[0])
cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = .42; cr.color_ramp.elements[1].position = .72; L.new(nz.outputs[0], cr.inputs[0])
hi = N.new("ShaderNodeMapRange"); hi.inputs[1].default_value = .03; hi.inputs[2].default_value = .42; L.new(sx.outputs[2], hi.inputs[0])
up = N.new("ShaderNodeMix"); up.data_type = "RGBA"; up.inputs[7].default_value = (.13, .23, .35, 1); L.new(hi.outputs[0], up.inputs[0]); L.new(base, up.inputs[6])
am = N.new("ShaderNodeMath"); am.operation = "MULTIPLY"; L.new(cr.outputs[0], am.inputs[0]); L.new(hi.outputs[0], am.inputs[1])
cl = N.new("ShaderNodeMix"); cl.data_type = "RGBA"; cl.inputs[7].default_value = (.80, .74, .70, 1); L.new(am.outputs[0], cl.inputs[0]); L.new(up.outputs[2], cl.inputs[6])
bg = N.new("ShaderNodeBackground"); bg.inputs[1].default_value = 1.0; L.new(cl.outputs[2], bg.inputs[0]); out = N.new("ShaderNodeOutputWorld"); L.new(bg.outputs[0], out.inputs[0])

def kabut(m, k=.0052):
    """Kabut udara: material dicampur warna langit menurut jarak kamera (tanpa volume, jadi render cepat)."""
    nt = m.node_tree; N, L = nt.nodes, nt.links; out = next(n for n in N if n.type == "OUTPUT_MATERIAL"); src = out.inputs[0].links[0].from_socket
    cam, geo, neg = N.new("ShaderNodeCameraData"), N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeVectorMath"); neg.operation = "SCALE"; neg.inputs["Scale"].default_value = -1; L.new(geo.outputs["Incoming"], neg.inputs[0])
    f = N.new("ShaderNodeMath"); f.operation = "MULTIPLY"; f.inputs[1].default_value = -k; L.new(cam.outputs["View Distance"], f.inputs[0]); ex = N.new("ShaderNodeMath"); ex.operation = "EXPONENT"; L.new(f.outputs[0], ex.inputs[0])
    lp = N.new("ShaderNodeLightPath"); inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1; L.new(ex.outputs[0], inv.inputs[1]); g = N.new("ShaderNodeMath"); g.operation = "MULTIPLY"; L.new(inv.outputs[0], g.inputs[0]); L.new(lp.outputs["Is Camera Ray"], g.inputs[1])
    em = N.new("ShaderNodeEmission"); L.new(langit(nt, neg.outputs[0]), em.inputs[0]); mx = N.new("ShaderNodeMixShader"); L.new(g.outputs[0], mx.inputs[0]); L.new(src, mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])

def mat(n, c, r=.5):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (*c, 1); b["Roughness"].default_value = r; return m
# laut
sea = mat("laut", (.012, .040, .055), .06); N, L = sea.node_tree.nodes, sea.node_tree.links; tc = N.new("ShaderNodeTexCoord"); last = None
WAVE = []
for sc, st, sq in ((.035, 1.0, 2.2), (.16, .42, 1.8), (.7, .13, 1.4)):
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (sc, sc * sq, sc); L.new(tc.outputs["Object"], mp.inputs[0]); z = N.new("ShaderNodeTexNoise"); z.noise_dimensions = "4D"; z.inputs["Scale"].default_value = 1; z.inputs["Detail"].default_value = 4; L.new(mp.outputs[0], z.inputs["Vector"]); WAVE.append(z)
    b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = st; b.inputs["Distance"].default_value = .55 / sc * .10; L.new(z.outputs[0], b.inputs["Height"])
    if last: L.new(last.outputs[0], b.inputs["Normal"])
    last = b
L.new(last.outputs[0], N["Principled BSDF"].inputs["Normal"])
bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 0, SEA)); O[bpy.context.object.name].name = "laut"; bpy.context.object.data.materials.append(sea)
# batu basah: genangan licin di antara permukaan kasar
st = mat("batu", (.15, .14, .13)); N, L = st.node_tree.nodes, st.node_tree.links; tc = N.new("ShaderNodeTexCoord"); P = N["Principled BSDF"]
a, b, c = (N.new("ShaderNodeTexNoise") for _ in range(3)); a.inputs["Scale"].default_value = .11; a.inputs["Detail"].default_value = 5; b.inputs["Scale"].default_value = 3.2; b.inputs["Detail"].default_value = 12; b.inputs["Roughness"].default_value = .7; c.inputs["Scale"].default_value = 1.1; c.inputs["Detail"].default_value = 8
geo = N.new("ShaderNodeNewGeometry")
for n in (a, b, c): L.new(geo.outputs["Position"], n.inputs["Vector"])
r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .46; r.color_ramp.elements[0].color = (.05, .05, .05, 1); r.color_ramp.elements[1].position = .60; r.color_ramp.elements[1].color = (.52, .52, .52, 1); L.new(a.outputs[0], r.inputs[0]); L.new(r.outputs[0], P.inputs["Roughness"])
co = N.new("ShaderNodeValToRGB"); co.color_ramp.elements[0].position = .3; co.color_ramp.elements[0].color = (.045, .043, .042, 1); co.color_ramp.elements[1].position = .75; co.color_ramp.elements[1].color = (.24, .215, .19, 1); L.new(c.outputs[0], co.inputs[0])
dk = N.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; dk.inputs[0].default_value = .7; L.new(co.outputs[0], dk.inputs[6]); L.new(r.outputs[0], dk.inputs[7]); L.new(co.outputs[0], P.inputs["Base Color"])
bm = N.new("ShaderNodeBump"); bm.inputs["Distance"].default_value = .22; L.new(b.outputs[0], bm.inputs["Height"]); L.new(r.outputs[0], bm.inputs["Strength"]); L.new(bm.outputs[0], P.inputs["Normal"])
FL = -2.62
def slab(x, y, z, w, d, h, rz=0, bev=.12):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z - h / 2), rotation=(random.uniform(-.004, .004), random.uniform(-.004, .004), rz)); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False); q = o.modifiers.new("b", "BEVEL"); q.width = bev; q.segments = 3; o.data.materials.append(st); return o
for i in range(5):                                     # landasan monumen dari ubin besar di atas alas yang lebih sempit
    for j in range(4): slab(-15.2 + i * 7.6, -7.4 + j * 7.4, FL + random.uniform(-.03, .02), 7.5, 7.3, 1.1)
slab(0, 3.6, FL - 1.05, 35, 26, .9); slab(0, 3.6, FL - 1.9, 29, 21, 5)
for k in range(9): slab(-4 - k * .9 + random.uniform(-.4, .4), -17.5 - k * 6.4, SEA + 2.4 + random.uniform(-.12, .12) - .0 * k, 9.6 + random.uniform(-.6, .6), 5.3, 2.2, random.uniform(-.03, .03))   # batu pijakan di atas air
slab(-4, -13.4, SEA + 3.5, 8, 2.2, 4)
for k in range(26):                                    # karang
    a1 = random.uniform(0, 6.283); R = random.uniform(20, 30); x, y = R * math.cos(a1) * 1.05, 3.6 + R * math.sin(a1) * .8
    if y < -8 and abs(x + 5) < 9: continue
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=random.uniform(1.0, 2.9), location=(x, y, SEA - .2)); o = bpy.context.object; o.scale = (1.3, 1, .7); s0 = random.random() * 99
    for v in o.data.vertices: v.co *= 1 + .55 * noise.noise(v.co * .7 + Vector((s0, 0, 0))) + .16 * noise.noise(v.co * 2.6 + Vector((0, s0, 0)))
    o.data.materials.append(st)
jauh = mat("jauh", (.05, .06, .07), .7)
for x, y, w, h in ((-95, 420, 16, 60), (-70, 440, 12, 96), (-50, 430, 14, 74), (150, 520, 18, 84), (176, 540, 22, 58)):   # siluet jauh: lempeng kaca tegak
    q = slab(x, y, SEA + h, w, 9, h + 4, .3, .4); q.data.materials[0] = jauh
# cahaya: matahari rendah di kiri belakang, isian langit, cahaya layar di balik kaca kanan
L0 = bpy.data.lights.new("matahari", "SUN"); L0.energy = 5.2; L0.angle = .03; L0.color = (1, .70, .44); o = O.new("matahari", L0); o.rotation_euler = (-SUN).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
def area(n, at, to, e, size, col):
    l = bpy.data.lights.new(n, "AREA"); l.energy = e; l.size = size; l.color = col; o = O.new(n, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; o.visible_glossy = False; bpy.context.collection.objects.link(o); return o
p = bpy.data.lights.new("layar", "POINT"); p.energy = 260; p.color = (1, .56, .22); p.shadow_soft_size = .5; q = O.new("layar", p); q.location = (-3.3, -1.9, -.2); q.visible_camera = False; q.visible_transmission = False; bpy.context.collection.objects.link(q)
area("isian", (26, -40, 26), (0, 0, 0), 4200, 26, (.62, .80, 1)); area("tepi", (-30, 22, 16), (0, 3, 0), 9000, 10, (1, .72, .46))
for m in bpy.data.materials:
    if m.node_tree and m.users and any(n.type == "OUTPUT_MATERIAL" and n.inputs[0].links for n in m.node_tree.nodes): kabut(m, .0024 if m.name != "laut" else .0062)
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - High Contrast"; S.view_settings.exposure = .12; S.render.film_transparent = False
def kamera(at, to, mm, n="kam"):
    C = O.get(n) or O.new(n, bpy.data.cameras.new(n)); 
    if n not in bpy.context.collection.objects: bpy.context.collection.objects.link(C)
    C.data.lens = mm; C.data.clip_end = 5000; C.location = at; C.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); S.camera = C; return C
WEB = ((-13.5, -41, -.9), (-5.6, 0, 2.3), 34)
HP = ((-9.5, -46, .2), (-1.4, 0, 1.6), 37)
def peta(out, w, h):
    """Peta kedalaman (merah), air (hijau), langit (biru) lewat raycast, untuk paralaks di web."""
    import numpy as np
    C = S.camera; dg = bpy.context.evaluated_depsgraph_get(); M = C.matrix_world; fr = [M @ v for v in C.data.view_frame(scene=S)]; o0 = M.translation; tr, br, bl, tl = fr; A = np.zeros((h, w, 4), "f"); A[..., 3] = 1
    for y in range(h):
        for x in range(w):
            u, v = (x + .5) / w, (y + .5) / h; p = bl.lerp(br, u).lerp(tl.lerp(tr, u), v); ok, loc, _, _, ob, _ = S.ray_cast(dg, o0, (p - o0).normalized())
            if ok: A[y, x, 0] = min(1, 14 / (loc - o0).length); A[y, x, 1] = ob.name == "laut"
            else: A[y, x, 2] = 1
    im = bpy.data.images.new("peta", w, h); im.colorspace_settings.name = "Non-Color"; im.pixels = A.ravel(); im.filepath_raw = out; im.file_format = "PNG"; im.save()
if __name__ == "__main__" and "--" in sys.argv:
    a = sys.argv[sys.argv.index("--") + 1:]; kamera(*(HP if "hp" in a else WEB)); S.render.resolution_x = int(a[1]); S.render.resolution_y = int(a[2])
    S.cycles.samples = int(a[3]); S.render.filepath = a[0]
    if "hp" in a: S.camera.data.sensor_fit = "VERTICAL"; S.camera.data.sensor_height = 36
    bpy.ops.render.render(write_still=True)
    if "peta" in a: bpy.context.view_layer.update(); peta(a[0].replace(".png", "-peta.png"), S.render.resolution_x // 4, S.render.resolution_y // 4)
