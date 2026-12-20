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

// Xətai, Baku Metro (opened 22 February 1968 as "Şaumyan";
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
const bronze = new T.MeshStandardMaterial({ color: 0xa47c4a, roughness: .45, metalness: .6, emissive: 0x3a2410, emissiveIntensity: .7 })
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
    c.fillStyle = '#dccaa8'; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = `rgba(${150 + r() * 40},${125 + r() * 30},${95},0.12)`; c.lineWidth = 1 + r() * 2
      const y = r() * 512; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + (r() - .5) * 40, 340, y + (r() - .5) * 40, 512, y + (r() - .5) * 30); c.stroke()
    }
    c.strokeStyle = 'rgba(110,90,66,0.18)'; c.lineWidth = 2
    for (let y = 0; y <= 512; y += 256) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke() }
  })
  m.roughness = .35
  return tile(m)
}

function materialsXatai(): Finishes {
  const base = baseMaterials()
  const q = quilted()
  const floor = graniteMat('#5c534a', 701)
  // Polished, but rough enough that the reflections stay soft.
  floor.roughness = .48
  const plaster = paint(0xf3f4f4, .78, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf1f2f2, roughness: .75, side: T.DoubleSide })
  return {
    ...base, marble: q, pylonMarble: q, trackMarble: paint(0xe9e7e1, .5, .02),
    floor, sideFloor: floor, passageFloor: graniteMat('#746c63', 702),
    edgeStone: graniteMat('#d8d5ce', 703, false), plinthStone: darkGranite,
    plaster, vault, ribs: paint(0xe6e7e7, .4, .05),
  }
}

// A standing figure in the round: robe falling to the feet, a short cape,
// arms, head and a tall hat — golden bronze, about knee-to-head size.
function figure(h: number, seed = 0) {
  const g = new T.Group(), r = random(seed + 11)
  const robe = new T.Mesh(new T.CylinderGeometry(h * .075, h * .14, h * .6, 14), bronze); robe.position.y = h * .3; g.add(robe)
  const cape = new T.Mesh(new T.CylinderGeometry(h * .1, h * .12, h * .2, 14, 1, true), bronze); cape.position.y = h * .62; g.add(cape)
  const chest = new T.Mesh(new T.CylinderGeometry(h * .09, h * .075, h * .16, 14), bronze); chest.position.y = h * .7; g.add(chest)
  const pose = r() * .6 - .3
  for (const sx of [-1, 1]) {
    const arm = new T.Mesh(new T.CapsuleGeometry(h * .03, h * .22, 4, 8), bronze)
    arm.position.set(sx * h * .11, h * .6, h * .04); arm.rotation.set(-.3, 0, sx * (.2 + (sx > 0 ? pose : 0))); g.add(arm)
  }
  const head = new T.Mesh(new T.SphereGeometry(h * .068, 16, 12), bronze); head.position.y = h * .85; g.add(head)
  const hat = new T.Mesh(new T.CylinderGeometry(h * .04, h * .075, h * .13, 14), bronze); hat.position.y = h * .95; g.add(hat)
  g.rotation.y = (r() - .5) * .5
  return g
}

// Dark marble frame: a slab with an arched opening, lit cream inside.
function niche(c: T.Group, x: number, y: number, w: number, h: number, t = .14) {
  const sh = new T.Shape([new T.Vector2(-w / 2 - t, 0), new T.Vector2(w / 2 + t, 0), new T.Vector2(w / 2 + t, h + t), new T.Vector2(-w / 2 - t, h + t)])
  sh.holes.push(new T.Path(archOutline(w, h - w / 2, h, 14, 0).reverse()))
  const frame = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }), darkMarble)
  frame.position.set(x, y, .05); c.add(frame)
  const inside = new T.Mesh(new T.ShapeGeometry(new T.Shape(archOutline(w, h - w / 2, h, 14, 0)), 6), nicheGlow)
  inside.position.set(x, y, .03); c.add(inside)
}
const darkMarble = new T.MeshStandardMaterial({ color: 0x3a3b3d, roughness: .25, metalness: .1 })
const nicheGlow = new T.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffe9c8, emissiveIntensity: 1.5, roughness: .7 })
// A painted ceramic plate: blue rim, red and gold figures.
const plateArt = label(128, 128, c => {
  c.fillStyle = '#e9dcc0'; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill()
  c.strokeStyle = '#2d5d8a'; c.lineWidth = 10; c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.stroke()
  c.fillStyle = '#b3332a'; c.beginPath(); c.ellipse(64, 70, 18, 30, 0, 0, Math.PI * 2); c.fill()
  c.fillStyle = '#c99a3e'; c.beginPath(); c.arc(64, 38, 11, 0, Math.PI * 2); c.fill()
})
function plate(c: T.Group, x: number, y: number, r: number) {
  const rim = new T.Mesh(new T.CylinderGeometry(r, r * .9, .04, 32), bronze); rim.rotation.x = Math.PI / 2; rim.position.set(x, y, .07); c.add(rim)
  const face = new T.Mesh(new T.CircleGeometry(r * .92, 32), plateArt); face.position.set(x, y, .092); c.add(face)
}

// The composition to Shah Ismail Khatai at the end of the hall, laid out
// after the station photo: a cream lit backdrop; dark marble frames with
// arched niches stepped up both sides, figures in them and in front; the
// tall middle niche with the shah's head in a great Safavid turban; a
// white arch below him; painted plates between.
function khataiComposition(g: T.Group, z: number) {
  const c = new T.Group(); c.position.set(0, 0, z); g.add(c)
  // Smooth cream stone behind the frames with a soft wash of light.
  const back = new T.Mesh(new T.PlaneGeometry(4.0, 3.7), new T.MeshStandardMaterial({ color: 0xe6d6b8, emissive: 0xf0dcb8, emissiveIntensity: .35, roughness: .55 }))
  back.position.set(0, 2.85, .015); c.add(back)
  // [x, bottom, width, height, figures]
  const niches: [number, number, number, number, number][] = [
    [0, 2.05, 1.05, 2.0, 0],
    [0, 4.05, .62, .55, 0],
    [-1.18, 3.0, .62, 1.3, 1], [-1.4, 1.35, .58, 1.3, 1], [-.75, 1.55, .5, 1.15, 1],
    [1.18, 3.15, .62, 1.3, 1], [1.4, 1.35, .58, 1.3, 1], [.78, 1.6, .5, 1.15, 1],
    [0, 1.1, 1.0, .85, 0],
  ]
  niches.forEach(([x, y, w, h, n], i) => {
    niche(c, x, y, w, h)
    if (n) { const f = figure(h * .78, i); f.position.set(x, y + .03, .2); c.add(f) }
  })
  // Free-standing figures in front at the foot of the composition.
  for (const [x, i] of [[-1.05, 21], [-.78, 22], [1.0, 23], [1.28, 24]] as const) {
    const f = figure(.85, i); f.position.set(x, 1.13, .32); c.add(f)
  }
  // Shah Ismail: broad face with moustache and short beard, a tall ribbed
  // Safavid turban over a wide wrapped band, shoulders.
  const bust = new T.Group(); bust.position.set(0, 2.2, .22); c.add(bust)
  const sh = new T.Mesh(new T.SphereGeometry(.42, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), bronze); sh.scale.set(1.05, .55, .5); bust.add(sh)
  const neck = new T.Mesh(new T.CylinderGeometry(.13, .16, .22, 16), bronze); neck.position.y = .32; bust.add(neck)
  const face = new T.Mesh(new T.SphereGeometry(.27, 28, 20), bronze); face.scale.set(.92, 1.12, .85); face.position.y = .66; bust.add(face)
  const nose = new T.Mesh(new T.ConeGeometry(.045, .13, 10), bronze); nose.rotation.x = Math.PI / 2 - .3; nose.position.set(0, .66, .24); bust.add(nose)
  for (const sx of [-1, 1]) {
    const m = new T.Mesh(new T.CapsuleGeometry(.028, .14, 4, 8), bronze); m.rotation.z = sx * 1.15; m.position.set(sx * .085, .56, .22); bust.add(m)
    const brow = new T.Mesh(new T.CapsuleGeometry(.022, .1, 4, 8), bronze); brow.rotation.z = sx * 1.4; brow.position.set(sx * .09, .79, .2); bust.add(brow)
    const eye = new T.Mesh(new T.SphereGeometry(.025, 10, 8), darkBronze); eye.position.set(sx * .09, .74, .195); bust.add(eye)
  }
  const beard = new T.Mesh(new T.SphereGeometry(.14, 16, 12), bronze); beard.scale.set(1, .8, .6); beard.position.set(0, .44, .14); bust.add(beard)
  // The dome carries twelve folds, pressed into the surface itself.
  const domeGeo = new T.SphereGeometry(.36, 72, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  const dp = domeGeo.attributes.position, v = new T.Vector3()
  for (let i = 0; i < dp.count; i++) {
    v.fromBufferAttribute(dp, i)
    const k = 1 + .06 * Math.cos(12 * Math.atan2(v.z, v.x)) * Math.min(1, Math.hypot(v.x, v.z) / .2)
    dp.setXYZ(i, v.x * k, v.y, v.z * k)
  }
  domeGeo.computeVertexNormals()
  const dome = new T.Mesh(domeGeo, bronze); dome.scale.set(1.12, 1.05, 1); dome.position.y = .93; bust.add(dome)
  for (const [y, r] of [[.9, .37], [.98, .35]] as const) {
    const wrap = new T.Mesh(new T.TorusGeometry(r, .06, 10, 32), bronze); wrap.rotation.x = Math.PI / 2; wrap.scale.set(1.12, 1, 1); wrap.position.y = y; bust.add(wrap)
  }
  // Painted plates.
  plate(c, .72, 4.2, .2); plate(c, -1.7, 1.15, .18); plate(c, 1.72, 1.15, .18); plate(c, -.35, 1.25, .08)
}

export async function buildXatai(root: T.Group) {
  const f = materialsXatai()
  const g = new T.Group()
  g.name = 'Xətai'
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
    // Passages are plain openings in the quilted wall, edged in granite.
    for (const z of passageCentres) for (const e of [-1, 1])
      box(g, darkGranite, s * (hall.half - .01), PS / 2, z + e * (arcade.passage / 2 + .05), .06, PS, .1)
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
      for (const e of [-1, 1]) {
        // Quilted like the walls, with the same granite base band.
        panel(g, f.pylonMarble, s * mid, PS / 2, z + e * arcade.passage / 2, depth, PS, e < 0 ? 0 : Math.PI, 1.6)
        box(g, darkGranite, s * mid, .65, z + e * (arcade.passage / 2 - .02), depth, 1.3, .04)
      }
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
  // The composition as an image made after the station photos; the earlier
  // modelled version stays in the code but is off (it read as toys).
  const RELIEF_IMAGE = true
  if (RELIEF_IMAGE) {
    const map = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'mosaics/xatai-khatai.jpg')
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
    const relief = new T.MeshStandardMaterial({ map, roughness: .55, metalness: .05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .28 })
    const w = 3.5, h = w * 1285 / 1224
    const m = new T.Mesh(new T.PlaneGeometry(w, h), relief)
    m.position.set(0, 1.32 + h / 2, -hall.hallEnd + .03); g.add(m)
  } else khataiComposition(g, -hall.hallEnd + .02)
  for (const x of [-2.75, 2.75]) {
    const d = new T.Shape(archOutline(1.1, 1.75, 2.3, 12))
    // In front of the granite band (its face is at +.05): no shared plane.
    const m = new T.Mesh(new T.ShapeGeometry(d, 6), doorDark); m.position.set(x, 0, -hall.hallEnd + .075); g.add(m)
    const fr = new T.Mesh(archFrame(1.1, 1.75, 2.3, .08, .05), darkGranite); fr.position.set(x, 0, -hall.hallEnd + .08); g.add(fr)
    box(g, steel, x + .38, 1.05, -hall.hallEnd + .1, .03, .18, .03)
    const sp = new T.Mesh(new T.PlaneGeometry(.5, .18), servicePlate())
    sp.position.set(x, 1.95, -hall.hallEnd + .09); g.add(sp)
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

  sideHalls(g, f, stationNameplate('XƏTAİ'), [poster(0), poster(1), poster(2)], { here: 'Xətai' })
  track(g, f)
  tunnels(g, f)
  platformEndGates(g)
}
