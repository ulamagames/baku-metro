import * as T from 'three'
import { box, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// 20 Yanvar, Baku Metro (opened 31 December 1985; renamed 27 April 1992).
// Built 1:1 from real Wikimedia Commons interior photography:
// - Tall warm cream-travertine octagonal marble columns with stepped flared lotus capitals;
// - Cool grey polished granite floor with two crisp cream marble bands along the column rows;
// - Dropped 3D central ceiling bay framed by continuous warm recessed linear cove lighting,
//   side recessed lamp rows, exposed aisle ribs, and 3D framed burgundy/green/gold
//   ornamental ceiling medallions (zero flat 2D rings or tricolor strips, zero z-fighting);
// - Warm mottled beige-rose travertine track walls;
// - End wall features the real Martyrs' Lane Eternal Flame monument.

const CEIL = 5.18
const SOFFIT_Y = 4.86
const DECK_Y = 5.06
const COL_X = 4.65
const darkPlinth = paint(0x2d2825, .36, .08)
const warmStone = paint(0xd4c4ac, .34, .06)
const capBronze = new T.MeshStandardMaterial({ color: 0xb2986e, roughness: .38, metalness: .32 })
const burgundy = paint(0x5c1f29, .42, .06)
const goldRim = new T.MeshStandardMaterial({ color: 0xc29e58, roughness: .34, metalness: .55 })
const warmGlow = new T.MeshStandardMaterial({
  color: 0xfff8ea, emissive: 0xffebd0, emissiveIntensity: 3.4, roughness: .3,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function travertineMat(baseHex = '#ddd0be', veinHex = 'rgba(138,112,88,0.22)', seed = 20) {
  const m = label(512, 512, c => {
    c.fillStyle = baseHex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const d = Math.floor(r() * 14) - 7
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save(); c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = baseHex; c.fillRect(x0, y0, 256, 128)
        c.fillStyle = d >= 0 ? `rgba(255,246,232,${d * .012})` : `rgba(88,58,40,${-d * .012})`
        c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 6; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.2 + (r() - .5) * .35, len = 70 + r() * 115
          c.strokeStyle = v < 2 ? veinHex : 'rgba(255,248,238,0.2)'
          c.lineWidth = 1.4 + r() * 3.0
          c.beginPath()
          c.moveTo(sx, sy)
          c.quadraticCurveTo(
            sx + Math.cos(ang) * len * .5,
            sy + Math.sin(ang) * len * .5 + (r() - .5) * 14,
            sx + Math.cos(ang) * len,
            sy + Math.sin(ang) * len
          )
          c.stroke()
        }
        c.strokeStyle = 'rgba(98,82,66,0.28)'; c.lineWidth = 2; c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base); if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = .34; m.metalness = .04; m.envMapIntensity = .08
  return tileMat(m)
}

function graniteGreyMat(baseHex: string) {
  const m = label(512, 512, c => {
    c.fillStyle = baseHex; c.fillRect(0, 0, 512, 512)
    const r = random(1990)
    for (let i = 0; i < 6500; i++) {
      c.fillStyle = r() < .5 ? 'rgba(26,26,28,0.18)' : 'rgba(218,216,212,0.15)'
      const s = 1 + r() * 2.4
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(42,40,38,0.25)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .38; m.metalness = .04; m.envMapIntensity = .05
  return tileMat(m)
}

// Traditional Azerbaijani geometric medallion texture for the real recessed ceiling coffers.
function medallionMat(circular: boolean) {
  const m = label(512, 512, c => {
    c.fillStyle = '#5c1f29'; c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#c8a256'; c.lineWidth = 10
    if (circular) {
      c.beginPath(); c.arc(256, 256, 236, 0, Math.PI * 2); c.stroke()
      c.fillStyle = '#21543d'; c.beginPath(); c.arc(256, 256, 198, 0, Math.PI * 2); c.fill(); c.stroke()
      c.fillStyle = '#5c1f29'; c.beginPath(); c.arc(256, 256, 148, 0, Math.PI * 2); c.fill(); c.stroke()
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8
        c.strokeStyle = i % 2 === 0 ? '#e6cfa0' : '#c8a256'; c.lineWidth = 4
        c.beginPath()
        c.moveTo(256 + Math.cos(a) * 52, 256 + Math.sin(a) * 52)
        c.lineTo(256 + Math.cos(a) * 188, 256 + Math.sin(a) * 188)
        c.stroke()
      }
      c.fillStyle = '#e8d7b2'; c.beginPath(); c.arc(256, 256, 52, 0, Math.PI * 2); c.fill()
      c.strokeStyle = '#5c1f29'; c.lineWidth = 6; c.stroke()
    } else {
      c.strokeRect(18, 18, 476, 476)
      c.fillStyle = '#21543d'; c.fillRect(46, 46, 420, 420); c.strokeRect(46, 46, 420, 420)
      c.fillStyle = '#5c1f29'; c.fillRect(92, 92, 328, 328); c.strokeRect(92, 92, 328, 328)
      // 8-point geometric star motif.
      c.fillStyle = '#c8a256'
      for (const rot of [0, Math.PI / 4]) {
        c.save(); c.translate(256, 256); c.rotate(rot)
        c.strokeStyle = '#e8d4a4'; c.lineWidth = 6; c.strokeRect(-96, -96, 192, 192)
        c.restore()
      }
      c.fillStyle = '#e8d7b2'; c.beginPath(); c.arc(256, 256, 42, 0, Math.PI * 2); c.fill()
      c.strokeStyle = '#5c1f29'; c.lineWidth = 5; c.stroke()
    }
  })
  m.roughness = .48; m.metalness = .12
  return m
}

function materials20Yanvar() {
  const base = baseMaterials()
  const marble = travertineMat('#ddd0be', 'rgba(138,112,88,0.2)', 20)
  const pylonMarble = travertineMat('#d9a984', 'rgba(150,88,60,0.34)', 27)
  const trackMarble = travertineMat('#d8b08e', 'rgba(150,92,64,0.3)', 34)
  const floor = graniteGreyMat('#6d7074')
  const sideFloor = graniteGreyMat('#626569')
  const passageFloor = graniteGreyMat('#74777b')
  const edgeStone = graniteGreyMat('#dad5cc')
  const plinthStone = graniteGreyMat('#352a26')
  const plaster = paint(0xe8e2d8, .78, 0)
  const vault = paint(0xe9e6e0, .82, 0)
  const ribs = paint(0xcfc8bc, .48, .04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

// The photos show two long fluorescent lines down the nave and, between
// them, a run of memorial panels; the first-pass lamps and medallions stay
// in the code but off.
const PHOTO_CEILING = true
const sawTooth = new T.ConeGeometry(.09, .18, 4)

export async function build20Yanvar(root: T.Group) {
  const muralMat = await photo('20yanvar-mural', .38)
  const f = materials20Yanvar()
  const g = new T.Group()
  g.name = '20 Yanvar'
  root.add(g)

  const L = hall.platformEnd
  const creamBand = paint(0xe4dac9, .3, .04)
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  // Two crisp cream marble bands running straight along the column rows (matching real photo).
  for (const s of [-1, 1]) {
    box(g, creamBand, s * COL_X, .002, 0, 1.08, .004, 2 * L)
  }

  // Real 3D ceiling: central deck raised above stepped side soffit beams + continuous cove light + aisle ribs.
  const centerDeck = new T.Mesh(new T.PlaneGeometry(8.6, 2 * L), f.vault)
  centerDeck.rotation.x = Math.PI / 2
  centerDeck.position.set(0, DECK_Y, 0)
  g.add(centerDeck)
  for (const s of [-1, 1]) {
    // Side aisle ceilings above exposed transverse ribs.
    const sideCeil = new T.Mesh(new T.PlaneGeometry(hall.wall - 4.2, 2 * L), f.vault)
    sideCeil.rotation.x = Math.PI / 2
    sideCeil.position.set(s * (4.2 + (hall.wall - 4.2) / 2), CEIL, 0)
    g.add(sideCeil)
    // Dropped soffit beam framing the central ceiling deck.
    box(g, f.ribs, s * 4.65, SOFFIT_Y + .16, 0, 1.08, .32, 2 * L)
    // Continuous recessed warm linear cove light strip running along the inner soffit edge.
    box(g, warmGlow, s * 3.92, DECK_Y - .14, 0, .20, .06, 2 * L - 8)
    box(g, goldRim, s * 4.08, DECK_Y - .14, 0, .05, .10, 2 * L - 8)
  }

  // Real 3D recessed ceiling medallions (burgundy/green/gold coffers — zero 2D floating rings, zero z-fighting!).
  const medCircle = medallionMat(true)
  const medRect = medallionMat(false)
  const step = 6.2
  let idx = 0
  for (let z = -37.2; z <= 37.2; z += step, idx++) {
    // Exposed transverse ribs across side aisles (matching real photo).
    for (const s of [-1, 1]) {
      box(g, f.ribs, s * 7.8, CEIL - .18, z, 6.2, .36, .42)
    }
    if (z + step <= 38 && !PHOTO_CEILING) {
      const mz = z + step / 2
      // Twin rows of real 3D recessed rectangular ceiling lamps inside the central deck.
      for (const s of [-1, 1]) {
        for (const dz of [-1.55, 1.55]) {
          box(g, goldRim, s * 2.75, DECK_Y - .03, mz + dz, .62, .06, 1.18)
          box(g, warmGlow, s * 2.75, DECK_Y - .065, mz + dz, .52, .02, 1.06)
        }
        // Subtle aisle lighting fixtures.
        box(g, goldRim, s * 9.0, CEIL - .03, mz, 1.24, .06, 2.54)
        box(g, warmGlow, s * 9.0, CEIL - .065, mz, 1.12, .02, 2.40)
      }
      // 3D stepped coffer frame + ornamental medallion cleanly suspended below DECK_Y (no z-fighting!).
      if (idx % 2 === 0) {
        const frame = new T.Mesh(new T.CylinderGeometry(1.42, 1.48, .12, 32), goldRim)
        frame.position.set(0, DECK_Y - .06, mz); g.add(frame)
        const recess = new T.Mesh(new T.CylinderGeometry(1.32, 1.32, .06, 32), burgundy)
        recess.position.set(0, DECK_Y - .10, mz); g.add(recess)
        const art = new T.Mesh(new T.CircleGeometry(1.26, 32), medCircle)
        art.rotation.x = Math.PI / 2; art.position.set(0, DECK_Y - .135, mz); g.add(art)
      } else {
        box(g, goldRim, 0, DECK_Y - .06, mz, 2.56, .12, 4.08)
        box(g, burgundy, 0, DECK_Y - .10, mz, 2.38, .06, 3.88)
        const art = new T.Mesh(new T.PlaneGeometry(2.26, 3.74), medRect)
        art.rotation.x = Math.PI / 2; art.position.set(0, DECK_Y - .135, mz); g.add(art)
      }
    }
  }

  if (PHOTO_CEILING) memorialCeiling(g, L)

  // Tall cream-travertine octagonal marble columns with stepped flared lotus capitals (no red bands).
  for (const s of [-1, 1]) {
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      const plinth = new T.Mesh(new T.CylinderGeometry(.48, .53, .22, 8), darkPlinth)
      plinth.rotation.y = Math.PI / 8; plinth.position.set(cx, .11, z); g.add(plinth)
      const baseRing = new T.Mesh(new T.CylinderGeometry(.44, .50, .16, 8), warmStone)
      baseRing.rotation.y = Math.PI / 8; baseRing.position.set(cx, .30, z); g.add(baseRing)
      const shaft = new T.Mesh(new T.CylinderGeometry(.41, .43, 3.64, 8), f.pylonMarble)
      shaft.rotation.y = Math.PI / 8; shaft.position.set(cx, 2.20, z); g.add(shaft)
      // 3-tier flared lotus-corbel capital matching real 20 Yanvar columns.
      const neck = new T.Mesh(new T.CylinderGeometry(.46, .41, .10, 8), capBronze)
      neck.rotation.y = Math.PI / 8; neck.position.set(cx, 4.07, z); g.add(neck)
      const cap1 = new T.Mesh(new T.CylinderGeometry(.56, .45, .36, 8), warmStone)
      cap1.rotation.y = Math.PI / 8; cap1.position.set(cx, 4.30, z); g.add(cap1)
      const cap2 = new T.Mesh(new T.CylinderGeometry(.66, .56, .28, 8), f.pylonMarble)
      cap2.rotation.y = Math.PI / 8; cap2.position.set(cx, 4.62, z); g.add(cap2)
      const abacus = new T.Mesh(new T.CylinderGeometry(.70, .70, .10, 8), capBronze)
      abacus.rotation.y = Math.PI / 8; abacus.position.set(cx, 4.81, z); g.add(abacus)
      // Saw-tooth crown under the abacus, as on the real capitals.
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2
        const t = new T.Mesh(sawTooth, warmStone)
        t.position.set(cx + Math.cos(a) * .64, 4.68, z + Math.sin(a) * .64); t.rotation.set(Math.PI, -a, 0); g.add(t)
      }
      block(cx, z, .94, .94, 4)
    }
  }

  shallowEndBlocksAndStairs(g, f, SOFFIT_Y + .18, darkPlinth, muralMat, 'Tbilisi pr.', '20 Yanvar dairəsi')
  sideHalls(g, f, stationNameplate('20 YANVAR'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: '20 Yanvar' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}

// Fluorescent lines and the memorial panels framed in carved brown borders:
// a flag oval, the "Azərbaycan xalqı 20 Yanvar" carpet with carnations,
// and "Şəhidlərini heç vaxt unutmayacaq".
function memorialCeiling(g: T.Group, L: number) {
  const tube = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 3.2 })
  for (const s of [-1, 1]) for (const x of [s * 2.55, s * 2.95]) box(g, tube, x, DECK_Y - .04, 0, .1, .05, 2 * L - 6)
  const carpet = label(512, 1024, c => {
    c.fillStyle = '#6a3a22'; c.fillRect(0, 0, 512, 1024)
    for (let i = 0; i < 64; i++) { c.fillStyle = i % 2 ? '#8a5530' : '#4c2816'; c.fillRect(0, i * 16, 26, 16); c.fillRect(486, i * 16, 26, 16) }
    c.fillStyle = '#0f6f5c'; c.fillRect(40, 30, 432, 300)
    c.fillStyle = '#c8202b'; c.fillRect(40, 330, 432, 260)
    c.fillStyle = '#0f6f5c'; c.fillRect(40, 590, 432, 400)
    c.fillStyle = '#f4f1ea'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 64px Arial'; c.fillText('AZƏRBAYCAN', 256, 90); c.fillText('XALQI', 256, 180); c.fillText('20 YANVAR', 256, 270)
    c.fillStyle = '#f4f1ea'; c.beginPath(); c.ellipse(256, 460, 160, 90, 0, 0, Math.PI * 2); c.fill()
    for (let k = 0; k < 7; k++) { c.fillStyle = '#d41c2a'; c.beginPath(); c.arc(170 + k * 28, 440 + (k % 2) * 20, 26, 0, Math.PI * 2); c.fill() }
    c.strokeStyle = '#2d7a2a'; c.lineWidth = 6; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(200 + k * 25, 470); c.lineTo(230 + k * 10, 530); c.stroke() }
    c.fillStyle = '#f4f1ea'; c.font = '700 50px Arial'
    c.fillText('ŞƏHİDLƏRİNİ', 256, 690); c.fillText('HEÇ VAXT', 256, 790); c.fillText('UNUTMAYACAQ', 256, 890)
  }, .35)
  const flag = label(512, 256, c => {
    c.fillStyle = '#e8e2d6'; c.fillRect(0, 0, 512, 256)
    c.save(); c.beginPath(); c.ellipse(256, 128, 240, 112, 0, 0, Math.PI * 2); c.clip()
    c.fillStyle = '#0092bc'; c.fillRect(0, 0, 512, 86); c.fillStyle = '#e4002b'; c.fillRect(0, 86, 512, 86); c.fillStyle = '#00af66'; c.fillRect(0, 172, 512, 84)
    c.fillStyle = '#fff'; c.beginPath(); c.arc(240, 128, 32, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#e4002b'; c.beginPath(); c.arc(250, 128, 26, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#fff'; c.beginPath()
    for (let k = 0; k < 16; k++) { const r = k % 2 ? 7 : 16, a = k / 16 * Math.PI * 2; c.lineTo(282 + Math.cos(a) * r, 128 + Math.sin(a) * r) }
    c.fill(); c.restore()
  }, .3)
  const zs: number[] = []
  for (let z = -34; z <= 34; z += 12.4) zs.push(z)
  zs.forEach((z, i) => {
    box(g, paint(0x4a2a18, .5, .1), 0, DECK_Y - .05, z, 2.3, .1, 4.6)
    const p = new T.Mesh(new T.PlaneGeometry(2.1, 4.2), carpet)
    // Facing down, reading for someone walking towards +z.
    p.rotation.set(Math.PI / 2, 0, Math.PI); p.position.set(0, DECK_Y - .105, z); g.add(p)
    void i
    const fz = z + 6.2
    if (fz < 38) {
      const f = new T.Mesh(new T.CircleGeometry(1, 48), flag)
      f.scale.set(1.3, .6, 1); f.rotation.set(Math.PI / 2, 0, Math.PI); f.position.set(0, DECK_Y - .03, fz); g.add(f)
    }
  })
}
