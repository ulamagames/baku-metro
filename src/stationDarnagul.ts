import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, doorRed, steel, servicePlate } from './baku'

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
const bronze = new T.MeshStandardMaterial({ color: 0x3b3124, roughness: .34, metalness: .68 })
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
  const marble = creamMarbleMat('#e5decb', 'rgba(164,142,106,0.2)', 2011, .24)
  const pylonMarble = marble
  const trackMarble = creamMarbleMat('#dfd7c2', 'rgba(156,132,96,0.22)', 2012, .26)
  const floor = creamMarbleMat('#e7e1d1', 'rgba(168,148,112,0.16)', 2013, .22)
  const sideFloor = creamMarbleMat('#dfd8c6', 'rgba(158,136,100,0.18)', 2014, .24)
  const passageFloor = creamMarbleMat('#e2dccb', 'rgba(162,140,104,0.16)', 2015, .24)
  const edgeStone = creamMarbleMat('#ede8dc', 'rgba(170,155,125,0.12)', 2016, .28)
  const plinthStone = creamMarbleMat('#2a2019', 'rgba(72,56,42,0.25)', 2017, .26)
  const plaster = paint(0xf2efe7, .78, 0)
  const vault = new T.MeshStandardMaterial({ color: 0xf4f2eb, roughness: .72, side: T.DoubleSide })
  const ribs = paint(0xdfd9cb, .4, .06)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function singleVaultGeometry(length: number, segs = 48) {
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
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI * (1 - i / 36)
    s.lineTo(Math.cos(a) * hall.wall, SPRING_Y + Math.sin(a) * (CROWN_Y - SPRING_Y))
  }
  s.closePath()
  const m = new T.Mesh(new T.ShapeGeometry(s, 4), mat)
  m.position.set(0, 0, z)
  if (facingIn < 0) m.rotation.y = Math.PI
  root.add(m)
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

// Iconic 3D dark-bronze & gold teardrop "buta" bench from the real Dərnəgül photo.
function addButaBench(root: T.Group, z: number) {
  const grp = new T.Group()
  grp.position.set(0, 0, z)
  const teardrop = new T.Shape()
  teardrop.moveTo(0, 0.04)
  teardrop.bezierCurveTo(0.46, 0.02, 0.62, 0.42, 0.42, 0.78)
  teardrop.bezierCurveTo(0.24, 1.12, -0.02, 1.28, -0.26, 1.48)
  teardrop.bezierCurveTo(-0.48, 1.32, -0.58, 0.88, -0.52, 0.44)
  teardrop.bezierCurveTo(-0.46, 0.14, -0.24, 0.05, 0, 0.04)
  const hole = new T.Path()
  hole.absarc(-0.04, 0.56, 0.24, 0, Math.PI * 2, true)
  teardrop.holes.push(hole)
  const sideGeo = new T.ExtrudeGeometry(teardrop, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
  for (const dx of [-.86, .79]) {
    const side = new T.Mesh(sideGeo, bronze)
    side.rotation.y = Math.PI / 2
    side.position.set(dx, 0, 0)
    grp.add(side)
    const goldMed = new T.Mesh(new T.CylinderGeometry(.22, .22, .11, 20), goldTrim)
    goldMed.rotation.z = Math.PI / 2
    goldMed.position.set(dx + .035, .56, .04)
    grp.add(goldMed)
  }
  // Curved dual-sided dark seat slats between the sculpted buta end frames.
  const seatWood = paint(0x3a2a1e, .36, .06)
  for (const s of [-1, 1]) {
    box(grp, seatWood, 0, .46, s * .24, 1.62, .055, .34)
    box(grp, seatWood, 0, .72, s * .07, 1.62, .38, .055, s * -.12, 0, 0)
    box(grp, goldTrim, 0, .91, s * .09, 1.64, .025, .04)
  }
  // Floor plinth base.
  box(grp, darkEspresso, 0, .03, 0, 1.78, .06, .96)
  root.add(grp)
  block(0, z, 1.85, 1.0, 1.2)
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

  // Exit end: clean marble portal flanking wide staircase hall with green ÇIXIŞ sign.
  const w = 6.4, hw = w / 2, z0 = hall.hallEnd
  const flankW = hall.pylon - hw
  for (const s of [-1, 1]) {
    const cx = s * (hw + flankW / 2)
    box(root, f.marble, cx, endH / 2, exitZ, flankW, endH, depth)
    box(root, darkEspresso, cx, .14, exitZ, flankW + .04, .28, depth + .04)
    box(root, goldTrim, cx, 3.38, z0 - .04, flankW, .08, .08)
    block(cx, exitZ, flankW, depth, endH)
  }
  box(root, f.vault, 0, (endH + CROWN_Y) / 2, exitZ, 2 * hall.pylon, CROWN_Y - endH, depth)
  box(root, f.marble, 0, endH - .65, exitZ, w, 1.3, depth)
  const exitBanner = label(1024, 160, c => {
    c.fillStyle = '#0d5e32'; c.fillRect(0, 0, 1024, 160)
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 62px Arial, sans-serif'; c.fillText('ÇIXIŞ · S.S. Axundov küç.', 512, 82)
  }, 1.4)
  box(root, bronze, 0, 3.45, z0 - .05, 4.3, .62, .08)
  const eb = new T.Mesh(new T.PlaneGeometry(4.1, .50), exitBanner)
  eb.position.set(0, 3.45, z0 - .10); eb.rotation.y = Math.PI; root.add(eb)
  // Clean stair flight rising inside exit opening.
  for (let i = 0; i < 16; i++) {
    const t = i / 16
    box(root, f.edgeStone, 0, t * 3.2 + .1, z0 + 1.0 + i * .42, w - .4, .2, .44)
  }
  for (const s of [-1, 1]) {
    box(root, f.marble, s * (hw + .2), 2.0, exitZ + .5, .4, 4.0, depth + 1)
    rod(root, goldTrim, s * (hw - .2), 1.0, z0 + .8, s * (hw - .2), 4.0, z0 + 7.6, .035, 8)
  }
  box(root, f.marble, 0, 2.6, z0 + depth + .2, w + 1.2, 5.2, .4)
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
    box(g, warmBeigeBand, s * 4.55, .002, 0, .20, .004, 2 * L)
    box(g, warmBeigeBand, s * 2.25, .002, 0, .14, .004, 2 * L)
  }
  for (let z = -30; z <= 30; z += 15) {
    // Center circular inlay rings + inner rosette.
    const outer = new T.Mesh(new T.RingGeometry(2.05, 2.26, 40), warmBeigeBand)
    outer.rotation.x = -Math.PI / 2; outer.position.set(0, .003, z); g.add(outer)
    const inner = new T.Mesh(new T.RingGeometry(1.15, 1.32, 32), goldTrim)
    inner.rotation.x = -Math.PI / 2; inner.position.set(0, .0035, z); g.add(inner)
    for (const s of [-1, 1]) {
      const wedge = new T.Mesh(new T.PlaneGeometry(3.2, .22), warmBeigeBand)
      wedge.rotation.x = -Math.PI / 2; wedge.rotation.z = s * 0.48
      wedge.position.set(s * 3.1, .003, z + 5.8); g.add(wedge)
      const wedge2 = new T.Mesh(new T.PlaneGeometry(3.2, .22), warmBeigeBand)
      wedge2.rotation.x = -Math.PI / 2; wedge2.rotation.z = -s * 0.48
      wedge2.position.set(s * 3.1, .003, z - 5.8); g.add(wedge2)
    }
  }

  // Pure white column-free barrel vault + real 3D curved suspended canopy light bays.
  g.add(new T.Mesh(singleVaultGeometry(2 * L), f.vault))
  addVaultEndLunette(g, f.vault, -L, 1)
  addVaultEndLunette(g, f.vault, L, -1)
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
    for (let z = -36; z <= 36; z += 12) {
      const pts: T.Vector3[] = []
      for (let i = 0; i <= 16; i++) {
        const t = i / 16
        const zz = z + (t - .5) * 14
        const yy = 2.46 + Math.pow((t - .5) * 2, 2) * .92
        pts.push(new T.Vector3(wx - s * .03, yy, zz))
      }
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, .055, 8, false), warmBeigeBand))
      // Fine brass center highlight rib.
      const pts2 = pts.map(p => new T.Vector3(p.x - s * .018, p.y, p.z))
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts2), 24, .022, 6, false), goldTrim))
    }
  }

  buildDarnagulEnds(g, f)
  sideHalls(g, f, stationNameplate('DƏRNƏGÜL'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: SPRING_Y + .15, here: 'Dərnəgül' })
  track(g, f)
  tunnels(g, f, SPRING_Y + .15)
  platformEndGates(g)
}
