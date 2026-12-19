import * as T from 'three'
import { box, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Neftçilər, Baku Metro (opened 6 November 1972; mosaic panels by Arif Ağamalov).
// Researched architectural details:
// - Double row of iconic silver corrugated/fluted cylindrical columns;
// - Cellular coffered ceiling with soft uniform recessed fluorescent light panels;
// - Multi-colored patterned granite floor harmonizing with walls and columns;
// - Colorful mosaic panels on track walls celebrating Caspian oil workers.

const CEIL = 5.15
const COL_X = 4.65
const darkPlinth = paint(0x20242a, .3, .12)
const steelRim = paint(0xc4ccd4, .22, .88)
const cofferLight = new T.MeshStandardMaterial({
  color: 0xf7fbff, emissive: 0xe6f2ff, emissiveIntensity: 3.6, roughness: .35,
})

function silverCorrugatedMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#aeb6bf'; c.fillRect(0, 0, 512, 512)
    const ribs = 28, w = 512 / ribs
    for (let i = 0; i < ribs; i++) {
      const g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0)
      g.addColorStop(0, '#6e7680')
      g.addColorStop(.5, '#e2e8ee')
      g.addColorStop(1, '#5d656e')
      c.fillStyle = g; c.fillRect(i * w, 0, w, 512)
    }
    c.fillStyle = 'rgba(40,46,52,0.35)'
    for (let y = 128; y < 512; y += 128) c.fillRect(0, y, 512, 3)
  })
  m.roughness = .24; m.metalness = .84
  return m
}

function oilMosaicMat(variant: number) {
  return label(1024, 384, c => {
    // Rich Caspian smalt mosaic palette (cobalt, teal, gold, terracotta, oil black).
    const skies = [['#16446b', '#1c7c96', '#f2b84b'], ['#123859', '#2b6f8c', '#e88b3a'], ['#1a4f78', '#2394a2', '#f4c763']]
    const [s0, s1, sun] = skies[variant % 3]
    const g = c.createLinearGradient(0, 0, 0, 384)
    g.addColorStop(0, s0); g.addColorStop(.62, s1); g.addColorStop(.63, '#0e3554'); g.addColorStop(1, '#0b2238')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 384)
    // Radiant rising sun over the Caspian.
    c.fillStyle = sun
    c.beginPath(); c.arc(512 + (variant - 1) * 140, 210, 88, 0, Math.PI * 2); c.fill()
    // Sea wave bands.
    c.fillStyle = '#38a6b8'
    for (let y = 260; y < 370; y += 28) {
      for (let x = 0; x < 1024; x += 64) c.fillRect(x + ((y / 28) % 2) * 20, y, 42, 8)
    }
    // Offshore oil derricks (iconic Neft Daşları silhouette).
    c.strokeStyle = '#15191f'; c.lineWidth = 7
    const towers = [190, 380, 680, 850]
    for (const tx of towers) {
      c.beginPath()
      c.moveTo(tx - 34, 285); c.lineTo(tx - 6, 95); c.lineTo(tx + 6, 95); c.lineTo(tx + 34, 285)
      c.moveTo(tx - 24, 220); c.lineTo(tx + 24, 220)
      c.moveTo(tx - 16, 160); c.lineTo(tx + 16, 160)
      c.stroke()
    }
    // Smalt tile grid overlay so it reads cleanly as real mosaic.
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2
    for (let x = 0; x < 1024; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 384); c.stroke() }
    for (let y = 0; y < 384; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke() }
    // Thin warm gold border.
    c.strokeStyle = '#c89b48'; c.lineWidth = 10; c.strokeRect(5, 5, 1014, 374)
  })
}

function materialsNeftchilar() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xe4e7eb, .24, .5)
  const pylonMarble = concrete('marble_01', 0xd5dce2, .24, .5)
  const trackMarble = concrete('marble_01', 0xdce1e6, .28, .48)
  const floor = concrete('granite_tile_03', 0x6f6865, .28, .35)
  floor.envMapIntensity = .14
  const sideFloor = concrete('granite_tile_03', 0x625d5a, .3, .38)
  const passageFloor = concrete('granite_tile_03', 0x716a66, .32, .38)
  const edgeStone = concrete('marble_01', 0xdadce0, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x22262d, .3, .35)
  const vault = paint(0xf0f3f6, .78, 0)
  const ribs = paint(0xd4dae0, .4, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function neftchilarMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#0f2f4b'); g.addColorStop(0.55, '#196480'); g.addColorStop(1, '#0c1f33')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.fillStyle = '#e8a83a'
    c.beginPath(); c.arc(512, 340, 120, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#12161c'; c.lineWidth = 14
    c.beginPath(); c.moveTo(410, 560); c.lineTo(486, 210); c.lineTo(538, 210); c.lineTo(614, 560); c.stroke()
    c.strokeStyle = '#c8a658'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    c.fillStyle = '#f2f5f8'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 100px Georgia, serif'; c.fillText('NEFTÇİLƏR', 512, 740)
    c.fillStyle = '#e0b868'; c.font = '600 44px Arial, sans-serif'; c.fillText('1972', 512, 845)
  })
}

export async function buildNeftchilar(root: T.Group) {
  const f = materialsNeftchilar()
  const g = new T.Group()
  g.name = 'Neftçilər'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.2)
  // Multi-colored patterned granite inlays (ochre-red & cream strips).
  const ochreBand = paint(0x8e5642, .32, .05)
  const creamBand = paint(0xdcd6ca, .3, .05)
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, ochreBand, s * COL_X, .0015, 0, 1.24, .003, 2 * L)
    box(g, creamBand, s * 2.5, .0015, 0, .18, .003, 2 * L)
  }
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, creamBand, 0, .0015, z, 2 * hall.pylon, .003, .22)
    if (z + step <= 38) {
      box(g, ochreBand, 0, .0018, z + step / 2, 1.4, .003, 1.4, 0, Math.PI / 4, 0)
    }
  }

  // Cellular coffered ceiling with soft uniform recessed fluorescent panels.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .44)
    if (z + step <= 38) {
      const mz = z + step / 2
      for (const x of [-2.0, 2.0]) {
        const panel = new T.Mesh(new T.PlaneGeometry(2.6, 4.0), cofferLight)
        panel.rotation.x = Math.PI / 2
        panel.position.set(x, CEIL - .04, mz)
        g.add(panel)
      }
      for (const s of [-1, 1]) {
        const sp = new T.Mesh(new T.PlaneGeometry(2.0, 3.6), cofferLight)
        sp.rotation.x = Math.PI / 2
        sp.position.set(s * 9.0, CEIL - .04, mz)
        g.add(sp)
      }
    }
  }
  box(g, f.ribs, 0, CEIL - .16, 0, .42, .32, 2 * L)

  // Double row of silver corrugated/fluted metallic cylindrical columns.
  const silverCol = silverCorrugatedMat()
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      const base = new T.Mesh(new T.CylinderGeometry(.5, .52, .18, 24), darkPlinth)
      base.position.set(cx, .09, z); g.add(base)
      const shaft = new T.Mesh(new T.CylinderGeometry(.43, .45, 4.44, 28), silverCol)
      shaft.position.set(cx, 2.4, z); g.add(shaft)
      const collar = new T.Mesh(new T.CylinderGeometry(.52, .45, .18, 24), steelRim)
      collar.position.set(cx, 4.71, z); g.add(collar)
      block(cx, z, .92, .92, 4)
    }
  }

  // Colorful Caspian oil-worker mosaic panels in the clear bays between posters & nameplates.
  const mosaics = [oilMosaicMat(0), oilMosaicMat(1), oilMosaicMat(2)]
  const bays: [number, number][] = [[-30.9, 6.2], [-14.0, 5.4], [0, 8.2], [14.0, 5.4], [30.9, 6.2]]
  for (const s of [-1, 1]) {
    bays.forEach(([bz, bw], idx) => {
      const frameX = s * (hall.wall - .02)
      box(g, paint(0xb48a3e, .38, .72), frameX, 1.85, bz, .04, 2.15, bw + .14)
      const art = new T.Mesh(new T.PlaneGeometry(bw, 2.02), mosaics[(idx + (s > 0 ? 1 : 0)) % 3])
      art.position.set(s * (hall.wall - .046), 1.85, bz)
      art.rotation.y = -s * Math.PI / 2
      g.add(art)
    })
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, neftchilarMural(), 'Qara Qarayev pr.', '8-ci kilometr')
  sideHalls(g, f, stationNameplate('NEFTÇİLƏR'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Neftçilər' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
