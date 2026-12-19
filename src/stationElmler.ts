import * as T from 'three'
import { box, ball, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, bronze, darkBronze, bulb, cupGlow, inlay,
} from './baku'

// Elmlər Akademiyası, Baku Metro (opened 31 December 1985).
// Built from real interior photos:
// - Warm cream/travertine marble pylons with dark bronze/gold arch trims;
// - Ornate golden-bronze transverse ribs & reliefs across the central vault;
// - Tiered crystal-and-gold chandeliers down the central vault;
// - Polished dark-red/brown granite floor with cream marble border inlays.

const darkPlinth = paint(0x3a322d,.4,.06)
const goldRib = paint(0xb5893e,.36,.88)
const crystal = paint(0xfff9ee,.18,.1,7.5)

function materialsElmler(): Finishes {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xf2e6d5,.28,.55)
  const pylonMarble = concrete('marble_01',0xeadbc6,.28,.55)
  const trackMarble = concrete('marble_01',0xe8d9c4,.32,.5)
  const floor = concrete('terrazzo_tiles',0x5a3b34,.35,.35)
  floor.envMapIntensity = .1
  const sideFloor = concrete('granite_tile_03',0x6e655e,.36,.42)
  const passageFloor = concrete('granite_tile_03',0x7a7068,.36,.42)
  const edgeStone = concrete('marble_01',0xe6dccb,.36,.3)
  const plinthStone = concrete('granite_tile_03',0x3a322d,.3,.35)
  const vault = paint(0xf7f2e8,.82,0)
  const ribs = paint(0xe8dcc8,.34,.08,.05)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

function floorElmler(root:T.Group, f:Finishes) {
  floorPlane(root,f.floor,-hall.half,hall.half,-hall.hallEnd,hall.hallEnd,0,2.4)
  const y=.0015, edge=hall.half-.72
  for (const s of [-1,1]) {
    box(root,inlay,s*edge,y,0,.22,.003,2*hall.hallEnd-1.4)
    for (const z of passageCentres) {
      const w=arcade.passage+.4
      box(root,inlay,s*(edge+.36),y,z-w/2,.72,.003,.2)
      box(root,inlay,s*(edge+.36),y,z+w/2,.72,.003,.2)
    }
  }
  for (const z of passageCentres) box(root,inlay,0,y,z,2*edge,.003,.16)
}

function centralWallsElmler(root:T.Group, f:Finishes) {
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
      // Golden-bronze arch trim (visible in Elmlər Akademiyası photo).
      const trim=onWall(root,archFrame(arcade.passage+.18,2.25,3.55,.07,.075),goldRib,s*(hall.half-.012),facing)
      trim.position.z=z
    }
    for (const z of pylonCentres) {
      panel(root,f.marble,s*(hall.half-.015),1.9,z,3.0,2.2,facing<0?-Math.PI/2:Math.PI/2,1.6)
      box(root,goldRib,s*(hall.half-.03),3.1,z,.04,.07,3.2)
      box(root,darkPlinth,s*(hall.half-.03),.55,z,.04,.08,3.2)
    }
  }
}

// Ornate golden-bronze vault ribs and tiered crystal chandeliers.
function chandeliersElmler(root:T.Group) {
  for (const z of passageCentres) {
    // Transverse vault rib in golden bronze.
    const ribPts = Array.from({length:25},(_,i)=>{
      const a = Math.PI*i/24
      return new T.Vector3(hall.half*Math.cos(a), hall.spring+(hall.crown-hall.spring)*Math.sin(a)-.03, z)
    })
    for (let i=0;i<ribPts.length-1;i++) {
      const a=ribPts[i], b=ribPts[i+1]
      rod(root,goldRib,a.x,a.y,a.z,b.x,b.y,b.z,.055,6)
    }
    // Tiered crystal chandelier suspended from the vault apex.
    const y=hall.crown-.35
    rod(root,goldRib,0,hall.crown,z,0,y+.15,z,.03,8)
    for (const [r,dy] of [[.95,.12],[.68,-.04],[.4,-.18]] as const) {
      const ring = new T.Mesh(new T.CylinderGeometry(r,r*.78,.14,12,1,true),cupGlow)
      ring.position.set(0,y+dy,z)
      root.add(ring)
      const cap = new T.Mesh(new T.CylinderGeometry(r*.92,r*.65,.12,12),crystal)
      cap.position.set(0,y+dy-.02,z)
      root.add(cap)
    }
    ball(root,bulb,0,y-.26,z,.18,.12,.18)
  }
}

function pylonsElmler(root:T.Group, f:Finishes) {
  const depth=hall.pylon-hall.half, mid=(hall.pylon+hall.half)/2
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
      box(root,inlay,s*mid,.0015,z,depth-.4,.003,.14)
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
    box(root,darkPlinth,s*(hall.pylon+.02),.09,0,.04,.18,2*hall.platformEnd)
    for (const e of [-1,1]) box(root,f.pylonMarble,s*mid,hall.sideSpring/2,e*hall.platformEnd,depth,hall.sideSpring,.06)
  }
}

function scienceMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#2e261f')
    g.addColorStop(0.5,'#4a3c2f')
    g.addColorStop(1,'#241d17')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    c.strokeStyle='#d4ad5a'; c.lineWidth=14
    c.strokeRect(36,36,952,952)
    c.save(); c.translate(512,420)
    // Stylized atomic/scientific orbital rings + 8-pointed star.
    c.strokeStyle='#e8c97a'; c.lineWidth=8
    for (const rot of [0, Math.PI/3, -Math.PI/3]) {
      c.save(); c.rotate(rot)
      c.beginPath(); c.ellipse(0,0,220,76,0,0,Math.PI*2); c.stroke()
      c.restore()
    }
    c.fillStyle='#f4dfb0'
    c.beginPath(); c.arc(0,0,34,0,Math.PI*2); c.fill()
    c.restore()
    c.fillStyle='#f6e6c2'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 72px Georgia, serif'; c.fillText('ELMLƏR',512,730)
    c.fillText('AKADEMİYASI',512,820)
    c.fillStyle='#c9a45c'; c.font='600 38px Arial, sans-serif'; c.fillText('1985',512,900)
  })
}

function hallEndsElmler(root:T.Group, f:Finishes) {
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
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2,4.2),scienceMural())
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
  escalators(root,f,w)
}

export async function buildElmler(root:T.Group) {
  const f = materialsElmler()
  const g = new T.Group()
  g.name = 'Elmlər Akademiyası'
  root.add(g)
  floorElmler(g,f)
  centralWallsElmler(g,f)
  centralVault(g,f)
  chandeliersElmler(g)
  hallEndsElmler(g,f)
  pylonsElmler(g,f)
  sideHalls(g,f,stationNameplate('ELMLƏR AKADEMİYASI'),[poster(0),poster(1),poster(2)],{here:'Elmlər Akademiyası'})
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
  void bronze
}
