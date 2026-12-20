import * as T from 'three'
import { loadPeople } from './humans'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { obstacles } from './parts'
import { lightMaterials } from './materials'
import { trains, seatLayout } from './train'
import { hall, passageCentres, pylonCentres } from './baku'
import { NIZAMI_ESCALATOR as escalator, nizamiHeightAt as heightAt, nizamiLower as lower, nizamiUpper as upper } from './escalator'

// A crowd of passengers built from two bodies, a man and a woman
// (Quaternius, CC0), with Idle, Walk, SitDown, Seated and StandUp clips,
// each passenger dressed and coloured differently. The nearest
// people are full skinned clones driven by the animations; everyone else is
// drawn instanced, each body part following its bone, from tables of bone
// poses sampled at 30 fps. People come down the escalators, wait on the
// platforms, sit, wander to look at the mosaics, get bored, board and leave
// on trains, arrive on trains, and go back up. How busy it is rises and falls.

type Clip='Idle'|'Walk'|'SitDown'|'Seated'|'StandUp'
const CLIPS:Clip[]=['Idle','Walk','SitDown','Seated','StandUp']
const LOOP:Record<Clip,boolean>={Idle:true,Walk:true,SitDown:false,Seated:true,StandUp:false}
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
      const bone=[...w.entries()].reduce((a,b)=>b[1]>a[1]?b:a)[0]
      const mat=(Array.isArray(o.material)?o.material[0]:o.material) as T.Material
      const key=bone+'/'+mat.uuid+'/'+pre.elements.map(x=>x.toFixed(4)).join(',')
      if (!out.has(key)) out.set(key,{bone,material:mat,pre,p:[],n:[],u:[]})
      const b=out.get(key)!
      for (let j=0;j<3;j++) {
        v.fromBufferAttribute(pos,i+j).applyMatrix4(o.bindMatrix); b.p.push(v.x,v.y,v.z)
        if (nor) {n.fromBufferAttribute(nor,i+j).applyMatrix3(nm).normalize(); b.n.push(n.x,n.y,n.z)} else b.n.push(0,1,0)
        b.u.push(uv?uv.getX(i+j):0,uv?uv.getY(i+j):0)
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
type Goal='wait'|'browse'|'leave'|'board'|'seat'|'roam'|'exitCar'
type Agent={
  mode:Mode, x:number, y:number, z:number, heading:number, speed:number, scale:number,
  route:{x:number,z:number}[], goal:Goal, side:number, until:number, gait:number,
  sit:number, seatKey:string, seatFrom:{x:number,z:number}|null, seatTo:{x:number,z:number,h:number}|null,
  train:number, offX:number, offZ:number, offH:number, lane:number,
  headYaw:number, lookAt:number, nextLook:number, born:number, bored:number,
  clip:Clip, clipT:number, prev:Clip, prevT:number, blend:number,
  sitT0:number, standT0:number, rise:number, after:(()=>void)|null,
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

export async function crowd(scene:T.Scene, probes:T.Data3DTexture, camera:T.Camera) {
  const people=await loadPeople()
  const N=clamp(Number(new URLSearchParams(location.search).get('crowd'))||100,0,200)
  const V=people.length
  const variantOf=(k:number)=>k%V
  const outfits=Array.from({length:N},(_,k)=>outfitFor(k))
  const group=new T.Group()
  // Far: per body, rigid pieces per bone, instanced; each passenger shows in
  // their own body's meshes only.
  const variants=people.map(person=>{
    const meshes:T.SkinnedMesh[]=[]
    person.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
    const bones=meshes[0].skeleton.bones
    const tables=sampleClips(person.scene,person.animations,bones,meshes[0].skeleton.boneInverses)
    const draw:{piece:Piece,mesh:T.InstancedMesh}[]=[]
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
      draw.push({piece,mesh})
    }
    return {bones,tables,draw}
  })
  scene.add(group)
  lightMaterials(group,probes,true)
  // Near: full skinned clones with their own mixers, a few of each body.
  const slots=Array.from({length:NEAR},(_,i)=>{
    const v=i%V, person=people[v]
    const root=cloneSkinned(person.scene)
    root.visible=false
    const clothMeshes:{mesh:T.Mesh,key:keyof Outfit}[]=[]
    root.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=false
      const key=part((o.material as T.Material).name)
      if(key){o.material=(o.material as T.Material).clone();dressable(o.material,key);clothMeshes.push({mesh:o,key:key as keyof Outfit})}}})
    scene.add(root)
    lightMaterials(root as T.Group,probes,true)
    const mixer=new T.AnimationMixer(root)
    const actions={} as Record<Clip,T.AnimationAction>
    for (const c of CLIPS) {
      const action=mixer.clipAction(person.animations.find(x=>x.name===c)!)
      action.setLoop(LOOP[c]?T.LoopRepeat:T.LoopOnce,Infinity)
      action.clampWhenFinished=true
      action.play(); action.setEffectiveWeight(0)
      actions[c]=action
    }
    // The station lighting swaps in its own materials: colour those.
    const cloth=clothMeshes.map(({mesh,key})=>({mat:mesh.material as T.MeshStandardMaterial,key}))
    return {root,mixer,actions,agent:-1,cloth,dressed:-1,v}
  })

  const agents:Agent[]=Array.from({length:N},()=>({
    mode:'pool',x:0,y:0,z:0,heading:0,speed:0,scale:rnd(.99,1.09),route:[],goal:'wait',side:1,until:0,gait:rnd(0,6),
    sit:0,seatKey:'',seatFrom:null,seatTo:null,train:-1,offX:0,offZ:0,offH:0,lane:0,
    headYaw:0,lookAt:0,nextLook:0,born:0,bored:0,
    clip:'Idle',clipT:rnd(0,3),prev:'Idle',prevT:0,blend:1,sitT0:-1,standT0:-1,rise:0,after:null,
  }))
  const boxes=agents.map(()=>({x:1e4,z:0,w:.24,d:.22,height:1.9}))
  obstacles.push(...boxes)
  const taken=new Set<string>()
  const riding=[new Set<number>(),new Set<number>()]
  const trainState=[{spawned:false,opened:false,boarded:false},{spawned:false,opened:false,boarded:false}]
  let nextSpawn=0, nextLeave=0

  // ---------------------------------------------------------- planning
  function plan(a:Agent, t:number) {
    const r=Math.random()
    if (r<.5) {
      a.side=Math.random()<.5?-1:1
      const spot={x:a.side*rnd(7.3,8.7),z:rnd(-44,44)}
      go(a,spot,'wait'); a.bored=t+rnd(25,60)
    } else if (r<.62) {
      const free=platformSeats.filter(s=>!taken.has(s.key))
      if (!free.length) return plan(a,t)
      const s=pick(free); taken.add(s.key); a.seatKey=s.key; a.side=Math.sign(s.x)
      go(a,{x:Math.sign(s.x)*7.3,z:s.z},'seat'); a.seatTo={x:s.x+Math.sign(s.x)*SEAT_BACK,z:s.z,h:s.h}; a.rise=.495-SEAT_H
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
  function ride(a:Agent, i:number, sitting:boolean, t:number) {
    const tr=trains[i], dir=tr.dir
    a.mode='aboard'; a.train=i; riding[i].add(agents.indexOf(a)); a.born=t
    const seats=trainSeats.map((s,k)=>({s,k})).filter(({k})=>!taken.has('t'+i+k))
    if (sitting && seats.length) {
      const {s,k}=pick(seats); taken.add('t'+i+k); a.seatKey='t'+i+k
      a.offX=dir*(s.x-s.side*SEAT_BACK); a.offZ=dir*s.z; a.offH=wrap((dir*s.side>0?-Math.PI/2:Math.PI/2)); a.sit=1; a.rise=.51-SEAT_H
    } else {
      const door=pick(tr.doors), dz=door-tr.front
      a.offX=rnd(-.35,.35); a.offZ=dz+rnd(-.5,.5); a.offH=rnd(-Math.PI,Math.PI); a.sit=0; a.rise=0
    }
  }

  // ---------------------------------------------------------- per frame
  const root=new T.Matrix4(), m=new T.Matrix4(), boneM=new T.Matrix4()
  const q=new T.Quaternion(), p=new T.Vector3(), sc=new T.Vector3()
  const hidden=new T.Matrix4().makeScale(0,0,0)
  const cam=new T.Vector3()

  function step(a:Agent, dt:number) {
    const target=a.route[0]
    if (!target) {a.speed=damp(a.speed,0,8,dt);return true}
    const dx=target.x-a.x, dz=target.z-a.z, d=Math.hypot(dx,dz)
    if (d<.12) {a.route.shift();return a.route.length===0}
    a.speed=damp(a.speed,WALK*(a.scale),5,dt)
    const s=Math.min(d,a.speed*dt)
    a.x+=dx/d*s; a.z+=dz/d*s
    a.heading+=wrap(Math.atan2(dx,dz)-a.heading)*Math.min(1,dt*7)
    return false
  }

  const warm=Number(new URLSearchParams(location.search).get('warm'))||0
  let warmed=false
  const update=(dt:number, t:number, player:{x:number,z:number,y:number}) => {
    camera.getWorldPosition(cam)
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

    // Trains: fill arriving trains, let people off, let waiting people on.
    trains.forEach((tr,i)=>{
      const st=trainState[i]
      if (tr.front>=1000) {
        for (const k of riding[i]) {const a=agents[k]; freeSeat(a); a.mode='pool'; a.train=-1}
        riding[i].clear(); st.spawned=st.opened=st.boarded=false; return
      }
      if (!st.spawned) {
        st.spawned=true
        const n=Math.round(4+busy*36)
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
      if (tr.open>.85 && st.opened) {
        for (const a of agents) {
          if (a.side!==s || (a.mode!=='idle'&&a.mode!=='sit') || a.goal==='browse' || a.goal==='board') continue
          if (Math.abs(a.x)<6) continue
          const door=tr.doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
          if (Math.abs(door-a.z)>16 || Math.random()<.15*dt) continue
          const board=()=>{a.sit=0;a.y=0;a.route=[{x:s*8.9,z:door+rnd(-.3,.3)},{x:tr.x-s*.2,z:door}];a.goal='board';a.mode='walk';a.train=i}
          if (a.mode==='sit') standUp(a,t,board); else {freeSeat(a);board()}
        }
      }
    })

    for (const [k,a] of agents.entries()) {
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
          a.x=tr.x+a.offX; a.z=tr.front+a.offZ; a.heading=a.offH; a.speed=0; a.y=a.sit?a.rise:0
          break
        }
        case 'walk': {
          if (a.goal==='board') {
            const tr=trains[a.train]
            if (tr.open<.6) {a.mode='idle';a.route=[];a.goal='wait';a.until=t+rnd(4,10);break}
          }
          if (!step(a,dt)) break
          if (a.goal==='leave') {a.mode='ascend';a.x=a.lane-.24;a.z=lower+.05;a.heading=0}
          else if (a.goal==='board') {
            const tr=trains[a.train]
            if (tr.open>.6) ride(a,a.train,Math.random()<.6,t); else {a.mode='idle';a.goal='wait'}
          }
          else if (a.goal==='seat') {a.mode='sit';a.seatFrom={x:a.x,z:a.z};a.until=t+rnd(25,90);a.sitT0=t;a.sit=0}
          else if (a.goal==='exitCar') {Math.random()<.7?leave(a):plan(a,t)}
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
          if (a.goal==='browse') a.heading+=wrap((a.side>0?Math.PI/2:-Math.PI/2)-a.heading)*Math.min(1,dt*3)
          if (a.goal==='wait') {
            a.heading+=wrap((a.side>0?Math.PI/2:-Math.PI/2)-a.heading)*Math.min(1,dt*2)
            // Bored of waiting: shuffle along, or give up and go.
            if (t>a.bored) {
              a.bored=t+rnd(20,50)
              if (Math.random()<.25) {leave(a);break}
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
          if (d2>.36||d2<1e-6) continue
          const d=Math.sqrt(d2), push=(.6-d)*.5/d
          a.x-=dx*push; a.z-=dz*push; b.x+=dx*push; b.z+=dz*push
        }
        if (Math.abs(player.y)<1) {
          const dx=a.x-player.x, dz=a.z-player.z, d=Math.hypot(dx,dz)
          if (d<.65&&d>1e-4) {a.x+=dx/d*(.65-d);a.z+=dz/d*(.65-d)}
        }
        // Stay inside the walkable areas.
        // Stay inside the walkable areas: the hall, the passages through the
        // arcade and the platforms (clear of the seats).
        const ax=Math.abs(a.x), sx=Math.sign(a.x)||1, pc=nearestPassage(a.z)
        if (a.goal!=='board'&&a.goal!=='exitCar') {
          if (ax<=4.05) {if (ax>2.9) a.z=clamp(a.z,-42.4,42.4)}
          else if (ax<7.05) {
            if (Math.abs(a.z-pc)<1.1) a.z=clamp(a.z,pc-1.1,pc+1.1)
            else a.x=sx*(ax<5.5?4.05:7.05)
          } else {a.x=sx*Math.min(ax,9.0); a.z=clamp(a.z,-50,50)}
        }
      }
      // Look at the player when close, otherwise glance around now and then.
      const pdx=player.x-a.x, pdz=player.z-a.z
      if (t>a.nextLook) {a.lookAt=Math.random()<.5?0:rnd(-1,1);a.nextLook=t+rnd(2.5,8)}
      const want=Math.hypot(pdx,pdz)<4&&Math.abs(player.y-a.y)<2?wrap(Math.atan2(pdx,pdz)-a.heading):a.lookAt
      a.headYaw=damp(a.headYaw,clamp(want,-1.1,1.1),4,dt)
    }

    // ---------------------------------------------------------- animation
    for (const a of agents) {
      if (a.mode==='pool') continue
      let want:Clip='Idle', time=0
      if (a.mode==='stand') {want='StandUp'; time=t-a.standT0}
      else if (a.mode==='sit' && a.sitT0>=0 && t-a.sitT0>=.5) {
        const e=t-a.sitT0-.5
        if (e<SIT_TIME) {want='SitDown'; time=e} else want='Seated'
      }
      else if (a.mode==='aboard' && a.sit) want='Seated'
      else if (a.speed>.05) want='Walk'
      if (want!==a.clip) {a.prev=a.clip; a.prevT=a.clipT; a.clip=want; a.clipT=0; a.blend=0}
      if (want==='SitDown'||want==='StandUp') a.clipT=time
      else a.clipT+=dt*(want==='Walk'?a.speed/(STRIDE*a.scale):1)
      a.prevT+=dt
      a.blend=Math.min(1,a.blend+dt/.25)
    }

    // ---------------------------------------------------------- drawing
    // The nearest people get a full skinned clone.
    const ranked=agents.map((a,k)=>({k,d:a.mode==='pool'?Infinity:cam.distanceToSquared(p.set(a.x,a.y+1,a.z))}))
      .filter(r=>r.d<18*18).sort((x,y)=>x.d-y.d).slice(0,NEAR).map(r=>r.k)
    const nearSet=new Set(ranked)
    for (const s of slots) if (s.agent>=0 && !nearSet.has(s.agent)) {s.agent=-1;s.root.visible=false}
    for (const k of ranked) {
      if (slots.some(s=>s.agent===k)) continue
      const s=slots.find(s=>s.agent<0&&s.v===variantOf(k)); if (s) s.agent=k
    }
    for (const s of slots) {
      if (s.agent<0) continue
      const a=agents[s.agent]
      if(s.dressed!==s.agent){s.dressed=s.agent;const o=outfits[s.agent];for(const c of s.cloth)c.mat.color.copy(o[c.key])}
      s.root.visible=true
      s.root.position.set(a.x,a.y,a.z)
      s.root.rotation.y=a.heading
      s.root.scale.setScalar(a.scale)
      for (const c of CLIPS) {
        const act=s.actions[c]
        const w=c===a.clip?a.blend:(c===a.prev?1-a.blend:0)
        act.setEffectiveWeight(w)
        const time=c===a.clip?a.clipT:a.prevT
        act.time=LOOP[c]?time%act.getClip().duration:Math.min(time,act.getClip().duration)
      }
      s.mixer.update(0)
    }
    // Everyone else: instanced pieces from the sampled bone tables.
    for (const [k,a] of agents.entries()) {
      const box=boxes[k]
      const isNear=nearSet.has(k)&&slots.some(s=>s.agent===k)
      if (a.mode==='pool') box.x=1e4
      else {box.x=(a.mode==='walk'||a.mode==='idle'||a.mode==='sit'||a.mode==='stand')?a.x:1e4; box.z=a.z}
      const vv=variants[variantOf(k)], draw=vv.draw, B=vv.bones.length
      if (a.mode==='pool'||isNear) {for (const d of draw) d.mesh.setMatrixAt(k,hidden);continue}
      const clip=a.blend>.5?a.clip:a.prev, time=a.blend>.5?a.clipT:a.prevT
      const tb=vv.tables[clip]
      const f=LOOP[clip]?Math.floor(time*FPS)%(tb.frames-1):Math.min(tb.frames-1,Math.floor(time*FPS))
      root.compose(p.set(a.x,a.y,a.z),q.setFromAxisAngle(T.Object3D.DEFAULT_UP,a.heading),sc.setScalar(a.scale))
      for (const d of draw) {
        boneM.fromArray(tb.m,(f*B+d.piece.bone)*16)
        m.multiplyMatrices(root,d.piece.pre).multiply(boneM)
        d.mesh.setMatrixAt(k,m)
      }
    }
    for (const vv of variants) for (const d of vv.draw) d.mesh.instanceMatrix.needsUpdate=true
  }
  return (dt:number, t:number, player:{x:number,z:number,y:number}) => {
    if (!warmed) {warmed=true; for (let s=0;s<warm;s+=.1) update(.1,s,player)}
    update(dt,t+warm,player)
  }
}
