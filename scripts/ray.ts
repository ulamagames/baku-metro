import * as T from 'three'
import { buildModel } from '../src/model'
import { loadSurfaces } from '../src/surface'

// Cast rays on the unbatched model: ?station=&r=x,y,z,dx,dy,dz;...
async function run() {
  const q=new URLSearchParams(location.search)
  const loader=new T.TextureLoader()
  await loadSurfaces(async key=>key.endsWith('-normal')?new T.Texture():loader.loadAsync('/texture-sources/surfaces/'+(key==='ballast'?'../rails/Diffuse.jpg':key+'_diff_'+(key==='asphalt_02'||key==='corrugated_iron'?'1k':'2k')+'.jpg')).catch(()=>new T.Texture()))
  const model=await buildModel(); model.updateMatrixWorld(true)
  model.traverse(o=>{ const m=(o as T.Mesh).material as T.Material; if(m) m.side=T.DoubleSide })
  for (const r of q.get('r')!.split(';')) {
    const v=r.split(',').map(Number)
    const rc=new T.Raycaster(new T.Vector3(v[0],v[1],v[2]),new T.Vector3(v[3],v[4],v[5]).normalize())
    const h=rc.intersectObject(model,true)[0]
    console.log('RAY',r,h?`hit ${h.distance.toFixed(2)} at ${h.point.toArray().map(x=>x.toFixed(2))} ${(h.object as T.Mesh).geometry.type} mat=${((h.object as T.Mesh).material as T.MeshStandardMaterial).color?.getHexString()} emis=${((h.object as T.Mesh).material as T.MeshStandardMaterial).emissiveIntensity}`:'MISS')
  }
  document.title='done'
}
run().catch(e=>{console.error('FAIL',e);document.title='done'})
