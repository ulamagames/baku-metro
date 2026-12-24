import * as T from 'three'
import './hud.css'
import { pickerPreview } from './pickerPreview'
import { titleScreen } from './title'
import { multiplayer } from './multiplayer'
import { headphones } from './headphones'
import { PMREMGenerator, WebGPURenderer } from 'three/webgpu'
import { buildStationModel } from './stationModel'
import { preloadStation } from './preload'
import { batchScene, setMaxAtlasSize } from './batch'
import { currentStation, isShallowStation, stationState, type StationId } from './stations'
import { passingTrain, ride, trains, onTrack } from './train'
import {
  driver, stepDriver, renderDriverHud, toggleDriverMode, cabClearSwitch,
  setNotch, emergencyBrake, toggleDriverDoors, flipDriverDirection, soundHorn, switchBranchAt28May,
  cycleCabCamera, toggleTrainModel, toggleWiper, toggleHeadlight,
} from './driver'
import { createCabRig } from './cab'
import { obstacles, restoreStationObstacles, snapshotStationObstacles } from './parts'
import { isMobile } from './device'
import { sectionStation } from './visibility'
import { ageMaps, breeze } from './patina'
import { stationUI, StartupError } from './ui'
import { illuminate } from './illumination'
import { trainSpeed } from './daylight'
import { checkTextureSupport, readTexture } from './ktx'
import { loadSurfaces, scuffMap, setScuffMap, sharedSurfaceSources } from './surface'
import { compressCanvases, prewarmCompression, releaseCompression, releaseUploadedCpuMemory } from './compress'
import { perfMonitor } from './perf'
import { bend, bendPrev, trackAt, lightMaterials, loadProbes } from './materials'
import { optics } from './optics'
import { walker } from './walk'
import { dust } from './dust'
import { transit } from './transit'
import { afterFrame, gpuReady, uploadCanvases, yieldPage } from './startup'
import { intervalClocks } from './clock'
import { visitorNotes } from './info'
import { createPassport } from './passport'
import { gfx, wireGraphicsPanel } from './graphics'
import { movingSteps, useEscalator } from './escalator'
import { crowd } from './crowd'
import { spawnHeroNpc } from './npc'
import { windAt } from './wind'
import { KHAMSA } from './baku'
import { skipHiddenMatrixUpdates } from './matrixUpdate'

const params=new URLSearchParams(location.search)
// Baku: the 2126 future mode is disabled.
const startInFuture=false
const showPerf=params.get('perf')==='1'
const enableCrowd=params.has('crowd') ? Number(params.get('crowd'))>0 : params.get('npc')!=='1'
const ui=stationUI(startInFuture)

async function boot() {
  const canvas=document.querySelector('canvas')!
  const scene=new T.Scene()
  skipHiddenMatrixUpdates(scene)
  const camera=new T.PerspectiveCamera(61,innerWidth/innerHeight,.045,420)
  camera.coordinateSystem=T.WebGPUCoordinateSystem
  ;(camera as unknown as {_reversedDepth:boolean})._reversedDepth=true
  let renderer:WebGPURenderer
  try {
    renderer=new WebGPURenderer({canvas,powerPreference:'high-performance',reversedDepthBuffer:true,trackTimestamp:true})
    await renderer.init()
  } catch(error) {
    throw new StartupError('webgpu', '', error)
  }
  if(!(renderer.backend as {isWebGPUBackend?:boolean}).isWebGPUBackend)throw new StartupError('webgpu')
  // Post-processing film/crossing passes perform display sRGB encoding and
  // sRGB-space grain themselves, so write directly to the swapchain.
  renderer.outputColorSpace=T.LinearSRGBColorSpace
  // A lost WebGPU device can leave pending startup work unanswered.
  let lost=false
  const onLost=()=>{
    lost=true
    ui.fail(new StartupError('lost'))
  }
  renderer.onDeviceLost=onLost
  checkTextureSupport(renderer)
  // Keep the VRM loader, model and tracking code out of mobile startup.
  const avatar=isMobile?undefined:(await import('./avatar')).createAvatar()
  const maxTexDim=(renderer.backend as unknown as {device?:{limits?:{maxTextureDimension2D?:number}}}).device?.limits?.maxTextureDimension2D??4096
  const atlasLimit=isMobile?Math.min(4096,maxTexDim):maxTexDim
  setMaxAtlasSize(atlasLimit)
  const compressionReady=prewarmCompression(renderer)
  ui.progress(2)
  let loaded=0
  function loadedAsset<A extends T.Texture>(asset:A){
    loaded++
    ui.progress(2+2*loaded)
    return asset
  }
  const texture=(name:string)=>readTexture(name).then(loadedAsset)
  const [sky,probes,weather]=await Promise.all([
    texture('sunrise'),loadProbes().then(loadedAsset),
    ageMaps(loadSurfaces(texture))
  ])
  ui.progress(39)
  await yieldPage()
  const raw=await buildStationModel(stationState.current)
  ui.progress(45)
  await yieldPage()
  let model=await batchScene(raw)
  ui.progress(48)
  await yieldPage()
  ui.progress(55)
  await compressionReady
  const scuffs=scuffMap()
  await compressCanvases(
    [model],
    scuffs instanceof T.CanvasTexture
      ? [{texture:scuffs,hint:'singleChannel',colorSpace:'linear',apply:setScuffMap}]
      : []
  )
  await yieldPage()
  lightMaterials(model,probes,false,undefined,stationState.current==='nizami'?undefined:stationState.current)
  scene.add(model)
  type StationEntry={model:T.Group,obstacles:ReturnType<typeof snapshotStationObstacles>,warm?:boolean}
  const stationCache=new Map<StationId,StationEntry>([
    [stationState.current,{model,obstacles:snapshotStationObstacles()}],
  ])
  const picker=document.getElementById('stationPicker')!
  const pickerBusy=document.getElementById('pickerBusy')!
  const pickerButtons=Array.from(picker.querySelectorAll<HTMLButtonElement>('.picker-item'))
  pickerPreview(picker)
  const badgeDot=document.querySelector<HTMLElement>('#stationBadge .dot')!
  const badgeName=document.getElementById('stationBadgeName')!
  const passport=createPassport()
  const driverBtn=document.getElementById('driverBtn')!
  driverBtn.onclick=e=>{e.stopPropagation();window.dispatchEvent(new Event('metro-audio-unlock'));toggleDriverMode()}
  const shiftToast=document.getElementById('cabSummary')
  const fsBtn=document.getElementById('fsBtn')
  const btnFull=document.getElementById('btnFull')
  const EXPAND_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
  const EXIT_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  const getFsEl=()=>document.fullscreenElement||(document as unknown as {webkitFullscreenElement?:Element}).webkitFullscreenElement
  const syncFs=()=>{
    const active=!!getFsEl()
    for(const el of [fsBtn,btnFull]){
      if(!el)continue
      el.setAttribute('aria-pressed',String(active))
      el.innerHTML=active?EXIT_SVG:EXPAND_SVG
    }
  }
  const toggleFs=async()=>{
    const el=document.documentElement as HTMLElement & {webkitRequestFullscreen?:()=>Promise<void>|void}
    const doc=document as Document & {webkitExitFullscreen?:()=>Promise<void>|void}
    try{
      if(getFsEl()){
        if(doc.exitFullscreen)await doc.exitFullscreen()
        else if(doc.webkitExitFullscreen)await doc.webkitExitFullscreen()
      }else if(el.requestFullscreen){
        await el.requestFullscreen({navigationUI:'hide'}).catch(()=>el.requestFullscreen())
      }else if(el.webkitRequestFullscreen){
        await el.webkitRequestFullscreen()
      }else if(shiftToast){
        shiftToast.textContent=document.documentElement.lang==='az'
          ?'iOS: Share → Add to Home Screen for fullscreen'
          :'iOS: Share → Add to Home Screen for fullscreen'
        shiftToast.classList.add('on')
        setTimeout(()=>shiftToast.classList.remove('on'),4500)
      }
    }catch{
      if(shiftToast){
        shiftToast.textContent=document.documentElement.lang==='az'
          ?'Fullscreen is not supported in this browser'
          :'Fullscreen is not supported in this browser'
        shiftToast.classList.add('on')
        setTimeout(()=>shiftToast.classList.remove('on'),3500)
      }
    }
    syncFs()
  }
  for(const el of [fsBtn,btnFull])if(el)el.onclick=e=>{e.stopPropagation();void toggleFs()}
  document.addEventListener('fullscreenchange',syncFs)
  document.addEventListener('webkitfullscreenchange',syncFs)
  syncFs()
  const bindCab=(id:string,fn:()=>void)=>{
    const el=document.getElementById(id)
    if(el)el.onclick=e=>{e.stopPropagation();window.dispatchEvent(new Event('metro-audio-unlock'));fn()}
  }
  const bindHold=(id:string,val:number)=>{
    const el=document.getElementById(id)
    if(!el)return
    const stop=()=>{if(driver.touchLean===val)driver.touchLean=0}
    el.addEventListener('pointerdown',e=>{e.stopPropagation();window.dispatchEvent(new Event('metro-audio-unlock'));driver.touchLean=val})
    el.addEventListener('pointerup',stop)
    el.addEventListener('pointercancel',stop)
    el.addEventListener('pointerleave',stop)
  }
  bindHold('cabLeanL',1)
  bindHold('cabLeanR',-1)
  bindCab('cabPlus',()=>setNotch(driver.notch+1))
  bindCab('cabMinus',()=>setNotch(driver.notch-1))
  bindCab('cabDoorsBtn',toggleDriverDoors)
  bindCab('cabHornBtn',soundHorn)
  bindCab('cabDirBtn',flipDriverDirection)
  bindCab('cabBrakeBtn',emergencyBrake)
  bindCab('cabBranchBtn',switchBranchAt28May)
  bindCab('cabCamBtn',cycleCabCamera)
  bindCab('cabModelBtn',toggleTrainModel)
  bindCab('cabWiperBtn',toggleWiper)
  bindCab('cabLampBtn',toggleHeadlight)
  bindCab('cabExitBtn',toggleDriverMode)
  const trainModelBtn=document.getElementById('trainModelBtn')
  const syncTrainBtn=()=>{if(trainModelBtn)trainModelBtn.textContent=driver.model}
  syncTrainBtn()
  if(trainModelBtn)trainModelBtn.onclick=e=>{e.stopPropagation();toggleTrainModel();syncTrainBtn()}
  window.addEventListener('metro-train-model',syncTrainBtn)
  window.addEventListener('metro-driver-summary',e=>{
    const msg=(e as CustomEvent<string>).detail
    if(!shiftToast || !msg)return
    shiftToast.textContent=msg
    shiftToast.classList.add('on')
    setTimeout(()=>shiftToast.classList.remove('on'),6000)
  })
  const syncStationUI=()=>{
    const st=currentStation()
    badgeName.textContent=st.fullName
    badgeDot.classList.toggle('shared',st.line.includes('&'))
    badgeDot.classList.toggle('red',st.line==='Red line')
    for(const b of pickerButtons)b.setAttribute('data-current',String(b.dataset.station===stationState.current))
  }
  syncStationUI()
  let stationPicked=false
  const lockStationPicker=()=>{
    if(stationPicked)return
    stationPicked=true
    passport.visit(stationState.current,true)
    document.body.classList.add('station-locked')
    picker.setAttribute('aria-hidden','true')
    for(const b of pickerButtons)b.disabled=true
  }
  picker.onclick=e=>e.stopPropagation()
  for(const b of pickerButtons){
    b.onclick=e=>{
      e.stopPropagation()
      if(stationPicked)return
      const id=b.dataset.station as StationId|undefined
      if(!id)return
      if(id===stationState.current){
        lockStationPicker()
        return
      }
      for(const btn of pickerButtons)btn.disabled=true
      pickerBusy.textContent=document.documentElement.lang==='az'?'Loading…':'Loading…'
      window.dispatchEvent(new CustomEvent('metro-switch',{detail:{id,reset:true,lockPicker:true}}))
    }
  }
  // The current station and the one you came from (or the next one being
  // preloaded); anything older is freed completely: geometry, materials and
  // the textures no other kept station still uses.
  const MAX_CACHED_STATIONS=2
  const resourcesOf=(root:T.Object3D)=>{
    const geos=new Set<T.BufferGeometry>(), mats=new Set<T.Material>(), texs=new Set<T.Texture>()
    root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(o.geometry)geos.add(o.geometry)
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m)continue
        mats.add(m)
        for(const v of Object.values(m))if(v && (v as T.Texture).isTexture)texs.add(v as T.Texture)
        const opts=(m as unknown as {opts?:Record<string,unknown>}).opts
        if(opts)for(const v of Object.values(opts))if(v && (v as T.Texture).isTexture)texs.add(v as T.Texture)
      }
    })
    return {geos,mats,texs}
  }
  const freeStation=(gone:T.Object3D)=>{
    const keep={geos:new Set<T.BufferGeometry>(),mats:new Set<T.Material>(),texs:new Set<T.Texture>()}
    // Everything still in the scene or in another kept station stays.
    for(const root of [scene,...[...stationCache.values()].map(e=>e.model)]){
      const r=resourcesOf(root)
      r.geos.forEach(g=>keep.geos.add(g)); r.mats.forEach(m=>keep.mats.add(m)); r.texs.forEach(t=>keep.texs.add(t))
    }
    const r=resourcesOf(gone)
    r.geos.forEach(g=>{if(!keep.geos.has(g))g.dispose()})
    r.mats.forEach(m=>{if(!keep.mats.has(m))m.dispose()})
    // Probe volumes and the station-agnostic surface textures are shared.
    // Textures are kept by image: shared surfaces, anything another kept
    // station draws with, and data already released from the CPU (it could
    // not be uploaded again) all stay.
    const keepSrc=sharedSurfaceSources()
    keep.texs.forEach(t=>keepSrc.add(t.source))
    const released=(t:T.Texture)=>t instanceof T.CompressedTexture && Array.isArray(t.mipmaps) && t.mipmaps.some(m=>(m as {data?:ArrayBufferView}).data?.byteLength===0)
    r.texs.forEach(t=>{if(!keepSrc.has(t.source) && t!==probes && !(t as T.Data3DTexture).isData3DTexture && !released(t))t.dispose()})
  }
  const evictOldStations=()=>{
    for(const [k,entry] of stationCache){
      if(stationCache.size<=MAX_CACHED_STATIONS)break
      if(k===stationState.current)continue
      stationCache.delete(k)
      freeStation(entry.model)
    }
  }
  let pending=Promise.resolve()
  const preloadPromises=new Map<StationId,Promise<StationEntry>>()
  const ensureStationCached=(id:StationId)=>{
    const hit=stationCache.get(id)
    if(hit?.warm){
      // Refresh LRU order.
      stationCache.delete(id)
      stationCache.set(id,hit)
      return Promise.resolve(hit)
    }
    const inflight=preloadPromises.get(id)
    if(inflight)return inflight
    // Keep the renderer's compile passes and compression scratch buffers serial.
    const job=pending.then(async()=>{
      // The starting station is cached too, but only its startup view was compiled.
      let entry=stationCache.get(id)
      if(!entry){
        entry=await preloadStation(id,atlasLimit)
        await afterFrame()
        await compressCanvases([entry.model],[],afterFrame)
        await afterFrame()
        lightMaterials(entry.model,probes,false,undefined,id==='nizami'?undefined:id)
        await uploadCanvases(renderer,entry.model)
      }
      await film.warm(entry.model,cctvCam,cctvTarget)
      entry.warm=true
      stationCache.set(id,entry)
      evictOldStations()
      return entry
    }).finally(()=>preloadPromises.delete(id))
    pending=job.then(()=>{},()=>{})
    preloadPromises.set(id,job)
    return job
  }
  window.addEventListener('metro-preload',e=>{
    const id=(e as CustomEvent<StationId>).detail
    if(!id || id===stationState.current)return
    void ensureStationCached(id).catch(err=>console.error('preload',id,err))
  })
  window.addEventListener('metro-switch',e=>{
    const detail=(e as CustomEvent<StationId|{id:StationId,reset?:boolean,lockPicker?:boolean,driverJump?:boolean}>).detail
    const nextId=typeof detail==='string'?detail:detail?.id
    const fromPicker=typeof detail==='object' && !!detail?.lockPicker
    const driverJump=typeof detail==='object' && !!detail?.driverJump
    if(!nextId || nextId===stationState.current || ride.switching)return
    ride.switching=true
    void (async()=>{
      try{
        const entry=await ensureStationCached(nextId)
        restoreStationObstacles(entry.obstacles)
        scene.remove(model)
        scene.add(entry.model)
        model=entry.model
        stationState.current=nextId
        useEscalator(nextId,!isShallowStation(nextId))
        syncStationUI()
        const u=new URL(location.href)
        u.searchParams.set('station',nextId)
        history.replaceState(null,'',u)
        if(fromPicker){
          pickerBusy.textContent=''
          lockStationPicker()
        }else{
          passport.visit(nextId,true)
        }
      }catch(err){
        console.error(err)
        if(fromPicker && !stationPicked){
          pickerBusy.textContent=document.documentElement.lang==='az'?'Load failed':'Load failed'
          for(const btn of pickerButtons)btn.disabled=false
        }
      }finally{
        ride.switching=false
        if(driverJump)cabClearSwitch()
      }
    })()
  })
  ui.progress(58)
  await yieldPage()
  const filter=new PMREMGenerator(renderer)
  const sun=await illuminate(scene,renderer,sky,await sectionStation(model),filter,i=>ui.progress(62+4*i))
  ui.progress(72)
  await yieldPage()
  filter.dispose()
  ui.progress(86)
  await yieldPage()
  const train=await passingTrain(scene,probes)
  const cab=createCabRig(scene)
  // Live CCTV on the cab monitor: a camera on the platform side of the
  // leading car looks back along the train, rendered small and ten times a
  // second while you drive from the cab.
  const cctvTarget=new T.RenderTarget(320,200,{type:T.HalfFloatType})
  cctvTarget.texture.colorSpace=T.SRGBColorSpace
  const cctvCam=new T.PerspectiveCamera(72,320/200,.1,160)
  let cctvAt=-1
  const cctvFrame=(t:number)=>{
    if(!driver.active||driver.cameraMode!==0||t-cctvAt<.1)return
    cctvAt=t
    const dir=driver.track===0?1:-1, trackX=driver.track===0?-10.75:10.75
    const side=-Math.sign(trackX)
    const z=dir*driver.front
    cctvCam.position.set(trackX+side*1.75,2.75,z-dir*.5)
    cctvCam.lookAt(trackX+side*.15,1.3,z-dir*45)
    cctvCam.updateMatrixWorld()
    const prev=renderer.getRenderTarget()
    renderer.setRenderTarget(cctvTarget)
    cullBent(cctvCam)
    renderer.render(scene,cctvCam)
    uncull()
    renderer.setRenderTarget(prev)
    if(cab.cctv.map!==cctvTarget.texture){
      // Render targets come out upside down on the monitor's UVs.
      cctvTarget.texture.repeat.set(1,-1); cctvTarget.texture.offset.set(0,1)
      cab.cctv.map=cctvTarget.texture;cab.cctv.color.setScalar(1.6);cab.cctv.needsUpdate=true
    }
  }
  // The passengers stream in after the station opens: the game never waits for them.
  let people:(dt:number,t:number,p:{x:number,z:number,y:number})=>void=()=>{}
  if(enableCrowd)crowd(scene,probes,camera).then(f=>{people=f}).catch(err=>console.warn('Crowd unavailable',err))
  let heroNpc:((dt:number)=>void)=()=>{}
  const clocks=intervalClocks(scene)
  const notes=visitorNotes(KHAMSA)
  useEscalator(stationState.current,!isShallowStation())
  const steps=movingSteps(scene,probes)
  const particles=dust(scene,sun)
  ui.progress(88)
  await yieldPage()
  await avatar?.ready
  const film=optics(renderer,camera,{scene,sun},undefined,weather,avatar)
  const perf=perfMonitor(renderer,showPerf,layout)
  ui.bindPerf(()=>perf.toggle())
  document.getElementById('toggleStats')!.onclick=()=>ui.togglePerf()
  ui.syncPerf(showPerf)
  const walk=walker(canvas,camera,ui,avatar)
  // Other players in the same station (preset phrases only, no free chat).
  headphones()
  const mp=await multiplayer(scene,probes,camera,()=>({x:walk.x,z:walk.z,y:walk.rise,aboard:walk.aboard,playing:stationPicked}))
  if(startInFuture){
    transit.travel()
    transit.age.value=1
  }
  function layout() {
    const vw=window.visualViewport?.width??innerWidth
    const vh=window.visualViewport?.height??innerHeight
    camera.aspect=vw/vh
    camera.fov=camera.aspect<1
      ? T.MathUtils.clamp(68+(1-camera.aspect)*28,67,84)
      : T.MathUtils.clamp(68-(camera.aspect-1)*9,52,67)
    camera.updateProjectionMatrix()
    const auto=Math.min(isMobile?1.25:1.6,devicePixelRatio,Math.sqrt((isMobile?720000:3500000)/(vw*vh)))
    const scale=gfx.scale ?? ((!isMobile && perf.pixelRatio) || auto)
    film.resize(vw,vh,Math.min(scale,maxTexDim/Math.max(vw,vh)))
  }
  const gfxPanel=wireGraphicsPanel(
    ()=>film.syncGraphics(),
    layout,
    ()=>`${canvas.width}×${canvas.height}`
  )
  const width=innerWidth,height=innerHeight,dpr=devicePixelRatio
  layout()
  // Compile both sets of shaders and allocate the transition targets before
  // the first crossing, while the loading sign still covers the canvas.
  walk.update(0,0)
  ui.progress(90)
  await film.prepare(i=>ui.progress(91+2*i))
  // Keep the skinned model's CPU attributes intact.
  avatar?.root.removeFromParent()
  releaseUploadedCpuMemory(
    renderer,
    [scene],
    [sky,probes,weather.erosion,weather.bank,weather.waves]
  )
  renderer.onDeviceLost=()=>{}
  if(lost)return
  if(width!==innerWidth||height!==innerHeight||dpr!==devicePixelRatio)layout()
  window.addEventListener('resize',layout)
  window.visualViewport?.addEventListener('resize',layout)
  let prev=performance.now(),elapsed=0,dustTime=0
  let tunnelSince=0, covered=false
  // Alternating left and right curves along every running tunnel, fading in
  // once the camera is past the platform ends.
  const noBend=params.has('nobend')
  // The curve fades in over a second on boarding, so the tunnel never jumps.
  let bendOn=0
  const updateBend=()=>{
    for(const key of Object.keys(bend) as (keyof typeof bend)[])bendPrev[key].value=bend[key].value
    if(noBend)return
    // Only on a train: on foot the far ends of the station (escalators, vestibule) stay straight.
    const target=driver.active||ride.aboard>=0?1:0
    bendOn+=Math.sign(target-bendOn)*Math.min(Math.abs(target-bendOn),1/60)
    const z=camera.position.z, at=trackAt(z,bend.side.value as number)
    bend.on.value=bendOn; bend.z.value=z
    bend.x.value=at.x; bend.y.value=at.y; bend.sx.value=at.sx; bend.sy.value=at.sy
  }
  // Each station's tunnels turn their own way.
  const sideOf=(id:string)=>[...id].reduce((a,c)=>a+c.charCodeAt(0),0)%2?1:-1
  bend.side.value=sideOf(stationState.current)
  window.addEventListener('metro-switch',e=>{
    const d=(e as CustomEvent<string|{id:string}>).detail, id=typeof d==='string'?d:d?.id
    if(id)bend.side.value=sideOf(id)
  })
  // Three culls by the unbent bounds, which would drop parts of a curve that
  // swing into view. While bent, cull by hand: move each bounding sphere as
  // the shader moves its centre and grow it by how much the bend varies over
  // it; hide what is outside, never cull what is inside; restore afterwards.
  const frustum=new T.Frustum(), projView=new T.Matrix4(), sphere=new T.Sphere()
  const hidden:T.Object3D[]=[], forced:T.Object3D[]=[]
  const worldSpheres=new WeakMap<T.Mesh,{x:number,y:number,z:number,s:number,sphere:T.Sphere}>()
  const cullBent=(cam:T.Camera)=>{
    const on=bend.on.value as number
    if(!on)return
    const side=bend.side.value as number, z0=bend.z.value as number
    const x0=bend.x.value as number, y0=bend.y.value as number, sx=bend.sx.value as number, sy=bend.sy.value as number
    const offX=(z:number)=>(trackAt(z,side).x-x0-sx*(z-z0))*on
    const offY=(z:number)=>(trackAt(z,side).y-y0-sy*(z-z0))*on
    cam.updateMatrixWorld()
    projView.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projView,cam.coordinateSystem)
    scene.traverseVisible(o=>{
      const m=o as T.Mesh
      if(!m.isMesh || !m.frustumCulled)return
      // Screens showing a render target keep three's own culling.
      if((m.material as T.MeshBasicMaterial).map?.isRenderTargetTexture)return
      m.frustumCulled=false; forced.push(m)
      if((m as T.InstancedMesh).isInstancedMesh || (m as T.SkinnedMesh).isSkinnedMesh)return
      // World bounds are cached until the mesh moves (station parts never do).
      const e=m.matrixWorld.elements
      let w=worldSpheres.get(m)
      if(!w || w.x!==e[12] || w.y!==e[13] || w.z!==e[14] || w.s!==e[0]){
        if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere()
        w={x:e[12],y:e[13],z:e[14],s:e[0],sphere:m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld)}
        worldSpheres.set(m,w)
      }
      sphere.copy(w.sphere)
      // Move the sphere with its centre and grow it by how far the offset
      // strays from that along the sphere's length (sampled; the track is smooth).
      const zc=sphere.center.z, r=sphere.radius, cx=offX(zc), cy=offY(zc)
      let grow=0
      for(let i=-4;i<=4;i++){if(!i)continue;const z=zc+r*i/4;grow=Math.max(grow,Math.hypot(offX(z)-cx,offY(z)-cy))}
      sphere.center.x+=cx; sphere.center.y+=cy; sphere.radius+=grow*1.05+.5
      if(!frustum.intersectsSphere(sphere)){m.visible=false;hidden.push(m)}
    })
  }
  const uncull=()=>{
    for(const o of hidden)o.visible=true
    for(const o of forced)o.frustumCulled=true
    hidden.length=0; forced.length=0
  }
  function frame(now:number) {
    const dt=Math.max(0,Math.min((now-prev)*.001,.072))
    prev=now
    if(document.hidden) {
      requestAnimationFrame(frame)
      return
    }
    elapsed+=dt
    transit.advance(dt,walk.z,walk.streaming)
    breeze.value=elapsed
    ui.display(elapsed,transit.age.value,transit.future)
    dustTime+=dt*(transit.running?transit.velocity.value/trainSpeed:1)
    stepDriver(dt)
    renderDriverHud()
    train(transit.railSeconds)
    cab.update(driver.track===0?-10.75:10.75,driver.track===0?1:-1,driver.track===0?Math.PI:0,elapsed)
    cctvFrame(elapsed)
    clocks()
    steps(elapsed)
    particles(dustTime)
    const speed=walk.update(dt,elapsed)
    // ?debug exposes the scene for picking in headless checks.
    if(params.has('debug'))Object.assign(window,{__trains:trains,__ride:ride,__board:walk.board,__scene:scene,__camera:camera,__T:T,__renderer:renderer,__stations:stationCache,__driver:driver,__toggleDriver:toggleDriverMode,__onTrack:onTrack})
    if(stationPicked)notes(dt,walk.x,walk.z,walk.rise,camera)
    people(dt,elapsed,{x:walk.x,z:walk.z,y:walk.rise})
    heroNpc(dt)
    mp(dt)
    // Feel the wind: the view sways a little as gusts push past.
    // No wind sway while riding inside a train.
    const gust=walk.aboard||params.has("nowind")?0:windAt(walk.x,walk.z)
    if(gust>.01){
      // Slow, gentle push rather than a quick shake.
      camera.rotation.z+=gust*.0025*Math.sin(elapsed*.9)
      camera.rotation.y+=gust*.0015*Math.sin(elapsed*.6)
    }
    perf.setFuture(transit.age.value>=.5)
    perf.begin(now)
    updateBend()
    const trainState=trains[ride.aboard]
    const away=trainState && (Math.abs(trainState.front)>540 || Math.abs(trainState.front-trainState.dir*100)>540)
    if(away && !tunnelSince){
      tunnelSince=now
      document.body.classList.add('journey')
    }
    // Switch and hurry only once the 1.2 s fade has covered the old tunnel.
    if(away && !covered && now-tunnelSince>1300){
      covered=true
      const next=currentStation().routes[ride.aboard].nextStation
      if(next!==stationState.current)window.dispatchEvent(new CustomEvent('metro-switch',{detail:next}))
    }
    ride.hurry=!!away && covered && !ride.switching
    if(!covered || (!away && !ride.switching)){
      // Submit every batch once under black, including the far platform.
      if(covered){
        for(const mesh of model.children){
          if(!mesh.frustumCulled)continue
          mesh.frustumCulled=false
          forced.push(mesh)
        }
      }
      cullBent(camera)
      film.draw(elapsed,speed)
      uncull()
      // Present a real frame from the arriving train before lifting the fade.
      if(tunnelSince && !away){
        tunnelSince=0
        covered=false
        void gpuReady(renderer).then(()=>document.body.classList.remove('journey'))
      }
    }
    perf.end(now)
    gfxPanel.tick(now)
    requestAnimationFrame(frame)
  }
  frame(prev)
  ui.progress(100)
  ui.ready()
  if(params.get('npc')==='1' && !enableCrowd)heroNpc=spawnHeroNpc(scene,probes)
}
// The title screen comes first; the renderer boots once a station is chosen.
titleScreen().then(boot).catch(error=>{
  void releaseCompression()
  console.error(error)
  ui.fail(error)
})
