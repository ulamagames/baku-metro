import * as T from 'three'
import { box, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  floorPlane, archOutline, metreUVs,
  servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, tube,
} from './baku'

// Gənclik, Baku Metro (opened 6 November 1967).
// Architect: Konstantin Senchikhin.
// Built from real interior photos:
// - Shallow three-span column station (open hall, no heavy pylon walls!);
// - Octagonal beige/cream marble columns with flared oriental pointed-arch
//   capitals that uplit the bright white coffered ceiling;
// - Light-beige granite floor with dark grey/black granite longitudinal borders;
// - Track walls in warm travertine/beige marble with bronze "G Ə N C L İ K"
//   lettering.

const darkBorder = paint(0x282b2e,.34,.05)
const capGlow = paint(0xfff9ee,.3,0,4.5)

function materialsGanclik(): Finishes {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xebe0cc,.28,.5)
  const pylonMarble = concrete('marble_01',0xe5d8c2,.28,.5)
  const trackMarble = concrete('marble_01',0xe6d9c3,.32,.48)
  const floor = concrete('granite_tile_03',0xc8bca6,.32,.35)
  floor.envMapIntensity = .1
  const sideFloor = concrete('granite_tile_03',0xb8ac96,.34,.38)
  const passageFloor = concrete('granite_tile_03',0xc0b49e,.34,.38)
  const edgeStone = concrete('marble_01',0xded4c2,.36,.3)
  const plinthStone = concrete('granite_tile_03',0x2a2d30,.3,.35)
  const vault = paint(0xf7f7f5,.82,0)
  const ribs = paint(0xe8e5de,.36,.04,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function floorGanclik(root:T.Group, f:Finishes) {
  floorPlane(root,f.floor,-hall.edge+.5,hall.edge-.5,-hall.hallEnd,hall.hallEnd,0,2.4)
  const y=.0015
  // Dark granite longitudinal bands along both column rows (visible in photo).
  for (const s of [-1,1]) {
    box(root,darkBorder,s*5.3,y,0,1.5,.003,2*hall.hallEnd)
  }
}

// Octagonal marble columns with flared oriental pointed-arch capitals.
function columnsGanclik(root:T.Group, f:Finishes) {
  const colX = 5.3
  const step = 6.2
  for (const s of [-1,1]) {
    for (let z=-37.2; z<=37.2; z+=step) {
      // Octagonal marble shaft.
      const shaft = new T.Mesh(new T.CylinderGeometry(.46,.5,3.2,8),f.pylonMarble)
      shaft.position.set(s*colX,1.6,z)
      root.add(shaft)
      // Dark granite base plinth.
      const plinthMesh = new T.Mesh(new T.CylinderGeometry(.52,.54,.18,8),darkBorder)
      plinthMesh.position.set(s*colX,.09,z)
      root.add(plinthMesh)
      // Flared capital with oriental pointed-arch facets & uplighting.
      const cap = new T.Mesh(new T.CylinderGeometry(1.18,.48,1.05,8),f.marble)
      cap.position.set(s*colX,3.72,z)
      root.add(cap)
      const glow = new T.Mesh(new T.CylinderGeometry(1.22,1.12,.14,8),capGlow)
      glow.position.set(s*colX,4.28,z)
      root.add(glow)
      // Transverse and longitudinal ceiling beams from the capitals.
      box(root,f.vault,0,4.85,z,2*hall.wall,.45,.65)
      block(s*colX,z,.95,.95,4)
    }
    // Longitudinal beam along the column row.
    box(root,f.vault,s*colX,4.78,0,.75,.55,2*hall.hallEnd)
  }
  // Flat bright coffered ceiling across the entire three-span hall.
  const ceil = new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*hall.platformEnd),f.vault)
  ceil.rotation.x = Math.PI/2
  ceil.position.set(0,5.05,0)
  root.add(ceil)
  // Concealed linear ceiling light coves down the centre and side spans.
  for (const x of [0,-8.5,8.5]) {
    box(root,tube,x,5.02,0,.38,.04,2*hall.hallEnd-4)
  }
}

function youthMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#d4c2a3')
    g.addColorStop(0.5,'#b89c72')
    g.addColorStop(1,'#8c704c')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#5a452c'; c.lineWidth=16
    c.strokeRect(32,32,960,960)
    // Florentine-style geometric stone mosaic blocks.
    const colors=['#a84b36','#d9a441','#3f6a58','#4a5f7a','#dfd2bc']
    for (let i=0;i<12;i++) {
      c.fillStyle=colors[i%colors.length]
      c.beginPath()
      c.arc(200+(i%4)*205,220+Math.floor(i/4)*180,64,0,Math.PI*2)
      c.fill()
    }
    c.fillStyle='#2a2016'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 104px Georgia, serif'; c.fillText('GƏNCLİK',512,780)
    c.fillStyle='#4a3826'; c.font='600 44px Arial, sans-serif'; c.fillText('1967',512,880)
  })
}

function stairsGanclik(root:T.Group, f:Finishes) {
  const z0=hall.hallEnd, z1=z0+1.5, z2=z1+8, z3=z2+4.5, rise=3.6
  const w=6.4, hw=w/2, ceilH=rise+3.3
  // Landing at the bottom of the stairs.
  floorPlane(root,f.passageFloor,-hw,hw,z0,z1,0,2)
  // 20 clean granite steps with marble risers.
  const steps=20, dz=(z2-z1)/steps, dy=rise/steps
  for (let i=0;i<steps;i++) {
    const sy=(i+.5)*dy, sz=z1+(i+.5)*dz
    box(root,f.passageFloor,0,sy,sz,w,dy,dz)
    box(root,darkBorder,0,sy+dy/2+.001,sz-dz/2+.04,w-.2,.004,.05)
  }
  // Upper exit landing.
  floorPlane(root,f.passageFloor,-hw,hw,z2,z3,rise,2)
  // Full-height side walls (0 to ceilH) — zero gaps anywhere.
  for (const s of [-1,1]) {
    box(root,f.marble,s*(hw+.15),ceilH/2,(z0+z3)/2,.3,ceilH,z3-z0)
    box(root,darkBorder,s*(hw-.01),.09,(z0+z1)/2,.04,.18,z1-z0)
    box(root,darkBorder,s*(hw-.01),rise+.09,(z2+z3)/2,.04,.18,z3-z2)
  }
  // Continuous ceiling + recessed warm light coves.
  box(root,f.vault,0,ceilH+.1,(z0+z3)/2,w+.6,.2,z3-z0)
  for (const s of [-1,1]) {
    box(root,f.ribs,s*1.6,ceilH-.04,(z0+z3)/2,.3,.08,z3-z0-.4)
  }
  box(root,tube,0,ceilH-.02,(z1+z3)/2,.55,.04,z3-z1-1.2)
  // Handrails with vertical support posts anchored to the stairs.
  for (const x of [-hw+.16,0,hw-.16]) {
    rod(root,steel,x,.92,z1,x,rise+.92,z2,.028,8)
    rod(root,steel,x,rise+.92,z2,x,rise+.92,z2+.8,.028,8)
    for (let k=0;k<=4;k++) {
      const t=k/4, py=t*rise, pz=z1+t*(z2-z1)
      rod(root,steel,x,py,pz,x,py+.92,pz,.02,8)
    }
    rod(root,steel,x,rise,z2+.8,x,rise+.92,z2+.8,.02,8)
  }
  // Upper end wall with glass exit doors & directional sign.
  box(root,f.marble,0,rise+1.7,z3,w+.6,3.4,.3)
  for (const dx of [-1.8,-.6,.6,1.8]) {
    box(root,paint(0x1f2830,.2,.4),dx,rise+1.1,z3-.16,1.05,2.15,.04)
    box(root,steel,dx+.42,rise+1.05,z3-.2,.03,.28,.03)
  }
  const exitSign=label(1024,180,c=>{
    c.fillStyle='#14181e'; c.fillRect(0,0,1024,180)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,28,180)
    c.fillStyle='#f4f6f8'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 54px Arial, sans-serif'; c.fillText('ÇIXIŞ · Tofiq Bəhramov Stadionu',68,66,920)
    c.fillStyle='#9dd6be'; c.font='600 38px Arial, sans-serif'; c.fillText('Fətəli xan Xoyski pr. · Exit',68,130,920)
  },1.4)
  const signMesh=new T.Mesh(new T.PlaneGeometry(3.4,.6),exitSign)
  signMesh.position.set(0,rise+2.65,z3-.17)
  signMesh.rotation.y=Math.PI
  root.add(signMesh)
}

function hallEndsGanclik(root:T.Group, f:Finishes) {
  // Only span the central hall (-hall.half..hall.half) so the side platforms
  // and tracks remain completely open to the tunnel portals at z = ±51!
  const outline = (holes:T.Vector2[][]=[])=>{
    const pts=[new T.Vector2(-hall.half,0),new T.Vector2(hall.half,0),new T.Vector2(hall.half,5.05),new T.Vector2(-hall.half,5.05)]
    const s=new T.Shape(pts)
    s.holes=holes.map(h=>new T.Path(h))
    return metreUVs(new T.ShapeGeometry(s,4),1.4)
  }
  const dead = new T.Mesh(outline(),f.marble)
  dead.position.z=-hall.hallEnd
  root.add(dead)
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2,4.0),youthMural())
  panelMesh.position.set(0,2.6,-hall.hallEnd+.02)
  root.add(panelMesh)
  for (const x of [-2.05,2.05]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.03,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.07,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.06)
    root.add(s)
  }
  block(0,-hall.hallEnd,2*hall.half,.4,2)

  // Shallow exit stairs opening at +hall.hallEnd (no escalators at Gənclik).
  const w=6.4, spring=3.2, apex=4.5
  const hole = archOutline(w,spring,apex,16,.001).reverse()
  const portal = new T.Mesh(outline([hole]),f.marble)
  portal.position.z=hall.hallEnd
  portal.rotation.y=Math.PI
  root.add(portal)
  stairsGanclik(root,f)
}

export async function buildGanclik(root:T.Group) {
  const f = materialsGanclik()
  const g = new T.Group()
  g.name = 'Gənclik'
  root.add(g)
  floorGanclik(g,f)
  columnsGanclik(g,f)
  hallEndsGanclik(g,f)
  sideHalls(g,f,stationNameplate('GƏNCLİK'),[poster(0),poster(1),poster(2)])
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
  void passageCentres; void pylonCentres; void rod
}
