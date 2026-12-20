import * as T from 'three'
import { generateMipChain } from 'gputex/three'
import { buildStationModel } from './stationModel'
import { batchScene, setMaxAtlasSize } from './batch'
import { snapshotStationObstacles } from './parts'
import { stationEscalator } from './escalator'
import { loadSurfaces } from './surface'
import type { StationId } from './stations'

// One station per worker. The large temporary scene, canvas caches and
// collision lists all die with it. Only the final batches cross threads.
async function build(id:StationId,limit:number){
  setMaxAtlasSize(limit)
  await loadSurfaces(async name=>{
    const t=new T.Texture()
    t.userData.surface=name
    return t
  })
  const model=await batchScene(await buildStationModel(id))
  const transfer=new Set<Transferable>()
  const textures=new Map<string,ReturnType<typeof packTexture>>()
  function packTexture(t:T.Texture){
    const {wrapS,wrapT,anisotropy,colorSpace,repeat,flipY}=t
    // Worker-backed bitmaps can lose their contents after termination.
    // Flip before filtering, just like the GPU path, including odd mip heights.
    let levels
    if(t instanceof T.CanvasTexture){
      const c=t.image as OffscreenCanvas
      const {width,height}=c
      const {data}=c.getContext('2d')!.getImageData(0,0,width,height)
      if(flipY){
        const stride=width*4, row=new Uint8ClampedArray(stride)
        for(let y=0;y<Math.floor(height/2);y++){
          const a=y*stride,b=(height-1-y)*stride
          row.set(data.subarray(a,a+stride))
          data.copyWithin(a,b,b+stride)
          data.set(row,b)
        }
      }
      levels=generateMipChain({data,width,height})
      for(const level of levels)transfer.add(level.data.buffer as ArrayBuffer)
    }
    return {levels,surface:t.userData.surface as string|undefined,url:t.userData.url as string|undefined,
      wrapS,wrapT,anisotropy,colorSpace,repeat:repeat.toArray(),flipY}
  }
  // Keep texture references in Three's material JSON without encoding images.
  const meta={textures:{} as Record<string,{uuid:string}>}
  function attribute(a:T.BufferAttribute){
    // WebGPU needs a four-byte vertex stride. Padding packed colours,
    // normals and UVs here avoids Three doing it in the first render.
    const {itemSize,normalized}=a
    let array=a.array
    const bytes=array.BYTES_PER_ELEMENT
    const stride=itemSize>1?Math.ceil(itemSize*bytes/4)*4/bytes:itemSize
    if(stride!==itemSize){
      const ArrayType=array.constructor as new(n:number)=>T.TypedArray
      array=new ArrayType(a.count*stride)
      for(let i=0;i<a.count;i++)for(let j=0;j<itemSize;j++)array[i*stride+j]=a.array[i*itemSize+j]
    }
    transfer.add(array.buffer as ArrayBuffer)
    return {array,itemSize,normalized,stride}
  }
  const meshes=model.children.map(o=>{
    const mesh=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const {geometry:g,material:m}=mesh
    for(const t of Object.values(m)){
      if(!(t instanceof T.Texture) || textures.has(t.uuid))continue
      textures.set(t.uuid,packTexture(t))
      meta.textures[t.uuid]={uuid:t.uuid}
    }
    g.computeBoundingSphere()
    const sphere=g.boundingSphere!
    return {
      material:m.toJSON(meta as T.JSONMeta),color:m.color.toArray(),emissive:m.emissive.toArray(),
      attributes:Object.entries(g.attributes).map(([name,a])=>({name,...attribute(a as T.BufferAttribute)})),
      index:g.index && attribute(g.index),centre:sphere.center.toArray(),radius:sphere.radius,
      matrix:mesh.matrix.toArray(),instances:mesh instanceof T.InstancedMesh?{...attribute(mesh.instanceMatrix),count:mesh.count}:null,
    }
  })
  const data={meshes,textures,obstacles:snapshotStationObstacles(),escalator:stationEscalator(id)}
  self.postMessage(data,{transfer:[...transfer]})
  return data
}

export type StationData=Awaited<ReturnType<typeof build>>
self.onmessage=({data})=>build(data.id,data.limit).catch(err=>self.postMessage({error:String(err)}))
