# Ruang belajar putih dari sudut pandang pemakai, untuk pratinjau HUD. blender -b --factory-startup -P 3d/ruang.py -- keluaran.png
import bpy, sys, math, random
from mathutils import Vector
random.seed(3); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = "CYCLES"
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices()
for d in p.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = 200; S.cycles.use_denoising = True; S.view_settings.view_transform = "AgX"
def mat(n, c, r=.5, t=0, e=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"].inputs; b["Base Color"].default_value = (*c, 1); b["Roughness"].default_value = r; b["Transmission Weight"].default_value = t
    if e: b["Emission Color"].default_value = (*c, 1); b["Emission Strength"].default_value = e
    return m
def box(at, s, m, rot=0, bev=.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, rot)); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False); b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; o.data.materials.append(m); return o
wall, desk, ink, sky, paper, leaf = mat("w", (.62, .67, .70)), mat("d", (.60, .56, .50), .35), mat("i", (.05, .09, .12), .4), mat("s", (.74, .84, .90), 1, 0, 3.2), mat("p", (.85, .85, .82), .8), mat("l", (.10, .24, .16), .5)
box((0, 0, -.03), (2.6, 1.1, .06), desk); box((0, 2.2, .3), (8, .1, .9), wall); box((-3.2, 2.2, 1.2), (3, .1, 4), wall); box((3.4, 2.2, 1.2), (3, .1, 4), wall); box((0, 2.2, 2.7), (8, .1, .8), wall); box((0, 5, 1.5), (9, .05, 5), sky)
for x in (-1.7, -.57, .57, 1.9): box((x, 2.2, 1.5), (.05, .09, 1.7), wall)
for s in (-1, 1): box((s * .155, -.12, .012), (.30, .42, .024), paper, s * .02)
for s in (-1, 1):
    for k in range(9): box((s * .155, .03 - k * .035, .0255), (.22 - .05 * (k % 3 == 2), .006, .001), ink, s * .02, 0)
for k, c in enumerate(((.10, .22, .30), (.75, .40, .16), (.55, .70, .76))): box((-.78, .22, .02 + k * .042), (.34 - k * .03, .24, .038), mat("k%d" % k, c, .6), .12 * k)
bpy.ops.mesh.primitive_cylinder_add(radius=.055, depth=.13, location=(.72, .12, .065)); bpy.context.object.data.materials.append(paper)
for k in range(14):
    a = k * 2.4; bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(.72 + .05 * math.cos(a), .12 + .05 * math.sin(a), .2 + .012 * k)); o = bpy.context.object; o.scale = (.022, .008, .07); o.rotation_euler = (.5 * math.cos(a), .6 * math.sin(a), a); o.data.materials.append(leaf)
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (.7, .78, .84, 1); W.node_tree.nodes["Background"].inputs[1].default_value = 1.0
L = bpy.data.lights.new("a", "AREA"); L.energy = 130; L.size = 3; o = bpy.data.objects.new("a", L); o.location = (0, 1.9, 2.2); o.rotation_euler = (math.radians(-50), 0, 0); bpy.context.collection.objects.link(o)
C = bpy.data.cameras.new("c"); C.lens = 24; C.dof.use_dof = True; C.dof.focus_distance = 1.0; C.dof.aperture_fstop = 1.2; o = bpy.data.objects.new("c", C); o.location = (0, -.92, .60); o.rotation_euler = (Vector((0, 1.2, .16)) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
S.camera = o; S.render.resolution_x, S.render.resolution_y = 1600, 1000; S.render.filepath = sys.argv[-1]; bpy.ops.render.render(write_still=True)
