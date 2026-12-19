import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { obstacles } from './parts'
import { lightMaterials } from './materials'
import { trains } from './train'

// Xaliq: a passenger who lives in the station. The model (Xaliq.glb) comes
// as separate body parts, so he is rigged here by grouping them around hip,
// shoulder and neck pivots and animated procedurally: breathing, shifting
// weight, turning to look at you or at an arriving train, walking along a
// route, boarding the train towards Dərnəgül and later coming back down the
// escalator to wait again.

type Part = 'hips'|'torso'|'head'|'legL'|'legR'
// Which body part each mesh of Xaliq.glb (v3) moves with. Names ending in
// -1 are on the figure's right (x < 0), names ending in 1 on its left.
function partOf(name:string, centreX:number):Part {
  if (/^(Portrait|Ear)/.test(name)) return 'head'
  if (/^(Neck|Tee|Sleeve|CrossedArm|Finger|Thumb)/.test(name)) return 'torso'
  if (/^(Sneaker|Lace)/.test(name)) return centreX<0?'legL':'legR'
  return 'hips'
}
const PIVOT:Record<Part,T.Vector3> = {
  hips:new T.Vector3(0,0,0),
  torso:new T.Vector3(-.03,.9,0),
  head:new T.Vector3(.02,1.5,0),
  legL:new T.Vector3(-.12,.88,0),
  legR:new T.Vector3(.12,.88,0),
}

const WAIT={x:7.9,z:12}
// From the foot of the escalators down the central hall, out through a
// passage to the waiting spot by the right-hand platform edge.
const ARRIVAL=[{x:0,z:44.5},{x:0,z:14},{x:3.2,z:12.1},{x:6.2,z:12.1},WAIT]
const walkSpeed=1.25
// Strolls from the waiting spot, each ending at something to look at.
const STROLLS=[
  [{x:7.9,z:20},{x:7.9,z:28}],
  [{x:6.2,z:12.1},{x:3.2,z:12.1},{x:3.1,z:8.8}],
  [{x:7.9,z:0},{x:8.2,z:-12}],
  [{x:7.9,z:30},{x:8.4,z:44}],
]
const {damp,clamp}=T.MathUtils
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

export async function passenger(scene:T.Scene, probes:T.Data3DTexture) {
  const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'mosaics/Xaliq.glb')
  const root=new T.Group()
  const groups={} as Record<Part,T.Group>
  for (const k of Object.keys(PIVOT) as Part[]) {
    const g=new T.Group()
    g.position.copy(PIVOT[k])
    groups[k]=g
  }
  root.add(groups.hips)
  groups.hips.add(groups.torso,groups.legL,groups.legR)
  groups.torso.add(groups.head)
  // Parent pivots are nested: express each pivot relative to its parent.
  groups.head.position.sub(PIVOT.torso)
  const meshes:T.Mesh[]=[]
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  // The joggers are one mesh: split it into two legs below the crotch.
  for (const m of [...meshes]) {
    if (!/^Joggers/.test(m.name)) continue
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
    const pos=geo.attributes.position
    const sides:[number[],number[],number[]]=[[],[],[]]
    for (let i=0;i<pos.count;i+=3) {
      const cx=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3, cy=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3
      const k=cy>.78?2:cx<0?0:1
      for (let j=0;j<3;j++) sides[k].push(i+j)
    }
    const names=['JoggersL','JoggersR','JoggersTop']
    sides.forEach((ids,k)=>{
      const g=new T.BufferGeometry()
      for (const [n,a] of Object.entries(geo.attributes)) {
        const src=a as T.BufferAttribute, out=new Float32Array(ids.length*src.itemSize)
        ids.forEach((id,i)=>{for(let c=0;c<src.itemSize;c++)out[i*src.itemSize+c]=src.getComponent(id,c)})
        g.setAttribute(n,new T.BufferAttribute(out,src.itemSize))
      }
      const part=new T.Mesh(g,m.material)
      part.name=names[k]
      m.parent!.add(part)
      part.position.copy(m.position); part.quaternion.copy(m.quaternion); part.scale.copy(m.scale)
      meshes.push(part)
    })
    m.removeFromParent()
    meshes.splice(meshes.indexOf(m),1)
  }
  gltf.scene.updateMatrixWorld(true)
  for (const m of meshes) {
    m.geometry.computeBoundingBox()
    const cx=m.geometry.boundingBox!.getCenter(new T.Vector3()).applyMatrix4(m.matrixWorld).x
    const part=m.name==='JoggersL'?'legL':m.name==='JoggersR'?'legR':partOf(m.name,cx)
    const g=groups[part]
    m.updateWorldMatrix(true,false)
    const world=m.matrixWorld.clone()
    // Re-express the part around its pivot.
    const pivot=new T.Vector3()
    groups[part].updateWorldMatrix(true,false)
    pivot.setFromMatrixPosition(groups[part].matrixWorld)
    m.removeFromParent()
    m.matrix.copy(world).premultiply(new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z))
    m.matrix.decompose(m.position,m.quaternion,m.scale)
    if (!(m.material instanceof T.MeshStandardMaterial)) {
      const old=m.material as T.MeshBasicMaterial
      m.material=new T.MeshStandardMaterial({color:old.color,map:old.map,roughness:.7})
    }
    g.add(m)
  }
  scene.add(root)
  lightMaterials(root,probes,true)

  // A moving collision box for the player.
  const body={x:WAIT.x,z:WAIT.z,w:.28,d:.25,height:1.9}
  obstacles.push(body)

  type Mode='wait'|'toTrain'|'aboard'|'away'|'arrive'
  let mode:Mode='wait'
  let x=WAIT.x, z=WAIT.z, heading=Math.PI/2, gait=0, speed=0
  let route:{x:number,z:number}[]=[]
  let headYaw=0, glance=0, nextGlance=4, awayUntil=0, seat=0, nextStroll=12
  const look=new T.Vector3()

  function walkTo(t:number, dt:number){
    const target=route[0]
    if(!target){speed=damp(speed,0,6,dt);return true}
    const dx=target.x-x, dz=target.z-z, d=Math.hypot(dx,dz)
    if(d<.08){route.shift();return route.length===0}
    speed=damp(speed,walkSpeed,4,dt)
    const step=Math.min(d,speed*dt)
    x+=dx/d*step; z+=dz/d*step
    heading+=wrap(Math.atan2(dx,dz)-heading)*Math.min(1,dt*6)
    void t
    return false
  }

  return (dt:number, t:number, player:{x:number,z:number,y:number}) => {
    const train=trains[1]
    const doorOpen=train.open>.85 && train.front<1000
    if (mode==='wait') {
      speed=damp(speed,0,6,dt)
      // Stretch his legs: now and then stroll to look at a mosaic, the
      // network map or the clock, then come back to the platform edge.
      if (!route.length && t>nextStroll) {
        const spot=STROLLS[Math.floor(Math.random()*STROLLS.length)]
        route=[...spot.map(p=>({...p})),...spot.slice(0,-1).reverse().map(p=>({...p})),{...WAIT}]
        nextStroll=t+40+Math.random()*30
      }
      // When the Dərnəgül train opens its doors, walk to the nearest door.
      if (doorOpen) {
        const door=train.doors.reduce((a,b)=>Math.abs(b-z)<Math.abs(a-z)?b:a)
        seat=door
        route=[{x:8.9,z:door},{x:10.4,z:door}]
        mode='toTrain'
      }
    } else if (mode==='toTrain') {
      if (!doorOpen && Math.abs(x-10.4)>.2) {mode='wait';route=[{x:WAIT.x,z:WAIT.z}]}
      if (walkTo(t,dt)) mode='aboard'
    } else if (mode==='aboard') {
      // Ride with the car, facing the doors, until it is gone.
      z+=train.shift
      speed=0
      heading+=wrap(-Math.PI/2-heading)*Math.min(1,dt*3)
      if (Math.abs(z)>120 || train.front>=1000) {mode='away';awayUntil=t+35}
    } else if (mode==='away') {
      if (t>awayUntil) {x=ARRIVAL[0].x;z=ARRIVAL[0].z;route=ARRIVAL.slice(1).map(p=>({...p}));mode='arrive';heading=Math.PI}
    } else if (mode==='arrive') {
      if (walkTo(t,dt)) mode='wait'
    }
    if (mode==='wait' && route.length) walkTo(t,dt)
    // Settle facing the track while waiting.
    if (mode==='wait' && !route.length) heading+=wrap(Math.PI/2-heading)*Math.min(1,dt*1.5)

    // Body animation.
    const moving=speed>.05
    gait+=dt*speed*5.2
    const swing=moving?Math.sin(gait)*.42*Math.min(1,speed/walkSpeed):0
    groups.legL.rotation.x=damp(groups.legL.rotation.x,swing,12,dt)
    groups.legR.rotation.x=damp(groups.legR.rotation.x,-swing,12,dt)
    const breath=Math.sin(t*1.35)
    const shift=moving?0:Math.sin(t*.23)*.012
    groups.hips.position.y=moving?Math.abs(Math.cos(gait))*.025-.012:0
    groups.hips.position.x=shift
    groups.torso.rotation.z=moving?Math.sin(gait)*.035:Math.sin(t*.23)*.02
    groups.torso.rotation.x=(moving?.05:0)+breath*.006
    groups.torso.scale.set(1+breath*.004,1,1+breath*.006)
    // Look at the player when near, otherwise now and then towards the tunnel
    // the train comes from.
    look.set(player.x-x,0,player.z-z)
    const near=look.length()<5 && Math.abs(player.y)<3 && mode!=='away'
    if (t>nextGlance) {glance=glance?0:1;nextGlance=t+(glance?2.5:6+Math.random()*6)}
    let want=0
    if (near) want=wrap(Math.atan2(look.x,look.z)-heading)
    else if (glance && mode==='wait') want=wrap(Math.atan2(0,-1)-heading)
    headYaw=damp(headYaw,clamp(want,-1.1,1.1),4,dt)
    groups.head.rotation.y=headYaw*.75
    groups.torso.rotation.y=headYaw*.2
    root.visible=mode!=='away'
    root.position.set(x,0,z)
    root.rotation.y=heading
    body.x=root.visible?x:1e4
    body.z=z
    void seat
  }
}
