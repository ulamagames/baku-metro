import * as T from 'three'
import { box, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall,
  materials as baseMaterials, type Finishes,
  floorPlane, archOutline, metreUVs,
  servicePlate, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, tube,
} from './baku'

// Gənclik, Baku Metro (opened 6 November 1967).
// Architect: Konstantin Senchikhin.
// Shallow three-span column station with flat coffered ceiling at y = 5.05 m:
// - Octagonal beige marble columns with flared oriental capitals & soft uplight;
// - Light-beige granite floor with dark granite bands along both column rows;
// - Completely enclosed marble end blocks from x = -6.3..+6.3 at z = -51..-43
//   and flanking the exit stairs at z = 43..51 (zero voids, flush with gates);
// - Wide granite exit stairs (no escalators!) leading to glass exit doors.

const CEIL = 5.05
const COL_X = 5.3
const darkBorder = paint(0x282b2e,.34,.05)
const capGlow = paint(0xfff7e6,.32,0,3.2)

function materialsGanclik(): Finishes {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xefe6d5,.26,.5)
  const pylonMarble = concrete('marble_01',0xe9dcc6,.26,.5)
  const trackMarble = concrete('marble_01',0xe8dcc6,.3,.48)
  const floor = concrete('granite_tile_03',0xcabfa9,.3,.35)
  floor.envMapIntensity = .1
  const sideFloor = concrete('granite_tile_03',0xbcb09a,.32,.38)
  const passageFloor = concrete('granite_tile_03',0xc2b6a0,.32,.38)
  const edgeStone = concrete('marble_01',0xe2d8c6,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x2a2d30,.3,.35)
  const vault = paint(0xf7f6f2,.82,0)
  const ribs = paint(0xe8e4dc,.36,.04,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function floorGanclik(root:T.Group, f:Finishes) {
  // Exact flush seam with sideHalls' sideFloor at |x| = hall.pylon (6.3), full length -51..51.
  floorPlane(root,f.floor,-hall.pylon,hall.pylon,-hall.platformEnd,hall.platformEnd,0,2.4)
  // Dark granite longitudinal bands along both column rows.
  for (const s of [-1,1]) {
    box(root,darkBorder,s*COL_X,.0015,0,1.25,.003,2*hall.platformEnd)
  }
}

// Octagonal beige marble columns + clean continuous flat coffered ceiling.
function columnsAndCeilingGanclik(root:T.Group, f:Finishes) {
  const step = 6.2
  // Single flat bright white ceiling spanning track wall to track wall, portal to portal.
  const ceil = new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*hall.platformEnd),f.vault)
  ceil.rotation.x = Math.PI/2
  ceil.position.set(0,CEIL,0)
  root.add(ceil)

  // Continuous recessed fluorescent light strips along the centre and side spans.
  box(root,tube,0,CEIL-.018,0,.44,.032,2*hall.hallEnd-2)
  for (const s of [-1,1]) {
    box(root,tube,s*9.6,CEIL-.018,0,.36,.032,2*hall.platformEnd-2)
  }

  for (const s of [-1,1]) {
    // Longitudinal structural beam flush under the ceiling along each column row.
    box(root,f.vault,s*COL_X,CEIL-.18,0,.74,.36,2*hall.platformEnd)
    for (let z=-37.2; z<=37.2; z+=step) {
      // Dark granite octagonal base plinth.
      const plinthMesh = new T.Mesh(new T.CylinderGeometry(.52,.54,.18,8),darkBorder)
      plinthMesh.position.set(s*COL_X,.09,z)
      root.add(plinthMesh)
      // Octagonal cream marble shaft.
      const shaft = new T.Mesh(new T.CylinderGeometry(.45,.49,2.97,8),f.pylonMarble)
      shaft.position.set(s*COL_X,1.665,z)
      root.add(shaft)
      // Subtle neck collar below the flared capital.
      const collar = new T.Mesh(new T.CylinderGeometry(.52,.47,.11,8),f.marble)
      collar.position.set(s*COL_X,3.205,z)
      root.add(collar)
      // Flared octagonal capital (oriental profile).
      const cap = new T.Mesh(new T.CylinderGeometry(1.08,.49,.86,8),f.marble)
      cap.position.set(s*COL_X,3.69,z)
      root.add(cap)
      // Soft concealed uplight ring tucked inside the top flare.
      const glow = new T.Mesh(new T.CylinderGeometry(1.02,.96,.1,8),capGlow)
      glow.position.set(s*COL_X,4.17,z)
      root.add(glow)
      // Capital seat meeting the longitudinal beam cleanly (no floating gap).
      const seat = new T.Mesh(new T.CylinderGeometry(.58,.62,.47,8),f.vault)
      seat.position.set(s*COL_X,4.455,z)
      root.add(seat)
      block(s*COL_X,z,.96,.96,4)
    }
  }

  // Transverse white beams across the three spans at every column bay + hall ends.
  for (let z=-37.2; z<=37.2; z+=step) {
    box(root,f.vault,0,CEIL-.16,z,2*hall.wall,.32,.56)
  }
  for (const z of [-hall.hallEnd,hall.hallEnd]) {
    box(root,f.vault,0,CEIL-.16,z,2*hall.wall,.32,.56)
  }
}

function youthMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#d8c7aa')
    g.addColorStop(0.5,'#be9f74')
    g.addColorStop(1,'#8f734e')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#5a452c'; c.lineWidth=16
    c.strokeRect(32,32,960,960)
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
  floorPlane(root,f.passageFloor,-hw,hw,z0,z1,0,2)
  const steps=20, dz=(z2-z1)/steps, dy=rise/steps
  for (let i=0;i<steps;i++) {
    const sy=(i+.5)*dy, sz=z1+(i+.5)*dz
    box(root,f.passageFloor,0,sy,sz,w,dy,dz)
    box(root,darkBorder,0,sy+dy/2+.001,sz-dz/2+.04,w-.2,.004,.05)
  }
  floorPlane(root,f.passageFloor,-hw,hw,z2,z3,rise,2)
  // Full-height side walls enclosing the entire staircase from floor to ceiling.
  for (const s of [-1,1]) {
    box(root,f.marble,s*(hw+.15),ceilH/2,(z0+z3)/2,.3,ceilH,z3-z0)
    box(root,darkBorder,s*(hw-.01),.09,(z0+z1)/2,.04,.18,z1-z0)
    box(root,darkBorder,s*(hw-.01),rise+.09,(z2+z3)/2,.04,.18,z3-z2)
  }
  // Ceiling + recessed light cove.
  box(root,f.vault,0,ceilH+.1,(z0+z3)/2,w+.6,.2,z3-z0)
  for (const s of [-1,1]) {
    box(root,f.ribs,s*1.6,ceilH-.04,(z0+z3)/2,.3,.08,z3-z0-.4)
  }
  box(root,tube,0,ceilH-.02,(z1+z3)/2,.55,.04,z3-z1-1.2)
  // Handrails with vertical support posts anchored to the stairs and landing.
  for (const x of [-hw+.16,0,hw-.16]) {
    rod(root,steel,x,.92,z1,x,rise+.92,z2,.028,8)
    rod(root,steel,x,rise+.92,z2,x,rise+.92,z2+.8,.028,8)
    for (let k=0;k<=4;k++) {
      const t=k/4, py=t*rise, pz=z1+t*(z2-z1)
      rod(root,steel,x,py,pz,x,py+.92,pz,.02,8)
    }
    rod(root,steel,x,rise,z2+.8,x,rise+.92,z2+.8,.02,8)
  }
  // Upper end wall with glass exit doors & sign.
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
  const depth = hall.platformEnd - hall.hallEnd // 8 m (43..51 and -51..-43)
  const deadZ = -(hall.hallEnd + depth/2)
  const exitZ = hall.hallEnd + depth/2

  // Dead-end service block spanning the full central zone x = -6.3..+6.3, z = -51..-43.
  // Flush with the platform-end gates at x = ±6.3 and flat ceiling at y = 5.05.
  box(root,f.marble,0,CEIL/2,deadZ,2*hall.pylon,CEIL,depth)
  box(root,darkBorder,0,.09,deadZ,2*hall.pylon+.04,.18,depth+.04)
  block(0,deadZ,2*hall.pylon,depth,CEIL)

  // Mural & staff doors on the front face at z = -43.
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2,3.8),youthMural())
  panelMesh.position.set(0,2.5,-hall.hallEnd+.02)
  root.add(panelMesh)
  for (const x of [-2.2,2.2]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.025,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.065,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.055)
    root.add(s)
  }

  // Exit end: two solid marble blocks flanking the 6.4 m staircase opening (x = ±3.2..±6.3, z = 43..51).
  // Completely eliminates the black void behind the platform-end gates!
  const flankW = hall.pylon - 3.2 // 3.1 m each side
  for (const s of [-1,1]) {
    const fx = s*(3.2 + flankW/2)
    box(root,f.marble,fx,CEIL/2,exitZ,flankW,CEIL,depth)
    box(root,darkBorder,fx,.09,exitZ,flankW+.04,.18,depth+.04)
    block(fx,exitZ,flankW,depth,CEIL)
  }

  // Arched header framing the staircase portal across x = -3.2..+3.2 at z = 43.
  const w=6.4, spring=3.2, apex=4.5
  const outlinePts=[new T.Vector2(-w/2,0),new T.Vector2(w/2,0),new T.Vector2(w/2,CEIL),new T.Vector2(-w/2,CEIL)]
  const shape=new T.Shape(outlinePts)
  shape.holes=[new T.Path(archOutline(w,spring,apex,16,.001).reverse())]
  const portal=new T.Mesh(metreUVs(new T.ShapeGeometry(shape,4),1.4),f.marble)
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
  columnsAndCeilingGanclik(g,f)
  hallEndsGanclik(g,f)
  sideHalls(g,f,stationNameplate('GƏNCLİK'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}
