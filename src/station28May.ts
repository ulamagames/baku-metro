import * as T from 'three'
import { box, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate, sideVaultPoint,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, bandGlow, darkBronze,
} from './baku'

// 28 May, Baku Metro (opened 6 November 1967; renovated 2013-2015).
// Built to match the real station interior:
// - Warm-white/cream veined marble pylons with vertical panel joints, stepped
//   cornices, and dark granite plinths;
// - Continuous backlit geometric triangular/star-lattice ceiling panels down
//   both the central hall and the side platforms, plus concealed cove strips;
// - Dark grey polished granite floor with light-grey X-diagonal & square grid
//   inlays in the central hall and square grid inlays on the platforms;
// - Wooden slat benches on marble bases in both the central hall and platforms;
// - Silver louvered ventilation grilles above the platform-side pylon cornices;
// - Continuous white LED safety strip along each platform edge.

const darkPlinth = paint(0x232629,.35,.08)
const lightGranite = paint(0xc6c3bb,.28,.04)
const aluminium = paint(0xc2c8ce,.32,.85)
const seamDark = paint(0x7c7b76,.6,.1)
const ledEdge = paint(0xf4f8ff,.2,0,6)

function materials28May(): Finishes {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xf0eee8,.24,.55)
  const pylonMarble = concrete('marble_01',0xebe9e2,.24,.55)
  const trackMarble = concrete('marble_01',0xe6e4dd,.28,.5)
  const floor = concrete('granite_tile_03',0x3d4145,.24,.35)
  floor.envMapIntensity = .12
  const sideFloor = concrete('granite_tile_03',0x464a4e,.26,.4)
  const passageFloor = concrete('granite_tile_03',0x44484c,.26,.4)
  const edgeStone = concrete('marble_01',0xe0ded8,.32,.3)
  const plinthStone = concrete('granite_tile_03',0x25282b,.3,.35)
  const vault = paint(0xf4f4f2,.82,0)
  const ribs = paint(0xe2e0da,.35,.06,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

// Backlit geometric triangular/starburst lattice panel (matches 28 May's
// continuous ceiling light band in both central hall and side platforms).
function ceilingLatticeMat(repeatX=2, repeatY=28) {
  const mat = label(512,512,c=>{
    c.fillStyle='#f7f9fc'
    c.fillRect(0,0,512,512)
    c.strokeStyle='#4c5258'
    c.lineWidth=18
    c.strokeRect(0,0,512,512)
    for (const p of [256]) {
      c.beginPath(); c.moveTo(p,0); c.lineTo(p,512); c.stroke()
      c.beginPath(); c.moveTo(0,p); c.lineTo(512,p); c.stroke()
    }
    for (const [x0,y0] of [[0,0],[256,0],[0,256],[256,256]]) {
      c.beginPath(); c.moveTo(x0,y0); c.lineTo(x0+256,y0+256); c.stroke()
      c.beginPath(); c.moveTo(x0+256,y0); c.lineTo(x0,y0+256); c.stroke()
    }
  }, 5.5)
  const map = mat.map!
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(repeatX, repeatY)
  return mat
}

// Horizontal silver louvered ventilation grille above the platform-side pylons.
function louverGrille() {
  return label(512,256,c=>{
    c.fillStyle='#2a2e32'
    c.fillRect(0,0,512,256)
    c.strokeStyle='#b8bec4'
    c.lineWidth=8
    c.strokeRect(6,6,500,244)
    for (let y=22;y<240;y+=16) {
      c.fillStyle='#cdd3d9'
      c.fillRect(14,y,484,7)
      c.fillStyle='#5c6268'
      c.fillRect(14,y+7,484,3)
    }
  })
}

// Dark grey polished granite floor with light-grey X-diagonal & square grid.
function floor28May(root:T.Group, f:Finishes) {
  floorPlane(root,f.floor,-hall.half,hall.half,-hall.hallEnd,hall.hallEnd,0,2.4)
  const y=.0015, thin=.075, wide=.18, edge=hall.half-.72
  for (const s of [-1,1]) {
    box(root,lightGranite,s*edge,y,0,wide,.003,2*hall.hallEnd-1.4)
    box(root,lightGranite,s*(edge-.28),y,0,thin,.003,2*hall.hallEnd-1.8)
    for (const z of passageCentres) {
      const w=arcade.passage+.4
      box(root,lightGranite,s*(edge+.36),y,z-w/2,.72,.003,wide)
      box(root,lightGranite,s*(edge+.36),y,z+w/2,.72,.003,wide)
    }
  }
  const bayW = (edge-.32)*2
  const step = 3.4
  for (let z=-hall.hallEnd+1.7; z<=hall.hallEnd-1.7; z+=step) {
    box(root,lightGranite,0,y,z-step/2,bayW,.003,thin)
    const diagLen = Math.hypot(bayW,step)
    const ang = Math.atan2(bayW,step)
    box(root,lightGranite,0,y+.0003,z,thin*.85,.003,diagLen,0,ang,0)
    box(root,lightGranite,0,y+.0003,z,thin*.85,.003,diagLen,0,-ang,0)
  }
  box(root,lightGranite,0,y+.0005,0,thin,.003,2*hall.hallEnd-2)
}

function centralWalls28May(root:T.Group, f:Finishes) {
  const holes = passageCentres.map(z=>[z,arcade.passage,2.25,3.55])
  const z0=-hall.hallEnd, z1=hall.hallEnd
  for (const s of [-1,1]) {
    const facing=-s
    onWall(root,archedWall(z0,z1,hall.spring,holes,1.6),f.pylonMarble,s*hall.half,facing)
    let from=z0
    for (const z of [...passageCentres,z1+arcade.passage/2]) {
      const to=Math.min(z1,z-arcade.passage/2-.28)
      if (to>from) box(root,darkPlinth,s*(hall.half-.02),.09,(from+to)/2,.05,.18,to-from)
      from=z+arcade.passage/2+.28
    }
    for (const z of passageCentres) {
      const frame=onWall(root,archFrame(arcade.passage,2.25,3.55,.28,.06),f.marble,s*(hall.half-.005),facing)
      frame.position.z=z
    }
    for (const z of pylonCentres) {
      for (const dz of [-1.45,0,1.45]) {
        box(root,seamDark,s*(hall.half-.01),1.75,z+dz,.02,3.1,.02)
      }
      box(root,f.marble,s*(hall.half-.05),3.48,z,.1,.14,arcade.pylon+.15)
      box(root,f.marble,s*(hall.half-.09),3.62,z,.12,.14,arcade.pylon+.25)
    }
  }
}

// Curved continuous backlit star-lattice ceiling strips aligned exactly with
// the central vault ellipse and the smooth side vaults (zero clipping/gaps).
function curvedStrip(pts:T.Vector2[], z0:number, z1:number, uRepeat:number, vRepeat:number) {
  const n=pts.length, pos:number[]=[], uv:number[]=[], idx:number[]=[]
  const len=[0]
  for (let i=1;i<n;i++) len.push(len[i-1]+pts[i].distanceTo(pts[i-1]))
  const total=len[n-1]||1
  for (const [k,z] of [[0,z0],[1,z1]] as const) {
    for (let i=0;i<n;i++) {
      pos.push(pts[i].x,pts[i].y,z)
      uv.push((len[i]/total)*uRepeat, k*vRepeat)
    }
  }
  for (let i=0;i<n-1;i++) {
    const a=i, b=i+1, c=n+i, d=n+i+1
    idx.push(a,b,d,a,d,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function ceiling28May(root:T.Group) {
  const centralMat = ceilingLatticeMat(1, 1)
  centralMat.side = T.DoubleSide
  // Central vault ellipse inset by 0.035 m, spanning the central ±23° crown band.
  const cPts:T.Vector2[]=[]
  for (let i=0;i<=16;i++) {
    const a = Math.PI*(.37 + .26*i/16)
    cPts.push(new T.Vector2((hall.half-.035)*Math.cos(a), hall.spring+(hall.crown-hall.spring-.035)*Math.sin(a)))
  }
  root.add(new T.Mesh(curvedStrip(cPts,-hall.hallEnd,hall.hallEnd,2,32),centralMat))
  // Sleek aluminium edge trim rails hugging the exact vault curve.
  for (const p of [cPts[0],cPts[cPts.length-1]]) {
    box(root,aluminium,p.x,p.y-.02,0,.09,.07,2*hall.hallEnd)
  }
  // Continuous concealed cornice cove lighting along both sides of the central hall.
  for (const s of [-1,1]) {
    box(root,aluminium,s*(hall.half-.08),hall.spring+.06,0,.16,.12,2*hall.hallEnd)
    box(root,bandGlow,s*(hall.half-.12),hall.spring+.14,0,.08,.04,2*hall.hallEnd-.6)
  }

  // Smooth side vaults: curved backlit lattice strip matching the exact vault arc.
  const sideMat = ceilingLatticeMat(1, 1)
  sideMat.side = T.DoubleSide
  for (const s of [-1,1]) {
    const sPts:T.Vector2[]=[]
    for (let i=0;i<=12;i++) {
      const t = .34 + .32*i/12
      const p = sideVaultPoint(t,s,.035)
      sPts.push(new T.Vector2(p.x,p.y))
    }
    if (s<0) sPts.reverse()
    root.add(new T.Mesh(curvedStrip(sPts,-hall.platformEnd,hall.platformEnd,1,38),sideMat))
    for (const p of [sPts[0],sPts[sPts.length-1]]) {
      box(root,aluminium,p.x,p.y-.02,0,.07,.06,2*hall.platformEnd)
    }
    box(root,ledEdge,s*(hall.edge-.26),.003,0,.07,.005,2*hall.platformEnd)
    for (let z=-hall.platformEnd+2; z<=hall.platformEnd-2; z+=2.4) {
      box(root,lightGranite,s*((hall.pylon+(hall.edge-.5))/2),.0015,z,hall.edge-.5-hall.pylon-.2,.003,.06)
    }
  }
}

function pylons28May(root:T.Group, f:Finishes) {
  const depth=hall.pylon-hall.half, mid=(hall.pylon+hall.half)/2
  const louver = louverGrille()
  for (const s of [-1,1]) {
    for (const z of passageCentres) {
      for (const e of [-1,1]) {
        const zz=z+e*arcade.passage/2
        panel(root,f.pylonMarble,s*mid,1.125,zz,depth,2.25,e<0?0:Math.PI,1.6)
        box(root,darkBronze,s*mid,.06,zz-e*.05,depth-.4,.1,.06)
      }
      const arc=archOutline(arcade.passage,2.25,3.55,14).slice(1,-1)
      const soffit=new T.Mesh(sweep(arc.map(p=>new T.Vector2(p.x,p.y)),-depth/2,depth/2,1.6,true),f.pylonMarble)
      soffit.rotation.y=Math.PI/2
      soffit.position.set(s*mid,0,z)
      root.add(soffit)
      floorPlane(root,f.passageFloor,s>0?hall.half:-hall.pylon,s>0?hall.pylon:-hall.half,z-arcade.passage/2,z+arcade.passage/2,0,2)
      box(root,lightGranite,s*mid,.0015,z,depth-.4,.003,.14)
    }
    for (const z of pylonCentres) block(s*mid,z,depth,arcade.pylon,4)
    const tail=hall.platformEnd+arcadeStart
    for (const e of [-1,1]) block(s*mid,e*(hall.platformEnd-tail/2),depth,tail,4)

    const holes=passageCentres.map(z=>[z,arcade.passage,2.25,3.55])
    onWall(root,archedWall(-hall.platformEnd,hall.platformEnd,hall.sideSpring,holes,1.6),f.pylonMarble,s*hall.pylon,s)
    for (const z of passageCentres) {
      const frame=onWall(root,archFrame(arcade.passage,2.25,3.55,.26,.06),f.marble,s*(hall.pylon+.005),s)
      frame.position.z=z
    }
    for (const z of pylonCentres) {
      const gr = new T.Mesh(new T.PlaneGeometry(2.6,1.05),louver)
      gr.position.set(s*(hall.pylon+.03),2.9,z)
      gr.rotation.y=s>0?Math.PI/2:-Math.PI/2
      root.add(gr)
    }
    box(root,darkPlinth,s*(hall.pylon+.02),.09,0,.04,.18,2*hall.platformEnd)
    for (const e of [-1,1]) box(root,f.pylonMarble,s*mid,hall.sideSpring/2,e*hall.platformEnd,depth,hall.sideSpring,.06)
  }
}

function independenceMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#1e2938')
    g.addColorStop(0.5,'#2b3748')
    g.addColorStop(1,'#18202c')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#c9a24a'; c.lineWidth=16
    c.strokeRect(36,36,952,952)
    c.lineWidth=6
    c.strokeRect(60,60,904,904)
    c.save()
    c.translate(512,440)
    c.fillStyle='#e5c16c'
    c.beginPath(); c.arc(-20,0,130,0,Math.PI*2); c.fill()
    c.fillStyle='#243040'
    c.beginPath(); c.arc(18,0,104,0,Math.PI*2); c.fill()
    c.fillStyle='#e5c16c'
    c.save(); c.translate(92,0)
    c.beginPath()
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8, r=i%2===0?52:24
      if (i===0) c.moveTo(Math.cos(a)*r,Math.sin(a)*r)
      else c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
    }
    c.closePath(); c.fill(); c.restore()
    c.restore()
    c.fillStyle='#f3dfb0'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 108px Georgia, serif'; c.fillText('28 MAY',512,720)
    c.fillStyle='#c9a24a'; c.font='600 54px Georgia, serif'; c.fillText('1918 — 1920',512,820)
    c.fillStyle='#aeb8c4'; c.font='500 32px Arial, sans-serif'; c.fillText('AZƏRBAYCAN XALQ CÜMHURİYYƏTİ',512,900)
  })
}

function hallEnds28May(root:T.Group, f:Finishes) {
  const outline = (holes:T.Vector2[][]=[])=>{
    const pts=[new T.Vector2(-hall.half,0),new T.Vector2(hall.half,0)]
    for (const p of Array.from({length:37},(_,i)=>{
      const a=Math.PI*i/36
      return new T.Vector2(hall.half*Math.cos(a),hall.spring+(hall.crown-hall.spring)*Math.sin(a))
    })) pts.push(p)
    const s=new T.Shape(pts)
    s.holes=holes.map(h=>new T.Path(h))
    return metreUVs(new T.ShapeGeometry(s,4),1.4)
  }
  const dead = new T.Mesh(outline(),f.marble)
  dead.position.z=-hall.hallEnd
  root.add(dead)
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2,4.2),independenceMural())
  panelMesh.position.set(0,2.7,-hall.hallEnd+.02)
  root.add(panelMesh)
  box(root,darkPlinth,0,.25,-hall.hallEnd+.04,3.6,.5,.08)
  for (const x of [-2.05,2.05]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.03,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.07,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.06)
    root.add(s)
  }
  block(0,-hall.hallEnd,2*hall.half,.4,2)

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

  const exitBanner = label(1024,220,c=>{
    c.fillStyle='#f4f8ff'; c.fillRect(0,0,1024,220)
    c.fillStyle='#0f7a5c'; c.fillRect(0,0,34,220)
    c.fillStyle='#1d2230'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 56px Arial, sans-serif'; c.fillText('ÇIXIŞ · Dəmir Yolu Vağzalı',72,74,920)
    c.fillStyle='#0f7a5c'; c.font='600 40px Arial, sans-serif'; c.fillText('Cəfər Cabbarlı stansiyasına keçid · Exit',72,152,920)
  }, 2.4)
  const banner = new T.Mesh(new T.PlaneGeometry(3.2,.68),exitBanner)
  banner.position.set(0,3.85,hall.hallEnd-6.5)
  banner.rotation.y=Math.PI
  root.add(banner)
  for (const dx of [-1.2,1.2]) rod(root,aluminium,dx,4.19,hall.hallEnd-6.5,dx,hall.crown-.2,hall.hallEnd-6.5,.02,6)

  const redTransfer = label(768,180,c=>{
    c.fillStyle='#191315'; c.fillRect(0,0,768,180)
    c.fillStyle='#d4202a'; c.fillRect(0,0,28,180)
    c.fillStyle='#fff4f4'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 44px Arial, sans-serif'; c.fillText('KEÇİD · Qırmızı xətt',58,64)
    c.fillStyle='#ff9ea4'; c.font='600 32px Arial, sans-serif'; c.fillText('Sahil · İçərişəhər  [E]',58,126)
  }, 1.8)
  const trFrame = new T.Mesh(new T.BoxGeometry(1.96,.56,.05),paint(0xd4202a,.32,.2))
  trFrame.position.set(2.92,2.55,-hall.hallEnd+.04); root.add(trFrame)
  const trFace = new T.Mesh(new T.PlaneGeometry(1.86,.46),redTransfer)
  trFace.position.set(2.92,2.55,-hall.hallEnd+.082); root.add(trFace)

  escalators(root,f,w)
}

export async function build28May(root:T.Group) {
  const f = materials28May()
  const g = new T.Group()
  g.name = '28 May'
  root.add(g)
  floor28May(g,f)
  centralWalls28May(g,f)
  centralVault(g,f)
  ceiling28May(g)
  hallEnds28May(g,f)
  pylons28May(g,f)
  sideHalls(g,f,stationNameplate('28 MAY'),[poster(0),poster(1),poster(2)],{vault:'smooth',lamp:false,here:'28 May'})
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
}
