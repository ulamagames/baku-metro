# Build one MakeHuman (MPFB) passenger and export it as a GLB for the game.
# Usage: blender --background --python build_person.py -- <spec.json> <out.glb>
import bpy, sys, json, os, math

args = sys.argv[sys.argv.index("--") + 1:]
spec = json.load(open(args[0]))
out = args[1]
TEX = spec.get("texture_size", 512)

from bl_ext.user_default.mpfb.services.humanservice import HumanService

# Empty scene.
bpy.ops.wm.read_factory_settings(use_empty=True)

human_info = {
    "clothes": spec.get("clothes", []),
    "color_adjustments": {}, "expressions": [], "makeup": [], "targets": [],
    "eyebrows": spec.get("eyebrows", "eyebrow001/eyebrow001.mhclo"),
    "eyelashes": spec.get("eyelashes", "eyelashes01/eyelashes01.mhclo"),
    "eyes": "low-poly/low-poly.mhclo",
    "eyes_material_settings": {}, "eyes_material_type": "MAKESKIN",
    "hair": spec.get("hair", ""),
    "phenotype": spec["phenotype"],
    "proxy": spec["proxy"],
    "rig": "cmu_mb",
    "skin_material_settings": {}, "skin_material_type": "MAKESKIN",
    "skin_mhmat": spec["skin"],
    "teeth": "", "tongue": "",
}
settings = {
    "mask_helpers": True, "detailed_helpers": True, "extra_vertex_groups": True,
    "feet_on_ground": True, "scale": 0.1, "subdiv_levels": 0, "load_clothes": True,
    "material_instances": "NEVER", "override_rig": "PRESET", "override_skin_model": "PRESET",
    "override_clothes_model": "PRESET", "override_eyes_model": "PRESET",
}
basemesh = HumanService.deserialize_from_dict(human_info, settings)

# The full-resolution base mesh only drives the proxy: drop it.
rig = basemesh.parent if basemesh.parent and basemesh.parent.type == 'ARMATURE' else None
if rig is None:
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
bpy.data.objects.remove(basemesh, do_unlink=True)

import numpy as np
ATLAS = spec.get("atlas", 2048)

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
stats = {o.name: (len(o.data.vertices), len(o.data.polygons), [m.name for m in o.data.materials]) for o in meshes}
print("PARTS", json.dumps(stats))

# Clothes hide the body under them with a mask (MPFB delete groups). Some
# community garments delete far more than they cover (a short-sleeved top that
# deletes the arm to the elbow), which leaves holes you can see through. Keep
# the mask only where a garment really covers the skin: cast a ray outwards
# from each masked vertex and drop it from the mask unless cloth is close by.
from mathutils.bvhtree import BVHTree
dg = bpy.context.evaluated_depsgraph_get()
def cover_tree(objs):
    trees = []
    for g in objs:
        e = g.evaluated_get(dg); m = e.to_mesh()
        mw = g.matrix_world
        verts = [mw @ v.co for v in m.vertices]; polys = [tuple(p.vertices) for p in m.polygons]
        trees.append(BVHTree.FromPolygons(verts, polys)); e.to_mesh_clear()
    return trees
for o in meshes:
    masks = [m for m in o.modifiers if m.type == 'MASK' and m.vertex_group]
    if not masks: continue
    garments = [g for g in meshes if g is not o and not g.name.lower().startswith(('eye', 'low-poly')) and 'hair' not in g.name.lower()
                and 'brow' not in g.name.lower() and 'lash' not in g.name.lower()]
    trees = cover_tree(garments)
    mw = o.matrix_world; nm = mw.to_3x3().inverted().transposed()
    for mod in masks:
        vg = o.vertex_groups.get(mod.vertex_group)
        if not vg: continue
        inv = mod.invert_vertex_group
        idx = vg.index
        print("MASKINFO", mod.name, mod.vertex_group, "invert", inv, "mode", mod.mode, "verts", len(o.data.vertices), "ingroup", sum(1 for v in o.data.vertices for g in v.groups if g.group == idx and g.weight > .5))
        kept = 0; freed = []
        for v in o.data.vertices:
            w = next((g.weight for g in v.groups if g.group == idx), 0)
            masked = (w > .5) == inv  # the vertex would be hidden
            if not masked: continue
            co = mw @ v.co; n = (nm @ v.normal).normalized()
            hit = any(t.ray_cast(co - n * .002, n, .035)[0] is not None for t in trees)
            if hit: kept += 1
            else: freed.append(v.index)
        if freed:
            # Inverted mask hides the group: leave it. Plain mask shows the group: join it.
            if inv: vg.remove(freed)
            else: vg.add(freed, 1.0, 'REPLACE')
        print("MASK", o.name, mod.name, "hidden", kept, "shown again", len(freed))

# Layers: where an inner garment pokes out through the one over it (trouser
# waist through a sweater hem), pull those vertices back just under the outer
# cloth. Outer = higher MakeHuman z_depth; on a tie the upper-body garment is
# worn over the lower one, unless it is a tucked-in shirt.
CLO = os.path.expanduser('~/.config/blender/5.2/extensions/.user/user_default/mpfb/data/clothes')
def zdepth(name):
    f = os.path.join(CLO, name, name + '.mhclo')
    try:
        for line in open(f):
            if line.startswith('z_depth'): return int(line.split()[1])
    except Exception: pass
    return 50
def world(o):
    mw = o.matrix_world
    return [mw @ v.co for v in o.data.vertices]
clothes = [o for o in meshes if o.name.startswith('Human.') and any(c.endswith(o.name[6:].split('.')[0] + '.mhclo') for c in spec.get('clothes', []))]
info = {}
for o in clothes:
    nm = o.name[6:].split('.')[0]; ws = world(o)
    info[o] = (zdepth(nm), sum(v.z for v in ws) / len(ws), 'tuck' in nm and 'untuck' not in nm)
def outer_of(a, b):
    za, ha, ta = info[a]; zb, hb, tb = info[b]
    # A tucked-in shirt goes under whatever it is tucked into.
    if ta != tb: return b if ta else a
    ua, ub = 'untuck' in a.name, 'untuck' in b.name
    if ua != ub: return a if ua else b
    # Top over bottom (shirt hem over the waistband, trousers over shoes);
    # z_depth only orders garments on the same part of the body.
    if abs(ha - hb) > .25: return a if ha > hb else b
    if za != zb: return a if za > zb else b
    return a if ha > hb else b
for o in clothes:
    for g in clothes:
        if o is g or outer_of(o, g) is not g or 'glasses' in o.name or 'glasses' in g.name: continue
        gw = world(g); tree = BVHTree.FromPolygons(gw, [tuple(p.vertices) for p in g.data.polygons])
        mw = o.matrix_world; inv = mw.inverted(); nm = mw.to_3x3().inverted().transposed()
        moved = 0
        for v in o.data.vertices:
            co = mw @ v.co; n = (nm @ v.normal).normalized()
            # Keep 12 mm under the outer cloth: the two are skinned a little
            # differently and a walk would otherwise push one through the other.
            gap = .012
            start = co + n * .03
            hit, _, _, t = tree.ray_cast(start, -n, .03 + gap)
            if hit is None: continue
            v.co = inv @ (hit - n * gap); moved += 1
        if moved: print("LAYER", o.name, "under", g.name, "moved", moved)

# Apply everything but the skin (masks hide body under clothes).
for o in meshes:
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            bpy.ops.object.modifier_apply(modifier=m.name)

# Detail budget: some community garments and hair run to tens of thousands of
# triangles; a passenger seen at a few metres needs a few thousand. Simplify
# (vertex groups and UVs are kept) everything above its budget.
for o in meshes:
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    is_body = 'body' in [m.name.split('.')[-1] for m in o.data.materials] or o.name.endswith(('1591', '1605'))
    is_hair = any('/hair/' in (n.image.filepath if n.image else '') for m in o.data.materials if m and m.use_nodes for n in m.node_tree.nodes if n.type == 'TEX_IMAGE')
    limit = None if is_body else 4000 if is_hair else 5000
    if limit and tris > limit:
        bpy.context.view_layer.objects.active = o
        d = o.modifiers.new("Simplify", 'DECIMATE'); d.ratio = limit / tris
        bpy.ops.object.modifier_apply(modifier=d.name)
        print("DECIMATE", o.name, tris, "->", sum(len(p.vertices) - 2 for p in o.data.polygons))

def base_image(mat):
    if not mat or not mat.use_nodes: return None
    imgs = [n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    pref = [i for i in imgs if 'diffuse' in i.name.lower() or 'color' in i.name.lower() or 'albedo' in i.name.lower()]
    return (pref or [i for i in imgs if 'normal' not in i.name.lower() and 'ao' not in i.name.lower().split('_')[-1]] or [None])[0]

# One mesh, one material, one texture: every part's colour map in a cell of an atlas.
mats = []
for o in meshes:
    for m in o.data.materials:
        if m not in mats: mats.append(m)
g = math.ceil(math.sqrt(len(mats))) if False else int(np.ceil(np.sqrt(len(mats))))
cell = ATLAS // g
atlas = np.zeros((ATLAS, ATLAS, 4), dtype=np.float32)
for k, m in enumerate(mats):
    cx, cy = k % g, k // g
    img = base_image(m)
    if img:
        img.scale(cell, cell)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(cell, cell, img.channels)
        if img.channels == 3: px = np.concatenate([px, np.ones((cell, cell, 1), np.float32)], 2)
    else:
        col = (0.5, 0.5, 0.5, 1)
        try: col = m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:]
        except Exception: pass
        px = np.ones((cell, cell, 4), np.float32) * np.array(col, np.float32)
    # Recolour a garment for variety: hue shift (turns), saturation and value factors.
    for key, (dh, ks, kv) in spec.get("recolor", {}).items():
        if key in m.name or (img and key in (img.filepath or '')):
            rgb = px[..., :3]
            mx, mn = rgb.max(-1), rgb.min(-1); d = mx - mn + 1e-6
            r, g_, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]
            h = np.where(mx == r, ((g_ - b_) / d) % 6, np.where(mx == g_, (b_ - r) / d + 2, (r - g_) / d + 4)) / 6
            sat = np.where(mx > 0, d / (mx + 1e-6), 0); val = mx
            h = (h + dh) % 1; sat = np.clip(sat * ks, 0, 1); val = np.clip(val * kv, 0, 1)
            i6 = np.floor(h * 6); f = h * 6 - i6; p_ = val * (1 - sat); q = val * (1 - f * sat); t = val * (1 - (1 - f) * sat)
            i6 = i6.astype(int) % 6
            recol = np.select([(i6 == k)[..., None] for k in range(6)],
                            [np.stack(x, -1) for x in [(val, t, p_), (q, val, p_), (p_, val, t), (p_, q, val), (t, p_, val), (val, p_, q)]])
            px = np.concatenate([recol, px[..., 3:]], -1)
    # Only hair, brows and lashes are cut-outs: clothes and skin textures that
    # carry a mask in their alpha must not open holes in the game.
    path = (img.filepath if img else '') or ''
    if not any(k in path for k in ('/hair/', '/eyebrows/', '/eyelashes/')):
        # Cut-outs (lacing, holes, ragged hems) become solid cloth of the
        # garment's own colour instead of the black under the mask.
        hole = px[..., 3] < .5
        if hole.any() and (~hole).any():
            px[hole, :3] = px[~hole, :3].mean(axis=0)
        px[..., 3] = 1
    atlas[cy * cell:(cy + 1) * cell, cx * cell:(cx + 1) * cell] = px
    print("CELL", k, m.name, img.name if img else "flat")

for o in meshes:
    uv = o.data.uv_layers.active
    if not uv: continue
    for poly in o.data.polygons:
        k = mats.index(o.data.materials[poly.material_index])
        cx, cy = k % g, k // g
        # Tiled UVs: move the whole face back into 0..1 by one whole-number
        # offset (per corner would tear the face across the atlas).
        us = [uv.data[li].uv[0] for li in poly.loop_indices]
        vs = [uv.data[li].uv[1] for li in poly.loop_indices]
        du, dv = np.floor(min(us)), np.floor(min(vs))
        for li in poly.loop_indices:
            u, v = uv.data[li].uv
            u = min(max(u - du, .002), .998)
            v = min(max(v - dv, .002), .998)
            uv.data[li].uv = ((cx + u) / g, (cy + v) / g)

atlas_img = bpy.data.images.new("person_atlas", ATLAS, ATLAS, alpha=True)
atlas_img.pixels.foreach_set(atlas.ravel())
atlas_img.pack()
if os.environ.get('DUMP_ATLAS'):
    atlas_img.filepath_raw = os.environ['DUMP_ATLAS']; atlas_img.file_format = 'PNG'; atlas_img.save()
mat = bpy.data.materials.new("Person"); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes["Principled BSDF"]
tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = atlas_img
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
bsdf.inputs["Roughness"].default_value = .75
for o in meshes:
    o.data.materials.clear(); o.data.materials.append(mat)

# Join into the body.
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
body = max(meshes, key=lambda o: len(o.data.vertices))
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = "Person"
print("JOINED", len(body.data.vertices), len(body.data.polygons))

for o in bpy.data.objects:
    o.select_set(o.type in ('MESH', 'ARMATURE'))
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True, export_apply=False,
    export_animations=False, export_image_format='WEBP', export_image_quality=82,
    export_yup=True, export_skins=True, export_morph=False,
)
print("WROTE", out, os.path.getsize(out))
