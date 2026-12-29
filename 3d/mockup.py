# Mockup: kacamata H2 dan dua HP dengan layar aplikasi. blender -b 3d/final/h2-final.blend -P 3d/mockup.py -- layar1.png layar2.png keluaran.png
import bpy, sys, math
from mathutils import Vector, Euler, Matrix
A, B, OUT = sys.argv[sys.argv.index("--") + 1:]; S = bpy.context.scene; W, H, R = 7.1, 15.37, 1.05
def mat(n, c, r, m=0):
    x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (*c, 1); b["Roughness"].default_value = r; b["Metallic"].default_value = m; return x
body, bez = mat("hp", (.62, .67, .70), .25, .9), mat("bezel", (.01, .012, .014), .15)
def rr(w, h, r, n=14): return [(sx * (w / 2 - r) + r * math.cos(a), sz * (h / 2 - r) + r * math.sin(a)) for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in [math.pi / 2 * (q + k / n) for k in range(n + 1)]]
def slab(w, h, r, y0, y1, m, M, img=None):
    q = rr(w, h, r); n = len(q); v = [(x, y0, z) for x, z in q] + [(x, y1, z) for x, z in q]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new("hp"); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new("hp", me); o.matrix_world = M; bpy.context.collection.objects.link(o)
    if img:
        uv = me.uv_layers.new(); 
        for l in me.loops: c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x / w + .5, c.z / h + .5)
    else: b = o.modifiers.new("b", "BEVEL"); b.width = .1; b.segments = 3; b.limit_method = "ANGLE"
def phone(img, M):
    m = bpy.data.materials.new("layar"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img); p = N["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0, 0, 0, 1); p.inputs["Roughness"].default_value = .5; p.inputs["Specular IOR Level"].default_value = .1; g = N.new("ShaderNodeGamma"); g.inputs[1].default_value = 2.0; L.new(t.outputs[0], g.inputs[0]); L.new(g.outputs[0], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = 1.05
    slab(W + .36, H + .36, R + .15, -.38, .38, body, M); slab(W + .2, H + .2, R + .08, -.40, -.3, bez, M); slab(W, H, R, -.415, -.35, m, M, True)
fl = bpy.data.objects["Plane"].location.z
def pose(x, y, rz, lean): return Matrix.Translation((x, y, fl + (H + .36) / 2 * math.cos(lean) + .02)) @ Euler((-lean, 0, rz)).to_matrix().to_4x4()
phone(A, pose(14.5, 3.5, math.radians(-20), .10)); phone(B, pose(23.2, 3.2, math.radians(-26), .10))
C = bpy.data.cameras.new("m"); C.lens = 58; o = bpy.data.objects.new("m", C); o.location = (-14, -56, 13); o.rotation_euler = (Vector((8.6, 3, 3.4)) - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
S.camera = o; S.view_settings.exposure = .5; S.render.resolution_x, S.render.resolution_y = 2400, 1350; S.render.filepath = OUT; S.cycles.samples = 200; bpy.ops.render.render(write_still=True)
