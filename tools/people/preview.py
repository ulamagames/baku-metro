# Render a GLB person front and side for a quick look.
# Usage: blender --background --python preview.py -- <in.glb> <out_prefix>
import bpy, sys, math
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=args[0])
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 600, 900
world = bpy.data.worlds.new("w"); scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.52, 0.48, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.2
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", 'SUN'))
sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(30))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 70
scene.collection.objects.link(cam); scene.camera = cam
for name, (x, y, rz) in {"front": (0, -5.2, 0), "side": (5.2, 0, math.pi / 2)}.items():
    cam.location = (x, y, 0.95)
    cam.rotation_euler = (math.radians(90), 0, rz)
    scene.render.filepath = f"{args[1]}_{name}.png"
    bpy.ops.render.render(write_still=True)
