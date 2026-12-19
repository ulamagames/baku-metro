import * as T from 'three'
import { box, label, paint, rod, slab, ball, block } from './parts'

// A passenger waiting on the platform, built after a photo: black T-shirt
// with the Replay logo and a conference lanyard, grey joggers, white
// trainers, a wristwatch, hands clasped in front.
export async function waitingPassenger(root:T.Group, x:number, z:number, facing:number) {
  const skin=paint(0xb9826a,.6,0)
  const shirt=paint(0x1d1a18,.8,0)
  const joggers=paint(0x7a787b,.85,0)
  const hair=paint(0x2e2a27,.9,0)
  const shoe=paint(0xeeeeec,.5,0)
  const strap=paint(0x2c3040,.6,.05)
  const g=new T.Group()
  g.position.set(x,0,z)
  g.rotation.y=facing
  root.add(g)
  // Legs and trainers.
  for (const s of [-1,1]) {
    slab(g,joggers,s*.11,.47,0,.17,.86,.19,.07)
    slab(g,joggers,s*.11,.1,0,.15,.12,.17,.05)
    slab(g,shoe,s*.11,.04,.05,.12,.08,.3,.04)
  }
  slab(g,joggers,0,.92,0,.4,.16,.24,.07)
  // Torso and short sleeves.
  slab(g,shirt,0,1.25,0,.44,.56,.25,.1)
  for (const s of [-1,1]) {
    slab(g,shirt,s*.27,1.42,0,.16,.22,.18,.07)
    // Arms bending in to the clasped hands.
    rod(g,skin,s*.28,1.3,0,s*.24,1.03,.06,.045,10)
    rod(g,skin,s*.24,1.03,.06,s*.05,.96,.13,.04,10)
  }
  ball(g,skin,0,.95,.14,.08,.06,.06)
  box(g,paint(0x8d939b,.25,.85),.08,.98,.12,.05,.035,.06)
  box(g,paint(0x3b7fd6,.4,.1),-.09,.98,.12,.05,.02,.05)
  // Replay logo on the chest.
  const logo=label(256,96,c=>{
    c.clearRect(0,0,256,96)
    c.fillStyle='#ffffff'; c.font='700 40px Arial'; c.textBaseline='middle'
    c.beginPath(); c.arc(34,48,22,0,Math.PI*2); c.fill()
    c.fillStyle='#1d1a18'; c.font='800 28px Arial'; c.fillText('R',24,49)
    c.fillStyle='#ffffff'; c.font='700 38px Arial'; c.fillText('Replay',66,50)
  })
  logo.alphaTest=.5
  const l=new T.Mesh(new T.PlaneGeometry(.17,.064),logo)
  l.position.set(.1,1.37,.127)
  g.add(l)
  // Lanyard and badge.
  for (const s of [-1,1]) rod(g,strap,s*.09,1.52,.1,s*.03,1.16,.13,.009,5)
  const badge=label(160,220,c=>{
    c.fillStyle='#f4f4f4'; c.fillRect(0,0,160,220)
    c.fillStyle='#2a3270'; c.fillRect(0,0,160,60)
    c.fillStyle='#1d2230'; c.font='700 26px Arial'; c.textAlign='center'; c.fillText('Startup',80,130)
    c.fillStyle='#222'; c.fillRect(110,160,36,36)
  })
  const b=new T.Mesh(new T.PlaneGeometry(.08,.11),badge)
  b.position.set(0,1.1,.135)
  g.add(b)
  // Neck, head, hair and the face from the photo.
  rod(g,skin,0,1.52,0,0,1.6,0,.055,10)
  ball(g,skin,0,1.72,0,.1,.125,.11)
  ball(g,hair,0,1.79,-.01,.104,.08,.112)
  for (const s of [-1,1]) ball(g,skin,s*.1,1.71,0,.02,.035,.02)
  const map=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'mosaics/npc-face.png')
  map.colorSpace=T.SRGBColorSpace
  const face=new T.Mesh(new T.PlaneGeometry(.19,.24),new T.MeshStandardMaterial({map,transparent:true,roughness:.6,depthWrite:false}))
  face.position.set(0,1.71,.108)
  g.add(face)
  block(x,z,.5,.5,1.9)
}
