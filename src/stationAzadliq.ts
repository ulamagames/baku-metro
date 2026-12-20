import * as T from 'three'
import { box, rod, paint, label, random, block } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Azadlıq prospekti, Baku Metro (opened 30 December 2009).
// Baku Metro's FIRST single-vault (column-free!) station:
// - Wide elliptical bright white concrete barrel vault spanning track wall to
//   track wall (ZERO platform columns — huge airy civic volume!);
// - Signature multi-tier metallic high-tech chandeliers hanging down the center;
// - Crisp cool-grey & cream polished granite floor with Azerbaijani diamond borders.

const SPRING_Y = 3.55
const CROWN_Y = 6.90
const darkPlinth = paint(0x3a2a22, .32, .1)
const steel = paint(0xbac2ca, .26, .84)
const goldTrim = new T.MeshStandardMaterial({ color: 0xcfa34c, emissive: 0x332508, emissiveIntensity: .25, roughness: .36, metalness: .35 })
const hiTechGlow = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xf2f7ff, emissiveIntensity: 4.5, roughness: .22,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function stoneMat(hex: string, seed: number, rough = .36) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(30,34,40,0.18)' : 'rgba(220,224,230,0.15)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(42,46,52,0.28)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = rough; m.metalness = .04; m.envMapIntensity = .04
  return tileMat(m)
}

function materialsAzadliq() {
  const base = baseMaterials()
  const marble = stoneMat('#e6dcc6', 2009, .28)
  const pylonMarble = marble
  const trackMarble = stoneMat('#e3d8c2', 2010, .28)
  const floor = stoneMat('#e8dcc4', 2011, .26)
  const sideFloor = stoneMat('#e2d5bc', 2012, .28)
  const passageFloor = stoneMat('#e4d8c0', 2013, .28)
  const edgeStone = stoneMat('#e2e0da', 2014, .32)
  const plinthStone = stoneMat('#2b2f35', 2015, .32)
  const plaster = paint(0xf2f4f6, .8, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f5f7, roughness: .78, side: T.DoubleSide })
  const ribs = paint(0xd8dde2, .42, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function singleVaultGeometry(length: number, segs = 40) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let zi = 0; zi <= 1; zi++) {
    const z = zi === 0 ? -length / 2 : length / 2
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI * (i / segs)
      const x = Math.cos(a) * hall.wall
      const y = SPRING_Y + Math.sin(a) * (CROWN_Y - SPRING_Y)
      pos.push(x, y, z)
      uv.push(i / segs * 6, zi * 12)
    }
  }
  const stride = segs + 1
  for (let i = 0; i < segs; i++) {
    const a = i, b = i + 1, c = stride + i, d = stride + i + 1
    idx.push(a, c, b, b, c, d)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function addVaultEndLunette(root: T.Group, mat: T.Material, z: number, facingIn: number) {
  const s = new T.Shape()
  s.moveTo(-hall.wall, SPRING_Y)
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI * (1 - i / 32)
    s.lineTo(Math.cos(a) * hall.wall, SPRING_Y + Math.sin(a) * (CROWN_Y - SPRING_Y))
  }
  s.closePath()
  const m = new T.Mesh(new T.ShapeGeometry(s, 4), mat)
  m.position.set(0, 0, z)
  if (facingIn < 0) m.rotation.y = Math.PI
  root.add(m)
}

function addHighTechChandelier(root: T.Group, z: number) {
  // Dramatic multi-tier modern chandelier suspended from the single-vault crown.
  rod(root, steel, 0, CROWN_Y, z, 0, CROWN_Y - 1.5, z, .04, 10)
  for (const [r, yOff, w] of [[2.2, 1.35, .14], [1.45, 1.72, .12], [.75, 2.02, .1]] as const) {
    const y = CROWN_Y - yOff
    const ring = new T.Mesh(new T.TorusGeometry(r, w * .55, 8, 28), steel)
    ring.rotation.x = Math.PI / 2; ring.position.set(0, y, z); root.add(ring)
    const glow = new T.Mesh(new T.CylinderGeometry(r - .06, r - .06, .08, 28, 1, true), hiTechGlow)
    glow.position.set(0, y - .04, z); root.add(glow)
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3
      rod(root, goldTrim, Math.cos(a) * r, CROWN_Y - .35, z + Math.sin(a) * r,
        Math.cos(a) * r, y, z + Math.sin(a) * r, .016, 6)
    }
  }
}

export async function buildAzadliq(root: T.Group) {
  const muralMat = await photo('azadliq-mural', .38)
  const f = materialsAzadliq()
  const g = new T.Group()
  g.name = 'Azadlıq prospekti'
  root.add(g)

  const L = hall.platformEnd
  // Wide open column-free island platform floor.
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  // First-pass grey floor bands, kept but off: the photos show cream marble
  // with brown bands sweeping into ovals round star medallions.
  const creamBand = paint(0xe8e3d9, .3, .04)
  if (false) {
    for (const s of [-1, 1]) {
      box(g, creamBand, s * 4.4, .002, 0, .28, .004, 2 * L)
      box(g, goldTrim, s * 2.1, .002, 0, .14, .004, 2 * L)
    }
    for (let z = -38; z <= 38; z += 7.6) {
      box(g, creamBand, 0, .0025, z, 2 * hall.pylon, .004, .24)
      if (z + 7.6 <= 39) box(g, creamBand, 0, .003, z + 3.8, 2.1, .004, 2.1, 0, Math.PI / 4, 0)
    }
  }
  floorInlays(g, L)

  // Sweeping column-free elliptical barrel vault + transverse accent ribs.
  g.add(new T.Mesh(singleVaultGeometry(2 * L), f.vault))
  addVaultEndLunette(g, f.vault, -L, 1)
  addVaultEndLunette(g, f.vault, L, -1)
  for (let z = -42; z <= 42; z += 6) {
    const pts: T.Vector3[] = []
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI * (i / 32)
      pts.push(new T.Vector3(Math.cos(a) * (hall.wall - .08), SPRING_Y + Math.sin(a) * (CROWN_Y - SPRING_Y - .08), z))
    }
    const curve = new T.CatmullRomCurve3(pts)
    g.add(new T.Mesh(new T.TubeGeometry(curve, 32, .05, 8, false), f.vault))
  }

  // Iconic multi-tier high-tech chandeliers hanging along the unobstructed vault axis.
  // Crystal flower chandeliers after the photos (the ring design is kept off).
  for (const cz of [-30, -15, 0, 15, 30]) {
    if (false) { addHighTechChandelier(g, cz); addCrystalFlower(g, cz) }
    addCrystalFrame(g, cz)
  }
  for (const s of [-1, 1]) {
    box(g, goldTrim, s * (hall.wall - .03), 3.42, 0, .06, .16, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, SPRING_Y + 1.65, darkPlinth, muralMat, 'Azadlıq prospekti', '7-ci mikrorayon')
  // Keep top of central service/exit blocks sealed cleanly to the high barrel vault.
  // Only over the flank blocks: over the exit it would close the stairwell.
  for (const z of [-47, 47]) for (const sx of [-1, 1]) {
    const x0 = z < 0 ? 0 : 3.35
    box(g, f.vault, sx * (x0 + hall.pylon) / 2, (SPRING_Y + 1.65 + CROWN_Y) / 2, z, hall.pylon - x0, CROWN_Y - (SPRING_Y + 1.65), 8)
  }
  benchesAndEmblems(g)
  sideHalls(g, f, stationNameplate('AZADLIQ PROSPEKTİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: SPRING_Y + .15, here: 'Azadlıq prospekti' })
  track(g, f)
  tunnels(g, f, SPRING_Y + .15)
  platformEndGates(g)
}

// Brown granite inlays in the cream floor, after the photos: an eight-point
// star medallion under each chandelier, framed by a ring, and brown bands
// sweeping into pointed ovals that meet between the medallions.
function floorInlays(g: T.Group, L: number) {
  const brown = paint(0x6b4a36, .3, .06), beige = paint(0xc9ab88, .3, .05), cream = paint(0xf0e8d8, .28, .04)
  for (const m of [brown, beige, cream]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }
  const flat = (geo: T.BufferGeometry, mat: T.Material, x: number, z: number, y: number, rz = 0) => {
    const m = new T.Mesh(geo, mat); m.rotation.set(-Math.PI / 2, 0, rz); m.position.set(x, y, z); g.add(m); return m
  }
  const band = (pts: T.Vector2[], width: number, y: number) => {
    const pos: number[] = [], idx: number[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
      const t = new T.Vector2(b.x - a.x, b.y - a.y).normalize(), n = new T.Vector2(-t.y, t.x).multiplyScalar(width / 2)
      pos.push(p.x + n.x, y, p.y + n.y, p.x - n.x, y, p.y - n.y)
      if (i) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1)
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
    g.add(new T.Mesh(geo, brown))
  }
  const meds = [-30, -15, 0, 15, 30]
  for (const z of meds) {
    flat(new T.RingGeometry(2.35, 2.55, 72), brown, 0, z, .008)
    flat(new T.CircleGeometry(1.6, 64), beige, 0, z, .009)
    const star = new T.Shape()
    for (let k = 0; k < 16; k++) {
      const r = k % 2 ? .85 : 1.5, t = k / 16 * Math.PI * 2
      k ? star.lineTo(Math.cos(t) * r, Math.sin(t) * r) : star.moveTo(r, 0)
    }
    flat(new T.ShapeGeometry(star), cream, 0, z, .011)
    flat(new T.CircleGeometry(.45, 32), brown, 0, z, .013)
  }
  const tips = [-L + 5, -22.5, -7.5, 7.5, 22.5, L - 5]
  for (let i = 0; i < tips.length - 1; i++) for (const s of [-1, 1]) {
    const pts: T.Vector2[] = []
    for (let k = 0; k <= 40; k++) {
      const t = k / 40
      pts.push(new T.Vector2(s * 3.4 * Math.pow(Math.sin(Math.PI * t), .75), tips[i] + (tips[i + 1] - tips[i]) * t))
    }
    band(pts, .14, .007)
  }
  for (const s of [-1, 1]) band([new T.Vector2(s * 5.2, -L + 2), new T.Vector2(s * 5.2, L - 2)], .1, .007)
}

// Benches of warm wood round a stone pedestal with a train-time monitor on
// a steel post (between the chandeliers), and dark eight-point star
// emblems on the track walls.
function benchesAndEmblems(g: T.Group) {
  const stone = paint(0xe6dccb, .3, .04), wood = paint(0xa4532c, .45, .05)
  for (const z of [-22.5, -7.5, 7.5, 22.5]) {
    box(g, stone, 0, .42, z, .7, .84, 1.7)
    for (const s of [-1, 1]) {
      box(g, wood, s * .62, .44, z, .55, .1, 1.9)
      box(g, wood, s * .62, .22, z, .5, .34, 1.8)
    }
    rod(g, steel, 0, .84, z, 0, 2.1, z, .07, 12)
    box(g, darkPlinth, 0, 2.45, z, .14, .72, 1.2)
    const screen = label(512, 300, c => {
      c.fillStyle = '#eef3fb'; c.fillRect(0, 0, 512, 300)
      c.fillStyle = '#1d4f9c'; c.fillRect(0, 0, 512, 40)
      c.fillStyle = '#fff'; c.font = '700 22px Arial'; c.textBaseline = 'middle'; c.fillText('Azadlıq prospekti', 16, 21)
      c.fillStyle = '#1d2230'; c.font = '600 24px Arial'
      for (const [i, t] of ['Növbəti qatar · Next train', 'Dərnəgül  1:40', 'Xətai  3:05'].entries()) c.fillText(t, 20, 90 + i * 60)
    }, 1)
    for (const f of [-1, 1]) {
      const m = new T.Mesh(new T.PlaneGeometry(1.1, .62), screen)
      m.position.set(f * .072, 2.45, z); m.rotation.y = f * Math.PI / 2; g.add(m)
    }
    block(0, z, 1.8, 2, 1.2)
  }
  const emblem = label(256, 256, c => {
    c.clearRect(0, 0, 256, 256)
    c.strokeStyle = '#3a2a22'; c.lineWidth = 12
    for (const r of [0, Math.PI / 4]) {
      c.save(); c.translate(128, 128); c.rotate(r); c.strokeRect(-78, -78, 156, 156); c.restore()
    }
  })
  emblem.alphaTest = .5; emblem.transparent = false
  for (const s of [-1, 1]) for (let z = -40; z <= 40; z += 13.3) {
    const m = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), emblem)
    m.position.set(s * (hall.wall - .02), 2.2, z); m.rotation.y = -s * Math.PI / 2; g.add(m)
  }
}

// A wide, flat crystal flower: two tiers of glowing radial petals round a
// bright core, a fringe of crystal drops, hung close under the crown.
const petalGlow = new T.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xfff3dc, emissiveIntensity: 1.6, roughness: .2, metalness: .1 })
const crystal = new T.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0xdde6f0, emissiveIntensity: .5, roughness: .05, metalness: .3 })
function addCrystalFlower(root: T.Group, z: number) {
  const grp = new T.Group(); grp.position.set(0, CROWN_Y - .55, z); root.add(grp)
  rod(grp, steel, 0, .55, 0, 0, .1, 0, .03, 8)
  const petal = new T.SphereGeometry(1, 16, 8)
  for (const [n, r, len, wid, y, tilt] of [[18, 1.55, 1.05, .32, 0, .16], [12, .95, .72, .28, -.22, .24]] as const) {
    for (let k = 0; k < n; k++) {
      const a = (k + (n === 12 ? .5 : 0)) / n * Math.PI * 2
      const m = new T.Mesh(petal, petalGlow)
      m.scale.set(len, .05, wid)
      m.position.set(Math.cos(a) * r, y, Math.sin(a) * r)
      m.rotation.set(0, -a, tilt)
      grp.add(m)
    }
  }
  const core = new T.Mesh(new T.SphereGeometry(.42, 24, 12), petalGlow); core.scale.y = .45; core.position.y = -.3; grp.add(core)
  const drop = new T.SphereGeometry(.035, 8, 6)
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * Math.PI * 2, r = 2.45
    for (let j = 0; j < 3; j++) {
      const d = new T.Mesh(drop, crystal); d.position.set(Math.cos(a) * r, -.08 - j * .09, Math.sin(a) * r); grp.add(d)
    }
  }
}

// The chandeliers in the photos: a flat steel frame (an elongated octagon
// with spokes to a centre ring) hung under the crown, crystal strands
// falling from its rim and spokes, and glowing glass bowls inside.
const bowlGlow = new T.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xffeed6, emissiveIntensity: 1.25, roughness: .25 })
function addCrystalFrame(root: T.Group, z: number) {
  const y0 = CROWN_Y - 1.05
  const grp = new T.Group(); grp.position.set(0, y0, z); root.add(grp)
  const rx = 2.3, rz = 1.45
  const rim: T.Vector3[] = []
  for (let k = 0; k < 8; k++) {
    const a = (k + .5) / 8 * Math.PI * 2
    rim.push(new T.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz))
  }
  for (let k = 0; k < 8; k++) {
    const a = rim[k], b = rim[(k + 1) % 8]
    rod(grp, steel, a.x, a.y, a.z, b.x, b.y, b.z, .028, 6)
    rod(grp, steel, a.x * .3, .06, a.z * .3, a.x, 0, a.z, .018, 6)
    // Strands of crystal drops along this rim segment.
    for (let t = .1; t < 1; t += .2) {
      const p = a.clone().lerp(b, t)
      for (let j = 1; j <= 4; j++) {
        const d = new T.Mesh(dropGeo, crystal); d.position.set(p.x, -j * .085, p.z); grp.add(d)
      }
    }
  }
  const ring = new T.Mesh(new T.TorusGeometry(.7, .025, 6, 32), steel); ring.rotation.x = Math.PI / 2; ring.position.y = .06; grp.add(ring)
  // Hangers to the vault at four rim corners.
  for (const k of [1, 3, 5, 7]) rod(root, steel, rim[k].x, y0, z + rim[k].z, rim[k].x * .8, CROWN_Y - .02, z + rim[k].z * .8, .012, 4)
  for (const bx of [-1.1, 0, 1.1]) {
    const bowl = new T.Mesh(new T.SphereGeometry(.34, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bowlGlow)
    bowl.position.set(bx, -.05, 0); grp.add(bowl)
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2
      for (let j = 1; j <= 3; j++) {
        const d = new T.Mesh(dropGeo, crystal); d.position.set(bx + Math.cos(a) * .4, -.08 - j * .08, Math.sin(a) * .4); grp.add(d)
      }
    }
  }
}
const dropGeo = new T.OctahedronGeometry(.03, 0)
