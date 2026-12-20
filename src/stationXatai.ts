import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel,
} from './baku'

// Şah İsmayıl Xətai, Baku Metro (opened 22 February 1968 as "Şaumyan";
// architect K. Senchikhin; renamed 1990; rebuilt 2014–2017). The deepest
// and oldest-built station of the system: construction began here in 1951.
// After the 2017 reconstruction, from the station photos (mirmetro.net):
// - a narrow central hall under a white vault, lit by two long tubular
//   light pipes along the crown and light coves at the springing;
// - pylons and walls clad in white quilted 3D panels above a band of dark
//   granite, a polished grey granite floor without inlays;
// - at the end of the hall, on beige stone, the bronze composition to
//   Shah Ismail Khatai by Khanlar Ahmadov: his portrait in the middle,
//   figures in arched niches around it, two dark arched doors beside it.

// Speckled grey-brown granite for the base band, doors' frames and floor.
const darkGranite = (() => { const m = label(256, 256, c => { c.fillStyle = '#857a6d'; c.fillRect(0, 0, 256, 256); const r = random(709); for (let i = 0; i < 3000; i++) { const v = r(); c.fillStyle = v < .5 ? 'rgba(25,22,20,0.35)' : v < .8 ? 'rgba(220,214,205,0.3)' : 'rgba(150,110,80,0.3)'; c.fillRect(r() * 256, r() * 256, 1.5 + r() * 2, 1.5 + r() * 2) } }); m.roughness = .18; if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(3, 1) } return m })()
const bronze = new T.MeshStandardMaterial({ color: 0xa8783e, roughness: .38, metalness: .8 })
const darkBronze = new T.MeshStandardMaterial({ color: 0x2e2218, roughness: .45, metalness: .6 })
const pipe = new T.MeshStandardMaterial({ color: 0xc9cfd4, roughness: .28, metalness: .85, emissive: 0xffffff, emissiveIntensity: .45 })
const cove = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf6f8ff, emissiveIntensity: 3.2 })
const doorDark = paint(0x2b2c2f, .45, .3)

function tile(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

// White quilted panels: a diamond grid of soft pillows, lit from above.
function quilted() {
  const m = label(512, 512, c => {
    c.fillStyle = '#d9dbdc'; c.fillRect(0, 0, 512, 512)
    const s = 64
    for (let j = -1; j <= 512 / s * 2 + 1; j++) for (let i = -1; i <= 512 / s + 1; i++) {
      const cx = i * s + (j % 2 ? s / 2 : 0), cy = j * s / 2
      const g = c.createRadialGradient(cx - s * .12, cy - s * .16, 2, cx, cy, s * .62)
      g.addColorStop(0, '#fbfbfb'); g.addColorStop(.55, '#eceeee'); g.addColorStop(1, '#b9bcbe')
      c.fillStyle = g
      c.beginPath(); c.moveTo(cx, cy - s / 2); c.lineTo(cx + s / 2, cy); c.lineTo(cx, cy + s / 2); c.lineTo(cx - s / 2, cy); c.closePath(); c.fill()
    }
  })
  m.roughness = .3; m.metalness = .05
  return tile(m, 1, 1)
}

function graniteMat(hex: string, seed: number, joints = true) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 9000; i++) {
      const v = r()
      c.fillStyle = v < .45 ? 'rgba(30,28,26,0.22)' : v < .8 ? 'rgba(235,232,226,0.18)' : 'rgba(120,100,80,0.18)'
      const sz = 1 + r() * 2.6
      c.fillRect(r() * 512, r() * 512, sz, sz)
    }
    if (joints) {
      c.strokeStyle = 'rgba(40,38,34,0.25)'; c.lineWidth = 2
      for (let k = 0; k <= 512; k += 256) {
        c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
        c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
      }
    }
  })
  m.roughness = .14; m.metalness = .05
  return tile(m)
}

function beigeStone(seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = '#cdb99a'; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(${150 + r() * 40},${125 + r() * 30},${95},0.25)`; c.lineWidth = 1 + r() * 3
      const y = r() * 512; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + (r() - .5) * 40, 340, y + (r() - .5) * 40, 512, y + (r() - .5) * 30); c.stroke()
    }
    c.strokeStyle = 'rgba(110,90,66,0.35)'; c.lineWidth = 2
    for (let y = 0; y <= 512; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke() }
  })
  m.roughness = .35
  return tile(m)
}

function materialsXatai(): Finishes {
  const base = baseMaterials()
  const q = quilted()
  const floor = graniteMat('#5c534a', 701)
  floor.roughness = .32
  const plaster = paint(0xf3f4f4, .78, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf1f2f2, roughness: .75, side: T.DoubleSide })
  return {
    ...base, marble: q, pylonMarble: q, trackMarble: paint(0xe9e7e1, .5, .02),
    floor, sideFloor: floor, passageFloor: graniteMat('#746c63', 702),
    edgeStone: graniteMat('#d8d5ce', 703, false), plinthStone: darkGranite,
    plaster, vault, ribs: paint(0xe6e7e7, .4, .05),
  }
}

// A standing figure in the round: robe, arms, head and a tall hat.
function figure(h: number) {
  const g = new T.Group()
  const robe = new T.Mesh(new T.CylinderGeometry(h * .07, h * .13, h * .62, 12), bronze); robe.position.y = h * .31; g.add(robe)
  const chest = new T.Mesh(new T.CylinderGeometry(h * .085, h * .07, h * .16, 12), bronze); chest.position.y = h * .7; g.add(chest)
  for (const sx of [-1, 1]) {
    const arm = new T.Mesh(new T.CapsuleGeometry(h * .028, h * .22, 4, 8), bronze)
    arm.position.set(sx * h * .1, h * .6, h * .02); arm.rotation.z = sx * .25; g.add(arm)
  }
  const head = new T.Mesh(new T.SphereGeometry(h * .065, 14, 10), bronze); head.position.y = h * .84; g.add(head)
  const hat = new T.Mesh(new T.CylinderGeometry(h * .035, h * .07, h * .12, 12), darkBronze); hat.position.y = h * .94; g.add(hat)
  return g
}

// The composition at the end of the hall, after the photos: a lit cream
// panel; overlapping dark bronze frames stepped up both sides, each with
// figures; the bust of Shah Ismail in the middle; a white arch below him.
function khataiComposition(g: T.Group, z: number) {
  const c = new T.Group(); c.position.set(0, 0, z); g.add(c)
  const glow = new T.MeshStandardMaterial({ color: 0xfff4e2, emissive: 0xffeed4, emissiveIntensity: .6, roughness: .7 })
  const back = new T.Mesh(new T.PlaneGeometry(3.3, 3.3), glow); back.position.set(0, 2.95, .02); c.add(back)
  // Frames: [x, y (bottom), w, h], dark bronze borders on both sides.
  const frames: [number, number, number, number][] = [
    [-1.25, 1.55, .7, 1.6], [-.8, 2.75, .6, 1.5], [-1.3, 3.4, .5, 1.0],
    [1.25, 1.55, .7, 1.6], [.8, 2.75, .6, 1.5], [1.3, 3.4, .5, 1.0],
    [0, 3.75, .9, .75],
  ]
  for (const [x, y, w, h] of frames) {
    const t = .09
    for (const [fx, fy, fw, fh] of [[x, y + h - t / 2, w, t], [x, y + t / 2, w, t], [x - w / 2 + t / 2, y + h / 2, t, h], [x + w / 2 - t / 2, y + h / 2, t, h]] as const)
      box(c, darkBronze, fx, fy, .09, fw, fh, .12)
    box(c, paint(0xe9dcc4, .6, 0), x, y + h / 2, .04, w - .1, h - .1, .02)
    const n = w > .55 ? 2 : 1
    for (let k = 0; k < n; k++) {
      const f = figure(h * .7); f.position.set(x + (n > 1 ? (k - .5) * w * .42 : 0), y + .08, .16); c.add(f)
    }
  }
  // The bust: head with a moustache and beard, a helmet with the red
  // Qizilbash taj, broad shoulders.
  const bust = new T.Group(); bust.position.set(0, 2.1, .25); c.add(bust)
  const sh = new T.Mesh(new T.SphereGeometry(.5, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), bronze); sh.scale.set(1.1, .7, .55); bust.add(sh)
  const neck = new T.Mesh(new T.CylinderGeometry(.13, .16, .25, 16), bronze); neck.position.y = .42; bust.add(neck)
  const head = new T.Mesh(new T.SphereGeometry(.27, 24, 18), bronze); head.scale.set(.95, 1.15, .9); head.position.y = .78; bust.add(head)
  const beard = new T.Mesh(new T.ConeGeometry(.17, .28, 16), bronze); beard.rotation.x = Math.PI; beard.position.set(0, .52, .1); bust.add(beard)
  for (const sx of [-1, 1]) { const m = new T.Mesh(new T.CapsuleGeometry(.025, .14, 4, 8), darkBronze); m.rotation.z = sx * 1.2; m.position.set(sx * .09, .68, .25); bust.add(m) }
  const helm = new T.Mesh(new T.SphereGeometry(.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), darkBronze); helm.position.y = .9; bust.add(helm)
  const rim = new T.Mesh(new T.TorusGeometry(.29, .045, 8, 28), bronze); rim.rotation.x = Math.PI / 2; rim.position.y = .92; bust.add(rim)
  const taj = new T.Mesh(new T.ConeGeometry(.07, .36, 12), paint(0x9b2a22, .5, .1)); taj.position.y = 1.36; bust.add(taj)
  // White arch below the bust, outlined in bronze.
  const arch = new T.Mesh(new T.ShapeGeometry(new T.Shape(archOutline(.9, 1.6, 2.0, 12)), 6), paint(0xfaf6ee, .6, 0)); arch.position.set(0, 0, .045); arch.scale.set(1, .52, 1); arch.position.y = 1.3; c.add(arch)
  // Bronze discs at the foot of the side frames.
  for (const x of [-1.25, 1.25]) {
    const d = new T.Mesh(new T.CylinderGeometry(.2, .2, .06, 24), bronze); d.rotation.x = Math.PI / 2; d.position.set(x, 1.4, .1); c.add(d)
  }
}

export async function buildXatai(root: T.Group) {
  const f = materialsXatai()
  const g = new T.Group()
  g.name = 'Şah İsmayıl Xətai'
  root.add(g)

  // Polished grey granite, plain, as in the photos.
  floorPlane(g, f.floor, -hall.half, hall.half, -hall.hallEnd, hall.hallEnd, 0, 2.4)

  // Central hall walls: quilted panels above a dark granite band.
  // Passages with a near-flat head, as after the reconstruction.
  const PS = 2.7, PA = 2.85
  const holes = passageCentres.map(z => [z, arcade.passage, PS, PA])
  const z0 = -hall.hallEnd, z1 = hall.hallEnd
  for (const s of [-1, 1]) {
    const facing = -s
    onWall(g, archedWall(z0, z1, hall.spring, holes, 1.6), f.pylonMarble, s * hall.half, facing)
    for (const z of pylonCentres) box(g, darkGranite, s * (hall.half - .02), .65, z, .05, 1.3, arcade.pylon)
    for (const z of passageCentres) {
      const fr = onWall(g, archFrame(arcade.passage, PS, PA, .16, .05), f.ribs, s * (hall.half - .005), facing)
      fr.position.z = z
    }
    // Cornice with a light cove washing the vault.
    box(g, f.ribs, s * (hall.half - .22), hall.spring + .02, 0, .44, .12, 2 * hall.hallEnd)
    box(g, cove, s * (hall.half - .4), hall.spring + .09, 0, .06, .03, 2 * hall.hallEnd - 1)
  }

  centralVault(g, f)
  // Two large silver light pipes down the crown with a bright line between.
  const len = 2 * hall.hallEnd - 1.5
  for (const x of [-.42, .42]) {
    const p = new T.Mesh(new T.CylinderGeometry(.27, .27, len, 32), pipe)
    p.rotation.x = Math.PI / 2; p.position.set(x, hall.crown - .42, 0); g.add(p)
    for (const e of [-1, 1]) { const cap = new T.Mesh(new T.SphereGeometry(.27, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pipe); cap.rotation.x = e * Math.PI / 2; cap.position.set(x, hall.crown - .42, e * len / 2); g.add(cap) }
    for (let z = -hall.hallEnd + 3; z < hall.hallEnd - 2; z += 6) rod(g, steel, x, hall.crown - .16, z, x, hall.crown - .01, z, .015, 6)
  }
  box(g, cove, 0, hall.crown - .2, 0, .08, .03, len)

  // Passages through the pylons, side walls quilted with a granite base.
  const depth = hall.pylon - hall.half, mid = (hall.pylon + hall.half) / 2
  for (const s of [-1, 1]) {
    for (const z of passageCentres) {
      for (const e of [-1, 1]) panel(g, f.pylonMarble, s * mid, PS / 2, z + e * arcade.passage / 2, depth, PS, e < 0 ? 0 : Math.PI, 1.6)
      const arc = archOutline(arcade.passage, PS, PA, 14).slice(1, -1)
      const soffit = new T.Mesh(sweep(arc.map(p => new T.Vector2(p.x, p.y)), -depth / 2, depth / 2, 1.6, true), f.plaster)
      soffit.rotation.y = Math.PI / 2; soffit.position.set(s * mid, 0, z); g.add(soffit)
      floorPlane(g, f.passageFloor, s > 0 ? hall.half : -hall.pylon, s > 0 ? hall.pylon : -hall.half, z - arcade.passage / 2, z + arcade.passage / 2, 0, 2)
    }
    for (const z of pylonCentres) block(s * mid, z, depth, arcade.pylon, 4)
    const tail = hall.platformEnd + arcadeStart
    for (const e of [-1, 1]) block(s * mid, e * (hall.platformEnd - tail / 2), depth, tail, 4)
    onWall(g, archedWall(-hall.platformEnd, hall.platformEnd, hall.sideSpring, holes, 1.6), f.pylonMarble, s * hall.pylon, s)
    for (const z of pylonCentres) box(g, darkGranite, s * (hall.pylon + .02), .65, z, .04, 1.3, arcade.pylon)
    for (const e of [-1, 1]) box(g, f.pylonMarble, s * mid, hall.sideSpring / 2, e * hall.platformEnd, depth, hall.sideSpring, .06)
  }

  // End walls: beige stone with the composition and two arched doors; the
  // other end opens to the escalators.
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
  const stone = beigeStone(704)
  const dead = new T.Mesh(outline(), stone)
  dead.position.z = -hall.hallEnd; g.add(dead)
  box(g, darkGranite, 0, .55, -hall.hallEnd + .03, 2 * hall.half, 1.1, .04)
  khataiComposition(g, -hall.hallEnd + .02)
  for (const x of [-2.75, 2.75]) {
    const d = new T.Shape(archOutline(1.1, 1.75, 2.3, 12))
    const m = new T.Mesh(new T.ShapeGeometry(d, 6), doorDark); m.position.set(x, 0, -hall.hallEnd + .05); g.add(m)
    const fr = new T.Mesh(archFrame(1.1, 1.75, 2.3, .08, .05), darkGranite); fr.position.set(x, 0, -hall.hallEnd + .055); g.add(fr)
    box(g, steel, x + .38, 1.05, -hall.hallEnd + .07, .03, .18, .03)
    const sp = new T.Mesh(new T.PlaneGeometry(.5, .18), servicePlate())
    sp.position.set(x, 1.95, -hall.hallEnd + .06); g.add(sp)
  }
  block(0, -hall.hallEnd, 2 * hall.half, .4, 2)

  // Yellow tactile guides towards the escalators.
  const yellow = paint(0xd9a520, .5, .05); yellow.polygonOffset = true; yellow.polygonOffsetFactor = -2; yellow.polygonOffsetUnits = -4
  box(g, yellow, 0, .004, hall.hallEnd - 7, .12, .006, 14)
  box(g, yellow, 0, .004, hall.hallEnd - 9, 2 * hall.half - .8, .006, .12)

  const w = 6.4, spring = 2.6, apex = 4.7
  const hole = archOutline(w, spring, apex, 16, .001).reverse()
  const portal = new T.Mesh(outline([hole]), stone)
  portal.position.z = hall.hallEnd; portal.rotation.y = Math.PI; g.add(portal)
  const frame = new T.Mesh(archFrame(w, spring, apex, .3, .08), darkGranite)
  frame.position.z = hall.hallEnd - .01; frame.rotation.y = Math.PI; g.add(frame)
  escalators(g, f, w)

  sideHalls(g, f, stationNameplate('ŞAH İSMAYIL XƏTAİ'), [poster(0), poster(1), poster(2)], { here: 'Xətai' })
  track(g, f)
  tunnels(g, f)
  platformEndGates(g)
}
