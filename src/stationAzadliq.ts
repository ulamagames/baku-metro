import * as T from 'three'
import { box, rod, paint, label, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Azadlıq prospekti, Baku Metro (opened 30 December 2009).
// Baku Metro's FIRST single-vault (column-free!) station:
// - Wide elliptical bright white concrete barrel vault spanning track wall to
//   track wall (ZERO platform columns — huge airy civic volume!);
// - Signature multi-tier metallic high-tech chandeliers hanging down the center;
// - Crisp cool-grey & cream polished granite floor with Azerbaijani diamond borders.

const SPRING_Y = 3.55
const CROWN_Y = 6.90
const darkPlinth = paint(0x282c32, .32, .1)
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
  const marble = stoneMat('#e5e0d4', 2009, .28)
  const pylonMarble = marble
  const trackMarble = stoneMat('#d8dce0', 2010, .28)
  const floor = stoneMat('#6e7278', 2011, .38)
  const sideFloor = stoneMat('#666a70', 2012, .38)
  const passageFloor = stoneMat('#767a80', 2013, .38)
  const edgeStone = stoneMat('#e2e0da', 2014, .32)
  const plinthStone = stoneMat('#2b2f35', 2015, .32)
  const plaster = paint(0xf2f4f6, .8, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f5f7, roughness: .78, side: T.DoubleSide })
  const ribs = paint(0xd8dde2, .42, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function azadliqMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#19324a'); g.addColorStop(.5, '#254a6c'); g.addColorStop(1, '#122233')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#d4b264'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    c.fillStyle = '#eef4fa'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 94px Georgia, serif'
    c.fillText('AZADLIQ', 512, 430)
    c.fillText('PROSPEKTİ', 512, 540)
    c.fillStyle = '#d4b264'; c.font = '600 44px Arial, sans-serif'; c.fillText('2009', 512, 680)
  })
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
  const f = materialsAzadliq()
  const g = new T.Group()
  g.name = 'Azadlıq prospekti'
  root.add(g)

  const L = hall.platformEnd
  // Wide open column-free island platform floor.
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const creamBand = paint(0xe8e3d9, .3, .04)
  for (const s of [-1, 1]) {
    box(g, creamBand, s * 4.4, .002, 0, .28, .004, 2 * L)
    box(g, goldTrim, s * 2.1, .002, 0, .14, .004, 2 * L)
  }
  for (let z = -38; z <= 38; z += 7.6) {
    box(g, creamBand, 0, .0025, z, 2 * hall.pylon, .004, .24)
    if (z + 7.6 <= 39) {
      box(g, creamBand, 0, .003, z + 3.8, 2.1, .004, 2.1, 0, Math.PI / 4, 0)
    }
  }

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
    g.add(new T.Mesh(new T.TubeGeometry(curve, 32, .12, 8, false), f.ribs))
  }

  // Iconic multi-tier high-tech chandeliers hanging along the unobstructed vault axis.
  for (const cz of [-30, -15, 0, 15, 30]) {
    addHighTechChandelier(g, cz)
  }
  for (const s of [-1, 1]) {
    box(g, goldTrim, s * (hall.wall - .03), 3.42, 0, .06, .16, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, SPRING_Y + 1.65, darkPlinth, azadliqMural(), 'Azadlıq prospekti', '7-ci mikrorayon')
  // Keep top of central service/exit blocks sealed cleanly to the high barrel vault.
  for (const z of [-47, 47]) {
    box(g, f.vault, 0, (SPRING_Y + 1.65 + CROWN_Y) / 2, z, 2 * hall.pylon, CROWN_Y - (SPRING_Y + 1.65), 8)
  }
  sideHalls(g, f, stationNameplate('AZADLIQ PROSPEKTİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: SPRING_Y + .15, here: 'Azadlıq prospekti' })
  track(g, f)
  tunnels(g, f, SPRING_Y + .15)
  platformEndGates(g)
}
