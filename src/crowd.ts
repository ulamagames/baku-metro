import * as T from 'three'
import { isMobile } from './device'
import { stationState } from './stations'
import { loadPeople, REAL_PEOPLE } from './humans'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { obstacles } from './parts'
import { lightMaterials } from './materials'
import { texture, uv, float } from 'three/tsl'
import { trains, seatLayout, bayPoles, ride as playerRide } from './train'
import { driver } from './driver'
import { soundSources } from './soundSources'
import { hall, passageCentres, pylonCentres } from './baku'
import { turnHead, holdPhone, makePhone } from './crowdLife'
import { NIZAMI_ESCALATOR as escalator, nizamiHeightAt as heightAt, nizamiLower as lower, nizamiUpper as upper } from './escalator'

// A crowd of passengers built from two bodies, a man and a woman
// (Quaternius, CC0), with Idle, Walk, SitDown, Seated and StandUp clips,
// each passenger dressed and coloured differently. The nearest
// people are full skinned clones driven by the animations; everyone else is
// drawn instanced, each body part following its bone, from tables of bone
// poses sampled at 30 fps. People come down the escalators, wait on the
// platforms, sit, wander to look at the mosaics, get bored, board and leave
// on trains, arrive on trains, and go back up. How busy it is rises and falls.

type Clip='Idle'|'Walk'|'SitDown'|'Seated'|'StandUp'|'Idle2'|'Idle4'|'Idle5'|'Walk2'
const CLIPS:Clip[]=['Idle','Walk','SitDown','Seated','StandUp']
const LOOP:Record<Clip,boolean>={Idle:true,Walk:true,SitDown:false,Seated:true,StandUp:false,Idle2:true,Idle4:true,Idle5:true,Walk2:true}
// Real people have several ways of standing and walking; each person keeps
// their own walk and picks a way of standing each time they stop.
const IDLES:Clip[]=REAL_PEOPLE?['Idle','Idle2','Idle4']:['Idle']
const WALKS:Clip[]=REAL_PEOPLE?['Walk','Walk2']:['Walk']
const ALL_CLIPS:Clip[]=REAL_PEOPLE?[...CLIPS,'Idle2','Idle4','Walk2']:CLIPS
// Measured from the clips: walk speed at 1x, seat height, and how far behind
// the origin the seat is when seated.
const STRIDE=.96, SEAT_H=.44, SEAT_BACK=.33, SIT_TIME=1.5
const FPS=30, NEAR=8

// Everyone is built from one model, so dress each passenger differently:
// a top, trousers and shoes from what people wear on the Baku Metro.
const TOPS=['#1c1c1f','#f1efe9','#2d4a7a','#7a1f2b','#3f5a3a','#c9b48c','#5b5f66','#1f3d5c','#d97b3a','#8a8fa0','#ece0c8','#4a2f45','#2a6f73','#b23a3a']
const BOTTOMS=['#2b2e33','#1d2a44','#3b4a68','#5a5048','#1a1a1c','#7a7468','#2f3b2e','#c9bda4']
const SHOES=['#f2f2ef','#1b1b1c','#6b4a32','#d9d6cf','#2f3542']
type Outfit={top:T.Color,bottom:T.Color,shoe:T.Color,skin:T.Color,hair:T.Color}
const HAIR=['#2a1d16','#1a1412','#3b2a1e','#4a3426','#6b5240','#8a8784','#c9b08a']
// Skin tones (the bodies' own texture is a single dark tone).
const SKINS=['#e9c4a6','#dcb08e','#c99674','#f1d3bd','#b98463','#d6a582','#a87256']
const part=(name:string)=>/^(Tee|Sleeve)/.test(name)?'top':/^Joggers/.test(name)?'bottom':/^(Sneaker|Lace)/.test(name)?'shoe':/^Skin/.test(name)?'skin':/^Hair/.test(name)?'hair':null
function outfitFor(k:number):Outfit{
  const r=(n:number)=>((Math.sin(k*12.9898+n*78.233)*43758.5453)%1+1)%1
  const pick=(list:string[],n:number)=>new T.Color(list[Math.floor(r(n)*list.length)])
  return {top:pick(TOPS,1),bottom:pick(BOTTOMS,2),shoe:pick(SHOES,3),skin:pick(SKINS,4),hair:pick(HAIR,5)}
}
// Plain cloth: the texture would multiply the colour back to the model's own.
function dressable(m:T.Material, key:string){
  const mat=m as T.MeshStandardMaterial
  if(key==='hair'){mat.color.set('#ffffff')}
  else if(key==='skin'){mat.map=null;mat.color.set('#ffffff');mat.roughness=.6}
  else {mat.map=null;mat.color.set('#ffffff')}
  mat.needsUpdate=true
}

type Piece={geometry:T.BufferGeometry,material:T.Material,bone:number,pre:T.Matrix4}
// Split each skinned mesh by triangle into rigid pieces that follow the
// bone with the most weight, with geometry in bind space.
function rigidPieces(root:T.Object3D, bones:T.Bone[]):Piece[] {
  root.updateMatrixWorld(true)
  const out=new Map<string,{bone:number,material:T.Material,pre:T.Matrix4,p:number[],n:number[],u:number[]}>()
  const v=new T.Vector3(), n=new T.Vector3(), nm=new T.Matrix3()
  root.traverse(o=>{
    if (!(o instanceof T.SkinnedMesh)) return
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    const pos=g.attributes.position, nor=g.attributes.normal, uv=g.attributes.uv
    const si=g.attributes.skinIndex, sw=g.attributes.skinWeight
    const pre=o.matrixWorld.clone().multiply(o.bindMatrixInverse)
    nm.getNormalMatrix(o.bindMatrix)
    const local=o.skeleton.bones.map(b=>bones.indexOf(b))
    for (let i=0;i<pos.count;i+=3) {
      const w=new Map<number,number>()
      for (let j=0;j<3;j++) for (let c=0;c<4;c++) {
        const b=local[si.getComponent(i+j,c)]
        w.set(b,(w.get(b)??0)+sw.getComponent(i+j,c))
      }
      // Joint triangles go to both bones they bend between, so the rigid
      // pieces overlap at knees and elbows instead of opening a crack.
      const ranked=[...w.entries()].sort((a,b)=>b[1]-a[1])
      const mat=(Array.isArray(o.material)?o.material[0]:o.material) as T.Material
      for (const [bone] of ranked.filter(([,x],k)=>k===0||x>=.9)) {
        const key=bone+'/'+mat.uuid+'/'+pre.elements.map(x=>x.toFixed(4)).join(',')
        if (!out.has(key)) out.set(key,{bone,material:mat,pre,p:[],n:[],u:[]})
        const b=out.get(key)!
        for (let j=0;j<3;j++) {
          v.fromBufferAttribute(pos,i+j).applyMatrix4(o.bindMatrix); b.p.push(v.x,v.y,v.z)
          if (nor) {n.fromBufferAttribute(nor,i+j).applyMatrix3(nm).normalize(); b.n.push(n.x,n.y,n.z)} else b.n.push(0,1,0)
          b.u.push(uv?uv.getX(i+j):0,uv?uv.getY(i+j):0)
        }
      }
    }
  })
  return [...out.values()].map(b=>{
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(b.u,2))
    return {geometry,material:b.material,bone:b.bone,pre:b.pre}
  })
}

// Bone matrices (bone.matrixWorld · boneInverse) for every clip at 30 fps.
function sampleClips(root:T.Object3D, clips:T.AnimationClip[], bones:T.Bone[], inverses:T.Matrix4[]) {
  const tables={} as Record<Clip,{frames:number,m:Float32Array}>
  const mixer=new T.AnimationMixer(root)
  const tmp=new T.Matrix4()
  for (const name of CLIPS) {
    const clip=clips.find(c=>c.name===name)!
    const action=mixer.clipAction(clip).play()
    const frames=Math.ceil(clip.duration*FPS)+1
    const m=new Float32Array(frames*bones.length*16)
    for (let f=0;f<frames;f++) {
      mixer.setTime(Math.min(clip.duration,f/FPS))
      root.updateMatrixWorld(true)
      bones.forEach((b,i)=>tmp.multiplyMatrices(b.matrixWorld,inverses[i]).toArray(m,(f*bones.length+i)*16))
    }
    action.stop()
    tables[name]={frames,m}
  }
  return tables
}

type Mode='pool'|'descend'|'walk'|'idle'|'sit'|'stand'|'ascend'|'aboard'
type Goal='wait'|'browse'|'leave'|'board'|'boardWait'|'seat'|'roam'|'exitCar'|'takeSpot'
type Agent={
  mode:Mode, x:number, y:number, z:number, heading:number, speed:number, scale:number, pace:number,
  route:{x:number,z:number}[], goal:Goal, side:number, until:number, gait:number,
  sit:number, seatKey:string, seatFrom:{x:number,z:number}|null, seatTo:{x:number,z:number,h:number}|null,
  train:number, offX:number, offZ:number, offH:number, lane:number, door:number,
  headYaw:number, lookAt:number, nextLook:number, born:number, bored:number,
  clip:Clip, clipT:number, prev:Clip, prevT:number, blend:number, idleClip:Clip, walkClip:Clip, tempo:number,
  sitT0:number, pendingSit:number, standT0:number, rise:number, after:(()=>void)|null,
  // Small talk: the people (indices) this one stands with, and until when.
  mates:number[], chatUntil:number,
  // A phone in hand now and then (0..1 eased), which hand, and how keen.
  phone:number, phoneOn:boolean, phoneHand:number, phoneLike:number, phoneUntil:number,
  // Turns to see the train coming; when the way of standing next changes.
  curious:boolean, nextIdle:number,
}

const {clamp,damp,lerp}=T.MathUtils
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const rnd=(a:number,b:number)=>a+Math.random()*(b-a)
const pick=<X,>(xs:X[])=>xs[Math.floor(Math.random()*xs.length)]
const WALK=1.05

// Where things are, in station coordinates.
const zone=(x:number)=>Math.abs(x)<4.45?0:Math.sign(x)
const nearestPassage=(z:number)=>passageCentres.reduce((a,b)=>Math.abs(b-z)<Math.abs(a-z)?b:a)
function path(from:{x:number,z:number}, to:{x:number,z:number}) {
  const pts:{x:number,z:number}[]=[]
  const fz=zone(from.x), tz=zone(to.x)
  if (fz===0 && from.z>42.6) pts.push({x:clamp(from.x,-2.5,2.5),z:41.3})
  if (fz!==tz) {
    if (fz!==0) {const pc=nearestPassage(from.z)+rnd(-.6,.6); pts.push({x:fz*7,z:pc},{x:fz*3.8,z:pc})}
    if (tz!==0) {const pc=nearestPassage(to.z)+rnd(-.6,.6); pts.push({x:tz*3.8,z:pc},{x:tz*7,z:pc})}
  }
  if (tz===0 && to.z>42.6) pts.push({x:clamp(to.x,-2.5,2.5),z:41.3})
  pts.push(to)
  return pts
}

// Fold-down seats on the platforms (the first pylon's are for staff).
const platformSeats:{key:string,x:number,z:number,h:number}[]=[]
for (const s of [-1,1]) pylonCentres.forEach((pc,i)=>{
  if (i===0) return
  for (let k=0;k<3;k++) platformSeats.push({key:`p${s}${i}${k}`,x:s*(hall.pylon+.3),z:pc+(k-1)*.56,h:s>0?Math.PI/2:-Math.PI/2})
})
const trainSeats=seatLayout()
const trainPoles=bayPoles()

const params=new URLSearchParams(location.search)
// People standing about look alive: friends talking in twos and threes, heads
// turning, phones out, everyone watching the train come in and stepping back
// from the edge. ?noLife turns all of it off.
const LIVELY=!params.has('noLife')
const baku=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
// How many people are in the station by the clock in Baku, smoothly through
// the day. The metro runs 06:00 to midnight: empty at night, filling after
// opening, full at the morning and evening rush, quieter late in the evening.
const PEAK=100
const DAY:[number,number][]=[ // [hour, share of the rush]
  [0,.06],[.99,.03],[1,0],[5.99,0],[6,.12],[7,.45],[8,1],[9.5,.9],[10.5,.45],[13,.5],[15,.42],
  [17,.8],[18,1],[19.5,.85],[20.5,.5],[22,.25],[23.5,.1],[24,.06],
]
function density() {
  const clock=params.get('clock')??''
  const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)?clock:baku.format(new Date())
  const [h,m]=time.split(':').map(Number), x=h+m/60
  let share=0
  for (let i=1;i<DAY.length;i++) if (x<=DAY[i][0]) {
    const [x0,y0]=DAY[i-1],[x1,y1]=DAY[i]
    share=y0+(y1-y0)*(x-x0)/Math.max(1e-6,x1-x0); break
  }
  return Math.round(share*(isMobile?PEAK*.22:PEAK))
}

export async function crowd(scene:T.Scene, probes:T.Data3DTexture, camera:T.Camera) {
  const people=await loadPeople()
  const fixed=clamp(Math.floor(Number(params.get('crowd'))||0),0,200)
  const legacy=params.has('warm') || params.get('crowdMode')==='legacy'
  const reserve=isMobile?2:4
  // Station people, plus room for the passengers riding the two trains.
  const N=legacy?(fixed||100):Math.min(200,(fixed||(isMobile?Math.round(PEAK*.22):PEAK))+reserve+(isMobile?8:28))
  // Near people are full rigs; everyone further away is drawn from cheap
  // instanced bone batches, so a rush-hour hall can be full.
  // Real people are drawn as full skinned rigs, everyone of them (one mesh and
  // one texture each, poses throttled with distance). The stylised bodies
  // used cheap instanced pieces for the far crowd.
  const batched=!REAL_PEOPLE && (legacy || N>8)
  const budget=REAL_PEOPLE?Math.min(N,isMobile?30:140):isMobile?3:batched?6:4
  const V=people.length
  const variantOf=(k:number)=>k%V
  const outfits=Array.from({length:N},(_,k)=>outfitFor(k))
  const group=new T.Group()
  // Far: per body, rigid pieces per bone, instanced; each passenger shows in
  // their own body's meshes only.
  const variants=batched?people.map(person=>{
    const meshes:T.SkinnedMesh[]=[]
    person.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
    const bones=meshes[0].skeleton.bones
    const tables=sampleClips(person.scene,person.animations,bones,meshes[0].skeleton.boneInverses)
    const draw:{piece:Piece,mesh:T.InstancedMesh,key?:keyof Outfit}[]=[]
    for (const piece of rigidPieces(person.scene,bones)) {
      const key=part(piece.material.name)
      if(key){piece.material=piece.material.clone();dressable(piece.material,key)}
      const mesh=new T.InstancedMesh(piece.geometry,piece.material,N)
      if(key) for (let k=0;k<N;k++) mesh.setColorAt(k,outfits[k][key as keyof Outfit])
      mesh.frustumCulled=false
      mesh.castShadow=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      for (let k=0;k<N;k++) mesh.setMatrixAt(k,new T.Matrix4().makeScale(0,0,0))
      group.add(mesh)
      draw.push({piece,mesh,key:key as keyof Outfit|undefined})
    }
    return {bones,tables,draw}
  }):[]
  scene.add(group)
  lightMaterials(group,probes,true)
  // Near: full skinned clones with their own mixers, a few of each body.
  // Bodies dealt out in a shuffled order, so the same person is rarely next to themselves.
  const deal=Array.from({length:V},(_,i)=>i).sort(()=>Math.random()-.5)
  const slots=Array.from({length:budget},(_,i)=>{
    const v=deal[(i+Math.floor(i/V)*3)%V], person=people[v]
    const root=cloneSkinned(person.scene)
    root.visible=false
    root.userData.lazyMatrix=true
    const clothMeshes:{mesh:T.Mesh,key:keyof Outfit}[]=[]
    root.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=false
      const key=part((o.material as T.Material).name)
      if(key){o.material=(o.material as T.Material).clone();dressable(o.material,key);clothMeshes.push({mesh:o,key:key as keyof Outfit})}}})
    // The four body regions share vertices and a bind pose. Draw them
    // together, changing vertex colours only when a slot changes hands.
    const regions=clothMeshes.filter(c=>c.key!=='hair')
    if (!regions.length) {
      // Real people come dressed: nothing to colour. They ride trains out
      // into the tunnel, so they take the saloon light there.
      scene.add(root)
      root.traverse(o=>{if((o as T.Mesh).isMesh)((o as T.Mesh).material as T.Material).userData.carried=true})
      lightMaterials(root as T.Group,probes,true)
      // Cut-outs (hair, brows, lashes) read their alpha from the full-size
      // texture. The small mip levels blend a hair cell's transparency into
      // the skin beside it in the atlas, and the alpha test then ate whole
      // stretches of arms seen from a few metres away.
      root.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial&{opacityNode?:unknown}
        if (!(o as T.Mesh).isMesh || !m.map || m.userData.fullAlpha) return
        m.opacityNode=texture(m.map,uv()).level(float(0)).a; m.userData.fullAlpha=true; m.needsUpdate=true})
      return rig(root,v,person,[],()=>{})
    }
    const body=regions[0].mesh
    const parts=regions.map(({mesh,key})=>({key,indices:mesh.geometry.index!.array}))
    // Unshared corners, so every triangle keeps its region's colour and hems
    // stay crisp instead of blending across the boundary.
    const merged=body.geometry.clone()
    merged.setIndex(parts.flatMap(p=>Array.from(p.indices)))
    const geo=merged.toNonIndexed()
    const colors=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
    colors.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('color',colors)
    body.geometry=geo
    const material=body.material as T.MeshStandardMaterial
    material.vertexColors=true
    for (const {mesh} of regions.slice(1)) mesh.removeFromParent()
    const spans=parts.reduce<{key:keyof Outfit,from:number,to:number}[]>((acc,p)=>{
      const from=acc.at(-1)?.to??0
      acc.push({key:p.key as keyof Outfit,from,to:from+p.indices.length}); return acc},[])
    const dress=(o:Outfit)=>{
      for (const {key,from,to} of spans) {
        const c=o[key]
        for (let i=from;i<to;i++) colors.setXYZ(i,c.r,c.g,c.b)
      }
      colors.needsUpdate=true
    }
    scene.add(root)
    lightMaterials(root as T.Group,probes,true)
    const cloth=clothMeshes.filter(c=>c.key==='hair').map(({mesh,key})=>({mat:mesh.material as T.MeshStandardMaterial,key}))
    return rig(root,v,person,cloth,dress)
  })
  // Standing in a moving car: the arm nearer the ceiling handrail (car side
  // ±0.9 m, 2.12 m up) reaches up and holds it, the elbow a little soft.
  const armV=new T.Vector3(), armC=new T.Vector3(), armT=new T.Vector3()
  const armQ=new T.Quaternion(), armW=new T.Quaternion(), armP=new T.Quaternion()
  const aimBone=(bone:T.Object3D, child:T.Object3D|null, target:T.Vector3)=>{
    bone.getWorldPosition(armV)
    // Without a child joint, the bone points along its own +Y (glTF bones).
    if (child) child.getWorldPosition(armC).sub(armV).normalize()
    else armC.set(0,1,0).applyQuaternion(bone.getWorldQuaternion(armW))
    armT.copy(target).sub(armV).normalize()
    armQ.setFromUnitVectors(armC,armT)
    bone.getWorldQuaternion(armW).premultiply(armQ)
    bone.parent!.getWorldQuaternion(armP).invert()
    bone.quaternion.copy(armP.multiply(armW))
    bone.updateMatrixWorld(true)
  }
  const railPoint=new T.Vector3(), elbowPoint=new T.Vector3()
  const armBones=new WeakMap<T.Object3D,{arm?:T.Object3D,fore?:T.Object3D,hand?:T.Object3D,finger?:T.Object3D}[]>()
  function holdRail(root:T.Object3D, a:Agent) {
    const tr=trains[a.train]
    const side=a.offX>=0?1:-1
    const pick=(n:string)=>root.getObjectByName(n)
    let sides=armBones.get(root)
    if (!sides) armBones.set(root,sides=['Left','Right'].map(n=>({arm:pick(n+'Arm'),fore:pick(n+'ForeArm'),hand:pick(n+'Hand'),finger:pick(n+'HandFinger1')})))
    if (sides.some(x=>!x.arm||!x.fore||!x.hand)) return
    // Each car has its rail where its builder put it: the 81-765 along the
    // ceiling edge, the retro 81-717 a little lower and further out.
    root.updateMatrixWorld(true)
    // Beside a bench end: hold the vertical pole at about chest height.
    const dir=tr.dir
    let pole=null as null|{x:number,z:number}, best=.75
    for (const q of trainPoles) {
      const d=Math.hypot(dir*q.x-a.offX,dir*q.z-a.offZ)
      if (d<best) {best=d; pole={x:tr.x+dir*q.x,z:tr.front+dir*q.z}}
    }
    if (pole) {
      const near=sides.map(x=>x.arm!.getWorldPosition(armV).distanceTo(armT.set(pole!.x,armV.y,pole!.z)))
      const use=sides[near[0]<near[1]?0:1]
      const sh=use.arm!.getWorldPosition(new T.Vector3())
      const toPole=armT.set(pole.x-sh.x,0,pole.z-sh.z), reach=toPole.length()
      if (reach>.75) return
      toPole.normalize()
      // Wrist a hand's width short of the pole, a little below the shoulder.
      railPoint.set(pole.x-toPole.x*.07,sh.y-.12,pole.z-toPole.z*.07)
      elbowPoint.copy(sh).lerp(railPoint,.5); elbowPoint.y-=.12
      aimBone(use.arm!,use.fore!,elbowPoint)
      aimBone(use.fore!,use.hand!,railPoint)
      if (use.finger) {
        gripPoint.set(pole.x+toPole.x*.05,railPoint.y+.01,pole.z+toPole.z*.05)
        aimBone(use.hand!,use.finger,gripPoint)
        // Fingers wrap round the far side of the pole.
        gripPoint.set(pole.x+toPole.z*.04,railPoint.y,pole.z-toPole.x*.04)
        aimBone(use.finger,null,gripPoint)
      }
      return
    }
    const retro=driver.model==='81-717'
    const railX=tr.x+side*(retro?.95:.9), railY=retro?2.0:2.12
    const near=sides.map(x=>Math.abs(x.arm!.getWorldPosition(armV).x-railX))
    const use=sides[near[0]<near[1]?0:1]
    const sh=use.arm!.getWorldPosition(new T.Vector3())
    // Only someone standing under the rail reaches for it: an arm stretched
    // out sideways across the aisle looks like nobody on a real train.
    if (Math.abs(railX-sh.x)>.5) return
    // The wrist stops just under the rail and the hand closes round it.
    railPoint.set(railX,railY-.075,sh.z)
    // Nor does anyone too short to get there with a bent elbow: no straining
    // up on a straight arm at a rail out of reach.
    const upper=sh.distanceTo(use.fore!.getWorldPosition(armV)), lower=armV.distanceTo(use.hand!.getWorldPosition(armT))
    if (sh.distanceTo(railPoint)>(upper+lower)*.93) return
    elbowPoint.copy(sh).lerp(railPoint,.5); elbowPoint.x+=(railX-sh.x>0?1:-1)*.06; elbowPoint.y-=.04
    aimBone(use.arm!,use.fore!,elbowPoint)
    aimBone(use.fore!,use.hand!,railPoint)
    if (use.finger) {
      // The palm comes up under the bar and the fingers hook over its top
      // to the far side, whichever hand it is (the two are mirrored).
      const away=railX-sh.x>0?1:-1
      gripPoint.set(railX,railY+.06,sh.z)
      aimBone(use.hand!,use.finger,gripPoint)
      gripPoint.set(railX+away*.08,railY-.01,sh.z)
      aimBone(use.finger,null,gripPoint)
    }
  }
  const gripPoint=new T.Vector3()
  // Some takes tip the head back as if staring at the ceiling. Nobody in a
  // metro does that for long: keep the face within a few degrees of level.
  const heads=new WeakMap<T.Object3D,T.Object3D|null>()
  const headUp=new T.Vector3(), headFix=new T.Vector3(), bodyFwd=new T.Vector3()
  function levelHead(root:T.Object3D, a:Agent) {
    let head=heads.get(root)
    if (head===undefined) heads.set(root,head=root.getObjectByName('Head')??null)
    if (!head) return
    head.updateWorldMatrix(true,false)
    headUp.set(0,1,0).applyQuaternion(head.getWorldQuaternion(armW))
    bodyFwd.set(Math.sin(a.heading),0,Math.cos(a.heading))
    const t=headUp.dot(bodyFwd), limit=-.09
    if (t>=limit) return
    headFix.copy(headUp).addScaledVector(bodyFwd,limit-t).normalize()
    armQ.setFromUnitVectors(headUp,headFix)
    armW.premultiply(armQ)
    head.parent!.getWorldQuaternion(armP).invert()
    head.quaternion.copy(armP.multiply(armW))
    head.updateMatrixWorld(true)
  }
  function rig(root:T.Object3D,v:number,person:typeof people[number],cloth:{mat:T.MeshStandardMaterial,key:keyof Outfit}[],dress:(o:Outfit)=>void) {
    const mixer=new T.AnimationMixer(root)
    const actions={} as Record<Clip,T.AnimationAction>
    for (const c of ALL_CLIPS) {
      const action=mixer.clipAction((person.animations.find(x=>x.name===c)??person.animations.find(x=>x.name===(c.startsWith('Walk')?'Walk':'Idle')))!)
      action.setLoop(LOOP[c]?T.LoopRepeat:T.LoopOnce,Infinity)
      action.clampWhenFinished=true
      action.play(); action.setEffectiveWeight(0)
      actions[c]=action
    }
    // The station lighting swaps in its own materials: colour those.
    return {root,mixer,actions,agent:-1,cloth,dress,dressed:-1,v,poseAt:0}
  }

  const agents:Agent[]=Array.from({length:N},()=>({
    mode:'pool',x:0,y:0,z:0,heading:0,speed:0,scale:rnd(.99,1.09),pace:rnd(.82,1.18),route:[],goal:'wait',side:1,until:0,gait:rnd(0,6),
    sit:0,seatKey:'',seatFrom:null,seatTo:null,train:-1,offX:0,offZ:0,offH:0,lane:0,door:0,
    headYaw:0,lookAt:0,nextLook:0,born:0,bored:0,
    clip:'Idle',clipT:rnd(0,30),idleClip:pick(IDLES),walkClip:pick(WALKS),tempo:rnd(.85,1.12),prev:'Idle',prevT:0,blend:1,sitT0:-1,pendingSit:0,standT0:-1,rise:0,after:null,
    mates:[],chatUntil:0,phone:0,phoneOn:false,phoneHand:Math.random()<.7?1:0,phoneLike:Math.random(),phoneUntil:0,curious:Math.random()<.75,nextIdle:rnd(15,40),
  }))
  const boxes=agents.map(()=>({x:1e4,z:0,w:.24,d:.22,height:1.9}))
  // The soundscape counts nearby people for the crowd murmur.
  soundSources.crowd=agents
  if (params.has('debug')) Object.assign(window,{__crowd:agents,__slots:()=>slots,__poles:trainPoles,
    // Checks: send the nearest idle person to the nearest free bench seat.
    __sitOne:(x:number,z:number)=>{
      const free=platformSeats.filter(s=>!taken.has(s.key)).sort((u,v)=>Math.hypot(u.x-x,u.z-z)-Math.hypot(v.x-x,v.z-z))
      const a=agents.filter(a=>a.mode==='idle'||a.mode==='walk').sort((u,v)=>Math.hypot(u.x-x,u.z-z)-Math.hypot(v.x-x,v.z-z))[0]
      const s=free[0]; if(!a||!s) return null
      taken.add(s.key); a.seatKey=s.key; a.side=Math.sign(s.x)
      go(a,{x:Math.sign(s.x)*7.3,z:s.z},'seat'); a.seatTo={x:REAL_PEOPLE?s.x-Math.sign(s.x)*.06:s.x+Math.sign(s.x)*SEAT_BACK,z:s.z,h:s.h}; a.rise=REAL_PEOPLE?0:.495-SEAT_H
      return [s.x,s.z]
    }})
  obstacles.push(...boxes)
  const taken=new Set<string>()
  const riding=[new Set<number>(),new Set<number>()]
  const trainState=[{spawned:false,opened:false,boarded:false},{spawned:false,opened:false,boarded:false}]
  let nextSpawn=0, nextLeave=0

  // Start with people already in the hall and on both platforms. Keep
  // cross-platform paths and seats specific to the station they fit.
  let station='', target=0, checkAt=0
  function populate(t:number) {
    const count=fixed?Math.min(fixed,N-reserve):density()
    checkAt=t+15
    if (station===stationState.current && target===count) return
    // Same station, the hour moved on: people arrive down the escalator or
    // leave by it over the next minutes; nobody pops in or out.
    if (station===stationState.current) {target=count; return}
    station=stationState.current
    target=count
    taken.clear()
    for (const st of trainState) st.opened=false
    // The car the player rides in arrives with the same people in it.
    const mine=playerRide.aboard
    const keep=new Set(mine>=0?riding[mine]:[])
    for (const k of keep) if (agents[k].seatKey) taken.add(agents[k].seatKey)
    riding.forEach((r,i)=>{if(i!==mine)r.clear()})
    let placed=0
    agents.forEach((a,k)=>{
      if (keep.has(k)) return
      a.mode='pool'; a.seatKey=''; a.train=-1; a.sit=0; a.y=0; a.speed=0; a.after=null
      if (placed++>=target-keep.size) return
      const side=target===2?(k?1:-1):k%3-1
      a.side=side
      a.z=rnd(-42,42)
      if (!side) {
        // Anywhere in the hall, each on a way of their own.
        a.z=rnd(-36,36); a.x=rnd(-3,3)
        a.heading=rnd(-Math.PI,Math.PI)
        stroll(a)
      } else {
        a.x=side*rnd(7.4,8.7); a.heading=side*Math.PI/2+rnd(-.5,.5)
        a.mode='idle'; a.route=[]; a.goal='wait'; a.until=Infinity; a.bored=t+rnd(10,45)
      }
    })
    if (LIVELY) {
      for (const a of agents) a.mates.length=0
      // Some of them came together and stand talking.
      const platform=agents.filter(a=>a.mode==='idle'&&a.goal==='wait'&&a.side)
      for (let i=0;i+1<platform.length;i++) {
        if (Math.random()>.2) continue
        const g=platform.slice(i,i+(Math.random()<.35?3:2)); i+=g.length-1
        const s=g[0].side
        huddle(g,{x:s*7.85,z:clamp(g[0].z,-43,43)},t,Infinity)
      }
      const hallWalkers=agents.filter(a=>a.mode==='walk'&&a.goal==='roam'&&Math.abs(a.z)<34)
      for (let i=0;i+1<hallWalkers.length;i++) {
        if (Math.random()>.15) continue
        const g=hallWalkers.slice(i,i+(Math.random()<.3?3:2)); i+=g.length-1
        huddle(g,{x:clamp(g[0].x,-2.4,2.4),z:g[0].z},t,t+rnd(20,70))
      }
    }
  }
  // Stand a few people in a small ring facing each other, a step apart.
  // until: when the hall ones move on (platform ones wait for their train).
  function huddle(g:Agent[], c:{x:number,z:number}, t:number, until:number) {
    const n=g.length, R=n===2?.5:.6, hall=zone(c.x)===0
    // On a platform they stand along it, never a step nearer the edge.
    const a0=hall?rnd(-Math.PI,Math.PI):Math.PI/2+rnd(-.4,.4)
    const chat=t+rnd(40,150)
    g.forEach((a,j)=>{
      const ang=a0+j*2*Math.PI/n
      a.x=c.x+Math.cos(ang)*R; a.z=c.z+Math.sin(ang)*R
      a.heading=Math.atan2(c.x-a.x,c.z-a.z)
      a.mode='idle'; a.route=[]; a.goal='wait'; a.speed=0; a.side=hall?0:Math.sign(c.x)
      a.until=until; a.bored=t+rnd(10,45); a.chatUntil=hall?until:chat
      a.mates=g.filter(b=>b!==a).map(b=>agents.indexOf(b))
    })
  }
  // Two people walking through the hall stop to talk now and then.
  let nextMeet=0
  function meetUp(t:number) {
    nextMeet=t+rnd(5,12)
    let groups=0
    for (const a of agents) if (a.mates.length && zone(a.x)===0) groups++
    if (groups/2>=Math.max(1,target/18)) return
    const walkers=agents.filter(a=>a.mode==='walk'&&a.goal==='roam'&&Math.abs(a.x)<3.3&&Math.abs(a.z)<34)
    if (walkers.length<2) return
    const a=pick(walkers)
    let b:Agent|null=null, best=25
    for (const w of walkers) {const d=(w.x-a.x)**2+(w.z-a.z)**2; if (w!==a && d<best) {best=d; b=w}}
    if (!b) return
    const cx=clamp((a.x+b.x)/2,-2.4,2.4), cz=clamp((a.z+b.z)/2,-34,34), ang=rnd(-Math.PI,Math.PI)
    const until=t+rnd(20,60)
    for (const [w,o,sg] of [[a,b,1],[b,a,-1]] as const) {
      w.route=[{x:cx+Math.cos(ang)*.5*sg,z:cz+Math.sin(ang)*.5*sg}]; w.goal='wait'; w.side=0
      w.mates=[agents.indexOf(o)]; w.chatUntil=until; w.until=until
    }
  }
  // Someone coming to wait on a platform finds a friend already there.
  function joinFriend(a:Agent, t:number) {
    const ai=agents.indexOf(a)
    const lone=agents.filter(b=>b!==a&&b.mode==='idle'&&b.goal==='wait'&&b.side&&zone(b.x)!==0&&b.mates.length<2&&Math.abs(b.z)<42)
    if (!lone.length) return false
    const b=pick(lone), group=[b,...b.mates.map(j=>agents[j])]
    // Beside them along the platform, on the side away from anyone with them.
    const other=group[1]
    const dz=Math.random()<.5?-1:1
    const spot=other?{x:b.side*clamp(Math.min(Math.abs(b.x),Math.abs(other.x))-.85,7.1,8.4),z:(b.z+other.z)/2}
      :{x:b.side*clamp(Math.abs(b.x),7.5,8.2),z:b.z+dz}
    a.side=b.side; go(a,spot,'wait'); a.bored=t+rnd(25,60)
    const chat=Math.max(b.chatUntil,t+rnd(40,120))
    for (const m of group) {m.mates.push(ai); a.mates.push(agents.indexOf(m)); m.chatUntil=chat}
    a.chatUntil=chat
    return true
  }
  // A wander through the hall to a random spot well away, by way of a
  // random point in between, so walkers never fall into file.
  function stroll(a:Agent) {
    a.mode='walk';a.goal='roam'
    let z=rnd(-37,37)
    for (let i=0;i<6 && Math.abs(z-a.z)<10;i++) z=rnd(-37,37)
    const end={x:rnd(-3.3,3.3),z}
    const mid={x:clamp((a.x+end.x)/2+rnd(-1.6,1.6),-3.4,3.4),z:(a.z+end.z)/2+rnd(-3,3)}
    a.route=[mid,end]
  }

  // One exchange per dwell. Use different doors for the two streams and
  // keep spare passengers offstage so an arrival never drains the platform.
  function exchange(t:number) {
    trains.forEach((tr,i)=>{
      const state=trainState[i]
      if (tr.moving || tr.open<.1) {state.opened=false;return}
      if (!target || tr.open<.9 || state.opened) return
      state.opened=true
      const side=Math.sign(tr.x)
      const doors=tr.doors.filter(z=>Math.abs(z)<47).sort((a,b)=>Math.abs(a-cam.z)-Math.abs(b-cam.z))
      const n=isMobile||target<6?1:2
      const waiting=agents.filter(a=>a.side===side && a.goal==='wait' && (a.mode==='idle'||a.mode==='walk'))
        .sort((a,b)=>Math.abs(a.z-cam.z)-Math.abs(b.z-cam.z))
      for (const a of waiting.slice(0,n)) {
        if (!doors.length) break
        const z=doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
        if (Math.abs(z-a.z)>7) continue
        doors.splice(doors.indexOf(z),1)
        a.mode='walk'; a.goal='board'; a.train=i
        a.route=[{x:side*8.6,z},{x:tr.x-side*.25,z}]
      }
      // A short dwell can strand the previous boarders. Refill only vacancies.
      const staying=agents.filter(a=>a.mode!=='pool' && a.goal!=='board').length
      const exits=clamp(target-staying,0,n)
      for (const z of doors.slice(0,exits)) {
        const a=agents.find(a=>a.mode==='pool')
        if (!a) break
        a.side=side; a.x=tr.x-side*.6; a.z=z; a.y=0; a.heading=-side*Math.PI/2
        a.sit=0; a.mode='walk'; a.goal='exitCar'; a.train=i; a.born=t
        a.route=[{x:side*8,z},{x:side*7.6,z:clamp(z+rnd(-5,5),-45,45)}]
      }
    })
  }

  // ---------------------------------------------------------- planning
  function plan(a:Agent, t:number) {
    const r=Math.random()
    if (r<.5) {
      if (LIVELY && Math.random()<.3 && joinFriend(a,t)) return
      a.side=Math.random()<.5?-1:1
      const spot={x:a.side*rnd(7.3,8.7),z:rnd(-44,44)}
      go(a,spot,'wait'); a.bored=t+rnd(25,60)
    } else if (r<.62) {
      const free=platformSeats.filter(s=>!taken.has(s.key)&&Math.hypot(s.x-me.x,s.z-me.z)>.9)
      if (!free.length) return plan(a,t)
      const s=pick(free); taken.add(s.key); a.seatKey=s.key; a.side=Math.sign(s.x)
      // Real people's clips hold the hips at the root: put them on the seat,
      // a little towards its back; the stylised ones stood the root at the feet.
      go(a,{x:Math.sign(s.x)*7.3,z:s.z},'seat'); a.seatTo={x:REAL_PEOPLE?s.x-Math.sign(s.x)*.06:s.x+Math.sign(s.x)*SEAT_BACK,z:s.z,h:s.h}; a.rise=REAL_PEOPLE?0:.495-SEAT_H
    } else if (r<.84) {
      const s=Math.random()<.5?-1:1
      go(a,{x:s*(hall.half-.9),z:pick(pylonCentres)+rnd(-.6,.6)},'browse'); a.side=s
    } else {
      leave(a)
    }
  }
  function go(a:Agent, to:{x:number,z:number}, goal:Goal) {
    a.route=path(a,to); a.goal=goal; a.mode='walk'
  }
  function leave(a:Agent) {
    a.lane=Math.random()<.5?0:2.1
    a.route=path(a,{x:a.lane-.2,z:lower-.4}); a.goal='leave'; a.mode='walk'
  }
  function freeSeat(a:Agent){ if (a.seatKey) taken.delete(a.seatKey); a.seatKey='' }
  // Get up from a seat (StandUp plays through), then carry on.
  function standUp(a:Agent, t:number, then:()=>void) {
    freeSeat(a); a.mode='stand'; a.standT0=t; a.sitT0=-1; a.after=then
  }

  function spawnDown(t:number) {
    const a=agents.find(a=>a.mode==='pool'); if (!a) return
    a.mode='descend'; a.x=escalator.down+.24; a.z=upper-.3; a.y=escalator.rise; a.heading=Math.PI; a.born=t
    a.route=[]; a.sit=0
  }
  // Put someone in a train, sitting if a seat is free, otherwise standing.
  // near: a world z to stay close to (the door someone stepped in by).
  function ride(a:Agent, i:number, sitting:boolean, t:number, near?:number) {
    const tr=trains[i], dir=tr.dir
    a.mode='aboard'; a.train=i; riding[i].add(agents.indexOf(a)); a.born=t; a.sitT0=-1; a.seatFrom=null
    // Not the seat the player is on (or standing at).
    const seats=trainSeats.map((s,k)=>({s,k})).filter(({s,k})=>!taken.has('t'+i+k)
      && Math.hypot(tr.x+dir*s.x-me.x,tr.front+dir*s.z-me.z)>.9
      && (near===undefined || Math.abs(tr.front+dir*s.z-near)<7))
    if (sitting && seats.length) {
      const {s,k}=pick(seats); taken.add('t'+i+k); a.seatKey='t'+i+k
      a.offX=dir*(REAL_PEOPLE?s.x+s.side*.08:s.x-s.side*SEAT_BACK); a.offZ=dir*s.z; a.offH=wrap((dir*s.side>0?-Math.PI/2:Math.PI/2)); a.sit=1; a.rise=REAL_PEOPLE?0:.51-SEAT_H
    } else standSpot(a,i,near)
  }
  // Stepping in: take a place (a free seat or a spot to stand) and walk to
  // it down the aisle, instead of appearing there the moment the door is passed.
  function walkIn(a:Agent, i:number, t:number) {
    const tr=trains[i]
    ride(a,i,Math.random()<.6,t,a.z)
    a.pendingSit=a.sit; a.sit=0; a.y=0; a.mode='walk'; a.goal='takeSpot'
    const aisle=clamp(a.offX,-.3,.3)
    a.route=[{x:tr.x+aisle,z:a.z},{x:tr.x+aisle,z:tr.front+a.offZ}]
    if (!a.pendingSit) a.route.push({x:tr.x+a.offX,z:tr.front+a.offZ})
  }
  function settle(a:Agent, t:number) {
    const tr=trains[a.train]
    a.mode='aboard'; a.route=[]; a.sit=a.pendingSit; a.pendingSit=0
    if (a.sit) {a.sitT0=t; a.seatFrom={x:a.x-tr.x,z:a.z-tr.front}} else a.sitT0=-1
  }
  // Standing: by a door or in the aisle, never inside someone else or the
  // player. Try a few spots and keep the one with the most room around it.
  function standSpot(a:Agent, i:number, near?:number) {
    const tr=trains[i], dir=tr.dir
    const close=(z:number)=>near===undefined||Math.abs(tr.front+dir*z-near)<7
    const poles=trainPoles.filter(q=>close(q.z)), seatsNear=trainSeats.filter(s=>close(s.z))
    {
      let best={x:0,z:0,room:-1}
      for (let k=0;k<24;k++) {
        // In a vestibule beside the pole at a bench end (clear of the seats
        // and of the doorway), or in the aisle under a ceiling handrail.
        const byPole=Math.random()<.6, pole=pick(poles.length?poles:trainPoles)
        const z=byPole?dir*(pole.z+pole.out*rnd(.18,.32)):dir*pick(seatsNear.length?seatsNear:trainSeats).z+rnd(-.3,.3)
        const x=byPole?dir*pole.x*rnd(.5,.62):(Math.random()<.5?-1:1)*rnd(.36,.5)
        let room=9
        for (const j of riding[i]) {
          const b=agents[j]; if (b===a) continue
          room=Math.min(room,Math.hypot(b.offX-x,b.offZ-z))
        }
        // The player needs a little more: a body right at the camera fills the view.
        room=Math.min(room,Math.hypot(tr.x+x-me.x,tr.front+z-me.z)-.5)
        if (room>best.room) best={x,z,room}
        if (room>.75) break
      }
      // This car is full here: look along the whole train instead.
      if (best.room<.42 && near!==undefined) {standSpot(a,i); return}
      // Faces the way people really stand: under a rail, towards it and the
      // window; beside a door, in towards the car. Never back to the aisle.
      const under=Math.abs(best.x)>=.36
      const toward=under?Math.sign(best.x):-Math.sign(best.x||1)
      a.offX=best.x; a.offZ=best.z; a.offH=wrap(toward*Math.PI/2+rnd(-.35,.35)); a.sit=0; a.rise=0
    }
  }

  // ---------------------------------------------------------- per frame
  const root=new T.Matrix4(), m=new T.Matrix4(), boneM=new T.Matrix4()
  const q=new T.Quaternion(), p=new T.Vector3(), sc=new T.Vector3()
  const hidden=new T.Matrix4().makeScale(0,0,0)
  const poses:({clip:string,f:number,at:number,m:Float32Array}|undefined)[]=[]
  let frame=0
  const cam=new T.Vector3()
  // Where the player is, for seats and doors.
  const me={x:1e4,z:1e4}

  function step(a:Agent, dt:number) {
    const target=a.route[0]
    if (!target) {a.speed=damp(a.speed,0,8,dt);return true}
    const dx=target.x-a.x, dz=target.z-a.z, d=Math.hypot(dx,dz)
    if (d<.12) {a.route.shift();return a.route.length===0}
    // Everyone has their own pace: no two walk in step.
    a.speed=damp(a.speed,WALK*a.scale*a.pace,5,dt)
    const s=Math.min(d,a.speed*dt)
    a.x+=dx/d*s; a.z+=dz/d*s
    a.heading+=wrap(Math.atan2(dx,dz)-a.heading)*Math.min(1,dt*7)
    return false
  }

  const warm=Number(params.get('warm'))||0
  let warmed=false
  function waves(dt:number,t:number) {
    // How busy: slow waves over a few minutes, with quiet spells and rushes.
    const wave=.5+.5*Math.sin(t/95-1)
    const busy=clamp(.12+.88*wave*wave*(.75+.25*Math.sin(t/23)),0,1)
    const inStation=agents.filter(a=>a.mode!=='pool'&&a.mode!=='aboard').length
    const target=Math.round(6+busy*(N*.7))
    if (inStation<target && t>nextSpawn) {spawnDown(t); nextSpawn=t+rnd(.6,2.4)*(1.3-busy)}
    if (inStation>target+4 && t>nextLeave) {
      const a=agents.find(a=>a.mode==='idle'&&a.goal!=='board'); if (a) leave(a)
      nextLeave=t+rnd(2,5)
    }

    trainsTick(dt,t,busy)
  }
  // Trains: arriving trains carry passengers (seated and standing, visible
  // through the windows); at the platform some get off and the people waiting
  // by the doors get on and ride away with it.
  function trainsTick(dt:number,t:number,busy:number) {
    trains.forEach((tr,i)=>{
      const st=trainState[i]
      if (tr.front>=1000) {
        // Between stations with the player aboard: keep the car as it is.
        if (playerRide.aboard===i) return
        for (const k of riding[i]) {const a=agents[k]; freeSeat(a); a.mode='pool'; a.train=-1}
        riding[i].clear(); st.spawned=st.opened=st.boarded=false; return
      }
      if (!st.spawned) {
        st.spawned=true
        // Closed hours (empty station): the trains run empty too.
        const n=busy<.01?0:Math.round(legacy?4+busy*36:2+busy*26)
        for (let k=0;k<n;k++){const a=agents.find(a=>a.mode==='pool'); if(!a)break; ride(a,i,Math.random()<.75,t)}
      }
      const s=Math.sign(tr.x)
      if (tr.open>.85 && !st.opened) {
        st.opened=true
        for (const k of [...riding[i]]) {
          if (Math.random()>.55) continue
          const a=agents[k]; riding[i].delete(k)
          a.x=tr.x+a.offX; a.z=tr.front+a.offZ; a.heading=a.offH; a.train=-1
          const door=tr.doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
          const out=()=>{a.sit=0;a.y=0;a.mode='walk';a.route=[{x:tr.x,z:door},{x:s*8.4,z:door+rnd(-.4,.4)}];a.goal='exitCar';a.until=t}
          if (a.sit) {a.y=a.rise;standUp(a,t,out)} else {freeSeat(a);out()}
        }
      }
      // Doors closing: anyone still inside the car (too slow getting off, or
      // just stepped in) rides on with it instead of being left in the tunnel.
      if (st.opened && tr.open<.6) {
        for (const a of agents) {
          if (a.mode==='pool'||a.mode==='aboard'||a.mode==='descend'||a.mode==='ascend') continue
          if (Math.sign(a.x)!==s || Math.abs(a.x)<9.15) continue
          if (a.mode==='sit') continue
          if (a.goal==='takeSpot') {settle(a,t); continue}
          a.after=null; a.standT0=-1; a.sit=0; a.y=0; a.route=[]
          ride(a,i,false,t)
        }
      }
      if (tr.open>.85 && st.opened) {
        for (const a of agents) {
          if (a.side!==s || (a.mode!=='idle'&&a.mode!=='sit') || a.goal==='browse' || a.goal==='board' || a.goal==='boardWait') continue
          if (Math.abs(a.x)<6) continue
          const door=tr.doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
          if (Math.abs(door-a.z)>16 || Math.random()<.15*dt) continue
          // Stand aside of the door (either side), let people off, then get on.
          const aside=door+(a.z<door?-1:1)*rnd(.75,1.05)
          const board=()=>{a.sit=0;a.y=0;a.route=[{x:s*8.75,z:aside}];a.goal='boardWait';a.mode='walk';a.train=i;a.door=door}
          if (a.mode==='sit') standUp(a,t,board); else {freeSeat(a);board()}
        }
      }
    })
  }

  const arriving=[0,0], tunnel=[0,0]
  // Groups, phones: who is still with whom, and who has a phone out.
  function life(a:Agent, k:number, dt:number, t:number) {
    if (a.mates.length) {
      if (a.goal!=='wait' || (a.mode!=='idle'&&a.mode!=='walk') || t>a.chatUntil) a.mates.length=0
      else for (let i=a.mates.length-1;i>=0;i--) {
        const b=agents[a.mates[i]]
        if (!b.mates.includes(k) || b.goal!=='wait' || (b.mode!=='idle'&&b.mode!=='walk') || Math.abs(b.x-a.x)+Math.abs(b.z-a.z)>10) a.mates.splice(i,1)
      }
    }
    const seated=(a.mode==='sit' && a.sitT0>=0 && t-a.sitT0>.5+SIT_TIME) || (a.mode==='aboard' && a.sit>0 && (a.sitT0<0 || t-a.sitT0>SIT_TIME))
    const standing=a.mode==='idle' && a.goal==='wait' && !a.mates.length && !(a.side && zone(a.x)!==0 && arriving[a.side>0?1:0]===2)
    const can=seated || standing
    if (t>a.phoneUntil) {a.phoneOn=Math.random()<.25+a.phoneLike*.5; a.phoneUntil=t+rnd(8,30)}
    a.phone=damp(a.phone,can&&a.phoneOn?1:0,a.phone<.5&&can?2:4,dt)
    if (a.phone<.002) a.phone=0
  }
  const phones:(T.Object3D|null)[]=[]
  const view=new T.Frustum(), vp=new T.Matrix4(), bounds=new T.Sphere(new T.Vector3(),1.15)
  const update=(dt:number,t:number,player:{x:number,z:number,y:number})=>{
    camera.getWorldPosition(cam)
    me.x=player.x; me.z=player.z
    if (legacy) waves(dt,t)
    else {
      if (t>=checkAt || station!==stationState.current) populate(t)
      // The first version only swapped a passenger or two at the doors.
      if (params.has('lightTrains')) exchange(t)
      else {
        trainsTick(dt,t,target/Math.max(1,N))
        // People who rode away are replaced by people coming down the escalator.
        const inStation=agents.filter(a=>a.mode!=='pool'&&a.mode!=='aboard').length
        if (target && inStation<target-3 && t>nextSpawn) {spawnDown(t); nextSpawn=t+rnd(.8,3)}
        if (inStation>target+3 && t>nextLeave) {
          const a=agents.find(a=>(a.mode==='idle'||a.mode==='walk')&&a.goal!=='board'&&a.goal!=='boardWait'&&a.goal!=='leave'); if (a) leave(a)
          nextLeave=t+rnd(1.5,4)
        }
      }
    }
    // A train on its way in, per platform side (0: the -x side, 1: +x):
    // 1 while its lights show in the tunnel, 2 once it is pulling in.
    arriving[0]=arriving[1]=0
    for (const tr of trains) {
      const sk=tr.x>0?1:0, along=tr.dir*tr.front
      tunnel[sk]=tr.dir>0?Math.PI:0
      if (tr.front<1000 && tr.moving && tr.open<.05 && along<49 && along>-320) arriving[sk]=along>-90?2:1
    }
    if (LIVELY && !legacy && t>nextMeet) meetUp(t)
    for (const [k,a] of agents.entries()) {
      if (LIVELY && a.mode!=='pool') life(a,k,dt,t)
      switch (a.mode) {
        case 'pool': continue
        case 'descend': {
          a.z-=escalator.speed*(a.z>escalator.bottom&&a.z<escalator.top?Math.cos(escalator.angle):1)*dt
          a.y=heightAt(a.z); a.speed=0
          if (a.z<=lower+.05) {a.y=0;a.mode='walk';a.route=[{x:a.x,z:41.2}];a.goal='roam'}
          break
        }
        case 'ascend': {
          a.z+=escalator.speed*(a.z>escalator.bottom&&a.z<escalator.top?Math.cos(escalator.angle):1)*dt
          a.y=heightAt(a.z); a.speed=0
          if (a.z>=upper-.1) {a.mode='pool';a.y=0}
          break
        }
        case 'aboard': {
          const tr=trains[a.train]
          // The player stepped up against someone standing: they shift over.
          if (!a.sit && playerRide.aboard===a.train && Math.hypot(tr.x+a.offX-me.x,tr.front+a.offZ-me.z)<.85) standSpot(a,a.train)
          a.x=tr.x+a.offX; a.z=tr.front+a.offZ; a.speed=0; a.y=a.sit?a.rise:0
          if (a.sit && a.seatFrom && t-a.sitT0<.5) {
            const k=(t-a.sitT0)/.5
            a.x=lerp(tr.x+a.seatFrom.x,a.x,k); a.z=lerp(tr.front+a.seatFrom.z,a.z,k)
            a.heading+=wrap(a.offH-a.heading)*Math.min(1,dt*8)
          } else a.heading=a.offH
          break
        }
        case 'walk': {
          if (a.goal==='board' || a.goal==='boardWait') {
            const tr=trains[a.train]
            if ((tr.open<.6 || tr.moving) && Math.abs(a.x)<9.15) {
              a.x=a.side*Math.min(8.7,Math.abs(a.x))
              a.mode='idle'; a.route=[]; a.goal='wait'; a.train=-1
              a.until=legacy?t+rnd(4,10):Infinity; break
            }
          }
          if (!step(a,dt)) break
          if (a.goal==='leave') {a.mode='ascend';a.x=a.lane-.24;a.z=lower+.05;a.heading=0}
          else if (a.goal==='board') {
            const tr=trains[a.train]
            if (tr.open>.6) walkIn(a,a.train,t); else {a.mode='idle';a.goal='wait'}
          }
          else if (a.goal==='boardWait') {a.mode='idle'}
          else if (a.goal==='takeSpot') settle(a,t)
          else if (a.goal==='seat') {a.mode='sit';a.seatFrom={x:a.x,z:a.z};a.until=t+rnd(25,90);a.sitT0=t;a.sit=0}
          else if (!legacy && a.goal==='exitCar') {
            a.mode='idle';a.goal='wait';a.train=-1;a.until=Infinity;a.bored=t+rnd(10,45)
          }
          else if (a.goal==='exitCar') {Math.random()<.7?leave(a):plan(a,t)}
          // After a wander: sometimes wander on, mostly do something else
          // (wait on a platform, sit, look at the mosaics, leave).
          // Meeting someone in the hall: stand and talk until it is time to go.
          else if (a.goal==='wait' && zone(a.x)===0) {a.mode='idle';a.until=a.mates.length?a.chatUntil:t+rnd(8,25)}
          // Or stop for a look at the phone before walking on.
          else if (LIVELY && !legacy && a.goal==='roam' && Math.random()<.12) {
            a.mode='idle';a.goal='wait';a.side=0;a.until=t+rnd(10,30);a.phoneOn=true;a.phoneUntil=a.until
          }
          else if (!legacy && a.goal==='roam' && Math.random()<.35) stroll(a)
          else if (a.goal==='roam') plan(a,t)
          else {a.mode='idle';a.until=a.goal==='browse'?t+rnd(6,18):t+1e6}
          break
        }
        case 'sit': {
          a.speed=0
          const st=a.seatTo!, from=a.seatFrom!, e=t-a.sitT0
          const step=Math.min(1,e/.5)
          a.x=lerp(from.x,st.x,step); a.z=lerp(from.z,st.z,step)
          a.heading+=wrap(st.h-a.heading)*Math.min(1,dt*6)
          a.sit=e<.5?0:1
          a.y=a.rise*T.MathUtils.smootherstep(e,.5,.5+SIT_TIME)
          // Sitting is also waiting for the train on this side.
          if (t>a.until && e>.5+SIT_TIME) standUp(a,t,()=>{a.sit=0;a.y=0;a.mode='walk';a.route=[{x:a.side*7.8,z:a.z}];a.goal='wait'})
          break
        }
        case 'stand': {
          a.speed=0
          const e=t-a.standT0
          a.y=a.rise*(1-T.MathUtils.smootherstep(e,0,SIT_TIME))
          if (e>=SIT_TIME) {a.standT0=-1;const then=a.after;a.after=null;then?.()}
          break
        }
        case 'idle': {
          a.speed=damp(a.speed,0,8,dt)
          if (a.goal==='boardWait') {
            const tr=trains[a.train], s=Math.sign(tr?.x??a.x)
            // Doors closing: missed it, wait for the next one.
            if (!tr || tr.open<.6 || tr.moving) {a.goal='wait';a.train=-1;a.until=Infinity;a.bored=t+rnd(10,40);break}
            a.heading+=wrap(Math.atan2(0,a.door-a.z)-a.heading)*Math.min(1,dt*4)
            // Get on once nobody is still coming out of this door.
            const coming=agents.some(b=>b.goal==='exitCar'&&b.mode==='walk'&&Math.abs(b.z-a.door)<1.6&&Math.abs(b.x)>Math.abs(tr.x)-1.6)
            if (!coming) {a.route=[{x:s*9,z:a.door+rnd(-.15,.15)},{x:tr.x-s*.2,z:a.door}];a.goal='board';a.mode='walk'}
            break
          }
          if (a.goal==='browse') a.heading+=wrap((a.side>0?Math.PI/2:-Math.PI/2)-a.heading)*Math.min(1,dt*3)
          if (a.goal==='wait') {
            const inHall=zone(a.x)===0, sk=a.side>0?1:0, coming=LIVELY&&a.side&&!inHall?arriving[sk]:0
            let face=a.side>0?Math.PI/2:-Math.PI/2
            if (a.mates.length) {
              // Talking: face the middle of the group.
              let cx=0, cz=0
              for (const j of a.mates) {cx+=agents[j].x; cz+=agents[j].z}
              cx=cx/a.mates.length-a.x; cz=cz/a.mates.length-a.z
              if (cx*cx+cz*cz>.01) face=Math.atan2(cx,cz)
            }
            // The train is coming: turn a little towards the tunnel to see it.
            // Some turn right round, some only half; the head does the rest.
            else if (coming && a.curious) {const turn=.25+.07*a.gait; face+=clamp(wrap(tunnel[sk]-face),-turn,turn)}
            if (!inHall || a.mates.length) a.heading+=wrap(face-a.heading)*Math.min(1,dt*2)
            // It is pulling in: anyone right at the edge steps back from it.
            if (coming===2 && Math.abs(a.x)>8.45) {
              a.route=[{x:a.side*rnd(7.85,8.25),z:a.z+rnd(-.2,.2)}]; a.mode='walk'; break
            }
            if (inHall || a.mates.length) {if (t>a.bored) a.bored=t+rnd(20,50)}
            // Bored of waiting: shuffle along, or give up and go.
            else if (t>a.bored) {
              a.bored=t+rnd(20,50)
              if (legacy && Math.random()<.25) {leave(a);break}
              a.route=[{x:clamp(a.x+a.side*rnd(-.6,.6),a.side>0?7.2:-8.7,a.side>0?8.7:-7.2),z:clamp(a.z+rnd(-4,4),-45,45)}]
              a.mode='walk'; a.goal='wait'
            }
          }
          if (t>a.until) plan(a,t)
          break
        }
      }
      // Keep apart from each other and from the player, on the ground only.
      if (a.mode==='walk'||a.mode==='idle') {
        for (let j=k+1;j<agents.length;j++) {
          const b=agents[j]
          if (b.mode!=='walk'&&b.mode!=='idle') continue
          const dx=b.x-a.x, dz=b.z-a.z, d2=dx*dx+dz*dz
          if (d2>12.25||d2<1e-6) continue
          // Looking ahead only matters when someone is walking.
          if (d2>1.44 && a.mode!=='walk' && b.mode!=='walk') continue
          const d=Math.sqrt(d2)
          // Walkers read the people coming at them a few steps ahead: if the
          // paths would pass closer than shoulder room within ~2.5 s, both
          // keep right (as people do in Baku) and ease off a little. At the
          // platform edge the step goes inwards, never towards the track.
          for (const [w,o,sg] of [[a,b,1],[b,a,-1]] as const) {
            if (w.mode!=='walk') continue
            const fx=Math.sin(w.heading), fz=Math.cos(w.heading)
            const ahead=(dx*fx+dz*fz)*sg
            if (ahead<=0) continue
            const ov=o.mode==='walk'?o.speed:0
            const rvx=Math.sin(o.heading)*ov-fx*w.speed, rvz=Math.cos(o.heading)*ov-fz*w.speed
            const rx=dx*sg, rz=dz*sg, rv2=rvx*rvx+rvz*rvz
            const tc=rv2>1e-4?clamp(-(rx*rvx+rz*rvz)/rv2,0,2.5):0
            const mx=rx+rvx*tc, mz=rz+rvz*tc
            if (mx*mx+mz*mz>.81) continue
            let side=-1 // right of the heading: (-fz, fx) is left
            const rxw=-fz*side
            if (Math.abs(w.x)>7.6 && Math.sign(rxw)===Math.sign(w.x)) side=1
            // Someone standing still is passed on whichever side is clearer.
            if (o.mode!=='walk') side=(rx*fz-rz*fx)>0?-1:1
            const urgency=1-tc/2.5
            w.x+=-fz*side*.9*urgency*dt; w.z+=fx*side*.9*urgency*dt
            w.speed=Math.max(w.speed*(1-.6*urgency*dt),.4)
          }
          if (d2>1.44) continue
          // Never closer than shoulder to shoulder.
          if (d2>.64) continue
          const push=(.8-d)*.5/d
          a.x-=dx*push; a.z-=dz*push; b.x+=dx*push; b.z+=dz*push
        }
        // Getting off: ease round the people standing inside the car. (Those
        // getting on squeeze past; once in, they take a free spot of their own.)
        if (a.mode==='walk' && Math.abs(a.x)>9.4 && a.goal==='exitCar') {
          for (const [i,set] of riding.entries()) {
            const tr=trains[i]; if (Math.sign(tr.x)!==Math.sign(a.x)) continue
            for (const j of set) {
              const b=agents[j]; if (b.sit) continue
              const dx=a.x-(tr.x+b.offX), dz=a.z-(tr.front+b.offZ), d=Math.hypot(dx,dz)
              if (d<.4&&d>1e-4) {const k=Math.min(.4-d,.6*dt);a.x+=dx/d*k;a.z+=dz/d*k}
            }
          }
        }
        if (Math.abs(player.y-a.y)<1) {
          // Walkers give the player a wider berth (a face right at the camera
          // fills the view) and step round to the side instead of bumping.
          const dx=a.x-player.x, dz=a.z-player.z, d=Math.hypot(dx,dz)
          const r=a.mode==='walk'?.9:.65
          if (d<r&&d>1e-4) {
            const k=a.mode==='walk'?Math.min(r-d,2.5*dt):r-d
            a.x+=dx/d*k; a.z+=dz/d*k
            if (a.mode==='walk') {a.x+=-dz/d*1.2*dt; a.z+=dx/d*1.2*dt}
          }
          if (d<.5&&d>1e-4) {a.x+=dx/d*(.5-d);a.z+=dz/d*(.5-d)}
        }
        // Stay inside the walkable areas.
        // Stay inside the walkable areas: the hall, the passages through the
        // arcade and the platforms (clear of the seats).
        const ax=Math.abs(a.x), sx=Math.sign(a.x)||1, pc=nearestPassage(a.z)
        if (a.goal!=='board'&&a.goal!=='exitCar'&&a.goal!=='boardWait'&&a.goal!=='takeSpot') {
          if (ax<=4.05) {if (ax>2.9) a.z=clamp(a.z,-42.4,42.4)}
          else if (ax<7.05) {
            if (Math.abs(a.z-pc)<1.1) a.z=clamp(a.z,pc-1.1,pc+1.1)
            else a.x=sx*(ax<5.5?4.05:7.05)
          } else {a.x=sx*Math.min(ax,a.mode==='walk'?8.4:8.8); a.z=clamp(a.z,-50,50)}
        }
      }
      // Look at the player when close, otherwise glance around now and then.
      const pdx=player.x-a.x, pdz=player.z-a.z
      if (t>a.nextLook) {
        a.lookAt=Math.random()<.5?0:rnd(-1,1);a.nextLook=t+rnd(2.5,8)
        // Talking: look at one of the others, then another.
        if (LIVELY && a.mates.length && Math.random()<.8) {
          const b=agents[pick(a.mates)]; a.lookAt=wrap(Math.atan2(b.x-a.x,b.z-a.z)-a.heading)
        }
      }
      let want=Math.hypot(pdx,pdz)<4&&Math.abs(player.y-a.y)<2?wrap(Math.atan2(pdx,pdz)-a.heading):a.lookAt
      if (LIVELY) {
        const sk=a.side>0?1:0
        // Everyone waiting on that side watches the train come in.
        if (a.mode==='idle' && a.goal==='wait' && a.side && zone(a.x)!==0 && arriving[sk] && (a.curious||arriving[sk]===2)) want=wrap(tunnel[sk]-a.heading)
        // Eyes on the phone.
        else if (a.phone>.5) want=a.lookAt*.2
        // Walking, people mostly look where they are going.
        if (a.mode==='walk') want*=.4
      }
      a.headYaw=damp(a.headYaw,clamp(want,-1.1,1.1),4,dt)
    }

    // ---------------------------------------------------------- animation
    for (const a of agents) {
      if (a.mode==='pool') continue
      let want:Clip=a.idleClip, time=0
      if (a.mode==='stand') {want='StandUp'; time=t-a.standT0}
      else if (a.mode==='sit' && a.sitT0>=0 && t-a.sitT0>=.5) {
        const e=t-a.sitT0-.5
        if (e<SIT_TIME) {want='SitDown'; time=e} else want='Seated'
      }
      else if (a.mode==='aboard' && a.sit && a.sitT0>=0 && t-a.sitT0<SIT_TIME) {want='SitDown'; time=t-a.sitT0}
      else if (a.mode==='aboard' && a.sit) want='Seated'
      else if (a.speed>.05) want=a.walkClip
      if (want!==a.clip) {
        // Stopping: a new way of standing, picked up somewhere in its loop,
        // so nobody stands in time with anyone else.
        if (IDLES.includes(want) && !IDLES.includes(a.clip)) {a.idleClip=want=pick(IDLES)}
        a.prev=a.clip; a.prevT=a.clipT; a.clip=want; a.blend=0
        a.clipT=LOOP[want]?rnd(0,30):0
      }
      // Standing a long while: shift to another way of standing now and then.
      if (LIVELY && IDLES.length>1 && IDLES.includes(want) && a.clip===want && a.blend>=1 && t>a.nextIdle) {
        a.nextIdle=t+rnd(15,40)
        const next=pick(IDLES.filter(c=>c!==a.clip))
        a.idleClip=next; a.prev=a.clip; a.prevT=a.clipT; a.clip=next; a.blend=0; a.clipT=rnd(0,30); want=next
      }
      if (want==='SitDown'||want==='StandUp') a.clipT=time
      else a.clipT+=dt*(WALKS.includes(want)?a.speed/(STRIDE*a.scale):a.tempo)
      a.prevT+=dt
      a.blend=Math.min(1,a.blend+dt/(LIVELY&&IDLES.includes(a.prev)&&IDLES.includes(a.clip)?1.2:.25))
    }

    // ---------------------------------------------------------- drawing
    // The nearest people get a full skinned clone.
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    view.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth)
    const range=batched?18:isMobile?26:40
    const ranked=agents.map((a,k)=>{
      bounds.center.set(a.x,a.y+1,a.z)
      const d=a.mode==='pool'?Infinity:cam.distanceToSquared(bounds.center)
      // Favour the same aisle over passengers behind the arcade.
      const cost=!batched && zone(cam.x)!==zone(a.x)?d+225:d
      return {k,d:batched || d<4 || view.intersectsSphere(bounds)?cost:Infinity}
    }).filter(r=>r.d<range*range).sort((x,y)=>x.d-y.d).slice(0,budget).map(r=>r.k)
    const nearSet=new Set(ranked)
    for (const s of slots) if (s.agent>=0 && !nearSet.has(s.agent)) {s.agent=-1;s.root.visible=false}
    for (const k of ranked) {
      if (slots.some(s=>s.agent===k)) continue
      const s=slots.find(s=>s.agent<0&&s.v===variantOf(k)) ?? (!batched && slots.find(s=>s.agent<0))
      if (s) {s.agent=k;s.poseAt=0}
    }
    for (const ph of phones) if (ph) ph.visible=false
    for (const [si,s] of slots.entries()) {
      if (s.agent<0) continue
      const a=agents[s.agent]
      if(s.dressed!==s.agent){s.dressed=s.agent;const o=outfits[s.agent];s.dress(o);for(const c of s.cloth)c.mat.color.copy(o[c.key])}
      s.root.visible=true
      s.root.position.set(a.x,a.y,a.z)
      s.root.rotation.y=a.heading
      s.root.scale.setScalar(a.scale)
      // Keep motion smooth but sample distant poses at most 20 times a second.
      if (!batched && s.root.position.distanceToSquared(cam)>144) {
        if (t<s.poseAt) continue
        s.poseAt=t+.05
      }
      for (const c of ALL_CLIPS) {
        const act=s.actions[c]
        const w=c===a.clip?a.blend:(c===a.prev?1-a.blend:0)
        act.setEffectiveWeight(w)
        const time=c===a.clip?a.clipT:a.prevT
        act.time=LOOP[c]?time%act.getClip().duration:Math.min(time,act.getClip().duration)
      }
      s.mixer.update(0)
      if (REAL_PEOPLE && s.root.position.distanceToSquared(cam)<400) levelHead(s.root,a)
      // Hands on rails and poles only where they can be seen.
      if (REAL_PEOPLE && a.mode==='aboard' && !a.sit && a.train>=0 && s.root.position.distanceToSquared(cam)<225) holdRail(s.root,a)
      // Heads turn and tip over phones, a hand holds the phone: close by only.
      const near2=s.root.position.distanceToSquared(cam)
      if (LIVELY && REAL_PEOPLE && near2<225) {
        const holding=a.phone>.01 && near2<144 && !(a.mode==='aboard' && !a.sit)
        if (holding) {
          let ph=phones[si]
          if (!ph) {ph=phones[si]=makePhone(); scene.add(ph)}
          holdPhone(s.root,a.heading,a.scale,a.phoneHand,T.MathUtils.smoothstep(a.phone,0,1),ph)
        }
        turnHead(s.root,a.heading,a.headYaw*(1-.7*a.phone),.45*(holding?a.phone:0))
      }
    }
    // Everyone else: instanced pieces from the sampled bone tables, packed so
    // each body draws only the passengers actually shown (hidden ones would
    // still cost their full vertex work).
    const shown=variants.map(()=>0)
    frame++
    for (const [k,a] of agents.entries()) {
      const box=boxes[k]
      const isNear=nearSet.has(k)&&slots.some(s=>s.agent===k)
      if (a.mode==='pool' || (!batched && !isNear)) box.x=1e4
      else {box.x=(a.mode==='walk'||a.mode==='idle'||a.mode==='sit'||a.mode==='stand')?a.x:1e4; box.z=a.z}
      if (!batched) continue
      const vv=variants[variantOf(k)], draw=vv.draw, B=vv.bones.length
      if (a.mode==='pool'||isNear) continue
      const slot=shown[variantOf(k)]++
      const clip=a.blend>.5?a.clip:a.prev, time=a.blend>.5?a.clipT:a.prevT
      const tb=vv.tables[clip]
      const f=LOOP[clip]?Math.floor(time*FPS)%(tb.frames-1):Math.min(tb.frames-1,Math.floor(time*FPS))
      root.compose(p.set(a.x,a.y,a.z),q.setFromAxisAngle(T.Object3D.DEFAULT_UP,a.heading),sc.setScalar(a.scale))
      // The pose (bind offset × bone) only changes with the animation frame;
      // far away it may lag up to two frames. Placement is applied every frame.
      const pc=poses[k]??={clip:'',f:-1,at:0,m:new Float32Array(draw.length*16)}
      const far=(a.x-cam.x)**2+(a.z-cam.z)**2>100
      if ((pc.clip!==clip || pc.f!==f) && (!far || frame-pc.at>=3 || pc.f<0)) {
        pc.clip=clip; pc.f=f; pc.at=frame
        draw.forEach((d,j)=>{boneM.fromArray(tb.m,(f*B+d.piece.bone)*16);m.multiplyMatrices(d.piece.pre,boneM).toArray(pc.m,j*16)})
      }
      draw.forEach((d,j)=>{
        d.mesh.setMatrixAt(slot,m.multiplyMatrices(root,boneM.fromArray(pc.m,j*16)))
        if (d.key) d.mesh.setColorAt(slot,outfits[k][d.key])
      })
    }
    variants.forEach((vv,i)=>{for (const d of vv.draw) {
      d.mesh.count=shown[i]
      d.mesh.instanceMatrix.needsUpdate=true
      if (d.mesh.instanceColor) d.mesh.instanceColor.needsUpdate=true
    }})
  }
  return (dt:number, t:number, player:{x:number,z:number,y:number}) => {
    if (!warmed) {warmed=true; for (let s=0;s<warm;s+=.1) update(.1,s,player)}
    update(dt,t+warm,player)
  }
}
