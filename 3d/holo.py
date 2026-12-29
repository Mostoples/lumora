# Hologram tata surya, prosedural. Ukuran dan jarak tidak berskala; laju planet dalam mengikuti perbandingan nyata (Kepler) yang dibulatkan agar bisa diputar berulang.
# Dipakai lewat exec dari kelas.py: H = tata_surya(pusat, skala); H(t, muncul)
PLANET = [("Merkurius", .042, .47, 4, .6, ((.36, .33, .31), (.62, .58, .54), 5)), ("Venus", .074, .72, 2, 2.5, ((.75, .45, .16), (.95, .78, .48), 2.2)), ("Bumi", .086, 1.0, 1, 5.35, ((.01, .13, .42), (.10, .42, .16), 2.6)), ("Mars", .064, 1.3, 0, 3.55, ((.45, .10, .03), (.80, .30, .12), 3)), ("Jupiter", .20, 1.75, 0, .42, ((.52, .30, .17), (.92, .80, .64), 0)), ("Saturnus", .15, 2.3, 0, 2.62, ((.70, .52, .28), (.95, .84, .60), 0))]
def bahan_planet(n, c1, c2, sk):
    x = bpy.data.materials.new("holo " + n); x.use_nodes = True; N, L = x.node_tree.nodes, x.node_tree.links; P = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); z = N.new("ShaderNodeTexNoise"); mp = N.new("ShaderNodeMapping"); L.new(tc.outputs["Object"], mp.inputs[0]); L.new(mp.outputs[0], z.inputs["Vector"]); z.inputs["Detail"].default_value = 8; z.inputs["Distortion"].default_value = .5
    z.inputs["Scale"].default_value = sk or 1.4
    if not sk: mp.inputs["Scale"].default_value = (.35, .35, 5.5)          # pita awan mendatar
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = (.46, .56) if n == "Bumi" else (.32, .68); cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*c1, 1), (*c2, 1); L.new(z.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], P.inputs["Base Color"]); P.inputs["Roughness"].default_value = .55
    b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = .25; b.inputs["Distance"].default_value = .02; L.new(z.outputs[0], b.inputs["Height"]); L.new(b.outputs[0], P.inputs["Normal"])
    w = N.new("ShaderNodeLayerWeight"); w.inputs[0].default_value = .5; pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 3; L.new(w.outputs["Facing"], pw.inputs[0]); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[7].default_value = (.35, .78, 1, 1); L.new(pw.outputs[0], mx.inputs[0]); L.new(cr.outputs[0], mx.inputs[6]); L.new(mx.outputs[2], P.inputs["Emission Color"]); k = N.new("ShaderNodeMath"); k.operation = "MULTIPLY_ADD"; k.inputs[1].default_value = 1.5; k.inputs[2].default_value = .30; L.new(pw.outputs[0], k.inputs[0]); L.new(k.outputs[0], P.inputs["Emission Strength"]); return x
def tata_surya(pusat, skala=1, miring=15, label=True):
    H = O.new("holo", None); H.location = pusat; H.rotation_euler = (math.radians(miring), math.radians(-5), 0); bpy.context.collection.objects.link(H)
    def pancar(n, c, e, al=1):
        x = bpy.data.materials.new("holo " + n); x.use_nodes = True; N, L = x.node_tree.nodes, x.node_tree.links; N.clear(); E = N.new("ShaderNodeEmission"); E.inputs[0].default_value = (*c, 1); E.inputs[1].default_value = e; T = N.new("ShaderNodeBsdfTransparent"); m = N.new("ShaderNodeMixShader"); m.inputs[0].default_value = al; L.new(T.outputs[0], m.inputs[1]); L.new(E.outputs[0], m.inputs[2]); L.new(m.outputs[0], N.new("ShaderNodeOutputMaterial").inputs[0]); return x
    def bulat(n, r, m):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24); o = bpy.context.object; o.name = "holo " + n; o.scale = (r,) * 3; o.data.materials.append(m); o.data.shade_smooth(); o.parent = H; return o
    ms = pancar("matahari", (1, .36, .05), 3.2); N, L = ms.node_tree.nodes, ms.node_tree.links; tc = N.new("ShaderNodeTexCoord"); z = N.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = 3.2; z.inputs["Detail"].default_value = 8; z.inputs["Distortion"].default_value = 1.2; L.new(tc.outputs["Object"], z.inputs["Vector"]); cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = .34, .66; cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (1, .13, .01, 1), (1, .62, .20, 1); L.new(z.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], N["Emission"].inputs[0]); mt_ = bulat("matahari", .235, ms)
    l = bpy.data.lights.new("holo cahaya", "POINT"); l.energy = 26; l.color = (1, .60, .30); l.shadow_soft_size = .25; lo = O.new("holo cahaya", l); lo.parent = H; lo.visible_camera = False; bpy.context.collection.objects.link(lo); mt_.visible_shadow = False
    orb = pancar("orbit", (.16, .58, 1), 1.5, .75); tk = pancar("label", (.88, .95, 1), 1.0); ft = bpy.data.fonts.load(HERE + "/tekstur/familjen.ttf"); PL = []
    for n, r, R, rev, f0, w in PLANET:
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=.0032, major_segments=192, minor_segments=8); o = bpy.context.object; o.name = "holo orbit"; o.data.materials.append(orb); o.parent = H; o.visible_shadow = False
        p = bulat(n, r, bahan_planet(n, *w)); cc = None
        if n == "Saturnus":
            k = 96; v = [(q * math.cos(tau_ * i / k), q * math.sin(tau_ * i / k), 0) for q in (1.28, 1.62, 1.70, 2.15) for i in range(k)]; cc = jadi("holo cincin", v, [(a * k + i, a * k + (i + 1) % k, (a + 1) * k + (i + 1) % k, (a + 1) * k + i) for a in (0, 2) for i in range(k)], pancar("cincin", (.95, .74, .46), .8, .72)); cc.parent = p; cc.rotation_euler = (.38, .12, 0)
        t_ = None
        if label and r > .045: c = bpy.data.curves.new("holo label", "FONT"); c.body = {"Merkurius": "Mercury", "Bumi": "Earth", "Saturnus": "Saturn"}.get(n, n) if os.environ.get("BAHASA") == "en" else n; c.font = ft; c.size = .085; c.align_x = "CENTER"; c.materials.append(tk); t_ = O.new("holo label", c); bpy.context.collection.objects.link(t_); t_.visible_shadow = False
        PL.append((p, r, R, rev, f0, t_))
    # butir cahaya tipis di sekitar bidang orbit
    rn = random.Random(4); v, f = [], []
    for i in range(420): a, q, h_, s = rn.random() * tau_, .4 + 2.3 * math.sqrt(rn.random()), rn.gauss(0, .10), rn.uniform(.0016, .0042); c0 = Vector((q * math.cos(a), q * math.sin(a), h_)); b = len(v); v += [tuple(c0 + Vector(d) * s) for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]; f += [(b + x, b + y, b + z_) for x in (0, 1) for y in (2, 3) for z_ in (4, 5)]
    d = jadi("holo butir", v, f, pancar("butir", (.45, .80, 1), 2.4)); d.parent = H; d.visible_shadow = False
    def set(t, muncul=1):
        k = max(1e-4, muncul) * skala; H.scale = (k,) * 3; l.energy = 26 * muncul * skala; d.rotation_euler = (0, 0, 0); mt_.rotation_euler = (0, 0, tau_ * t); bpy.context.view_layer.update()
        for p, r, R, rev, f0, t_ in PL:
            a = f0 + tau_ * rev * t; p.location = (R * math.cos(a), R * math.sin(a), 0); p.rotation_euler = (.35, 0, tau_ * t * (2 if r < .1 else 1))
            if t_: t_.location = H.matrix_world @ p.location + Vector((0, -.02, (r + .075) * k)); t_.rotation_euler = (math.pi / 2, 0, 0); t_.scale = (k,) * 3
        bpy.context.view_layer.update()
    set(0); return set
tau_ = 2 * math.pi
