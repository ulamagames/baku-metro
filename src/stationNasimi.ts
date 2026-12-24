import * as T from 'three'
import { box, paint, label, block, random } from './parts'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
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
  const trackMarble = creamWallMarble()
  const floor = redGraniteMat('#9c6a5c')
  const sideFloor = redGraniteMat('#93624f')
  const passageFloor = redGraniteMat('#9f6e60')
  const edgeStone = whiteVeinedMarble()
  const plinthStone = blackMarble
  const plaster = paint(0xf0f2f4, .8, 0)
  const vault = paint(0xf6f7f9, .8, 0)
  const ribs = paint(0xdedfe2, .4, .06)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, plaster, vault, ribs }
}

export async function buildNasimi(root: T.Group) {
  const muralMat = await photo('nasimi-mural', .38)
  const f = materialsNasimi()
  const g = new T.Group()
  g.name = 'Nəsimi'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const step = 6.2
  if (false) {
    for (const s of [-1, 1]) {
      box(g, paleInlay, s * COL_X, .002, 0, 1.15, .004, 2 * L)
      box(g, blackMarble, s * 2.5, .002, 0, .2, .004, 2 * L)
    }
    for (let z = -37.2; z <= 37.2; z += step) box(g, paleInlay, 0, .0025, z, 2 * hall.pylon, .004, .2)
  }
  nasimiFloor(g, L, step)

  // The photos show a dark grey ceiling with a grid of downlights and stepped
  // eight-point star coffers down the middle; the first pass (white ceiling,
  // square panels) is kept below but off.
  const PHOTO = true
  if (PHOTO) nasimiCeiling(g, L, step)
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), PHOTO ? darkCeil : f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    if (PHOTO) continue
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
    if (!PHOTO) box(g, f.ribs, s * COL_X, CEIL - .18, 0, .86, .36, 2 * L)
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      if (PHOTO) { nasimiColumn(g, cx, z); block(cx, z, .9, .9, 4); continue }
      box(g, blackMarble, cx, .1, z, .92, .2, .92)
      box(g, f.pylonMarble, cx, 2.38, z, .82, 4.36, .82)
      for (const dx of [-.40, .40]) for (const dz of [-.40, .40]) {
        box(g, blackMarble, cx + dx, 2.38, z + dz, .048, 4.36, .048)
      }
      box(g, blackMarble, cx, 4.62, z, .96, .18, .96)
      block(cx, z, .94, .94, 4)
    }
  }

  // Cream marble track walls banded with thin dark violet stripes. Kept
  // almost flush with the wall so the station name and the line maps
  // mounted on it stay in front of the stripes instead of being cut by them.
  for (const s of [-1, 1]) for (const [y, h] of [[.95, .05], [1.55, .08], [2.2, .05], [2.75, .08], [3.15, .04]] as const) {
    box(g, violetStripe, s * (hall.wall - .004), y, 0, .006, h, 2 * L)
  }
  // Strict black marble horizontal border stripes framing the track walls.
  for (const s of [-1, 1]) {
    box(g, blackMarble, s * (hall.wall - .025), 3.38, 0, .05, .14, 2 * L)
    box(g, blackMarble, s * (hall.wall - .025), .36, 0, .05, .12, 2 * L)
  }

  shallowEndBlocksAndStairs(g, f, CEIL, blackMarble, muralMat, 'Svetlana Məmmədova küç.', '6-cı mikrorayon')
  sideHalls(g, f, stationNameplate('NƏSİMİ'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Nəsimi' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}

const darkCeil = paint(0x8a8b90, .6, .05)
const starGlow = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef2fa, emissiveIntensity: 1.3, roughness: .3 })
const violetStripe = paint(0x4b3f58, .3, .1)
const silver = new T.MeshStandardMaterial({ color: 0xb9bdc2, roughness: .3, metalness: .85 })
const greenLine = paint(0x2f4a3e, .3, .06)
const greyStar = paint(0xb8b2ab, .28, .05)
for (const m of [greenLine, greyStar]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }

function creamWallMarble() {
  const m = label(512, 512, c => {
    c.fillStyle = '#e2d1b0'; c.fillRect(0, 0, 512, 512)
    const r = random(88)
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(${150 + r() * 40},${120 + r() * 30},${90},0.15)`; c.lineWidth = 1 + r() * 2
      const x = r() * 512, y = r() * 512
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 60, y + (r() - .5) * 30, x + 140, y + (r() - .5) * 20); c.stroke()
    }
    c.strokeStyle = 'rgba(120,100,80,0.25)'; c.lineWidth = 2
    for (let y = 0; y <= 512; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke() }
  })
  m.roughness = .3
  return tileMat(m, 1, 1)
}

// Lilac-veined white marble for the lower part of the columns.
function lilacMarble() {
  const m = label(256, 512, c => {
    c.fillStyle = '#e9e6ec'; c.fillRect(0, 0, 256, 512)
    const r = random(91)
    for (let i = 0; i < 260; i++) {
      c.strokeStyle = `rgba(${70 + r() * 40},${60 + r() * 30},${85 + r() * 40},${.18 + r() * .4})`
      c.lineWidth = .6 + r() * 2.4
      let x = r() * 256, y = r() * 512
      c.beginPath(); c.moveTo(x, y)
      for (let k = 0; k < 4; k++) { x += (r() - .5) * 70; y += 20 + r() * 50; c.lineTo(x, y) }
      c.stroke()
    }
  })
  m.roughness = .18
  return m
}
const columnMarble = lilacMarble()

// Round column after the photos: lilac-veined marble below with a steel
// ring band, a brushed silver drum above, and a faceted crown flaring to
// the ceiling.
function nasimiColumn(g: T.Group, x: number, z: number) {
  const add = (geo: T.BufferGeometry, mat: T.Material, y: number) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m }
  add(new T.CylinderGeometry(.46, .48, .14, 32), blackMarble, .07)
  add(new T.CylinderGeometry(.42, .42, 2.75, 32), columnMarble, .14 + 1.375)
  for (const y of [.3, 1.75, 2.85]) {
    add(new T.CylinderGeometry(.455, .455, .07, 32), silver, y)
    add(new T.CylinderGeometry(.445, .445, .14, 32, 1, true), blackMarble, y - .1)
  }
  add(new T.CylinderGeometry(.42, .42, 1.25, 32), silver, 2.89 + .625)
  const crown = add(new T.CylinderGeometry(.78, .44, .95, 8, 1), silver, 4.14 + .475)
  crown.rotation.y = Math.PI / 8
  ;(crown.material as T.MeshStandardMaterial).flatShading = true
}

// Dark ceiling: a grid of round downlights and, over the middle of each bay,
// a stepped eight-point star coffer with a glowing white star inside.
function nasimiCeiling(g: T.Group, L: number, step: number) {
  const dot = new T.CircleGeometry(.09, 16).rotateX(Math.PI / 2)
  for (let z = -L + 1.5; z < L - 1; z += 2.1) for (const x of [-11, -8.2, -6.2, -3.2, -1.6, 1.6, 3.2, 6.2, 8.2, 11]) {
    const m = new T.Mesh(dot, ledWhite); m.position.set(x, CEIL - .01, z); g.add(m)
  }
  const star = (ro: number, ri: number) => {
    const sh = new T.Shape()
    for (let k = 0; k < 16; k++) { const r = k % 2 ? ri : ro, a = k / 16 * Math.PI * 2; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0) }
    return sh
  }
  for (let z = -37.2 + step / 2; z < 38; z += step) {
    const outer = new T.Mesh(new T.ExtrudeGeometry(star(2.1, 1.35), { depth: .18, bevelEnabled: false }), paint(0x75767b, .5, .1))
    outer.rotation.x = Math.PI / 2; outer.position.set(0, CEIL - .01, z); g.add(outer)
    const mid = new T.Mesh(new T.ExtrudeGeometry(star(1.6, 1.0), { depth: .1, bevelEnabled: false }), paint(0x9a9ba0, .5, .1))
    mid.rotation.x = Math.PI / 2; mid.position.set(0, CEIL - .19, z); g.add(mid)
    const glow = new T.Mesh(new T.ShapeGeometry(star(1.25, .78)), starGlow)
    glow.rotation.x = Math.PI / 2; glow.position.set(0, CEIL - .3, z); g.add(glow)
  }
}

// Red-brown granite floor with grey eight-point stars in each bay and dark
// green lines running from column to column.
function nasimiFloor(g: T.Group, L: number, step: number) {
  const flat = (geo: T.BufferGeometry, mat: T.Material, x: number, z: number, y: number, rz = 0) => {
    const m = new T.Mesh(geo, mat); m.rotation.set(-Math.PI / 2, 0, rz); m.position.set(x, y, z); g.add(m)
  }
  for (let z = -37.2 + step / 2; z < 38; z += step) {
    const sh = new T.Shape()
    for (let k = 0; k < 16; k++) { const r = k % 2 ? 1.05 : 2.0, a = k / 16 * Math.PI * 2; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0) }
    flat(new T.ShapeGeometry(sh), greyStar, 0, z, .008)
    flat(new T.RingGeometry(.55, .68, 8), greenLine, 0, z, .01, Math.PI / 8)
  }
  const line = (x0: number, z0: number, x1: number, z1: number) =>
    box(g, greenLine, (x0 + x1) / 2, .004, (z0 + z1) / 2, .14, .006, Math.hypot(x1 - x0, z1 - z0), 0, Math.atan2(x1 - x0, z1 - z0), 0)
  for (let z = -37.2; z + step <= 37.3; z += step) for (const s of [-1, 1]) {
    line(s * COL_X, z, 0, z + step / 2)
    line(0, z + step / 2, s * COL_X, z + step)
  }
  for (const s of [-1, 1]) line(s * COL_X, -L + 2, s * COL_X, L - 2)
}
