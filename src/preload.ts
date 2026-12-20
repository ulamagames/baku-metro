import * as T from 'three'
import type { StationData } from './station.worker'
import type { StationId } from './stations'
import { registerEscalator } from './escalator'
import { surface } from './surface'
import { buildStationModel } from './stationModel'
import { batchScene } from './batch'
import { snapshotStationObstacles, restoreStationObstacles } from './parts'

async function buildOffThread(id:StationId,limit:number){
  const worker=new Worker(new URL('./station.worker.ts',import.meta.url),{type:'module'})
  return new Promise<StationData>((resolve,reject)=>{
    worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data)
    worker.onerror=e=>reject(new Error(e.message))
    worker.postMessage({id,limit})
  }).finally(()=>worker.terminate())
}

export async function preloadStation(id:StationId,limit:number){
  let data:StationData
  try{
    data=await buildOffThread(id,limit)
  }catch(err){
    // Keep travel available on browsers without worker canvas support.
    console.warn('Station worker unavailable',err)
    const saved=snapshotStationObstacles()
    try{
      const model=await batchScene(await buildStationModel(id))
      return {model,obstacles:snapshotStationObstacles()}
    }finally{
      restoreStationObstacles(saved)
    }
  }
  const textures:Record<string,T.Texture>={}
  await Promise.all([...data.textures].map(async ([key,t])=>{
    if(t.surface){
      textures[key]=surface(t.surface)
      return
    }
    let map:T.Texture
    if(t.levels){
      const {data,width,height}=t.levels[0]
      map=new T.DataTexture(data,width,height)
      map.mipmaps=t.levels
      map.minFilter=T.LinearMipmapLinearFilter
      map.magFilter=T.LinearFilter
      map.needsUpdate=true
    }else{
      // Decoded off the main thread, already flipped: uploading it is then cheap.
      const photos=new T.ImageBitmapLoader().setOptions({imageOrientation:t.flipY?'flipY':'none',premultiplyAlpha:'none'})
      map=new T.Texture(await photos.loadAsync(t.url!) as ImageBitmap)
      map.flipY=false
      map.needsUpdate=true
    }
    map.wrapS=t.wrapS; map.wrapT=t.wrapT
    map.anisotropy=t.anisotropy
    map.colorSpace=t.colorSpace
    map.repeat.fromArray(t.repeat)
    textures[key]=map
  }))
  const loader=new T.MaterialLoader().setTextures(textures)
  const model=new T.Group()
  for(const [i,m] of data.meshes.entries()){
    // A few meshes per frame: rebuilding them all at once is a visible hitch on slow CPUs.
    if(i%6===5)await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))
    const mat=loader.parse(m.material) as T.MeshStandardMaterial
    mat.color.fromArray(m.color)
    mat.emissive.fromArray(m.emissive)
    const g=new T.BufferGeometry()
    for(const a of m.attributes)g.setAttribute(a.name,a.stride===a.itemSize
      ? new T.BufferAttribute(a.array,a.itemSize,a.normalized)
      : new T.InterleavedBufferAttribute(new T.InterleavedBuffer(a.array,a.stride),a.itemSize,0,a.normalized))
    if(m.index)g.setIndex(new T.BufferAttribute(m.index.array,1))
    g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(m.centre),m.radius)
    const mesh=m.instances?new T.InstancedMesh(g,mat,m.instances.array.length/16):new T.Mesh(g,mat)
    if(mesh instanceof T.InstancedMesh && m.instances){
      mesh.instanceMatrix.array.set(m.instances.array)
      mesh.count=m.instances.count
    }
    mesh.matrix.fromArray(m.matrix)
    mesh.matrixAutoUpdate=false
    mesh.castShadow=!mat.transparent
    mesh.receiveShadow=true
    model.add(mesh)
  }
  if(data.escalator)registerEscalator(id,data.escalator)
  return {model,obstacles:data.obstacles}
}
