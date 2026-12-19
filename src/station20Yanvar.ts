import * as T from 'three'
import { box, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// 20 Yanvar, Baku Metro (opened 31 December 1985; renamed 27 April 1992).
// Shallow three-span column station honoring the memory of Black January 1990:
// - Warm cream-ivory marble columns with crimson-red granite lower accents;
// - Alternating rectangular & circular white-ceiling memorial medallions with
//   subtle Azerbaijani tricolor (blue / red / green) trim;
// - Grey-rose polished granite floor with deep burgundy geometric border lines.

const CEIL = 5.18
const COL_X = 4.65
const darkPlinth = paint(0x281e20, .34, .08)
const crimson = paint(0x8e1f28, .3, .12)
const triBlue = paint(0x00a2d8, .36, .08)
const triRed = paint(0xcf2532, .36, .08)
const triGreen = paint(0x338f48, .36, .08)
const warmGlow = new T.MeshStandardMaterial({
  color: 0xfff8ea, emissive: 0xffebd0, emissiveIntensity: 3.6, roughness: .32,
})

function tileMat(m: T.MeshStandardMaterial, rx = 1, ry = 1) {
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(rx, ry) }
  return m
}

function creamMarbleMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#e7dfd2'; c.fillRect(0, 0, 512, 512)
    const r = random(20)
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const off = (row % 2) * 128
      const d = Math.floor(r() * 10) - 5
      const drawSlab = (x0: number) => {
        const y0 = row * 128
        c.save(); c.beginPath(); c.rect(x0, y0, 256, 128); c.clip()
        c.fillStyle = `rgb(${231 + d},${223 + d},${210 + d})`; c.fillRect(x0, y0, 256, 128)
        for (let v = 0; v < 5; v++) {
          const sx = x0 + r() * 256, sy = y0 + r() * 128
          const ang = -0.3 + (r() - .5) * .4, len = 65 + r() * 110
          c.strokeStyle = v === 0 ? 'rgba(155,136,114,0.14)' : 'rgba(255,250,242,0.22)'
          c.lineWidth = 1.2 + r() * 2.8
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.cos(ang) * len * .5, sy + Math.sin(ang) * len * .5 + (r() - .5) * 14, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); c.stroke()
        }
        c.strokeStyle = 'rgba(110,98,86,0.22)'; c.lineWidth = 2; c.strokeRect(x0, y0, 256, 128)
        c.restore()
      }
      const base = (col * 256 + off) % 512
      drawSlab(base); if (base + 256 > 512) drawSlab(base - 512)
    }
  })
  m.roughness = .36; m.metalness = .04; m.envMapIntensity = .08
  return tileMat(m)
}

function graniteRoseMat(baseHex: string) {
  const m = label(512, 512, c => {
    c.fillStyle = baseHex; c.fillRect(0, 0, 512, 512)
    const r = random(1990)
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(30,22,24,0.2)' : 'rgba(210,196,196,0.16)'
      const s = 1 + r() * 2.5
      c.fillRect(r() * 512, r() * 512, s, s)
    }
    c.strokeStyle = 'rgba(40,30,32,0.3)'; c.lineWidth = 2
    for (let k = 0; k <= 512; k += 128) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.stroke()
      c.beginPath(); c.moveTo(0, k); c.lineTo(512, k); c.stroke()
    }
  })
  m.roughness = .4; m.metalness = .04; m.envMapIntensity = .04
  return tileMat(m)
}

function materials20Yanvar() {
  const base = baseMaterials()
  const marble = creamMarbleMat()
  const pylonMarble = creamMarbleMat()
  const trackMarble = creamMarbleMat()
  const floor = graniteRoseMat('#756d70')
  const sideFloor = graniteRoseMat('#6a6265')
  const passageFloor = graniteRoseMat('#7b7376')
  const edgeStone = graniteRoseMat('#ded8d0')
  const plinthStone = graniteRoseMat('#351e22')
  const plaster = paint(0xeee9e0, .78, 0)
  const vault = paint(0xf4f2ee, .8, 0)
  const ribs = paint(0xdad2c6, .42, .05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

function yanvarMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#2a181c'); g.addColorStop(.5, '#422228'); g.addColorStop(1, '#1e1114')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    // Azerbaijani tricolor band across the upper crest.
    c.fillStyle = '#00a2d8'; c.fillRect(80, 160, 864, 34)
    c.fillStyle = '#cf2532'; c.fillRect(80, 194, 864, 34)
    c.fillStyle = '#338f48'; c.fillRect(80, 228, 864, 34)
    c.strokeStyle = '#d4b472'; c.lineWidth = 14; c.strokeRect(36, 36, 952, 952)
    // Stylized red carnation motif (classic 20 Yanvar remembrance symbol).
    c.fillStyle = '#cf2532'
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      c.save(); c.translate(512, 420); c.rotate(a)
      c.beginPath(); c.ellipse(0, -48, 22, 40, 0, 0, Math.PI * 2); c.fill()
      c.restore()
    }
    c.fillStyle = '#f8efe6'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 102px Georgia, serif'; c.fillText('20 YANVAR', 512, 690)
    c.fillStyle = '#e0b8b8'; c.font = '600 46px Arial, sans-serif'; c.fillText('1985 · 1990', 512, 810)
  })
}

export async function build20Yanvar(root: T.Group) {
  const f = materials20Yanvar()
  const g = new T.Group()
  g.name = '20 Yanvar'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, crimson, s * COL_X, .002, 0, 1.15, .004, 2 * L)
    box(g, paint(0xe6dfd4, .3, .04), s * 2.4, .002, 0, .18, .004, 2 * L)
  }
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, crimson, 0, .0025, z, 2 * hall.pylon, .004, .18)
  }

  // Flat white ceiling with alternating circular and rectangular tricolor memorial medallions.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  let idx = 0
  for (let z = -37.2; z <= 37.2; z += step, idx++) {
    box(g, f.ribs, 0, CEIL - .18, z, 2 * hall.wall, .36, .42)
    if (z + step <= 38) {
      const mz = z + step / 2
      if (idx % 2 === 0) {
        const ring = new T.Mesh(new T.RingGeometry(.85, 1.25, 32), warmGlow)
        ring.rotation.x = Math.PI / 2; ring.position.set(0, CEIL - .04, mz); g.add(ring)
        box(g, triBlue, 0, CEIL - .025, mz - 1.5, 2.2, .03, .16)
        box(g, triRed, 0, CEIL - .025, mz - 1.66, 2.2, .03, .16)
        box(g, triGreen, 0, CEIL - .025, mz - 1.82, 2.2, .03, .16)
      } else {
        const rectL = new T.Mesh(new T.PlaneGeometry(2.4, 1.6), warmGlow)
        rectL.rotation.x = Math.PI / 2; rectL.position.set(0, CEIL - .04, mz); g.add(rectL)
        box(g, crimson, 0, CEIL - .025, mz, 2.6, .03, 1.8)
      }
      for (const s of [-1, 1]) {
        const sp = new T.Mesh(new T.PlaneGeometry(1.1, 2.8), warmGlow)
        sp.rotation.x = Math.PI / 2; sp.position.set(s * 9.0, CEIL - .04, mz); g.add(sp)
      }
    }
  }

  // Warm cream marble rectangular columns with crimson granite lower bands.
  for (const s of [-1, 1]) {
    box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      box(g, darkPlinth, cx, .1, z, .92, .2, .92)
      box(g, crimson, cx, .68, z, .86, .96, .86)
      box(g, f.pylonMarble, cx, 2.9, z, .82, 3.48, .82)
      box(g, crimson, cx, 4.7, z, .94, .18, .94)
      block(cx, z, .94, .94, 4)
    }
  }

  for (const s of [-1, 1]) {
    box(g, crimson, s * (hall.wall - .025), 3.38, 0, .05, .14, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, yanvarMural(), 'Tbilisi pr.', '20 Yanvar dairəsi')
  sideHalls(g, f, stationNameplate('20 YANVAR'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: '20 Yanvar' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
