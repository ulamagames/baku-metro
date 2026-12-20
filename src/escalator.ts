import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lightMaterials } from './materials'

// Three escalators in an inclined shaft from the end of the central hall up
// to the vestibule. Each has a flat run at both ends where the steps come out
// of and go under the comb plates, and a thirty-degree incline in between.
export type EscalatorConfig={
  lanes:number[], down:number, bottom:number, top:number, rise:number,
  flat:number, angle:number, speed:number, pitch:number, width:number,
  base:number,        // floor height at the lower comb plate
}
export const NIZAMI_ESCALATOR:EscalatorConfig={
  lanes:[-2.1,0,2.1],
  // Seen from the bottom, the right-hand escalator comes down.
  down:-2.1,
  bottom:47,          // start of the incline
  top:86.84,          // end of the incline
  rise:23,
  flat:1.2,           // flat run at each end
  angle:Math.PI/6,
  speed:.8,           // m/s along the steps
  pitch:.4,           // step depth
  width:1,
  base:0,
}
// The escalators of the station on screen. Stations register their own
// bank while building; the active one is swapped in with the station.
export const escalator:EscalatorConfig={...NIZAMI_ESCALATOR}
const registry=new Map<string,EscalatorConfig>([['nizami',NIZAMI_ESCALATOR]])
export function registerEscalator(id:string,cfg:EscalatorConfig){registry.set(id,cfg)}
export const escalatorState={active:true}
export let total=0, lower=0, upper=0
function derive(){
  const incline=(escalator.top-escalator.bottom)/Math.cos(escalator.angle)
  total=escalator.flat*2+incline
  lower=escalator.bottom-escalator.flat
  upper=escalator.top+escalator.flat
}
derive()
// Deep stations without their own bank share Nizami's escalator shaft.
export function useEscalator(id:string,deep:boolean){
  const cfg=registry.get(id)
  escalatorState.active=!!cfg || deep
  Object.assign(escalator,cfg??NIZAMI_ESCALATOR)
  derive()
}
// Nizami's numbers, for the crowd that walks only there.
export const nizamiLower=NIZAMI_ESCALATOR.bottom-NIZAMI_ESCALATOR.flat
export const nizamiUpper=NIZAMI_ESCALATOR.top+NIZAMI_ESCALATOR.flat
export function nizamiHeightAt(z:number){
  const {bottom,top,rise,angle}=NIZAMI_ESCALATOR
  return z<=bottom?0:z>=top?rise:(z-bottom)*Math.tan(angle)
}

// Point on the step path, s measured from the lower comb plate.
export function pathAt(s:number){
  const {flat,bottom,top,rise,angle,base}=escalator
  const incline=(top-bottom)/Math.cos(angle)
  if(s<flat)return {z:bottom-flat+s,y:base}
  if(s<flat+incline){const d=s-flat;return {z:bottom+d*Math.cos(angle),y:base+d*Math.sin(angle)}}
  return {z:top+s-flat-incline,y:base+rise}
}
// Height of the step surface at a given z.
export function heightAt(z:number){
  const {bottom,top,rise,base}=escalator
  if(z<=bottom)return base
  if(z>=top)return base+rise
  return base+(z-bottom)*Math.tan(escalator.angle)
}

function stepGeometry(){
  const {pitch,width}=escalator
  const rise=pitch*Math.tan(escalator.angle)
  // Tread, riser below its lower edge, and the cleats' shadow line.
  const tread=new T.BoxGeometry(width-.04,.035,pitch-.015)
  const riser=new T.BoxGeometry(width-.04,rise,.012)
  riser.translate(0,-rise/2,-pitch/2+.01)
  // Yellow demarcation: the front edge and both sides of every step.
  const front=new T.BoxGeometry(width-.04,.004,.05)
  front.translate(0,.019,-pitch/2+.03)
  const sides=[-1,1].map(e=>new T.BoxGeometry(.04,.004,pitch-.03).translate(e*(width/2-.05),.019,0))
  return {body:mergeGeometries([tread,riser]),edge:mergeGeometries([front,...sides])}
}


// Moving steps, one instanced mesh per lane for the aluminium steps and one
// for their yellow edges.
export function movingSteps(scene:T.Scene,probes:T.Data3DTexture){
  const {body,edge}=stepGeometry()
  // Cleated aluminium: fine grooves running the way the steps travel.
  const c=document.createElement('canvas'); c.width=256; c.height=16
  const g=c.getContext('2d')!
  g.fillStyle='#b4b8bc'; g.fillRect(0,0,256,16)
  for(let i=0;i<48;i++){g.fillStyle='#3e4246';g.fillRect(i*256/48+2,0,2.2,16)}
  const cleats=new T.CanvasTexture(c); cleats.colorSpace=T.SRGBColorSpace; cleats.anisotropy=8
  const metal=new T.MeshStandardMaterial({color:0xffffff,map:cleats,roughness:.4,metalness:.75})
  const yellow=new T.MeshStandardMaterial({color:0xe8b21c,roughness:.5,metalness:.1})
  const count=200
  const group=new T.Group()
  const lanes=[0,1,2].map(i=>{
    const steps=new T.InstancedMesh(body,metal,count)
    const edges=new T.InstancedMesh(edge,yellow,count)
    for(const m of [steps,edges]){
      m.frustumCulled=false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.add(m)
    }
    return {i,steps,edges}
  })
  scene.add(group)
  lightMaterials(group,probes)
  const m=new T.Matrix4(), hidden=new T.Matrix4().makeScale(0,0,0)
  return (t:number)=>{
    group.visible=escalatorState.active
    if(!group.visible)return
    const n=Math.min(count,Math.ceil(total/escalator.pitch))
    for(const {i,steps,edges} of lanes){
      const x=escalator.lanes[i], dir=x===escalator.down?-1:1
      for(let k=n;k<count;k++){steps.setMatrixAt(k,hidden);edges.setMatrixAt(k,hidden)}
      for(let k=0;k<n;k++){
        const s=(((k*escalator.pitch+dir*escalator.speed*t)%total)+total)%total
        // Steps slip under the comb plates at both ends.
        if(s<.12||s>total-.12){steps.setMatrixAt(k,hidden);edges.setMatrixAt(k,hidden);continue}
        const p=pathAt(s)
        m.makeTranslation(x,p.y+.02,p.z)
        steps.setMatrixAt(k,m)
        edges.setMatrixAt(k,m)
      }
      steps.instanceMatrix.needsUpdate=true
      edges.instanceMatrix.needsUpdate=true
    }
  }
}
