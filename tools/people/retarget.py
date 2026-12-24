# Retarget CMU (MotionBuilder-friendly BVH) motion capture onto the MPFB
# cmu_mb rig and export the clips as one GLB of animations.
# Usage: blender --background --python retarget.py -- <spec.json> <clips.json> <out.glb>
#
# clips.json: [{"name": "Idle", "bvh": "bvh/40_10.bvh", "start": 2.0, "end": 14.0,
#               "loop": true, "inplace": true}, ...]   (seconds in the take)
import bpy, sys, json, math
from mathutils import Matrix, Quaternion, Vector

args = sys.argv[sys.argv.index("--") + 1:]
spec, clips, out = json.load(open(args[0])), json.load(open(args[1])), args[2]
FPS = 30

from bl_ext.user_default.mpfb.services.humanservice import HumanService
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = FPS
human_info = {
    "clothes": [], "color_adjustments": {}, "expressions": [], "makeup": [], "targets": [],
    "eyebrows": "", "eyelashes": "", "eyes": "", "eyes_material_settings": {}, "eyes_material_type": "MAKESKIN",
    "hair": "", "phenotype": spec["phenotype"], "proxy": "", "rig": "cmu_mb",
    "skin_material_settings": {}, "skin_material_type": "NONE", "skin_mhmat": "", "teeth": "", "tongue": "",
}
settings = {"mask_helpers": True, "detailed_helpers": True, "extra_vertex_groups": False, "feet_on_ground": True,
            "scale": 0.1, "subdiv_levels": 0, "load_clothes": False, "material_instances": "NEVER",
            "override_rig": "PRESET", "override_skin_model": "PRESET", "override_clothes_model": "PRESET",
            "override_eyes_model": "PRESET"}
basemesh = HumanService.deserialize_from_dict(human_info, settings)
tgt = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
import os
CHECK = os.environ.get('CHECK')
if not CHECK: bpy.data.objects.remove(basemesh, do_unlink=True)
tgt.animation_data_create()
for pb in tgt.pose.bones:
    pb.rotation_mode = 'QUATERNION'

order = []  # parents before children
def walk(b):
    order.append(b.name)
    for c in b.children: walk(c)
for b in tgt.data.bones:
    if b.parent is None: walk(b)

TW = tgt.matrix_world.copy()
t_rest = {b.name: TW @ b.matrix_local for b in tgt.data.bones}
t_hips_h = t_rest["Hips"].translation.z

def rot(m): return m.to_quaternion()

for clip in clips:
    bpy.ops.import_anim.bvh(filepath=clip["bvh"], rotate_mode='NATIVE', update_scene_fps=False,
                            update_scene_duration=False, frame_start=1, use_fps_scale=False)
    src = bpy.context.object
    sfps = round(1.0 / bpy.context.scene.render.fps_base / 1) if False else None
    # BVH frame time: read from the file.
    ft = next(float(l.split(":")[1]) for l in open(clip["bvh"]) if l.startswith("Frame Time"))
    SW = src.matrix_world.copy()
    s_rest = {b.name: SW @ b.matrix_local for b in src.data.bones}
    # Rest poses differ (BVH T-pose, MakeHuman A-pose): first turn each target
    # bone onto the source bone's rest direction, then apply the motion.
    # Direction of a bone: from its joint to its main child's joint (BVH has
    # zero-length and end bones whose own tails mean nothing). Bones without a
    # usable child take their parent's correction.
    MAIN = {"Hips": "LowerBack", "Spine1": "Neck", "Neck1": "Head"}
    def child_of(n):
        tb = tgt.data.bones[n]
        names = [c.name for c in tb.children if c.name in src.data.bones]
        if n in MAIN and MAIN[n] in names: return MAIN[n]
        return names[0] if len(names) == 1 else None
    def jdir(r, bones, n, c):
        return (r @ bones[c].head_local - r @ bones[n].head_local).normalized()
    align = {}
    for n in order:
        if n not in src.data.bones: continue
        c = child_of(n)
        if c:
            a_t, a_s = jdir(TW, tgt.data.bones, n, c), jdir(SW, src.data.bones, n, c)
            align[n] = a_t.rotation_difference(a_s) if a_s.length > .5 else None
        else:
            align[n] = None
        if align[n] is None:
            p = tgt.data.bones[n].parent
            align[n] = align.get(p.name, Quaternion()) if p else Quaternion()
    # Size: leg length (hip joint to ankle) in each skeleton at rest.
    leg = lambda r: (r["LeftUpLeg"].translation - r["LeftFoot"].translation).length
    scale = leg(t_rest) / leg(s_rest)
    n = int((clip["end"] - clip["start"]) * FPS)
    frames = []  # per output frame: {bone: armature-space matrix}
    for k in range(n + 1):
        f = 1 + (clip["start"] + k / FPS) / ft
        bpy.context.scene.frame_set(int(f), subframe=f - int(f))
        pose = {}
        for name in order:
            if name not in src.pose.bones: continue
            sp = SW @ src.pose.bones[name].matrix
            pose[name] = (rot(sp) @ rot(s_rest[name]).inverted(), sp.translation.copy())
            if os.environ.get('IDENT'): pose[name] = (Quaternion(), sp.translation.copy())
        if os.environ.get('RIGID'):
            for k in pose:
                if not (os.environ.get('ONLY') and os.environ['ONLY'] in k): pose[k] = (pose['Hips'][0], pose[k][1])
        frames.append(pose)

    # Walk: cut at the end of a whole gait cycle (the pose most like the first).
    if clip.get("cycle"):
        lo, hi = int(clip["cycle"][0] * FPS), min(len(frames) - 1, int(clip["cycle"][1] * FPS))
        def dist(a, b):
            return sum(a[k][0].rotation_difference(b[k][0]).angle for k in a if k in b)
        e = min(range(lo, hi + 1), key=lambda j: dist(frames[0], frames[j]))
        frames = frames[:e + 1]
        print("CYCLE", clip["name"], e, "frames")
    # Long loops: ease the last half second onto the first pose (no seam).
    if clip.get("loop") and not clip.get("cycle"):
        B = min(len(frames) // 4, FPS)
        n0 = len(frames) - 1
        for j in range(n0 - B, n0 + 1):
            t = (j - (n0 - B)) / B
            t = t * t * (3 - 2 * t)
            for k, (q, p) in frames[j].items():
                q0, p0_ = frames[0][k]
                frames[j][k] = (q.slerp(q0, t), p.lerp(p0_, t) if k == "Hips" else p)
    # Facing and drift: measure hips travel, turn it to the character's forward
    # direction and (in place) take the horizontal travel out.
    p0, p1 = frames[0]["Hips"][1], frames[-1]["Hips"][1]
    travel = Vector((p1.x - p0.x, p1.y - p0.y, 0))
    fwd_t = (t_rest["Hips"].to_3x3() @ Vector((0, 0, 1)))  # placeholder, refined below
    # Forward: the way the toes point (both feet), in the target at rest and
    # in the take's first frame.
    def toes(get):
        v = Vector((0, 0, 0))
        for side in ("Left", "Right"):
            v += get(side + "ToeBase") - get(side + "Foot")
        v.z = 0
        return v.normalized()
    fwd_t = toes(lambda n: t_rest[n].translation)
    sf = toes(lambda n: frames[0][n][1])
    if clip.get("cycle") and travel.length > 1e-3:
        sf = travel.normalized()  # a walk: the way it goes
    yaw = math.atan2(fwd_t.y, fwd_t.x) - math.atan2(sf.y, sf.x)
    turn = Quaternion((0, 0, 1), yaw)

    act = bpy.data.actions.new(clip["name"])
    tgt.animation_data.action = act
    # Straight legs on every body: knees never fall in past the hip-to-foot
    # line, and standing feet never come in under the other hip. (The take is
    # copied by direction; on wider hips the same directions read as X legs.)
    def fix_legs(fr, stance):
        up = Vector((0, 0, 1))
        for side in ("Left", "Right"):
            H, K, F = fr[side + "UpLeg"][1], fr[side + "Leg"][1], fr[side + "Foot"][1]
            lat = fr["LeftUpLeg"][1] - fr["RightUpLeg"][1]; lat.z = 0
            if lat.length < 1e-6: continue
            lat.normalize()
            if side == "Right": lat = -lat
            axis = up.cross(lat).normalized()
            def outward(v, ang):
                q = Quaternion(axis, ang)
                return q if (q @ v).dot(lat) >= (Quaternion(axis, -ang) @ v).dot(lat) else Quaternion(axis, -ang)
            chain = [side + n for n in ("UpLeg", "Leg", "Foot", "ToeBase") if side + n in fr]
            L = (K - H).length + (F - K).length
            o = (F - H).dot(lat)
            if stance and o < -.01 * L:
                R = outward(F - H, math.atan2(-.01 * L - o, max(1e-6, (H - F).dot(up))))
                for n in chain: fr[n] = (R @ fr[n][0], fr[n][1])
                K, F = H + R @ (K - H), H + R @ (F - H)
            t = (K - H).length / max(1e-6, L)
            v = (H.lerp(F, t) - K).dot(lat)
            if v > 0:
                R1 = outward(K - H, math.asin(min(1, v / max(1e-6, (K - H).length))))
                K2 = H + R1 @ (K - H)
                R2 = (F - K).rotation_difference(F - K2)
                fr[side + "UpLeg"] = (R1 @ fr[side + "UpLeg"][0], fr[side + "UpLeg"][1])
                fr[side + "Leg"] = (R2 @ fr[side + "Leg"][0], fr[side + "Leg"][1])
    stance = not any(w in clip["name"] for w in ("Sit", "Seated", "Stand"))
    for fr in frames: fix_legs(fr, stance)
    for k, fr in enumerate(frames):
        arm = {}
        for name in order:
            pb = tgt.pose.bones[name]
            b = pb.bone
            if name in fr:
                d, pos = fr[name]
                wq = turn @ d @ align[name] @ rot(t_rest[name])
            else:
                wq = None
            if b.parent is None:
                pos = fr["Hips"][1] - p0
                if clip.get("inplace"):
                    # Keep the up-and-down, drop the travel (the game moves people).
                    lin = travel * (k / max(1, len(frames) - 1))
                    pos = pos - Vector((lin.x, lin.y, 0))
                pos = turn @ (pos * scale)
                # Height: the hips above the lower foot in the take, scaled, so a
                # seated clip sits and a standing one stands (not relative to its
                # own first frame).
                foot = min(fr[s_][1].z for s_ in ("LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"))
                foot_t = min(t_rest[s_].translation.z for s_ in ("LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"))
                pos.z = (fr["Hips"][1].z - foot) * scale - (t_rest[name].translation.z - foot_t)
                head = t_rest[name].translation + Vector((pos.x, pos.y, pos.z))
                A = TW.inverted() @ Matrix.LocRotScale(head, wq, None)
                basis = b.matrix_local.inverted() @ A
            else:
                P = arm[b.parent.name]
                rest_rel = b.parent.matrix_local.inverted() @ b.matrix_local
                if wq is None:
                    A = P @ rest_rel
                else:
                    head = (P @ rest_rel).translation
                    A = Matrix.LocRotScale(head, (TW.to_quaternion().inverted() @ wq), None)
                basis = rest_rel.inverted() @ P.inverted() @ A
            arm[name] = A
            loc, q, _ = basis.decompose()
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=k + 1)
            if b.parent is None:
                pb.location = loc
                pb.keyframe_insert("location", frame=k + 1)
    # Keep the action on a track so the exporter writes every clip.
    track = tgt.animation_data.nla_tracks.new(); track.name = clip["name"]
    track.strips.new(clip["name"], 1, act)
    tgt.animation_data.action = None
    bpy.data.objects.remove(src, do_unlink=True)
    print("CLIP", clip["name"], len(frames), "frames")
    if CHECK:
        sc = bpy.context.scene

        tgt.animation_data.action = act
        sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x, sc.render.resolution_y = 300, 500
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.lens = 50
        sc.collection.objects.link(cam); sc.camera = cam
        for i, f in enumerate([1, len(frames) // 2]):
            sc.frame_set(f)
            for v, (x, y, rz) in {"a": (0, -6, 0), "b": (6, 0, math.pi / 2)}.items():
                cam.location = (x, y, .9); cam.rotation_euler = (math.radians(90), 0, rz)
                sc.render.filepath = f"out/chk_{i}{v}.png"; bpy.ops.render.render(write_still=True)
        sys.exit(0)

for o in bpy.data.objects: o.select_set(o == tgt)
bpy.context.view_layer.objects.active = tgt
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True,
                          export_force_sampling=True, export_frame_step=1)
print("WROTE", out)
