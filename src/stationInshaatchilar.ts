import * as T from 'three'
import { box, rod, ball, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  doorRed, steel, tube,
} from './baku'

// İnşaatçılar, Baku Metro (opened 31 December 1985).
// Built 1:1 from real interior & exit photographs:
// - Tapering wider-at-the-top warm cream-beige marble pillars supporting
//   white transverse ceiling beams;
// - Cool grey polished granite floor with crisp white marble stepped
//   geometric zigzag border inlays (exact real floor motif);
// - Track walls: dark grey-brown granite plinth, heavily veined blue-grey &
//   white square marble tiles, crisp pale blue-white plaster upper wall;
// - Warm bronze octagonal pendant chandeliers down the central nave;
// - Rectangular coffered exit hall: grey stone staircase on the left,
//   two narrow escalators on the right, silver cylindrical glass dispatcher
//   booth (budka) in front of the escalators, dark marble flank walls with
//   cream cap rails, and hanging white backlit sign overhead.

const CEIL = 5.10
const COL_X = 4.65
const darkPlinth = paint(0x3a3633, .38, .08)
const creamStrip = paint(0xe6e1d7, .28, .04)
const bronze = paint(0x9c7238, .36, .88)
const boothGlass = new T.MeshStandardMaterial({
  color: 0xbdd0dc, roughness: .08, metalness: .25, transparent: true, opacity: .34, depthWrite: false,
})
const chandelierGlow = new T.MeshStandardMaterial({
  color: 0xfff6e0, emissive: 0xffdf9e, emissiveIntensity: 3.8, roughness: .35,
})
const coolTube = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xf2f7ff, emissiveIntensity: 4.5, roughness: .25,
})

function tileRepeat(m: T.MeshStandardMaterial, rx: number, ry: number) {
  if (m.map) {
    m.map.wrapS = m.map.wrapT = T.RepeatWrapping
    m.map.repeat.set(rx, ry)
  }
  return m
}

// Cool grey granite floor texture (matching real İnşaatçılar photos, zero brown cast).
function coolGraniteMat(baseHex: string, rx = 1, ry = 1) {
  const m = label(512, 512, c => {
    c.fillStyle = baseHex; c.fillRect(0, 0, 512, 512)
    const r = random(31)
    for (let i = 0; i < 6500; i++) {
      const v = r()
      c.fillStyle = v < .45 ? 'rgba(40,42,46,0.22)' : v < .8 ? 'rgba(180,184,190,0.18)' : 'rgba(220,224,228,0.16)'
      const s = 1 + r() * 3
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    // Crisp square granite slab joints.
    c.strokeStyle = 'rgba(42,44,48,0.28)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .3; m.metalness = .04; m.envMapIntensity = .14
  return tileRepeat(m, rx, ry)
}

// Blue-grey & white heavily veined marble square tiles (matching real track wall photo).
function blueGreyMarbleMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#c8cfd6'; c.fillRect(0, 0, 512, 512)
    const r = random(88)
    const tile = 128
    for (let tx = 0; tx < 4; tx++) for (let ty = 0; ty < 4; ty++) {
      const x0 = tx * tile, y0 = ty * tile
      const shade = 178 + Math.floor(r() * 44)
      c.fillStyle = `rgb(${shade - 6},${shade},${shade + 8})`
      c.fillRect(x0, y0, tile, tile)
      // Diagonal blue-grey and charcoal mineral veins inside each tile.
      c.save(); c.beginPath(); c.rect(x0, y0, tile, tile); c.clip()
      const dir = r() < .5 ? 1 : -1
      for (let v = 0; v < 5; v++) {
        c.strokeStyle = v % 2 === 0 ? 'rgba(72,82,96,0.34)' : 'rgba(244,247,250,0.52)'
        c.lineWidth = 2 + r() * 7
        const sy = y0 + r() * tile
        c.beginPath()
        c.moveTo(x0 - 10, sy)
        c.bezierCurveTo(x0 + tile * .35, sy + dir * (r() * 34 - 17), x0 + tile * .7, sy + dir * (r() * 42 - 21), x0 + tile + 10, sy + dir * (r() * 55 - 15))
        c.stroke()
      }
      c.restore()
      c.strokeStyle = 'rgba(70,74,80,0.42)'; c.lineWidth = 2
      c.strokeRect(x0, y0, tile, tile)
    }
  })
  m.roughness = .26; m.metalness = .05
  return tileRepeat(m, 1, 1)
}

// Warm cream-beige marble for the tapered columns (matching real hall photo).
function creamPillarMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#ddd3c5'; c.fillRect(0, 0, 512, 512)
    const r = random(54)
    for (let v = 0; v < 28; v++) {
      c.strokeStyle = v % 2 === 0 ? 'rgba(164,146,126,0.22)' : 'rgba(250,245,238,0.35)'
      c.lineWidth = 2 + r() * 8
      const x = r() * 512
      c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r() * 40 - 20, 170, x + r() * 40 - 20, 340, x + r() * 30 - 15, 512); c.stroke()
    }
    c.strokeStyle = 'rgba(110,98,84,0.32)'; c.lineWidth = 3
    for (let y = 128; y < 512; y += 128) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke()
    }
  })
  m.roughness = .28; m.metalness = .04
  return m
}

// Dark grey-brown polished marble for the exit flank walls & staircase parapet.
function darkExitMarbleMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#4e4844'; c.fillRect(0, 0, 512, 512)
    const r = random(19)
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * 256, y0 = ty * 128
      const d = Math.floor(r() * 18) - 9
      c.fillStyle = `rgb(${78 + d},${72 + d},${68 + d})`
      c.fillRect(x0, y0, 256, 128)
      c.strokeStyle = 'rgba(28,26,24,0.55)'; c.lineWidth = 3
      c.strokeRect(x0, y0, 256, 128)
    }
    for (let i = 0; i < 1600; i++) {
      c.fillStyle = r() < .5 ? 'rgba(255,250,242,0.06)' : 'rgba(16,14,12,0.12)'
      c.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2)
    }
  })
  m.roughness = .28; m.metalness = .06
  return tileRepeat(m, 1, 1)
}

function materialsInshaatchilar() {
  const base = baseMaterials()
  const marble = creamPillarMat()
  const pylonMarble = creamPillarMat()
  const trackMarble = blueGreyMarbleMat()
  const floor = coolGraniteMat('#7a7d81', 1, 1)
  const sideFloor = coolGraniteMat('#707478', 1, 1)
  const passageFloor = coolGraniteMat('#7f8286', 1, 1)
  const edgeStone = coolGraniteMat('#dad6ce', 1, 1)
  const plinthStone = darkExitMarbleMat()
  const plaster = paint(0xe3ebf0, .78, 0)
  const vault = paint(0xf2f4f6, .8, 0)
  const ribs = paint(0xe6e5e0, .42, .04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function buildersMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#2e353d'); g.addColorStop(0.5, '#45505c'); g.addColorStop(1, '#242a30')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#c9a252'; c.lineWidth = 16; c.strokeRect(36, 36, 952, 952)
    c.fillStyle = '#f4e6c4'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 84px Georgia, serif'; c.fillText('İNŞAATÇILAR', 512, 480)
    c.fillStyle = '#c9a252'; c.font = '600 46px Arial, sans-serif'; c.fillText('1985', 512, 600)
  })
}

function servicePlate() {
  return label(256, 96, c => {
    c.fillStyle = '#22262b'; c.fillRect(0, 0, 256, 96)
    c.strokeStyle = '#d4b468'; c.lineWidth = 6; c.strokeRect(4, 4, 248, 88)
    c.fillStyle = '#f4f4f0'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 30px Arial, sans-serif'; c.fillText('XİDMƏTİ', 128, 48)
  })
}

function buildInshaatchilarExit(root: T.Group, f: ReturnType<typeof materialsInshaatchilar>) {
  const depth = hall.platformEnd - hall.hallEnd
  const deadZ = -(hall.hallEnd + depth / 2)
  const exitZ = hall.hallEnd + depth / 2
  const darkWall = darkExitMarbleMat()
  const creamCap = paint(0xe8e3d9, .28, .05)
  const stepMat = coolGraniteMat('#8c8f92', 2, 1)
  const treadMat = paint(0x3a3e44, .55, .6)
  const budkaMetal = paint(0x9ca3a9, .28, .82)

  // Dead-end service room block (z = -51..-43).
  box(root, darkWall, 0, CEIL / 2, deadZ, 2 * hall.pylon, CEIL, depth)
  box(root, darkPlinth, 0, .09, deadZ, 2 * hall.pylon + .04, .18, depth + .04)
  block(0, deadZ, 2 * hall.pylon, depth, CEIL)
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2, 3.8), buildersMural())
  panelMesh.position.set(0, 2.5, -hall.hallEnd + .02)
  root.add(panelMesh)
  for (const x of [-2.2, 2.2]) {
    box(root, doorRed, x, 1.05, -hall.hallEnd + .025, 1, 2.1, .05)
    box(root, steel, x + (x < 0 ? .38 : -.38), 1.05, -hall.hallEnd + .065, .03, .18, .03)
    const s = new T.Mesh(new T.PlaneGeometry(.62, .22), servicePlate())
    s.position.set(x, 1.72, -hall.hallEnd + .055)
    root.add(s)
  }

  // Exit flanking blocks (x = ±3.2..±6.3, z = 43..51) clad in dark grey-brown marble.
  const hw = 3.2, flankW = hall.pylon - hw
  for (const s of [-1, 1]) {
    const fx = s * (hw + flankW / 2)
    box(root, darkWall, fx, CEIL / 2, exitZ, flankW, CEIL, depth)
    box(root, creamCap, fx, .12, exitZ, flankW + .04, .24, depth + .04)
    block(fx, exitZ, flankW, depth, CEIL)
  }

  // Rectangular white coffered exit opening (matching real photo — NO round arch).
  const z0 = hall.hallEnd, z1 = z0 + 1.5, z2 = z1 + 8.0, z3 = z2 + 4.5
  const rise = 3.6, shaftCeil = rise + 3.4
  floorPlane(root, f.passageFloor, -hw, hw, z0, z1, 0, 2)
  box(root, f.vault, 0, shaftCeil + .1, (z0 + z3) / 2, 2 * hw + .8, .2, z3 - z0)
  for (const s of [-1, 1]) {
    box(root, darkWall, s * (hw + .15), shaftCeil / 2, (z0 + z3) / 2, .3, shaftCeil, z3 - z0)
  }
  // White beams & twin recessed LED light strips above the exit landing.
  box(root, f.ribs, 0, CEIL - .22, z0 + .2, 2 * hw + .4, .44, .42)
  box(root, f.ribs, 0, CEIL - .22, z0 + 1.8, 2 * hw + .4, .44, .42)
  for (const dx of [-1.2, 1.2]) box(root, coolTube, dx, CEIL - .04, z0 + 1.0, 2.0, .05, .28)
  box(root, tube, 0, shaftCeil - .02, (z1 + z3) / 2, .55, .04, z3 - z1 - 1.2)

  // Left half (x = -3.2..-0.35): grey stone staircase with dark marble parapet & cream cap rail.
  const steps = 22, dz = (z2 - z1) / steps, dy = rise / steps
  const stairX = -1.78, stairW = 2.84
  for (let i = 0; i < steps; i++) {
    const sy = (i + .5) * dy, sz = z1 + (i + .5) * dz
    box(root, stepMat, stairX, sy, sz, stairW, dy, dz)
  }
  // Divider parapet wall between staircase (left) and escalators (right).
  box(root, darkWall, -.24, (rise + .8) / 2, (z1 + z2) / 2, .22, rise + .8, z2 - z1)
  rod(root, creamCap, -.24, .95, z1, -.24, rise + .95, z2, .075, 8)
  rod(root, steel, -hw + .16, .92, z1, -hw + .16, rise + .92, z2, .028, 8)
  for (let k = 0; k <= 4; k++) {
    const t = k / 4, py = t * rise, pz = z1 + t * (z2 - z1)
    rod(root, steel, -hw + .16, py, pz, -hw + .16, py + .92, pz, .02, 8)
  }

  // Right half (x = -0.1..+3.2): two narrow escalators side by side.
  for (const ex of [.82, 2.38]) {
    for (let i = 0; i < steps; i++) {
      const sy = (i + .5) * dy, sz = z1 + (i + .5) * dz
      box(root, treadMat, ex, sy, sz, 1.05, dy, dz)
    }
  }
  for (const bx of [.14, 1.60, 3.06]) {
    rod(root, paint(0x1f2226, .35, .15), bx, 1.02, z1 - .2, bx, rise + 1.02, z2, .048, 8)
    box(root, paint(0x889098, .3, .78), bx, (rise + .95) / 2, (z1 + z2) / 2, .18, rise * .42, z2 - z1)
  }
  // Stainless entry guard rails flanking the escalator landing.
  for (const gx of [.02, 3.16]) {
    rod(root, steel, gx, 0, z1 - .35, gx, .92, z1 - .35, .022, 8)
    rod(root, steel, gx, .92, z1 - .35, gx, .92, z1 + .45, .022, 8)
    rod(root, steel, gx, 0, z1 + .45, gx, .92, z1 + .45, .022, 8)
  }

  // Signature silver cylindrical glass-enclosed dispatcher booth (budka) right in front of escalators.
  const budkaX = .82, budkaZ = z1 - .58
  const baseCyl = new T.Mesh(new T.CylinderGeometry(.56, .58, 1.05, 24), budkaMetal)
  baseCyl.position.set(budkaX, .525, budkaZ); root.add(baseCyl)
  const rimLow = new T.Mesh(new T.CylinderGeometry(.6, .6, .08, 24), steel)
  rimLow.position.set(budkaX, 1.08, budkaZ); root.add(rimLow)
  const glassCyl = new T.Mesh(new T.CylinderGeometry(.55, .55, 1.15, 24, 1, true), boothGlass)
  glassCyl.position.set(budkaX, 1.68, budkaZ); root.add(glassCyl)
  const roofCyl = new T.Mesh(new T.CylinderGeometry(.62, .58, .12, 24), budkaMetal)
  roofCyl.position.set(budkaX, 2.31, budkaZ); root.add(roofCyl)
  block(budkaX, budkaZ, 1.2, 1.2, 2.4)

  // Hanging backlit white display sign suspended from the exit ceiling beams.
  const hangSign = label(768, 240, c => {
    c.fillStyle = '#f6fbff'; c.fillRect(0, 0, 768, 240)
    c.fillStyle = '#1e9b4b'; c.fillRect(0, 0, 24, 240)
    c.fillStyle = '#1b2028'; c.textAlign = 'left'; c.textBaseline = 'middle'
    c.font = '700 62px Arial, sans-serif'; c.fillText('ÇIXIŞ · EXIT', 58, 86)
    c.fillStyle = '#0f7a5c'; c.font = '600 42px Arial, sans-serif'; c.fillText('Şərifzadə küçəsi · Yasamal', 58, 166)
  }, 2.2)
  const hs = new T.Mesh(new T.PlaneGeometry(1.9, .78), hangSign)
  hs.position.set(.25, 3.65, z0 - .15)
  hs.rotation.y = Math.PI
  root.add(hs)
  box(root, darkPlinth, .25, 3.65, z0 - .12, 1.98, .86, .06)
  for (const dx of [-.45, .95]) rod(root, steel, dx, 4.08, z0 - .12, dx, CEIL, z0 - .12, .022, 6)

  // Upper landing and glazed exit doors closing the shaft.
  floorPlane(root, f.passageFloor, -hw, hw, z2, z3, rise, 2)
  box(root, darkWall, 0, rise + 1.6, z3, 2 * hw + .6, 3.2, .3)
  for (const dx of [-1.8, -.6, .6, 1.8]) {
    box(root, paint(0x1f2830, .2, .4), dx, rise + 1.1, z3 - .16, 1.05, 2.15, .04)
    box(root, steel, dx + .42, rise + 1.05, z3 - .2, .03, .28, .03)
  }
}

export async function buildInshaatchilar(root: T.Group) {
  const f = materialsInshaatchilar()
  const g = new T.Group()
  g.name = 'İnşaatçılar'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)

  // Crisp stepped white marble zigzag border inlays down the hall (exact motif from real photos).
  const step = 6.2
  for (const s of [-1, 1]) {
    for (let z = -37.2; z < 37.2; z += step) {
      const zMid = z + step / 2
      box(g, creamStrip, s * 2.2, .002, z + .9, .22, .004, 1.8)
      box(g, creamStrip, s * 3.1, .002, z + 1.8, 1.8, .004, .22)
      box(g, creamStrip, s * 4.0, .002, zMid, .22, .004, step - 3.6)
      box(g, creamStrip, s * 3.1, .002, z + step - 1.8, 1.8, .004, .22)
      box(g, creamStrip, s * 2.2, .002, z + step - .9, .22, .004, 1.8)
    }
    // Cross-aisle crisp border line meeting the exit steps.
    box(g, creamStrip, s * 1.1, .002, 41.2, 2.2, .004, .24)
    box(g, creamStrip, s * 2.2, .002, 39.8, .24, .004, 3.0)
  }

  // Flat bright white ceiling + transverse beams across each column bay.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .58)
    // Ornate warm bronze octagonal pendant chandelier down the centre bay.
    const y = CEIL - .55
    rod(g, bronze, 0, CEIL - .36, z, 0, y + .18, z, .025, 8)
    const body = new T.Mesh(new T.CylinderGeometry(.68, .42, .32, 8), chandelierGlow)
    body.position.set(0, y, z); g.add(body)
    const frame = new T.Mesh(new T.CylinderGeometry(.72, .45, .08, 8), bronze)
    frame.position.set(0, y + .14, z); g.add(frame)
    ball(g, bronze, 0, y - .2, z, .12, .08, .12)
  }

  // Tapered wider-at-the-top cream marble pillars (iconic İnşaatçılar silhouette).
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .78, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      const shaft = new T.Mesh(new T.CylinderGeometry(.68, .36, 4.74, 8), f.pylonMarble)
      shaft.position.set(cx, 2.37, z)
      shaft.rotation.y = Math.PI / 8
      g.add(shaft)
      const plinth = new T.Mesh(new T.CylinderGeometry(.4, .42, .18, 8), darkPlinth)
      plinth.position.set(cx, .09, z)
      plinth.rotation.y = Math.PI / 8
      g.add(plinth)
      block(cx, z, .88, .88, 4)
    }
  }

  // Thin crisp horizontal dark-grey trim right below the blue-grey marble cornice.
  for (const s of [-1, 1]) {
    box(g, darkPlinth, s * (hall.wall - .025), 3.36, 0, .04, .06, 2 * L)
  }

  buildInshaatchilarExit(g, f)
  sideHalls(g, f, stationNameplate('İNŞAATÇILAR'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'İnşaatçılar' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
