import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lightMaterials } from './materials'

// Three escalators in an inclined shaft from the end of the central hall up
// to the vestibule. Each has a flat run at both ends where the steps come out
// of and go under the comb plates, and a thirty-degree incline in between.
export const escalator={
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
}
const incline=(escalator.top-escalator.bottom)/Math.cos(escalator.angle)
export const total=escalator.flat*2+incline
export const lower=escalator.bottom-escalator.flat
export const upper=escalator.top+escalator.flat

// Point on the step path, s measured from the lower comb plate.
export function pathAt(s:number){
  const {flat,bottom,top,rise,angle}=escalator
  if(s<flat)return {z:bottom-flat+s,y:0}
  if(s<flat+incline){const d=s-flat;return {z:bottom+d*Math.cos(angle),y:d*Math.sin(angle)}}
  return {z:top+s-flat-incline,y:rise}
}
// Height of the step surface at a given z.
export function heightAt(z:number){
  const {bottom,top,rise}=escalator
  if(z<=bottom)return 0
  if(z>=top)return rise
  return (z-bottom)*Math.tan(escalator.angle)
}

function stepGeometry(){
  const {pitch,width}=escalator
  const rise=pitch*Math.tan(escalator.angle)
  // Tread, riser below its lower edge, and the cleats' shadow line.
  const tread=new T.BoxGeometry(width-.04,.035,pitch-.015)
  const riser=new T.BoxGeometry(width-.04,rise,.012)
  riser.translate(0,-rise/2,-pitch/2+.01)
  const edge=new T.BoxGeometry(width-.04,.004,.05)
  edge.translate(0,.019,-pitch/2+.03)
  return {body:mergeGeometries([tread,riser]),edge}
}

import { stationState } from './stations'

// Moving steps, one instanced mesh per lane for the aluminium steps and one
// for their yellow edges.
export function movingSteps(scene:T.Scene,probes:T.Data3DTexture){
  const {body,edge}=stepGeometry()
  const metal=new T.MeshStandardMaterial({color:0x9ea2a6,roughness:.34,metalness:.85})
  const yellow=new T.MeshStandardMaterial({color:0xe8b21c,roughness:.5,metalness:.1})
  const count=Math.ceil(total/escalator.pitch)
  const group=new T.Group()
  const lanes=escalator.lanes.map(x=>{
    const steps=new T.InstancedMesh(body,metal,count)
    const edges=new T.InstancedMesh(edge,yellow,count)
    for(const m of [steps,edges]){
      m.frustumCulled=false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.add(m)
    }
    return {x,dir:x===escalator.down?-1:1,steps,edges}
  })
  scene.add(group)
  lightMaterials(group,probes)
  const m=new T.Matrix4(), hidden=new T.Matrix4().makeScale(0,0,0)
  return (t:number)=>{
    group.visible=stationState.current!=='ganclik'
    if(!group.visible)return
    for(const {x,dir,steps,edges} of lanes){
      for(let k=0;k<count;k++){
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
