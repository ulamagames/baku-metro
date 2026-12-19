import * as T from 'three'
import { label, paint, block, obstacles } from './parts'
import { lightMaterials } from './materials'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// A passenger waiting on the platform, built after a photo: a broad-
// shouldered young man (about 1.80 m) in a black Replay T-shirt with a
// conference lanyard, loose grey joggers, white trainers and a watch,
// hands clasped in front of him.
const skin=paint(0xb27a62,.6,0)
const shirt=paint(0x1c1917,.85,0)
const joggers=paint(0x7b797c,.9,0)
const hair=paint(0x2b2724,.9,0)
const shoe=paint(0xefefed,.5,0)
const sole=paint(0xcfcfcb,.6,0)
const strap=paint(0x283044,.6,.05)

function limb(g:T.Object3D, mat:T.Material, a:T.Vector3, b:T.Vector3, r0:number, r1:number) {
  const len=a.distanceTo(b)
  const geo=new T.CylinderGeometry(r1,r0,len,14,1)
  const m=new T.Mesh(geo,mat)
  m.position.copy(a).add(b).multiplyScalar(.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
  g.add(m)
  for (const [p,r] of [[a,r0],[b,r1]] as const) {
    const j=new T.Mesh(new T.SphereGeometry(r,14,10),mat)
    j.position.copy(p)
    g.add(j)
  }
}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Torso as a lathe: hips, waist, broad chest and shoulders, squashed front to back.
function torso(mat:T.Material) {
  const pts=[[0,.86],[.19,.88],[.2,.98],[.19,1.08],[.21,1.2],[.235,1.32],[.24,1.4],[.22,1.46],[.15,1.5],[.07,1.52],[0,1.52]]
    .map(([r,y])=>new T.Vector2(r,y))
  const g=new T.LatheGeometry(pts,28)
  g.scale(1,1,.58)
  return new T.Mesh(g,mat)
}

// Head: the front half carries the photo projected straight on, the back
// half is hair. The jaw is a little narrower than the skull.
function head(map:T.Texture) {
  const r=.115, g=new T.Group()
  const front=new T.SphereGeometry(r,40,32,0,Math.PI)
  const p=front.attributes.position, uv=front.attributes.uv
  for (let i=0;i<p.count;i++) {
    const y=p.getY(i)
    if (y<0) p.setX(i,p.getX(i)*(1+y/r*.18))
    // The photo covers the whole front, hairline to chin.
    uv.setXY(i,.5+p.getX(i)/(2*r)*1.05,.47+p.getY(i)/(2*r)*1.02)
  }
  front.computeVertexNormals()
  const face=new T.Mesh(front,new T.MeshStandardMaterial({map,roughness:.62}))
  const back=new T.Mesh(new T.SphereGeometry(r,32,24,Math.PI,Math.PI),hair)
  // Short hair on top, slightly fuller at the crown.
  const cap=new T.Mesh(new T.SphereGeometry(r*1.03,32,16,0,Math.PI*2,0,Math.PI*.3),hair)
  cap.position.set(0,.004,-.012)
  cap.rotation.x=-.25
  g.add(face,back,cap)
  for (const s of [-1,1]) {
    const ear=new T.Mesh(new T.SphereGeometry(.022,10,8),skin)
    ear.scale.set(.6,1.3,1)
    ear.position.set(s*r*.98,-.005,-.01)
    g.add(ear)
  }
  g.scale.set(.95,1.12,1)
  return g
}

export async function waitingPassenger(root:T.Group, x:number, z:number, facing:number) {
  const g=new T.Group()
  g.position.set(x,0,z)
  g.rotation.y=facing
  root.add(g)
  // Loose joggers and white trainers.
  for (const s of [-1,1]) {
    limb(g,joggers,V(s*.1,.9,0),V(s*.105,.48,.01),.085,.072)
    limb(g,joggers,V(s*.105,.48,.01),V(s*.11,.1,0),.07,.06)
    const foot=new T.Mesh(new T.CapsuleGeometry(.05,.17,6,12),shoe)
    foot.rotation.x=Math.PI/2
    foot.scale.set(1.15,1,.75)
    foot.position.set(s*.11,.045,.05)
    g.add(foot)
    const base=new T.Mesh(new T.BoxGeometry(.115,.02,.28),sole)
    base.position.set(s*.11,.01,.05)
    g.add(base)
  }
  g.add(torso(shirt))
  // Arms: short sleeves over broad upper arms, forearms meeting in front.
  for (const s of [-1,1]) {
    limb(g,shirt,V(s*.22,1.42,0),V(s*.27,1.22,.01),.07,.066)
    limb(g,skin,V(s*.27,1.22,.01),V(s*.26,1.04,.04),.055,.05)
    limb(g,skin,V(s*.26,1.04,.04),V(s*.06,.97,.15),.048,.04)
    const hand=new T.Mesh(new T.SphereGeometry(.05,12,10),skin)
    hand.scale.set(1.1,.8,1.2)
    hand.position.set(s*.035,.965,.165)
    g.add(hand)
  }
  // Watch on the left wrist, blue wristband on the right.
  const watch=new T.Mesh(new T.TorusGeometry(.044,.012,8,16),paint(0x9aa0a8,.25,.85))
  watch.position.set(.1,.99,.135); watch.rotation.set(0,Math.PI/2-.4,0)
  g.add(watch)
  const band=new T.Mesh(new T.TorusGeometry(.043,.01,8,16),paint(0x3a86e0,.4,.1))
  band.position.set(-.1,.99,.135); band.rotation.set(0,-Math.PI/2+.4,0)
  g.add(band)
  // Replay logo on the chest.
  const logo=label(256,96,c=>{
    c.clearRect(0,0,256,96)
    c.fillStyle='#ffffff'; c.textBaseline='middle'
    c.beginPath(); c.arc(34,48,22,0,Math.PI*2); c.fill()
    c.fillStyle='#1c1917'; c.font='800 28px Arial'; c.fillText('R',24,49)
    c.fillStyle='#ffffff'; c.font='700 38px Arial'; c.fillText('Replay',66,50)
  })
  logo.alphaTest=.5
  const l=new T.Mesh(new T.PlaneGeometry(.15,.056),logo)
  l.position.set(.1,1.36,.137); l.rotation.y=.25
  g.add(l)
  // Lanyard and badge.
  for (const s of [-1,1]) limb(g,strap,V(s*.075,1.5,.06),V(s*.025,1.13,.14),.008,.008)
  const badge=label(160,220,c=>{
    c.fillStyle='#f4f4f4'; c.fillRect(0,0,160,220)
    c.fillStyle='#2a3270'; c.fillRect(0,0,160,60)
    c.fillStyle='#1d2230'; c.font='700 26px Arial'; c.textAlign='center'; c.fillText('Startup',80,130)
    c.fillStyle='#222'; c.fillRect(110,160,36,36)
  })
  const b=new T.Mesh(new T.PlaneGeometry(.075,.105),badge)
  b.position.set(0,1.08,.145)
  g.add(b)
  // Thick neck and the head.
  limb(g,skin,V(0,1.49,0),V(0,1.56,.01),.064,.06)
  const map=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'mosaics/npc-head.jpg')
  map.colorSpace=T.SRGBColorSpace
  const h=head(map)
  h.position.set(0,1.665,.02)
  g.add(h)
  block(x,z,.55,.45,1.9)
}

// The passenger as a full 3D model (portret.glb, ~1.80 m, feet at y = 0,
// facing +z), standing on the platform.
export async function portraitPassenger(root:T.Group, x:number, z:number, facing:number) {
  const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'mosaics/Xaliq.glb')
  const g=gltf.scene
  g.position.set(x,0,z)
  g.rotation.y=facing
  g.traverse(o=>{
    if(o instanceof T.Mesh && !(o.material instanceof T.MeshStandardMaterial)){
      const m=o.material as T.MeshBasicMaterial
      o.material=new T.MeshStandardMaterial({color:m.color,map:m.map,roughness:.7})
    }
  })
  root.add(g)
  block(x,z,.6,.5,1.9)
}

// Spawn our rigged hero NPC (Xaliq.glb) in the central hall with his smooth Idle loop,
// lit by the station probes and unaffected by station switches or initial load time.
export function spawnHeroNpc(scene:T.Scene, probes:T.Data3DTexture, x=1.8, z=14.0, facing=-.12) {
  let mixer:T.AnimationMixer|null=null
  const loader=new GLTFLoader()
  void loader.loadAsync(import.meta.env.BASE_URL+'mosaics/Xaliq.glb').then(gltf=>{
    const g=gltf.scene
    g.position.set(x,0,z)
    g.rotation.y=facing
    g.traverse(o=>{
      if(o instanceof T.Mesh){
        o.castShadow=false
        o.frustumCulled=false
        if(!(o.material instanceof T.MeshStandardMaterial)){
          const m=o.material as T.MeshBasicMaterial
          o.material=new T.MeshStandardMaterial({color:m.color,map:m.map,roughness:.7})
        }
      }
    })
    scene.add(g)
    lightMaterials(g,probes,true)
    obstacles.push({x,z,w:.3,d:.25,height:1.9,station:false})
    const idle=gltf.animations.find(a=>a.name==='Idle')??gltf.animations[0]
    if(idle){
      mixer=new T.AnimationMixer(g)
      mixer.clipAction(idle).play()
    }
  }).catch(err=>console.error('hero npc',err))
  return (dt:number)=>{mixer?.update(dt)}
}
