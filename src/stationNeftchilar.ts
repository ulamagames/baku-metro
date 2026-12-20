import * as T from 'three'
import { box, paint, label, block, paleMarble } from './parts'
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
const steelRim = paint(0x8f6a38, .3, .7)
const cofferLight = new T.MeshStandardMaterial({
  color: 0xf7fbff, emissive: 0xe6f2ff, emissiveIntensity: 3.6, roughness: .35,
})

// Bronze-clad fluted columns, as in the station photos.
function silverCorrugatedMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#8a6a3c'; c.fillRect(0, 0, 512, 512)
    const ribs = 28, w = 512 / ribs
    for (let i = 0; i < ribs; i++) {
      const g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0)
      g.addColorStop(0, '#5c4224')
      g.addColorStop(.5, '#c9a266')
      g.addColorStop(1, '#4f381e')
      c.fillStyle = g; c.fillRect(i * w, 0, w, 512)
    }
    c.fillStyle = 'rgba(40,46,52,0.35)'
    for (let y = 128; y < 512; y += 128) c.fillRect(0, y, 512, 3)
  })
  m.roughness = .32; m.metalness = .6
  return m
}

async function photoMat(name: string, roughness = .38) {
  const map = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'mosaics/' + name + '.jpg')
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness, metalness: .04 })
}

function materialsNeftchilar() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xe4e7eb, .24, .5)
  const pylonMarble = concrete('marble_01', 0xd5dce2, .24, .5)
  const trackMarble = paleMarble(191, '#c9cac8')
  const floor = concrete('granite_tile_03', 0x6f6865, .4, .35)
  floor.envMapIntensity = .05
  const sideFloor = concrete('granite_tile_03', 0x625d5a, .3, .38)
  const passageFloor = concrete('granite_tile_03', 0x716a66, .32, .38)
  const edgeStone = concrete('marble_01', 0xdadce0, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x22262d, .3, .35)
  const vault = paint(0xf0f3f6, .78, 0)
  const ribs = paint(0xd4dae0, .4, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

export async function buildNeftchilar(root: T.Group) {
  const f = materialsNeftchilar()
  const [m0, m1, m2, muralMat] = await Promise.all([
    photoMat('neftchilar-1', .36),
    photoMat('neftchilar-2', .36),
    photoMat('neftchilar-3', .36),
    photoMat('neftchilar-mural', .36),
  ])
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

  // Real framed Caspian Oil Rocks (Neft Daşları) panoramic photos in the clear track-wall bays.
  const mosaics = [m0, m1, m2]
  const brass = paint(0xb48a3e, .38, .72)
  const bays: [number, number][] = [[-30.9, 5.4], [-14.0, 5.4], [0, 5.4], [14.0, 5.4], [30.9, 5.4]]
  for (const s of [-1, 1]) {
    bays.forEach(([bz, bw], idx) => {
      const frameX = s * (hall.wall - .02)
      box(g, brass, frameX, 1.85, bz, .04, 2.16, bw + .14)
      const art = new T.Mesh(new T.PlaneGeometry(bw, 2.02), mosaics[(idx + (s > 0 ? 1 : 0)) % 3])
      art.position.set(s * (hall.wall - .046), 1.85, bz)
      art.rotation.y = -s * Math.PI / 2
      g.add(art)
    })
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, muralMat, 'Qara Qarayev pr.', '8-ci kilometr')
  sideHalls(g, f, stationNameplate('NEFTÇİLƏR'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Neftçilər' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
