# Put the exported clips on an exported person and render a few frames.
# Usage: blender --background --python animcheck.py -- <person.glb> <anims.glb> <out_prefix> <clip> [clip...]
import bpy, sys, math, os
args = sys.argv[sys.argv.index("--") + 1:]
person, anims, prefix, names = args[0], args[1], args[2], args[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=anims)
src_rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
actions = {a.name.split('|')[-1].split('_')[0] if False else a.name: a for a in bpy.data.actions}
for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=person)
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
rig.animation_data_create()
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 360, 640
world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.52, 0.48, 1)
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", 'SUN')); sun.data.energy = 3
sun.rotation_euler = (math.radians(50), 0, math.radians(30)); scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.lens = 60
scene.collection.objects.link(cam); scene.camera = cam
print("ACTIONS", list(actions.keys()))
for want in names:
    act = next((a for n, a in actions.items() if want in n), None)
    if not act: print("MISSING", want); continue
    rig.animation_data.action = act
    if hasattr(rig.animation_data, "action_slot") and act.slots:
        rig.animation_data.action_slot = act.slots[0]
    end = int(act.frame_range[1])
    frames_ = [1] if os.environ.get('QUICK') else [1, max(1, end // 3), max(1, 2 * end // 3)]
    for i, f in enumerate(frames_):
        scene.frame_set(f)
        views = {os.environ.get("VIEW","b"): {"b": (0, -5.4, 0), "f": (0, 5.4, math.pi)}[os.environ.get("VIEW","b")]} if os.environ.get("QUICK") else {"f": (0, 5.4, math.pi), "s": (5.4, 0, math.pi / 2), "b": (0, -5.4, 0)}
        for view, (x, y, rz) in views.items():
            cam.location = (x, y, 0.9); cam.rotation_euler = (math.radians(90), 0, rz)
            scene.render.filepath = f"{prefix}_{want}_{i}{view}.png"
            bpy.ops.render.render(write_still=True)
