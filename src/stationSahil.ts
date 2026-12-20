import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, inlay, photo } from './baku'

// Sahil, Baku Metro (opened 6 November 1967; reconstructed 2017–2018).
// Deep three-vault pylon station ("Sunrise by the Sea" motif, mirmetro.net):
// - Cerulean/sea-blue central vault ceiling evoking the Caspian Sea;
// - Sandy-yellow marble pylons topped with national carpet-pattern frieze bands;
// - Turkish Rosso Levanto crimson-burgundy veined marble track walls;
// - Dark polished granite floor with crisp cream geometric inlays.

const darkPlinth = paint(0x2d1e22, .34, .08)
const goldTrim = new T.MeshStandardMaterial({ color: 0xcfa34c, emissive: 0x332508, emissiveIntensity: .28, roughness: .36, metalness: .34 })
const lampGlow = new T.MeshStandardMaterial({
  color: 0xfff8e6, emissive: 0xffdf9e, emissiveIntensity: 3.8, roughness: .3,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function marbleMat(hex: string, vein: string, seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const shade = (r() - .5) * .06
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save(); c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = hex; c.fillRect(x0, y0, 256, 128)
        c.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`
        c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 5; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.3 + (r() - .5) * .45, len = 65 + r() * 110
          c.strokeStyle = v === 0 ? vein : 'rgba(255,248,242,0.18)'
          c.lineWidth = 1.2 + r() * 2.6
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.cos(ang) * len * .5, sy + Math.sin(ang) * len * .5 + (r() - .5) * 14, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); c.stroke()
        }
        c.strokeStyle = 'rgba(48,36,36,0.22)'; c.lineWidth = 2; c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base); if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = .36; m.metalness = .04; m.envMapIntensity = .08
  return tileMat(m)
}

function graniteMat(hex: string, seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(26,18,22,0.22)' : 'rgba(216,204,200,0.16)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(34,24,28,0.3)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .48; m.metalness = .03; m.envMapIntensity = .02
  return tileMat(m)
}

function carpetFriezeMat() {
  return label(512, 96, c => {
    c.fillStyle = '#7c1f28'; c.fillRect(0, 0, 512, 96)
    c.fillStyle = '#d4a64a'; c.fillRect(0, 0, 512, 8); c.fillRect(0, 88, 512, 8)
    for (let x = 32; x < 512; x += 64) {
      c.fillStyle = '#e8c474'
      c.beginPath(); c.moveTo(x, 18); c.lineTo(x + 22, 48); c.lineTo(x, 78); c.lineTo(x - 22, 48); c.closePath(); c.fill()
      c.fillStyle = '#256c8e'
      c.beginPath(); c.moveTo(x, 30); c.lineTo(x + 12, 48); c.lineTo(x, 66); c.lineTo(x - 12, 48); c.closePath(); c.fill()
    }
  })
}

function materialsSahil(): Finishes {
  const base = baseMaterials()
  const marble = marbleMat('#e4d5b2', 'rgba(176,144,86,0.28)', 1967)
  const pylonMarble = marbleMat('#e0cfab', 'rgba(168,136,78,0.28)', 1968)
  const trackMarble = marbleMat('#7c2c34', 'rgba(232,210,208,0.34)', 2018)
  const floor = graniteMat('#4f4a4c', 101)
  const sideFloor = graniteMat('#474244', 102)
  const passageFloor = graniteMat('#565154', 103)
  const edgeStone = marbleMat('#dfd8cc', 'rgba(130,122,110,0.24)', 104)
  const plinthStone = graniteMat('#2a1c20', 105)
  const plaster = paint(0xe8eef2, .8, 0)
  const vault = new T.MeshStandardMaterial({ color: 0x6f969a, roughness: .76, side: T.DoubleSide })
  const ribs = paint(0xd4dce2, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

export async function buildSahil(root: T.Group) {
  const muralMat = await photo('sahil-mural', .38)
  const f = materialsSahil()
  const g = new T.Group()
  g.name = 'Sahil'
  root.add(g)

  // Floor with warm cream geometric border inlays.
  floorPlane(g, f.floor, -hall.half, hall.half, -hall.hallEnd, hall.hallEnd, 0, 2.4)
  const y = .002, edge = hall.half - .72
  for (const s of [-1, 1]) {
    box(g, inlay, s * edge, y, 0, .2, .004, 2 * hall.hallEnd - 1.4)
    for (const z of passageCentres) box(g, inlay, s * (edge + .36), y, z, .72, .004, .18)
  }
  for (const z of passageCentres) box(g, inlay, 0, y + .0005, z, 2 * edge, .004, .16)

  // Pylon arcade walls + national carpet frieze bands.
  const holes = passageCentres.map(z => [z, arcade.passage, 2.25, 3.55])
  const z0 = -hall.hallEnd, z1 = hall.hallEnd
  const frieze = carpetFriezeMat()
  for (const s of [-1, 1]) {
    const facing = -s
    onWall(g, archedWall(z0, z1, hall.spring, holes, 1.6), f.pylonMarble, s * hall.half, facing)
    for (const z of passageCentres) {
      const fr = onWall(g, archFrame(arcade.passage, 2.25, 3.55, .28, .06), f.marble, s * (hall.half - .005), facing)
      fr.position.z = z
      const tr = onWall(g, archFrame(arcade.passage + .18, 2.25, 3.55, .06, .075), goldTrim, s * (hall.half - .012), facing)
      tr.position.z = z
    }
    for (const z of pylonCentres) {
      box(g, darkPlinth, s * (hall.half - .02), .22, z, .05, .44, arcade.pylon - .2)
      const band = new T.Mesh(new T.PlaneGeometry(3.2, .42), frieze)
      band.position.set(s * (hall.half - .03), 3.35, z)
      band.rotation.y = facing < 0 ? -Math.PI / 2 : Math.PI / 2
      g.add(band)
    }
  }

  // Cerulean blue central vault + crisp golden ribs & warm pendant lamps.
  centralVault(g, f)
  // After the photos: no ribs or pendants, but long white light strips
  // fanning across the teal vault in a herringbone (first pass kept off).
  const PHOTO = true
  if (PHOTO) {
    const strip = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4fbff, emissiveIntensity: 2.6, side: T.DoubleSide })
    // Long strips down the vault: one on the crown and two each side,
    // converging towards the hall ends.
    for (const a0 of [0, .32, -.32, .62, -.62]) {
      const a = Math.PI / 2 + a0, r = .985
      const x = hall.half * Math.cos(a) * r, y = hall.spring + (hall.crown - hall.spring) * Math.sin(a) * r - .02
      const w = a0 === 0 ? .55 : .32
      const m = new T.Mesh(new T.PlaneGeometry(w, 2 * hall.hallEnd - 3), strip)
      m.position.set(x, y, 0); m.rotation.set(Math.PI / 2, a0 * .9, 0); g.add(m)
    }
  }
  for (const z of passageCentres) {
    if (PHOTO) break
    const pts = Array.from({ length: 25 }, (_, i) => {
      const a = Math.PI * i / 24
      return new T.Vector3(hall.half * Math.cos(a), hall.spring + (hall.crown - hall.spring) * Math.sin(a) - .03, z)
    })
    for (let i = 0; i < pts.length - 1; i++) {
      rod(g, goldTrim, pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, .05, 6)
    }
    const yL = hall.crown - .42
    rod(g, goldTrim, 0, hall.crown, z, 0, yL + .15, z, .025, 8)
    const body = new T.Mesh(new T.CylinderGeometry(.72, .42, .26, 8), lampGlow)
    body.position.set(0, yL, z); g.add(body)
  }

  // Deep pylon passages & soffits (watertight, matching Elmlər geometry).
  const depth = hall.pylon - hall.half, mid = (hall.pylon + hall.half) / 2
  for (const s of [-1, 1]) {
    for (const z of passageCentres) {
      for (const e of [-1, 1]) {
        panel(g, f.pylonMarble, s * mid, 1.125, z + e * arcade.passage / 2, depth, 2.25, e < 0 ? 0 : Math.PI, 1.6)
      }
      const arc = archOutline(arcade.passage, 2.25, 3.55, 14).slice(1, -1)
      const soffit = new T.Mesh(sweep(arc.map(p => new T.Vector2(p.x, p.y)), -depth / 2, depth / 2, 1.6, true), f.pylonMarble)
      soffit.rotation.y = Math.PI / 2; soffit.position.set(s * mid, 0, z); g.add(soffit)
      floorPlane(g, f.passageFloor, s > 0 ? hall.half : -hall.pylon, s > 0 ? hall.pylon : -hall.half, z - arcade.passage / 2, z + arcade.passage / 2, 0, 2)
    }
    for (const z of pylonCentres) block(s * mid, z, depth, arcade.pylon, 4)
    const tail = hall.platformEnd + arcadeStart
    for (const e of [-1, 1]) block(s * mid, e * (hall.platformEnd - tail / 2), depth, tail, 4)
    onWall(g, archedWall(-hall.platformEnd, hall.platformEnd, hall.sideSpring, holes, 1.6), f.pylonMarble, s * hall.pylon, s)
    for (const z of passageCentres) {
      const fr = onWall(g, archFrame(arcade.passage, 2.25, 3.55, .26, .06), f.marble, s * (hall.pylon + .005), s)
      fr.position.z = z
    }
    box(g, darkPlinth, s * (hall.pylon + .02), .09, 0, .04, .18, 2 * hall.platformEnd)
    for (const e of [-1, 1]) box(g, f.pylonMarble, s * mid, hall.sideSpring / 2, e * hall.platformEnd, depth, hall.sideSpring, .06)
  }

  // Hall ends + deep escalator shaft.
  const outline = (hList: T.Vector2[][] = []) => {
    const pts = [new T.Vector2(-hall.half, 0), new T.Vector2(hall.half, 0)]
    for (let i = 0; i <= 36; i++) {
      const a = Math.PI * i / 36
      pts.push(new T.Vector2(hall.half * Math.cos(a), hall.spring + (hall.crown - hall.spring) * Math.sin(a)))
    }
    const sh = new T.Shape(pts)
    sh.holes = hList.map(h => new T.Path(h))
    return metreUVs(new T.ShapeGeometry(sh, 4), 1.4)
  }
  const dead = new T.Mesh(outline(), f.marble)
  dead.position.z = -hall.hallEnd; g.add(dead)
  const mural = new T.Mesh(new T.PlaneGeometry(3.2, 4.2), muralMat)
  mural.position.set(0, 2.7, -hall.hallEnd + .02); g.add(mural)
  for (const x of [-2.05, 2.05]) {
    box(g, doorRed, x, 1.05, -hall.hallEnd + .03, 1, 2.1, .05)
    box(g, steel, x + (x < 0 ? .38 : -.38), 1.05, -hall.hallEnd + .07, .03, .18, .03)
    const sp = new T.Mesh(new T.PlaneGeometry(.62, .22), servicePlate())
    sp.position.set(x, 1.72, -hall.hallEnd + .06); g.add(sp)
  }
  block(0, -hall.hallEnd, 2 * hall.half, .4, 2)

  const w = 6.4, spring = 2.6, apex = 4.7
  const hole = archOutline(w, spring, apex, 16, .001).reverse()
  const portal = new T.Mesh(outline([hole]), f.marble)
  portal.position.z = hall.hallEnd; portal.rotation.y = Math.PI; g.add(portal)
  const frame = new T.Mesh(archFrame(w, spring, apex, .34, .08), f.marble)
  frame.position.z = hall.hallEnd - .01; frame.rotation.y = Math.PI; g.add(frame)
  escalators(g, f, w)

  sideHalls(g, f, stationNameplate('SAHİL'), [poster(0), poster(1), poster(2)], { here: 'Sahil' })
  track(g, f)
  tunnels(g, f)
  platformEndGates(g)
}
