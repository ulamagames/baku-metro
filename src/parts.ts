import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 12, 8)
const shapes = new Map<string, T.BufferGeometry>()
const finishes = new Map<string, T.MeshStandardMaterial>()
const axis = new T.Vector3(0, 1, 0)
const v = new T.Vector3()

// Bias only the printed faces a few depth units toward the viewer. At the far
// end of the platform their physical gap to the casing can be smaller than one depth step.
export const signFaceDepth = { polygonOffset: true, polygonOffsetUnits: -4 }

const longCubes = new Map<number, T.BoxGeometry>()
export function box(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
                    width: number, height: number, depth: number, rx = 0, ry = 0, rz = 0) {
  // Long runs along the track (cornices, rails, trays) get a vertex every two
  // metres: the tunnel curve bends vertices, and a single span from end to
  // end would cut across it as a skewed wedge.
  const segs = !ry && depth > 4 ? Math.min(64, Math.ceil(depth / 2)) : 1
  if (segs > 1 && !longCubes.has(segs)) longCubes.set(segs, new T.BoxGeometry(1, 1, 1, 1, 1, segs))
  const m = new T.Mesh(segs > 1 ? longCubes.get(segs)! : cube, mat)
  m.position.set(x,y,z)
  m.scale.set(width,height,depth)
  m.rotation.set(rx,ry,rz)
  parent.add(m)
  return m
}

export function slab(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
                     w: number, h: number, d: number, radius: number, rx = 0, ry = 0, rz = 0) {
  const key = [w,h,d,radius].join('/')
  if (!shapes.has(key)) shapes.set(key, new RoundedBoxGeometry(w,h,d,1,radius))
  const m = new T.Mesh(shapes.get(key)!, mat)
  m.position.set(x,y,z)
  m.rotation.set(rx,ry,rz)
  parent.add(m)
  return m
}

export function rod(parent: T.Object3D, mat: T.Material, x1: number, y1: number, z1: number,
                    x2: number, y2: number, z2: number, radius: number, sides = 8) {
  const key = 'r'+sides
  if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(1,1,1,sides))
  const m = new T.Mesh(shapes.get(key)!, mat)
  v.set(x2-x1,y2-y1,z2-z1)
  m.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2)
  m.scale.set(radius,v.length(),radius)
  m.quaternion.setFromUnitVectors(axis,v.normalize())
  parent.add(m)
  return m
}

export function ball(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
                     rx: number, ry: number, rz: number) {
  const m = new T.Mesh(sphere, mat)
  m.position.set(x,y,z)
  m.scale.set(rx,ry,rz)
  parent.add(m)
  return m
}

export function paint(color: T.ColorRepresentation, roughness=.65, metalness=.1, emissiveIntensity=0) {
  const k = [new T.Color(color).getHex(),roughness,metalness,emissiveIntensity].join('/')
  if (!finishes.has(k)) {
    finishes.set(k, new T.MeshStandardMaterial({
      color, roughness, metalness, emissive: color, emissiveIntensity
    }))
  }
  return finishes.get(k)!
}

// Station art uses the same 2D drawing code on the page and in the worker.
export function stationCanvas(){
  return typeof document==='undefined'?new OffscreenCanvas(1,1) as unknown as HTMLCanvasElement:document.createElement('canvas')
}

export function label(width: number, height: number, draw: (ctx: CanvasRenderingContext2D)=>void, glow=0) {
  const canvas = stationCanvas()
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return new T.MeshStandardMaterial({
    map, emissiveMap: glow ? map : null, emissive:0xffffff, emissiveIntensity:glow, roughness:.53
  })
}

export const obstacles: {x: number,z: number,w: number,d: number,height:number,station?:boolean}[] = []

export function block(x: number, z: number, width: number, depth: number,height=4) {
  obstacles.push({x,z,w:width/2,d:depth/2,height,station:true})
}

// Floors you can walk on beyond the platform: stair flights, landings and
// escalator lanes, each a rectangle in plan whose height runs linearly from
// y0 at z0 to y1 at z1. A lane with speed carries you along z (negative
// runs towards -z). A station that registers any takes over the exit walk.
// A floor with guide eases you sideways into [guide0, guide1] as you cross it
// (the comb plate in front of an escalator funnels you onto the steps).
export type Walkway = {x0:number,x1:number,z0:number,z1:number,y0:number,y1:number,speed?:number,guide?:[number,number]}
export const walkways: Walkway[] = []

export function walk(x0:number, x1:number, z0:number, z1:number, y0:number, y1=y0, speed?:number, guide?:[number,number]) {
  walkways.push({x0:Math.min(x0,x1),x1:Math.max(x0,x1),z0:Math.min(z0,z1),z1:Math.max(z0,z1),
    y0:z0<=z1?y0:y1,y1:z0<=z1?y1:y0,speed,guide})
}

export function walkHeight(w:Walkway, z:number) {
  return w.y0+(w.y1-w.y0)*T.MathUtils.clamp((z-w.z0)/(w.z1-w.z0||1),0,1)
}

export function clearStationObstacles() {
  for (let i=obstacles.length-1;i>=0;i--) if (obstacles[i].station) obstacles.splice(i,1)
  walkways.length=0
}

export function snapshotStationObstacles() {
  return {list:obstacles.filter(o=>o.station).map(o=>({...o})),walk:walkways.map(w=>({...w}))}
}

export function restoreStationObstacles(saved:ReturnType<typeof snapshotStationObstacles>) {
  clearStationObstacles()
  obstacles.push(...saved.list.map(o=>({...o})))
  walkways.push(...saved.walk.map(w=>({...w})))
}

export function random(seed: number) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296)
}

// Pale grey-white veined marble in large slabs, as on the station walls.
export function paleMarble(seed: number, base = '#ebe9e4') {
  const warm = parseInt(base.slice(1, 3), 16) - parseInt(base.slice(5, 7), 16) > 15
  const m = label(512, 512, c => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512)
    const r = random(seed)
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = warm
        ? `rgba(${150 + r() * 40},${115 + r() * 30},${70 + r() * 30},${.14 + r() * .24})`
        : `rgba(${120 + r() * 40},${118 + r() * 40},${115 + r() * 40},${.12 + r() * .22})`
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

