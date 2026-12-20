import * as T from 'three'
import { box, paint, label, block, paleMarble } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Qara Qarayev, Baku Metro (opened 6 November 1972 as "Avrora", renamed 1991;
// architects H. Ələsgərov & Ə. Hüseynov).
// Researched architectural details:
// - 32 pairs of slender luminous marble columns (two paired shafts per bay)
//   supporting a ribbed coffered ceiling;
// - Warm fluorescent lighting recessed behind traditional Azerbaijani şəbəkə
//   lattice screens down the ceiling;
// - Warm Gazgan cream-amber marble track walls with Ural Koelga white marble accents;
// - Dark reddish-charcoal polished Karelian granite floor.

const CEIL = 5.15
const COL_X = 4.65
const PHOTO = true
const bronzeSleeve = new T.MeshStandardMaterial({ color: 0xa8763c, roughness: .25, metalness: .85 })
// Vertical glass flutes glowing warm white, darker at the seams.
const glassFlutes = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 8
  const x = c.getContext('2d')!
  for (let i = 0; i < 16; i++) {
    const gr = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0)
    gr.addColorStop(0, '#8a7a5a'); gr.addColorStop(.5, '#fff6dc'); gr.addColorStop(1, '#8a7a5a')
    x.fillStyle = gr; x.fillRect(i * 16, 0, 16, 8)
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping
  return new T.MeshStandardMaterial({ color: 0xffffff, map: t, emissive: 0xffe9c0, emissiveMap: t, emissiveIntensity: 1.6, roughness: .15, metalness: .2 })
})()
const darkPlinth = paint(0x282120, .3, .1)
const warmFrame = paint(0x9e7d47, .36, .62)
const ceilingGlow = new T.MeshStandardMaterial({
  color: 0xfff5e0, emissive: 0xffe0ad, emissiveIntensity: 3.4, roughness: .35,
})

function shebekeScreenMat() {
  const m = label(512, 256, c => {
    c.fillStyle = '#fff0d0'; c.fillRect(0, 0, 512, 256)
    c.strokeStyle = '#6f5126'; c.lineWidth = 8
    const step = 64
    for (let x = 0; x <= 512; x += step) {
      for (let y = 0; y <= 256; y += step) {
        c.strokeRect(x, y, step, step)
        c.beginPath()
        c.moveTo(x, y); c.lineTo(x + step, y + step)
        c.moveTo(x + step, y); c.lineTo(x, y + step)
        c.stroke()
        c.fillStyle = '#fff6df'
        c.beginPath(); c.arc(x + step / 2, y + step / 2, 10, 0, Math.PI * 2); c.fill()
        c.stroke()
      }
    }
  }, 1.8)
  m.roughness = .4
  return m
}

function materialsQaraQarayev() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xede8dd, .24, .52)
  const pylonMarble = concrete('marble_01', 0xf2eee6, .22, .52)
  const trackMarble = paleMarble(201, '#c4c6c6')
  const floor = concrete('granite_tile_03', 0x5c4642, .4, .35)
  floor.envMapIntensity = .05
  const sideFloor = concrete('granite_tile_03', 0x54403c, .3, .38)
  const passageFloor = concrete('granite_tile_03', 0x624d48, .32, .38)
  const edgeStone = concrete('marble_01', 0xe2dbd0, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x261f1e, .3, .35)
  const vault = paint(0xf2ede2, .76, 0)
  const ribs = paint(0xe3dccd, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

export async function buildQaraQarayev(root: T.Group) {
  const muralMat = await photo('qaraqarayev-mural', .38)
  const f = materialsQaraQarayev()
  const g = new T.Group()
  g.name = 'Qara Qarayev'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const paleBorder = paint(0xe0d8c8, .3, .05)
  for (const s of [-1, 1]) {
    box(g, paleBorder, s * COL_X, .0015, 0, 1.15, .003, 2 * L)
    box(g, paleBorder, s * 2.2, .0015, 0, .14, .003, 2 * L)
  }

  // Ribbed white ceiling with recessed şəbəkə lattice luminous panels.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)

  const shebeke = shebekeScreenMat()
  const step = 4.9
  for (let z = -39.2; z <= 39.2; z += step) {
    box(g, f.ribs, 0, CEIL - .16, z, 2 * hall.wall, .32, .38)
    if (z + step <= 40) {
      const midZ = z + step / 2
      box(g, warmFrame, 0, CEIL - .04, midZ, 3.8, .06, 2.4)
      const screen = new T.Mesh(new T.PlaneGeometry(3.6, 2.2), shebeke)
      screen.rotation.x = Math.PI / 2
      screen.position.set(0, CEIL - .075, midZ)
      g.add(screen)
      for (const s of [-1, 1]) {
        const sp = new T.Mesh(new T.PlaneGeometry(1.4, 2.4), ceilingGlow)
        sp.rotation.x = Math.PI / 2
        sp.position.set(s * 9.1, CEIL - .04, midZ)
        g.add(sp)
      }
    }
  }

  // Paired slender columns (32 pairs: 16 per row) with luminous upper neck bands.
  const count = 16, zStart = -36.75, zStep = 4.9
  for (const s of [-1, 1]) {
    if (!PHOTO) box(g, f.ribs, s * COL_X, CEIL - .16, 0, .88, .32, 2 * L)
    for (let i = 0; i < count; i++) {
      const z = zStart + i * zStep, cx = s * COL_X
      if (PHOTO) {
        // A single round column of fluted glass lit from within, on a
        // bronze sleeve, as in the station photos.
        const add = (geo: T.BufferGeometry, mat: T.Material, y: number) => { const m = new T.Mesh(geo, mat); m.position.set(cx, y, z); g.add(m) }
        add(new T.CylinderGeometry(.42, .44, .12, 28), darkPlinth, .06)
        add(new T.CylinderGeometry(.38, .38, .95, 28), bronzeSleeve, .12 + .475)
        add(new T.CylinderGeometry(.37, .37, CEIL - 1.07 - .3, 28), glassFlutes, 1.07 + (CEIL - 1.07 - .3) / 2)
        add(new T.CylinderGeometry(.44, .38, .3, 28), bronzeSleeve, CEIL - .15)
        block(cx, z, .82, .82, 4)
        continue
      }
      box(g, darkPlinth, cx, .09, z, .78, .18, 1.06)
      for (const dz of [-.24, .24]) {
        const shaft = new T.Mesh(new T.CylinderGeometry(.19, .21, 3.55, 16), f.pylonMarble)
        shaft.position.set(cx, 1.955, z + dz)
        g.add(shaft)
        const collar = new T.Mesh(new T.CylinderGeometry(.24, .24, .42, 16), ceilingGlow)
        collar.position.set(cx, 3.94, z + dz)
        g.add(collar)
        const cap = new T.Mesh(new T.CylinderGeometry(.32, .22, .56, 16), f.marble)
        cap.position.set(cx, 4.43, z + dz)
        g.add(cap)
      }
      box(g, warmFrame, cx, 4.76, z, .76, .16, .98)
      block(cx, z, .82, 1.08, 4)
    }
  }

  // Brass cornice accent band above the Gazgan marble track wall.
  for (const s of [-1, 1]) {
    box(g, warmFrame, s * (hall.wall - .03), 3.36, 0, .06, .12, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, muralMat, 'Qara Qarayev pr.', 'İmran Qasımov küç.')
  sideHalls(g, f, stationNameplate('QARA QARAYEV'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Qara Qarayev' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
