import * as T from 'three'
import { box, rod, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Memar Əcəmi, Baku Metro (opened 31 December 1985; named after Ajami Nakhchivani).
// Shallow three-span column station (32 columns, 16 per row):
// - Yellow-ochre & cool grey marble columns & track walls;
// - Octagonal coffered ceiling recesses housing warm bronze-ringed chandeliers;
// - Grey polished granite floor inlaid with crisp white marble geometric motifs;
// - Subtle purple-line transfer sign (Memar Əcəmi-2).

const CEIL = 5.20
const COL_X = 4.65
const darkPlinth = paint(0x2c2b29, .34, .08)
const bronze = new T.MeshStandardMaterial({ color: 0xc59a42, emissive: 0x2e2208, emissiveIntensity: .3, roughness: .36, metalness: .34 })
const purpleBadge = paint(0x6e38a8, .3, .12)
const lampGlow = new T.MeshStandardMaterial({
  color: 0xfff8e4, emissive: 0xffdf9e, emissiveIntensity: 3.8, roughness: .32,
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
  const marble = marbleTone('#e0ca8e', 'rgba(138,112,56,0.26)', 12)
  const pylonMarble = marbleTone('#d9c282', 'rgba(128,104,52,0.28)', 33)
  const trackMarble = marbleTone('#cfd4d8', 'rgba(104,110,118,0.28)', 44)
  const floor = greyGraniteMat('#7a7e84')
  const sideFloor = greyGraniteMat('#6e7278')
  const passageFloor = greyGraniteMat('#80848a')
  const edgeStone = greyGraniteMat('#dedcd4')
  const plinthStone = greyGraniteMat('#3b3c3f')
  const plaster = paint(0xeeeae0, .78, 0)
  const vault = paint(0xf4f2ec, .8, 0)
  const ribs = paint(0xdad5ca, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function acamiMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#3a301e'); g.addColorStop(.5, '#594a2e'); g.addColorStop(1, '#261f12')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#dfc076'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    // Stylized octagonal Nakhchivan star-arch geometry (homage to Ajami Nakhchivani).
    c.strokeStyle = '#d4b264'; c.lineWidth = 10
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const x = 512 + Math.cos(a) * 185, y = 365 + Math.sin(a) * 185
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y)
    }
    c.closePath(); c.stroke()
    c.fillStyle = '#faf0d6'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 92px Georgia, serif'
    c.fillText('MEMAR', 512, 660)
    c.fillText('ƏCƏMİ', 512, 760)
    c.fillStyle = '#dfc076'; c.font = '600 42px Arial, sans-serif'; c.fillText('1985', 512, 860)
  })
}

export async function buildMemarAcami(root: T.Group) {
  const f = materialsMemarAcami()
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

  // Flat white ceiling with octagonal coffer recesses & warm bronze chandeliers.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -39; z <= 39; z += bay) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .34)
    if (z + bay <= 40 && Math.abs(z) % 10.4 < 5.3) {
      const mz = z + bay / 2
      const ring = new T.Mesh(new T.RingGeometry(1.05, 1.32, 8), f.ribs)
      ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 8; ring.position.set(0, CEIL - .03, mz); g.add(ring)
      const body = new T.Mesh(new T.CylinderGeometry(.72, .48, .28, 8), lampGlow)
      body.position.set(0, CEIL - .38, mz); g.add(body)
      const trim = new T.Mesh(new T.CylinderGeometry(.78, .54, .08, 8), bronze)
      trim.position.set(0, CEIL - .24, mz); g.add(trim)
      rod(g, bronze, 0, CEIL - .22, mz, 0, CEIL, mz, .025, 8)
    }
  }

  // 32 columns (16 per row) clad in warm yellow-ochre marble with grey marble bases & capitals.
  const greyCap = marbleTone('#c6cbd0', 'rgba(92,98,106,0.28)', 55)
  const count = 16, zStart = -39, zStep = 78 / (count - 1)
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .82, .36, 2 * L)
    for (let i = 0; i < count; i++) {
      const z = zStart + i * zStep, cx = s * COL_X
      box(g, darkPlinth, cx, .09, z, .88, .18, .88)
      box(g, f.pylonMarble, cx, 2.25, z, .76, 4.14, .76)
      box(g, bronze, cx, 4.38, z, .84, .12, .84)
      box(g, greyCap, cx, 4.66, z, .98, .44, .98)
      block(cx, z, .9, .9, 4)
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

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, acamiMural(), 'Cavadxan küçəsi', 'Hüseynbala Əliyev küç.')
  sideHalls(g, f, stationNameplate('MEMAR ƏCƏMİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Memar Əcəmi' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
