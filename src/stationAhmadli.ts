import * as T from 'three'
import { box, paint, label, block, paleMarble } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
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
// Dark grey granite edges, as in the station photos.
const brownGranite = paint(0x3c3d40, .28, .08)
const whiteMarble = paint(0xedeae3, .26, .06)
const panelLight = new T.MeshStandardMaterial({
  color: 0xfffbf2, emissive: 0xfff0d4, emissiveIntensity: 3.5, roughness: .35,
})

function materialsAhmadli() {
  const base = baseMaterials()
  const marble = paleMarble(221, '#ecebe8')
  const pylonMarble = paleMarble(222, '#efeeea')
  const trackMarble = paleMarble(223, '#dcdcda')
  const floor = concrete('granite_tile_03', 0x7a7c80, .4, .35)
  floor.envMapIntensity = .05
  const sideFloor = concrete('granite_tile_03', 0x707276, .3, .38)
  const passageFloor = concrete('granite_tile_03', 0x7c7e82, .32, .38)
  const edgeStone = concrete('marble_01', 0xe6e3dc, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x3b2c25, .3, .35)
  const vault = paint(0xf4f5f6, .8, 0)
  const ribs = paint(0xdcd9d3, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

export async function buildAhmadli(root: T.Group) {
  const muralMat = await photo('ahmadli-mural', .38)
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

  // Dark interlocking chain band along the track walls, after the photos.
  const chain = label(512, 128, c => {
    c.clearRect(0, 0, 512, 128)
    c.strokeStyle = '#3a3b3e'; c.lineWidth = 14; c.lineJoin = 'round'
    for (let k = 0; k < 2; k++) {
      const x = k * 256
      c.beginPath(); c.moveTo(x + 20, 64); c.lineTo(x + 70, 24); c.lineTo(x + 186, 24); c.lineTo(x + 236, 64); c.lineTo(x + 186, 104); c.lineTo(x + 70, 104); c.closePath(); c.stroke()
    }
  })
  chain.alphaTest = .5
  if (chain.map) { chain.map.wrapS = T.RepeatWrapping; chain.map.repeat.set(2 * hall.platformEnd / 3.2, 1) }
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(2 * hall.platformEnd, .8), chain)
    // Above the station name (which tops out at 2.36 m) so the ornament
    // runs over the lettering instead of through it.
    m.position.set(s * (hall.wall - .015), 2.75, 0); m.rotation.y = -s * Math.PI / 2; g.add(m)
  }
  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, muralMat, 'Məhəmməd Hadi küç.', 'Sarayevo küç.')
  sideHalls(g, f, stationNameplate('ƏHMƏDLİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Əhmədli' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
