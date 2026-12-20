import * as T from 'three'
import { box, rod, paint, label, block, random, walk } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, doorRed, steel, servicePlate, escalatorUnits, buildVestibule, vestibule } from './baku'
import { NIZAMI_ESCALATOR, nizamiUpper, registerEscalator, type EscalatorConfig } from './escalator'

// Dərnəgül, Baku Metro (opened 29 June 2011; northern terminus of the Green Line).
// Built 1:1 from real Wikimedia Commons station photography (Dernegul_metro_station.jpg):
// - Column-free sweeping bright white/ivory barrel vault;
// - Real 3D stepped white suspended canopy bays carrying curved glowing concave
//   white light diffusers suspended on brushed-bronze struts;
// - Mirror-glossy cream-ivory marble floor inlaid with warm beige-brown sweeping
//   geometric arcs, corner wedges, and center rosette medallions;
// - Cream champagne marble track walls lined with sweeping 3D curved beige-gold
//   parabolic arch moldings (zero flat 2D cartoon stripes);
// - Real 3D sculpted dark-bronze & gold teardrop "buta" benches down the centerline;
// - Pure cream-marble dead-end wall with bronze framing and twin service doors.

const SPRING_Y = 3.55
const CROWN_Y = 6.95
const darkEspresso = paint(0x281e18, .28, .12)
const bronze = new T.MeshStandardMaterial({ color: 0x6e5232, roughness: .4, metalness: .5 })
const goldTrim = new T.MeshStandardMaterial({ color: 0xc29c56, roughness: .34, metalness: .55 })
const warmBeigeBand = paint(0x9d8668, .3, .08)
const canopyWhite = paint(0xf4f2ec, .62, .02)
const diffuserGlow = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xfff8ec, emissiveIntensity: 3.4, roughness: .22, side: T.DoubleSide,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function creamMarbleMat(baseHex: string, veinHex: string, seed: number, rough = .26) {
  const m = label(512, 512, c => {
    c.fillStyle = baseHex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const d = Math.floor(r() * 10) - 5
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save(); c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = baseHex; c.fillRect(x0, y0, 256, 128)
        c.fillStyle = d >= 0 ? `rgba(255,250,240,${d * .012})` : `rgba(120,96,68,${-d * .01})`
        c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 5; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.22 + (r() - .5) * .36, len = 60 + r() * 110
          c.strokeStyle = v === 0 ? veinHex : 'rgba(255,252,246,0.22)'
          c.lineWidth = 1.2 + r() * 2.4
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.cos(ang) * len * .5, sy + Math.sin(ang) * len * .5 + (r() - .5) * 12, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); c.stroke()
        }
        c.strokeStyle = 'rgba(130,112,86,0.2)'; c.lineWidth = 1.8; c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base); if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = rough; m.metalness = .04; m.envMapIntensity = .10
  return tileMat(m)
}

function materialsDarnagul() {
  const base = baseMaterials()
  const marble = creamMarbleMat('#e2d7bf', 'rgba(150,132,100,0.22)', 2011, .24)
  const pylonMarble = marble
  const trackMarble = creamMarbleMat('#dfd7c2', 'rgba(156,132,96,0.22)', 2012, .26)
  const floor = creamMarbleMat('#e9dabd', 'rgba(170,140,98,0.18)', 2013, .22)
  const sideFloor = creamMarbleMat('#e3d3b5', 'rgba(160,130,92,0.2)', 2014, .24)
  const passageFloor = creamMarbleMat('#e2dccb', 'rgba(162,140,104,0.16)', 2015, .24)
  const edgeStone = creamMarbleMat('#ede8dc', 'rgba(170,155,125,0.12)', 2016, .28)
  const plinthStone = creamMarbleMat('#4a3222', 'rgba(110,80,56,0.3)', 2017, .26)
  const plaster = paint(0xf2efe7, .78, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f2eb, roughness: .72, side: T.DoubleSide })
  const ribs = paint(0xdfd9cb, .4, .06)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

// Barrel vault between z0 and z1 over the arc angles a0..a1 (0 = +x wall,
// PI = -x wall); by default the whole vault centred on z = 0.
function singleVaultGeometry(length: number, segs = 48, z0 = -length / 2, z1 = length / 2, a0 = 0, a1 = Math.PI) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let zi = 0; zi <= 1; zi++) {
    const z = zi === 0 ? z0 : z1
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (a1 - a0) * (i / segs)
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

function addVaultEndLunette(root: T.Group, mat: T.Material, z: number, facingIn: number, opening = 0) {
  // With an opening the lunette is two pieces, each ending inside the
  // stairwell wall, so nothing spans the well under its stepped ceiling.
  const pieces: T.Shape[] = []
  const at = (i: number) => {
    const a = Math.PI * (1 - i / 72)
    return new T.Vector2(Math.cos(a) * hall.wall, SPRING_Y + Math.sin(a) * (CROWN_Y - SPRING_Y))
  }
  if (!opening) {
    const s = new T.Shape(); s.moveTo(-hall.wall, SPRING_Y)
    for (let i = 0; i <= 72; i++) s.lineTo(at(i).x, at(i).y)
    s.closePath(); pieces.push(s)
  } else {
    const cut = opening + .15
    for (const side of [-1, 1]) {
      const s = new T.Shape(); s.moveTo(side * hall.wall, SPRING_Y)
      for (let i = 0; i <= 72; i++) {
        const p = at(side < 0 ? i : 72 - i)
        if (Math.abs(p.x) < cut) break
        s.lineTo(p.x, p.y)
      }
      const yc = SPRING_Y + Math.sqrt(1 - (cut / hall.wall) ** 2) * (CROWN_Y - SPRING_Y)
      s.lineTo(side * cut, yc); s.lineTo(side * cut, SPRING_Y); s.closePath(); pieces.push(s)
    }
  }
  for (const s of pieces) {
    const m = new T.Mesh(new T.ShapeGeometry(s, 4), mat)
    m.position.set(0, 0, z)
    if (facingIn < 0) m.rotation.y = Math.PI
    root.add(m)
  }
}

// 3D curved concave glowing ceiling diffuser + stepped suspended white canopy bay (exact match to photo).
function addCurvedCanopyBay(root: T.Group, z: number) {
  const grp = new T.Group()
  grp.position.set(0, 0, z)
  // Upper stepped white perforated wing panel.
  box(grp, canopyWhite, 0, 6.22, 0, 5.6, .08, 6.4)
  // Recessed dark gap shadow above the lower wing panels for crisp 3D depth.
  for (const s of [-1, 1]) {
    box(grp, canopyWhite, s * 2.15, 6.08, 0, 1.55, .07, 4.6)
  }
  // Rows of small round downlights set into the flat panels.
  const dot = new T.CircleGeometry(.07, 12).rotateX(Math.PI / 2)
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) {
    const a = new T.Mesh(dot, diffuserGlow); a.position.set(s * 2.15, 6.04, i * .95); grp.add(a)
    const b = new T.Mesh(dot, diffuserGlow); b.position.set(s * 1.0, 6.175, i * 1.2 + .6 * (i < 0 ? 1 : -1) * 0); grp.add(b)
  }
  // Curved concave glowing white diffuser shell (cylindrical arc!).
  const w = 3.2, d = 3.6, segs = 16
  const pos: number[] = [], idx: number[] = []
  for (let zi = 0; zi <= 1; zi++) {
    const zz = (zi - .5) * d
    for (let xi = 0; xi <= segs; xi++) {
      const t = (xi / segs) * 2 - 1
      const x = t * (w / 2)
      const y = 5.42 + t * t * .28
      pos.push(x, y, zz)
    }
  }
  const stride = segs + 1
  for (let xi = 0; xi < segs; xi++) {
    const a = xi, b = xi + 1, c = stride + xi, d0 = stride + xi + 1
    idx.push(a, c, b, b, c, d0)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  grp.add(new T.Mesh(geo, diffuserGlow))
  // Metallic frame rim along the curved light ends.
  for (const dz of [-d / 2, d / 2]) {
    const pts: T.Vector3[] = []
    for (let xi = 0; xi <= segs; xi++) {
      const t = (xi / segs) * 2 - 1
      pts.push(new T.Vector3(t * (w / 2), 5.42 + t * t * .28, dz))
    }
    grp.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, .035, 8, false), goldTrim))
  }
  // 4 angled brushed-bronze suspension struts connecting canopy to diffuser corners.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(grp, goldTrim, sx * 1.62, 5.72, sz * 1.82, sx * 2.15, 6.20, sz * 2.45, .025, 8)
  }
  root.add(grp)
}

// Openwork "buta" (paisley) sculpture-bench, as on the Dərnəgül platform:
// a tall dark-bronze paisley standing upright with its curled tip at the
// top, pierced with smaller paisleys and slots, a gold disc low in its
// belly, and a seat across the lower curve.
function paisley(scale: number, x = 0, y = 0, flip = 1) {
  const s = new T.Shape()
  const p = (px: number, py: number) => [x + flip * px * scale, y + py * scale] as const
  s.moveTo(...p(0, 0))
  s.bezierCurveTo(...p(0.62, 0.0), ...p(0.78, 0.55), ...p(0.52, 0.98))
  s.bezierCurveTo(...p(0.30, 1.32), ...p(0.06, 1.46), ...p(-0.10, 1.70))
  s.bezierCurveTo(...p(-0.22, 1.86), ...p(-0.06, 1.98), ...p(0.08, 1.90))
  s.bezierCurveTo(...p(-0.18, 2.02), ...p(-0.40, 1.80), ...p(-0.38, 1.58))
  s.bezierCurveTo(...p(-0.62, 1.30), ...p(-0.74, 0.72), ...p(-0.56, 0.34))
  s.bezierCurveTo(...p(-0.44, 0.10), ...p(-0.24, 0.0), ...p(0, 0))
  return s
}
// Buta bench after the station photos: a black slatted seat running along
// the platform between two openwork paisley ends (black, edged with a thin
// gold line, a gold disc in the belly, the tail curling over as the back),
// with a train-time monitor on two brass poles at one end.
const benchBlack = new T.MeshStandardMaterial({ color: 0x141917, roughness: .38, metalness: .45 })
const benchGold = new T.MeshStandardMaterial({ color: 0xc9a24e, roughness: .3, metalness: .8 })
function addButaBench(root: T.Group, z: number) {
  const grp = new T.Group()
  grp.position.set(0, 0, z)
  const half = 1.0, sc = .7
  const outer = paisley(sc, .05, 0)
  const innerP = paisley(sc * .76, .035, sc * .2)
  const frame = paisley(sc, .05, 0)
  frame.holes.push(new T.Path(innerP.getPoints(40).reverse()))
  const endGeo = new T.ExtrudeGeometry(frame, { depth: .07, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 24 })
  endGeo.translate(0, 0, -.035)
  const edge = (shape: T.Shape, zz: number) => {
    const pts = shape.getPoints(60).map(p => new T.Vector3(p.x, p.y, zz))
    return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 160, .007, 5, true)
  }
  const disc = { x: .06, y: sc * .46 }
  for (const ez of [-half, half]) {
    const end = new T.Group(); end.position.z = ez; grp.add(end)
    end.add(new T.Mesh(endGeo, benchBlack))
    // Thin gold line round the outside and the opening, on both faces.
    for (const f of [-1, 1]) {
      end.add(new T.Mesh(edge(outer, f * .049), benchGold))
      end.add(new T.Mesh(edge(innerP, f * .049), benchGold))
    }
    // Openwork inside: black ribs fanning from the disc, a ring round it.
    const inPts = innerP.getPoints(28)
    for (let k = 1; k < inPts.length - 1; k += 3) {
      const p = inPts[k]
      // Ribs stop just short of the opening's edge, inside the gold line.
      const q = new T.Vector2(p.x, p.y).lerp(new T.Vector2(disc.x, disc.y), .04)
      rod(end, benchBlack, disc.x, disc.y, 0, q.x, q.y, 0, .013, 6)
    }
    const ring = new T.Mesh(new T.TorusGeometry(.17, .018, 8, 32), benchBlack)
    ring.position.set(disc.x, disc.y, 0); end.add(ring)
    for (const f of [-1, 1]) {
      const d = new T.Mesh(new T.CylinderGeometry(.13, .13, .012, 32), benchGold)
      d.rotation.x = Math.PI / 2; d.position.set(disc.x, disc.y, f * .03); end.add(d)
    }
  }
  // Seat of black slats between the ends, on a frame; the back follows the
  // rising tail of the paisley.
  for (let k = 0; k < 5; k++) box(grp, benchBlack, .3 - k * .11, .46, 0, .09, .04, 2 * half - .08)
  box(grp, benchBlack, .08, .40, 0, .5, .06, 2 * half - .1)
  // Back slats carried by the frame band of each end (not across its opening).
  for (let k = 0; k < 4; k++) {
    const t = k / 3
    box(grp, benchBlack, -.40 - t * .06, .60 + t * .36, 0, .05, .09, 2 * half + .02)
  }
  // Seat rails tying the seat into both frames.
  for (const sx of [.3, -.16]) box(grp, benchBlack, sx, .42, 0, .05, .05, 2 * half + .02)
  // Monitor on two brass poles rising behind the middle of the seat.
  const mx = -.5
  for (const pz of [-.32, .32]) rod(grp, benchGold, mx, 0, pz, mx, 2.05, pz, .03, 10)
  box(grp, benchBlack, mx, 2.38, 0, .14, .72, 1.16)
  const screen = label(512, 300, c => {
    c.fillStyle = '#eef3fb'; c.fillRect(0, 0, 512, 300)
    c.fillStyle = '#1d4f9c'; c.fillRect(0, 0, 512, 40); c.fillRect(0, 40, 26, 260)
    c.fillStyle = '#fff'; c.font = '700 22px Arial'; c.textBaseline = 'middle'
    c.fillText('20.12.2026', 36, 21); c.textAlign = 'right'; c.fillText('+9°', 496, 21)
    c.textAlign = 'center'; c.fillStyle = '#1d2230'; c.font = '700 34px Arial'; c.fillText('12:40', 256, 21)
    c.textAlign = 'left'; c.font = '600 21px Arial'
    for (const [i, t] of ['Növbəti qatar · Next train', 'Xətai  2:15', 'Mikayıl Müşfiq küç.', 'S.S. Axundov küç.'].entries()) c.fillText(t, 44, 80 + i * 52)
  }, 1)
  for (const f of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(1.06, .62), screen)
    m.position.set(mx + f * .072, 2.38, 0); m.rotation.y = f * Math.PI / 2; grp.add(m)
  }
  root.add(grp)
  block(0, z, 1.3, 2 * half + .2, 1.8)
}

function buildDarnagulEnds(root: T.Group, f: ReturnType<typeof materialsDarnagul>) {
  const depth = hall.platformEnd - hall.hallEnd
  const deadZ = -(hall.hallEnd + depth / 2)
  const exitZ = hall.hallEnd + depth / 2
  const endH = SPRING_Y + 1.65

  // Dead-end warm cream marble wall (exact look from real photo — zero fake mural or hall-of-mirrors photo).
  box(root, f.marble, 0, endH / 2, deadZ, 2 * hall.pylon, endH, depth)
  box(root, f.vault, 0, (endH + CROWN_Y) / 2, deadZ, 2 * hall.pylon, CROWN_Y - endH, depth)
  box(root, darkEspresso, 0, .14, deadZ, 2 * hall.pylon + .04, .28, depth + .04)
  box(root, goldTrim, 0, 3.38, -hall.hallEnd + .04, 2 * hall.pylon, .08, .08)
  block(0, deadZ, 2 * hall.pylon, depth, endH)
  // Twin service doors + subtle 3D marble-and-bronze geometric central panel.
  box(root, bronze, 0, 2.0, -hall.hallEnd + .03, 2.38, 2.75, .06)
  box(root, f.trackMarble, 0, 2.0, -hall.hallEnd + .055, 2.16, 2.52, .04)
  const dia = new T.Mesh(new T.BoxGeometry(1.15, 1.15, .05), goldTrim)
  dia.position.set(0, 2.0, -hall.hallEnd + .075); dia.rotation.z = Math.PI / 4; root.add(dia)
  const inner = new T.Mesh(new T.BoxGeometry(.92, .92, .06), f.marble)
  inner.position.set(0, 2.0, -hall.hallEnd + .082); inner.rotation.z = Math.PI / 4; root.add(inner)
  for (const x of [-2.6, 2.6]) {
    box(root, doorRed, x, 1.05, -hall.hallEnd + .025, 1.0, 2.1, .05)
    box(root, steel, x + (x < 0 ? .38 : -.38), 1.05, -hall.hallEnd + .065, .03, .18, .03)
    const s = new T.Mesh(new T.PlaneGeometry(.62, .22), servicePlate())
    s.position.set(x, 1.72, -hall.hallEnd + .055)
    root.add(s)
  }

  // Exit end, after the station photos: a wide stair between cream marble
  // walls with brown arcs and steel handrails, under a white ceiling that
  // steps up with the flight; a landing with a granite star rosette; then a
  // bank of three escalators with blue-lit balustrades rising to the hall.
  const w = 7.8, hw = w / 2, z0 = hall.hallEnd
  const flankW = hall.pylon - hw
  for (const s of [-1, 1]) {
    // Flank blocks start behind the stairwell wall (no coplanar faces).
    const cx = s * (hw + .3 + (flankW - .3) / 2)
    box(root, f.marble, cx, endH / 2, exitZ, flankW - .3, endH, depth)
    box(root, darkEspresso, s * (hw + flankW / 2), .14, z0 + .1, flankW + .04, .28, .24)
    box(root, goldTrim, s * (hw + flankW / 2), 3.38, z0 - .04, flankW, .08, .08)
    box(root, f.vault, cx, (endH + CROWN_Y) / 2, exitZ, flankW - .3, CROWN_Y - endH, depth)
    block(cx, exitZ, flankW - .3, depth, endH)
  }
  // Wall over the opening, with a dark header carrying the train monitor.
  box(root, f.marble, 0, (4.3 + endH) / 2, z0 + .15, w, endH - 4.3, .3)
  box(root, f.vault, 0, (endH + CROWN_Y) / 2, z0 + .15, w, CROWN_Y - endH, .3)
  box(root, darkEspresso, 0, 3.8, z0 + .15, w, 1.0, .32)
  box(root, steel, 0, 3.38, z0 - .02, w, .05, .05)
  const monitor = label(512, 288, c => {
    c.fillStyle = '#0f3d8c'; c.fillRect(0, 0, 512, 288)
    c.fillStyle = '#1b5fc9'; c.fillRect(0, 0, 512, 56)
    c.fillStyle = '#ffffff'; c.font = '700 30px Arial'; c.textBaseline = 'middle'
    c.fillText('Dərnəgül', 20, 29); c.textAlign = 'right'; c.fillText('12:40', 492, 29)
    c.textAlign = 'left'; c.font = '600 28px Arial'
    c.fillText('Növbəti qatar', 24, 110); c.fillText('Xətai', 24, 170)
    c.textAlign = 'right'; c.font = '700 56px Arial'; c.fillStyle = '#ffd24a'
    c.fillText('2:15', 488, 140)
    c.fillStyle = '#9fc2ff'; c.font = '500 22px Arial'; c.textAlign = 'left'
    c.fillText('Bakı Metropoliteni', 24, 250)
  }, 1.1)
  box(root, f.edgeStone, 0, 3.8, z0 - .04, 1.36, .8, .08)
  const mon = new T.Mesh(new T.PlaneGeometry(1.28, .72), monitor)
  mon.position.set(0, 3.8, z0 - .085); mon.rotation.y = Math.PI; root.add(mon)
  const exitSign = label(512, 128, c => {
    c.fillStyle = '#0d6b3a'; c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 54px Arial'; c.fillText('ŞƏHƏRƏ ÇIXIŞ', 256, 66)
  }, 1.2)
  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.PlaneGeometry(1.5, .375), exitSign)
    e.position.set(s * 2.45, 3.8, z0 - .02); e.rotation.y = Math.PI; root.add(e)
  }

  const steps = 16, tread = .42, riser = .2
  const zs = z0 + .9, zTop = zs + steps * tread, yTop = steps * riser
  const slope = Math.atan2(yTop, zTop - zs)
  const sloped = (mat: T.Material, x: number, y: number, z: number, sx: number, sy: number, len: number) => {
    const m = new T.Mesh(new T.BoxGeometry(sx, sy, len), mat)
    m.position.set(x, y, z); m.rotation.x = -slope; root.add(m)
  }
  const stairStone = paint(0xd9d2c4, .45, .04)
  const nosing = paint(0x3a3430, .7, .05)
  for (let i = 0; i < steps; i++) {
    const top = (i + 1) * riser, z = zs + (i + .5) * tread
    box(root, stairStone, 0, top / 2, z, w - .5, top, tread)
    box(root, nosing, 0, top - .004, z - tread / 2 + .04, w - .5, .012, .05)
  }
  const landingEnd = 57.5
  const escZ0 = 58.5, escRise = 7, escLen = escRise / Math.tan(Math.PI / 6)
  const yUp = yTop + escRise
  // Nizami's vestibule, moved onto the head of these escalators.
  const shift = new T.Vector3(0, yUp - vestibule.y, escZ0 + escLen + NIZAMI_ESCALATOR.flat - nizamiUpper)
  const zEnd = vestibule.z0 + shift.z
  box(root, stairStone, 0, yTop / 2, (zTop + landingEnd) / 2, w, yTop, landingEnd - zTop)
  box(root, stairStone, 0, yTop / 2, (landingEnd + escZ0 + 1) / 2, w, yTop, escZ0 + 1 - landingEnd)

  // Granite star rosette on the landing.
  const rz = (zTop + landingEnd) / 2, ry = yTop + .003
  const flat = (geo: T.BufferGeometry, mat: T.Material, y: number) => {
    const m = new T.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(0, y, rz); root.add(m)
  }
  flat(new T.CircleGeometry(3.3, 64), paint(0x8a6c58, .35, .05), ry)
  flat(new T.RingGeometry(2.35, 2.6, 64), paint(0x3d2e26, .3, .05), ry + .002)
  const star = new T.Shape()
  for (let k = 0; k < 16; k++) {
    const r = k % 2 ? .7 : 2.2, t = k / 16 * Math.PI * 2
    k ? star.lineTo(Math.cos(t) * r, Math.sin(t) * r) : star.moveTo(r, 0)
  }
  flat(new T.ShapeGeometry(star), paint(0xece6da, .3, .04), ry + .004)

  // Side walls: marble, dark plinth following the flight, brown arcs, rails.
  const wallH = yUp + 4
  const arcMat = paint(0x6d4a34, .35, .1)
  arcMat.side = T.DoubleSide
  const plinthBrown = paint(0x4a3222, .3, .1)
  // Flat granite band inlaid in the wall plane, following a curve in (z, y).
  const band = (x: number, pts: T.Vector2[], width = .1) => {
    const pos: number[] = [], idx: number[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
      const t = new T.Vector2(b.x - a.x, b.y - a.y).normalize(), n = new T.Vector2(-t.y, t.x).multiplyScalar(width / 2)
      pos.push(x, p.y + n.y, p.x + n.x, x, p.y - n.y, p.x - n.x)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    root.add(new T.Mesh(g, arcMat))
  }
  // One arch per wall panel, springing from the top of the plinth: over the
  // flight (its feet on the sloping plinth) and over the landing.
  const plinthTop = (z: number) => Math.max(0, Math.min(yTop, (z - zs) * Math.tan(slope))) + .4
  for (const s of [-1, 1]) {
    const x = s * (hw + .15)
    box(root, f.marble, x, wallH / 2, (z0 + zEnd) / 2, .3, wallH, zEnd - z0)
    sloped(plinthBrown, s * (hw - .02), yTop / 2 + .2, (zs + zTop) / 2, .06, .4, Math.hypot(yTop, zTop - zs) + .2)
    box(root, plinthBrown, s * (hw - .02), .2, (z0 + zs) / 2, .06, .4, zs - z0 + .1)
    box(root, plinthBrown, s * (hw - .02), yTop + .2, (zTop + escZ0) / 2, .06, .4, escZ0 - zTop)
    const wx = s * (hw - .003)
    const arch = (za: number, zb: number, h: number) => {
      const pts: T.Vector2[] = []
      for (let k = 0; k <= 48; k++) {
        const t = k / 48, z = za + (zb - za) * t
        const foot = plinthTop(za) + (plinthTop(zb) - plinthTop(za)) * t
        pts.push(new T.Vector2(z, foot + Math.sin(Math.PI * t) * h))
      }
      band(wx, pts)
    }
    arch(zs + .4, zTop - .2, 2.5)
    arch(zTop + .3, escZ0 - NIZAMI_ESCALATOR.flat - .4, 2.7)
    // Steel handrail on short posts along the flight.
    const rx = s * (hw - .32)
    rod(root, steel, rx, .9, zs - .3, rx, yTop + .9, zTop, .028, 10)
    rod(root, steel, rx, yTop + .9, zTop, rx, yTop + .9, zTop + 1.2, .028, 10)
    for (let k = 0; k <= 4; k++) {
      const zz = zs + k / 4 * (zTop - zs)
      const yy = (zz - zs) * Math.tan(slope)
      rod(root, steel, rx, yy, zz, rx, yy + .9, zz, .018, 8)
    }
    // Info screens on the landing walls.
    box(root, darkEspresso, s * (hw - .03), yTop + 2.2, rz, .04, .7, 1.2)
    const sc = new T.Mesh(new T.PlaneGeometry(1.1, .6), paint(0x6fb4ff, .3, 0, 1.2))
    sc.position.set(s * (hw - .055), yTop + 2.2, rz); sc.rotation.y = -s * Math.PI / 2; root.add(sc)
  }

  // White ceiling stepping up with the flight, a lit slot in every riser.
  const ceilBase = 4.3
  for (let k = 0; k < 7; k++) {
    const za = z0 + .3 + k, y = ceilBase + k * .42
    box(root, canopyWhite, 0, y + .06, za + .5, w, .12, 1)
    box(root, canopyWhite, 0, y + .27, za + 1, w, .42, .06)
    box(root, diffuserGlow, 0, y + .1, za + .97, w - .2, .04, .02)
  }
  const landCeil = ceilBase + 7 * .42
  box(root, canopyWhite, 0, landCeil + .06, (z0 + 7.3 + escZ0) / 2, w, .12, escZ0 - z0 - 7.3)
  // Beams over the landing stop well short of the escalators: seen from the
  // top of the escalators the last ones read as a bar across the bank.
  for (let z = z0 + 8.1; z < escZ0 - 3.5; z += 1.3) box(root, canopyWhite, 0, landCeil - .12, z, w, .24, .22)
  // Ceiling over the escalators, sloped with them, with light panels.
  const escCeilY = landCeil + .06
  // Sloped ceiling from just before the incline to the vestibule wall.
  const ceilAt = (z: number) => escCeilY + .6 + (z - escZ0) * Math.tan(Math.PI / 6) - .06
  const c0 = escZ0, cLen = (zEnd - c0) / Math.cos(Math.PI / 6)
  const cm = new T.Mesh(new T.BoxGeometry(w, .12, cLen), canopyWhite)
  cm.position.set(0, (ceilAt(c0) + ceilAt(zEnd)) / 2 + .06, (c0 + zEnd) / 2); cm.rotation.x = -Math.PI / 6; root.add(cm)
  box(root, canopyWhite, 0, (landCeil + escCeilY + escRise + 1.5) / 2, escZ0 - .05, w, escRise + 1.5 - (landCeil - escCeilY), .1)
  for (let k = 0; k < 5; k++) {
    const t = (k + .5) / 5, z = escZ0 + t * escLen
    const p = new T.Mesh(new T.BoxGeometry(2.6, .03, 1.7), diffuserGlow)
    p.position.set(0, escCeilY + .6 + t * escRise - .13, z); p.rotation.x = -Math.PI / 6; root.add(p)
    for (const bx of [-2.4, 2.4]) {
      const c = new T.Mesh(new T.BoxGeometry(1.9, .03, 1.7), paint(0xe8dcc0, .6, .02))
      c.position.set(bx, escCeilY + .6 + t * escRise - .1, z); c.rotation.x = -Math.PI / 6; root.add(c)
    }
    const beam = new T.Mesh(new T.BoxGeometry(w, .3, .16), canopyWhite)
    beam.position.set(0, escCeilY + .6 + (t + .1) * escRise - .2, z + .1 * escLen); beam.rotation.x = -Math.PI / 6; root.add(beam)
  }
  // The hanging rules board over the escalator mouth read as a bar across
  // the escalators from above; it is off.
  const rulesBoard = false
  if (rulesBoard) {
  // Hanging board at the escalator mouth: clock, then the rules as pictograms.
  const rules = label(640, 360, c => {
    c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, 640, 360)
    c.fillStyle = '#1e2a3a'; c.fillRect(0, 0, 640, 46)
    c.fillStyle = '#fff'; c.font = '700 26px Arial'; c.textBaseline = 'middle'
    c.fillText('12:40', 20, 24); c.textAlign = 'right'; c.fillText('+12°C', 620, 24)
    c.textAlign = 'center'; c.fillStyle = '#1e2a3a'; c.font = '600 22px Arial'
    c.fillText('Eskalatorda davranış qaydaları', 320, 78)
    for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) {
      const x = 80 + k * 120, y = 160 + r * 110, ban = r === 1 || k > 2
      c.fillStyle = ban ? '#fff' : '#1f5fae'
      c.beginPath(); c.arc(x, y, 40, 0, Math.PI * 2); c.fill()
      c.fillStyle = ban ? '#222' : '#fff'
      c.beginPath(); c.arc(x, y - 18, 7, 0, Math.PI * 2); c.fill()
      c.fillRect(x - 6, y - 10, 12, 26); c.fillRect(x - 14, y - 6, 28, 5)
      if (ban) {
        c.strokeStyle = '#d42a2a'; c.lineWidth = 7
        c.beginPath(); c.arc(x, y, 37, 0, Math.PI * 2); c.stroke()
        c.beginPath(); c.moveTo(x - 26, y - 26); c.lineTo(x + 26, y + 26); c.stroke()
      }
    }
  }, .9)
  // Slim dark steel case, faces on both sides: the rules towards the people
  // coming up, the way to the trains for those coming down.
  const caseMat = paint(0x2b2e31, .4, .6)
  box(root, caseMat, 0, landCeil - 1.05, escZ0 - .4, 2.28, 1.34, .05)
  const rb = new T.Mesh(new T.PlaneGeometry(2.2, 1.24), rules)
  rb.position.set(0, landCeil - 1.05, escZ0 - .428); rb.rotation.y = Math.PI; root.add(rb)
  const toTrains = label(640, 360, c => {
    c.fillStyle = '#1e2a3a'; c.fillRect(0, 0, 640, 360)
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 64px Arial'; c.fillText('↓  QATARLARA', 320, 150)
    c.font = '500 36px Arial'; c.fillStyle = '#b9c6d8'; c.fillText('To the trains · Dərnəgül', 320, 230)
  }, .9)
  const rb2 = new T.Mesh(new T.PlaneGeometry(2.2, 1.24), toTrains)
  rb2.position.set(0, landCeil - 1.05, escZ0 - .372); root.add(rb2)
  for (const x of [-.9, .9]) rod(root, steel, x, landCeil - .37, escZ0 - .4, x, landCeil, escZ0 - .4, .012, 6)
  }

  // The escalators are Nizami's units on this bank's numbers.
  const esc: EscalatorConfig = { ...NIZAMI_ESCALATOR, bottom: escZ0, top: escZ0 + escLen, rise: escRise, base: yTop }
  registerEscalator('darnagul', esc)
  // Brushed stainless balustrades, as on the station's German escalators.
  escalatorUnits(root, esc, { panel: paint(0xaeb2b6, .3, .85), lamps: true })
  // Close the pit under the bank: a slab beneath the trusses along the
  // incline and under both flat runs, so nothing shows between the units.
  const pit = paint(0x121314, .9, .1)
  const under = new T.Mesh(new T.BoxGeometry(w, .2, escLen / Math.cos(Math.PI / 6) + 2), pit)
  under.position.set(0, yTop + escRise / 2 - .7 / Math.cos(Math.PI / 6), escZ0 + escLen / 2)
  under.rotation.x = -Math.PI / 6; root.add(under)
  box(root, pit, 0, yTop - .7, escZ0 - .7, w, .2, 2.6)
  box(root, pit, 0, yUp - .7, escZ0 + escLen + 1.2, w, .2, 3.2)

  // Walkable: the flight between its handrails, the landing, the escalator
  // lanes (comb plates funnel you onto the steps, which carry you) and the
  // hall at the top.
  const lowerZ = esc.bottom - esc.flat, upperZ = esc.top + esc.flat
  const along = esc.speed * Math.cos(esc.angle)
  walk(-hw + .3, hw - .3, 42.6, zs, 0)
  walk(-hw + .3, hw - .3, zs, zTop, 0, yTop)
  // The escalators are for show: the walk ends at the comb plates (true
  // lets you ride them up to the vestibule).
  const rideEscalators = true
  walk(-hw, hw, zTop, rideEscalators ? lowerZ - 1 : lowerZ - .4, yTop)
  if (rideEscalators) esc.lanes.forEach((x, i) => {
    const v = x === esc.down ? -1 : 1, g: [number, number] = [x - .3, x + .3]
    const fx0 = i === 0 ? -hw : (esc.lanes[i - 1] + x) / 2, fx1 = i === esc.lanes.length - 1 ? hw : (esc.lanes[i + 1] + x) / 2
    walk(fx0, fx1, lowerZ - 1, lowerZ, yTop, yTop, undefined, g)
    walk(x - .48, x + .48, lowerZ, esc.bottom, yTop, yTop, esc.speed * v, g)
    walk(x - .48, x + .48, esc.bottom, esc.top, yTop, yUp, along * v)
    walk(x - .48, x + .48, esc.top, upperZ, yUp, yUp, esc.speed * v, g)
    walk(fx0, fx1, upperZ, upperZ + 1, yUp, yUp, undefined, g)
  })
  // The vestibule up to the closed turnstiles, with the strips of floor
  // beside the escalator heads.
  const barrier = 95.05 + shift.z
  if (rideEscalators) {
    walk(-7.7, 7.7, upperZ + 1, barrier, yUp)
    for (const sx of [-1, 1]) walk(sx * 4.1, sx * 7.7, zEnd + .25, upperZ + 1, yUp)
  }
  buildVestibule(root, f, () => {
    const y0 = vestibule.y - .0495, y1 = ceilAt(zEnd) - shift.y
    return [new T.Vector2(-hw, y0), new T.Vector2(hw, y0), new T.Vector2(hw, y1), new T.Vector2(-hw, y1)]
  }, {
    shift, exit: 'ÇIXIŞ · EXIT  →  S.S. Axundov küç.', metro: 'METRO  ↓  Dərnəgül',
    board: ['Dərnəgül', 'Opened 29 June 2011', 'Architects J. Sadigov, K. Sultanov and Z. Gurbanaliyev. A single-vault '+
      'shallow station: cream marble and granite from Ukraine, Turkey and India, floors patterned after traditional '+
      'Azerbaijani ornament, benches with buta sides, and lamps made in Germany. A park was laid out above it.'],
  })
}

export async function buildDarnagul(root: T.Group) {
  const f = materialsDarnagul()
  const g = new T.Group()
  g.name = 'Dərnəgül'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  // Sweeping warm beige-brown geometric marble inlays & center circular medallions (from real photo).
  for (const s of [-1, 1]) {
    // Straight bands of the first pass, kept but off: the photos show the
    // brown bands curving into pointed ovals round each medallion instead.
    if (false) {
      box(g, warmBeigeBand, s * 4.55, .002, 0, .20, .004, 2 * L)
      box(g, warmBeigeBand, s * 2.25, .002, 0, .14, .004, 2 * L)
    }
  }
  // Brown granite figures in the cream floor: a ring with a rosette under
  // each buta, wide arcs between them and large wedges along the edges.
  // Layered inlays: millimetres apart plus a depth bias, so they never shimmer.
  const brown = paint(0x8e6e55, .32, .06)
  const lightBrown = paint(0xb89a80, .30, .05)
  const granite = paint(0x7d5f4c, .3, .05), darkRim = paint(0x4a362b, .3, .05), cream = paint(0xe9e1d2, .3, .03)
  for (const m of [brown, lightBrown, granite, darkRim, cream]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }
  const flat = (geo: T.BufferGeometry, mat: T.Material, x: number, z: number, y = .003, rz = 0) => {
    const m = new T.Mesh(geo, mat); m.rotation.set(-Math.PI / 2, 0, rz); m.position.set(x, y, z); g.add(m); return m
  }
  for (const z of [-22, -7.5, 7.5, 22]) {
    // Medallion under the bench: brown granite disc, cream paisley swirls
    // chasing round it, a dark rim.
    flat(new T.CircleGeometry(2.3, 72), granite, 0, z, .009)
    flat(new T.RingGeometry(2.12, 2.3, 72), darkRim, 0, z, .011)
    // Cream scrolls: a curling comma (a ring segment ending in a round head)
    // chasing round the disc, as in the floor of the photos.
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3
      const scroll = new T.Shape()
      scroll.absarc(0, 0, .62, 0, Math.PI * 1.15, false)
      scroll.absarc(-.08, -.06, .44, Math.PI * 1.15, 0, true)
      scroll.closePath()
      const head = new T.Shape(); head.absarc(.53, 0, .19, 0, Math.PI * 2, false)
      const geo = new T.ShapeGeometry([scroll, head], 16)
      flat(geo, cream, Math.cos(a) * 1.3, z + Math.sin(a) * 1.3, .013, a + Math.PI / 2)
    }
  }
  // Dark brown bands: a pointed oval round each medallion, the tips meeting
  // on the axis halfway between benches, and the outer bands running on to
  // the platform ends.
  const bandMat = paint(0x5e3f2c, .3, .06)
  bandMat.polygonOffset = true; bandMat.polygonOffsetFactor = -2; bandMat.polygonOffsetUnits = -4
  const floorBand = (pts: T.Vector2[], width: number, y: number) => {
    const pos: number[] = [], idx: number[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
      const t = new T.Vector2(b.x - a.x, b.y - a.y).normalize(), n = new T.Vector2(-t.y, t.x).multiplyScalar(width / 2)
      pos.push(p.x + n.x, y, p.y + n.y, p.x - n.x, y, p.y - n.y)
      if (i) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1)
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
    const m = new T.Mesh(geo, bandMat); g.add(m)
  }
  const meds = [-22, -7.5, 7.5, 22], tips = [-L + 6, -14.75, 0, 14.75, L - 6]
  meds.forEach((mz, i) => {
    for (const s of [-1, 1]) {
      const pts: T.Vector2[] = []
      for (let k = 0; k <= 40; k++) {
        const t = k / 40, z = tips[i] + (tips[i + 1] - tips[i]) * t
        pts.push(new T.Vector2(s * 3.1 * Math.pow(Math.sin(Math.PI * t), .8), z))
      }
      floorBand(pts, .16, .008)
    }
    void mz
  })
  for (const s of [-1, 1]) for (let z = -45; z <= 45; z += 7.5) {
    // Wedge pointing in from the platform edge.
    const w = new T.Shape(); w.moveTo(0, -1.6); w.lineTo(2.6, 0); w.lineTo(0, 1.6); w.closePath()
    const m = flat(new T.ShapeGeometry(w), lightBrown, s * 4.2, z, .006)
    m.rotation.z = s > 0 ? Math.PI : 0
    // Thin brown outline arcs sweeping between the rings.
    const arc = new T.RingGeometry(5.6, 5.75, 48, 1, Math.PI * .40, Math.PI * .20)
    flat(arc, brown, -s * 3.2, z + 3.75, .0075, s > 0 ? 0 : Math.PI)
  }

  // Pure white column-free barrel vault + real 3D curved suspended canopy light bays.
  // The vault stops at the exit end wall over the stairwell, so it does not
  // cut through the stepped ceiling of the flight; beside the well it runs on.
  g.add(new T.Mesh(singleVaultGeometry(2 * L, 48, -L, hall.hallEnd), f.vault))
  const wellCut = Math.acos((3.9 + .15) / hall.wall)
  g.add(new T.Mesh(singleVaultGeometry(0, 20, hall.hallEnd, L, 0, wellCut), f.vault))
  g.add(new T.Mesh(singleVaultGeometry(0, 20, hall.hallEnd, L, Math.PI - wellCut, Math.PI), f.vault))
  addVaultEndLunette(g, f.vault, -L, 1)
  addVaultEndLunette(g, f.vault, L, -1, 3.9)
  for (let z = -31; z <= 31; z += 12.4) {
    addCurvedCanopyBay(g, z)
  }

  // Real 3D sculpted dark-bronze & gold teardrop "buta" benches down the platform centerline.
  for (const bz of [-22, -7.5, 7.5, 22]) {
    addButaBench(g, bz)
  }

  // Real 3D sweeping parabolic beige-gold arch ribs curving along BOTH cream marble track walls.
  for (const s of [-1, 1]) {
    const wx = s * (hall.wall - .04)
    box(g, goldTrim, wx, 3.42, 0, .07, .12, 2 * L)
    // Swags hanging from the cornice: a wide deep one, then two small ones.
    const swagGold = goldTrim.clone(); swagGold.side = T.DoubleSide
    const swagBronze = new T.MeshStandardMaterial({ color: 0x6f6236, roughness: .35, metalness: .6, side: T.DoubleSide })
    const swag = (z0: number, width: number, depth: number) => {
      const pts: T.Vector3[] = []
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, v = (u - .5) * 2
        pts.push(new T.Vector3(wx - s * .012, 3.38 - depth * (1 - v * v) * (1 - .12 * v * v), z0 + (u - .5) * width))
      }
      // A flat bronze band on the marble, edged in gold, as in the photos.
      const ribbon = (w: number, off: number, mat: T.Material) => {
        const pos: number[] = [], idx: number[] = []
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
          const tz = b.z - a.z, ty = b.y - a.y, l = Math.hypot(tz, ty), ny = tz / l * w / 2, nz = -ty / l * w / 2
          pos.push(p.x - s * off, p.y + ny, p.z + nz, p.x - s * off, p.y - ny, p.z - nz)
          if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
        })
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
        g.add(new T.Mesh(geo, mat))
      }
      ribbon(.11, .0, swagGold)
      ribbon(.075, .004, swagBronze)
    }
    // Large swags between the station-name boards (z = ±22), never over
    // them: there only the two small swags hang, high above the name.
    for (let z = -42; z <= 42; z += 21) {
      if (Math.abs(Math.abs(z) - 21) > 1) swag(z, 13, 2.05)
      else for (const dz of [-5.2, 5.2]) swag(z + dz, 5.5, .3)
      swag(z + 10.5 - 3.1, 6, .85)
      swag(z + 10.5 + 3.1, 6, .85)
    }
  }

  buildDarnagulEnds(g, f)
  sideHalls(g, f, stationNameplate('DƏRNƏGÜL'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: SPRING_Y + .15, here: 'Dərnəgül' })
  track(g, f)
  tunnels(g, f, SPRING_Y + .15)
  platformEndGates(g)
}
