import * as T from 'three'
import { box, ball, rod, paint, label, block, random } from './parts'
import { concrete } from './surface'
import {
  hall, arcade, arcadeStart, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame, sweep,
  centralVault, escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates, stationNameplate,
  steel, doorRed, bronze, darkBronze, bulb, cupGlow, inlay, photo } from './baku'

// Elmlər Akademiyası, Baku Metro (opened 31 December 1985).
// Built from real interior photos:
// - Warm cream/travertine marble pylons with dark bronze/gold arch trims;
// - Ornate golden-bronze transverse ribs & reliefs across the central vault;
// - Tiered crystal-and-gold chandeliers down the central vault;
// - Polished dark-red/brown granite floor with cream marble border inlays.

const darkPlinth = paint(0x3a322d,.4,.06)
const goldRib = paint(0xb5893e,.36,.88)
const crystal = paint(0xfff9ee,.18,.1,7.5)

// Pale grey-white veined marble in large slabs, as on the station walls.
function paleMarble(seed: number) {
  const m = label(512, 512, c => {
    c.fillStyle = '#ebe9e4'; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(${120 + r() * 40},${118 + r() * 40},${115 + r() * 40},${.12 + r() * .22})`
      c.lineWidth = .6 + r() * 2.2
      let x = r() * 512, y = r() * 512
      c.beginPath(); c.moveTo(x, y)
      for (let k = 0; k < 4; k++) { x += 30 + r() * 60; y += (r() - .5) * 60; c.lineTo(x, y) }
      c.stroke()
    }
    c.strokeStyle = 'rgba(90,86,80,0.35)'; c.lineWidth = 2
    for (let y = 0; y <= 512; y += 256) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke() }
    for (let x = 0; x <= 512; x += 256) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke() }
  })
  m.roughness = .22; m.metalness = .03
  m.map!.wrapS = m.map!.wrapT = T.RepeatWrapping
  m.userData.finish = 'marble'
  return m
}

function materialsElmler(): Finishes {
  const base = baseMaterials()
  const marble = paleMarble(301)
  const pylonMarble = paleMarble(302)
  const trackMarble = paleMarble(303)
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
  // Eight-point star of light granite under each chandelier.
  const starMat=paint(0xd9cdb8,.3,.05)
  starMat.polygonOffset=true; starMat.polygonOffsetFactor=-2; starMat.polygonOffsetUnits=-4
  for (const z of pylonCentres) {
    const sh=new T.Shape()
    for (let k=0;k<16;k++){const r=k%2?.75:1.35,a=k/16*Math.PI*2;k?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(r,0)}
    sh.holes.push(new T.Path(Array.from({length:17},(_,k)=>{const r=k%2?.55:1.05,a=-k/16*Math.PI*2;return new T.Vector2(Math.cos(a)*r,Math.sin(a)*r)})))
    const m=new T.Mesh(new T.ShapeGeometry(sh),starMat)
    m.rotation.x=-Math.PI/2; m.position.set(0,.006,z); root.add(m)
  }
}
const scrollBlack=paint(0x1c1a19,.45,.4)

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
    // Black wrought scrolls on the vault, springing from each side of the
    // rib and curling outwards, as in the station photos.
    for (const sd of [-1,1]) for (const dz of [-1,1]) {
      const pts:T.Vector3[]=[]
      for (let i=0;i<=24;i++) {
        const t=i/24, a=Math.PI*(sd>0? .5-.36*t : .5+.36*t)
        const x=hall.half*Math.cos(a)*.985, y=hall.spring+(hall.crown-hall.spring)*Math.sin(a)*.985-.04
        pts.push(new T.Vector3(x,y,z+dz*(.25+Math.sin(Math.PI*t)*.9+t*.4)))
      }
      root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,.085,6,false),scrollBlack))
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

function hallEndsElmler(root:T.Group, f:Finishes, muralMat:T.Material) {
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
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.2,4.2),muralMat)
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
  const muralMat = await photo('elmler-mural', .38)
  const f = materialsElmler()
  const g = new T.Group()
  g.name = 'Elmlər Akademiyası'
  root.add(g)
  floorElmler(g,f)
  centralWallsElmler(g,f)
  centralVault(g,f)
  chandeliersElmler(g)
  hallEndsElmler(g,f,muralMat)
  pylonsElmler(g,f)
  sideHalls(g,f,stationNameplate('ELMLƏR AKADEMİYASI'),[poster(0),poster(1),poster(2)],{here:'Elmlər Akademiyası'})
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
  void bronze
}
