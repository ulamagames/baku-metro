import * as T from 'three'
import { box, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Ulduz, Baku Metro (opened 5 May 1970; architect Ənvər Qasımzadə).
// Shallow three-span column station with 32 marble pillars (16 per row) and
// geometric star-themed sawtooth ceiling light strips running the whole hall.

const CEIL = 5.10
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
  const trackMarble = concrete('marble_01',0xe6e9ee,.28,.5)
  const floor = concrete('granite_tile_03',0x8a8f96,.3,.35)
  floor.envMapIntensity = .12
  const sideFloor = concrete('granite_tile_03',0x7e838a,.32,.38)
  const passageFloor = concrete('granite_tile_03',0x858a91,.32,.38)
  const edgeStone = concrete('marble_01',0xdce0e6,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x25282e,.3,.35)
  const vault = paint(0xf4f6f9,.8,0)
  const ribs = paint(0xd4dae2,.4,.08)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function ulduzMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#1b2738'); g.addColorStop(0.5,'#263850'); g.addColorStop(1,'#141d29')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#b8c8dc'; c.lineWidth=14; c.strokeRect(36,36,952,952)
    // Bright 8-pointed star motif ("Ulduz" = Star).
    c.save(); c.translate(512,420)
    c.fillStyle='#dce9f8'
    c.beginPath()
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8, r=i%2===0?190:78
      if (i===0) c.moveTo(Math.cos(a)*r,Math.sin(a)*r)
      else c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
    }
    c.closePath(); c.fill(); c.restore()
    c.fillStyle='#f0f5fa'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 108px Georgia, serif'; c.fillText('ULDUZ',512,760)
    c.fillStyle='#a8bed6'; c.font='600 46px Arial, sans-serif'; c.fillText('1970',512,860)
  })
}

export async function buildUlduz(root:T.Group) {
  const f = materialsUlduz()
  const g = new T.Group()
  g.name = 'Ulduz'
  root.add(g)

  const L=hall.platformEnd
  floorPlane(g,f.floor,-hall.pylon,hall.pylon,-L,L,0,2.4)
  for (const s of [-1,1]) box(g,darkPlinth,s*COL_X,.0015,0,1.15,.003,2*L)

  // Clean bright white ceiling + sawtooth geometric light strips.
  const ceil=new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*L),f.vault)
  ceil.rotation.x=Math.PI/2
  ceil.position.set(0,CEIL,0)
  g.add(ceil)
  for (let z=-40; z<=40; z+=3.2) {
    box(g,sawLight,0,CEIL-.025,z,3.2,.05,.24,0,.22,0)
    box(g,sawLight,0,CEIL-.025,z+1.6,3.2,.05,.24,0,-.22,0)
    for (const s of [-1,1]) box(g,sawLight,s*9.2,CEIL-.025,z,1.8,.04,.22)
  }

  // Two rows of 16 sleek marble columns (32 total) with metallic neck rings.
  const count=16, zStart=-39, zEnd=39, step=(zEnd-zStart)/(count-1)
  for (const s of [-1,1]) {
    box(g,f.ribs,s*COL_X,CEIL-.14,0,.68,.28,2*L)
    for (let i=0;i<count;i++) {
      const z=zStart+i*step, cx=s*COL_X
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

  shallowEndBlocksAndStairs(g,f,CEIL,darkPlinth,ulduzMural(),'Heydər Əliyev pr.','Ulduz')
  sideHalls(g,f,stationNameplate('ULDUZ'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL,here:'Ulduz'})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}
