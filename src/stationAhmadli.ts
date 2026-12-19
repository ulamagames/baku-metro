import * as T from 'three'
import { box, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Əhmədli, Baku Metro (opened 28 April 1989; architects L. Kochubey & L. Avramenko).
// Researched architectural details (Wikipedia / metro.gov.az):
// - Two rows of rectangular columns clad in white marble and brown granite,
//   shaped near their tops like stylized minaret crowns;
// - Grey granite floor bordered with crisp white marble stripes intersecting
//   along the central axis into hexagonal patterns;
// - Light grey marble track walls and bright white coffered ceiling.

const CEIL = 5.18
const COL_X = 4.65
const darkPlinth = paint(0x2f2522, .32, .1)
const brownGranite = paint(0x69493b, .28, .08)
const whiteMarble = paint(0xedeae3, .26, .06)
const panelLight = new T.MeshStandardMaterial({
  color: 0xfffbf2, emissive: 0xfff0d4, emissiveIntensity: 3.5, roughness: .35,
})

function materialsAhmadli() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xedeae3, .26, .5)
  const pylonMarble = concrete('marble_01', 0xf0ede6, .24, .5)
  const trackMarble = concrete('marble_01', 0xd6d9dc, .28, .48)
  const floor = concrete('granite_tile_03', 0x7a7c80, .28, .35)
  floor.envMapIntensity = .14
  const sideFloor = concrete('granite_tile_03', 0x707276, .3, .38)
  const passageFloor = concrete('granite_tile_03', 0x7c7e82, .32, .38)
  const edgeStone = concrete('marble_01', 0xe6e3dc, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x3b2c25, .3, .35)
  const vault = paint(0xf4f5f6, .8, 0)
  const ribs = paint(0xdcd9d3, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function ahmadliMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#3e2c24'); g.addColorStop(0.5, '#5e4236'); g.addColorStop(1, '#2a1d17')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#e6dfd2'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    // Stylized hexagonal motif echoing the floor geometry.
    c.strokeStyle = '#c8aa7e'; c.lineWidth = 10
    c.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      const x = 512 + Math.cos(a) * 190, y = 390 + Math.sin(a) * 190
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y)
    }
    c.closePath(); c.stroke()
    c.fillStyle = '#f6f0e4'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 104px Georgia, serif'; c.fillText('ƏHMƏDLİ', 512, 740)
    c.fillStyle = '#d4bca0'; c.font = '600 44px Arial, sans-serif'; c.fillText('1989', 512, 845)
  })
}

export async function buildAhmadli(root: T.Group) {
  const f = materialsAhmadli()
  const g = new T.Group()
  g.name = 'Əhmədli'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  // Crisp white marble border stripes forming intersecting hexagonal patterns down the hall.
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, whiteMarble, s * COL_X, .0015, 0, 1.15, .003, 2 * L)
    box(g, whiteMarble, s * 2.2, .0015, 0, .2, .003, 2 * L)
  }
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, whiteMarble, 0, .0015, z, 2 * hall.pylon, .003, .2)
    if (z + step <= 38) {
      const mz = z + step / 2
      // Hexagonal white marble frame in each bay center.
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        const hx = Math.cos(a) * 1.55, hz = mz + Math.sin(a) * 1.55
        box(g, whiteMarble, hx, .0018, hz, 1.65, .003, .16, 0, -a + Math.PI / 2, 0)
      }
    }
  }

  // Flat white coffered ceiling with linear warm LED panels.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .42)
    if (z + step <= 38) {
      const mz = z + step / 2
      const l = new T.Mesh(new T.PlaneGeometry(1.1, 4.2), panelLight)
      l.rotation.x = Math.PI / 2
      l.position.set(0, CEIL - .04, mz)
      g.add(l)
      for (const s of [-1, 1]) {
        const sl = new T.Mesh(new T.PlaneGeometry(.8, 3.8), panelLight)
        sl.rotation.x = Math.PI / 2
        sl.position.set(s * 9.0, CEIL - .04, mz)
        g.add(sl)
      }
    }
  }

  // Two rows of rectangular columns clad in white marble & brown granite with minaret-like stepped crowns.
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      box(g, darkPlinth, cx, .1, z, .92, .2, .92)
      box(g, f.pylonMarble, cx, 2.15, z, .82, 3.9, .82)
      // Vertical brown granite corner pilasters & horizontal collar.
      for (const dx of [-.35, .35]) for (const dz of [-.35, .35]) {
        box(g, brownGranite, cx + dx, 2.15, z + dz, .18, 3.92, .18)
      }
      box(g, brownGranite, cx, 4.22, z, .98, .22, .98)
      box(g, f.marble, cx, 4.46, z, 1.12, .26, 1.12)
      box(g, brownGranite, cx, 4.72, z, .96, .26, .96)
      block(cx, z, .96, .96, 4)
    }
  }

  // Subtle brown granite frieze band framing the top of the light grey marble track walls.
  for (const s of [-1, 1]) {
    box(g, brownGranite, s * (hall.wall - .025), 3.4, 0, .05, .18, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, ahmadliMural(), 'Məhəmməd Hadi küç.', 'Sarayevo küç.')
  sideHalls(g, f, stationNameplate('ƏHMƏDLİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Əhmədli' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
