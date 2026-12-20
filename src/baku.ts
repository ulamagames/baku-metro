import * as T from 'three'
import { stationCanvas, box, block, rod, ball, paint, label, random, slab } from './parts'
import { concrete } from './surface'
import { NIZAMI_ESCALATOR as escalator, nizamiLower as lower, nizamiUpper as upper, type EscalatorConfig } from './escalator'

// Nizami Gəncəvi, Baku Metro (1976): a deep three-vault pylon station with
// one island platform. Axes match the rest of the scene: x across the hall,
// z along the platform, y up from the platform surface.
export const hall = {
  half: 4.3,          // central hall clear half-width
  pylon: 6.3,         // outer (track-side) face of the pylons
  edge: 9.3,          // platform edge
  track: 10.75,       // track centre line
  wall: 12.9,         // track wall face
  rail: -1.1,         // rail head
  bed: -1.45,         // trackbed
  spring: 4.0,        // central vault springing line
  crown: 6.6,         // central vault crown
  sideSpring: 3.8,    // side vault springing at the pylons and the track wall
  hallEnd: 43,        // central hall end walls
  platformEnd: 51,    // tunnel portals
  tunnel: 510,        // length of running tunnel modelled beyond each portal (about 450 m to the next station's tunnel)
}
// Ten passages and nine mosaic pylons a side, arcade centred on z = 0.
export const arcade = { passages: 10, passage: 3.0, pylon: 4.6 }
export const arcadeStart = -(arcade.passages*arcade.passage+(arcade.passages-1)*arcade.pylon)/2
export const passageCentres = Array.from({length:arcade.passages},(_,i)=>
  arcadeStart+arcade.passage/2+i*(arcade.passage+arcade.pylon))
export const pylonCentres = Array.from({length:arcade.passages-1},(_,i)=>
  arcadeStart+arcade.passage+arcade.pylon/2+i*(arcade.passage+arcade.pylon))
const sideVault = { cx: (hall.pylon+hall.wall)/2, cy: .6, r: 0 }
sideVault.r = Math.hypot(hall.pylon-sideVault.cx, hall.sideSpring-sideVault.cy)
const tau = Math.PI*2

// ---------------------------------------------------------------- finishes
export const plinth = paint(0x55524e,.42,.05)
const caption = paint(0xd9ccb4,.32,.02)
export const inlay = paint(0xe6dac4,.22,.02)
export const bronze = paint(0x9c7440,.38,.92)
export const darkBronze = paint(0x5b4224,.5,.85)
export const steel = paint(0x8d918f,.35,.75)
export const iron = paint(0x2b2c2b,.62,.55)
const rubber = paint(0x1d1e1e,.7,.05)
const sleeperTone = paint(0x4a4440,.8,.02)
const coverBoard = paint(0x9a8a66,.7,.02)
export const doorRed = paint(0x7d1f18,.45,.08)
export const soot = paint(0x161514,.95,0)
export const bulb = paint(0xfff6e6,.3,0,9)
export const cupGlow = paint(0xffdca6,.35,.5,4.5)
export const bandGlow = paint(0xffe8c8,.4,.3,3)
export const tube = paint(0xf4f6ff,.3,0,40)
const tunnelLamp = paint(0xffe2b0,.3,0,9)
const signalRed = paint(0xff2a1a,.4,0,8)
const signalGreen = paint(0x3dff7a,.4,0,5)

export function materials() {
  const marble = concrete('marble_01',0xfff3e6,.32,.55)
  const pylonMarble = concrete('marble_01',0xffece2,.3,.55)
  const trackMarble = concrete('marble_01',0xffe9cf,.34,.5)
  const plaster = concrete('white_plaster_02',0xffffff,.9,.12)
  const floor = concrete('terrazzo_tiles',0xb08a82,.75,.35)
  // A single reflection probe cannot place the chandeliers correctly in the
  // floor, so keep its mirror image faint.
  floor.envMapIntensity = .06
  const sideFloor = concrete('granite_tile_03',0x8d8a88,.42,.45)
  const passageFloor = concrete('granite_tile_03',0xa39e98,.4,.45)
  const edgeStone = concrete('marble_01',0xe9e0cf,.38,.3)
  const plinthStone = concrete('granite_tile_03',0x5b4a40,.3,.35)
  const bed = concrete('concrete_floor',0x6d6a66,.95,.8)
  const tunnelLining = concrete('concrete_floor_worn_001',0x4b4c4e,.95,.9)
  // Warm cream ribbed panels, as in the side vaults at Nizami.
  const ribs = paint(0xe9dfca,.3,.05,.06)
  const vault = paint(0xf4efe6,.82,0)
  return {vault,marble,pylonMarble,trackMarble,plaster,floor,sideFloor,passageFloor,edgeStone,plinthStone,bed,tunnelLining,ribs}
}
export type Finishes = ReturnType<typeof materials>

// ---------------------------------------------------------------- geometry helpers

// A plane with UVs in metres so adjacent panels share one continuous texture.
export function panel(parent:T.Object3D, mat:T.Material, x:number, y:number, z:number,
               w:number, h:number, ry:number, scale=1.6) {
  const g = new T.PlaneGeometry(w,h)
  const uv = g.attributes.uv
  // Local +x runs along (cos ry, 0, -sin ry) in world space.
  const along = x*Math.cos(ry)-z*Math.sin(ry)
  for (let i=0;i<uv.count;i++) {
    const u=(uv.getX(i)-.5)*w, v=(uv.getY(i)-.5)*h
    uv.setXY(i,(u+along)/scale,(v+y)/scale)
  }
  const m = new T.Mesh(g,mat)
  m.position.set(x,y,z)
  m.rotation.y = ry
  parent.add(m)
  return m
}

export function floorPlane(parent:T.Object3D, mat:T.Material, x0:number, x1:number, z0:number, z1:number, y=0, scale=2) {
  const g = new T.PlaneGeometry(x1-x0,z1-z0)
  const uv = g.attributes.uv
  for (let i=0;i<uv.count;i++) {
    uv.setXY(i,(x0+uv.getX(i)*(x1-x0))/scale,(-z1+uv.getY(i)*(z1-z0))/scale)
  }
  const m = new T.Mesh(g,mat)
  m.rotation.x = -Math.PI/2
  m.position.set((x0+x1)/2,y,(z0+z1)/2)
  parent.add(m)
  return m
}

// Two-centred arch outline, from the left foot up and over to the right foot.
export function archOutline(w:number, spring:number, apex:number, steps=14, foot=0) {
  const rise = apex-spring
  // Lower than a half circle: one segmental arc through both springings and
  // the apex (the two-centred formula below would dip at the crown).
  if (rise < w/2) {
    const R = (w*w/4+rise*rise)/(2*rise), cy = apex-R
    const a0 = Math.atan2(spring-cy, -w/2)
    const pts:T.Vector2[] = [new T.Vector2(-w/2,foot),new T.Vector2(-w/2,spring)]
    for (let i=1;i<2*steps;i++) {
      const t = i/(2*steps)
      const phi = a0 + ((Math.PI-a0)-a0)*t
      pts.push(new T.Vector2(R*Math.cos(phi), cy+R*Math.sin(phi)))
    }
    pts.push(new T.Vector2(w/2,spring),new T.Vector2(w/2,foot))
    return pts
  }
  const c = (rise*rise-w*w/4)/w
  const R = w/2+c
  const top = Math.atan2(rise,-c)
  const pts:T.Vector2[] = [new T.Vector2(-w/2,foot),new T.Vector2(-w/2,spring)]
  for (let i=1;i<=steps;i++) {
    const a = Math.PI+(top-Math.PI)*i/steps
    pts.push(new T.Vector2(c+R*Math.cos(a),spring+R*Math.sin(a)))
  }
  for (let i=steps-1;i>=1;i--) {
    const a = Math.PI+(top-Math.PI)*i/steps
    pts.push(new T.Vector2(-(c+R*Math.cos(a)),spring+R*Math.sin(a)))
  }
  pts.push(new T.Vector2(w/2,spring),new T.Vector2(w/2,foot))
  return pts
}

// Place a shape drawn in (along, up) wall coordinates onto a wall plane at x,
// facing -x or +x. Walls facing +x mirror along z, so shapes must be symmetric.
export function onWall(parent:T.Object3D, geo:T.BufferGeometry, mat:T.Material, x:number, facing:number) {
  const m = new T.Mesh(geo,mat)
  // Local +x runs along world +z, local +z points along `facing` in x.
  m.rotation.y = facing<0 ? -Math.PI/2 : Math.PI/2
  m.position.x = x
  parent.add(m)
  return m
}

export function metreUVs(geo:T.BufferGeometry, scale:number, flipU=false) {
  const p = geo.attributes.position, uv = geo.attributes.uv
  for (let i=0;i<uv.count;i++) uv.setXY(i,(flipU?-p.getX(i):p.getX(i))/scale,p.getY(i)/scale)
  return geo
}

// Flat wall with arch-shaped holes. Holes are [centre, width, spring, apex].
export function archedWall(z0:number, z1:number, height:number, holes:number[][], scale:number) {
  // Start the wall a little below the floor so the arch holes stay strictly
  // inside the outline and triangulate cleanly.
  const outline = new T.Shape([new T.Vector2(z0,-.06),new T.Vector2(z1,-.06),new T.Vector2(z1,height),new T.Vector2(z0,height)])
  for (const [c,w,sp,ap] of holes) {
    const pts = archOutline(w,sp,ap,14,-.02).map(p=>new T.Vector2(p.x+c,p.y))
    outline.holes.push(new T.Path(pts.reverse()))
  }
  return metreUVs(new T.ShapeGeometry(outline,4),scale)
}

// Band of stone framing an arch, extruded slightly proud of the wall.
export function archFrame(w:number, spring:number, apex:number, band:number, depth:number, foot=0) {
  const outer = archOutline(w+2*band,spring,apex+band,16,foot)
  const inner = archOutline(w,spring,apex,16,foot).reverse()
  const s = new T.Shape([...outer,...inner])
  const g = new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:4})
  return metreUVs(g,.9)
}

// Sweep a 2D profile (x,y) along z, UVs in metres along the profile and the hall.
export function sweep(profile:T.Vector2[], z0:number, z1:number, scale:number, inward=true) {
  const positions:number[]=[], uv:number[]=[], index:number[]=[]
  let s=0
  profile.forEach((p,i)=>{
    if(i)s+=p.distanceTo(profile[i-1])
    for (const z of [z0,z1]) {
      positions.push(p.x,p.y,z)
      uv.push(s/scale,z/scale)
    }
  })
  for (let i=0;i<profile.length-1;i++) {
    const a=i*2,b=a+1,c=a+2,d=a+3
    if (inward) index.push(a,c,b,b,c,d)
    else index.push(a,b,c,b,d,c)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function centralVaultProfile(steps=48) {
  const pts:T.Vector2[]=[]
  for (let i=0;i<=steps;i++) {
    const a = Math.PI*i/steps
    pts.push(new T.Vector2(hall.half*Math.cos(a),hall.spring+(hall.crown-hall.spring)*Math.sin(a)))
  }
  return pts
}

export function sideVaultPoint(t:number, sign:number, inset=0) {
  // t in [0,1] from the pylon top to the track wall top.
  const a0 = Math.atan2(hall.sideSpring-sideVault.cy,hall.pylon-sideVault.cx)
  const a1 = Math.atan2(hall.sideSpring-sideVault.cy,hall.wall-sideVault.cx)
  const a = a0+(a1-a0)*t
  const r = sideVault.r-inset
  return new T.Vector2(sign*(sideVault.cx+r*Math.cos(a)),sideVault.cy+r*Math.sin(a))
}

// ---------------------------------------------------------------- canvases

export const KHAMSA = [
  'Leyli və Məcnun','Fərhad və Şirin','Bisütun dağında Fərhad','Bayquşların söhbəti',
  'Leylinin məzarı üstündə','Daranın ölümü','Nüşabə və İsgəndər','Məcnun və atası',
  'Yeddi gözəl','İsgəndər və çoban','Rəssam Mani','Xosrov və Şirin','Fitnə',
  'Sultan Səncər və qarı','Simnarın faciəsi','Bəhram və əjdaha','Fərhad Bisütunda','Şirinin qəsri'
]
const MOSAIC_PALETTES = [
  ['#2e5a8a','#3a9c9a','#c8963e','#e9c6a8','#a3302b','#f2e4cf'],
  ['#a3302b','#d77a4c','#c9a24a','#f0d9b5','#5c3b6e','#2e5a8a'],
  ['#6b4e8c','#d58fa8','#f2c9b0','#3a9c9a','#c8963e','#efe3d0'],
  ['#3a7a5a','#9cc28a','#e7c977','#c05a3a','#2e4a7a','#f4e6d0'],
]

// Stylised smalt mosaic: swirling ribbons and robed figures, broken into
// jittered tesserae. A stand-in for the real Khamsa panels, not a copy.
export function mosaic(seed:number, size=512) {
  const rand = random(seed*7919+13)
  const pal = MOSAIC_PALETTES[seed%MOSAIC_PALETTES.length]
  const src = stationCanvas()
  src.width=src.height=size
  const c = src.getContext('2d')!
  const g = c.createLinearGradient(0,0,0,size)
  g.addColorStop(0,pal[5]); g.addColorStop(1,pal[3])
  c.fillStyle=g; c.fillRect(0,0,size,size)
  for (let i=0;i<14;i++) {
    c.strokeStyle=pal[Math.floor(rand()*5)]
    c.lineWidth=18+rand()*60
    c.globalAlpha=.55+rand()*.4
    c.beginPath()
    const y=rand()*size
    c.moveTo(-40,y)
    c.bezierCurveTo(size*.3,y+(rand()-.5)*size,size*.7,y+(rand()-.5)*size,size+40,rand()*size)
    c.stroke()
  }
  c.globalAlpha=1
  // One or two figures in flowing robes.
  const figures = 1+Math.floor(rand()*2)
  for (let f=0;f<figures;f++) {
    const x = size*(figures===1?.5:.33+f*.34)+(rand()-.5)*30, base=size*.9, h=size*(.48+rand()*.12)
    c.fillStyle = f%2?pal[0]:'#f4efe6'
    c.beginPath()
    c.moveTo(x-h*.22,base)
    c.quadraticCurveTo(x-h*.12,base-h*.6,x,base-h*.78)
    c.quadraticCurveTo(x+h*.14,base-h*.6,x+h*.24,base)
    c.closePath(); c.fill()
    c.fillStyle='#b77a55'
    c.beginPath(); c.arc(x,base-h*.86,h*.085,0,tau); c.fill()
    c.fillStyle=f%2?'#2a1d16':pal[4]
    c.beginPath(); c.arc(x,base-h*.9,h*.09,Math.PI,tau); c.fill()
    c.strokeStyle='#b77a55'; c.lineWidth=h*.04
    c.beginPath(); c.moveTo(x-h*.05,base-h*.6); c.lineTo(x-h*.2+rand()*h*.4,base-h*(.75+rand()*.2)); c.stroke()
  }
  // Tesserae.
  const out = stationCanvas()
  out.width=out.height=size
  const o = out.getContext('2d')!
  o.fillStyle='#c8bba4'; o.fillRect(0,0,size,size)
  const px = c.getImageData(0,0,size,size).data
  const t = 7
  for (let y=0;y<size;y+=t) for (let x=0;x<size;x+=t) {
    const jx=x+(rand()-.5)*1.6, jy=y+(rand()-.5)*1.6
    const i=((Math.min(size-1,y+3))*size+Math.min(size-1,x+3))*4
    const k=.86+rand()*.26
    o.fillStyle=`rgb(${px[i]*k|0},${px[i+1]*k|0},${px[i+2]*k|0})`
    o.fillRect(jx+.7,jy+.7,t-1.5+rand()*.6,t-1.5+rand()*.6)
  }
  const map = new T.CanvasTexture(out)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({map,roughness:.42,metalness:.05})
}

function captionPlate(text:string) {
  return label(1024,128,c=>{
    c.fillStyle='#d9ccb4'; c.fillRect(0,0,1024,128)
    c.fillStyle='#7a5a2c'
    c.textAlign='center'; c.textBaseline='middle'
    c.font='600 64px Georgia, "Times New Roman", serif'
    c.fillText(text,512,68)
  })
}

// Bronze shebeke lattice: an eight-point girih grid cut out of a panel.
function lattice() {
  const size=512
  const m = label(size,size,c=>{
    c.clearRect(0,0,size,size)
    c.strokeStyle='#a07a43'
    c.lineWidth=11
    c.lineJoin='miter'
    const cell=size/4
    for (let y=0;y<4;y++) for (let x=0;x<4;x++) {
      const cx=(x+.5)*cell, cy=(y+.5)*cell, r=cell*.42
      c.beginPath()
      for (let i=0;i<16;i++) {
        const a=i*Math.PI/8, rr=i%2?r*.72:r
        c.lineTo(cx+rr*Math.cos(a),cy+rr*Math.sin(a))
      }
      c.closePath(); c.stroke()
      c.strokeRect(cx-cell/2,cy-cell/2,cell,cell)
      c.beginPath(); c.moveTo(cx-cell/2,cy); c.lineTo(cx-r,cy); c.moveTo(cx+r,cy); c.lineTo(cx+cell/2,cy)
      c.moveTo(cx,cy-cell/2); c.lineTo(cx,cy-r); c.moveTo(cx,cy+r); c.lineTo(cx,cy+cell/2); c.stroke()
    }
  })
  m.transparent=false
  m.alphaTest=.5
  m.metalness=.85
  m.roughness=.4
  m.side=T.DoubleSide
  return m
}

// ---------------------------------------------------------------- central hall

function centralFloor(root:T.Group, f:Finishes) {
  floorPlane(root,f.floor,-hall.half,hall.half,-hall.hallEnd,hall.hallEnd,0,2.4)
  // Cream marble inlay: a border along each arcade that steps out into every
  // passage, and stepped lozenges down the middle of each bay.
  const band=.22, y=.0015, edge=hall.half-.75
  for (const s of [-1,1]) {
    box(root,inlay,s*edge,y,0,band,.003,2*hall.hallEnd-1.6)
    for (const z of passageCentres) {
      const w=arcade.passage+.5
      box(root,inlay,s*(edge+.375),y,z-w/2,.75,.003,band)
      box(root,inlay,s*(edge+.375),y,z+w/2,.75,.003,band)
    }
  }
  for (const z of pylonCentres) {
    for (const [hw,hd] of [[2.1,1.2],[1.2,2.1]]) {
      box(root,inlay,0,y,z-hd,2*hw,.003,band)
      box(root,inlay,0,y,z+hd,2*hw,.003,band)
      box(root,inlay,-hw,y,z,band,.003,2*hd)
      box(root,inlay,hw,y,z,band,.003,2*hd)
    }
  }
  for (const z of passageCentres) box(root,inlay,0,y,z,2*edge,.003,band)
  for (const s of [-1,1]) box(root,inlay,0,y,s*(hall.hallEnd-.8),2*edge+band,.003,band)
}

function centralWalls(root:T.Group, f:Finishes, mosaics:T.Material[]) {
  const holes = passageCentres.map(z=>[z,arcade.passage,2.25,3.55])
  const z0=-hall.hallEnd, z1=hall.hallEnd
  let n=0
  for (const s of [-1,1]) {
    const facing=-s
    onWall(root,archedWall(z0,z1,hall.spring,holes,1.6),f.vault,s*hall.half,facing)
    // Grey plinth along the foot of the wall, interrupted at the passages.
    let from=z0
    for (const z of [...passageCentres,z1+arcade.passage/2]) {
      const to=Math.min(z1,z-arcade.passage/2-.28)
      if (to>from) box(root,plinth,s*(hall.half-.02),.08,(from+to)/2,.05,.16,to-from)
      from=z+arcade.passage/2+.28
    }
    for (const z of passageCentres) {
      const frame=onWall(root,archFrame(arcade.passage,2.25,3.55,.28,.06),f.marble,s*(hall.half-.005),facing)
      frame.position.z=z
    }
    // Mosaic panels with their bronze-lettered captions.
    for (const z of pylonCentres) {
      const w=3.2, foot=.62
      const shape = new T.Shape(archOutline(w,2.15,3.48,18,foot))
      const geo = new T.ShapeGeometry(shape,6)
      const p=geo.attributes.position, uv=geo.attributes.uv
      for (let i=0;i<uv.count;i++) uv.setXY(i,(p.getX(i)+w/2)/w,(p.getY(i)-foot)/(3.48-foot))
      const panelMesh=onWall(root,geo,mosaics[n%mosaics.length],s*(hall.half-.012),facing)
      panelMesh.position.z=z
      const frame=onWall(root,archFrame(w,2.15,3.48,.26,.07,foot-.02),f.marble,s*(hall.half-.005),facing)
      frame.position.z=z
      box(root,caption,s*(hall.half-.04),.36,z,.08,.5,w+.52)
      const plate=captionPlate(KHAMSA[n%KHAMSA.length])
      const sign=new T.Mesh(new T.PlaneGeometry(1.9,.24),plate)
      sign.position.set(s*(hall.half-.082),.4,z)
      sign.rotation.y=facing<0?-Math.PI/2:Math.PI/2
      root.add(sign)
      n++
    }
  }
}

export function centralVault(root:T.Group, f:Finishes) {
  root.add(new T.Mesh(sweep(centralVaultProfile(),-hall.hallEnd,hall.hallEnd,5,false),f.vault))
}

// Stalactite (muqarnas) chandeliers: a band of golden cells following the
// vault above every passage, each cell lit from within by a frosted bulb.
function chandeliers(root:T.Group) {
  const cup = new T.ConeGeometry(.3,.3,4,1,true)
  cup.rotateY(Math.PI/4)
  const cells=19, rows=4, pitch=.42
  const profile = (t:number,inset:number)=>{
    const a = Math.PI*(.12+.76*t)
    return new T.Vector2((hall.half-inset)*Math.cos(a),hall.spring+(hall.crown-hall.spring-inset)*Math.sin(a))
  }
  for (const z of passageCentres) {
    const band = new T.Group()
    for (let i=0;i<cells;i++) {
      const t=(i+.5)/cells
      const p=profile(t,.42)
      const outer=profile(t,0)
      const nrm=new T.Vector2().subVectors(outer,p).normalize()
      for (let j=0;j<rows;j++) {
        const zz=z+(j-(rows-1)/2)*pitch
        const m=new T.Mesh(cup,cupGlow)
        m.position.set(p.x+nrm.x*.13,p.y+nrm.y*.13,zz)
        m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(nrm.x,nrm.y,0))
        band.add(m)
        ball(band,bulb,p.x+nrm.x*.02,p.y+nrm.y*.02,zz,.035,.06,.035)
      }
    }
    // Glowing backing behind the cells, so the band reads as one lit panel.
    const back:T.Vector2[]=[]
    for (let i=0;i<=cells;i++) back.push(profile(i/cells,.28))
    band.add(new T.Mesh(sweep(back,z-rows*pitch/2,z+rows*pitch/2,1,false),bandGlow))
    // Cast frame along both edges of the band and across every cell row.
    for (const e of [-1,1]) {
      const zz=z+e*(rows*pitch/2+.03)
      for (let i=0;i<cells;i++) {
        const a=profile(i/cells,.36), b=profile((i+1)/cells,.36)
        rod(band,bronze,a.x,a.y,zz,b.x,b.y,zz,.035,6)
      }
    }
    for (let i=0;i<=cells;i++) {
      const a=profile(i/cells,.3)
      rod(band,darkBronze,a.x,a.y,z-rows*pitch/2,a.x,a.y,z+rows*pitch/2,.02,5)
    }
    root.add(band)
  }
}

function hallEnds(root:T.Group, f:Finishes, nizami:T.Material) {
  // End wall profile: rectangle up to the springing and the vault ellipse above.
  const outline = (holes:T.Vector2[][]=[])=>{
    const pts=[new T.Vector2(-hall.half,0),new T.Vector2(hall.half,0)]
    for (const p of centralVaultProfile(36)) pts.push(p)
    const s=new T.Shape(pts)
    s.holes=holes.map(h=>new T.Path(h))
    return metreUVs(new T.ShapeGeometry(s,4),1.4)
  }
  // Nizami's portrait closes the hall at the dead end.
  const dead = new T.Mesh(outline(),f.marble)
  dead.position.z=-hall.hallEnd
  root.add(dead)
  const portrait = new T.Mesh(new T.PlaneGeometry(3.1,4.5),nizami)
  portrait.position.set(0,2.75,-hall.hallEnd+.015)
  root.add(portrait)
  box(root,caption,0,.25,-hall.hallEnd+.04,3.5,.5,.08)
  for (const x of [-1.95,1.95]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.03,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.07,.03,.18,.03)
  }
  for (let i=0;i<9;i++) ball(root,doorRed,-.4+i*.1,.55,-hall.hallEnd+.12,.05,.05,.05)
  // The two red doors lead to service rooms for station staff.
  for (const x of [-1.95,1.95]) {
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.06)
    root.add(s)
  }
  block(0,-hall.hallEnd,2*hall.half,.4,2)
  // The escalator end opens into an inclined shaft rising to the vestibule.
  const w=6.4, spring=2.6, apex=4.7
  const hole = archOutline(w,spring,apex,16,.001).reverse()
  const portal = new T.Mesh(outline([hole]),f.marble)
  portal.position.z=hall.hallEnd
  portal.rotation.y=Math.PI
  root.add(portal)
  const frame = new T.Mesh(archFrame(w,spring,apex,.34,.08),f.marble)
  frame.position.z=hall.hallEnd-.01
  frame.rotation.y=Math.PI
  root.add(frame)
  escalators(root,f,w)
}

export function escalators(root:T.Group, f:Finishes, w:number) {
  const z0=hall.hallEnd, landing=escalator.bottom-z0, angle=escalator.angle, half=4.6, top=7.2
  const sin=Math.sin(angle), cos=Math.cos(angle), r=4, cy=1.9
  const inc=(escalator.top-escalator.bottom)/cos
  // Section of the shaft tube on a vertical plane z = const (hole outline).
  const section=(z:number,floor:number,ceil:number)=>{
    const e=(z-escalator.bottom+cy*sin)/cos
    const yc=cy*cos+e*sin
    const pts:T.Vector2[]=[]
    for (let i=0;i<=64;i++) {
      const a=tau*i/64
      pts.push(new T.Vector2(r*Math.cos(a),Math.min(ceil,Math.max(floor,yc+r/cos*Math.sin(a)))))
    }
    return pts
  }
  // Solid ground under the landing, so nothing shows below the escalators.
  box(root,soot,0,-1.55,z0+landing/2,2*half,3.1,landing)
  // A closed landing behind the portal: floor, marble walls, ceiling, a front
  // wall around the portal and a back wall cut to the section of the shaft.
  floorPlane(root,f.passageFloor,-half,half,z0,z0+landing,0,2)
  for (const s of [-1,1]) panel(root,f.marble,s*half,top/2,z0+landing/2,landing,top,-s*Math.PI/2,1.6)
  const ceiling=floorPlane(root,f.vault,-half,half,z0,z0+landing,top,3)
  ceiling.rotation.x=Math.PI/2
  const front=new T.Shape([new T.Vector2(-half,-.05),new T.Vector2(half,-.05),new T.Vector2(half,top),new T.Vector2(-half,top)])
  front.holes=[new T.Path(archOutline(6.4,2.6,4.7,16,.001))]
  const frontWall=new T.Mesh(metreUVs(new T.ShapeGeometry(front,4),1.6),f.marble)
  frontWall.position.z=z0+.03
  root.add(frontWall)
  const back=new T.Shape([new T.Vector2(-half,-.05),new T.Vector2(half,-.05),new T.Vector2(half,top),new T.Vector2(-half,top)])
  back.holes=[new T.Path(section(escalator.bottom,-.0495,top-.001))]
  const backWall=new T.Mesh(metreUVs(new T.ShapeGeometry(back,4),1.6),f.marble)
  backWall.position.z=escalator.bottom
  backWall.rotation.y=Math.PI
  root.add(backWall)

  // The inclined shaft in its own frame: local z runs up the incline.
  const shaft=new T.Group()
  shaft.position.set(0,0,escalator.bottom)
  shaft.rotation.x=-angle
  // White glazed tile lining, as in Baku's classic escalator tunnels.
  const tiles=label(512,512,c=>{
    c.fillStyle='#d9d8d2'; c.fillRect(0,0,512,512)
    for (let row=0;row<8;row++) for (let col=0;col<4;col++) {
      const x=col*128+(row%2?64:0), y=row*64
      const g=c.createLinearGradient(0,y,0,y+64)
      g.addColorStop(0,'#f7f6f1'); g.addColorStop(1,'#ecebe5')
      c.fillStyle=g
      c.fillRect(x+3,y+3,122,58); c.fillRect(x-512+3,y+3,122,58)
    }
  })
  tiles.map!.wrapS=tiles.map!.wrapT=T.RepeatWrapping
  tiles.roughness=.22
  tiles.emissive.setHex(0xffffff)
  tiles.emissiveMap=tiles.map
  tiles.emissiveIntensity=.12
  const prof:T.Vector2[]=[]
  for (let i=0;i<=64;i++) {
    const a=-Math.PI/2+tau*i/64
    prof.push(new T.Vector2(r*Math.cos(a),cy+r*Math.sin(a)))
  }
  // Cut both ends of the tube exactly on the landing and vestibule walls.
  const tube=sweep(prof,-3,inc+4,.6,false)
  const pos=tube.attributes.position
  for (let i=0;i<pos.count;i++) {
    const y=pos.getY(i), e=pos.getZ(i)
    const zw=escalator.bottom-y*sin+e*cos
    if (zw<escalator.bottom) pos.setZ(i,(y*sin)/cos)
    if (zw>vestibule.z0) pos.setZ(i,(vestibule.z0-escalator.bottom+y*sin)/cos)
  }
  tube.computeVertexNormals()
  shaft.add(new T.Mesh(tube,tiles))
  // Light ribs across the vault every few metres.
  const rib=new T.TorusGeometry(r-.03,.06,6,64)
  rib.scale(1,1,2.4)
  for (let e=2;e<inc;e+=4.5) {
    const m=new T.Mesh(rib,paint(0xe2e0da,.35,.1,.12))
    m.position.set(0,cy,e)
    shaft.add(m)
  }
  box(shaft,paint(0x4a4643,.8,.1),0,-.32,inc/2,2*r,.06,inc+.2)
  escalatorUnits(root,escalator,{shaft})
  // Lit advertising boxes along both walls, as in Baku's escalator tunnels.
  const ads=[advert(0),advert(1),advert(2),advert(3),advert(4)]
  for (let k=0,e=3.2;e<inc-2;e+=5.5,k++) for (const s of [-1,1]) {
    // Mounted on the wall above the decks, facing the escalators.
    const a=s>0?.15:Math.PI-.15
    const ax=r*Math.cos(a)*.97, ay=cy+r*Math.sin(a)
    const frame=new T.Group()
    frame.position.set(ax,ay,e)
    frame.rotation.y=s>0?-Math.PI/2:Math.PI/2
    frame.rotation.x=0
    box(frame,steel,0,0,-.03,1.86,1.02,.05)
    const panelAd=new T.Mesh(new T.PlaneGeometry(1.76,.92),ads[(k*2+(s>0?1:0))%ads.length])
    frame.add(panelAd)
    shaft.add(frame)
  }
  root.add(shaft)

  void w
  // Etiquette signs over the escalators are off: from the steps they read
  // as a bar across the bank.
  const etiquette=false
  if(etiquette)sign(root,'Sağ tərəfdə durun · Stand on the right',0,5.9,lower-.6,Math.PI)
  buildVestibule(root,f,section)
}

// The escalators themselves, from any bank's numbers: inclined balustrades
// (dark polished panels, stainless trims, black handrails), marble decks
// between the units with torch lamps, and at both ends the flat runs, newels
// and comb plates. The moving steps are animated separately (movingSteps).
export function escalatorUnits(root:T.Group, cfg:EscalatorConfig, opts:{shaft?:T.Group,panel?:T.Material,lamps?:boolean}={}) {
  const angle=cfg.angle, sin=Math.sin(angle), cos=Math.cos(angle)
  const inc=(cfg.top-cfg.bottom)/cos, lower=cfg.bottom-cfg.flat, upper=cfg.top+cfg.flat
  let shaft=opts.shaft
  if(!shaft){
    shaft=new T.Group()
    shaft.position.set(0,cfg.base,cfg.bottom)
    shaft.rotation.x=-angle
    root.add(shaft)
  }
  const l=cfg.lanes
  const deckSpans=[[l[0]-1.75,l[0]-.62],...l.slice(1).map((x,i)=>[l[i]+.62,x-.62]),[l[l.length-1]+.62,l[l.length-1]+1.75]]
  const panelMat=opts.panel??paint(0x2b221c,.22,.35)
  const marbleDeck=paint(0xe6dccb,.28,.05)
  const truss=paint(0x151617,.9,.2)
  const RAIL=.95, NEWEL=.39, NY=.56
  // Balustrade on the incline, in section: stainless skirt beside the steps,
  // a sloping inner deck, the polished panel and its cap.
  const section=(e:number)=>{
    const sh=new T.Shape()
    const p=[[.5,-.02],[.5,.13],[.555,.21],[.555,RAIL-.03],[.575,RAIL],[.625,RAIL],[.625,-.02]]
    sh.moveTo(e*p[0][0],p[0][1]); for(const [x,y] of p.slice(1))sh.lineTo(e*x,y)
    return sh
  }
  const along=(sh:T.Shape,len:number,z0:number,mat:T.Material,parent:T.Object3D,x=0)=>{
    const g=new T.ExtrudeGeometry(sh,{depth:len,bevelEnabled:false,curveSegments:8})
    const m=new T.Mesh(g,mat); m.position.set(x,0,z0); parent.add(m); return m
  }
  const deckShape=(w:number)=>{
    const sh=new T.Shape(), r=.025, h=.06, hw=w/2
    sh.moveTo(-hw,0); sh.lineTo(hw,0); sh.lineTo(hw,h-r); sh.absarc(hw-r,h-r,r,0,Math.PI/2,false)
    sh.lineTo(-hw+r,h); sh.absarc(-hw+r,h-r,r,Math.PI/2,Math.PI,false); sh.closePath()
    return sh
  }
  // Inclined run (shaft frame: z up the incline). Overlap the flats a little
  // so the sections meet without a gap at the knuckles.
  for (const x of l) {
    for (const e of [-1,1]) {
      const sk=section(e)
      along(sk,inc+.5,-.25,panelMat,shaft,x)
      box(shaft,steel,x+e*.5,.06,inc/2,.012,.14,inc+.5)
    }
    // Truss under the steps, so nothing shows through between them. It stops
    // short of the knuckles and sits a little low: the steps curve below the
    // line of the incline at the top bend and must not be covered by it.
    box(shaft,truss,x,-.4,inc/2,1.0,.56,inc-2*.5)
  }
  for (const [a,b] of deckSpans) {
    const d=along(deckShape(b-a),inc+.5,-.25,marbleDeck,shaft,(a+b)/2); d.position.y=RAIL-.03
    box(shaft,panelMat,(a+b)/2,(RAIL-.6)/2,inc/2,b-a,RAIL-.03+.6,inc+.5)
  }
  // Torch lamps on the middle decks: frosted glass on a bronze base under a
  // bronze lotus crown.
  const crown=new T.CylinderGeometry(.16,.09,.12,10,1,true)
  for (let i=0;opts.lamps!==false && i<inc/4;i++) {
    const e=2+i*4
    for (const x of l.slice(1).map((v,k)=>(v+l[k])/2)) {
      // Lamps stand upright, so undo the shaft's tilt locally.
      const lamp=new T.Group()
      lamp.position.set(x,.97,e)
      lamp.rotation.x=angle
      rod(lamp,darkBronze,0,0,0,0,.2,0,.075,10)
      rod(lamp,bronze,0,.2,0,0,.24,0,.05,10)
      rod(lamp,paint(0xfff6e6,.3,0,4),0,.24,0,0,.78,0,.085,14)
      const c=new T.Mesh(crown,bronze)
      c.position.y=.84
      lamp.add(c)
      shaft.add(lamp)
    }
  }
  // Flat runs at both ends: balustrade panels drawn in side view, so each
  // ends in a round newel; truss, comb plate and floor plate under the steps.
  const ends=[[lower,cfg.bottom,cfg.base,-1],[cfg.top,upper,cfg.base+cfg.rise,1]] as const
  for (const [zFlat0,zFlat1,y,dir] of ends) {
    const zc=(zFlat0+zFlat1)/2, len=zFlat1-zFlat0
    const zN=dir<0?zFlat0:zFlat1, zIn=dir<0?zFlat1+.3:zFlat0-.3
    const side=new T.Shape()
    side.moveTo(zIn,0); side.lineTo(zIn,RAIL); side.lineTo(zN,RAIL)
    side.absarc(zN,NY,RAIL-NY,Math.PI/2,dir<0?Math.PI*1.5:-Math.PI/2,dir>0)
    side.lineTo(zN,0); side.closePath()
    const sideGeo=new T.ExtrudeGeometry(side,{depth:.07,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:24})
    sideGeo.rotateY(-Math.PI/2)
    for (const x of l) {
      for (const e of [-1,1]) {
        const m=new T.Mesh(sideGeo,panelMat); m.position.set(x+e*.59+.035,y,0); root.add(m)
        box(root,steel,x+e*.5,y+.06,zc,.012,.14,len)
      }
      // Truss well below the flat run: past the bend the steps drop away.
      box(root,truss,x,y-.75,zc,1.0,.56,len+.6)
      // Comb plate reaching over the last tread, so the steps slip under it
      // without a gap; then the floor plate.
      const comb=dir<0?zFlat0-.05:zFlat1+.05
      box(root,paint(0xb3b7bb,.4,.4),x,y+.04,comb,.98,.02,.4)
      box(root,paint(0xe8b21c,.5,.1),x,y+.026,comb+dir*.1,.98,.004,.05)
      for (let k=0;k<8;k++) box(root,paint(0x9a9ea2,.4,.4),x-.42+k*.12,y+.026,comb-dir*.08,.05,.008,.08)
      box(root,paint(0xa7abaf,.45,.35),x,y+.008,comb+dir*.45,1.24,.016,.66)
    }
    // Floor strip across the whole bank beyond the newels, closing the seam
    // to the hall floor.
    box(root,paint(0x9c958a,.5,.05),(l[0]+l[l.length-1])/2,y+.004,zN+dir*.2,l[l.length-1]-l[0]+3.5,.008,.5)
    // Deck ends: marble tops with rounded noses, flush with the newels.
    for (const [a,b] of deckSpans) {
      slab(root,marbleDeck,(a+b)/2,y+RAIL,zc,b-a,.06,len,.025)
      slab(root,panelMat,(a+b)/2,y+(RAIL-.03)/2,zc,b-a,RAIL-.03,len,.03)
    }
  }
  // One continuous handrail per balustrade: under and round the lower newel,
  // up the incline, round the upper newel and back.
  const onIncline=(s:number,h:number)=>new T.Vector3(0,cfg.base+s*sin+h*cos,cfg.bottom+s*cos-h*sin)
  const railGeo=(()=>{
    const pts:T.Vector3[]=[]
    const hr=RAIL-NY+.04
    for (let k=0;k<=12;k++){const a=Math.PI*1.5-Math.PI*k/12;pts.push(new T.Vector3(0,cfg.base+NY+hr*Math.sin(a),lower+hr*Math.cos(a)))}
    pts.push(new T.Vector3(0,cfg.base+RAIL+.04,cfg.bottom-.6))
    for (let k=0;k<=24;k++)pts.push(onIncline(k/24*inc,RAIL+.04))
    pts.push(new T.Vector3(0,cfg.base+cfg.rise+RAIL+.04,cfg.top+.6))
    for (let k=0;k<=12;k++){const a=Math.PI/2-Math.PI*k/12;pts.push(new T.Vector3(0,cfg.base+cfg.rise+NY+hr*Math.sin(a),upper+hr*Math.cos(a)))}
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'centripetal'),260,.042,12,false)
    g.scale(1,1,1)
    return g
  })()
  for (const x of l) for (const e of [-1,1]) {
    const m=new T.Mesh(railGeo,rubber); m.position.x=x+e*.59; m.scale.x=1.25; root.add(m)
  }
}

// The street-level vestibule at the top of the escalators, on Cəfər
// Cabbarlı Street: dark granite floor, white marble, square ceiling lights,
// turnstiles and a glazed front with shebeke screens.
export const vestibule={y:23,z0:85.6,z1:104,half:8,height:8}
// stairs: reached by a stair flight instead of escalators, so the floor is
// closed where the escalator heads would rise and there is no etiquette sign.
export type VestibuleOptions={shift?:T.Vector3,exit?:string,metro?:string,board?:[string,string,string],stairs?:boolean}
// The vestibule is built in Nizami's coordinates; another station moves the
// whole hall (shift) onto the head of its own escalators.
export function buildVestibule(root:T.Group,f:Finishes,section:(z:number,floor:number,ceil:number)=>T.Vector2[],opts:VestibuleOptions={}) {
  const {y,z0,z1,half:hw,height}=vestibule
  const v=new T.Group()
  if(opts.shift)v.position.copy(opts.shift)
  root.add(v)
  // Solid ground under the vestibule floor, cut around the escalator heads so
  // nothing blocks the top of the escalators.
  const comb=upper+.25
  box(v,soot,0,y-1.51,(comb+z1)/2,2*hw,3,z1-comb)
  for (const s of [-1,1]) box(v,soot,s*(3.85+hw)/2,y-1.51,(z0+comb)/2,hw-3.85,3,comb-z0)
  // Floor around the escalator heads, which rise through it.
  floorPlane(v,f.sideFloor,-hw,hw,comb,z1,y,2.2)
  for (const s of [-1,1]) floorPlane(v,f.sideFloor,s>0?3.85:-hw,s>0?hw:-3.85,z0,comb,y,2.2)
  if(opts.stairs){
    floorPlane(v,f.sideFloor,-3.85,3.85,z0,comb,y,2.2)
    box(v,soot,0,y-1.51,(z0+comb)/2,7.7,3,comb-z0)
  }
  // Back wall cut to the section of the shaft.
  const back=new T.Shape([new T.Vector2(-hw,y-.05),new T.Vector2(hw,y-.05),new T.Vector2(hw,y+height),new T.Vector2(-hw,y+height)])
  back.holes=[new T.Path(section(z0,y-.0495,y+height-.001))]
  const backWall=new T.Mesh(metreUVs(new T.ShapeGeometry(back,4),1.6),f.marble)
  backWall.position.z=z0
  v.add(backWall)
  for (const x of [-4.6,4.6]) box(v,inlay,x,y+.0015,(z0+z1)/2,.24,.003,z1-z0)
  for (const z of [92,99]) box(v,inlay,0,y+.0015,z,2*hw,.003,.24)
  // White marble walls up to a soffit cornice; fluorescent tubes hidden in
  // the cornice wash the vault above, so it seems to float.
  const wallTop=5.4
  const vaultProfile:T.Vector2[]=[]
  for (let i=0;i<=40;i++) {
    const a=Math.PI*i/40
    vaultProfile.push(new T.Vector2(hw*Math.cos(a),y+wallTop+(height-wallTop)*Math.sin(a)))
  }
  v.add(new T.Mesh(sweep(vaultProfile,z0,z1,5,false),paint(0xfbf8f1,.7,0,.9)))
  for (const s of [-1,1]) {
    box(v,f.marble,s*(hw-.25),y+wallTop-.12,(z0+z1)/2,.5,.24,z1-z0)
    box(v,paint(0xfff4e0,.4,0,6),s*(hw-.45),y+wallTop+.02,(z0+z1)/2,.08,.04,z1-z0-.4)
  }
  // Black "Labrador" granite frieze along the walls.
  for (const s of [-1,1]) box(v,paint(0x18191c,.18,.2),s*(hw-.4),y+.002,(z0+z1)/2,.8,.004,z1-z0)
  box(v,paint(0x18191c,.18,.2),0,y+.002,z1-.4,2*hw,.004,.8)
  for (const s of [-1,1]) {
    panel(v,f.marble,s*hw,y+wallTop/2,(z0+z1)/2,z1-z0,wallTop,-s*Math.PI/2,1.6)
    box(v,plinth,s*(hw-.03),y+.08,(z0+z1)/2,.05,.16,z1-z0)
  }
  // Glazed front onto the street: bright daylight panes, steel mullions and
  // bronze shebeke screens.
  // Daylight panes, overlapping the floor and ceiling so the corners are closed.
  box(v,paint(0xeaf2ff,.3,0,3.4),0,y+height/2,z1+.05,2*hw+.4,height+2,.05)
  for (let x=-hw;x<=hw+.01;x+=1.6) box(v,steel,x,y+height/2,z1-.03,.08,height,.1)
  box(v,steel,0,y+2.4,z1-.03,2*hw,.08,.1)
  const screen=lattice()
  for (const x of [-6.4,-4.8,4.8,6.4]) {
    const l=new T.Mesh(new T.PlaneGeometry(1.5,height-.2),screen)
    l.position.set(x+.8,y+height/2,z1-.1)
    l.rotation.y=Math.PI
    v.add(l)
  }
  // Turnstiles.
  for (let i=0;i<7;i++) {
    const x=-4.5+i*1.5
    box(v,steel,x,y+.5,96,.22,1,1.6)
    box(v,paint(0x24c96a,.3,0,3),x,y+1.02,95.3,.12,.03,.12)
    rod(v,steel,x+.11,y+.9,96,x+.7,y+.9,96,.02,6)
  }
  for (const x of [-7.2,7.2]) box(v,steel,x,y+.5,96,1.6,1,.3)
  // Information boards on the side walls.
  const boards=[metroBoard(),opts.shift && !opts.board?metroBoard():stationBoard(opts.board)]
  boards.forEach((m,i)=>{
    const s=i?1:-1
    const b=new T.Mesh(new T.PlaneGeometry(3.6,2.2),m)
    b.position.set(s*(hw-.03),y+1.9,z0+5)
    b.rotation.y=-s*Math.PI/2
    v.add(b)
    box(v,steel,s*(hw-.02),y+1.9,z0+5,.03,2.3,3.7)
  })
  sign(v,opts.exit??'ÇIXIŞ · EXIT  →  Cəfər Cabbarlı küç.',0,y+3.6,z1-1.2,Math.PI)
  sign(v,opts.metro??'METRO  ↓  Nizami Gəncəvi',0,y+3.6,z0+1.3,0)
  // Escalator etiquette, at the top and the bottom.
  const etiquette=false
  if(etiquette && !opts.stairs)sign(v,'Sağ tərəfdə durun · Stand on the right',0,y+2.9,upper+1.2,0)
}

const ADS:[string,string,string,string][]=[
  ['#0e4c92','#ffcf33','ƏRİŞTƏ','Ən dadlı yeməklər — hər gün'],
  ['#c8102e','#ffffff','BAKCELL','Hər yerdə sürətli internet'],
  ['#0f6b3d','#f7e7b0','QƏBƏLƏ','Dağlarda istirahət · bilet 25 ₼'],
  ['#242424','#e9c46a','BAKU JAZZ','Festival · oktyabr'],
  ['#5b2a86','#ffffff','KİTAB','Növbəti stansiyaya qədər bir səhifə'],
]
function advert(i:number) {
  const [bg,fg,head,line]=ADS[i%ADS.length]
  return label(960,500,c=>{
    const g=c.createLinearGradient(0,0,960,500)
    g.addColorStop(0,bg); g.addColorStop(1,'#000000')
    c.fillStyle=bg; c.fillRect(0,0,960,500)
    c.globalAlpha=.35; c.fillStyle=g; c.fillRect(0,0,960,500); c.globalAlpha=1
    c.fillStyle=fg; c.textAlign='left'; c.textBaseline='alphabetic'
    c.font='800 120px Arial, sans-serif'; c.fillText(head,60,220,840)
    c.font='500 46px Arial, sans-serif'; c.fillText(line,60,310,840)
    c.fillRect(60,360,180,10)
  },1.1)
}

function sign(root:T.Group,text:string,x:number,y:number,z:number,ry:number) {
  const m=label(2048,256,c=>{
    c.fillStyle='#0f3f8c'; c.fillRect(0,0,2048,256)
    c.fillStyle='#fff'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 110px Arial, sans-serif'
    c.fillText(text,1024,134,1960)
  },.9)
  // Slim dark case with the text on both faces, so seen from behind or from
  // above it reads as a sign, not a bare plank.
  const g=new T.Group(); g.position.set(x,y,z); g.rotation.y=ry; root.add(g)
  box(g,paint(0x23262a,.4,.5),0,0,0,4.46,.6,.04)
  for (const f of [1,-1]) {
    const p=new T.Mesh(new T.PlaneGeometry(4.4,.55),m)
    p.position.z=f*.021; if(f<0)p.rotation.y=Math.PI
    g.add(p)
  }
}

function boardCanvas(draw:(c:CanvasRenderingContext2D)=>void) {
  return label(1440,880,c=>{
    c.fillStyle='#f6f2ea'; c.fillRect(0,0,1440,880)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,1440,26)
    c.fillStyle='#1d2230'; c.textAlign='left'; c.textBaseline='alphabetic'
    draw(c)
  },.35)
}
function paragraph(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,lead=1.35) {
  c.font=`400 ${size}px Georgia, serif`
  let line='', yy=y
  for (const w of text.split(' ')) {
    if (c.measureText(line+w).width>width && line) { c.fillText(line,x,yy); line=''; yy+=size*lead }
    line+=w+' '
  }
  c.fillText(line,x,yy)
}
function metroBoard() {
  return boardCanvas(c=>{
    c.font='700 84px Georgia, serif'; c.fillText('Bakı Metropoliteni',80,150)
    c.font='italic 52px Georgia, serif'; c.fillStyle='#5a5f6b'; c.fillText('The Baku Metro',80,220)
    c.fillStyle='#1d2230'
    paragraph(c,'Opened on 6 November 1967. Three lines run under Baku: the Red, Green and Purple lines. '+
      'Many stations are decorated with marble, mosaics and motifs of Azerbaijani art.',80,320,1280,44)
    LINES_KEY.forEach(([color,name],i)=>{
      c.fillStyle=color; c.fillRect(80+i*430,690,380,90)
      c.fillStyle='#fff'; c.font='700 44px Arial'; c.fillText(name,110+i*430,750)
    })
  })
}
const LINES_KEY:[string,string][]=[['#d4202a','Qırmızı · Red'],['#1f9a48','Yaşıl · Green'],['#8a2d9c','Bənövşəyi · Purple']]
const NIZAMI_BOARD:[string,string,string]=['Nizami Gəncəvi','Opened 31 December 1976',
  'Architect Mikayil Useynov. Smalt mosaics by Mikayil Abdullayev: eighteen panels from the Khamsa '+
  'of Nizami Ganjavi (c. 1141–1209), the great poet of Ganja, and his portrait at the end of the hall. '+
  'The chandeliers are stylised muqarnas. Restored in 2017.']
function stationBoard([name,opened,text]=NIZAMI_BOARD) {
  return boardCanvas(c=>{
    c.font='700 84px Georgia, serif'; c.fillText(name,80,150)
    c.font='italic 50px Georgia, serif'; c.fillStyle='#5a5f6b'; c.fillText(opened,80,220)
    c.fillStyle='#1d2230'
    paragraph(c,text,80,320,1280,44)
  })
}

// ---------------------------------------------------------------- pylons and passages

export function pylons(root:T.Group, f:Finishes, grille:T.Material) {
  const depth=hall.pylon-hall.half, mid=(hall.pylon+hall.half)/2
  for (const s of [-1,1]) {
    for (const z of passageCentres) {
      // Ashlar passage walls, a stone soffit and a granite floor.
      for (const e of [-1,1]) {
        const zz=z+e*arcade.passage/2
        panel(root,f.pylonMarble,s*mid,1.125,zz,depth,2.25,e<0?0:Math.PI,1.6)
        const lat=new T.Mesh(new T.PlaneGeometry(depth-.5,1.95),grille)
        lat.position.set(s*mid,1.1,zz-e*.06)
        lat.rotation.y=e<0?0:Math.PI
        root.add(lat)
        box(root,darkBronze,s*mid,.06,zz-e*.05,depth-.4,.1,.06)
      }
      const arc=archOutline(arcade.passage,2.25,3.55,14).slice(1,-1)
      const soffit=new T.Mesh(sweep(arc.map(p=>new T.Vector2(p.x,p.y)),-depth/2,depth/2,1.6,true),f.pylonMarble)
      soffit.rotation.y=Math.PI/2
      soffit.position.set(s*mid,0,z)
      root.add(soffit)
      floorPlane(root,f.passageFloor,s>0?hall.half:-hall.pylon,s>0?hall.pylon:-hall.half,z-arcade.passage/2,z+arcade.passage/2,0,2)
      box(root,inlay,s*mid,.0015,z,depth-.5,.003,.18)
    }
    for (const z of pylonCentres) block(s*mid,z,depth,arcade.pylon,4)
    // Solid wall between the end of the arcade and the end walls.
    const tail=hall.platformEnd+arcadeStart
    for (const e of [-1,1]) block(s*mid,e*(hall.platformEnd-tail/2),depth,tail,4)
    // Track-side face of the pylons: ashlar with framed arches and seat niches.
    const holes=passageCentres.map(z=>[z,arcade.passage,2.25,3.55])
    onWall(root,archedWall(-hall.platformEnd,hall.platformEnd,hall.sideSpring,holes,1.6),f.pylonMarble,s*hall.pylon,s)
    for (const z of passageCentres) {
      const frame=onWall(root,archFrame(arcade.passage,2.25,3.55,.26,.06),f.marble,s*(hall.pylon+.005),s)
      frame.position.z=z
    }
    // Staff seats only at the service end, by the doors behind the portrait.
    pylonCentres.forEach((z,i)=>seats(root,s,z,i===0))
    // Black band at head height along the pylons.
    box(root,soot,s*(hall.pylon+.01),.05,0,.03,.1,2*hall.platformEnd)
  }
}

let serviceMaterial:T.Material|null=null
export function servicePlate() {
  return serviceMaterial??=label(620,220,c=>{
    c.fillStyle='#f1efe8'; c.fillRect(0,0,620,220)
    c.fillStyle='#c4122f'; c.fillRect(0,0,620,18)
    c.fillStyle='#1d2230'; c.textAlign='center'; c.textBaseline='middle'
    c.font='800 52px Arial, sans-serif'; c.fillText('Xidməti otaq',310,84,580)
    c.font='italic 34px Arial, sans-serif'; c.fillStyle='#5a5f6b'; c.fillText('Staff only',310,160)
  })
}
let noEntryMaterial:T.Material|null=null
export function noEntry() {
  return noEntryMaterial??=label(720,260,c=>{
    for (let i=-4;i<20;i++){c.fillStyle=i%2?'#111':'#f2c200';c.beginPath();c.moveTo(i*40,0);c.lineTo(i*40+40,0);c.lineTo(i*40+40-260,260);c.lineTo(i*40-260,260);c.fill()}
    c.fillStyle='#fff'; c.fillRect(40,40,640,180)
    c.fillStyle='#c4122f'; c.textAlign='center'; c.textBaseline='middle'
    c.font='800 60px Arial, sans-serif'; c.fillText('KEÇİD QADAĞANDIR',360,105,600)
    c.fillStyle='#1d2230'; c.font='600 34px Arial, sans-serif'; c.fillText('Yalnız metro işçiləri · Staff only',360,175,600)
  })
}
let staffMaterial:T.Material|null=null
function staffPlate() {
  return staffMaterial??=label(720,160,c=>{
    c.fillStyle='#f1efe8'; c.fillRect(0,0,720,160)
    c.fillStyle='#1e9b4b'; c.fillRect(0,0,720,16)
    c.fillStyle='#1d2230'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 46px Arial, sans-serif'; c.fillText('Metropoliten işçiləri üçün',360,70,680)
    c.font='italic 32px Arial, sans-serif'; c.fillStyle='#5a5f6b'; c.fillText('Metro staff only',360,124)
  })
}
function seats(root:T.Group, s:number, z:number, staff=false) {
  // Three fold-down seats on a grey frame against the pylon, as at Nizami
  // since the 2017 restoration.
  const grey=paint(0x8f959b,.38,.55)
  const x=s*(hall.pylon+.3)
  box(root,steel,s*(hall.pylon+.03),.48,z,.05,.16,1.75)
  for (let i=0;i<3;i++) {
    const zz=z+(i-1)*.56
    slab(root,grey,x,.47,zz,.4,.05,.5,.02)
    slab(root,grey,s*(hall.pylon+.08),.8,zz,.06,.6,.5,.03)
    slab(root,grey,s*(hall.pylon+.08),.47,zz,.04,.25,.48,.01)
  }
  for (const e of [-.84,.84]) {
    rod(root,steel,x,0,z+e,x,.47,z+e,.03,8)
    box(root,steel,x,.012,z+e,.16,.024,.12)
  }
  if (staff) {
    const plate=new T.Mesh(new T.PlaneGeometry(.9,.2),staffPlate())
    plate.position.set(s*(hall.pylon+.012),1.26,z)
    plate.rotation.y=s>0?Math.PI/2:-Math.PI/2
    root.add(plate)
  }
  block(x,z,.5,1.75,.5)
}

// ---------------------------------------------------------------- side halls

export function sideHalls(
  root:T.Group,
  f:Finishes,
  nameMat:T.Material,
  posters:T.Material[],
  opts:{vault?:'ribbed'|'smooth'|'flat', lamp?:boolean, wallTop?:number, here?:string}={}
) {
  const L=hall.platformEnd
  const vaultStyle=opts.vault??'ribbed'
  const showLamp=opts.lamp??true
  const wallTop=opts.wallTop??hall.sideSpring
  const here=opts.here??'Nizami'
  for (const s of [-1,1]) {
    floorPlane(root,f.sideFloor,s>0?hall.pylon:-hall.edge+.5,s>0?hall.edge-.5:-hall.pylon,-L,L,0,2.2)
    floorPlane(root,f.edgeStone,s>0?hall.edge-.5:-hall.edge,s>0?hall.edge:-hall.edge+.5,-L,L,.001,1.2)
    box(root,soot,s*(hall.edge-.52),.0015,0,.04,.003,2*L)
    // Platform edge and the void below it.
    box(root,paint(0x3d3b39,.9,0),s*(hall.edge-.05),hall.bed/2,0,.1,-hall.bed,2*L)
    box(root,iron,s*(hall.edge+.04),-.06,0,.08,.12,2*L)
    if (vaultStyle!=='flat') {
      const prof:T.Vector2[]=[]
      const n=vaultStyle==='ribbed'?256:64
      for (let i=0;i<=n;i++) {
        const inset=vaultStyle==='ribbed'?.035*(1-Math.cos(i/n*32*Math.PI*2)):0
        const p=sideVaultPoint(i/n,s,inset)
        prof.push(new T.Vector2(p.x,p.y))
      }
      if (s<0) prof.reverse()
      root.add(new T.Mesh(sweep(prof,-L,L,1.5,true),vaultStyle==='ribbed'?f.ribs:f.vault))
    }
    if (showLamp) {
      const lamp=sideVaultPoint(.28,s,.12)
      box(root,tube,lamp.x,lamp.y,0,.3,.06,2*L-1)
      box(root,steel,lamp.x,lamp.y+.04,0,.24,.05,2*L-1)
    }
    // Track wall: dark plinth, beige marble, cornice.
    const wallX=s*hall.wall
    panel(root,f.plinthStone,wallX,(hall.bed+.3)/2,0,2*L,.3-hall.bed,-s*Math.PI/2,1.2)
    panel(root,f.trackMarble,wallX,(.3+3.25)/2,0,2*L,2.95,-s*Math.PI/2,1.6)
    panel(root,f.plaster,wallX,(3.25+wallTop)/2,0,2*L,wallTop-3.25,-s*Math.PI/2,1.6)
    box(root,f.marble,wallX-s*.04,3.28,0,.1,.1,2*L)
    for (const z of [-22,22]) {
      const name=new T.Mesh(new T.PlaneGeometry(6.2,.62),nameMat)
      name.position.set(wallX-s*.02,2.05,z)
      name.rotation.y=-s*Math.PI/2
      root.add(name)
      networkMap(root,wallX,s,z,1.52,here)
    }
    for (const [i,z] of [-38,-8,8,38].entries()) {
      const p=posters[(i+(s>0?1:0))%posters.length]
      box(root,steel,wallX-s*.02,1.75,z,.04,1.32,2.42)
      const sheet=new T.Mesh(new T.PlaneGeometry(2.3,1.2),p)
      sheet.position.set(wallX-s*.045,1.75,z)
      sheet.rotation.y=-s*Math.PI/2
      root.add(sheet)
    }
  }
}

export function track(root:T.Group, f:Finishes) {
  const L=hall.platformEnd+hall.tunnel
  for (const s of [-1,1]) {
    const x=s*hall.track
    floorPlane(root,f.bed,s>0?hall.edge:-hall.wall,s>0?hall.wall:-hall.edge,-L,L,hall.bed,2.5)
    box(root,soot,x,hall.bed+.002,0,.5,.004,2*L)
    const sleepers=new T.Group()
    for (let z=-L+.4;z<L;z+=.75) box(sleepers,sleeperTone,x,hall.bed+.12,z,2.3,.16,.24)
    root.add(sleepers)
    for (const e of [-.76,.76]) {
      box(root,steel,x+e,hall.rail-.075,0,.075,.15,2*L)
      box(root,iron,x+e,hall.bed+.22,0,.16,.04,2*L)
    }
    // Contact rail on the wall side under its timber cover.
    const cx=x+s*1.45
    box(root,iron,cx,hall.rail-.05,0,.09,.12,2*L)
    box(root,coverBoard,cx,hall.rail+.12,0,.36,.03,2*L)
    for (let z=-L;z<L;z+=5) box(root,iron,cx+s*.05,hall.rail-.05,z,.06,.36,.08)
  }
}

// Running tunnels beyond each portal: horseshoe-arch bore flush with the
// platform edge (zero overlap behind the staff gate), dark steel portal
// collar, cast-iron lining rings (tyubinq), cable trays and hooded signal.
export function tunnels(root:T.Group, f:Finishes, flatTop?:number) {
  const xIn=hall.edge, xOut=hall.wall-.08 // 9.30 .. 12.82 (strictly clears platform & train)
  const cx=(xIn+xOut)/2, rx=(xOut-xIn)/2   // 11.06, 1.76
  const ySpring=2.95, ry=.72               // arch crown = 3.67 (clears 2.90 train roof & clock at 4.08)
  const ribMat=paint(0x232528,.75,.45)
  const collarMat=paint(0x1b1d20,.55,.35)
  const tunnelProfile=(sign:number, inset=0)=>{
    const pts:T.Vector2[]=[]
    const xL=cx-rx+inset, xR=cx+rx-inset
    pts.push(new T.Vector2(sign*xL,hall.bed-.05))
    pts.push(new T.Vector2(sign*xL,ySpring))
    for (let i=1;i<20;i++) {
      const a=Math.PI-Math.PI*i/20
      pts.push(new T.Vector2(sign*(cx+(rx-inset)*Math.cos(a)),ySpring+(ry-inset)*Math.sin(a)))
    }
    pts.push(new T.Vector2(sign*xR,ySpring))
    pts.push(new T.Vector2(sign*xR,hall.bed-.05))
    return pts
  }
  for (const s of [-1,1]) for (const e of [-1,1]) {
    const prof=tunnelProfile(s)
    if (s>0) prof.reverse()
    const z0=e*hall.platformEnd, z1=e*(hall.platformEnd+hall.tunnel)
    root.add(new T.Mesh(sweep(prof,Math.min(z0,z1),Math.max(z0,z1),2.4,false),f.tunnelLining))
    // Cast-iron segmented lining rings (tyubinq halqaları) for real tunnel depth.
    const ribProf=tunnelProfile(s,.06)
    if (s>0) ribProf.reverse()
    for (let d=1.5;d<hall.tunnel;d+=(d<55?2.2:5)) {
      const rz=z0+e*d
      root.add(new T.Mesh(sweep(ribProf,rz-.12,rz+.12,1.2,false),ribMat))
    }
    // Service lamps along the outer tunnel wall.
    for (let k=1;k<hall.tunnel/22;k++) {
      const z=z0+e*k*22
      ball(root,tunnelLamp,s*(xOut-.16),2.45,z,.06,.06,.12)
    }
    // Dark closing bulkhead at the far end of the modelled tunnel.
    const cap=new T.Mesh(new T.PlaneGeometry(rx*2+.4,ySpring+ry-hall.bed+.4),soot)
    cap.position.set(s*cx,(ySpring+ry+hall.bed)/2,z1)
    cap.rotation.y=e>0?Math.PI:0
    root.add(cap)
    // Cable trays along the outer tunnel wall.
    for (const y of [1.75,1.95,2.15]) box(root,rubber,s*(xOut-.1),y,(z0+z1)/2,.06,.05,hall.tunnel)
    // Portal wall with horseshoe tunnel mouth (strictly outside x = hall.edge).
    const m=s*(e>0?-1:1)
    const pts=flatTop!==undefined
      ? [new T.Vector2(hall.pylon,hall.bed-.06),new T.Vector2(hall.wall,hall.bed-.06),new T.Vector2(hall.wall,flatTop),new T.Vector2(hall.pylon,flatTop)]
      : (()=>{
          const arr=[new T.Vector2(hall.pylon,hall.bed-.06),new T.Vector2(hall.wall,hall.bed-.06),new T.Vector2(hall.wall,hall.sideSpring)]
          for (let i=1;i<20;i++) arr.push(sideVaultPoint(1-i/20,1))
          arr.push(new T.Vector2(hall.pylon,hall.sideSpring))
          return arr
        })()
    const hole=tunnelProfile(1)
    const shape=new T.Shape(pts.map(p=>new T.Vector2(p.x*m,p.y)))
    shape.holes=[new T.Path(hole.map(p=>new T.Vector2(p.x*m,p.y)))]
    const geo=metreUVs(new T.ShapeGeometry(shape,4),1.6)
    const wall=new T.Mesh(geo,f.trackMarble)
    wall.position.z=e*hall.platformEnd
    if (e>0) wall.rotation.y=Math.PI
    root.add(wall)
    // Heavy dark steel/concrete portal collar framing the tunnel mouth.
    const collarProf=tunnelProfile(s,.02)
    if (s>0) collarProf.reverse()
    root.add(new T.Mesh(sweep(collarProf,e*hall.platformEnd-.22,e*hall.platformEnd+.22,1.2,false),collarMat))
    // Interval clock housing centered cleanly above the horseshoe arch.
    const face=e*(hall.platformEnd-.04)
    box(root,iron,s*cx,4.08,face-e*.04,2.78,.44,.18)
    // Hooded railway signal head mounted cleanly inside the outer tunnel wall.
    const sig=s*(xOut-.28), sz=face+e*1.4
    box(root,iron,sig,1.45,sz,.14,.74,.32)
    box(root,collarMat,sig-s*.08,1.62,sz-e*.12,.14,.1,.22)
    box(root,collarMat,sig-s*.08,1.35,sz-e*.12,.14,.1,.22)
    ball(root,e<0?signalRed:signalGreen,sig-s*.08,1.6,sz-e*.04,.03,.075,.075)
    ball(root,soot,sig-s*.08,1.32,sz-e*.04,.03,.075,.075)
  }
}

// ---------------------------------------------------------------- printed signs

export function stationNameplate(title:string) {
  const m = label(2048,200,c=>{
    c.clearRect(0,0,2048,200)
    c.textAlign='center'; c.textBaseline='middle'
    c.font='500 150px Georgia, "Times New Roman", serif'
    const g=c.createLinearGradient(0,30,0,170)
    g.addColorStop(0,'#f4d48a'); g.addColorStop(.5,'#b98a3e'); g.addColorStop(1,'#e8c474')
    c.fillStyle=g
    c.letterSpacing='18px'
    c.fillText(title,1024,108,1960)
  })
  m.alphaTest=.5
  m.metalness=.7
  m.roughness=.35
  return m
}

function nameplate() {
  return stationNameplate('NİZAMİ GƏNCƏVİ')
}

// Network map mounted on the track wall as separate enamel plates, laid out
// as at the station: the red line along the top ending at Nizami, transfers
// marked "KEÇİD" down to Bakmil and to Cəfər Cabbarlı / Xətai / Sahil.
type Plate = { name:string, u:number, v:number, color:string, kind?:'plate'|'arrow'|'transfer' }
const RED='#d4202a', GREEN='#1f9a48', HERE='#7a1640', BLUE='#1d3f9e'
function networkPlates(here='Nizami'):Plate[] {
  const top=['Həzi Aslanov','Əhmədli','Xalqlar dostluğu','Neftçilər','Qara Qarayev','Koroğlu','Ulduz','Nəriman Nərimanov','Gənclik','28 May','Nizami','Elmlər Akademiyası','İnşaatçılar','20 Yanvar','Memar Əcəmi','Nəsimi','Azadlıq prospekti','Dərnəgül']
  const step=.36, u0=-((top.length-1)*step)/2
  const plates:Plate[]=top.map((name,i)=>({name,u:u0+i*step,v:0,color:name===here?HERE:(i>=10?GREEN:RED)}))
  for (let i=0;i<top.length-1;i++) plates.push({name:'',u:u0+i*step+step/2,v:0,color:BLUE,kind:'arrow'})
  const nar=u0+7*step, may=u0+9*step
  plates.push({name:'Keçid',u:nar,v:-.24,color:BLUE,kind:'transfer'},{name:'Bakmil',u:nar,v:-.48,color:RED})
  plates.push({name:'Keçid',u:may,v:-.24,color:BLUE,kind:'transfer'})
  plates.push({name:'Xətai',u:may-step,v:-.48,color:GREEN},{name:'Cəfər Cabbarlı',u:may,v:-.48,color:GREEN},
              {name:'Sahil',u:may+step,v:-.48,color:'Sahil'===here?HERE:RED},{name:'İçərişəhər',u:may+2*step,v:-.48,color:'İçərişəhər'===here?HERE:RED})
  plates.push({name:'',u:may-step/2,v:-.48,color:BLUE,kind:'arrow'},{name:'',u:may+1.5*step,v:-.48,color:BLUE,kind:'arrow'})
  return plates
}
const plateCache=new Map<string,T.Material>()
export function clearStationLabelCaches() {
  plateCache.clear()
  serviceMaterial=null
  noEntryMaterial=null
  staffMaterial=null
}
function plateFace(p:Plate) {
  const key=p.color+p.name+(p.kind??'')
  if (plateCache.has(key)) return plateCache.get(key)!
  const arrow=p.kind==='arrow', transfer=p.kind==='transfer'
  const W=arrow?64:384, H=arrow?160:176
  const m=label(W,H,c=>{
    const g=c.createLinearGradient(0,0,0,H)
    g.addColorStop(0,p.color); g.addColorStop(1,p.color+'cc')
    c.fillStyle=p.color; c.fillRect(0,0,W,H)
    c.fillStyle=g; c.fillRect(0,0,W,H)
    c.strokeStyle='rgba(255,255,255,.35)'; c.lineWidth=4; c.strokeRect(5,5,W-10,H-10)
    c.fillStyle='#f4f1ea'; c.textAlign='center'; c.textBaseline='middle'
    if (arrow) {
      c.beginPath(); c.moveTo(18,H/2); c.lineTo(46,H/2-26); c.lineTo(46,H/2+26); c.closePath(); c.fill()
      return
    }
    if (transfer) {
      c.beginPath(); c.moveTo(W/2,22); c.lineTo(W/2-34,52); c.lineTo(W/2+34,52); c.closePath(); c.fill()
      c.beginPath(); c.moveTo(W/2,H-22); c.lineTo(W/2-34,H-52); c.lineTo(W/2+34,H-52); c.closePath(); c.fill()
    }
    const words=p.name.toLocaleUpperCase('az').split(' ')
    const lines=words.length>1 && p.name.length>9 ? [words.slice(0,Math.ceil(words.length/2)).join(' '),words.slice(Math.ceil(words.length/2)).join(' ')] : [words.join(' ')]
    const size=lines.length>1?54:62
    c.font=`600 ${size}px Georgia, "Times New Roman", serif`
    lines.forEach((l,i)=>c.fillText(l,W/2,H/2+(i-(lines.length-1)/2)*size*1.05+3,W-36))
    // Fixing screws in the corners.
    if (!transfer) for (const [x,y] of [[16,16],[W-16,16],[16,H-16],[W-16,H-16]]) {
      c.fillStyle='#c9c4b8'; c.beginPath(); c.arc(x,y,6,0,tau); c.fill()
    }
  })
  m.roughness=.25
  plateCache.set(key,m)
  return m
}
function networkMap(root:T.Group, wallX:number, s:number, z:number, y:number, here='Nizami') {
  // Plates read left to right as seen from the platform.
  const dir=s>0?1:-1
  for (const p of networkPlates(here)) {
    const arrow=p.kind==='arrow', transfer=p.kind==='transfer'
    const w=arrow?.045:transfer?.26:.35, h=arrow?.12:transfer?.19:.19
    const zz=z+dir*p.u
    box(root,paint(0x2a2a2a,.5,.3),wallX-s*.006,y+p.v,zz,.012,h,w)
    const face=new T.Mesh(new T.PlaneGeometry(w,h),plateFace(p))
    face.position.set(wallX-s*.0125,y+p.v,zz)
    face.rotation.y=-s*Math.PI/2
    root.add(face)
  }
}

export function poster(kind:number) {
  return label(1024,536,c=>{
    const bg=['#1f4fae','#f2efe6','#0d6b57'][kind]
    c.fillStyle=bg; c.fillRect(0,0,1024,536)
    c.textAlign='left'; c.textBaseline='alphabetic'
    if (kind===0) {
      c.fillStyle='#e8f0ff'; c.font='700 70px "DejaVu Sans Mono", monospace'
      c.fillText('Növbəti stansiyaya',70,150)
      c.fillText('qədər bir kitab',70,240)
      c.fillText('oxuyun.',70,330)
      c.font='600 34px Arial'; c.fillText('Bakı Kitab Həftəsi · dekabr',70,470)
    } else if (kind===1) {
      c.fillStyle='#b2261e'; c.fillRect(0,0,1024,90)
      c.fillStyle='#fff'; c.font='800 52px Arial'; c.fillText('DİQQƏT!',60,64)
      c.fillStyle='#222'; c.font='700 50px Arial'
      c.fillText('Platformanın kənarına',60,200)
      c.fillText('yaxınlaşmayın.',60,270)
      c.font='500 36px Arial'; c.fillStyle='#444'
      c.fillText('Qatar tam dayanandan sonra minin.',60,380)
    } else {
      c.fillStyle='#f6c945'; c.font='800 88px Arial'; c.fillText('XƏZƏR',70,180)
      c.fillStyle='#fff'; c.font='600 46px Arial'; c.fillText('Bulvarda gəzinti — hər axşam',70,270)
      for (let i=0;i<9;i++) { c.fillStyle=`rgba(255,255,255,${.08+i*.03})`; c.fillRect(70+i*95,360,80,110-i*8) }
    }
  })
}

// Procedural stand-in for the portrait, kept for reference.
export function nizamiPortrait() {
  const W=620, H=900
  const rand=random(1141)
  const src=stationCanvas(); src.width=W; src.height=H
  const c=src.getContext('2d')!
  const g=c.createLinearGradient(0,0,0,H)
  g.addColorStop(0,'#efe1c7'); g.addColorStop(1,'#d9c09a')
  c.fillStyle=g; c.fillRect(0,0,W,H)
  for (let i=0;i<10;i++) {
    c.strokeStyle=['#e8cfa6','#d7b98e','#efdcc0','#cdb08a'][i%4]
    c.lineWidth=30+rand()*40
    c.beginPath(); c.moveTo(0,rand()*H); c.bezierCurveTo(W*.3,rand()*H,W*.6,rand()*H,W,rand()*H); c.stroke()
  }
  // Standing poet in a long robe and turban, holding a book.
  c.fillStyle='#c79c5f'
  c.beginPath(); c.moveTo(W*.3,H*.95); c.quadraticCurveTo(W*.32,H*.45,W*.5,H*.3); c.quadraticCurveTo(W*.68,H*.45,W*.7,H*.95); c.closePath(); c.fill()
  c.fillStyle='#8f6a3e'
  c.beginPath(); c.moveTo(W*.42,H*.95); c.quadraticCurveTo(W*.45,H*.5,W*.5,H*.33); c.quadraticCurveTo(W*.55,H*.5,W*.58,H*.95); c.closePath(); c.fill()
  c.fillStyle='#b98a62'; c.beginPath(); c.ellipse(W*.5,H*.24,W*.07,H*.055,0,0,tau); c.fill()
  c.fillStyle='#f2ead8'; c.beginPath(); c.ellipse(W*.5,H*.19,W*.1,H*.045,0,0,tau); c.fill()
  c.fillStyle='#5b4632'; c.beginPath(); c.moveTo(W*.45,H*.26); c.quadraticCurveTo(W*.5,H*.36,W*.55,H*.26); c.fill()
  c.fillStyle='#6e2b22'; c.fillRect(W*.56,H*.46,W*.1,H*.07)
  const out=stationCanvas(); out.width=W; out.height=H
  const o=out.getContext('2d')!
  o.fillStyle='#bfae90'; o.fillRect(0,0,W,H)
  const px=c.getImageData(0,0,W,H).data, t=8
  for (let y=0;y<H;y+=t) for (let x=0;x<W;x+=t) {
    const i=(Math.min(H-1,y+4)*W+Math.min(W-1,x+4))*4, k=.88+rand()*.22
    o.fillStyle=`rgb(${px[i]*k|0},${px[i+1]*k|0},${px[i+2]*k|0})`
    o.fillRect(x+.8+(rand()-.5),y+.8+(rand()-.5),t-1.6,t-1.6)
  }
  const map=new T.CanvasTexture(out)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return new T.MeshStandardMaterial({map,roughness:.45})
}

// Where the live interval clocks (clock.ts) hang above the four tunnel mouths.
export function clockMounts() {
  const cx=(hall.edge+(hall.wall-.08))/2
  const mounts:{x:number,y:number,z:number,ry:number,track:number}[]=[]
  for (const s of [-1,1]) for (const e of [-1,1])
    mounts.push({x:s*cx,y:4.08,z:e*(hall.platformEnd-.04)-e*.135,ry:e>0?Math.PI:0,track:s})
  return mounts
}

// Static interval clock face, kept for reference.
export function intervalClock() {
  return label(1024,200,c=>{
    c.fillStyle='#0c0c0c'; c.fillRect(0,0,1024,200)
    c.fillStyle='#1a1a1a'; c.fillRect(508,24,8,152)
    c.textAlign='center'; c.textBaseline='middle'
    c.font='700 118px "DejaVu Sans Mono", "Courier New", monospace'
    c.fillStyle='#ff3b22'; c.fillText('17:24',262,104)
    c.fillStyle='#ff6a3a'; c.fillText('01:52',768,104)
  },2.2)
}

// Red emergency call column ("Həyəcan") as seen on the platform.
export function sosColumn(root:T.Group, x:number, z:number, ry:number) {
  const red=paint(0xb01e1e,.45,.15)
  const face=label(256,1024,c=>{
    c.fillStyle='#b01e1e'; c.fillRect(0,0,256,1024)
    c.fillStyle='#fff'; c.fillRect(20,30,216,120)
    c.fillStyle='#b01e1e'; c.font='900 86px Arial'; c.textAlign='center'; c.fillText('SOS',128,122)
    c.fillStyle='#fff'; c.font='800 64px Arial'
    'HƏYƏCAN'.split('').forEach((ch,i)=>c.fillText(ch,128,240+i*92))
  },.2)
  const g=new T.Group(); g.position.set(x,0,z); g.rotation.y=ry; root.add(g)
  box(g,red,0,.9,0,.36,1.8,.2)
  const p=new T.Mesh(new T.PlaneGeometry(.34,1.74),face); p.position.set(0,.9,.101); g.add(p)
  block(x,z,.5,.5,2)
}

// Bullet CCTV camera hung from a ceiling plate: round mount, short drop
// pole, ball joint, rounded housing under a sun hood, glass lens with an
// IR ring and a small status LED. Looks down the platform (-z), turned a
// little towards the track on side s.
const camWhite=paint(0xe9e9e6,.38,.15)
const camGrey=paint(0x6f7378,.4,.6)
const camGlass=new T.MeshStandardMaterial({color:0x0b0d10,roughness:.08,metalness:.3})
const camIr=paint(0x2a1418,.3,.2)
const camLed=new T.MeshStandardMaterial({color:0x300000,emissive:0xff2a1e,emissiveIntensity:2})
export function cctv(root:T.Group, x:number, y:number, z:number, s:number) {
  const g=new T.Group(); g.position.set(x,y,z); g.name='cctv'; root.add(g)
  const plate=new T.Mesh(new T.CylinderGeometry(.075,.08,.025,24),camWhite); plate.position.y=.2; g.add(plate)
  const pole=new T.Mesh(new T.CylinderGeometry(.018,.018,1,12).translate(0,.5,0),camWhite)
  pole.position.y=.07; pole.scale.y=.12; g.add(pole)
  g.userData={plate,pole}
  const joint=new T.Mesh(new T.SphereGeometry(.03,16,12),camGrey); joint.position.y=.06; g.add(joint)
  const head=new T.Group(); head.position.y=.02; head.rotation.set(-.32,-s*.35,0,'YXZ'); g.add(head)
  const body=new T.Mesh(new T.CapsuleGeometry(.048,.17,6,20).rotateX(Math.PI/2),camWhite); body.position.z=-.07; head.add(body)
  const hood=new T.Mesh(new T.CylinderGeometry(.068,.068,.27,24,1,true,-Math.PI*.42,Math.PI*.84).rotateX(Math.PI/2),camWhite)
  hood.position.set(0,.008,-.1); hood.rotation.z=Math.PI/2; hood.rotateOnAxis(new T.Vector3(0,0,1),-Math.PI/2); head.add(hood)
  const ring=new T.Mesh(new T.CylinderGeometry(.044,.044,.012,24).rotateX(Math.PI/2),camIr); ring.position.z=-.212; head.add(ring)
  const lens=new T.Mesh(new T.CircleGeometry(.024,24),camGlass); lens.position.z=-.2185; lens.rotation.y=Math.PI; head.add(lens)
  const led=new T.Mesh(new T.SphereGeometry(.0045,8,6),camLed); led.position.set(.03,-.02,-.215); head.add(led)
  const tail=new T.Mesh(new T.CylinderGeometry(.008,.008,.08,8).rotateX(Math.PI/2),camGrey); tail.position.set(0,-.02,.09); head.add(tail)
}

// Hang every camera from whatever is above it: a ray straight up finds the
// ceiling, the plate goes there and the drop pole stretches to meet it.
export function mountCctv(root:T.Group) {
  root.updateMatrixWorld(true)
  const cams:T.Object3D[]=[], solids:T.Object3D[]=[]
  root.traverse(o=>{ if(o.name==='cctv')cams.push(o) })
  const inCam=(o:T.Object3D)=>{ for(let p:T.Object3D|null=o;p;p=p.parent) if(p.name==='cctv')return true; return false }
  root.traverse(o=>{ if((o as T.Mesh).isMesh && !inCam(o))solids.push(o) })
  const ray=new T.Raycaster(), up=new T.Vector3(0,1,0), from=new T.Vector3()
  for (const c of cams) {
    c.getWorldPosition(from); from.y+=.1
    ray.set(from,up); ray.far=8
    const hit=ray.intersectObjects(solids,false)[0]
    if(!hit)continue
    // Under a high vault keep the drop short: raise the whole camera.
    const lift=Math.max(0,hit.distance-.9)
    c.position.y+=lift
    const top=hit.distance-lift+.1-.012
    c.userData.plate.position.y=top
    c.userData.pole.scale.y=top-.07
  }
}

// ---------------------------------------------------------------- entry point

// Photographs of the station's Khamsa panels and Nizami's portrait
// (mirmetro.net), cropped to the mosaic inside each marble frame.
const PANELS:[string,string][] = [
  ['51','Leylinin qəbri üstündə'],['52','Daranın ölümü'],['53','Leyli və Məcnun'],['54','Nüşabə və İsgəndər'],
  ['55','Məcnun və atası'],['56','Yeddi alim'],['57','Fərhad və Şirin'],['58','İsgəndər və çoban'],
  ['59','Nəqqaş Mani'],['60','Xosrov və Şirin'],['61','Fitnə'],['62','Sultan Səncər və qarı'],['75','Fərhad Bisütunda'],
]
// Resolve photographs on the page, alongside the shared PBR textures.
export async function stationPhoto(url:string){
  if(typeof document!=='undefined')return new T.TextureLoader().loadAsync(url)
  const map=new T.Texture()
  map.userData.url=url
  return map
}

export async function photo(name:string, roughness=.42) {
  const map=await stationPhoto(import.meta.env.BASE_URL+'mosaics/'+name+'.jpg')
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return new T.MeshStandardMaterial({map,roughness,metalness:.05})
}

export function platformEndGates(g:T.Group) {
  // Staff-only gates where each platform ends at the tunnel mouth.
  for (const s of [-1,1]) for (const e of [-1,1]) {
    const z=e*(hall.platformEnd-.6), x0=s*hall.pylon, x1=s*(hall.edge-.05)
    const gate=new T.Group()
    g.add(gate)
    for (const x of [x0,(x0+x1)/2,x1]) rod(gate,paint(0x8d918f,.35,.75),x,0,z,x,1.1,z,.03,8)
    for (const y of [.5,1.05]) rod(gate,paint(0x8d918f,.35,.75),x0,y,z,x1,y,z,.025,8)
    const sgn=new T.Mesh(new T.PlaneGeometry(1.3,.47),noEntry())
    sgn.position.set((x0+x1)/2,.78,z-e*.04)
    sgn.rotation.y=e>0?Math.PI:0
    g.add(sgn)
    block((x0+x1)/2,z,Math.abs(x1-x0),.2,1.2)
  }
  sosColumn(g,hall.pylon+.45,-hall.platformEnd+6,Math.PI/2)
  sosColumn(g,-hall.pylon-.45,hall.platformEnd-6,-Math.PI/2)
  for (const s of [-1,1]) for (const z of passageCentres.filter((_,i)=>i%3===1)) cctv(g,s*(hall.pylon+.12),3.2,z+1.8,s)
}

export async function buildBaku(root:T.Group) {
  const f=materials()
  const panels=await Promise.all(PANELS.map(([id])=>photo('khamsa-'+id)))
  const mosaics=Array.from({length:18},(_,i)=>panels[i%panels.length])
  KHAMSA.splice(0,KHAMSA.length,...Array.from({length:18},(_,i)=>PANELS[i%PANELS.length][1]))
  const g=new T.Group()
  g.name='Nizami Gəncəvi'
  root.add(g)
  centralFloor(g,f)
  centralWalls(g,f,mosaics)
  centralVault(g,f)
  chandeliers(g)
  hallEnds(g,f,await photo('nizami',.5))
  pylons(g,f,lattice())
  sideHalls(g,f,nameplate(),[poster(0),poster(1),poster(2)])
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
}
