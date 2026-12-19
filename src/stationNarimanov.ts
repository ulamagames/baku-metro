import * as T from 'three'
import { box, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// Nəriman Nərimanov, Baku Metro (opened 6 November 1967).
// Built from real interior photos:
// - Fluted olive-gold/ochre cylindrical columns on circular sage-marble bases;
// - Flared fluted fan capitals supporting a flat slate-grey central ceiling;
// - Two parallel rows of recessed warm round downlights down the central nave;
// - Warm rosy-beige granite floor with crisp cream geometric X-diagonal lines;
// - White-cream veined marble track walls with black plinths and golden cornice.

const CEIL = 5.15
const COL_X = 4.65
const darkPlinth = paint(0x1f2124,.3,.08)
const creamStrip = paint(0xe8e0d0,.3,.04)
const sageBase = paint(0x7c8e7a,.32,.15)
const flutedOlive = () => {
  const m = label(512,512,c=>{
    c.fillStyle='#8c8738'; c.fillRect(0,0,512,512)
    const flutes=20, fw=512/flutes
    for (let i=0;i<flutes;i++) {
      const g=c.createLinearGradient(i*fw,0,(i+1)*fw,0)
      g.addColorStop(0,'#696422')
      g.addColorStop(.5,'#aea84a')
      g.addColorStop(1,'#5e5a1d')
      c.fillStyle=g; c.fillRect(i*fw,0,fw,512)
    }
    // Horizontal stone joint lines.
    c.fillStyle='rgba(40,38,14,0.35)'
    for (let y=128;y<512;y+=128) c.fillRect(0,y,512,4)
  })
  m.roughness=.32; m.metalness=.18
  return m
}
const downlightMat = new T.MeshStandardMaterial({
  color:0xfff8e6,emissive:0xffecc2,emissiveIntensity:6,roughness:.3
})

function materialsNarimanov() {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xebe8e0,.26,.5)
  const pylonMarble = concrete('marble_01',0xdedad0,.26,.5)
  const trackMarble = concrete('marble_01',0xeae6dc,.28,.5)
  const floor = concrete('granite_tile_03',0x8d7268,.28,.35)
  floor.envMapIntensity = .12
  const sideFloor = concrete('granite_tile_03',0x826c64,.3,.38)
  const passageFloor = concrete('granite_tile_03',0x8f7970,.32,.38)
  const edgeStone = concrete('marble_01',0xdcd6cc,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x1d1f22,.28,.35)
  const vault = paint(0xc4c9ce,.72,0)
  const ribs = paint(0xe8e5dd,.4,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function narimanovMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#45431c'); g.addColorStop(0.5,'#6b6628'); g.addColorStop(1,'#343214')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#d4c272'; c.lineWidth=16; c.strokeRect(36,36,952,952)
    c.fillStyle='#f0e4b0'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 84px Georgia, serif'; c.fillText('NƏRİMAN',512,410)
    c.fillText('NƏRİMANOV',512,520)
    c.fillStyle='#c8b868'; c.font='600 48px Arial, sans-serif'; c.fillText('1967',512,670)
  })
}

export async function buildNarimanov(root:T.Group) {
  const f = materialsNarimanov()
  const g = new T.Group()
  g.name = 'Nəriman Nərimanov'
  root.add(g)

  // Rosy-brown granite floor with cream X-diagonal geometric inlays.
  const L=hall.platformEnd
  floorPlane(g,f.floor,-hall.pylon,hall.pylon,-L,L,0,2.4)
  const step=6.2
  for (const s of [-1,1]) {
    box(g,creamStrip,s*COL_X,.0015,0,.18,.003,2*L)
  }
  for (let z=-37.2; z<=37.2; z+=step) {
    box(g,creamStrip,0,.0015,z,2*hall.pylon,.003,.18)
    const span=2*COL_X
    const len=Math.hypot(span,step), ang=Math.atan2(span,step)
    if (z+step<=38) {
      box(g,creamStrip,0,.0018,z+step/2,.14,.003,len,0,ang,0)
      box(g,creamStrip,0,.0018,z+step/2,.14,.003,len,0,-ang,0)
    }
  }

  // Flat slate-grey central ceiling with two parallel rows of recessed warm downlights.
  const ceil=new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*L),f.vault)
  ceil.rotation.x=Math.PI/2
  ceil.position.set(0,CEIL,0)
  g.add(ceil)
  const whiteCeil=paint(0xf4f4f2,.78,0)
  for (const s of [-1,1]) {
    const sideCeil=new T.Mesh(new T.PlaneGeometry(hall.wall-COL_X,2*L),whiteCeil)
    sideCeil.rotation.x=Math.PI/2
    sideCeil.position.set(s*((hall.wall+COL_X)/2),CEIL-.01,0)
    g.add(sideCeil)
    // Golden-olive cornice frieze above each white marble track wall.
    box(g,paint(0x9a8f34,.38,.4),s*(hall.wall-.04),3.38,0,.08,.18,2*L)
  }
  for (let z=-40; z<=40; z+=2.5) {
    for (const x of [-.9,.9]) {
      const lamp=new T.Mesh(new T.CircleGeometry(.16,16),downlightMat)
      lamp.rotation.x=Math.PI/2
      lamp.position.set(x,CEIL-.015,z)
      g.add(lamp)
    }
  }

  // Two rows of fluted olive-gold cylindrical columns with flared fan capitals.
  const colMat=flutedOlive()
  for (const s of [-1,1]) {
    for (let z=-37.2; z<=37.2; z+=step) {
      const cx=s*COL_X
      const baseRing=new T.Mesh(new T.CylinderGeometry(.56,.58,.18,20),sageBase)
      baseRing.position.set(cx,.09,z)
      g.add(baseRing)
      const shaft=new T.Mesh(new T.CylinderGeometry(.44,.48,3.62,24),colMat)
      shaft.position.set(cx,1.99,z)
      g.add(shaft)
      const cap=new T.Mesh(new T.CylinderGeometry(1.18,.45,1.02,24),colMat)
      cap.position.set(cx,4.31,z)
      g.add(cap)
      const rim=new T.Mesh(new T.CylinderGeometry(1.24,1.16,.14,24),f.marble)
      rim.position.set(cx,4.89,z)
      g.add(rim)
      const seat=new T.Mesh(new T.CylinderGeometry(1.05,1.15,.22,24),f.vault)
      seat.position.set(cx,5.05,z)
      g.add(seat)
      block(cx,z,.96,.96,4)
    }
  }

  shallowEndBlocksAndStairs(g,f,CEIL,darkPlinth,narimanovMural(),'Təbriz küçəsi','Nərimanov parkı')
  sideHalls(g,f,stationNameplate('NƏRİMAN NƏRİMANOV'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL,here:'Nəriman Nərimanov'})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}
