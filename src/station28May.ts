import * as T from 'three'
import { box, ball, paint, label, slab, block } from './parts'
import { concrete } from './surface'
import {
  hall, arcade, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  panel, floorPlane, archOutline, onWall, metreUVs, archedWall, archFrame,
  centralVaultProfile, centralVault, escalators, pylons, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates,
  inlay, steel, doorRed, soot, tube, bandGlow,
} from './baku'

// 28 May, Baku Metro (opened 6 November 1967 as 28 Aprel; renamed 1992).
// Architects: Y. Khachiev and Sh. Kuliev.
// Key visual traits: Ural "Ufaley" cool grey-blue marble pylons and walls,
// red-and-black granite carpet-ornament floor, stamped aluminium 8-pointed
// star ventilation grilles, concealed cornice lighting, and the 1918-1920
// national independence motif on the end wall.

const ufaleyPlinth = paint(0x282b2f,.38,.08)
const darkGranite = paint(0x1b1c1e,.32,.05)
const gold = paint(0xc69c46,.34,.88)
const aluminium = paint(0xbac2ca,.32,.88)
const darkAlum = paint(0x4b5158,.45,.82)
const crimson = paint(0x6e191e,.48,.06)

function materials28May(): Finishes {
  const base = baseMaterials()
  const marble = concrete('marble_01',0xdce4ec,.28,.55)
  const pylonMarble = concrete('marble_01',0xcfd9e3,.28,.55)
  const trackMarble = concrete('marble_01',0xd6dfe8,.32,.5)
  const floor = concrete('terrazzo_tiles',0x7a2420,.52,.35)
  floor.envMapIntensity = .08
  const sideFloor = concrete('granite_tile_03',0x62666b,.38,.45)
  const passageFloor = concrete('granite_tile_03',0x7c8085,.38,.45)
  const edgeStone = concrete('marble_01',0xdbe0e6,.36,.3)
  const plinthStone = concrete('granite_tile_03',0x282b2f,.3,.35)
  const vault = paint(0xf2f4f7,.82,0)
  const ribs = paint(0xdce2e8,.34,.08,.04)
  return { ...base, marble, pylonMarble, trackMarble, floor, sideFloor, passageFloor, edgeStone, plinthStone, vault, ribs }
}

// Stamped aluminium ventilation grille with Azerbaijani 8-pointed star motif.
function starGrille(variant=0) {
  return label(512,512,c=>{
    c.fillStyle='#2a2e33'
    c.fillRect(0,0,512,512)
    c.strokeStyle='#b8c0c8'
    c.fillStyle='#9aa3ac'
    c.lineWidth=10
    c.strokeRect(16,16,480,480)
    // Repeating 8-pointed star medallions (səkkizguşəli ulduz).
    const cells = variant ? 3 : 2
    const step = 460/cells
    for (let gx=0;gx<cells;gx++) for (let gy=0;gy<cells;gy++) {
      const cx = 26 + (gx+.5)*step
      const cy = 26 + (gy+.5)*step
      const rOuter = step*.42
      const rInner = step*.22
      // Two overlapping squares rotated 45° form an 8-pointed star.
      c.save()
      c.translate(cx,cy)
      for (const rot of [0, Math.PI/4]) {
        c.save()
        c.rotate(rot)
        c.strokeStyle='#c8d0d8'
        c.lineWidth=7
        const s = rOuter*1.25
        c.strokeRect(-s/2,-s/2,s,s)
        c.restore()
      }
      c.beginPath()
      for (let i=0;i<16;i++) {
        const a = i*Math.PI/8
        const r = i%2===0 ? rOuter : rInner
        if (i===0) c.moveTo(Math.cos(a)*r,Math.sin(a)*r)
        else c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
      }
      c.closePath()
      c.strokeStyle='#d6dde4'
      c.lineWidth=5
      c.stroke()
      c.beginPath()
      c.arc(0,0,rInner*.45,0,Math.PI*2)
      c.fillStyle='#c4ccd4'
      c.fill()
      c.restore()
    }
  })
}

// Azerbaijani national carpet-style red-and-black granite floor.
function carpetFloor28May(root:T.Group, f:Finishes) {
  floorPlane(root,f.floor,-hall.half,hall.half,-hall.hallEnd,hall.hallEnd,0,2.4)
  const y=.0015, band=.24, edge=hall.half-.72
  // Outer dark granite & cream marble carpet border.
  for (const s of [-1,1]) {
    box(root,darkGranite,s*edge,y,0,band,.003,2*hall.hallEnd-1.4)
    box(root,inlay,s*(edge-.2),y,0,.08,.003,2*hall.hallEnd-1.8)
    for (const z of passageCentres) {
      const w=arcade.passage+.5
      box(root,darkGranite,s*(edge+.36),y,z-w/2,.72,.003,band)
      box(root,darkGranite,s*(edge+.36),y,z+w/2,.72,.003,band)
    }
  }
  // Carpet medallions (göl) centred on each pylon bay.
  for (const z of pylonCentres) {
    box(root,darkGranite,0,y,z,2.5,.003,2.5)
    box(root,f.floor,0,y+.0005,z,2.1,.003,2.1)
    box(root,inlay,0,y+.001,z,1.5,.003,1.5,0,Math.PI/4,0)
    box(root,darkGranite,0,y+.0015,z,.95,.003,.95)
    box(root,inlay,0,y+.002,z,.45,.003,.45,0,Math.PI/4,0)
  }
  for (const z of passageCentres) {
    box(root,darkGranite,0,y,z,2*edge,.003,.28)
    box(root,inlay,0,y+.0005,z,2*edge-.3,.003,.08)
  }
  for (const s of [-1,1]) box(root,darkGranite,0,y,s*(hall.hallEnd-.75),2*edge+band,.003,band)
}

function centralWalls28May(root:T.Group, f:Finishes, grilleMat:T.Material) {
  const holes = passageCentres.map(z=>[z,arcade.passage,2.25,3.55])
  const z0=-hall.hallEnd, z1=hall.hallEnd
  for (const s of [-1,1]) {
    const facing=-s
    onWall(root,archedWall(z0,z1,hall.spring,holes,1.6),f.pylonMarble,s*hall.half,facing)
    // Dark granite plinth along the base of the Ufaley marble pylons.
    let from=z0
    for (const z of [...passageCentres,z1+arcade.passage/2]) {
      const to=Math.min(z1,z-arcade.passage/2-.28)
      if (to>from) box(root,ufaleyPlinth,s*(hall.half-.02),.1,(from+to)/2,.05,.2,to-from)
      from=z+arcade.passage/2+.28
    }
    for (const z of passageCentres) {
      const frame=onWall(root,archFrame(arcade.passage,2.25,3.55,.28,.06),f.marble,s*(hall.half-.005),facing)
      frame.position.z=z
    }
    // Pylon faces: framed Ufaley marble panels with stamped aluminium 8-star grilles.
    for (const z of pylonCentres) {
      const w=2.9, h=1.85, cy=2.15
      panel(root,f.marble,s*(hall.half-.015),cy,z,w,h,facing<0?-Math.PI/2:Math.PI/2,1.6)
      // Stamped aluminium grille inset on each pylon.
      const gMesh=new T.Mesh(new T.PlaneGeometry(1.5,1.5),grilleMat)
      gMesh.position.set(s*(hall.half-.035),cy,z)
      gMesh.rotation.y=facing<0?-Math.PI/2:Math.PI/2
      root.add(gMesh)
      // Aluminium frame around the grille.
      for (const e of [-1,1]) {
        box(root,aluminium,s*(hall.half-.04),cy+e*.78,z,.04,.06,1.62)
        box(root,aluminium,s*(hall.half-.04),cy,z+e*.78,.04,1.62,.06)
      }
      // Dark granite dado band below.
      box(root,ufaleyPlinth,s*(hall.half-.02),.55,z,.04,.08,w+.4)
    }
  }
}

// Concealed cornice lighting and geometric coffered luminaires along the vault.
function luminaires28May(root:T.Group) {
  // Continuous warm concealed cornice strips along both sides of the central hall.
  for (const s of [-1,1]) {
    box(root,aluminium,s*(hall.half-.08),hall.spring+.06,0,.18,.12,2*hall.hallEnd)
    box(root,bandGlow,s*(hall.half-.12),hall.spring+.14,0,.08,.04,2*hall.hallEnd-.6)
  }
  // Monumental geometric ceiling luminaires aligned with every passage bay.
  for (const z of passageCentres) {
    const y=hall.crown-.22
    slab(root,darkAlum,0,y+.08,z,3.4,.12,1.15,.03)
    slab(root,aluminium,0,y+.02,z,3.2,.08,.95,.02)
    box(root,tube,0,y-.03,z,2.9,.03,.68)
    // Flanking star medallions in bronze/gold.
    for (const s of [-1,1]) {
      box(root,gold,s*1.25,y-.02,z,.24,.04,.24,0,Math.PI/4,0)
      box(root,gold,s*1.25,y-.02,z,.24,.04,.24)
    }
  }
}

function independenceMural() {
  return label(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024)
    g.addColorStop(0,'#1e2938')
    g.addColorStop(0.5,'#2b3748')
    g.addColorStop(1,'#18202c')
    c.fillStyle=g; c.fillRect(0,0,1024,1024)
    // Gold double border.
    c.strokeStyle='#c9a24a'; c.lineWidth=16
    c.strokeRect(36,36,952,952)
    c.lineWidth=6
    c.strokeRect(60,60,904,904)
    // Subtle geometric 8-pointed star watermark.
    c.save()
    c.translate(512,440)
    c.strokeStyle='rgba(201,162,74,0.22)'; c.lineWidth=8
    for (let i=0;i<2;i++) {
      c.save(); c.rotate(i*Math.PI/4); c.strokeRect(-220,-220,440,440); c.restore()
    }
    // Crescent & 8-pointed star.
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
    // Inscription.
    c.fillStyle='#f3dfb0'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 108px Georgia, serif'; c.fillText('28 MAY',512,720)
    c.fillStyle='#c9a24a'; c.font='600 54px Georgia, serif'; c.fillText('1918 — 1920',512,820)
    c.fillStyle='#aeb8c4'; c.font='500 32px Arial, sans-serif'; c.fillText('AZƏRBAYCAN XALQ CÜMHURİYYƏTİ',512,900)
  })
}

function hallEnds28May(root:T.Group, f:Finishes) {
  const outline = (holes:T.Vector2[][]=[])=>{
    const pts=[new T.Vector2(-hall.half,0),new T.Vector2(hall.half,0)]
    for (const p of centralVaultProfile(36)) pts.push(p)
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
  box(root,ufaleyPlinth,0,.25,-hall.hallEnd+.04,3.6,.5,.08)
  for (const x of [-2.05,2.05]) {
    box(root,doorRed,x,1.05,-hall.hallEnd+.03,1,2.1,.05)
    box(root,steel,x+(x<0?.38:-.38),1.05,-hall.hallEnd+.07,.03,.18,.03)
    const s=new T.Mesh(new T.PlaneGeometry(.62,.22),servicePlate())
    s.position.set(x,1.72,-hall.hallEnd+.06)
    root.add(s)
  }
  for (let i=0;i<7;i++) ball(root,crimson,-.3+i*.1,.55,-hall.hallEnd+.12,.045,.045,.045)
  block(0,-hall.hallEnd,2*hall.half,.4,2)

  // Escalator portal at +hall.hallEnd.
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
  // Transfer / exit sign above the escalator portal.
  const exitBanner = label(1024,180,c=>{
    c.fillStyle='#14181e'; c.fillRect(0,0,1024,180)
    c.fillStyle='#0f7a5c'; c.fillRect(0,0,28,180)
    c.fillStyle='#c4122f'; c.fillRect(28,0,16,180)
    c.fillStyle='#f4f6f8'; c.textAlign='left'; c.textBaseline='middle'
    c.font='700 54px Arial, sans-serif'; c.fillText('ÇIXIŞ · Dəmir Yolu Vağzalı',72,66,920)
    c.fillStyle='#9dd6be'; c.font='600 38px Arial, sans-serif'; c.fillText('Cəfər Cabbarlı stansiyasına keçid · Transfer',72,130,920)
  },.9)
  const banner = new T.Mesh(new T.PlaneGeometry(4.4,.77),exitBanner)
  banner.position.set(0,5.08,hall.hallEnd-.04)
  banner.rotation.y=Math.PI
  root.add(banner)
  escalators(root,f,w)
}

function nameplate28May() {
  return label(1024,192,c=>{
    c.fillStyle='#cfd8e2'; c.fillRect(0,0,1024,192)
    c.strokeStyle='#2a2f36'; c.lineWidth=10; c.strokeRect(10,10,1004,172)
    c.fillStyle='#1c2128'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 108px "Times New Roman", Georgia, serif'
    c.fillText('28 MAY',512,102,940)
  })
}

export async function build28May(root:T.Group) {
  const f = materials28May()
  const g = new T.Group()
  g.name = '28 May'
  root.add(g)
  carpetFloor28May(g,f)
  centralWalls28May(g,f,starGrille(0))
  centralVault(g,f)
  luminaires28May(g)
  hallEnds28May(g,f)
  pylons(g,f,starGrille(1))
  sideHalls(g,f,nameplate28May(),[poster(0),poster(1),poster(2)])
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
}
