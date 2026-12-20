import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { buildModel } from '../src/model'
import { batchScene } from '../src/batch'
import { loadSurfaces } from '../src/surface'
import { walkways, walkHeight, obstacles } from '../src/parts'

// Gap audit for any station: sample a grid at eye height, keep only points
// that stand on a floor and sit under a ceiling (inside the station), then
// cast rays in every direction. A ray that escapes means a hole. Looking
// straight down a running tunnel is allowed.
async function audit() {
  const loader=new T.TextureLoader()
  await loadSurfaces(async key=>key.endsWith('-normal')?new T.Texture():loader.loadAsync('/texture-sources/surfaces/'+(key==='ballast'?'../rails/Diffuse.jpg':key+'_diff_'+(key==='asphalt_02'||key==='corrugated_iron'?'1k':'2k')+'.jpg')).catch(()=>new T.Texture()))
  const model=await batchScene(await buildModel())
  model.updateMatrixWorld(true)
  const positions:number[]=[]
  model.traverse(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    const p=g.attributes.position, v=new T.Vector3()
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);positions.push(v.x,v.y,v.z)}
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const bvh=new MeshBVH(geo)
  const side=T.DoubleSide, ray=new T.Ray()
  const hit=(o:T.Vector3,d:T.Vector3,max:number)=>{ray.set(o,d);const h=bvh.raycastFirst(ray,side);return !!h&&h.distance<max}
  const down=new T.Vector3(0,-1,0), up=new T.Vector3(0,1,0)
  const points:T.Vector3[]=[]
  for(let x=-12.85;x<=13;x+=1)for(let z=-57.85;z<=58;z+=1.5){
    // Not inside solid blocks (pylons, end blocks, benches) the player cannot enter.
    if(obstacles.some(o=>Math.abs(x-o.x)<o.w+.2&&Math.abs(z-o.z)<o.d+.2))continue
    // Only where the player can stand: the platform and hall.
    if(Math.abs(x)>9.1)continue
    const p=new T.Vector3(x,1.6,z)
    // Beyond the platform end the exit is checked from its walkways instead
    // (the ground grid there lies inside stair and floor masses).
    if(walkways.length && z>42.6 && Math.abs(x)<8.5)continue
    if(hit(p,down,2.2)&&hit(p,up,9))points.push(p)
  }
  // Also stand on every walkway (stairs, landings, escalators, ticket halls).
  for(const w of walkways)for(let x=w.x0+.3;x<=w.x1-.3;x+=.8)for(let z=w.z0;z<=w.z1;z+=.8){
    points.push(new T.Vector3(x,walkHeight(w,z)+1.6,z))
  }
  const dirs:T.Vector3[]=[]
  const n=256
  for(let i=0;i<n;i++){const y=1-(i+.5)*2/n,r=Math.sqrt(1-y*y),a=i*2.39996323;dirs.push(new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r))}
  let leaks=0
  const where=new Map<string,string>()
  for(const p of points)for(const d of dirs){
    if(Math.abs(d.z)>.95 && p.y<3)continue
    ray.set(p,d)
    if(!bvh.raycastFirst(ray,side)){leaks++;const k=`${Math.round(p.x)},${p.y.toFixed(1)},${Math.round(p.z)}`;if(!where.has(k))where.set(k,d.toArray().map(v=>v.toFixed(2)).join(','))}
  }
  console.log('GAPS '+location.search+' points '+points.length+' leaks '+leaks)
  for(const [k,d] of [...where].slice(0,40))console.log('  at '+k+' dir '+d)
  document.title='done'
}
audit().catch(e=>{console.error('FAIL',e);document.title='done'})
