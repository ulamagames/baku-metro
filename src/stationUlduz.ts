import * as T from 'three'
import { box, paint, label, block, random, paleMarble } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate, photo } from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Ulduz, Baku Metro (opened 5 May 1970; architect Ənvər Qasımzadə).
// Shallow three-span column station with 32 marble pillars (16 per row) and
// geometric star-themed sawtooth ceiling light strips running the whole hall.

const CEIL = 5.10
const PHOTO = true
const COL_X = 4.65
const darkPlinth = paint(0x23262b,.34,.08)
const steelBand = paint(0xbac2ca,.28,.85)
const sawLight = new T.MeshStandardMaterial({
  color:0xf8fbff,emissive:0xeaf4ff,emissiveIntensity:3.8,roughness:.35
})

function materialsUlduz() {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xedeff2,.26,.52)
  const pylonMarble = concrete('marble_01',0xe3e7ec,.26,.52)
  const trackMarble = paleMarble(161, '#b39a72')
  const floor = concrete('granite_tile_03',0x55585c,.3,.35)
  floor.envMapIntensity = .12
  const sideFloor = concrete('granite_tile_03',0x7e838a,.32,.38)
  const passageFloor = concrete('granite_tile_03',0x858a91,.32,.38)
  const edgeStone = concrete('marble_01',0xdce0e6,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x25282e,.3,.35)
  const vault = paint(0xf4f6f9,.8,0)
  const ribs = paint(0xd4dae2,.4,.08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

export async function buildUlduz(root:T.Group) {
  const muralMat = await photo('ulduz-mural', .38)
  const f = materialsUlduz()
  const g = new T.Group()
  g.name = 'Ulduz'
  root.add(g)

  const L=hall.platformEnd
  floorPlane(g,f.floor,-hall.pylon,hall.pylon,-L,L,0,2.4)
  for (const s of [-1,1]) { box(g,darkPlinth,s*COL_X,.0015,0,1.15,.003,2*L); box(g,paint(0xd8c9a8,.3,.04),s*2.3,.002,0,.16,.004,2*L) }

  // Clean bright white ceiling + sawtooth geometric light strips.
  const ceil=new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*L),f.vault)
  ceil.rotation.x=Math.PI/2
  ceil.position.set(0,CEIL,0)
  g.add(ceil)
  // After the photos: the nave ceiling is a field of tilted white panels
  // in staggered rows, lit from the slots between them (the first-pass
  // saw-tooth strips stay below but off).
  if (PHOTO) ulduzCeiling(g, L)
  for (let z=-40; z<=40 && !PHOTO; z+=3.2) {
    box(g,sawLight,0,CEIL-.025,z,3.2,.05,.24,0,.22,0)
    box(g,sawLight,0,CEIL-.025,z+1.6,3.2,.05,.24,0,-.22,0)
    for (const s of [-1,1]) box(g,sawLight,s*9.2,CEIL-.025,z,1.8,.04,.22)
  }

  // Two rows of 16 sleek marble columns (32 total) with metallic neck rings.
  const count=16, zStart=-39, zEnd=39, step=(zEnd-zStart)/(count-1)
  for (const s of [-1,1]) {
    if (!PHOTO) box(g,f.ribs,s*COL_X,CEIL-.14,0,.68,.28,2*L)
    for (let i=0;i<count;i++) {
      const z=zStart+i*step, cx=s*COL_X
      if (PHOTO) {
        // Square columns of light grey marble blocks on a black base.
        box(g,darkPlinth,cx,.12,z,.8,.24,.8)
        box(g,blockMarble,cx,(.24+CEIL)/2,z,.72,CEIL-.24,.72)
        block(cx,z,.84,.84,4)
        continue
      }
      const baseMesh=new T.Mesh(new T.CylinderGeometry(.48,.5,.18,8),darkPlinth)
      baseMesh.position.set(cx,.09,z); g.add(baseMesh)
      const shaft=new T.Mesh(new T.CylinderGeometry(.41,.44,3.8,8),f.pylonMarble)
      shaft.position.set(cx,2.08,z); g.add(shaft)
      const band=new T.Mesh(new T.CylinderGeometry(.46,.46,.1,8),steelBand)
      band.position.set(cx,4.03,z); g.add(band)
      const cap=new T.Mesh(new T.CylinderGeometry(.68,.43,.76,8),f.marble)
      cap.position.set(cx,4.46,z); g.add(cap)
      block(cx,z,.9,.9,4)
    }
  }

  shallowEndBlocksAndStairs(g,f,CEIL,darkPlinth,muralMat,'Heydər Əliyev pr.','Ulduz')
  sideHalls(g,f,stationNameplate('ULDUZ'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL,here:'Ulduz'})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}

const blockMarble = (() => {
  const m = label(256, 512, c => {
    c.fillStyle = '#d8d6d0'; c.fillRect(0, 0, 256, 512)
    const r = random(162)
    for (let i = 0; i < 2500; i++) { c.fillStyle = r() < .5 ? 'rgba(120,118,112,0.25)' : 'rgba(250,250,246,0.4)'; c.fillRect(r() * 256, r() * 512, 2, 2) }
    c.strokeStyle = 'rgba(80,78,72,0.5)'; c.lineWidth = 2
    for (let y = 0; y <= 512; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke() }
    c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 512); c.stroke()
  })
  m.roughness = .3
  if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(1, 2) }
  return m
})()
const panelWhite = new T.MeshStandardMaterial({ color: 0xf6f7f6, emissive: 0xeef6f3, emissiveIntensity: .55, roughness: .6 })
const slotGlow = paint(0x26282c, .8, .05)
function ulduzCeiling(g: T.Group, L: number) {
  const span = COL_X + .2, cell = .9
  // A recess over the nave holding the panels, with lit slots behind.
  const slot = new T.Mesh(new T.PlaneGeometry(2 * span, 2 * L - 4), slotGlow)
  slot.rotation.x = Math.PI / 2; slot.position.set(0, CEIL + .25, 0); g.add(slot)
  const geo = new T.BoxGeometry(cell * .92, .03, cell * .72)
  const n = Math.floor((2 * span) / cell), m = Math.floor((2 * L - 6) / cell)
  const inst = new T.InstancedMesh(geo, panelWhite, n * m)
  const o = new T.Object3D(); let k = 0
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = -span + (i + .5) * cell, z = -L + 3 + (j + .5) * cell + (i % 2 ? cell / 2 : 0)
    o.position.set(x, CEIL - .05 - (j % 2) * .12, z)
    o.rotation.set(.55 * (j % 2 ? 1 : -1), 0, .35 * (i % 2 ? 1 : -1))
    o.updateMatrix(); inst.setMatrixAt(k++, o.matrix)
  }
  g.add(inst)
  // The side ceilings are lower and plain, with the edge of the nave recess.
  for (const s of [-1, 1]) box(g, paint(0xe9e9e6, .7, 0), s * (span + .1), CEIL - .2, 0, .2, .4, 2 * L)
}
