import * as T from 'three'
import { box, rod, paint, label, block } from './parts'
import { concrete } from './surface'
import {
  hall, passageCentres, pylonCentres,
  materials as baseMaterials, type Finishes,
  floorPlane, archOutline, metreUVs, archFrame,
  escalators, servicePlate,
  sideHalls, track, tunnels, poster, platformEndGates,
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

function hallEndsGanclik(root:T.Group, f:Finishes) {
  const outline = (holes:T.Vector2[][]=[])=>{
    const pts=[new T.Vector2(-hall.wall,0),new T.Vector2(hall.wall,0),new T.Vector2(hall.wall,5.05),new T.Vector2(-hall.wall,5.05)]
    const s=new T.Shape(pts)
    s.holes=holes.map(h=>new T.Path(h))
    return metreUVs(new T.ShapeGeometry(s,4),1.4)
  }
  const dead = new T.Mesh(outline(),f.marble)
  dead.position.z=-hall.hallEnd
  root.add(dead)
  const panelMesh = new T.Mesh(new T.PlaneGeometry(3.4,4.0),youthMural())
  panelMesh.position.set(0,2.6,-hall.hallEnd+.02)
  root.add(panelMesh)
  for (const x of [-2.3,2.3]) {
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

function nameplateGanclik() {
  return label(1024,192,c=>{
    c.fillStyle='#e6d9c3'; c.fillRect(0,0,1024,192)
    c.strokeStyle='#6e5332'; c.lineWidth=10; c.strokeRect(10,10,1004,172)
    c.fillStyle='#4a351c'; c.textAlign='center'; c.textBaseline='middle'
    c.font='700 108px "Times New Roman", Georgia, serif'
    c.fillText('GƏNCLİK',512,102,940)
  })
}

export async function buildGanclik(root:T.Group) {
  const f = materialsGanclik()
  const g = new T.Group()
  g.name = 'Gənclik'
  root.add(g)
  floorGanclik(g,f)
  columnsGanclik(g,f)
  hallEndsGanclik(g,f)
  sideHalls(g,f,nameplateGanclik(),[poster(0),poster(1),poster(2)])
  track(g,f)
  tunnels(g,f)
  platformEndGates(g)
  void passageCentres; void pylonCentres; void rod
}
