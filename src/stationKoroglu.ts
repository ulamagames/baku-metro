import * as T from 'three'
import { box, paint, label, block, random, paleMarble } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Koroğlu, Baku Metro (opened 6 November 1972 as "Məşədi Əzizbəyov"; reconstructed 2011).
// Built from real interior photos (Wikimedia Commons):
// - Square columns split halfway: grey veined marble lower shafts (~2.4 m)
//   topped by sleek charcoal-black brushed metallic upper shafts;
// - Grey veined granite/marble floor with light border seams;
// - Slatted/corrugated light-silver central ceiling strip carrying recessed
//   2x2 square white LED ceiling panels;
// - Dark grey veined marble lower track wall + pale grey-mint plaster upper wall.

const CEIL = 5.18
const COL_X = 4.65
const darkPlinth = paint(0x1b1e22, .28, .2)
const PHOTO = true
const mirrorSteel = new T.MeshStandardMaterial({ color: 0xd8dde2, roughness: .08, metalness: 1 })
// Grey-green granite with dark and white flecks and veins.
const greenGranite = (() => {
  const m = label(256, 512, c => {
    c.fillStyle = '#7d8a83'; c.fillRect(0, 0, 256, 512)
    const r = random(173)
    for (let i = 0; i < 4000; i++) { const v = r(); c.fillStyle = v < .4 ? 'rgba(40,48,44,0.5)' : v < .7 ? 'rgba(220,224,220,0.45)' : 'rgba(110,128,116,0.5)'; c.fillRect(r() * 256, r() * 512, 2 + r() * 3, 2 + r() * 3) }
    for (let i = 0; i < 18; i++) { c.strokeStyle = 'rgba(235,238,232,0.35)'; c.lineWidth = 1 + r() * 2; let x = r() * 256, y = r() * 512; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 80; y += 30 + r() * 50; c.lineTo(x, y) } c.stroke() }
  })
  m.roughness = .2; m.metalness = .05
  return m
})()
const blackMetal = paint(0x191b1f, .22, .85)
const silverCollar = paint(0xc4c9ce, .24, .88)
const ledWhite = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xf0f6ff, emissiveIntensity: 4.2, roughness: .25,
})

function slattedCeilingMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#5d6166'; c.fillRect(0, 0, 512, 512)
    for (let x = 0; x < 512; x += 16) {
      c.fillStyle = '#6d7379'; c.fillRect(x, 0, 5, 512)
      c.fillStyle = '#d2d7dc'; c.fillRect(x + 5, 0, 7, 512)
      c.fillStyle = '#9aa0a6'; c.fillRect(x + 12, 0, 4, 512)
    }
  })
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(1, 16) }
  m.roughness = .36; m.metalness = .55
  return m
}

function materialsKoroglu() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xcfd4d8, .24, .48)
  const pylonMarble = concrete('marble_01', 0xa6adb4, .22, .45)
  const trackMarble = paleMarble(171, '#dfe1e2')
  const floor = paleMarble(172, '#cfd2d4')
  floor.envMapIntensity = .05
  const sideFloor = concrete('granite_tile_03', 0x70757b, .26, .35)
  const passageFloor = concrete('granite_tile_03', 0x797f85, .28, .35)
  const edgeStone = concrete('marble_01', 0xd8dce0, .3, .3)
  const plinthStone = concrete('granite_tile_03', 0x1c1f23, .28, .35)
  const plaster = paint(0xcfdad6, .72, 0)
  const vault = paint(0xf2f3f4, .68, 0)
  const ribs = paint(0xe1e5e8, .42, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

export async function buildKoroglu(root: T.Group) {
  const muralMat = await photo('koroglu-mural', .38)
  const f = materialsKoroglu()
  const g = new T.Group()
  g.name = 'Koroğlu'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.2)
  const lightBand = paint(0xcbd0d4, .28, .08)
  for (const s of [-1, 1]) {
    box(g, lightBand, s * COL_X, .0015, 0, 1.04, .003, 2 * L)
    box(g, lightBand, s * 2.1, .0015, 0, .1, .003, 2 * L)
  }

  // Flat ceiling with slatted metallic central strip and 2x2 square LED panels.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)

  const slats = slattedCeilingMat()
  // The photos show a plain white ceiling: the slats are off.
  const slatPlane = new T.Mesh(new T.PlaneGeometry(2 * COL_X - .7, 2 * L), slats)
  slatPlane.rotation.x = Math.PI / 2
  slatPlane.position.set(0, CEIL - .04, 0)
  g.add(slatPlane)

  const step = 6.2
  for (let z = -37.2; z <= 37.2; z += step) {
    // Dropped soffit beams above the column bays.
    for (const s of [-1, 1]) {
      box(g, f.ribs, s * ((hall.wall + COL_X) / 2), CEIL - .18, z, hall.wall - COL_X, .36, .48)
    }
    // Signature recessed 2x2 LED ceiling panel down the centre line.
    box(g, darkPlinth, 0, CEIL - .06, z, 1.44, .04, 1.44)
    for (const dx of [-.34, .34]) for (const dz of [-.34, .34]) {
      const p = new T.Mesh(new T.PlaneGeometry(.58, .58), ledWhite)
      p.rotation.x = Math.PI / 2
      p.position.set(dx, CEIL - .085, z + dz)
      g.add(p)
    }
    // Matching side-platform recessed square LED panels.
    for (const s of [-1, 1]) {
      box(g, darkPlinth, s * 8.9, CEIL - .02, z + step / 2, .96, .03, .96)
      const sp = new T.Mesh(new T.PlaneGeometry(.82, .82), ledWhite)
      sp.rotation.x = Math.PI / 2
      sp.position.set(s * 8.9, CEIL - .04, z + step / 2)
      g.add(sp)
    }
  }

  // Square columns: grey veined marble lower shaft (0..2.45) + black metallic upper shaft (2.45..CEIL).
  const splitY = 2.45
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .82, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      box(g, darkPlinth, cx, .09, z, .84, .18, .84)
      // Full-height grey-green veined granite, as in the photos (the
      // two-tone marble/black-metal shaft is kept below but off).
      if (PHOTO) {
        // Grey-green granite below, mirror-polished steel above.
        box(g, greenGranite, cx, (splitY + .18) / 2, z, .78, splitY - .18, .78)
        box(g, mirrorSteel, cx, (splitY + CEIL - .36) / 2, z, .7, CEIL - .36 - splitY, .7)
      } else {
        box(g, f.pylonMarble, cx, (splitY + .18) / 2, z, .78, splitY - .18, .78)
        box(g, silverCollar, cx, splitY + .03, z, .82, .06, .82)
        box(g, blackMetal, cx, (splitY + .06 + CEIL - .36) / 2, z, .62, CEIL - .36 - splitY - .06, .62)
      }
      block(cx, z, .86, .86, 4)
    }
  }

  // Clean light grey-mint accent band on the track wall plinth split matching the photo.
  const wallSplit = paint(0xcbd1d4, .34, .12)
  for (const s of [-1, 1]) {
    box(g, wallSplit, s * (hall.wall - .02), .34, 0, .04, .08, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, muralMat, 'Heydər Əliyev pr.', 'Nəqliyyat Qovşağı')
  sideHalls(g, f, stationNameplate('KOROĞLU'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Koroğlu' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
