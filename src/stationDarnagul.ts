import * as T from 'three'
import { box, paint, label, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Dərnəgül, Baku Metro (opened 29 June 2011; northern terminus of the Green Line).
// Baku Metro's SECOND single-vault (column-free!) station:
// - Sweeping bright white barrel vault lined with a German suspended slatted
//   ceiling system carrying soft uniform linear LED strips;
// - Classic marble & granite finishes with turquoise/gold Azerbaijani "buta"
//   national ornamental panels along the track walls.

const SPRING_Y = 3.55
const CROWN_Y = 6.90
const darkPlinth = paint(0x1f262e, .32, .1)
const tealAccent = new T.MeshStandardMaterial({ color: 0x1d7d78, roughness: .32, metalness: .16 })
const goldTrim = new T.MeshStandardMaterial({ color: 0xcfa34c, emissive: 0x332508, emissiveIntensity: .25, roughness: .36, metalness: .35 })
const linearLed = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 4.0, roughness: .28,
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
      c.fillStyle = r() < .5 ? 'rgba(26,34,40,0.18)' : 'rgba(220,228,232,0.16)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(40,48,54,0.28)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = rough; m.metalness = .04; m.envMapIntensity = .04
  return tileMat(m)
}

function butaOrnamentMat() {
  return label(1024, 256, c => {
    c.fillStyle = '#e7edf0'; c.fillRect(0, 0, 1024, 256)
    c.strokeStyle = '#1d7d78'; c.lineWidth = 6; c.strokeRect(6, 6, 1012, 244)
    for (let i = 0; i < 8; i++) {
      const cx = 68 + i * 126, cy = 132
      c.fillStyle = i % 2 === 0 ? '#1d7d78' : '#c99c42'
      c.beginPath()
      c.ellipse(cx, cy + 16, 26, 48, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.arc(cx + 12, cy - 32, 16, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#f2f5f7'
      c.beginPath(); c.ellipse(cx, cy + 18, 10, 22, 0, 0, Math.PI * 2); c.fill()
    }
  })
}

function materialsDarnagul() {
  const base = baseMaterials()
  const marble = stoneMat('#eae7df', 2011, .28)
  const pylonMarble = marble
  const trackMarble = stoneMat('#dce2e6', 2012, .28)
  const floor = stoneMat('#767b82', 2013, .38)
  const sideFloor = stoneMat('#6c7178', 2014, .38)
  const passageFloor = stoneMat('#7d828a', 2015, .38)
  const edgeStone = stoneMat('#e5e3dd', 2016, .32)
  const plinthStone = stoneMat('#232a32', 2017, .32)
  const plaster = paint(0xf0f4f6, .8, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f6f8, roughness: .78, side: T.DoubleSide })
  const ribs = paint(0xcbd3da, .38, .12)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function darnagulMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#103c3c'); g.addColorStop(.5, '#1b6461'); g.addColorStop(1, '#0c2929')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#d8b464'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    // Stylized golden buta emblem celebrating Azerbaijani heritage.
    c.fillStyle = '#d8b464'
    c.beginPath(); c.ellipse(512, 360, 68, 120, 0, 0, Math.PI * 2); c.fill()
    c.beginPath(); c.arc(544, 240, 38, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#1b6461'
    c.beginPath(); c.ellipse(512, 368, 30, 56, 0, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#f2f7f6'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 100px Georgia, serif'; c.fillText('DƏRNƏGÜL', 512, 680)
    c.fillStyle = '#d8b464'; c.font = '600 44px Arial, sans-serif'; c.fillText('2011', 512, 800)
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

export async function buildDarnagul(root: T.Group) {
  const f = materialsDarnagul()
  const g = new T.Group()
  g.name = 'Dərnəgül'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const creamBand = paint(0xe8e5dd, .3, .04)
  for (const s of [-1, 1]) {
    box(g, tealAccent, s * 4.2, .002, 0, .28, .004, 2 * L)
    box(g, creamBand, s * 4.5, .002, 0, .14, .004, 2 * L)
  }
  for (let z = -38; z <= 38; z += 7.6) {
    box(g, creamBand, 0, .0025, z, 2 * hall.pylon, .004, .22)
  }

  // Sweeping column-free white barrel vault + modern suspended linear ceiling plane.
  g.add(new T.Mesh(singleVaultGeometry(2 * L), f.vault))
  addVaultEndLunette(g, f.vault, -L, 1)
  addVaultEndLunette(g, f.vault, L, -1)
  const suspY = 5.45
  box(g, f.ribs, 0, suspY, 0, 12.6, .16, 2 * L - 6)
  for (const x of [-4.4, -1.6, 1.6, 4.4]) {
    box(g, linearLed, x, suspY - .09, 0, .42, .04, 2 * L - 10)
  }
  for (let z = -42; z <= 42; z += 6) {
    box(g, tealAccent, 0, suspY - .085, z, 12.6, .06, .18)
  }

  // Turquoise & gold "buta" ornamental relief bands in clear bays along both track walls.
  const buta = butaOrnamentMat()
  const bays: [number, number][] = [[-30.9, 6.2], [-14.0, 5.2], [0, 8.0], [14.0, 5.2], [30.9, 6.2]]
  for (const s of [-1, 1]) {
    box(g, goldTrim, s * (hall.wall - .03), 3.42, 0, .06, .14, 2 * L)
    for (const [bz, bw] of bays) {
      const p = new T.Mesh(new T.PlaneGeometry(bw, .92), buta)
      p.position.set(s * (hall.wall - .035), 2.74, bz)
      p.rotation.y = -s * Math.PI / 2
      g.add(p)
    }
  }

  shallowEndBlocksAndStairs(g, f, SPRING_Y + 1.65, darkPlinth, darnagulMural(), 'Süleyman Sani Axundov küç.', 'Dərnəgül')
  // Seal upper end blocks flush against the barrel vault crown.
  for (const z of [-47, 47]) {
    box(g, f.vault, 0, (SPRING_Y + 1.65 + CROWN_Y) / 2, z, 2 * hall.pylon, CROWN_Y - (SPRING_Y + 1.65), 8)
  }
  sideHalls(g, f, stationNameplate('DƏRNƏGÜL'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: SPRING_Y + .15, here: 'Dərnəgül' })
  track(g, f)
  tunnels(g, f, SPRING_Y + .15)
  platformEndGates(g)
}
