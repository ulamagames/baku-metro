import * as T from 'three'
import { box, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Nəsimi, Baku Metro (opened 9 October 2008; named after poet İmadəddin Nəsimi).
// Researched architectural details (mirmetro.net):
// - Three-span shallow column station continuing the rhythm of Memar Əcəmi;
// - Light veined white-grey marble walls & columns framed by crisp black marble lines;
// - Polished red-burgundy granite floor with clean pale geometric border inlays;
// - High-relief poet tribute end mural (İmadəddin Nəsimi).

const CEIL = 5.20
const COL_X = 4.65
const blackMarble = paint(0x1b1d22, .24, .18)
const paleInlay = paint(0xe8e5df, .3, .04)
const ledWhite = new T.MeshStandardMaterial({
  color: 0xffffff, emissive: 0xf4f7ff, emissiveIntensity: 3.8, roughness: .28,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function whiteVeinedMarble() {
  const m = label(512, 512, c => {
    c.fillStyle = '#e6e8eb'; c.fillRect(0, 0, 512, 512)
    const r = random(2008)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const d = Math.floor(r() * 10) - 5
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save()
        c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = `rgb(${232 + d},${234 + d},${237 + d})`
        c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 5; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.35 + (r() - 0.5) * 0.45
          const len = 70 + r() * 120
          c.strokeStyle = v === 0 ? 'rgba(95,102,114,0.14)' : 'rgba(140,146,156,0.09)'
          c.lineWidth = 1 + r() * 2.8
          c.beginPath()
          c.moveTo(sx, sy)
          c.quadraticCurveTo(sx + Math.cos(ang) * len * .5 + (r() - .5) * 18, sy + Math.sin(ang) * len * .5 + (r() - .5) * 14, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len)
          c.stroke()
        }
        c.strokeStyle = 'rgba(100,106,114,0.22)'; c.lineWidth = 2
        c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base)
      if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = .36; m.metalness = .04; m.envMapIntensity = .08
  return tileMat(m)
}

function redGraniteMat(hex: string) {
  const m = label(512, 512, c => {
    c.fillStyle = hex; c.fillRect(0, 0, 512, 512)
    const r = random(777)
    for (let i = 0; i < 6500; i++) {
      c.fillStyle = r() < .45 ? 'rgba(42,14,18,0.25)' : r() < .8 ? 'rgba(182,118,118,0.18)' : 'rgba(230,210,206,0.14)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(34,14,16,0.34)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .52; m.metalness = .03; m.envMapIntensity = .02
  return tileMat(m)
}

function materialsNasimi() {
  const base = baseMaterials()
  const marble = whiteVeinedMarble()
  const pylonMarble = whiteVeinedMarble()
  const trackMarble = whiteVeinedMarble()
  const floor = redGraniteMat('#7a3538')
  const sideFloor = redGraniteMat('#6e2f32')
  const passageFloor = redGraniteMat('#823b3e')
  const edgeStone = whiteVeinedMarble()
  const plinthStone = blackMarble
  const plaster = paint(0xf0f2f4, .8, 0)
  const vault = paint(0xf6f7f9, .8, 0)
  const ribs = paint(0xdedfe2, .4, .06)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function nasimiMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#3a1a1d'); g.addColorStop(.5, '#59282d'); g.addColorStop(1, '#261114')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#e6c982'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    // Open book / quill geometric tribute to philosopher-poet İmadəddin Nəsimi.
    c.strokeStyle = '#f4e6c2'; c.lineWidth = 8
    c.beginPath()
    c.moveTo(280, 440); c.quadraticCurveTo(400, 380, 512, 430); c.quadraticCurveTo(624, 380, 744, 440)
    c.lineTo(744, 310); c.quadraticCurveTo(624, 250, 512, 300); c.quadraticCurveTo(400, 250, 280, 310)
    c.closePath(); c.stroke()
    c.beginPath(); c.moveTo(512, 300); c.lineTo(512, 430); c.stroke()
    c.fillStyle = '#faf3e4'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 108px Georgia, serif'; c.fillText('NƏSİMİ', 512, 650)
    c.fillStyle = '#e6c982'; c.font = '600 44px Arial, sans-serif'; c.fillText('1369–1417 · 2008', 512, 780)
  })
}

export async function buildNasimi(root: T.Group) {
  const f = materialsNasimi()
  const g = new T.Group()
  g.name = 'Nəsimi'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, paleInlay, s * COL_X, .002, 0, 1.15, .004, 2 * L)
    box(g, blackMarble, s * 2.5, .002, 0, .2, .004, 2 * L)
  }
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, paleInlay, 0, .0025, z, 2 * hall.pylon, .004, .2)
  }

  // Crisp bright white ceiling with black-framed square luminous panels.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .42)
    if (z + step <= 38) {
      const mz = z + step / 2
      box(g, blackMarble, 0, CEIL - .03, mz, 2.0, .04, 2.0)
      const p = new T.Mesh(new T.PlaneGeometry(1.78, 1.78), ledWhite)
      p.rotation.x = Math.PI / 2; p.position.set(0, CEIL - .055, mz); g.add(p)
      for (const s of [-1, 1]) {
        const sp = new T.Mesh(new T.PlaneGeometry(1.1, 2.6), ledWhite)
        sp.rotation.x = Math.PI / 2; sp.position.set(s * 9.0, CEIL - .04, mz); g.add(sp)
      }
    }
  }

  // Light veined marble columns with crisp black marble vertical framing strips.
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      box(g, blackMarble, cx, .1, z, .92, .2, .92)
      box(g, f.pylonMarble, cx, 2.38, z, .82, 4.36, .82)
      for (const dx of [-.40, .40]) for (const dz of [-.40, .40]) {
        box(g, blackMarble, cx + dx, 2.38, z + dz, .048, 4.36, .048)
      }
      box(g, blackMarble, cx, 4.62, z, .96, .18, .96)
      block(cx, z, .94, .94, 4)
    }
  }

  // Strict black marble horizontal border stripes framing the track walls.
  for (const s of [-1, 1]) {
    box(g, blackMarble, s * (hall.wall - .025), 3.38, 0, .05, .14, 2 * L)
    box(g, blackMarble, s * (hall.wall - .025), .36, 0, .05, .12, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, blackMarble, nasimiMural(), 'Svetlana Məmmədova küç.', '6-cı mikrorayon')
  sideHalls(g, f, stationNameplate('NƏSİMİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Nəsimi' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
