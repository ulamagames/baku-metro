import * as T from 'three'
import { box, rod, paint, label, block, walk } from './parts'
import { concrete } from './surface'
import {
  hall,
  materials as baseMaterials, type Finishes,
  floorPlane, archOutline, metreUVs,
  servicePlate, sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, tube, photo, buildVestibule, vestibule } from './baku'

// Gənclik, Baku Metro (opened 6 November 1967; architect Konstantin Senchikhin).
// Built from the real interior photos:
// - Octagonal polished grey-cream marble shafts on dark granite plinths;
// - Flared 8-sided oriental capitals with carved pointed blind-arch panels and
//   stepped octagonal cornice rims;
// - Smooth sculptural white glowing flared trumpet vaults (LatheGeometry)
//   rising out of every capital and blending seamlessly into the white ceiling;
// - Soft white ceiling with crisp recessed octagonal/diamond coffer moldings
//   (no boxy cross-beams, no exposed linear tubes!);
// - Modern Gənclik floor: dark charcoal central slabs, wide red-burgundy
//   granite bands, black granite longitudinal column bands & cross-ties;
// - Honey-travertine track walls with carved dentil/zigzag cornice frieze and
//   curved white ceiling haunches curving cleanly down to the cornice.

const CEIL = 5.40
const COL_X = 4.65
const darkGranite = paint(0x242629,.3,.06)
const trumpetGlowMat = new T.MeshStandardMaterial({
  color: 0xfefcf8,
  emissive: 0xfff5e2,
  emissiveIntensity: .92,
  roughness: .62,
  metalness: 0,
  side: T.DoubleSide,
})
const uplightRing = new T.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfff9ee,
  emissiveIntensity: 5.5,
  roughness: .3,
})

function materialsGanclik() {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xede4d3,.24,.5)
  const pylonMarble = concrete('marble_01',0xcac6bf,.22,.48)
  const trackMarble = concrete('marble_01',0xe2cfa8,.28,.52)
  const floor = concrete('granite_tile_03',0x7a3832,.38,.35)
  floor.envMapIntensity = .04
  const charcoalFloor = concrete('granite_tile_03',0x383b3f,.38,.35)
  charcoalFloor.envMapIntensity = .04
  const redGranite = concrete('granite_tile_03',0x7a3832,.36,.35)
  redGranite.envMapIntensity = .04
  const sideFloor = concrete('granite_tile_03',0xc8bfb0,.3,.36)
  const passageFloor = concrete('granite_tile_03',0xc2b6a0,.32,.38)
  const edgeStone = concrete('marble_01',0xdcd4c6,.34,.3)
  const plinthStone = concrete('granite_tile_03',0x3b1f1c,.3,.35)
  const vault = paint(0xfbfaf7,.78,0)
  const ribs = paint(0xe0dcd4,.45,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, charcoalFloor, redGranite, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}
type GanclikFinishes = ReturnType<typeof materialsGanclik>

// Carved oriental pointed blind-arch texture wrapped around the 8-sided flared capital.
function capitalReliefMat() {
  const mat = label(1024,256,c=>{
    c.fillStyle='#ede4d3'
    c.fillRect(0,0,1024,256)
    const faces=8, fw=1024/faces
    for (let i=0;i<faces;i++) {
      const x0=i*fw
      // Outer dark-warm bevel seam between each octagonal face.
      c.strokeStyle='#b8ab98'; c.lineWidth=4
      c.strokeRect(x0+2,2,fw-4,252)
      // Twin pointed blind arches per octagonal face (exact Gənclik motif).
      for (const k of [0,1]) {
        const cx=x0+(k+.5)*(fw/2), aw=fw*.36, bot=232, spring=126, top=30
        c.fillStyle='#d8cbb7'
        c.beginPath()
        c.moveTo(cx-aw,bot)
        c.lineTo(cx-aw,spring)
        c.quadraticCurveTo(cx-aw,top+22,cx,top)
        c.quadraticCurveTo(cx+aw,top+22,cx+aw,spring)
        c.lineTo(cx+aw,bot)
        c.closePath()
        c.fill()
        c.strokeStyle='#f7f2e8'; c.lineWidth=5; c.stroke()
        c.fillStyle='#e5dac8'
        c.beginPath()
        c.moveTo(cx-aw*.62,bot-10)
        c.lineTo(cx-aw*.62,spring+6)
        c.quadraticCurveTo(cx-aw*.62,top+44,cx,top+24)
        c.quadraticCurveTo(cx+aw*.62,top+44,cx+aw*.62,spring+6)
        c.lineTo(cx+aw*.62,bot-10)
        c.closePath()
        c.fill()
      }
    }
  })
  mat.roughness = .48
  return mat
}

// Carved triangular dentil/zigzag cornice frieze along both track walls.
function dentilCorniceMat() {
  const mat = label(512,96,c=>{
    c.fillStyle='#c9b592'; c.fillRect(0,0,512,96)
    c.fillStyle='#f0e4cd'; c.fillRect(0,0,512,18)
    c.fillStyle='#a8906c'; c.fillRect(0,78,512,18)
    const n=16, w=512/n
    for (let i=0;i<n;i++) {
      const x=i*w
      c.fillStyle='#f2e6d0'
      c.beginPath()
      c.moveTo(x+2,76); c.lineTo(x+w/2,20); c.lineTo(x+w-2,76); c.closePath(); c.fill()
      c.fillStyle='#8c7453'
      c.beginPath()
      c.moveTo(x+w/2,24); c.lineTo(x+w-4,76); c.lineTo(x+w/2,76); c.closePath(); c.fill()
    }
  })
  mat.map!.wrapS = T.RepeatWrapping
  mat.map!.repeat.set(34,1)
  return mat
}

// Smooth flared trumpet/hyperboloid geometry rising from the octagonal capital
// cornice (y = 3.52, r = 0.44) and blooming seamlessly into the white ceiling (y = 5.40, r = 2.65).
function buildTrumpetGeometry() {
  const pts:T.Vector2[]=[]
  const h0=3.48, h1=CEIL-.025
  const r0=.42, r1=2.66
  const steps=24
  for (let i=0;i<=steps;i++) {
    const t=i/steps
    // Exponential concave flare matching the real Gənclik uplighted vaults.
    const r = r0 + (r1-r0)*Math.pow(t,2.4)
    const y = h0 + (h1-h0)*t
    pts.push(new T.Vector2(r,y))
  }
  return new T.LatheGeometry(pts,48)
}

// Renovated Gənclik granite floor pattern matching uploaded_media_1.
function floorGanclik(root:T.Group, f:GanclikFinishes) {
  const L=hall.platformEnd
  // Central dark charcoal slabs between the red bands (x = -3.45..+3.45).
  floorPlane(root,f.charcoalFloor,-3.45,3.45,-L,L,0,2.4)
  for (const s of [-1,1]) {
    // Wide red-burgundy granite band flanking the centre nave (3.45..4.15).
    floorPlane(root,f.redGranite,s>0?3.45:-4.15,s>0?4.15:-3.45,-L,L,0,2.2)
    // Black granite longitudinal column band (4.15..5.15).
    floorPlane(root,darkGranite,s>0?4.15:-5.15,s>0?5.15:-4.15,-L,L,0,2.0)
    // Outer red-burgundy granite band meeting sideFloor at |x| = 6.3 (5.15..6.3).
    floorPlane(root,f.redGranite,s>0?5.15:-6.3,s>0?6.3:-5.15,-L,L,0,2.2)
  }
  // Transverse black granite tie-bars linking each pair of columns across the hall.
  const step=6.2
  for (let z=-37.2; z<=37.2; z+=step) {
    box(root,darkGranite,0,.0015,z,2*COL_X-.5,.003,.65)
  }
}

function columnsAndVaultsGanclik(root:T.Group, f:Finishes) {
  const step=6.2
  const capRelief=capitalReliefMat()
  const trumpetGeo=buildTrumpetGeometry()
  const dentilMat=dentilCorniceMat()

  // Continuous crisp white flat ceiling spanning track wall to track wall, portal to portal.
  const ceil=new T.Mesh(new T.PlaneGeometry(2*hall.wall,2*hall.platformEnd),f.vault)
  ceil.rotation.x=Math.PI/2
  ceil.position.set(0,CEIL,0)
  root.add(ceil)

  // Soft curved plaster haunch curving down from the ceiling edge to each track wall cornice.
  for (const s of [-1,1]) {
    const hPts:T.Vector2[]=[]
    for (let i=0;i<=10;i++) {
      const t=i/10
      // t = 0: flush on track wall top of dentil frieze (x = ±12.9, y = 3.58)
      // t = 1: flush on flat white ceiling (x = ±10.5, y = CEIL)
      const x=s*(hall.wall - 2.4*(1-Math.cos(t*Math.PI/2)))
      const y=3.58 + (CEIL-3.58)*Math.sin(t*Math.PI/2)
      hPts.push(new T.Vector2(x,y))
    }
    const n=hPts.length, pos:number[]=[], uv:number[]=[], idx:number[]=[]
    for (const [k,z] of [[0,-hall.platformEnd],[1,hall.platformEnd]] as const) {
      for (let i=0;i<n;i++) {
        pos.push(hPts[i].x,hPts[i].y,z)
        uv.push(i/(n-1),k*8)
      }
    }
    for (let i=0;i<n-1;i++) {
      const a=i, b=i+1, c=n+i, d=n+i+1
      if (s>0) idx.push(a,d,b,a,c,d)
      else idx.push(a,b,d,a,d,c)
    }
    const hg=new T.BufferGeometry()
    hg.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    hg.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    hg.setIndex(idx)
    hg.computeVertexNormals()
    root.add(new T.Mesh(hg,f.vault))

    // Carved triangular dentil/zigzag cornice frieze right above the travertine ledge (y = 3.33..3.61).
    const frieze=new T.Mesh(new T.PlaneGeometry(2*hall.platformEnd,.28),dentilMat)
    frieze.position.set(s*(hall.wall-.025),3.47,0)
    frieze.rotation.y=-s*Math.PI/2
    root.add(frieze)
  }

  for (const s of [-1,1]) {
    for (let z=-37.2; z<=37.2; z+=step) {
      const cx=s*COL_X
      // Dark granite octagonal base plinth.
      const plinthMesh=new T.Mesh(new T.CylinderGeometry(.48,.50,.18,8),darkGranite)
      plinthMesh.position.set(cx,.09,z)
      plinthMesh.rotation.y=Math.PI/8
      root.add(plinthMesh)
      // Octagonal polished grey-cream marble shaft (y = 0.18..2.66).
      const shaft=new T.Mesh(new T.CylinderGeometry(.43,.46,2.48,8),f.pylonMarble)
      shaft.position.set(cx,1.42,z)
      shaft.rotation.y=Math.PI/8
      root.add(shaft)
      // Flared 8-sided oriental capital with twin carved blind arches (y = 2.66..3.32).
      const cap=new T.Mesh(new T.CylinderGeometry(.82,.45,.66,8,1,true),capRelief)
      cap.position.set(cx,2.99,z)
      cap.rotation.y=Math.PI/8
      root.add(cap)
      // Solid stepped octagonal cornice shelf at the top of the capital (y = 3.32..3.50).
      const rimLo=new T.Mesh(new T.CylinderGeometry(.92,.82,.09,8),f.marble)
      rimLo.position.set(cx,3.365,z)
      rimLo.rotation.y=Math.PI/8
      root.add(rimLo)
      const rimHi=new T.Mesh(new T.CylinderGeometry(1.04,.94,.11,8),f.marble)
      rimHi.position.set(cx,3.465,z)
      rimHi.rotation.y=Math.PI/8
      root.add(rimHi)
      // Concealed glowing uplight ring inside the octagonal capital rim.
      const glow=new T.Mesh(new T.CylinderGeometry(.72,.52,.1,12),uplightRing)
      glow.position.set(cx,3.53,z)
      root.add(glow)
      // Smooth sculptural glowing white flared trumpet vault blending into the ceiling.
      const trumpet=new T.Mesh(trumpetGeo,trumpetGlowMat)
      trumpet.position.set(cx,0,z)
      root.add(trumpet)
      // Crisp recessed octagonal/diamond ceiling coffer molding lines around each bay.
      const mold=new T.Mesh(new T.RingGeometry(2.68,2.78,8),f.ribs)
      mold.rotation.x=Math.PI/2
      mold.rotation.z=Math.PI/8
      mold.position.set(cx,CEIL-.018,z)
      root.add(mold)
      block(cx,z,.94,.94,4)
    }
  }
  // Subtle recessed V-chevrons along the central ceiling axis (visible in uploaded_media_1).
  for (let z=-34.1; z<=34.1; z+=step) {
    box(root,f.ribs,0,CEIL-.02,z,2.1,.035,.09,0,Math.PI/4,0)
    box(root,f.ribs,0,CEIL-.02,z,2.1,.035,.09,0,-Math.PI/4,0)
  }
}

// Ticket hall at the head of an exit flight: Nizami's vestibule moved onto
// the top step, walkable up to its closed turnstiles.
function stairVestibule(root:T.Group,f:Finishes,hw:number,z2:number,rise:number,stairCeil:number,exitSub:string) {
  const shift=new T.Vector3(0,rise-vestibule.y,z2-vestibule.z0)
  walk(-hw,hw,z2,vestibule.z0+shift.z+.5,rise)
  walk(-7.7,7.7,vestibule.z0+shift.z+.5,95.05+shift.z,rise)
  buildVestibule(root,f,()=>{
    const y0=vestibule.y-.0495, y1=vestibule.y+stairCeil-rise
    return [new T.Vector2(-hw,y0),new T.Vector2(hw,y0),new T.Vector2(hw,y1),new T.Vector2(-hw,y1)]
  },{shift,stairs:true,exit:`ÇIXIŞ · EXIT  →  ${exitSub}`,metro:'METRO  ↓'})
}

function stairsGanclik(root:T.Group, f:Finishes) {
  const z0=hall.hallEnd, z1=z0+1.5, z2=z1+8, rise=3.6
  const toVestibule=true
  const z3=toVestibule?z2+.02:z2+4.5
  const w=6.4, hw=w/2, ceilH=rise+3.3
  floorPlane(root,f.passageFloor,-hw,hw,z0,z1,0,2)
  const steps=20, dz=(z2-z1)/steps, dy=rise/steps
  for (let i=0;i<steps;i++) {
    const sy=(i+.5)*dy, sz=z1+(i+.5)*dz
    box(root,f.passageFloor,0,sy,sz,w,dy,dz)
    box(root,darkGranite,0,sy+dy/2+.001,sz-dz/2+.04,w-.2,.004,.05)
  }
  floorPlane(root,f.passageFloor,-hw,hw,z2,z3,rise,2)
  for (const s of [-1,1]) {
    box(root,f.marble,s*(hw+.15),ceilH/2,(z0+z3)/2,.3,ceilH,z3-z0)
    box(root,darkGranite,s*(hw-.01),.09,(z0+z1)/2,.04,.18,z1-z0)
    box(root,darkGranite,s*(hw-.01),rise+.09,(z2+z3)/2,.04,.18,z3-z2)
  }
  box(root,f.vault,0,ceilH+.1,(z0+z3)/2,w+.6,.2,z3-z0)
  for (const s of [-1,1]) {
    box(root,f.ribs,s*1.6,ceilH-.04,(z0+z3)/2,.3,.08,z3-z0-.4)
  }
  box(root,tube,0,ceilH-.02,(z1+z3)/2,.55,.04,z3-z1-1.2)
  for (const x of [-hw+.16,0,hw-.16]) {
    rod(root,steel,x,.92,z1,x,rise+.92,z2,.028,8)
    rod(root,steel,x,rise+.92,z2,x,rise+.92,z2+.8,.028,8)
    for (let k=0;k<=4;k++) {
      const t=k/4, py=t*rise, pz=z1+t*(z2-z1)
      rod(root,steel,x,py,pz,x,py+.92,pz,.02,8)
    }
    rod(root,steel,x,rise,z2+.8,x,rise+.92,z2+.8,.02,8)
  }
  walk(-hw,hw,42.6,z1,0)
  walk(-hw,hw,z1,z2,0,rise)
  if(toVestibule){stairVestibule(root,f,hw,z2,rise,ceilH,'Fətəli xan Xoyski pr.');return}
  walk(-hw,hw,z2,z3-.3,rise)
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

function hallEndsGanclik(root:T.Group, f:Finishes, muralMat:T.Material) {
  const depth=hall.platformEnd-hall.hallEnd
  const deadZ=-(hall.hallEnd+depth/2)
  const exitZ=hall.hallEnd+depth/2

  box(root,f.marble,0,CEIL/2,deadZ,2*hall.pylon,CEIL,depth)
  box(root,darkGranite,0,.09,deadZ,2*hall.pylon+.04,.18,depth+.04)
  block(0,deadZ,2*hall.pylon,depth,CEIL)

  const panelMesh=new T.Mesh(new T.PlaneGeometry(3.2,3.8),muralMat)
  panelMesh.position.set(0,2.5,-hall.hallEnd+.02)
  root.add(panelMesh)
  for (const x of [-2.2,2.2]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.025,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.065,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.055)
    root.add(s)
  }

  const flankW=hall.pylon-3.2
  for (const s of [-1,1]) {
    const fx=s*(3.2+flankW/2)
    box(root,f.marble,fx,CEIL/2,exitZ,flankW,CEIL,depth)
    box(root,darkGranite,fx,.09,exitZ,flankW+.04,.18,depth+.04)
    block(fx,exitZ,flankW,depth,CEIL)
  }

  const w=6.4, spring=3.2, apex=4.5
  const portalTop=Math.max(CEIL,3.6+3.3+.3)
  const outlinePts=[new T.Vector2(-w/2,0),new T.Vector2(w/2,0),new T.Vector2(w/2,portalTop),new T.Vector2(-w/2,portalTop)]
  const shape=new T.Shape(outlinePts)
  shape.holes=[new T.Path(archOutline(w,spring,apex,16,.001).reverse())]
  const portal=new T.Mesh(metreUVs(new T.ShapeGeometry(shape,4),1.4),f.marble)
  portal.position.z=hall.hallEnd
  portal.rotation.y=Math.PI
  root.add(portal)

  // Hanging backlit exit sign along the centre axis (visible in uploaded_media_1).
  const hangSign=label(768,160,c=>{
    c.fillStyle='#f4f8ff'; c.fillRect(0,0,768,160)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,28,160)
    c.fillStyle='#1d2230'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 48px Arial, sans-serif'; c.fillText('ÇIXIŞ · EXIT',60,56)
    c.fillStyle='#0f7a5c'; c.font='600 34px Arial, sans-serif'; c.fillText('Tofiq Bəhramov Stadionu',60,114)
  },2.0)
  const hs=new T.Mesh(new T.PlaneGeometry(2.4,.5),hangSign)
  hs.position.set(0,3.95,hall.hallEnd-8)
  hs.rotation.y=Math.PI
  root.add(hs)
  for (const dx of [-.9,.9]) rod(root,steel,dx,4.2,hall.hallEnd-8,dx,CEIL,hall.hallEnd-8,.018,6)

  stairsGanclik(root,f)
}

export function shallowEndBlocksAndStairs(
  root:T.Group,
  f:Finishes,
  ceilH:number,
  plinthMat:T.Material,
  mural:T.Material,
  exitTitle:string,
  exitSub:string,
) {
  const depth=hall.platformEnd-hall.hallEnd
  const deadZ=-(hall.hallEnd+depth/2)
  const exitZ=hall.hallEnd+depth/2
  const w=6.4, hw=w/2, z0=hall.hallEnd, z1=z0+1.5, z2=z1+8, rise=3.6, stairCeil=rise+3.3
  // The flight now leads into a ticket hall (Nizami's vestibule, moved here);
  // false keeps the old landing closed by doors.
  const toVestibule=true
  const z3=toVestibule?z2+.02:z2+4.5

  // Dead-end service room block (x = -6.3..+6.3, z = -51..-43, full height to ceiling).
  box(root,f.marble,0,ceilH/2,deadZ,2*hall.pylon,ceilH,depth)
  box(root,plinthMat,0,.09,deadZ,2*hall.pylon+.04,.18,depth+.04)
  block(0,deadZ,2*hall.pylon,depth,ceilH)

  const panelMesh=new T.Mesh(new T.PlaneGeometry(3.2,3.8),mural)
  panelMesh.position.set(0,2.5,-hall.hallEnd+.02)
  root.add(panelMesh)
  for (const x of [-2.2,2.2]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.025,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.065,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.055)
    root.add(s)
  }

  // Exit flanking blocks sealing x = ±3.2..±6.3, z = 43..51 flush with platform gates.
  const flankW=hall.pylon-hw
  for (const s of [-1,1]) {
    const fx=s*(hw+flankW/2)
    box(root,f.marble,fx,ceilH/2,exitZ,flankW,ceilH,depth)
    box(root,plinthMat,fx,.09,exitZ,flankW+.04,.18,depth+.04)
    block(fx,exitZ,flankW,depth,ceilH)
  }

  // Arched portal framing the staircase opening at z = 43.
  const spring=3.2, apex=4.5
  // The stairwell ceiling rises above the hall ceiling; the portal wall goes
  // up to it, so looking back from the top of the flight shows no gap.
  const portalTop=Math.max(ceilH,stairCeil+.3)
  const shape=new T.Shape([new T.Vector2(-hw,0),new T.Vector2(hw,0),new T.Vector2(hw,portalTop),new T.Vector2(-hw,portalTop)])
  shape.holes=[new T.Path(archOutline(w,spring,apex,16,.001).reverse())]
  const portal=new T.Mesh(metreUVs(new T.ShapeGeometry(shape,4),1.4),f.marble)
  portal.position.z=hall.hallEnd
  portal.rotation.y=Math.PI
  root.add(portal)

  // Hanging backlit exit sign along the central axis.
  const hangSign=label(768,160,c=>{
    c.fillStyle='#f4f8ff'; c.fillRect(0,0,768,160)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,28,160)
    c.fillStyle='#1d2230'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 46px Arial, sans-serif'; c.fillText('ÇIXIŞ · EXIT',60,56)
    c.fillStyle='#0f7a5c'; c.font='600 32px Arial, sans-serif'; c.fillText(exitTitle,60,114,680)
  },2.0)
  const hs=new T.Mesh(new T.PlaneGeometry(2.4,.5),hangSign)
  hs.position.set(0,3.95,hall.hallEnd-8)
  hs.rotation.y=Math.PI
  root.add(hs)
  for (const dx of [-.9,.9]) rod(root,steel,dx,4.2,hall.hallEnd-8,dx,ceilH,hall.hallEnd-8,.018,6)

  // Enclosed granite exit staircase (20 steps, full-height walls, anchored handrails).
  floorPlane(root,f.passageFloor,-hw,hw,z0,z1,0,2)
  const steps=20, dz=(z2-z1)/steps, dy=rise/steps
  for (let i=0;i<steps;i++) {
    const sy=(i+.5)*dy, sz=z1+(i+.5)*dz
    box(root,f.passageFloor,0,sy,sz,w,dy,dz)
    box(root,plinthMat,0,sy+dy/2+.001,sz-dz/2+.04,w-.2,.004,.05)
  }
  floorPlane(root,f.passageFloor,-hw,hw,z2,z3,rise,2)
  for (const s of [-1,1]) {
    box(root,f.marble,s*(hw+.15),stairCeil/2,(z0+z3)/2,.3,stairCeil,z3-z0)
    box(root,plinthMat,s*(hw-.01),.09,(z0+z1)/2,.04,.18,z1-z0)
    box(root,plinthMat,s*(hw-.01),rise+.09,(z2+z3)/2,.04,.18,z3-z2)
  }
  box(root,f.vault,0,stairCeil+.1,(z0+z3)/2,w+.6,.2,z3-z0)
  for (const s of [-1,1]) box(root,f.ribs,s*1.6,stairCeil-.04,(z0+z3)/2,.3,.08,z3-z0-.4)
  box(root,tube,0,stairCeil-.02,(z1+z3)/2,.55,.04,z3-z1-1.2)
  for (const x of [-hw+.16,0,hw-.16]) {
    rod(root,steel,x,.92,z1,x,rise+.92,z2,.028,8)
    rod(root,steel,x,rise+.92,z2,x,rise+.92,z2+.8,.028,8)
    for (let k=0;k<=4;k++) {
      const t=k/4, py=t*rise, pz=z1+t*(z2-z1)
      rod(root,steel,x,py,pz,x,py+.92,pz,.02,8)
    }
    rod(root,steel,x,rise,z2+.8,x,rise+.92,z2+.8,.02,8)
  }
  // Walkable: the foot of the flight, the flight, then the hall up to the
  // closed turnstiles.
  walk(-hw,hw,42.6,z1,0)
  walk(-hw,hw,z1,z2,0,rise)
  if(toVestibule){stairVestibule(root,f,hw,z2,rise,stairCeil,exitSub);return}
  walk(-hw,hw,z2,z3-.3,rise)
  box(root,f.marble,0,rise+1.7,z3,w+.6,3.4,.3)
  for (const dx of [-1.8,-.6,.6,1.8]) {
    box(root,paint(0x1f2830,.2,.4),dx,rise+1.1,z3-.16,1.05,2.15,.04)
    box(root,steel,dx+.42,rise+1.05,z3-.2,.03,.28,.03)
  }
  const exitSign=label(1024,180,c=>{
    c.fillStyle='#14181e'; c.fillRect(0,0,1024,180)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,28,180)
    c.fillStyle='#f4f6f8'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 50px Arial, sans-serif'; c.fillText(`ÇIXIŞ · ${exitTitle}`,68,66,920)
    c.fillStyle='#9dd6be'; c.font='600 36px Arial, sans-serif'; c.fillText(`${exitSub} · Exit`,68,130,920)
  },1.4)
  const signMesh=new T.Mesh(new T.PlaneGeometry(3.4,.6),exitSign)
  signMesh.position.set(0,rise+2.65,z3-.17)
  signMesh.rotation.y=Math.PI
  root.add(signMesh)
}

export async function buildGanclik(root:T.Group) {
  const muralMat = await photo('ganclik-mural', .38)
  const f=materialsGanclik()
  const g=new T.Group()
  g.name='Gənclik'
  root.add(g)
  floorGanclik(g,f)
  columnsAndVaultsGanclik(g,f)
  hallEndsGanclik(g,f,muralMat)
  sideHalls(g,f,stationNameplate('GƏNCLİK'),[poster(0),poster(1),poster(2)],{vault:'flat',lamp:false,wallTop:CEIL,here:'Gənclik'})
  track(g,f)
  tunnels(g,f,CEIL)
  platformEndGates(g)
}
