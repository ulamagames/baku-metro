import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { obstacles } from './parts'
import { lightMaterials } from './materials'
import { trains, seatLayout } from './train'
import { hall, passageCentres, pylonCentres } from './baku'
import { escalator, heightAt, lower, upper } from './escalator'

// A crowd of passengers, all built from Xaliq.glb. The model's parts are
// grouped into a simple rig (hips, torso, head, thighs, shins) and drawn
// with one instanced mesh per part and material, near and far detail.
// People come down the escalators, wait on the platforms, sit, wander to
// look at the mosaics, get bored, board and leave on trains, arrive on
// trains, and go back up. How busy the station is rises and falls.

const KNEE=.47, CROTCH=.78, WAIST=1.02
type Part='hips'|'torso'|'head'|'thighA'|'thighB'|'shinA'|'shinB'
const PARTS:Part[]=['hips','torso','head','thighA','thighB','shinA','shinB']
const PIVOT:Record<Part,T.Vector3>={
  hips:new T.Vector3(0,0,0),
  torso:new T.Vector3(0,WAIST,0),
  head:new T.Vector3(0,1.5,0),
  thighA:new T.Vector3(-.12,.88,0), thighB:new T.Vector3(.12,.88,0),
  shinA:new T.Vector3(-.12,.47,0), shinB:new T.Vector3(.12,.47,0),
}

function partFor(name:string, x:number, y:number):Part {
  if (/^(Portrait|Ear)/.test(name)) return 'head'
  if (/^Tee/.test(name) && y<WAIST) return 'hips'
  if (/^(Neck|Tee|Sleeve|CrossedArm|Arm|Finger|Thumb|Bracelet|Watch|Dial|Hands)/.test(name)) return 'torso'
  if (/^(Sneaker|Lace)/.test(name)) return x<0?'shinA':'shinB'
  if (/^Joggers/.test(name)) {
    if (y>CROTCH) return 'hips'
    return y>KNEE?(x<0?'thighA':'thighB'):(x<0?'shinA':'shinB')
  }
  return 'hips'
}

type Piece={part:Part,material:T.Material,geometry:T.BufferGeometry}
// Split every mesh by triangle into parts and re-express it around the
// part's pivot; merge pieces that share part and material.
function rigPieces(scene:T.Object3D):Piece[] {
  scene.updateMatrixWorld(true)
  const buckets=new Map<string,{part:Part,material:T.Material,geos:T.BufferGeometry[]}>()
  const v=new T.Vector3(), n=new T.Vector3(), nm=new T.Matrix3()
  scene.traverse(o=>{
    if (!(o instanceof T.Mesh)) return
    const src=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    const pos=src.attributes.position, nor=src.attributes.normal, uv=src.attributes.uv
    nm.getNormalMatrix(o.matrixWorld)
    const out=new Map<Part,{p:number[],n:number[],u:number[]}>()
    for (let i=0;i<pos.count;i+=3) {
      let cx=0, cy=0
      const tri:number[][]=[]
      for (let j=0;j<3;j++) {
        v.fromBufferAttribute(pos,i+j).applyMatrix4(o.matrixWorld)
        tri.push([v.x,v.y,v.z]); cx+=v.x/3; cy+=v.y/3
      }
      const part=partFor(o.name,cx,cy)
      if (!out.has(part)) out.set(part,{p:[],n:[],u:[]})
      const b=out.get(part)!, pv=PIVOT[part]
      for (let j=0;j<3;j++) {
        b.p.push(tri[j][0]-pv.x,tri[j][1]-pv.y,tri[j][2]-pv.z)
        if (nor) {n.fromBufferAttribute(nor,i+j).applyMatrix3(nm).normalize(); b.n.push(n.x,n.y,n.z)} else b.n.push(0,1,0)
        if (uv) b.u.push(uv.getX(i+j),uv.getY(i+j)); else b.u.push(0,0)
      }
    }
    const mat=o.material as T.Material
    for (const [part,b] of out) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2))
      const key=part+'/'+mat.uuid
      if (!buckets.has(key)) buckets.set(key,{part,material:mat,geos:[]})
      buckets.get(key)!.geos.push(g)
    }
  })
  return [...buckets.values()].map(b=>({part:b.part,material:b.material,geometry:mergeGeometries(b.geos)!}))
}

type Mode='pool'|'descend'|'walk'|'idle'|'sit'|'ascend'|'aboard'
type Goal='wait'|'browse'|'leave'|'board'|'seat'|'roam'|'exitCar'
type Agent={
  mode:Mode, x:number, y:number, z:number, heading:number, speed:number, scale:number,
  route:{x:number,z:number}[], goal:Goal, side:number, until:number, gait:number,
  sit:number, seatKey:string, seatFrom:{x:number,z:number}|null, seatTo:{x:number,z:number,h:number}|null,
  train:number, offX:number, offZ:number, offH:number, lane:number,
  headYaw:number, lookAt:number, nextLook:number, born:number, bored:number,
}

const {clamp,damp,lerp}=T.MathUtils
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const rnd=(a:number,b:number)=>a+Math.random()*(b-a)
const pick=<X,>(xs:X[])=>xs[Math.floor(Math.random()*xs.length)]
const WALK=1.25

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
  const loader=new GLTFLoader()
  const base=import.meta.env.BASE_URL+'mosaics/'
  const [near,far]=await Promise.all([loader.loadAsync(base+'Xaliq.glb'),loader.loadAsync(base+'Xaliq-far.glb')])
  const N=clamp(Number(new URLSearchParams(location.search).get('crowd'))||100,0,200)
  const group=new T.Group()
  const draw:{lod:number,part:Part,mesh:T.InstancedMesh}[]=[]
  for (const [lod,gltf] of [[0,near],[1,far]] as const) {
    for (const p of rigPieces(gltf.scene)) {
      const mesh=new T.InstancedMesh(p.geometry,p.material,N)
      mesh.frustumCulled=false
      mesh.castShadow=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.add(mesh)
      draw.push({lod,part:p.part,mesh})
    }
  }
  scene.add(group)
  if (!location.search.includes('plain')) lightMaterials(group,probes,true)

  const agents:Agent[]=Array.from({length:N},()=>({
    mode:'pool',x:0,y:0,z:0,heading:0,speed:0,scale:rnd(.94,1.05),route:[],goal:'wait',side:1,until:0,gait:rnd(0,6),
    sit:0,seatKey:'',seatFrom:null,seatTo:null,train:-1,offX:0,offZ:0,offH:0,lane:0,
    headYaw:0,lookAt:0,nextLook:0,born:0,bored:0,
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
      go(a,{x:Math.sign(s.x)*7.25,z:s.z},'seat'); a.seatTo={x:s.x,z:s.z,h:s.h}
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
      a.offX=dir*(s.x+s.side*.05); a.offZ=dir*s.z; a.offH=wrap((dir*s.side>0?-Math.PI/2:Math.PI/2)); a.sit=1
    } else {
      const door=pick(tr.doors), dz=door-tr.front
      a.offX=rnd(-.35,.35); a.offZ=dz+rnd(-.5,.5); a.offH=rnd(-Math.PI,Math.PI); a.sit=0
    }
  }

  // ---------------------------------------------------------- per frame
  const root=new T.Matrix4(), hips=new T.Matrix4(), torso=new T.Matrix4()
  const tmp=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), one=new T.Vector3(1,1,1), p=new T.Vector3()
  const hidden=new T.Matrix4().makeScale(0,0,0)
  const cam=new T.Vector3()
  const mats:Record<Part,T.Matrix4>=Object.fromEntries(PARTS.map(k=>[k,new T.Matrix4()])) as Record<Part,T.Matrix4>
  const local=(x:number,y:number,z:number,rx:number,ry:number,rz:number)=>
    tmp.compose(p.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz,'YXZ')),one)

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
      const a=agents.find(a=>a.mode==='idle'&&a.goal!=='board'); if (a) {freeSeat(a);a.sit=0;leave(a)}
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
          const a=agents[k]; riding[i].delete(k); freeSeat(a)
          a.x=tr.x+a.offX; a.z=tr.front+a.offZ; a.sit=0; a.mode='walk'; a.train=-1
          const door=tr.doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
          a.route=[{x:tr.x,z:door},{x:s*8.4,z:door+rnd(-.4,.4)}]; a.goal='exitCar'; a.until=t
        }
      }
      if (tr.open>.85 && st.opened) {
        for (const a of agents) {
          if (a.side!==s || (a.mode!=='idle'&&a.mode!=='sit') || a.goal==='browse' || a.goal==='board') continue
          if (Math.abs(a.x)<6) continue
          const door=tr.doors.reduce((u,v)=>Math.abs(v-a.z)<Math.abs(u-a.z)?v:u)
          if (Math.abs(door-a.z)>16 || Math.random()<.15*dt) continue
          freeSeat(a); a.sit=0
          a.route=[{x:s*8.9,z:door+rnd(-.3,.3)},{x:tr.x-s*.2,z:door}]; a.goal='board'; a.mode='walk'; a.train=i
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
          a.x=tr.x+a.offX; a.z=tr.front+a.offZ; a.heading=a.offH; a.speed=0; a.y=0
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
          else if (a.goal==='seat') {a.mode='sit';a.seatFrom={x:a.x,z:a.z};a.until=t+rnd(25,90)}
          else if (a.goal==='exitCar') {Math.random()<.7?leave(a):plan(a,t)}
          else if (a.goal==='roam') plan(a,t)
          else {a.mode='idle';a.until=a.goal==='browse'?t+rnd(6,18):t+1e6}
          break
        }
        case 'sit': {
          a.speed=0
          const st=a.seatTo!, from=a.seatFrom!
          a.sit=Math.min(1,a.sit+dt/.9)
          a.x=lerp(from.x,st.x,a.sit); a.z=lerp(from.z,st.z,a.sit)
          a.heading+=wrap(st.h-a.heading)*Math.min(1,dt*5)
          // Sitting is also waiting for the train on this side.
          if (t>a.until && a.sit>=1) {freeSeat(a);a.sit=0;a.x=from.x;a.z=from.z;a.mode='walk';a.route=[{x:a.side*7.8,z:a.z}];a.goal='wait'}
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

    // ---------------------------------------------------------- matrices
    for (const [k,a] of agents.entries()) {
      const box=boxes[k]
      if (a.mode==='pool') {for (const d of draw) d.mesh.setMatrixAt(k,hidden);box.x=1e4;continue}
      box.x=(a.mode==='walk'||a.mode==='idle'||a.mode==='sit')?a.x:1e4; box.z=a.z
      const moving=a.speed>.05
      a.gait+=dt*a.speed*5
      const sw=moving?Math.sin(a.gait)*.45*Math.min(1,a.speed/WALK):0
      const sit=a.sit, breath=Math.sin(t*1.3+k)
      root.compose(p.set(a.x,a.y,a.z),q.setFromAxisAngle(T.Object3D.DEFAULT_UP,a.heading),one.clone().setScalar(a.scale))
      hips.copy(root).multiply(local(0,(moving?Math.abs(Math.cos(a.gait))*.025-.012:0)-.4*sit,0,0,0,0))
      for (const [th,sh,sign] of [['thighA','shinA',1],['thighB','shinB',-1]] as const) {
        const swing=sign*sw*(1-sit)
        mats[th].copy(hips).multiply(local(PIVOT[th].x,PIVOT[th].y,PIVOT[th].z,-swing-Math.PI/2*sit,0,0))
        mats[sh].copy(mats[th]).multiply(local(0,KNEE-PIVOT[th].y,0,Math.max(0,swing)*.7+Math.PI/2*sit,0,0))
      }
      mats.hips.copy(hips)
      torso.copy(hips).multiply(local(0,PIVOT.torso.y,0,(moving?.02:0)+breath*.004,a.headYaw*.2,moving?Math.sin(a.gait)*.015:Math.sin(t*.23+k)*.01))
      mats.torso.copy(torso)
      mats.head.copy(torso).multiply(local(0,PIVOT.head.y-PIVOT.torso.y,0,0,a.headYaw*.75,0))
      const lod=cam.distanceTo(p.set(a.x,a.y+1,a.z))<13?0:1
      for (const d of draw) d.mesh.setMatrixAt(k,d.lod===lod?mats[d.part]:hidden)
    }
    for (const d of draw) d.mesh.instanceMatrix.needsUpdate=true
  }
  return (dt:number, t:number, player:{x:number,z:number,y:number}) => {
    if (!warmed) {warmed=true; for (let s=0;s<warm;s+=.1) update(.1,s,player)}
    update(dt,t+warm,player)
  }
}
