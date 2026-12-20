import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Memar Əcəmi, Baku Metro (opened 31 December 1985; named after Ajami Nakhchivani).
// Shallow three-span column station matching real station photography:
// - Cool grey/cream faceted octagonal columns with flared faceted bases & capitals;
// - Slate-grey ceiling with recessed octagonal warm-glow coffers & small white downlights;
// - Patchwork multi-tone cream/sand/grey marble track walls;
// - Dark grey granite floor inlaid with crisp white marble lines;
// - End wall features Ajami Nakhchivani's Momine Khatun Mausoleum (1186, Nakhchivan).

const CEIL = 5.20
const COL_X = 4.65
const darkPlinth = paint(0x282b30, .34, .08)
const bronze = new T.MeshStandardMaterial({ color: 0x9b8a62, emissive: 0x221b0c, emissiveIntensity: .2, roughness: .36, metalness: .38 })
const purpleBadge = paint(0x6e38a8, .3, .12)
const lampGlow = new T.MeshStandardMaterial({
  color: 0xfff8e4, emissive: 0xffdf9e, emissiveIntensity: 3.4, roughness: .32,
})
const spotGlow = new T.MeshStandardMaterial({
  color: 0xeaf6ff, emissive: 0xd0efff, emissiveIntensity: 4.5, roughness: .25,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function marbleTone(hex: string, vein: string, seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const shade = (r() - .5) * .06
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save(); c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = hex; c.fillRect(x0, y0, 256, 128)
        c.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`
        c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 5; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.32 + (r() - .5) * .45, len = 65 + r() * 110
          c.strokeStyle = v === 0 ? vein : 'rgba(255,252,245,0.2)'
          c.lineWidth = 1.2 + r() * 2.6
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.cos(ang) * len * .5, sy + Math.sin(ang) * len * .5 + (r() - .5) * 14, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); c.stroke()
        }
        c.strokeStyle = 'rgba(70,68,62,0.22)'; c.lineWidth = 2; c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base); if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = .36; m.metalness = .04; m.envMapIntensity = .08
  return tileMat(m)
}

function greyGraniteMat(hex: string) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(1985)
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(36,38,42,0.2)' : 'rgba(210,214,220,0.16)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(42,44,48,0.28)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .38; m.metalness = .04; m.envMapIntensity = .04
  return tileMat(m)
}

function materialsMemarAcami() {
  const base = baseMaterials()
  const marble = marbleTone('#c7c4bc', 'rgba(92,98,108,0.28)', 12)
  const pylonMarble = marbleTone('#d2c3a6', 'rgba(120,100,76,0.3)', 33)
  const trackMarble = marbleTone('#d8cbb0', 'rgba(140,116,84,0.34)', 44)
  const floor = greyGraniteMat('#54585f')
  const sideFloor = greyGraniteMat('#4d5158')
  const passageFloor = greyGraniteMat('#5a5e66')
  const edgeStone = greyGraniteMat('#dad8d2')
  const plinthStone = greyGraniteMat('#2a2d32')
  const plaster = paint(0xebe6d8, .78, 0)
  // Light warm ceiling as in the station photo (dark octagon recesses stay).
  const vault = paint(0xe9e2d4, .72, .03)
  const ribs = paint(0xd9d1c0, .55, .04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

export async function buildMemarAcami(root: T.Group) {
  const f = materialsMemarAcami()
  const muralMat = await photo('memarecemi-mural', .38)
  const g = new T.Group()
  g.name = 'Memar Əcəmi'
  root.add(g)

  const L = hall.platformEnd
  const whiteInlay = paint(0xe8e6df, .3, .04)
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const bay = 5.2
  for (const s of [-1, 1]) {
    box(g, whiteInlay, s * COL_X, .002, 0, 1.08, .004, 2 * L)
    box(g, whiteInlay, s * 2.2, .002, 0, .18, .004, 2 * L)
  }
  for (let z = -39; z <= 39; z += bay) {
    box(g, whiteInlay, 0, .0025, z, 2 * hall.pylon, .004, .18)
    if (z + bay <= 40) {
      box(g, whiteInlay, 0, .003, z + bay / 2, 1.25, .004, 1.25, 0, Math.PI / 4, 0)
    }
  }

  // Slate-grey flat ceiling with recessed octagonal warm coffers & crisp downlight dots.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  const cofferRim = paint(0xdcd6c4, .45, .04)
  for (let z = -39; z <= 39; z += bay) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .34)
    if (z + bay <= 40) {
      const mz = z + bay / 2
      if (Math.abs(z) % 10.4 < 5.3) {
        const ring = new T.Mesh(new T.RingGeometry(1.18, 1.55, 8), cofferRim)
        ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 8; ring.position.set(0, CEIL - .04, mz); g.add(ring)
        const glow = new T.Mesh(new T.CircleGeometry(1.18, 8), lampGlow)
        glow.rotation.x = Math.PI / 2; glow.rotation.z = Math.PI / 8; glow.position.set(0, CEIL - .06, mz); g.add(glow)
        const trim = new T.Mesh(new T.CylinderGeometry(.56, .42, .12, 8), bronze)
        trim.position.set(0, CEIL - .16, mz); g.add(trim)
      }
      // Small round cyan-white recessed spotlights flanking each column row.
      for (const sx of [-3.35, -1.75, 1.75, 3.35]) {
        const spot = new T.Mesh(new T.CircleGeometry(.09, 10), spotGlow)
        spot.rotation.x = Math.PI / 2; spot.position.set(sx, CEIL - .03, mz); g.add(spot)
      }
    }
  }

  // Faceted octagonal grey/cream marble columns with flared faceted bases & capitals (1:1 from station photo).
  const count = 16, zStart = -39, zStep = 78 / (count - 1)
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let i = 0; i < count; i++) {
      const z = zStart + i * zStep, cx = s * COL_X
      const plinth = new T.Mesh(new T.CylinderGeometry(.52, .56, .16, 8), darkPlinth)
      plinth.rotation.y = Math.PI / 8; plinth.position.set(cx, .08, z); g.add(plinth)
      const baseFlare = new T.Mesh(new T.CylinderGeometry(.40, .52, .56, 8), f.pylonMarble)
      baseFlare.rotation.y = Math.PI / 8; baseFlare.position.set(cx, .44, z); g.add(baseFlare)
      const shaft = new T.Mesh(new T.CylinderGeometry(.40, .40, 2.86, 8), f.marble)
      shaft.rotation.y = Math.PI / 8; shaft.position.set(cx, 2.15, z); g.add(shaft)
      const capFlare = new T.Mesh(new T.CylinderGeometry(.58, .40, 1.12, 8), f.pylonMarble)
      capFlare.rotation.y = Math.PI / 8; capFlare.position.set(cx, 4.14, z); g.add(capFlare)
      const capRim = new T.Mesh(new T.CylinderGeometry(.62, .58, .12, 8), bronze)
      capRim.rotation.y = Math.PI / 8; capRim.position.set(cx, 4.76, z); g.add(capRim)
      block(cx, z, .94, .94, 4)
    }
  }

  // Subtle purple-line transfer sign (Memar Əcəmi-2) hung neatly near exit end.
  const trSign = label(768, 160, c => {
    c.fillStyle = '#f8f6fc'; c.fillRect(0, 0, 768, 160)
    c.fillStyle = '#6e38a8'; c.fillRect(0, 0, 32, 160)
    c.fillStyle = '#251a33'; c.textAlign = 'left'; c.textBaseline = 'middle'
    c.font = '700 42px Arial, sans-serif'; c.fillText('KEÇİD · Bənövşəyi xətt', 58, 58)
    c.fillStyle = '#6e38a8'; c.font = '600 32px Arial, sans-serif'; c.fillText('Memar Əcəmi-2 · Purple Line', 58, 114)
  }, 1.5)
  const tsFrame = new T.Mesh(new T.BoxGeometry(2.68, .62, .06), purpleBadge)
  tsFrame.position.set(0, 3.85, 29.0); g.add(tsFrame)
  const tsFace = new T.Mesh(new T.PlaneGeometry(2.56, .52), trSign)
  tsFace.position.set(0, 3.85, 28.95); tsFace.rotation.y = Math.PI; g.add(tsFace)
  const tsBack = new T.Mesh(new T.PlaneGeometry(2.56, .52), trSign)
  tsBack.position.set(0, 3.85, 29.05); g.add(tsBack)
  for (const dx of [-.9, .9]) rod(g, bronze, dx, 4.16, 29.0, dx, CEIL, 29.0, .02, 6)

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, muralMat, 'Cavadxan küçəsi', 'Hüseynbala Əliyev küç.')
  sideHalls(g, f, stationNameplate('MEMAR ƏCƏMİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Memar Əcəmi' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
