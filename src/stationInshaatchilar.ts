import * as T from 'three'
import { box, rod, ball, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, materials as baseMaterials,
  floorPlane, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
} from './baku'
import { shallowEndBlocksAndStairs } from './stationGanclik'

// İnşaatçılar, Baku Metro (opened 31 December 1985).
// Built from real interior photos:
// - Tapering wider-at-the-top cream marble octagonal pillars supporting
//   transverse ceiling beams;
// - Cool grey-blue granite floor with crisp cream stepped zigzag border lines;
// - Track walls: dark grey-brown lower stone plinth, blue-grey veined marble
//   lower band, crisp white plaster upper wall;
// - Ornate warm bronze octagonal pendant chandeliers down the central hall.

const CEIL = 5.10
const COL_X = 4.65
const darkPlinth = paint(0x3a3734,.42,.06)
const creamStrip = paint(0xe8e2d6,.3,.04)
const bronze = paint(0x9c7238,.36,.88)
const chandelierGlow = new T.MeshStandardMaterial({
  color:0xfff6e0,emissive:0xffdf9e,emissiveIntensity:3.8,roughness:.35
})

function materialsInshaatchilar() {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xebe4d8,.28,.5)
  const pylonMarble = concrete('marble_01',0xe8e0d2,.28,.5)
  const trackMarble = concrete('marble_01',0xc6ced6,.32,.48)
  const floor = concrete('granite_tile_03',0x6d7175,.32,.35)
  floor.envMapIntensity = .12
  const sideFloor = concrete('granite_tile_03',0x65696d,.34,.38)
  const passageFloor = concrete('granite_tile_03',0x707478,.32,.38)
  const edgeStone = concrete('marble_01',0xdcd8d0,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x383532,.32,.35)
  const vault = paint(0xf4f5f7,.82,0)
  const ribs = paint(0xe4e2dc,.4,.05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function buildersMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#2e353d'); g.addColorStop(0.5,'#45505c'); g.addColorStop(1,'#242a30')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#c9a252'; c.lineWidth=16; c.strokeRect(36,36,952,952)
    c.fillStyle='#f4e6c4'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 84px Georgia, serif'; c.fillText('İNŞAATÇILAR',512,480)
    c.fillStyle='#c9a252'; c.font='600 46px Arial, sans-serif'; c.fillText('1985',512,600)
  })
}

export async function buildInshaatchilar(root:T.Group) {
  const f = materialsInshaatchilar()
  const g = new T.Group()
  g.name = 'İnşaatçılar'
  root.add(g)

  const L=hall.platformEnd
  floorPlane(g,f.floor,-hall.pylon,hall.pylon,-L,L,0,2.4)
  // Crisp cream stepped geometric border lines down the hall (visible in photo).
  const step=6.2
  for (const s of [-1,1]) {
    box(g,creamStrip,s*2.6,.0015,0,.2,.003,2*L)
    for (let z=-37.2; z<=37.2; z+=step) {
      box(g,creamStrip,s*3.65,.0015,z,2.1,.003,.2)
      box(g,creamStrip,s*COL_X,.0015,z,1.1,.003,1.1)
    }
  }

  // Flat white ceiling + transverse beams across each column bay.
  const ceil=new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*L),f.vault)
  ceil.rotation.x=Math.PI/2
  ceil.position.set(0,CEIL,0)
  g.add(ceil)
  for (let z=-37.2; z<=37.2; z+=step) {
    box(g,f.ribs,0,CEIL-.18,z,2*hall.wall,.36,.58)
    // Ornate warm bronze octagonal pendant chandelier down the centre bay.
    const y=CEIL-.55
    rod(g,bronze,0,CEIL-.36,z,0,y+.18,z,.025,8)
    const body=new T.Mesh(new T.CylinderGeometry(.68,.42,.32,8),chandelierGlow)
    body.position.set(0,y,z); g.add(body)
    const frame=new T.Mesh(new T.CylinderGeometry(.72,.45,.08,8),bronze)
    frame.position.set(0,y+.14,z); g.add(frame)
    ball(g,bronze,0,y-.2,z,.12,.08,.12)
  }

  // Tapered wider-at-the-top cream marble pillars (iconic İnşaatçılar silhouette).
  for (const s of [-1,1]) {
    box(g,f.ribs,s*COL_X,CEIL-.18,0,.78,.36,2*L)
    for (let z=-37.2; z<=37.2; z+=step) {
      const cx=s*COL_X
      const shaft=new T.Mesh(new T.CylinderGeometry(.64,.36,4.74,8),f.pylonMarble)
      shaft.position.set(cx,2.37,z)
      shaft.rotation.y=Math.PI/8
      g.add(shaft)
      const plinth=new T.Mesh(new T.CylinderGeometry(.4,.42,.18,8),darkPlinth)
      plinth.position.set(cx,.09,z)
      plinth.rotation.y=Math.PI/8
      g.add(plinth)
      block(cx,z,.88,.88,4)
    }
  }

  // Upper bright white plaster band along the track walls above the blue-grey marble.
  const whiteBand=paint(0xf2f4f6,.75,0)
  for (const s of [-1,1]) {
    box(g,whiteBand,s*(hall.wall-.02),3.75,0,.04,2.6,2*L)
  }

  shallowEndBlocksAndStairs(g,f,CEIL,darkPlinth,buildersMural(),'Şərifzadə küçəsi','Yasamal')
  sideHalls(g,f,stationNameplate('İNŞAATÇILAR'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL,here:'İnşaatçılar'})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}
