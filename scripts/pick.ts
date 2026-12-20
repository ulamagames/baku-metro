import * as T from 'three'
import { buildModel } from '../src/model'
import { loadSurfaces } from '../src/surface'

// Which mesh is at a screen pixel? ?station=&eye=x,y,z&rot=pitch,yaw&px=x,y;x,y
// Uses the unbatched model so each hit names its own geometry and material.
async function pick() {
  const q=new URLSearchParams(location.search)
  const loader=new T.TextureLoader()
  await loadSurfaces(async key=>key.endsWith('-normal')?new T.Texture():loader.loadAsync('/texture-sources/surfaces/'+(key==='ballast'?'../rails/Diffuse.jpg':key+'_diff_'+(key==='asphalt_02'||key==='corrugated_iron'?'1k':'2k')+'.jpg')).catch(()=>new T.Texture()))
  const model=await buildModel()
  model.updateMatrixWorld(true)
  const [x,y,z]=q.get('eye')!.split(',').map(Number)
  const [pitch,yaw]=q.get('rot')!.split(',').map(Number)
  const cam=new T.PerspectiveCamera(61,1280/720,.045,420)
  cam.position.set(x,y,z); cam.rotation.set(pitch,yaw,0,'YXZ'); cam.updateMatrixWorld(true)
  for(const s of q.get('px')!.split(';')){
    const [px,py]=s.split(',').map(Number)
    const rc=new T.Raycaster(); rc.setFromCamera(new T.Vector2(px/640-1,1-py/360),cam)
    const hits=rc.intersectObject(model,true).slice(0,2).map(h=>{
      const o=h.object as T.Mesh, g=o.geometry; g.computeBoundingBox()
      const sz=g.boundingBox!.getSize(new T.Vector3())
      const c=(o.material as T.MeshStandardMaterial).color?.getHexString()
      return `${g.type} size=${sz.toArray().map(v=>v.toFixed(2))} at=${h.point.toArray().map(v=>v.toFixed(2))} mat=${c} parent=${o.parent?.name||o.parent?.type}`
    })
    console.log('PICK',s,hits.join(' | '))
  }
  document.title='done'
}
pick().catch(e=>{console.error('FAIL',e);document.title='done'})
