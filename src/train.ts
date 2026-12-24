import * as T from 'three'
import { ball, box, label, paint, random, rod, slab } from './parts'
import { group, rect, sheet, txt } from './stationArt'
import { batchScene } from './batch'
import { compressCanvases } from './compress'
import { bendBasics, lightMaterials } from './materials'
import { nose, trainLength, trainSpeed, trainMotion } from './daylight'
import { wind } from './wind'
import { currentStation, branch28 } from './stations'
import { driver, STOP_Z, type TrainModel } from './driver'
import { yieldPage } from './startup'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

// Baku Metro 81-765 "Moskva": violet body with a lavender stripe, a black
// front mask with a wide windscreen and LED lights, plug sliding doors with
// tall windows, and a bright interior with blue seats.
const violet=paint(0x5b37aa,.32,.28)
const lilac=paint(0x8a62d6,.3,.28)
const lavender=paint(0xd2c2f2,.35,.2)
const roof=paint(0xd6d8de,.45,.35)
const dark=paint(0x2a2b2e,.6,.5)
const shade=paint(0x5d6164,.45,.6)
const rubber=paint(0x141518,.55,.15)
const mask=paint(0x0c0d10,.14,.35)
const steel=paint(0xbfc3c6,.3,.8)
const seatBlue=paint(0x2a63d6,.4,.05,.08)
const seatSeam=paint(0x163980,.55,.04,.02)
type LiveryPalette={
  retro:boolean
  body:T.MeshStandardMaterial
  band:T.MeshStandardMaterial
  stripe:T.MeshStandardMaterial
  skirt:T.MeshStandardMaterial
  roof:T.MeshStandardMaterial
  wall:T.MeshStandardMaterial
  ceiling:T.MeshStandardMaterial
  doorIn:T.MeshStandardMaterial
  shell:T.MeshStandardMaterial
  seat:T.MeshStandardMaterial
  seam:T.MeshStandardMaterial
  poleAccent:T.MeshStandardMaterial
}
const PALETTES:Record<TrainModel,LiveryPalette>={
  '81-765':{
    retro:false, body:violet, band:lilac, stripe:lavender, skirt:paint(0x3c228a,.34,.28), roof,
    wall:paint(0xe9ecee,.38,.04,.08),
    ceiling:new T.MeshStandardMaterial({color:0xf3f5f6,emissive:0xeef2f5,emissiveIntensity:.14,roughness:.46,side:T.DoubleSide}),
    doorIn:paint(0xe2e6e9,.36,.06,.08),
    shell:paint(0xf4f6f7,.3,.05,.06),
    seat:seatBlue, seam:seatSeam, poleAccent:paint(0x2f7fe0,.25,.3,.15),
  },
  // Classic Baku Metro retro 81-717: cobalt blue body, crisp white chevron/beltline,
  // vintage cream-yellow interior walls, mahogany vinyl bench seats & round headlights.
  '81-717':{
    retro:true,
    body:paint(0x164a8f,.36,.22),
    band:paint(0xe5e9ec,.36,.16),
    stripe:paint(0xf4f6f8,.35,.1),
    skirt:paint(0x0c2854,.4,.22),
    roof:paint(0xb8bfc6,.48,.3),
    wall:paint(0xe7dfb8,.42,.04,.07),
    ceiling:new T.MeshStandardMaterial({color:0xeee8d2,emissive:0xece4cb,emissiveIntensity:.14,roughness:.5,side:T.DoubleSide}),
    doorIn:paint(0xd8d2b6,.4,.05,.06),
    shell:paint(0xd4ccb0,.38,.05,.06),
    seat:paint(0x6b2f24,.46,.04,.05),
    seam:paint(0x3a1913,.56,.03,.02),
    poleAccent:paint(0xb8bec4,.25,.8),
  },
}
const floorGrey=paint(0x6f7378,.7,.05)
// Sculpted seat cushion and back: a shallow bucket, raised at the edges.
function bucketSeat(w:number){
  const sh=new T.Shape(); const d=.42
  sh.moveTo(-d/2,-w/2); sh.lineTo(d/2,-w/2); sh.lineTo(d/2,w/2); sh.lineTo(-d/2,w/2); sh.closePath()
  const g=new T.ExtrudeGeometry(sh,{depth:.07,bevelEnabled:true,bevelThickness:.02,bevelSize:.025,bevelSegments:3,curveSegments:4})
  g.rotateX(Math.PI/2); g.translate(0,.035,0)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){ const z=p.getZ(i); if(p.getY(i)>.03) p.setY(i,p.getY(i)-.03*(1-(2*z/w)**2)) }
  g.computeVertexNormals(); return g
}
const seatLogo=label(128,128,c=>{
  c.clearRect(0,0,128,128); c.strokeStyle='rgba(235,242,255,0.85)'; c.lineWidth=7
  c.beginPath(); c.arc(64,64,52,0,Math.PI*2); c.stroke()
  c.lineWidth=10; c.lineJoin='round'; c.beginPath(); c.moveTo(34,90); c.lineTo(46,40); c.lineTo(64,72); c.lineTo(82,40); c.lineTo(94,90); c.stroke()
})
seatLogo.transparent=true; seatLogo.alphaTest=.3
// Inside, as in photos of Baku's 81-765: light grey walls and ceiling
// panels, bright blue door leaves and grab poles, blue seats and floor.
// Colours from photos of Baku's 81-765 saloons (Wikimedia Commons): light
// grey panels, white seat shells with blue cushions, stainless poles with
// blue sleeves, a dark blue floor.
// Warm cream interior panels, cream doors, cream seat shells with blue cushions.
const cabinWall=paint(0xf4ead3,.38,.04,.08)
const cabinCeiling=new T.MeshStandardMaterial({color:0xf8f2e4,emissive:0xf6efe0,emissiveIntensity:.14,roughness:.46,side:T.DoubleSide})
const partition=paint(0xf5ecd6,.32,.06,.08)
const seatShell=paint(0xf4ebd6,.34,.05,.06)
const ledGreen=paint(0x5cff9a,.3,0,3)
const poleSteel=paint(0xc8ccd0,.22,.85)
const poleWhite=paint(0x2f7fe0,.25,.3,.15)
const floorBlue=paint(0x3d6fb8,.7,.02,.12)
const floorSpot=paint(0x7f8fa3,.6,.05,.04)
const deepViolet=paint(0x3c228a,.34,.28)
const yellow=paint(0xf0c419,.45,.1)
const doorInside=paint(0xede2ca,.36,.06,.08)
const doorGlass=new T.MeshStandardMaterial({
  color:0x202631,roughness:.05,metalness:.5,transparent:true,opacity:.72,depthWrite:false
})
// Blue floor covering speckled grey, with large grey circles by the doors.
const floorTexture=label(512,512,c=>{
  c.fillStyle='#24406e'; c.fillRect(0,0,512,512)
  const r=random(77)
  for(let k=0;k<5000;k++){c.fillStyle=r()<.5?'#3b5d93':'#1b3358';c.fillRect(r()*512,r()*512,2,2)}
})
const ceilingLight=paint(0xf4f8ff,.4,0,4)
const headlight=paint(0xf4f8ff,.2,0,5)
const taillight=paint(0xff2418,.2,0,5)
const windscreen=paint(0x10151c,.08,.6)
const glass=new T.MeshStandardMaterial({
  color:0x8a96a8,roughness:.04,metalness:.2,transparent:true,opacity:.14,depthWrite:false
})
const count=trainLength/20
const half=9.75
const doorsAt=[-6.9,-2.3,2.3,6.9]
const doorWidth=1.3

function makeLiveScreen(w:number,h:number){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const material=new T.MeshBasicMaterial({map,toneMapped:false})
  return {canvas,ctx:canvas.getContext('2d')!,map,material,shown:''}
}

function drawDestination(s:ReturnType<typeof makeLiveScreen>, terminus:string){
  if(s.shown===terminus)return
  s.shown=terminus
  const c=s.ctx
  rect(c,'#050806',0,0,800,140)
  txt(c,'2',70,72,80,'#7dff6a')
  txt(c,terminus,460,72,88,'#7dff6a')
  for(let j=0;j<800;j+=4)rect(c,'#0403028c',j,0,1,140)
  for(let j=0;j<140;j+=4)rect(c,'#04030277',0,j,800,1)
  s.map.needsUpdate=true
}

function drawDoorDisplay(s:ReturnType<typeof makeLiveScreen>, line:string){
  if(s.shown===line)return
  s.shown=line
  const c=s.ctx
  rect(c,'#030504',0,0,1200,120)
  c.fillStyle='#6cff7a'
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='700 46px "DejaVu Sans Mono", monospace'
  c.fillText(line,600,62,1140)
  for(let j=0;j<1200;j+=5)rect(c,'#0305048a',j,0,1,120)
  for(let j=0;j<120;j+=5)rect(c,'#03050470',0,j,1200,1)
  s.map.needsUpdate=true
}

function screens(terminus:string) {
  const destScreen=makeLiveScreen(800,140)
  drawDestination(destScreen,terminus)
  const displayScreen=makeLiveScreen(1200,120)
  drawDoorDisplay(displayScreen,'Növbəti stansiya: ...')
  const number=label(256,88,c=>{
    rect(c,'#0c0d10',0,0,256,88)
    txt(c,'103',128,45,62,'#f2f2f2')
  },1.4)
  const routeScreen=makeLiveScreen(1900,200)
  return {destination:destScreen.material,number,display:displayScreen.material,destScreen,displayScreen,route:routeScreen.material,routeScreen}
}

function chassis(g:T.Group) {
  box(g,dark,0,-.2,0,2.6,.3,2*half-.1)
  box(g,shade,0,-.42,.4,2.2,.35,7)
  for(const z of [-6.6,6.6]) {
    box(g,dark,0,-.56,z,1.8,.46,3.1)
    for(const k of [-1,1]) {
      const dz=z+k*.99
      rod(g,dark,-.7,-.68,dz,.7,-.68,dz,.42,16)
      rod(g,shade,-.82,-.68,dz,.82,-.68,dz,.18,12)
    }
  }
}

// Spans of side wall between the door openings, along the car.
function wallSpans() {
  const edges=[-half,...doorsAt.flatMap(d=>[d-doorWidth/2,d+doorWidth/2]),half]
  const spans:[number,number][]=[]
  for(let i=0;i<edges.length;i+=2)spans.push([edges[i],edges[i+1]])
  return spans
}

// Rounded rectangle as a closed path, for window and door cut-outs.
function rounded(p:T.Path|T.Shape,x0:number,y0:number,x1:number,y1:number,r:number) {
  p.moveTo(x0+r,y0)
  p.lineTo(x1-r,y0); p.quadraticCurveTo(x1,y0,x1,y0+r)
  p.lineTo(x1,y1-r); p.quadraticCurveTo(x1,y1,x1-r,y1)
  p.lineTo(x0+r,y1); p.quadraticCurveTo(x0,y1,x0,y1-r)
  p.lineTo(x0,y0+r); p.quadraticCurveTo(x0,y0,x0+r,y0)
  return p
}

// A wall piece drawn in (z, y) and stood at x, facing +x (n>0) or -x.
function sideMesh(g:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x:number,n:number,z=0) {
  const m=new T.Mesh(geo,mat)
  m.rotation.y=n>0?Math.PI/2:-Math.PI/2
  m.position.set(x,0,z)
  g.add(m)
  return m
}

// Side windows: one large rounded pane with a narrow top-hung vent above it.
const winBottom=.98, winTop=1.93, winRadius=.13
function windowsOf(a:number,b:number) {
  const inset=b-a>2.6?.42:.3
  return {z0:a+inset,z1:b-inset}
}
function wallShape(a:number,b:number,n:number,y0:number,y1:number) {
  const f=(z:number)=>n>0?-z:z
  // Plain four-corner outline: drawing it with rounded() at radius 0 left
  // stacks of repeated corner points, and the triangulator then bridged
  // the window hole wrongly, so a wedge of wall lining covered some windows.
  const za=Math.min(f(a),f(b)), zb=Math.max(f(a),f(b))
  const s=new T.Shape([new T.Vector2(za,y0),new T.Vector2(zb,y0),new T.Vector2(zb,y1),new T.Vector2(za,y1)])
  const {z0,z1}=windowsOf(a,b)
  s.holes.push(rounded(new T.Path(),Math.min(f(z0),f(z1)),winBottom,Math.max(f(z0),f(z1)),winTop,winRadius) as T.Path)
  return new T.ShapeGeometry(s,6)
}
// Black rubber gasket closing the wall thickness around an opening.
function gasket(z0:number,z1:number,y0:number,y1:number,r:number,depth:number,lip=.035) {
  const s=rounded(new T.Shape(),z0-lip,y0-lip,z1+lip,y1+lip,r+lip) as T.Shape
  s.holes.push(rounded(new T.Path(),z0,y0,z1,y1,r) as T.Path)
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:6})
}

let cabMaterial:T.Material|null=null
function cabNotice(){
  return cabMaterial??=label(500,200,c=>{
    rect(c,'#f2f2f2',0,0,500,200)
    rect(c,'#c4122f',0,0,500,60)
    txt(c,'MAŞİNİST KABİNASI',250,32,34,'#fff',800)
    txt(c,'Kənar şəxslərin girişi qadağandır',250,105,26,'#1d2230',600)
    txt(c,'Staff only · No entry',250,155,26,'#5a5f6b',500)
  })
}
let wcPadMat:T.Material|null=null
function wheelchairPad(){
  return wcPadMat??=label(256,512,c=>{
    rect(c,'#1d4ba8',0,0,256,512,26)
    c.fillStyle='#f5cf2e'
    c.font='700 170px "DejaVu Sans", sans-serif'
    c.textAlign='center'; c.textBaseline='middle'
    c.fillText('♿',128,256)
  },.12)
}
let wcFloorMat:T.Material|null=null
function wheelchairFloor(){
  return wcFloorMat??=label(256,256,c=>{
    c.fillStyle='#24406e'; c.fillRect(0,0,256,256)
    c.strokeStyle='#d6e6ff'; c.lineWidth=10; c.setLineDash([20,12])
    c.strokeRect(14,14,228,228)
    c.setLineDash([])
    c.fillStyle='#f0f5ff'
    c.font='700 120px "DejaVu Sans", sans-serif'
    c.textAlign='center'; c.textBaseline='middle'
    c.fillText('♿',128,132)
  },.08)
}
// Live line map above the windows, as in Baku's cars: the line with its
// stations, those already behind the train greyed out, and the station the
// train is heading for blinking red; at a station it stays lit.
const GREEN=[
  'Dərnəgül','Azadlıq pr.','Nəsimi','Memar Əcəmi','20 Yanvar',
  'İnşaatçılar','Elmlər Akademiyası','Nizami','28 May','Gənclik',
  'N. Nərimanov','Ulduz','Koroğlu','Qara Qarayev','Neftçilər',
  'Xalqlar dostluğu','Əhmədli','Həzi Aslanov',
]
const RED=[
  'İçərişəhər','Sahil','28 May','Gənclik','N. Nərimanov','Ulduz','Koroğlu',
  'Qara Qarayev','Neftçilər','Xalqlar dostluğu','Əhmədli','Həzi Aslanov',
]
function lineFor(terminus:string, here:string) {
  if(terminus==='İçərişəhər' || here==='Sahil' || here==='İçərişəhər') {
    return {stops:RED,colour:'#d4202a',dir:terminus==='İçərişəhər'?-1:1}
  }
  return {stops:GREEN,colour:'#1f9a48',dir:terminus==='Dərnəgül'?-1:1}
}
// The target stop blinks. Each blink state keeps its own canvas and texture,
// so blinking swaps textures instead of uploading the canvas again: a canvas
// upload waits for the GPU and cost tens of milliseconds on a busy machine.
type LiveScreen=ReturnType<typeof makeLiveScreen>
const unlitScreens=new WeakMap<LiveScreen,LiveScreen>()
// Materials that draw a route screen. The cars swap in their own bent copies
// of the screen material, so the swap has to reach those.
type Mapped=T.Material&{map:T.Texture|null}
const routeUsers=new WeakMap<LiveScreen,Mapped[]>()
function findRouteUsers(screen:LiveScreen,root:T.Object3D){
  const users=new Set<Mapped>([screen.material])
  root.traverse(o=>{
    const m=(o as T.Mesh).material as Mapped|undefined
    if(m && !Array.isArray(m) && m.map===screen.map)users.add(m)
  })
  routeUsers.set(screen,[...users])
}
function drawRouteMap(screen:LiveScreen, terminus:string, here:string, heading:number, lit:boolean){
  let unlit=unlitScreens.get(screen)
  if(!unlit){
    const c=screen.canvas
    unlit=makeLiveScreen(c.width,c.height)
    unlit.material.dispose()
    unlitScreens.set(screen,unlit)
  }
  const s=lit?screen:unlit
  for(const m of routeUsers.get(screen)??[screen.material])if(m.map!==s.map)m.map=s.map
  const key=[terminus,here,heading,lit].join('|')
  if(s.shown===key)return
  s.shown=key
  const {stops,colour,dir}=lineFor(terminus,here)
  const c=s.ctx, step=1740/(stops.length-1), x0=80
  rect(c,'#f4f5f6',0,0,1900,200)
  const at=stops.indexOf(here), target=Math.max(0,Math.min(stops.length-1,at+heading*dir))
  const passed=(i:number)=>dir>0?i<at:i>at
  // Line, grey where the train has already been.
  stops.forEach((_,i)=>{
    if(i===0)return
    rect(c,passed(i)&&passed(i-1)?'#c4c7cc':colour,x0+(i-1)*step,96,step,14)
  })
  // Direction arrow towards the terminus.
  c.fillStyle=colour
  const ax=dir>0?1860:40
  c.beginPath(); c.moveTo(ax,103); c.lineTo(ax-dir*24,85); c.lineTo(ax-dir*24,121); c.closePath(); c.fill()
  stops.forEach((n,i)=>{
    const x=x0+i*step, isTarget=i===target
    const grey=passed(i)&&!isTarget
    c.fillStyle=isTarget?(lit?'#e3141b':'#f4f5f6'):grey?'#c4c7cc':colour
    if(isTarget){c.strokeStyle='#e3141b';c.lineWidth=5}
    c.beginPath(); c.arc(x,103,isTarget?22:14,0,Math.PI*2); c.fill()
    if(isTarget){c.stroke()}
    c.fillStyle='#fff'; c.beginPath(); c.arc(x,103,isTarget?8:6,0,Math.PI*2); c.fill()
    txt(c,n,x,i%2?166:42,isTarget?22:19,isTarget?'#c4121b':grey?'#9aa0a8':'#1d2230',isTarget?800:600)
  })
  s.map.needsUpdate=true
}
let routeMaterial:T.Material|null=null
export function routeMap(){
  return routeMaterial??=label(1900,200,c=>{
    rect(c,'#f4f5f6',0,0,1900,200)
    const stops=['Dərnəgül','Azadlıq pr.','Nəsimi','Memar Əcəmi','20 Yanvar','İnşaatçılar','Elmlər Akademiyası','Nizami','28 May','Cəfər Cabbarlı','Xətai']
    rect(c,'#1f9a48',60,96,1780,14)
    stops.forEach((n,i)=>{
      const x=60+i*178
      c.fillStyle=n==='Nizami'?'#5b2a86':'#1f9a48'
      c.beginPath(); c.arc(x,103,n==='Nizami'?20:14,0,Math.PI*2); c.fill()
      c.fillStyle='#fff'; c.beginPath(); c.arc(x,103,6,0,Math.PI*2); c.fill()
      txt(c,n,x,i%2?160:50,26,n==='Nizami'?'#5b2a86':'#1d2230',n==='Nizami'?800:600)
    })
  })
}
const leafWidth=doorWidth/2
// One plug-door leaf: violet panel with one tall rounded window, as on the
// 81-765. Built centred, thickness along local z.
const leafShape=()=>{
  const s=rounded(new T.Shape(),-leafWidth/2,0,leafWidth/2,2.02,.05) as T.Shape
  s.holes.push(rounded(new T.Path(),-leafWidth/2+.1,.55,leafWidth/2-.1,1.92,.11) as T.Path)
  return s
}
// Violet outside, light grey inside, closed round the edge.
const leafFace=new T.ShapeGeometry(leafShape(),6)
const leafBack=new T.ShapeGeometry(leafShape(),6).rotateY(Math.PI)
const leafEdge=(()=>{
  const s=rounded(new T.Shape(),-leafWidth/2,0,leafWidth/2,2.02,.05) as T.Shape
  s.holes.push(rounded(new T.Path(),-leafWidth/2+.012,.012,leafWidth/2-.012,2.008,.04) as T.Path)
  return new T.ExtrudeGeometry(s,{depth:.04,bevelEnabled:false,curveSegments:6})
})()
const leafGasket=gasket(-leafWidth/2+.1,leafWidth/2-.1,.55,1.92,.11,.05,.025)
const pictogram=label(128,192,c=>{
  rect(c,'#f2f2f2',0,0,128,192,10)
  rect(c,'#c4122f',10,10,108,172,8)
  c.fillStyle='#fff'
  c.beginPath(); c.arc(64,50,16,0,Math.PI*2); c.fill()
  c.fillRect(48,72,32,58); c.fillRect(50,128,11,44); c.fillRect(67,128,11,44)
})
function doorLeaf(g:T.Group,x:number,s:number,z:number,dir:number,sticker:boolean,pal:LiveryPalette) {
  const leaf=new T.Group()
  leaf.position.set(x,.02,z+dir*leafWidth/2)
  leaf.rotation.y=s>0?Math.PI/2:-Math.PI/2
  g.add(leaf)
  const face=new T.Mesh(leafFace,pal.body)
  face.position.z=.02
  const back=new T.Mesh(leafBack,pal.doorIn)
  back.position.z=-.02
  const edge=new T.Mesh(leafEdge,pal.body)
  edge.position.z=-.02
  leaf.add(face,back,edge)
  const rim=new T.Mesh(leafGasket,rubber)
  rim.position.z=-.025
  leaf.add(rim)
  // Door glass is tinted dark grey, as on the real cars.
  box(leaf,doorGlass,0,1.235,0,leafWidth-.2,1.37,.01)
  box(leaf,rubber,-dir*s*(leafWidth/2-.01),1.01,.0,.03,2.02,.06)
  box(leaf,pal.stripe,0,.95,.022,leafWidth,pal.retro?.11:.06,.004)
  if(sticker)sheet(leaf,pictogram,0,1.72,.03,.09,.135)
}

function sheetAt(x:number,y:number,z:number,w:number,h:number,ry:number,mat:T.Material){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  m.position.set(x,y,z)
  m.rotation.y=ry
  return m
}

// Doors on the platform side (+x) go into two groups so they can slide open.
type Doors={minus:T.Group,plus:T.Group}
function carriage(g:T.Group,i:number,art:ReturnType<typeof screens>,doors:Doors,liveDisplays:T.Group,pal:LiveryPalette) {
  chassis(g)
  const cab=i===0||i===count-1
  const outer=1.35, inner=1.27
  for(const s of [-1,1]) {
    for(const [a,b] of wallSpans()) {
      // Outer skin and inner lining, both cut for the window, joined by a black gasket.
      sideMesh(g,wallShape(a,b,s,0,2.68),pal.body,s*outer,s)
      sideMesh(g,wallShape(a,b,-s,.04,2.5),pal.wall,s*inner,-s)
      const {z0,z1}=windowsOf(a,b)
      const gz=(z:number)=>s>0?-z:z
      const lo=Math.min(gz(z0),gz(z1)), hi=Math.max(gz(z0),gz(z1))
      sideMesh(g,gasket(lo,hi,winBottom,winTop,winRadius,.05,.004),pal.wall,s*(inner-.005),s)
      sideMesh(g,gasket(lo,hi,winBottom,winTop,winRadius,.04),rubber,s*(outer-.025),s)
      box(g,glass,s*(outer-.03),(winBottom+winTop)/2,(z0+z1)/2,.01,winTop-winBottom,z1-z0)
      box(g,rubber,s*(outer-.025),1.71,(z0+z1)/2,.02,.035,z1-z0)
      if(b-a>2.6)liveDisplays.add(sheetAt(s*(inner-.012),2.08,(a+b)/2+g.position.z,1.9,.2,s>0?-Math.PI/2:Math.PI/2,art.route))
      box(g,pal.skirt,s*(outer+.004),.17,(a+b)/2,.004,.34,b-a)
      box(g,pal.stripe,s*(outer+.006),.95,(a+b)/2,.004,pal.retro?.11:.05,b-a)
    }
    box(g,pal.band,s*(outer+.005),2.37,0,.006,.62,2*half)
    for(const d of doorsAt) {
      for(const e of [-1,1]){
        box(g,pal.wall,s*(inner+.02),1.02,d+e*(doorWidth/2+.02),.06,2.04,.04)
        box(g,rubber,s*(outer-.01),1.02,d+e*(doorWidth/2+.02),.03,2.04,.04)
      }
      box(g,pal.wall,s*(inner+.02),2.06,d,.06,.05,doorWidth+.08)
      box(g,rubber,s*(outer-.01),2.06,d,.03,.05,doorWidth+.08)
      box(g,pal.body,s*outer,2.37,d,.02,.62,doorWidth)
      box(g,pal.wall,s*inner,2.27,d,.02,.42,doorWidth)
      box(g,yellow,s*(outer-.06),.045,d,.12,.01,doorWidth)
      const target=s>0?null:g
      for(const dir of [-1,1]) {
        const parent=target??(dir<0?doors.minus:doors.plus)
        const x=s*(outer+.02)+(target?0:g.position.x)
        const z=d+(target?0:g.position.z)
        doorLeaf(parent,x,s,z+dir*.005,dir,dir>0,pal)
      }
      for(const e of [-1,1])box(g,ledGreen,s*(inner-.03),1.15,d+e*(doorWidth/2+.09),.01,1.6,.025)
      box(g,paint(0x8d939b,.35,.4),s*(inner-.03),2.17,d,.04,.15,1.24)
      liveDisplays.add(sheetAt(s*(inner-.055),2.17,d+g.position.z,1.18,.12,s>0?-Math.PI/2:Math.PI/2,art.display))
    }
  }
  // Floor, curved white ceiling with LED strips and ventilation grilles.
  const floor=new T.Mesh(new T.PlaneGeometry(2.62,2*half-.1),floorTexture)
  floor.rotation.x=-Math.PI/2
  floor.position.y=.041
  g.add(floor)
  box(g,floorBlue,0,.02,0,2.62,.04,2*half-.1)
  for(const d of doorsAt)for(const s of [-1,1]){
    const spot=new T.Mesh(new T.CircleGeometry(.36,28),floorSpot)
    spot.rotation.x=-Math.PI/2
    spot.position.set(s*.75,.043,d)
    g.add(spot)
  }
  const ceiling:T.Vector2[]=[]
  for(let k=0;k<=12;k++){const a=Math.PI*k/12;ceiling.push(new T.Vector2(1.28*Math.cos(a),2.48+.12*Math.sin(a)))}
  const pos:number[]=[],idx:number[]=[]
  ceiling.forEach(p=>{pos.push(p.x,p.y,-half+.05,p.x,p.y,half-.05)})
  for(let k=0;k<12;k++){const a=k*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
  const vault=new T.BufferGeometry()
  vault.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  vault.setAttribute('uv',new T.Float32BufferAttribute(new Array(pos.length/3*2).fill(0),2))
  vault.setIndex(idx); vault.computeVertexNormals()
  g.add(new T.Mesh(vault,pal.ceiling))
  // One wide light panel down the middle of the ceiling.
  box(g,ceilingLight,0,2.585,0,.7,.012,2*half-.6)
  for(const xx of [-.62,.62])box(g,paint(0xa9aeb4,.4,.4),xx,2.5,0,.18,.015,2*half-.6)
  if(!pal.retro){
    // Ventilation grilles in the ceiling either side of the light: dark
    // slots in a steel frame, as in the photos.
    for(const xx of [-.62,.62]){
      box(g,paint(0x9aa0a6,.4,.6),xx,2.555,0,.26,.012,2*half-.6)
      for(let z=-half+.5;z<half-.4;z+=.09)box(g,paint(0x2a2d31,.6,.3),xx,2.548,z,.22,.006,.03)
    }
    // Small info screens along the ceiling.
    for(const z of [-4.6,4.6]){ box(g,paint(0x1b1d20,.4,.3),0,2.38,z,.06,.3,.52) }
  } else for(let z=-8;z<=8;z+=4)box(g,paint(0xd2bb93,.5,.2,.1),0,2.585,z,.5,.01,.9)
  slab(g,pal.roof,0,2.76,0,2.74,.28,2*half,.14)
  // Continuous blue/burgundy bench seats between doors (no white dividers between cushions),
  // sleek tubular stainless-steel hoop handrails by the doors, and open wheelchair/
  // stroller multi-purpose bays at the cab ends of the head and tail cars.
  for(const s of [-1,1]) for(const [a,b] of wallSpans()) {
    const isWheelchairBay=(i===0 && a>7)||(i===count-1 && b<-7)
    if(isWheelchairBay){
      const dir=i===0?1:-1
      const cBay=dir*8.42
      const doorZ=dir*7.67
      rod(g,poleSteel,s*.82,.04,doorZ,s*.82,2.46,doorZ,.018,8)
      rod(g,pal.poleAccent,s*.82,.7,doorZ,s*.82,1.5,doorZ,.022,8)
      rod(g,poleSteel,s*.82,.95,doorZ,s*1.23,.95,doorZ,.016,8)
      rod(g,poleSteel,s*1.12,.92,cBay-.55,s*1.12,.92,cBay+.55,.018,8)
      rod(g,poleSteel,s*1.12,.92,cBay-.55,s*1.26,.92,cBay-.55,.015,8)
      rod(g,poleSteel,s*1.12,.92,cBay+.55,s*1.26,.92,cBay+.55,.015,8)
      slab(g,pal.seat,s*1.2,.98,cBay,.065,.62,.36,.03)
      const badge=sheetAt(s*1.163,.98,cBay,.3,.6,s>0?-Math.PI/2:Math.PI/2,wheelchairPad())
      g.add(badge)
      const fDecal=new T.Mesh(new T.PlaneGeometry(.76,.76),wheelchairFloor())
      fDecal.rotation.x=-Math.PI/2
      fDecal.rotation.z=s>0?Math.PI/2:-Math.PI/2
      fDecal.position.set(s*.72,.045,cBay)
      g.add(fDecal)
      continue
    }
    const l=b-a-.36, c=(a+b)/2
    if(l<.8)continue
    const n=Math.floor(l/.47), w=l/n
    if(!pal.retro){
      // 81-765: one white moulded shell along the bay, a blue cushion
      // sculpted into each place with a white rib between places and the
      // metro "M" on every back, as in the saloon photos.
      box(g,pal.shell,s*1.03,.4,c,.5,.06,l)
      slab(g,pal.shell,s*1.23,.78,c,.05,.7,l,.02,0,0,-s*.1)
      for(let k=0;k<n;k++){
        const z=c-l/2+w*(k+.5)
        const cushion=new T.Mesh(bucketSeat(w-.07),pal.seat)
        cushion.position.set(s*1.0,.43,z); if(s<0)cushion.rotation.y=Math.PI
        g.add(cushion)
        slab(g,pal.seat,s*1.185,.84,z,.07,.56,w-.07,.03,0,0,-s*.1)
        const logo=new T.Mesh(new T.CircleGeometry(.085,24),seatLogo)
        logo.position.set(s*1.143,.92,z); logo.rotation.set(0,s>0?-Math.PI/2:Math.PI/2,0); logo.rotateX(-.1)
        g.add(logo)
        if(k>0)slab(g,pal.shell,s*1.06,.5,z-w/2,.42,.1,.04,.015)
      }
    } else for(let k=0;k<n;k++){
      const z=c-l/2+w*(k+.5)
      slab(g,pal.seat,s*1.0,.48,z,.45,.075,w-.018,.025)
      slab(g,pal.seat,s*1.19,.81,z,.055,.52,w-.018,.025,0,0,-s*.12)
    }
    if(pal.retro){
      box(g,pal.seam,s*1.02,.43,c,.48,.055,l)
      box(g,pal.seam,s*1.22,.79,c,.055,.58,l)
    }
    for(const e of [-1,1]){
      const ez=c+e*(l/2+.015)
      slab(g,pal.shell,s*1.02,.45,ez,.46,.08,.025,.01)
      slab(g,pal.shell,s*1.21,.8,ez,.065,.54,.025,.01,0,0,-s*.12)
    }
    box(g,pal.wall,s*1.12,.22,c,.32,.4,l-.04)
    if(!pal.retro){
      // Blue grab poles at the bay ends, floor to ceiling, with a steel
      // armrest bar to the wall; a blue handrail along the ceiling edge.
      for(const e of [-1,1]){
        const z=c+e*(l/2+.06)
        rod(g,pal.poleAccent,s*.82,.04,z,s*.82,2.44,z,.02,10)
        rod(g,poleSteel,s*.82,.62,z,s*1.25,.62,z,.016,8)
        rod(g,poleSteel,s*.82,.92,z,s*1.25,.92,z,.016,8)
      }
      rod(g,pal.poleAccent,s*.9,2.12,c-l/2-.06,s*.9,2.12,c+l/2+.06,.019,10)
      for(const zz of [c-l/2-.06,c+l/2+.06])rod(g,poleSteel,s*.9,2.12,zz,s*.9,2.44,zz,.012,6)
      continue
    }
    for(const e of [-1,1]) {
      const z=c+e*(l/2+.06)
      rod(g,poleSteel,s*.8,.04,z,s*.8,1.6,z,.018,8)
      rod(g,pal.poleAccent,s*.8,.7,z,s*.8,1.5,z,.022,8)
      rod(g,poleSteel,s*.8,1.6,z,s*1.0,2.0,z,.018,8)
      rod(g,poleSteel,s*1.0,2.0,z,s*1.0,2.46,z,.018,8)
      rod(g,poleSteel,s*.8,.56,z,s*1.25,.56,z,.016,8)
      rod(g,poleSteel,s*.8,.94,z,s*1.25,.94,z,.016,8)
    }
    rod(g,poleSteel,s*.95,2.0,c-l/2,s*.95,2.0,c+l/2,.015,8)
    rod(g,pal.poleAccent,s*.95,2.0,c-l/4,s*.95,2.0,c+l/4,.019,8)
  }
  for(const d of [-1,1]) {
    if((i===0 && d===1)||(i===count-1 && d===-1))continue
    const z=d*(half-.04), open=1.9, top=2.2
    for(const e of [-1,1])box(g,pal.wall,e*(open/2+(2.56-open)/4),1.32,z,(2.56-open)/2,2.64,.04)
    box(g,pal.wall,0,top+(2.64-top)/2,z,open,2.64-top,.04)
    const bellows=new T.Shape()
    rounded(bellows,-1.2,.03,1.2,2.34,.12)
    bellows.holes.push(rounded(new T.Path(),-open/2,.04,open/2,top,.1) as T.Path)
    const fold=new T.ExtrudeGeometry(bellows,{depth:.3,bevelEnabled:false,curveSegments:6})
    const m=new T.Mesh(fold,paint(0x55595f,.7,.05))
    m.position.z=d>0?half-.04:-half-.26
    g.add(m)
    for(let k=1;k<4;k++){
      const r=new T.Mesh(new T.ExtrudeGeometry(bellows,{depth:.02,bevelEnabled:false,curveSegments:6}),paint(0x3a3d42,.7,.05))
      r.position.z=(d>0?half-.04:-half-.26)+k*.075
      g.add(r)
    }
    box(g,floorBlue,0,.035,d*(half+.11),open,.03,.3)
  }
  if(cab){
    const end=i===0?1:-1, z=end*(half-.42)
    box(g,pal.wall,0,1.34,z,2.62,2.68,.05)
    box(g,pal.shell,-.55,1.05,z-end*.03,.72,1.95,.02)
    box(g,doorGlass,-.55,1.45,z-end*.04,.42,.6,.01)
    sheet(g,cabNotice(),-.55,.98,z-end*.045,.5,.2,end>0?Math.PI:0)
    box(g,steel,-.25,1.0,z-end*.05,.03,.14,.03)
    noseEnd(g,i===0,art,liveDisplays,pal)
  }
}

// 81-765 front: a black glass mask framed in silver, split into the
// emergency door and the cab windscreen, a destination display along the
// top, the coloured "M" in the lower panel, vertical light clusters at both
// edges and the violet shell wrapping round below.
const logo=label(256,128,c=>{
  rect(c,'#0d0f13',0,0,256,128)
  const cols=['#e53935','#fbc02d','#43a047','#1e88e5']
  const pts=[[40,100],[40,28],[96,80],[128,28],[160,80],[216,28],[216,100]]
  for(let k=0;k<pts.length-1;k++){
    c.strokeStyle=cols[k%4]; c.lineWidth=18; c.lineCap='round'
    c.beginPath(); c.moveTo(pts[k][0],pts[k][1]); c.lineTo(pts[k+1][0],pts[k+1][1]); c.stroke()
  }
},.8)
const frontGlass=paint(0x141a22,.06,.6)
const silverTrim=paint(0xe9ebef,.25,.6)
const NOSE_V2=true
// Windscreen glass: a little lighter than the black mask, lit from the cab.
const cabPane=new T.MeshStandardMaterial({color:0x2a3542,emissive:0x3a4048,emissiveIntensity:.5,roughness:.05,metalness:.5})
// Front cap of the shell: the car's cross-section (rounded roof corners)
// extruded forward and rounded off, so the body flows into the nose.
function capShape(inset=0){
  const w=1.37-inset, top=2.88-inset, r=.42, b=.02+inset
  const sh=new T.Shape()
  sh.moveTo(-w,b); sh.lineTo(w,b); sh.lineTo(w,top-r)
  sh.quadraticCurveTo(w,top,w-r,top); sh.lineTo(-w+r,top); sh.quadraticCurveTo(-w,top,-w,top-r); sh.closePath()
  return sh
}
function nose765(n:T.Group,lead:boolean,pal:LiveryPalette,art:ReturnType<typeof screens>,liveDisplays:T.Group,g:T.Group){
  // ExtrudeGeometry comes out with one flat normal per triangle, so the
  // rounded bevel showed every facet as a block. Smooth across the bevel
  // and keep only the real corners sharp.
  const shell=toCreasedNormals(new T.ExtrudeGeometry(capShape(),{depth:.32,bevelEnabled:true,bevelThickness:.18,bevelSize:.16,bevelSegments:6,curveSegments:12}),Math.PI/5)
  n.add(new T.Mesh(shell,pal.body))
  // Black glass mask: rounded panel leaning back, framed by a thin silver line.
  const maskSh=new T.Shape(); rounded(maskSh,-1.12,1.02,1.12,2.62,.26)
  const frameSh=new T.Shape(); rounded(frameSh,-1.17,.97,1.17,2.67,.3)
  const frame=new T.Mesh(new T.ShapeGeometry(frameSh,8),silverTrim)
  const glassM=new T.Mesh(new T.ShapeGeometry(maskSh,8),mask)
  for(const [m,dz] of [[frame,.515],[glassM,.525]] as const){ m.position.z=dz; n.add(m) }
  // Windscreen panes inside the mask: the driver's on the right, the
  // emergency door on the left.
  const pane=(x0:number,x1:number)=>{ const sh=new T.Shape(); rounded(sh,x0,1.62,x1,2.45,.12); const m=new T.Mesh(new T.ShapeGeometry(sh,6),cabPane); m.position.z=.53; n.add(m) }
  pane(-1.0,-.18); pane(-.1,1.0)
  liveDisplays.add(sheetAt(lead?.45:-.45,2.36,g.position.z+(lead?half+.6:-(half+.6)),1.0,.16,lead?0:Math.PI,art.destination))
  // Lavender sill under the mask carrying the "M" and the train number.
  box(n,pal.band,0,.92,.52,2.3,.1,.04)
  sheet(n,logo,-.05,1.32,.535,.4,.2)
  sheet(n,art.number,.45,1.32,.535,.28,.11)
  // LED light bars down both front corners.
  const ledMat=lead?headlight:taillight
  for(const sx of [-1,1]){
    const bar=new T.Mesh(new T.CapsuleGeometry(.035,1.05,6,10),ledMat)
    bar.position.set(sx*1.2,1.75,.53); n.add(bar)
    const low=new T.Mesh(new T.CapsuleGeometry(.03,.18,4,8),ledMat)
    low.rotation.z=Math.PI/2; low.position.set(sx*.95,.78,.54); n.add(low)
  }
  // Skirt, anti-climber and the coupler.
  slab(n,pal.skirt,0,.32,.42,2.5,.5,.2,.08)
  box(n,dark,0,.02,.5,2.2,.12,.12)
  const coupler=new T.Mesh(new T.CylinderGeometry(.09,.09,.55,12),shade)
  coupler.rotation.x=Math.PI/2; coupler.position.set(0,-.1,.75); n.add(coupler)
  box(n,dark,0,-.1,1.02,.34,.26,.12)
}
function noseEnd(g:T.Group,lead:boolean,art:ReturnType<typeof screens>,liveDisplays:T.Group,pal:LiveryPalette) {
  const n=group(g,0,0,lead?half:-half,lead?0:Math.PI)
  if(pal.retro){
    // Classic Soviet/Baku Metro 81-717 flat cobalt-blue front with iconic white V-chevron
    // stripe and twin pairs of round chrome-ringed headlights.
    slab(n,pal.body,0,1.25,.05,2.74,2.5,.38,.08)
    slab(n,pal.skirt,0,.12,.14,2.7,.48,.34,.08)
    // Iconic white chevron "V" stripe meeting at front center.
    for(const s of [-1,1]){
      const bar=new T.Mesh(new T.BoxGeometry(1.15,.14,.025),pal.stripe)
      bar.position.set(s*.62,.86,.265)
      bar.rotation.z=s*.22
      n.add(bar)
    }
    // Split twin dark windscreens with rubber gaskets.
    for(const sx of [-.66,.66]){
      box(n,rubber,sx,1.68,.265,1.06,.92,.04)
      box(n,frontGlass,sx,1.68,.288,.96,.82,.015)
    }
    box(n,pal.band,0,2.34,.25,2.42,.3,.04)
    liveDisplays.add(sheetAt(lead?0:0,2.34,g.position.z+(lead?half+.285:-(half+.285)),1.3,.18,lead?0:Math.PI,art.destination))
    // Chrome-ringed round headlights (2 lower left + 2 lower right).
    for(const s of [-1,1]){
      for(const dx of [-.14,.14]){
        const rim=new T.Mesh(new T.CylinderGeometry(.095,.095,.06,18),steel)
        rim.rotation.x=Math.PI/2; rim.position.set(s*.92+dx,.68,.27); n.add(rim)
        const lamp=new T.Mesh(new T.CylinderGeometry(.072,.072,.02,16),lead?headlight:taillight)
        lamp.rotation.x=Math.PI/2; lamp.position.set(s*.92+dx,.68,.298); n.add(lamp)
      }
    }
    sheet(n,logo,0,.78,.27,.4,.2)
    sheet(n,art.number,.0,1.08,.27,.28,.11)
    box(n,dark,0,-.18,.34,2.2,.25,.2)
    box(n,shade,0,-.32,.56, .3,.22,.5)
    return
  }
  // 81-765 "Moskva", after the photos: a rounded violet shell drawn as one
  // profile, a black glass mask leaning back above a lavender sill, vertical
  // LED light bars in the corners and the coupler below.
  if(NOSE_V2){ nose765(n,lead,pal,art,liveDisplays,g); return }
  slab(n,pal.body,0,1.15,.05,2.74,2.6,.4,.18)
  slab(n,pal.body,0,.12,.22,2.7,.5,.4,.12)
  box(n,silverTrim,0,.33,.43,2.5,.025,.02)
  slab(n,silverTrim,0,1.52,.27,2.46,2.3,.1,.14)
  slab(n,mask,0,1.52,.31,2.34,2.18,.1,.11)
  box(n,rubber,-.38,1.5,.37,.04,2.1,.02)
  box(n,rubber,0,1.12,.37,2.3,.04,.02)
  box(n,frontGlass,-.8,1.7,.365,.72,1.05,.01)
  box(n,frontGlass,.38,1.7,.365,1.42,1.05,.01)
  box(n,shade,.4,1.18,.05,1.6,.2,.5)
  box(n,dark,-.8,1.3,.1,.6,.04,.3)
  liveDisplays.add(sheetAt(lead?.38:-.38,2.4,g.position.z+(lead?half+.37:-(half+.37)),1.3,.2,lead?0:Math.PI,art.destination))
  sheet(n,logo,.38,.78,.37,.42,.21)
  sheet(n,art.number,.95,.78,.37,.32,.12)
  box(n,paint(0x9aa0a8,.3,.7),-.45,1.05,.37,.06,.06,.02)
  for(const s of [-1,1]) {
    box(n,mask,s*1.24,1.6,.3,.12,1.2,.08)
    box(n,silverTrim,s*1.24,1.6,.345,.07,1.15,.01)
    for(let k=0;k<6;k++)ball(n,lead?headlight:taillight,s*1.24,1.12+k*.19,.352,.025,.025,.01)
  }
  box(n,dark,0,-.18,.38,2.2,.25,.2)
  box(n,shade,0,-.32,.6,.3,.22,.5)
}

// Shared with the interval clocks: rail time now and when the last train left.
export const service={railNow:0,lastDeparture:-72,lastDepartureBack:-131}

// Boarding: where each train is and whether its doors are open, for the
// walker, plus the ride state while you travel on one.
export type TrainState={x:number,dir:number,front:number,open:number,shift:number,doors:number[],moving:boolean}
export const trains:TrainState[]=[
  {x:-10.75,dir:1,front:1e4,open:0,shift:0,doors:[],moving:false},
  {x:10.75,dir:-1,front:1e4,open:0,shift:0,doors:[],moving:false},
]
// Set by the walker while you are aboard and the train is out of sight in
// the tunnel: time runs faster so the round trip back to Nizami is short.
export const ride={aboard:-1,hurry:false,switching:false}
// Someone walking on the tracks (set by walk.ts). Trains brake for them.
export const onTrack={active:false,x:0,z:0}
const doorOffsets=Array.from({length:count},(_,i)=>doorsAt.map(d=>-10-20*i+d)).flat()

// Front of the train along the left track: run in, brake to a stop with the
// cab at the far end of the platform, dwell, then pull out into the tunnel.
const dwell=25, announce=9.0
function phase(t:number) {
  const v=18, brake=1, accel=.9, stop=49.5, enter=-420, leave=stop+640
  const dBrake=v*v/(2*brake), tCruise=(stop-dBrake-enter)/v, tBrake=v/brake
  const tAcc=v/accel, tOut=(leave-stop-v*v/(2*accel))/v, gap=12
  const period=tCruise+tBrake+dwell+tAcc+tOut+gap
  const cycle=Math.floor((t+12)/period)
  const u=(t+12)%period
  const arrived=tCruise+tBrake, departs=arrived+dwell
  return {cycle,u,arrived,departs,startOfCycle:t-u,period}
}
function timetable(t:number) {
  const v=18, brake=1, accel=.9, stop=49.5, enter=-420, leave=stop+640
  const dBrake=v*v/(2*brake), tCruise=(stop-dBrake-enter)/v, tBrake=v/brake
  const dwell=25, tAcc=v/accel, dAcc=v*v/(2*accel), tOut=(leave-stop-dAcc)/v, gap=12
  const period=tCruise+tBrake+dwell+tAcc+tOut+gap
  // Offset the cycle so the first train arrives shortly after loading.
  let u=(t+12)%period
  if(u<tCruise)return enter+v*u
  u-=tCruise
  if(u<tBrake)return stop-dBrake+v*u-brake*u*u/2
  u-=tBrake
  if(u<dwell)return stop
  u-=dwell
  if(u<tAcc)return stop+accel*u*u/2
  u-=tAcc
  if(u<tOut)return stop+dAcc+v*u
  return 1e4
}

async function consist(scene:T.Scene,probes:T.Data3DTexture,terminus:string,livery:TrainModel) {
  const root=new T.Group()
  const art=screens(terminus)
  const pal=PALETTES[livery]
  const liveDisplays=new T.Group()
  const doorRoots={minus:new T.Group(),plus:new T.Group()}
  for(let i=0;i<count;i++)carriage(group(root,0,0,-10-i*20),i,art,doorRoots,liveDisplays,pal)
  const cars=await batchScene(root)
  const minus=await batchScene(doorRoots.minus)
  const plus=await batchScene(doorRoots.plus)
  cars.add(minus,plus)
  scene.add(cars)
  cars.traverse(o=>{
    if(o instanceof T.Mesh) {
      o.castShadow=false
      o.material=o.material.clone()
    }
  })
  await compressCanvases([cars])
  lightMaterials(cars,probes,true)
  // Attach live LED displays after batching/compression so they update dynamically.
  cars.add(liveDisplays)
  bendBasics(liveDisplays)
  findRouteUsers(art.routeScreen,liveDisplays)
  // Plug doors: step out, then slide apart.
  const doors=(open:number)=>{
    const out=.05*Math.min(1,open*5), slide=.62*Math.max(0,(open-.15)/.85)
    minus.position.set(out,0,-slide)
    plus.position.set(out,0,slide)
  }
  const setRoute=(term:string,doorLine:string)=>{
    drawDestination(art.destScreen,term)
    drawDoorDisplay(art.displayScreen,doorLine)
  }
  const setMap=(term:string,here:string,heading:number,lit:boolean)=>drawRouteMap(art.routeScreen,term,here,heading,lit)
  return {cars,doors,setRoute,setMap}
}

// Doors open soon after the train stops and close after the warning.
function doorOpening(p:ReturnType<typeof phase>) {
  const s=(a:number,b:number,x:number)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
  return s(p.arrived+1.4,p.arrived+3.6,p.u)*(1-s(p.departs-4.2,p.departs-1.9,p.u))
}

type TrainPair={
  cars:T.Group, back:T.Group
  doors:(open:number)=>void, backDoors:(open:number)=>void
  setRouteA:(t:string,d:string)=>void, setRouteB:(t:string,d:string)=>void
  setMapA:(t:string,h:string,hd:number,l:boolean)=>void, setMapB:(t:string,h:string,hd:number,l:boolean)=>void
}
// Two trains: towards 28 May and Xətai on the left track, towards
// Elmlər Akademiyası and Dərnəgül on the right, half a cycle apart.
// Supports lazy-loaded switching between modern violet 81-765 and retro blue 81-717.
export async function passingTrain(scene:T.Scene,probes:T.Data3DTexture) {
  const buildPair=async(livery:TrainModel):Promise<TrainPair>=>{
    const a=await consist(scene,probes,'Xətai',livery)
    await yieldPage()
    const b=await consist(scene,probes,'Dərnəgül',livery)
    b.cars.rotation.y=Math.PI
    return {
      cars:a.cars, back:b.cars,
      doors:a.doors, backDoors:b.doors,
      setRouteA:a.setRoute, setRouteB:b.setRoute,
      setMapA:a.setMap, setMapB:b.setMap,
    }
  }
  const cache:Partial<Record<TrainModel,TrainPair>>={}
  let activeModel:TrainModel=driver.model
  let loadingModel:TrainModel|null=null
  cache[activeModel]=await buildPair(activeModel)
  const ensureModel=(m:TrainModel)=>{
    if(cache[m] || loadingModel===m)return
    loadingModel=m
    void buildPair(m).then(pair=>{
      cache[m]=pair
      pair.cars.visible=false
      pair.back.visible=false
    }).catch(err=>console.error('train model',m,err)).finally(()=>{loadingModel=null})
  }
  window.addEventListener('metro-train-model',e=>{
    const m=(e as CustomEvent<TrainModel>).detail
    if(m==='81-765'||m==='81-717')ensureModel(m)
  })
  const half=phase(0).period/2
  // ?rail=seconds shifts the timetable, for screenshots.
  const offset=Number(new URLSearchParams(location.search).get('rail'))||0
  let announced=-1, announcedBack=-1, motorA=-1, motorB=-1, lastT=NaN, lastA=0, lastB=0, arrivedA=-1, arrivedB=-1
  let skip=0, lastRaw=NaN, toldNext=-1, toldHere=-1
  // Each train's own delay: time it spent braking or standing for someone on
  // its track. The timetable runs on, the train just runs that much later.
  // A driver sees a person on the line in the headlights (about 80 m), sounds
  // the horn and makes an emergency stop (about 1.3 m/s², some 65 m from line
  // speed). Too close and the train cannot stop: it hits them. Once stopped
  // it waits until the line ahead is clear, then pulls away again.
  let holdA=0, holdB=0
  const SIGHT=80, BRAKE=1.3, ACCEL=.9, LINE_SPEED=18
  const crew=[{scale:1,braking:false},{scale:1,braking:false}]
  const drive=(i:number,raw:number)=>{
    const c=crew[i], s=trains[i], side=i?1:-1, dir=i?-1:1
    const person=onTrack.active && Math.sign(onTrack.x)===side && s.front<1000
    const gap=person?(onTrack.z-s.front)*dir:Infinity
    const ahead=gap>-1 && gap<SIGHT
    if(ahead && !c.braking){
      c.braking=true
      window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'horn',x:s.x,z:s.front}}))
    }
    if(c.braking){
      c.scale=Math.max(0,c.scale-raw*BRAKE/LINE_SPEED)
      // Clear once they are off the track, behind the cab or well ahead.
      if(!person || gap<-1 || gap>SIGHT*1.6)c.braking=false
    }else c.scale=Math.min(1,c.scale+raw*ACCEL/LINE_SPEED)
    // Still moving when the cab reaches them.
    if(person && gap>-1 && gap<.6 && c.scale>.04 && Math.abs(s.shift)>1e-3){
      c.braking=false
      window.dispatchEvent(new CustomEvent('metro-hit',{detail:{track:i}}))
    }
    return c.scale
  }
  return (t:number)=>{
    // Fast-forward the tunnel part of a ride (never while the player drives).
    if(driver.active){ride.aboard=-1;ride.hurry=false}
    // Hold the timetable under black if a slow load outlasts the approach.
    if(ride.aboard>=0 && Number.isFinite(lastRaw)){
      if(ride.switching)skip-=t-lastRaw
      else if(ride.hurry)skip+=(t-lastRaw)*4
    }
    const raw=Number.isFinite(lastRaw)?Math.max(0,t-lastRaw):0
    lastRaw=t
    const now=t+offset+skip
    if(!driver.active){
      holdA+=raw*(1-drive(0,raw)); holdB+=raw*(1-drive(1,raw))
    }
    const nowA=now-holdA, nowB=now-holdB
    const st=currentStation()
    const p=phase(nowA)
    const q=phase(nowB+half)
    // 28 May westbound: every other train runs to İçərişəhər by Sahil, the
    // rest to Dərnəgül by Nizami. A train the player is in keeps its route.
    if(st.id==='28may' && ride.aboard!==1 && !(driver.active && driver.track===1)) branch28.toSahil=q.cycle%2!==0
    const r0=st.routes[0], r1=st.routes[1]
    const drv0=driver.active && driver.track===0
    const drv1=driver.active && driver.track===1
    // Show the station being approached until the train actually stops there;
    // display the current station while doors are open, and only advance to the
    // following station once doors start closing for departure.
    const doorLineFor=(route:typeof r0, ph:ReturnType<typeof phase>, driven:boolean)=>{
      if(driven){
        if(driver.front<STOP_Z-12)return `Növbəti stansiya: ${st.fullName}`
        if(driver.doorsOpen)return route.nextStation===st.id ? `Son stansiya: ${st.fullName}` : `Stansiya: ${st.fullName}`
        return route.nextStation===st.id ? `İstiqamət: ${route.terminus}` : `Növbəti stansiya: ${route.nextName}`
      }
      if(ph.u<ph.arrived)return `Növbəti stansiya: ${st.fullName}`
      if(ph.u<ph.departs-announce){
        return route.nextStation===st.id ? `Son stansiya: ${st.fullName}` : `Stansiya: ${st.fullName}`
      }
      return route.nextStation===st.id ? `İstiqamət: ${route.terminus}` : `Növbəti stansiya: ${route.nextName}`
    }
    const cur=cache[activeModel]!
    cur.setRouteA(r0.terminus,doorLineFor(r0,p,drv0))
    cur.setRouteB(r1.terminus,doorLineFor(r1,q,drv1))
    service.railNow=now
    if(p.u>=p.departs)service.lastDeparture=p.startOfCycle+p.departs
    // Route-aware door warning before track 0 pulls out, plus motor pull-away.
    // While aboard a train, suppress the opposite track's voice announcement.
    if(!drv0 && !driver.active && p.u>=p.departs-announce && p.u<p.departs && announced!==p.cycle){
      announced=p.cycle
      const next=st.routes[0].nextStation
      if(next!==st.id && (ride.aboard<0 || ride.aboard===0)){
        window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'next-'+next,x:-10.75,z:49.5-trainLength/2,inCar:ride.aboard===0}}))
      }
    }
    if(!drv0 && p.u>=p.departs-.4 && p.u<p.departs+1 && motorA!==p.cycle){
      motorA=p.cycle
      window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'depart-motor',x:-10.75,z:49.5-trainLength/2,inCar:ride.aboard===0}}))
    }
    // Blink twice a second while moving/closing toward a station; solid red when stopped there.
    const blink=Math.floor(t*2)%2===0
    const mapState=(route:typeof r0, ph:ReturnType<typeof phase>, driven:boolean)=>{
      if(driven){
        if(driver.front<STOP_Z-12)return {heading:0,lit:blink}
        if(driver.doorsOpen || route.nextStation===st.id)return {heading:0,lit:true}
        return {heading:1,lit:blink}
      }
      if(ph.u<ph.arrived)return {heading:0,lit:blink}
      if(ph.u<ph.departs-announce || route.nextStation===st.id)return {heading:0,lit:true}
      return {heading:1,lit:blink}
    }
    if(driver.model!==activeModel){
      ensureModel(driver.model)
      if(cache[driver.model]){
        const prevPair=cache[activeModel]!
        prevPair.cars.visible=false
        prevPair.back.visible=false
        activeModel=driver.model
      }
    }
    const pair=cache[activeModel]!
    const {cars,back,doors,backDoors,setMapA,setMapB}=pair
    const mA=mapState(r0,p,drv0)
    setMapA(r0.terminus,st.name,mA.heading,mA.lit)
    const front=drv0?driver.front:timetable(nowA)
    cars.position.set(-10.75,0,front)
    nose.value=front
    // The exterior nose and saloon partition intersect the full interior rig.
    const interior=driver.cameraMode===0 && driver.model==='81-765'
    cars.visible=front<1000 && !(drv0 && interior)
    doors(drv0?driver.doorAnim:doorOpening(p))
    if(!drv1 && !driver.active && q.u>=q.departs-announce && q.u<q.departs && announcedBack!==q.cycle){
      announcedBack=q.cycle
      const next=st.routes[1].nextStation
      if(next!==st.id && (ride.aboard<0 || ride.aboard===1)){
        window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'next-'+next,x:10.75,z:-49.5+trainLength/2,inCar:ride.aboard===1}}))
      }
    }
    if(!drv1 && q.u>=q.departs-.4 && q.u<q.departs+1 && motorB!==q.cycle){
      motorB=q.cycle
      window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'depart-motor',x:10.75,z:-49.5+trainLength/2,inCar:ride.aboard===1}}))
    }
    if(q.u>=q.departs)service.lastDepartureBack=nowB-(q.u-q.departs)
    const mB=mapState(r1,q,drv1)
    setMapB(r1.terminus,st.name,mB.heading,mB.lit)
    const other=drv1?driver.front:timetable(nowB+half)
    back.position.set(10.75,0,-other)
    // Real speeds for motion vectors: zero while standing at the platform.
    const dt=t-lastT
    trainMotion.speedA.value=dt>0&&front<1000&&lastA<1000?(front-lastA)/dt:0
    trainMotion.speedB.value=dt>0&&other<1000&&lastB<1000?-(other-lastB)/dt:0
    trainMotion.noseB.value=other<1000?-other:1e4
    // Publish both trains for boarding (world z of every door).
    const sA=trains[0], sB=trains[1]
    // Carry the rider through the timetable gap too, keeping their place in the car.
    sA.shift=ride.aboard===0 || front<1000&&lastA<1000 ? front-sA.front : 0
    const backFront=other<1000?-other:1e4
    sB.shift=ride.aboard===1 || other<1000&&lastB<1000 ? backFront-sB.front : 0
    sA.front=front; sB.front=backFront
    sA.open=drv0?driver.doorAnim:doorOpening(p); sB.open=drv1?driver.doorAnim:doorOpening(q)
    sA.doors=doorOffsets.map(o=>front+o); sB.doors=doorOffsets.map(o=>-other-o)
    sA.moving=Math.abs(sA.shift)>1e-4; sB.moving=Math.abs(sB.shift)>1e-4
    // In-car arrival melody + real Baku Metro announcement timed to finish
    // as the train brakes to a stop at the destination station.
    if(ride.aboard>=0 && !driver.active){
      const r=ride.aboard===0?p:q
      const dest=st.id
      const leads:Record<string,number>={
        nizami:5.5, elmler:11.5, ganclik:13.8, '28may':16.2,
        narimanov:10.2, ulduz:7.2, inshaatchilar:9.1,
        koroglu:11.2, qaraqarayev:11.9, neftchilar:11.0,
        xalqlar:12.1, ahmadli:11.2, haziaslanov:23.0,
        '20yanvar':7.6, memarecemi:16.0, nasimi:8.8,
        azadliq:11.0, darnagul:23.0,
        sahil:10.4, icherisheher:23.0, xatai:23.0,
      }
      const leadArrive=leads[dest]??10
      if(r.u>=r.arrived-leadArrive && r.u<r.arrived && toldHere!==r.cycle){
        toldHere=r.cycle
        window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'arrive-'+dest,x:trains[ride.aboard].x,z:trains[ride.aboard].front-50}}))
      }
    }
    void toldNext
    lastT=t; lastA=front; lastB=other
    // Piston wind ahead of a train entering the station.
    const gust=(nose:number,speed:number)=>Math.abs(speed)>2?Math.max(0,1-Math.abs(nose)/150)*Math.min(1,Math.abs(speed)/12):0
    wind.piston=Math.max(gust(front<1000?front+51:1e4,trainMotion.speedA.value),gust(other<1000?other+51:1e4,trainMotion.speedB.value))
    // Recorded arrival from a Baku platform, timed to end as the train stops.
    const lead=44.3
    if(!drv0 && !driver.active && p.u<p.arrived && arrivedA!==p.cycle && p.u>=Math.max(0,p.arrived-lead)){
      arrivedA=p.cycle
      window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'arrive',x:-10.75,z:-30,offset:lead-(p.arrived-p.u)}}))
    }
    if(!drv1 && !driver.active && q.u<q.arrived && arrivedB!==q.cycle && q.u>=Math.max(0,q.arrived-lead)){
      arrivedB=q.cycle
      window.dispatchEvent(new CustomEvent('metro-cue',{detail:{name:'arrive',x:10.75,z:30,offset:lead-(q.arrived-q.u)}}))
    }
    back.visible=other<1000 && !(drv1 && interior)
    backDoors(drv1?driver.doorAnim:doorOpening(q))
  }
}

// Seats in a whole train, in the train's own frame (x across, z along from
// the front, negative towards the back). The crowd uses these to sit people.
export function seatLayout() {
  const seats:{x:number,z:number,side:number}[]=[]
  for(let i=0;i<count;i++) for(const s of [-1,1]) for(const [a,b] of wallSpans()) {
    if((i===0 && a>7)||(i===count-1 && b<-7))continue
    const l=b-a-.36, c=(a+b)/2
    if(l<.8)continue
    const n=Math.floor(l/.47), w=l/n
    for(let k=0;k<n;k++)seats.push({x:s*1.0,z:-10-20*i+c-l/2+w*(k+.5),side:s})
  }
  return seats
}
// Vertical grab poles at both ends of every bench (car frame, as seatLayout):
// people standing in a vestibule hold one. `out` points from the bench into
// the vestibule.
export function bayPoles() {
  const poles:{x:number,z:number,out:number}[]=[]
  for(let i=0;i<count;i++) for(const s of [-1,1]) for(const [a,b] of wallSpans()) {
    if((i===0 && a>7)||(i===count-1 && b<-7))continue
    const l=b-a-.36, c=(a+b)/2
    if(l<.8)continue
    for(const e of [-1,1])poles.push({x:s*.82,z:-10-20*i+c+e*(l/2+.06),out:e})
  }
  return poles
}
