import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'

// Passengers: two free CC0 bodies (Quaternius Universal Base Characters, a
// man and a woman) animated with clips from the Quaternius Universal
// Animation Library, which share their skeleton. The body is split by bone
// into skin, top, trousers and shoes, so every passenger can be dressed
// differently (materials named Tee / Joggers / Sneaker / Skin).

export type Person = { scene: T.Group, animations: T.AnimationClip[] }

// Which part of the body a bone carries.
function region(bone: string): 'skin' | 'top' | 'bottom' | 'shoe' {
  if (/^(foot|ball)_/.test(bone)) return 'shoe'
  if (/^(pelvis|thigh|calf)/.test(bone)) return 'bottom'
  if (/^(spine|clavicle|upperarm)/.test(bone)) return 'top'
  return 'skin'
}
const NAMES = { top: 'Tee', bottom: 'Joggers', shoe: 'Sneaker', skin: 'Skin' } as const

function dress(scene: T.Group) {
  const meshes: T.SkinnedMesh[] = []
  scene.traverse(o => { if (o instanceof T.SkinnedMesh) meshes.push(o) })
  const body = meshes.reduce((a, b) => b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a)
  const g = body.geometry.index ? body.geometry : body.geometry
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index!
  const names = body.skeleton.bones.map(b => b.name)
  const vertRegion = new Array(si.count)
  for (let i = 0; i < si.count; i++) {
    let best = 0, w = -1
    for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > w) { w = sw.getComponent(i, c); best = si.getComponent(i, c) }
    vertRegion[i] = region(names[best])
  }
  const parts = new Map<string, number[]>()
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2)
    // A triangle belongs to the region most of its corners are in.
    const r = [vertRegion[a], vertRegion[b], vertRegion[c]].sort((x, y) => x < y ? -1 : 1)[1]
    if (!parts.has(r)) parts.set(r, [])
    parts.get(r)!.push(a, b, c)
  }
  const skinMat = body.material as T.MeshStandardMaterial
  for (const [r, tris] of parts) {
    const geo = g.clone(); geo.setIndex(tris); geo.clearGroups()
    let mat: T.MeshStandardMaterial
    if (r === 'skin') { mat = skinMat.clone(); mat.name = 'Skin' }
    else mat = new T.MeshStandardMaterial({ name: NAMES[r as keyof typeof NAMES], color: 0xffffff, roughness: r === 'shoe' ? .5 : .85 })
    const m = new T.SkinnedMesh(geo, mat)
    m.name = 'Body_' + NAMES[r as keyof typeof NAMES]
    m.bind(body.skeleton, body.bindMatrix)
    body.parent!.add(m)
  }
  body.parent!.remove(body)
}

// Put a hairstyle (skinned to the same skeleton) on a body: bind its
// meshes to the body's bones by name. Hair materials are named Hair.
function addHair(body: T.Group, hair: T.Group) {
  const bones = new Map<string, T.Bone>()
  body.traverse(o => { if ((o as T.Bone).isBone) bones.set(o.name, o as T.Bone) })
  const meshes: T.SkinnedMesh[] = []
  hair.traverse(o => { if (o instanceof T.SkinnedMesh) meshes.push(o) })
  const holder = body.getObjectByProperty('type', 'SkinnedMesh')!.parent!
  for (const m of meshes) {
    const skel = new T.Skeleton(m.skeleton.bones.map(b => bones.get(b.name)!), m.skeleton.boneInverses)
    const mat = (m.material as T.MeshStandardMaterial).clone(); mat.name = 'Hair'
    const nm = new T.SkinnedMesh(m.geometry, mat); nm.name = 'Hair_' + m.name
    holder.add(nm); nm.bind(skel, m.bindMatrix)
  }
}

let cache: Promise<Person[]> | null = null
// Four people: two men (parted hair; buzzed with a beard), two women (long
// hair; buns).
const LOOKS: [number, string[]][] = [
  [0, ['hair-simpleparted']],
  [0, ['hair-buzzed', 'hair-beard']],
  [1, ['hair-long']],
  [1, ['hair-buns']],
]
export function loadPeople(): Promise<Person[]> {
  if (cache) return cache
  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'mosaics/'
  const parts = [...new Set(LOOKS.flatMap(l => l[1]))]
  cache = Promise.all([
    loader.loadAsync(base + 'person-m.glb'), loader.loadAsync(base + 'person-f.glb'), loader.loadAsync(base + 'person-anims.glb'),
    ...parts.map(n => loader.loadAsync(base + 'person-' + n + '.glb')),
  ]).then(([m, f, a, ...hairs]) => {
    // Rotation only, plus the pelvis moving: the library's own bone
    // lengths would stretch these bodies.
    const clips = a.animations.map(c => {
      const k = c.clone()
      k.tracks = k.tracks.filter(t => !t.name.endsWith('.position') || /^(pelvis|root)\./.test(t.name))
      return k
    })
    dress(m.scene); dress(f.scene)
    const bodies = [m.scene, f.scene]
    return LOOKS.map(([b, hs]) => {
      const scene = cloneSkinned(bodies[b]) as T.Group
      for (const h of hs) addHair(scene, hairs[parts.indexOf(h)].scene)
      return { scene, animations: clips }
    })
  })
  return cache
}
