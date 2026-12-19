import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { buildModel } from '../src/model'
import { batchScene } from '../src/batch'
import { loadSurfaces } from '../src/surface'
import { hall, passageCentres } from '../src/baku'
import { escalator, heightAt, lower, upper } from '../src/escalator'

// Gap audit: from points a visitor can stand at, cast rays in all directions.
// Any ray that escapes the station without hitting a surface means a hole in
// the model. The running tunnels are excluded only along their own axis.
async function audit() {
  const loader=new T.TextureLoader()
  await loadSurfaces(async key=>key.endsWith('-normal')?new T.Texture():loader.loadAsync('/texture-sources/surfaces/'+(key==='ballast'?'../rails/Diffuse.jpg':key+'_diff_'+(key==='asphalt_02'||key==='corrugated_iron'?'1k':'2k')+'.jpg')))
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
  const side=T.DoubleSide
  const points:T.Vector3[]=[]
  const add=(x:number,z:number)=>{for(const y of [.4,1.6,3])points.push(new T.Vector3(x,y,z))}
  for(let z=-42;z<=42;z+=1.5)for(let x=-3.8;x<=3.8;x+=1.9)add(x,z)
  for(const s of [-1,1]){
    for(let z=-50;z<=50;z+=1.5)for(const x of [6.6,7.8,9])add(s*x,z)
    for(const z of passageCentres)add(s*(hall.half+hall.pylon)/2,z)
  }
  for(let z=43.5;z<=46.5;z+=1)for(let x=-3.8;x<=3.8;x+=1.9)add(x,z)
  for(let z=lower+.2;z<upper;z+=2)for(const x of escalator.lanes)for(const h of [.6,1.6])points.push(new T.Vector3(x,heightAt(z)+h,z))
  for(let z=88;z<=103;z+=1.5)for(let x=-7;x<=7;x+=1.75)points.push(new T.Vector3(x,24.6,z),new T.Vector3(x,23.4,z))
  const dirs:T.Vector3[]=[]
  const n=320
  for(let i=0;i<n;i++){const y=1-(i+.5)*2/n,r=Math.sqrt(1-y*y),a=i*2.39996323;dirs.push(new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r))}
  const ray=new T.Ray()
  const leaks:{p:number[],d:number[]}[]=[]
  for(const p of points)for(const d of dirs){
    // Looking straight down a running tunnel from the platform is allowed.
    if(Math.abs(p.x)>5 && Math.abs(d.z)>.97)continue
    ray.set(p,d)
    if(!bvh.raycastFirst(ray,side))leaks.push({p:p.toArray().map(v=>+v.toFixed(2)),d:d.toArray().map(v=>+v.toFixed(2))})
  }
  console.log('LEAKS '+leaks.length+' of '+points.length*n)
  const seen=new Set<string>()
  for(const l of leaks){
    const key=l.p.map(v=>Math.round(v)).join(',')
    if(seen.has(key))continue
    seen.add(key)
    console.log('leak from',l.p.join(','),'dir',l.d.join(','))
  }
  document.title='done'
}
audit().catch(e=>{console.error(e);document.title='done'})
