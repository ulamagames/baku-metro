import * as T from 'three'
import { box, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Xalqlar dostluğu, Baku Metro (opened 28 April 1989).
// Built from real interior photos (Wikimedia Commons):
// - Cylindrical cream-beige marble columns with subtle vertical paneling and dark bases;
// - Bold flared golden-bronze scalloped ornamental capitals supporting
//   large circular white ceiling discs;
// - Bright white coffered ceiling with deep transverse beams;
// - Light grey-white marble track walls featuring carved olive-brown botanical
//   floral relief panels above the train line;
// - Warm beige-tan polished granite floor.

const CEIL = 5.25
const COL_X = 4.65
const darkPlinth = paint(0x2d2822, .32, .1)
const bronzeCap = new T.MeshStandardMaterial({ color: 0xd8a846, emissive: 0x3b2a08, emissiveIntensity: .38, roughness: .36, metalness: .32 })
const bronzeDark = new T.MeshStandardMaterial({ color: 0xa67a26, emissive: 0x2a1c05, emissiveIntensity: .28, roughness: .42, metalness: .3 })
const discWhite = paint(0xf4f4f1, .72, 0)
const ledWarm = new T.MeshStandardMaterial({
  color: 0xfff8e6, emissive: 0xffebb8, emissiveIntensity: 3.4, roughness: .35,
})

function floralReliefMat() {
  return label(1024, 320, c => {
    c.fillStyle = '#d4d8db'; c.fillRect(0, 0, 1024, 320)
    // Carved olive-brown botanical leaf sprays (matching real photo behind train).
    c.fillStyle = '#6c6848'
    for (let i = 0; i < 6; i++) {
      const cx = 100 + i * 165, cy = 280
      for (const a of [-1.1, -0.65, -0.2, 0.25, 0.7, 1.1]) {
        c.save(); c.translate(cx, cy); c.rotate(a)
        c.beginPath(); c.ellipse(0, -110, 20, 74, 0, 0, Math.PI * 2); c.fill()
        c.restore()
      }
      c.fillStyle = '#8b8562'
      c.beginPath(); c.arc(cx, 175, 22, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#6c6848'
    }
    c.strokeStyle = '#9aa0a4'; c.lineWidth = 8; c.strokeRect(4, 4, 1016, 312)
  })
}

function linedColumnMat() {
  const m = label(512, 512, c => {
    c.fillStyle = '#dfd1bc'; c.fillRect(0, 0, 512, 512)
    for (let x = 0; x < 512; x += 64) {
      c.fillStyle = 'rgba(92,72,48,0.22)'; c.fillRect(x, 0, 4, 512)
      c.fillStyle = 'rgba(255,248,236,0.25)'; c.fillRect(x + 4, 0, 6, 512)
    }
    c.fillStyle = 'rgba(92,72,48,0.25)'
    for (let y = 128; y < 512; y += 128) c.fillRect(0, y, 512, 3)
  })
  m.roughness = .26; m.metalness = .08
  return m
}

function materialsXalqlar() {
  const base = baseMaterials()
  const marble = concrete('marble_01', 0xe6e8ea, .26, .5)
  const pylonMarble = concrete('marble_01', 0xe2d4be, .26, .5)
  const trackMarble = concrete('marble_01', 0xd6dce0, .28, .48)
  const floor = concrete('granite_tile_03', 0x9c8669, .38, .32)
  floor.envMapIntensity = .05
  const sideFloor = concrete('granite_tile_03', 0x917c60, .28, .35)
  const passageFloor = concrete('granite_tile_03', 0x988367, .3, .35)
  const edgeStone = concrete('marble_01', 0xe2dcd0, .32, .3)
  const plinthStone = concrete('granite_tile_03', 0x35322e, .3, .35)
  const vault = paint(0xf2f4f5, .78, 0)
  const ribs = paint(0xdde1e4, .44, .04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function xalqlarMural() {
  return label(1024, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#3a2d1d'); g.addColorStop(0.5, '#59442b'); g.addColorStop(1, '#2a2014')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#d4a84e'; c.lineWidth = 16; c.strokeRect(36, 36, 952, 952)
    c.fillStyle = '#f6ebd4'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '700 92px Georgia, serif'
    c.fillText('XALQLAR', 512, 430)
    c.fillText('DOSTLUĞU', 512, 540)
    c.fillStyle = '#d4a84e'; c.font = '600 46px Arial, sans-serif'; c.fillText('1989', 512, 680)
  })
}

export async function buildXalqlar(root: T.Group) {
  const f = materialsXalqlar()
  const g = new T.Group()
  g.name = 'Xalqlar dostluğu'
  root.add(g)

  const L = hall.platformEnd
  floorPlane(g, f.floor, -hall.pylon, hall.pylon, -L, L, 0, 2.4)
  const borderStrip = paint(0x766148, .3, .06)
  const step = 6.2
  for (const s of [-1, 1]) {
    box(g, borderStrip, s * COL_X, .0015, 0, 1.05, .003, 2 * L)
  }

  // Bright white coffered ceiling with deep transverse beams.
  const ceil = new T.Mesh(new T.PlaneGeometry(2 * hall.wall, 2 * L), f.vault)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, CEIL, 0)
  g.add(ceil)
  for (let z = -37.2; z <= 37.2; z += step) {
    box(g, f.ribs, 0, CEIL - .22, z, 2 * hall.wall, .44, .46)
    if (z + step <= 38) {
      // Warm central round ring light echo visible in top right of photo.
      const ring = new T.Mesh(new T.RingGeometry(1.15, 1.38, 28), ledWarm)
      ring.rotation.x = Math.PI / 2
      ring.position.set(0, CEIL - .04, z + step / 2)
      g.add(ring)
    }
  }

  // Cylindrical cream-beige columns + golden-bronze scalloped capitals + large circular white discs.
  const colMat = linedColumnMat()
  for (const s of [-1, 1]) {
    for (let z = -37.2; z <= 37.2; z += step) {
      const cx = s * COL_X
      const base = new T.Mesh(new T.CylinderGeometry(.46, .48, .18, 20), darkPlinth)
      base.position.set(cx, .09, z); g.add(base)
      const shaft = new T.Mesh(new T.CylinderGeometry(.39, .41, 3.22, 24), colMat)
      shaft.position.set(cx, 1.79, z); g.add(shaft)
      // Golden-bronze flared scalloped capital (iconic Xalqlar dostluğu silhouette).
      const neck = new T.Mesh(new T.CylinderGeometry(.45, .42, .12, 16), bronzeDark)
      neck.position.set(cx, 3.46, z); g.add(neck)
      const cap = new T.Mesh(new T.CylinderGeometry(.74, .44, .56, 12), bronzeCap)
      cap.position.set(cx, 3.8, z); g.add(cap)
      const crown = new T.Mesh(new T.CylinderGeometry(.82, .74, .14, 12), bronzeDark)
      crown.position.set(cx, 4.15, z); g.add(crown)
      // Large circular white ceiling disc seated directly on the bronze capital.
      const disc = new T.Mesh(new T.CylinderGeometry(1.62, 1.62, .22, 32), discWhite)
      disc.position.set(cx, 4.33, z); g.add(disc)
      const riser = new T.Mesh(new T.CylinderGeometry(.56, .62, .7, 20), discWhite)
      riser.position.set(cx, 4.79, z); g.add(riser)
      block(cx, z, .88, .88, 4)
    }
  }

  // Carved olive-brown botanical/floral relief panels on the light-grey marble track walls.
  const relief = floralReliefMat()
  const reliefBays: [number, number][] = [[-30.9, 6.2], [-14.0, 5.2], [0, 8.0], [14.0, 5.2], [30.9, 6.2]]
  for (const s of [-1, 1]) {
    for (const [bz, bw] of reliefBays) {
      const panel = new T.Mesh(new T.PlaneGeometry(bw, 1.0), relief)
      panel.position.set(s * (hall.wall - .032), 2.75, bz)
      panel.rotation.y = -s * Math.PI / 2
      g.add(panel)
    }
  }

  shallowEndBlocksAndStairs(g, f, CEIL, darkPlinth, xalqlarMural(), 'Qara Qarayev pr.', 'Babək pr.')
  sideHalls(g, f, stationNameplate('XALQLAR DOSTLUĞU'), [poster(0), poster(1), poster(2)], { vault: 'flat', lamp: false, wallTop: CEIL, here: 'Xalqlar dostluğu' })
  track(g, f)
  tunnels(g, f, CEIL)
  platformEndGates(g)
}
