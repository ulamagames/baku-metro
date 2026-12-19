import * as T from 'three'
import { box, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Həzi Aslanov, Baku Metro (opened 10 December 2002; architects Rasim Əliyev & Akif Abdullayev).
// Researched architectural details (entrance photo batch3_0.jpg + mirmetro/livejournal):
// - Square columns clad in grey/dark polished granite topped by projecting
//   console-beam capitals rising into the ceiling;
// - Three large signature stalactite / crystalline glass-lattice chandeliers
//   along the central platform hall;
// - Grey polished granite floor crossed by crisp white marble dotted diamond stripes;
// - Light cream-white marble track walls framed along the top by two parallel
//   dark-grey granite bands + bold red raised lettering matching the entrance sign.

const CEIL = 5.30
const COL_X = 4.65
const darkPlinth = paint(0x1f2226, .28, .12)
const darkGranite = paint(0x45494e, .26, .18)
const whiteStripe = paint(0xebeae4, .28, .04)
const redAccent = paint(0xb51c22, .32, .25)
const steel = paint(0xc4cad0, .24, .88)
const crystalGlow = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 4.5, roughness: .2,
})

function materialsHaziAslanov() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xedece6, .24, .52)
  const pylonMarble = concrete('granite_tile_03', 0x62666b, .24, .38)
  const trackMarble = concrete('marble_01', 0xebeae4, .26, .5)
  const floor = concrete('granite_tile_03', 0x767a80, .24, .34)
  floor.envMapIntensity = .18
  const sideFloor = concrete('granite_tile_03', 0x6c7076, .28, .36)
  const passageFloor = concrete('granite_tile_03', 0x787c82, .3, .36)
  const edgeStone = concrete('marble_01', 0xe6e5df, .3, .3)
  const plinthStone = concrete('granite_tile_03', 0x22252a, .28, .35)
  const vault = paint(0xf4f5f7, .78, 0)
  const ribs = paint(0xe0e2e5, .38, .08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function haziNameplate() {
  return label(1600, 160, c => {
    c.clearRect(0, 0, 1600, 160)
    c.fillStyle = '#a8181f'
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 108px Georgia, "Times New Roman", serif'
    c.fillText('HƏZİ ASLANOV', 800, 84)
  })
}

function haziMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#eae7df'); g.addColorStop(0.5, '#f2efe8'); g.addColorStop(1, '#d8d4ca')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#383c42'; c.lineWidth = 18; c.strokeRect(36, 36, 952, 952)
    c.strokeStyle = '#b51c22'; c.lineWidth = 8; c.strokeRect(64, 64, 896, 896)
    // Two gold/red stars honoring twice-Hero of the Soviet Union Həzi Aslanov.
    const drawStar = (sx: number, sy: number) => {
      c.save(); c.translate(sx, sy); c.fillStyle = '#b51c22'; c.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 === 0 ? 52 : 22
        if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        else c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      c.closePath(); c.fill(); c.restore()
    }
    drawStar(420, 310); drawStar(604, 310)
    c.fillStyle = '#a8181f'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 100px Georgia, serif'
    c.fillText('HƏZİ', 512, 520)
    c.fillText('ASLANOV', 512, 640)
    c.fillStyle = '#2d3136'; c.font = '600 44px Arial, sans-serif'; c.fillText('2002', 512, 790)
  })
}

function addStalactiteChandelier(root: T.Group, z: number) {
  const topY = CEIL - .08
  // Large tiered crystalline glass-lattice chandelier.
  const tiers = [
    { r: 1.55, y: topY - .14, h: .18, lamps: 12 },
    { r: 1.15, y: topY - .42, h: .28, lamps: 8 },
    { r: .72, y: topY - .76, h: .34, lamps: 6 },
    { r: .34, y: topY - 1.12, h: .38, lamps: 1 },
  ]
  for (const t of tiers) {
    const ring = new T.Mesh(new T.CylinderGeometry(t.r, t.r * .86, t.h, 8), crystalGlow)
    ring.position.set(0, t.y, z); root.add(ring)
    const rim = new T.Mesh(new T.CylinderGeometry(t.r + .06, t.r + .06, .04, 8), steel)
    rim.position.set(0, t.y + t.h / 2, z); root.add(rim)
    for (let i = 0; i < t.lamps; i++) {
      const a = i * (Math.PI * 2) / t.lamps
      rod(root, steel, Math.cos(a) * t.r * .9, topY, z + Math.sin(a) * t.r * .9,
        Math.cos(a) * t.r * .9, t.y, z + Math.sin(a) * t.r * .9, .016, 6)
    }
  }
}

export async function buildHaziAslanov(root: T.Group) {
  const f = materialsHaziAslanov()
  const g = new T.Group()
  g.name = 'Həzi Aslanov'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.2)
  // Crisp white marble dotted/dashed diamond stripes across the grey granite floor.
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, whiteStripe, s * COL_X, .0015, 0, 1.1, .003, 2 * L)
  }
  for (let z = -37.2; z <= 37.2; z += step) {
    if (z + step <= 38) {
      const mz = z + step / 2
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const t = (k + .5) / 5
          box(g, whiteStripe, s * (t * 3.4), .0018, mz + (t - .5) * 4.8, .38, .003, .16, 0, s * .6, 0)
          box(g, whiteStripe, s * (t * 3.4), .0018, mz - (t - .5) * 4.8, .38, .003, .16, 0, -s * .6, 0)
        }
      }
    }
  }

  // Flat white ceiling + three signature stalactite crystalline chandeliers.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (const cz of [-21.7, 0, 21.7]) {
    addStalactiteChandelier(g, cz)
  }

  // Square columns clad in polished grey granite + projecting console-beam capitals.
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    let idx = 0
    for (let z = -37.2; z <= 37.2; z += step, idx++) {
      const cx = s * COL_X
      box(g, darkPlinth, cx, .1, z, .92, .2, .92)
      box(g, f.pylonMarble, cx, 2.1, z, .82, 3.8, .82)
      // Projecting console-beam capital rising into the ceiling.
      box(g, darkGranite, cx, 4.18, z, 1.38, .36, 1.1)
      box(g, f.marble, cx, 4.58, z, 1.85, .44, .68)
      // Recessed uplights on alternating column consoles.
      if (idx % 2 === 0) {
        const l = new T.Mesh(new T.PlaneGeometry(.42, .42), crystalGlow)
        l.rotation.x = Math.PI / 2
        l.position.set(cx, 3.99, z)
        g.add(l)
      }
      block(cx, z, .96, .96, 4)
    }
    // Side-platform downlights.
    for (let z = -37.2; z <= 37.2; z += step) {
      const sl = new T.Mesh(new T.PlaneGeometry(.7, .7), crystalGlow)
      sl.rotation.x = Math.PI / 2
      sl.position.set(s * 9.0, CEIL - .04, z)
      g.add(sl)
    }
  }

  // Two parallel dark-grey granite bands along top of each white marble track wall + thin red accent.
  for (const s of [-1, 1]) {
    box(g, darkGranite, s * (hall.wall - .025), 3.45, 0, .05, .18, 2 * L)
    box(g, darkGranite, s * (hall.wall - .025), 3.82, 0, .05, .18, 2 * L)
    box(g, redAccent, s * (hall.wall - .028), 3.635, 0, .05, .04, 2 * L)
  }

  const nameMat = haziNameplate()
  nameMat.alphaTest = .5
  nameMat.metalness = .25
  nameMat.roughness = .35
  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, haziMural(), 'Məhəmməd Hadi küç.', 'Xətai rayonu')
  sideHalls(g, f, nameMat, [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Həzi Aslanov' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
