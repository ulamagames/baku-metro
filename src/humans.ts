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
  // Clothes are cut along straight lines on the body at rest, not by which
  // bone moves a vertex (that gives ragged, toothed hems): trousers from the
  // waist to the ankle, a short-sleeved top from the waist to the collar and
  // halfway down the upper arm, shoes below the ankle.
  const at = (name: string) => {
    const i = names.indexOf(name)
    return new T.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert())
  }
  const pelvis = at('pelvis'), neck = at('neck_01'), foot = at('foot_l')
  const waistY = pelvis.y + .06, collarY = neck.y - .02, ankleY = foot.y + .04
  const sleeve = (side: 'l' | 'r') => {
    const shoulder = at('upperarm_' + side), elbow = at('lowerarm_' + side)
    const axis = elbow.clone().sub(shoulder), length = axis.length()
    return { shoulder, axis: axis.normalize(), end: length * .45 }
  }
  const arms = { l: sleeve('l'), r: sleeve('r') }
  // Each cut is a plane; triangles crossing one are split along it, so the
  // hem is a straight line rather than the mesh's own zigzag of edges.
  const planes: ((p: T.Vector3) => number)[] = [
    p => p.y - waistY, p => p.y - collarY, p => p.y - ankleY,
    ...(['l', 'r'] as const).map(k => (p: T.Vector3) => p.clone().sub(arms[k].shoulder).dot(arms[k].axis) - arms[k].end),
  ]
  // Vertices as plain arrays, new ones interpolated on the cut.
  const attrNames = Object.keys(g.attributes)
  const data: Record<string, number[][]> = {}
  for (const n of attrNames) {
    const a = g.attributes[n] as T.BufferAttribute
    data[n] = Array.from({ length: a.count }, (_, i) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c)))
  }
  const P = (i: number) => new T.Vector3().fromArray(data.position[i])
  const split = new Map<string, number>()
  const lerp = (i: number, j: number, t: number, key: string) => {
    const hit = split.get(key); if (hit !== undefined) return hit
    for (const n of attrNames) {
      if (n === 'skinIndex' || n === 'skinWeight') continue
      const out = data[n][i].map((x, c) => x + (data[n][j][c] - x) * t)
      if (n === 'normal') { const l = Math.hypot(...out) || 1; for (let c = 0; c < out.length; c++) out[c] /= l }
      data[n].push(out)
    }
    // Bone weights of both ends, blended, the four strongest kept.
    const w = new Map<number, number>()
    for (const [k, f] of [[i, 1 - t], [j, t]] as const)
      for (let c = 0; c < 4; c++) { const b = data.skinIndex[k][c], x = data.skinWeight[k][c] * f; if (x) w.set(b, (w.get(b) ?? 0) + x) }
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0) || 1
    data.skinIndex.push([0, 1, 2, 3].map(c => top[c]?.[0] ?? 0))
    data.skinWeight.push([0, 1, 2, 3].map(c => (top[c]?.[1] ?? 0) / sum))
    const id = data.position.length - 1
    split.set(key, id)
    return id
  }
  let tris: number[][] = []
  for (let t = 0; t < idx.count; t += 3) tris.push([idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)])
  planes.forEach((f, pi) => {
    const next: number[][] = []
    for (const tri of tris) {
      const d = tri.map(i => f(P(i)))
      if (d.every(x => x >= -1e-5) || d.every(x => x <= 1e-5)) { next.push(tri); continue }
      // Sutherland–Hodgman on each side, then fans (winding kept).
      for (const side of [1, -1]) {
        const poly: number[] = []
        for (let k = 0; k < 3; k++) {
          const a = tri[k], b = tri[(k + 1) % 3], da = d[k] * side, db = d[(k + 1) % 3] * side
          if (da >= 0) poly.push(a)
          if ((da >= 0) !== (db >= 0)) poly.push(lerp(a, b, d[k] / (d[k] - d[(k + 1) % 3]), `${pi}:${Math.min(a, b)}:${Math.max(a, b)}`))
        }
        for (let k = 1; k + 1 < poly.length; k++) next.push([poly[0], poly[k], poly[k + 1]])
      }
    }
    tris = next
  })
  // A triangle's region: where its centre is, and which bone mostly moves it.
  const regionOf = (tri: number[]) => {
    const c = tri.reduce((acc, i) => acc.add(P(i)), new T.Vector3()).divideScalar(3)
    const w = new Map<number, number>()
    for (const i of tri) for (let k = 0; k < 4; k++) w.set(data.skinIndex[i][k], (w.get(data.skinIndex[i][k]) ?? 0) + data.skinWeight[i][k])
    const bone = names[[...w].sort((a, b) => b[1] - a[1])[0][0]]
    const arm = /^(upperarm|lowerarm|hand)_([lr])/.exec(bone)
    if (/^hand|^(thumb|index|middle|ring|pinky)/.test(bone)) return 'skin'
    if (arm) { const s = arms[arm[2] as 'l' | 'r']; return c.clone().sub(s.shoulder).dot(s.axis) < s.end ? 'top' : 'skin' }
    // The head is skin by bone (nothing of it hangs below the collar line).
    if (/^head/.test(bone) || c.y > collarY) return 'skin'
    return c.y > waistY ? 'top' : c.y > ankleY ? 'bottom' : 'shoe'
  }
  const parts = new Map<string, number[]>()
  for (const tri of tris) {
    const r = regionOf(tri)
    if (!parts.has(r)) parts.set(r, [])
    parts.get(r)!.push(...tri)
  }
  // The cut body: original vertices plus the new ones on the hems.
  const cut = new T.BufferGeometry()
  for (const n of attrNames) {
    const a = g.attributes[n] as T.BufferAttribute, Arr = a.array.constructor as new (n: number) => T.TypedArray
    // Normalized integer attributes (colours, weights) were read as 0–1.
    const scale = a.normalized ? ({ Uint8Array: 255, Uint16Array: 65535, Int8Array: 127, Int16Array: 32767 } as Record<string, number>)[a.array.constructor.name] ?? 1 : 1
    const out = new Arr(data[n].length * a.itemSize)
    data[n].forEach((v, i) => v.forEach((x, c) => { out[i * a.itemSize + c] = scale === 1 ? x : Math.round(x * scale) }))
    cut.setAttribute(n, new T.BufferAttribute(out, a.itemSize, a.normalized))
  }
  const base = cut
  const skinMat = body.material as T.MeshStandardMaterial
  for (const [r, tris] of parts) {
    const geo = base.clone(); geo.setIndex(tris); geo.clearGroups()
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

// The library's idle is a wide, ready-to-fight stance. Passengers just
// stand: arms hang along the body, feet under the hips. Each key of those
// bones is turned by a fixed offset in the bone's own frame (degrees).
const RELAX: Record<string, [number, number, number]> = (() => {
  const q = new URLSearchParams(location.search).get('posefix')?.split(',').map(Number)
  const v = q?.length === 18 && q.every(Number.isFinite) ? q : [45, 0, 0, 45, 0, 0, 0, 0, 8, 0, 0, -8, -40, 0, 0, -40, 0, 0]
  return { upperarm_l: [v[0], v[1], v[2]], upperarm_r: [v[3], v[4], v[5]], thigh_l: [v[6], v[7], v[8]], thigh_r: [v[9], v[10], v[11]],
    lowerarm_l: [v[12], v[13], v[14]], lowerarm_r: [v[15], v[16], v[17]] }
})()
// Fingers: the library's clips clench fists. Ease every finger key most of
// the way back to the open rest pose, leaving a natural slight curl.
function openHands(clip: T.AnimationClip, rest: Map<string, T.Quaternion>) {
  const q = new T.Quaternion()
  for (const t of clip.tracks) {
    const bone = t.name.replace(/\.quaternion$/, '')
    if (!t.name.endsWith('.quaternion') || !/^(thumb|index|middle|ring|pinky)_/.test(bone) || !rest.has(bone)) continue
    for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).slerp(rest.get(bone)!, .65).toArray(t.values, i)
  }
}
function relax(clip: T.AnimationClip) {
  const q = new T.Quaternion(), fix = new T.Quaternion(), e = new T.Euler()
  for (const t of clip.tracks) {
    const bone = t.name.replace(/\.quaternion$/, '')
    const off = RELAX[bone]
    if (!off || !t.name.endsWith('.quaternion') || off.every(x => !x)) continue
    fix.setFromEuler(e.set(...off.map(T.MathUtils.degToRad) as [number, number, number]))
    for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).multiply(fix).toArray(t.values, i)
  }
}

// Real people (default): twelve MakeHuman passengers (CC0) of different ages
// and builds, each one mesh and one texture, moved by motion capture of real
// people (CMU): standing, waiting, walking, sitting down, sitting, standing up.
// ?people=legacy keeps the earlier stylised bodies.
export const REAL_PEOPLE = new URLSearchParams(location.search).get('people') !== 'legacy'
// Everyday Baku: young men in black (the "qaqa" look), older men in flat caps,
// office workers, students, grandmothers in headscarves, women of every age.
const PEOPLE = ['m1', 'f1', 'm2', 'f2', 'm3', 'f3', 'm4', 'f4', 'm5', 'f5', 'm6', 'm7',
  'q1', 'q2', 'q3', 'o1', 'o2', 'w1', 'w2', 's1', 's2', 's3', 'n1', 'n2', 'b1', 'b2', 'g1', 'g2', 'k1', 'k2']
const WOMEN = new Set(['f1', 'f2', 'f3', 'f4', 'f5', 'n1', 'n2', 'b1', 'b2', 'g1', 'g2', 'k1', 'k2'])
let real: Promise<Person[]> | null = null
function loadRealPeople(): Promise<Person[]> {
  if (real) return real
  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'people/'
  // Motion is retargeted twice, onto a man's and onto a woman's skeleton:
  // played on the other build, the wider hips turn a woman's knees inward.
  // Bump when the people are rebuilt: the server caches .glb files for a week.
  const v = '?v=3'
  real = Promise.all([loader.loadAsync(base + 'anims.glb' + v), loader.loadAsync(base + 'anims-f.glb' + v), ...PEOPLE.map(n => loader.loadAsync(base + n + '.glb' + v))])
    .then(([anims, animsF, ...people]) => people.map((p, i) => {
      p.scene.traverse(o => {
        if (!(o instanceof T.Mesh)) return
        const m = o.material as T.MeshStandardMaterial
        // Hair, brows and lashes are cut-outs in the same texture as the rest.
        m.transparent = false; m.alphaTest = .5; m.depthWrite = true
        m.name = 'Person'
      })
      return { scene: p.scene, animations: WOMEN.has(PEOPLE[i]) ? animsF.animations : anims.animations }
    }))
  return real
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
  if (REAL_PEOPLE) return loadRealPeople()
  if (cache) return cache
  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'mosaics/'
  const parts = [...new Set(LOOKS.flatMap(l => l[1]))]
  cache = Promise.all([
    loader.loadAsync(base + 'person-m.glb'), loader.loadAsync(base + 'person-f.glb'), loader.loadAsync(base + 'person-anims.glb'),
    ...parts.map(n => loader.loadAsync(base + 'person-' + n + '.glb')),
  ]).then(([m, f, a, ...hairs]) => {
    // Rotation only, plus the pelvis moving: the library's own bone
    // lengths would stretch these bodies.
    // Rest (bind) rotation of every bone, by name.
    const rest = new Map<string, T.Quaternion>()
    m.scene.traverse(o => { if ((o as T.Bone).isBone) rest.set(o.name, o.quaternion.clone()) })
    const clips = a.animations.map(c => {
      const k = c.clone()
      k.tracks = k.tracks.filter(t => !t.name.endsWith('.position') || /^(pelvis|root)\./.test(t.name))
      if (k.name === 'Idle') relax(k)
      if (k.name === 'Idle' || k.name === 'Walk') openHands(k, rest)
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
