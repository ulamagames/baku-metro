import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, inlay,
} from './baku'

// İçərişəhər, Baku Metro (opened 6 November 1967 as "Bakı Soveti"; reconstructed 2008–2009).
// Deep three-vault pylon station beside Baku's historic Old City fortress:
// - Warm Baku "ağlay" limestone & pale cream marble pylons;
// - Ceramic-glass heritage panels in pylon niches depicting Old Baku & Maiden Tower;
// - Bright white vaulted ceiling with bronze fortress-inspired lighting bands;
// - Polished neutral-stone and granite geometric floor.

const darkPlinth = paint(0x3a3128, .36, .08)
const goldTrim = new T.MeshStandardMaterial({ color: 0xc99c4a, emissive: 0x332408, emissiveIntensity: .28, roughness: .36, metalness: .35 })
const warmLamp = new T.MeshStandardMaterial({
  color: 0xfff8ea, emissive: 0xffe4b2, emissiveIntensity: 3.8, roughness: .3,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function aglayMat(hex: string, seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 2; tx++) {
      const off = (ty % 2) * 128
      const x0 = tx * 256 + off
      const d = Math.floor(r() * 14) - 7
      c.fillStyle = `rgb(${224 + d},${210 + d},${186 + d})`
      c.fillRect((x0 % 512), ty * 128, 256, 128)
      c.strokeStyle = 'rgba(130,114,88,0.28)'; c.lineWidth = 3
      c.strokeRect((x0 % 512), ty * 128, 256, 128)
    }
    for (let i = 0; i < 2000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(140,120,90,0.08)' : 'rgba(255,250,240,0.12)'
      c.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2)
    }
  })
  m.roughness = .32; m.metalness = .04
  return tileMat(m)
}

function graniteMat(hex: string, seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(40,34,28,0.18)' : 'rgba(220,210,196,0.15)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(54,46,38,0.28)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .38; m.metalness = .04; m.envMapIntensity = .04
  return tileMat(m)
}

function oldBakuPanel(variant: number) {
  return label(512, 384, c => {
    const g = c.createLinearGradient(0, 0, 0, 384)
    g.addColorStop(0, variant % 2 === 0 ? '#2b5575' : '#3a4f66')
    g.addColorStop(.68, variant % 2 === 0 ? '#5c8ca8' : '#7b8d9a')
    g.addColorStop(.69, '#c9b38c')
    g.addColorStop(1, '#9e855c')
    c.fillStyle = g; c.fillRect(0, 0, 512, 384)
    // Stylized Maiden Tower (Qız Qalası) & Old City fortress silhouette.
    c.fillStyle = '#d4be96'
    c.fillRect(190, 96, 132, 178)
    c.fillRect(174, 82, 164, 18)
    // Crenellations along fortress wall flanking the tower.
    for (let x = 40; x < 470; x += 38) {
      if (x > 165 && x < 330) continue
      c.fillRect(x, 204, 24, 70)
    }
    c.fillStyle = '#6c5636'
    c.fillRect(244, 184, 24, 42)
    c.fillRect(236, 130, 14, 22); c.fillRect(264, 130, 14, 22)
    c.strokeStyle = '#c99c4a'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 374)
  })
}

function materialsIcherisheher(): Finishes {
  const base = baseMaterials()
  const marble = aglayMat('#e5d6bd', 200)
  const pylonMarble = aglayMat('#dfd0b6', 201)
  const trackMarble = aglayMat('#d8c8ae', 202)
  const floor = graniteMat('#6f665d', 203)
  const sideFloor = graniteMat('#635b52', 204)
  const passageFloor = graniteMat('#786f66', 205)
  const edgeStone = aglayMat('#e6dfd0', 206)
  const plinthStone = graniteMat('#3b3128', 207)
  const plaster = paint(0xf2ede2, .8, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f0e8, roughness: .8, side: T.DoubleSide })
  const ribs = paint(0xe0d6c2, .4, .06)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function icheriMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#2a3e54'); g.addColorStop(.55, '#4c708e'); g.addColorStop(.56, '#b89f74'); g.addColorStop(1, '#6e5736')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    // Maiden Tower silhouette in warm sandstone.
    c.fillStyle = '#e6d4b2'
    c.fillRect(410, 175, 204, 385)
    c.fillRect(388, 150, 248, 30)
    for (let x = 140; x < 884; x += 64) {
      if (x > 360 && x < 630) continue
      c.fillRect(x, 420, 40, 140)
    }
    c.strokeStyle = '#d4a84e'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    c.fillStyle = '#faf3e4'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 94px Georgia, serif'; c.fillText('İÇƏRİŞƏHƏR', 512, 720)
    c.fillStyle = '#f2d9a0'; c.font = '600 44px Arial, sans-serif'; c.fillText('1967 · 2009', 512, 835)
  })
}

export async function buildIcherisheher(root: T.Group) {
  const f = materialsIcherisheher()
  const g = new T.Group()
  g.name = 'İçərişəhər'
  root.add(g)

  floorPlane(g, f.floor, -hall.half, hall.half, -hall.hallEnd, hall.hallEnd, 0, 2.4)
  const y = .002, edge = hall.half - .72
  for (const s of [-1, 1]) {
    box(g, inlay, s * edge, y, 0, .2, .004, 2 * hall.hallEnd - 1.4)
    for (const z of passageCentres) box(g, inlay, s * (edge + .36), y, z, .72, .004, .18)
  }
  for (const z of passageCentres) box(g, inlay, 0, y + .0005, z, 2 * edge, .004, .16)

  const holes = passageCentres.map(z => [z, arcade.passage, 2.25, 3.55])
  const z0 = -hall.hallEnd, z1 = hall.hallEnd
  const panels = [oldBakuPanel(0), oldBakuPanel(1)]
  let pi = 0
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
      const art = new T.Mesh(new T.PlaneGeometry(2.6, 1.95), panels[pi++ % 2])
      art.position.set(s * (hall.half - .03), 1.95, z)
      art.rotation.y = facing < 0 ? -Math.PI / 2 : Math.PI / 2
      g.add(art)
    }
  }

  centralVault(g, f)
  for (const z of passageCentres) {
    const pts = Array.from({ length: 25 }, (_, i) => {
      const a = Math.PI * i / 24
      return new T.Vector3(hall.half * Math.cos(a), hall.spring + (hall.crown - hall.spring) * Math.sin(a) - .03, z)
    })
    for (let i = 0; i < pts.length - 1; i++) {
      rod(g, goldTrim, pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, .05, 6)
    }
    const yL = hall.crown - .42
    rod(g, goldTrim, 0, hall.crown, z, 0, yL + .15, z, .025, 8)
    const body = new T.Mesh(new T.CylinderGeometry(.74, .44, .26, 8), warmLamp)
    body.position.set(0, yL, z); g.add(body)
  }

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
  const mural = new T.Mesh(new T.PlaneGeometry(3.2, 4.2), icheriMural())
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

  sideHalls(g, f, stationNameplate('İÇƏRİŞƏHƏR'), [poster(0), poster(1), poster(2)], { here: 'İçərişəhər' })
  track(g, f)
  tunnels(g, f)
  platformEndGates(g)
}
