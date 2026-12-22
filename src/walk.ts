import * as T from 'three'
import { obstacles, walkways, walkHeight, type Walkway } from './parts'
import { Soundscape } from './audio'
import { waterMargin, splash } from './waterline'
import { transit, tremor, reveal, collapse } from './transit'
import type { stationUI } from './ui'
import type { createAvatar } from './avatar'
import { chaseCamera } from './chase'
import { StepCycle, paceScale, runSpeed, walkSpeed } from './steps'
import { escalator, heightAt, lower, upper } from './escalator'
import { hall, pylonCentres, vestibule } from './baku'
import { trains, ride, onTrack } from './train'
import { CAB_VIEW, driver, missions, toggleDriverMode, setNotch, emergencyBrake, toggleDriverDoors, flipDriverDirection, soundHorn, cycleCabCamera, toggleWiper, toggleHeadlight } from './driver'
import { currentStation, isShallowStation, stationState } from './stations'

const {damp,clamp}=T.MathUtils
// Start in the central hall looking down the arcade towards Nizami's portrait.
const start={x:.6,z:24,yaw:.0,pitch:-.05}
// ?at=x,z,yaw,pitch places the camera, for screenshots.
const at=new URLSearchParams(location.search).get('at')?.split(',').map(Number)
if(at?.length===4 && at.every(Number.isFinite))Object.assign(start,{x:at[0],z:at[1],yaw:at[2],pitch:at[3]})
const isMovementKey=(code:string)=>/^Key[WASD]$/.test(code)
const isRunKey=(code:string)=>code==='ShiftLeft'||code==='ShiftRight'

// Escalators: from the end of the central hall up an inclined shaft to the
// vestibule. You stand on the moving steps; two lanes go up, the right-hand
// one (seen from below) comes down. Upstairs is the vestibule floor.
const lane=(x:number)=>escalator.lanes.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a)
const decks=3.65
// Stations that register walkways: the exit is the union of those floors.
let lastRise=0
const inside=(w:Walkway,p:T.Vector2)=>p.x>=w.x0 && p.x<=w.x1 && p.y>=w.z0 && p.y<=w.z1
// The floor under you: of the walkways here, the one nearest your height.
function walkwayAt(p:T.Vector2){
  let best:Walkway|undefined, gap=Infinity
  for(const w of walkways){
    if(!inside(w,p))continue
    const d=Math.abs(walkHeight(w,p.y)-lastRise)
    if(d<gap){gap=d;best=w}
  }
  return best
}
function constrainWalkways(p:T.Vector2,r:number){
  // Stay on a floor at your level: of the walkways spanning this z, slide
  // sideways into the nearest; past the last one, stop at its end.
  let best:Walkway|undefined, cost=Infinity
  for(const w of walkways){
    const dz=p.y<w.z0?w.z0-p.y:p.y>w.z1?p.y-w.z1:0
    const dx=Math.max(0,w.x0+r-p.x,p.x-(w.x1-r))
    const dy=Math.abs(walkHeight(w,p.y)-lastRise)
    const c=dx+dz*20+(dy>.6?100:dy)
    if(c<cost){cost=c;best=w}
  }
  if(!best)return
  p.x=clamp(p.x,best.x0+r,best.x1-r)
  if(p.y>best.z1)p.y=best.z1
  for(const {x,z,w,d} of obstacles){
    const dx=p.x-clamp(p.x,x-w,x+w), dz=p.y-clamp(p.y,z-d,z+d), dist=dx*dx+dz*dz
    if(dist>=r*r || dist===0)continue
    const push=r/Math.sqrt(dist)-1
    p.x+=dx*push; p.y+=dz*push
  }
}
function inShaft(p:T.Vector2){
  if(walkways.length)return p.y>42.6 && walkways.some(w=>inside(w,p)||(p.y>w.z0 && p.y<=w.z1+.3 && p.x>w.x0-.6 && p.x<w.x1+.6))
  if(isShallowStation())return Math.abs(p.x)<3.2 && p.y>42.6 && p.y<57.1
  // The landing and shaft between the end walls, then the vestibule upstairs.
  return Math.abs(p.x)<4.6 && p.y>42.6 && (Math.abs(p.x)<3 || p.y>43.3) || Math.abs(p.x)<8.1 && p.y>85.5
}
function onSteps(p:T.Vector2,upstairs:boolean){
  if(isShallowStation())return false
  return p.y>lower && p.y<upper+.25 && Math.abs(p.x)<decks && !(upstairs && p.y>upper)
}
// Walking on the tracks: on the sleepers, a little above the trackbed.
const TRACK_FLOOR=-1.32, TRACK_END=51+510-6
function elevation(p:T.Vector2,upstairs:boolean){
  if(onTrack.active)return TRACK_FLOOR
  if(ride.aboard>=0 || !inShaft(p))return 0
  if(walkways.length){const w=walkwayAt(p);return w?walkHeight(w,p.y):lastRise}
  if(isShallowStation()){
    if(p.y<=44.5)return 0
    if(p.y>=52.5)return 3.6
    return 3.6*(p.y-44.5)/8
  }
  if(onSteps(p,upstairs))return heightAt(p.y)
  return p.y>escalator.top?escalator.rise:0
}

// Boarding a train: step through an open door from the platform edge, then
// ride with the car. Inside, you can walk the length of the train.
const carHalf=1.02, edgeX=9.05, doorHalf=.55
function nearOpenDoor(p:T.Vector2){
  for(const [i,s] of trains.entries()){
    if(s.open<.85 || Math.sign(p.x)!==Math.sign(s.x))continue
    if(s.doors.some(z=>Math.abs(p.y-z)<doorHalf))return i
  }
  return -1
}
function constrainAboard(p:T.Vector2,i:number){
  const s=trains[i]
  const lo=Math.min(s.front,s.front-s.dir*100)+1.0, hi=Math.max(s.front,s.front-s.dir*100)-1.0
  p.y=clamp(p.y,lo,hi)
  // Seats and screens line both walls between the doors: walk only in the
  // aisle there; the full width is free in the door vestibules, and through
  // the platform-side doors when they are open.
  const nearest=s.doors.reduce((a,z)=>Math.abs(p.y-z)<Math.abs(p.y-a)?z:a,s.doors[0]??p.y)
  // Stay clear of the end screens beside each doorway (they stand 0.77 m
  // from the door centre) and of the seats behind them.
  let vestibule=Math.abs(p.y-nearest)<.45
  // Walking out of a door vestibule towards the seats: hold at the edge of
  // the vestibule and ease you sideways into the aisle instead of stopping.
  if(!vestibule && Math.abs(p.x-s.x)>.5 && Math.abs(p.y-nearest)<1.2){
    p.y=nearest+Math.sign(p.y-nearest)*.45
    p.x+=(s.x+Math.sign(p.x-s.x)*.48-p.x)*.35
    vestibule=true
  }
  const atDoor=s.open>.85 && s.doors.some(z=>Math.abs(p.y-z)<doorHalf)
  const room=vestibule?.62:.5
  const toPlatform=-Math.sign(s.x)
  let lo2=s.x-room, hi2=s.x+room
  if(atDoor){if(toPlatform<0)lo2=edgeX-.6;else hi2=-edgeX+.6}
  p.x=clamp(p.x,Math.min(lo2,hi2),Math.max(lo2,hi2))
}

// Where a train stands on a track: [tail, nose] in z, or null.
function trainSpan(side:number){
  const s=trains[side<0?0:1]
  if(!s || s.front>=1000)return null
  return [Math.min(s.front,s.front-s.dir*100),Math.max(s.front,s.front-s.dir*100)] as const
}
function constrainTrack(p:T.Vector2,r:number){
  // Between the platform wall and the tunnel wall, out to the ends of the tunnels.
  const side=Math.sign(onTrack.x)||1
  p.x=side*clamp(Math.abs(p.x),9.45+r,12.6-r)
  p.y=clamp(p.y,-TRACK_END,TRACK_END)
  // You cannot walk into a train standing on your track.
  const span=trainSpan(side)
  if(span && p.y>span[0]-r && p.y<span[1]+r)p.y=p.y-span[0]<span[1]-p.y?span[0]-r:span[1]+r
}
function constrain(p:T.Vector2,upstairs=false) {
  const r=.248
  if(ride.aboard>=0){constrainAboard(p,ride.aboard);return}
  if(onTrack.active){constrainTrack(p,r);return}
  const door=nearOpenDoor(p)
  if(door>=0 && Math.abs(p.x)>edgeX-.3){
    // Through the doorway: only straight in, no walking along the car side.
    if(Math.abs(p.x)>edgeX+.2)ride.aboard=door
    return
  }
  if(inShaft(p) && walkways.length){constrainWalkways(p,r);return}
  if(inShaft(p)){
    if(isShallowStation()){
      if(stationState.current==='inshaatchilar'){
        // Keep the player out of the cylindrical dispatcher booth (budka) at (-0.84, 43.78)
        // and inside the left staircase lane (+x) while climbing the steps (z = 44.5..52.5).
        const bx=-.84, bz=43.78, br=.82
        const dx=p.x-bx, dy=p.y-bz, d=Math.hypot(dx,dy)
        if(d<br){
          const nx=d>1e-4?dx/d:1, ny=d>1e-4?dy/d:-1
          p.x=bx+nx*br; p.y=bz+ny*br
        }
        if(p.y>44.3 && p.y<52.8)p.x=clamp(p.x,.18+r,3-r)
        else p.x=clamp(p.x,-3+r,3-r)
        p.y=clamp(p.y,42.6,56.8)
        return
      }
      p.x=clamp(p.x,-3+r,3-r)
      p.y=clamp(p.y,42.6,56.8)
      return
    }
    if(p.y<43.3)p.x=clamp(p.x,-3+r,3-r)
    else if(p.y<lower)p.x=clamp(p.x,-4.2+r,4.2-r)
    else if(upstairs && (p.y>upper+.25 || Math.abs(p.x)>decks)){
      // Vestibule, including the strips of floor beside the escalator heads.
      p.x=clamp(p.x,-7.7,7.7)
      // The turnstiles are closed: the vestibule ends at the barrier line.
      p.y=clamp(p.y,Math.abs(p.x)>decks+r?vestibule.z0+r:upper+.25,95.05)
    }
    else{const l=lane(p.x);p.x=clamp(p.x,l-.38,l+.38)}
    return
  }
  // Island platform edge, then the central hall end walls between the pylons.
  p.x=clamp(p.x,-9.05,9.05)
  p.y=Math.abs(p.x)<6.3+r ? clamp(p.y,-42.7,42.7) : clamp(p.y,-50.7,50.7)
  for(const {x,z,w,d} of obstacles){
    const dx=p.x-clamp(p.x,x-w,x+w)
    const dz=p.y-clamp(p.y,z-d,z+d)
    const dist=dx*dx+dz*dz
    if(dist>=r*r || dist===0) continue
    const push=r/Math.sqrt(dist)-1
    p.x+=dx*push
    p.y+=dz*push
  }
}

export function walker(canvas:HTMLCanvasElement, camera:T.PerspectiveCamera, ui:ReturnType<typeof stationUI>,avatar?:ReturnType<typeof createAvatar>) {
  const chase=chaseCamera(canvas,camera)
  const cam=avatar?.cam
  const player=avatar?.root??new T.Object3D()
  const pos=new T.Vector2(start.x,start.z)
  let preloaded=false
  let rise=0, seated=false, sitBlend=0, seatStandX=0
  const sitHint=document.getElementById('sitHint')
  const findSeat=():{x:number,z:number,yaw:number,standX:number}|null=>{
    if(ride.aboard>=0){
      const s=trains[ride.aboard]
      const nearest=s.doors.reduce((a,z)=>Math.abs(pos.y-z)<Math.abs(pos.y-a)?z:a,s.doors[0]??pos.y)
      if(Math.abs(pos.y-nearest)<.95)return null
      const side=pos.x>=s.x?1:-1
      return {x:s.x+side*.66,z:pos.y,yaw:side>0?Math.PI/2:-Math.PI/2,standX:s.x+side*.18}
    }
    if(stationState.current==='nizami'){
      let best:{x:number,z:number,yaw:number,standX:number,d:number}|null=null
      for(const s of [-1,1]) for(const z of pylonCentres.slice(1)){
        const sx=s*(hall.pylon+.3), d=Math.hypot(pos.x-sx,pos.y-z)
        if(d<1.35 && (!best||d<best.d))best={x:sx,z,yaw:s>0?-Math.PI/2:Math.PI/2,standX:s*(hall.pylon+.95),d}
      }
      return best
    }
    return null
  }
  const standUp=()=>{
    if(!seated)return
    seated=false
    pos.x=seatStandX
    last.copy(pos)
  }
  // The old shortcut to Sahil (E at the sign) is kept behind ?teleport: the
  // westbound trains now run on to İçərişəhər themselves, every other train.
  const teleportTransfer=new URLSearchParams(location.search).has('teleport')
  const nearRedTransfer=()=>{
    if(!teleportTransfer || ride.aboard>=0 || stationState.current!=='28may')return false
    return Math.hypot(pos.x-2.92,pos.y+42.9)<2.6
  }
  // Down onto the tracks from the platform edge (never beside a standing
  // train), and back up from the track beside the platform.
  const canJumpDown=()=>!onTrack.active && ride.aboard<0 && !seated && !driver.active &&
    Math.abs(pos.x)>8.7 && Math.abs(pos.y)<50.2 && !inShaft(pos) &&
    !(()=>{const s=trainSpan(Math.sign(pos.x));return s && pos.y>s[0]-4 && pos.y<s[1]+4})()
  const canClimbUp=()=>onTrack.active && Math.abs(pos.y)<50.2 && Math.abs(pos.x)<10.2
  const leaveTrack=(x?:number)=>{
    onTrack.active=false
    if(x!==undefined){pos.x=x;last.copy(pos);velocity.set(0,0)}
  }
  // Hit by a train: a hard red flash fading to black, then back on the platform.
  const hitVeil=document.createElement('div')
  hitVeil.className='hit-veil'
  hitVeil.innerHTML='<div><b>Hit by a train</b><span>Stay off the tracks</span></div>'
  document.body.append(hitVeil)
  window.addEventListener('metro-hit',()=>{
    if(!onTrack.active)return
    leaveTrack()
    audio.start()
    hitVeil.classList.remove('on'); void hitVeil.offsetWidth; hitVeil.classList.add('on')
    setTimeout(()=>restart(),700)
    setTimeout(()=>hitVeil.classList.remove('on'),3200)
  })
  const toggleSit=()=>{
    if(canJumpDown()){
      onTrack.active=true; onTrack.x=pos.x; onTrack.z=pos.y
      pos.x=Math.sign(pos.x)*10.1; last.copy(pos); velocity.set(0,0)
      return
    }
    if(canClimbUp()){leaveTrack(Math.sign(pos.x)*8.85);return}
    if(onTrack.active)return
    if(nearRedTransfer()){
      window.dispatchEvent(new CustomEvent('metro-switch',{detail:{id:'sahil',reset:true}}))
      return
    }
    if(seated){standUp();return}
    const target=findSeat()
    if(!target)return
    seated=true
    seatStandX=target.standX
    pos.set(target.x,target.z)
    last.copy(pos)
    velocity.set(0,0)
    aim=target.yaw
  }
  window.addEventListener('metro-switch',e=>{
    const detail=(e as CustomEvent<{reset?:boolean}|string>).detail
    if(typeof detail==='object' && detail?.reset){
      leaveTrack()
      ride.aboard=-1
      ride.hurry=false
      preloaded=false
      seated=false
      sitBlend=0
      document.body.classList.remove('journey')
      pos.set(start.x,start.z)
      last.copy(pos)
      velocity.set(0,0)
      rise=0
    }
  })
  let heldYaw:number|undefined
  const velocity=new T.Vector2()
  const target=new T.Vector2()
  const last=new T.Vector2()
  const keys=new Set<string>()
  const audio=new Soundscape()
  const help=(show:boolean)=>document.body.classList.toggle('help',show)
  let pitch=start.pitch,yaw=start.yaw,facing=yaw
  const steps=new StepCycle()
  let aim=yaw,tilt=pitch,crouch=0
  let dragging=false, crouchToggle=false
  let lookPointerId:number|null=null, lookX=0, lookY=0
  let stickPointerId:number|null=null, stickX=0, stickY=0
  let turnFrom:number|undefined
  let tiltFrom=0, manual=false
  const stick=document.getElementById('stick')
  const stickKnob=document.getElementById('stickKnob')
  const btnCrouch=document.getElementById('btnCrouch')
  const btnMute=document.getElementById('btnMute')
  const btnRestart=document.getElementById('btnRestart')
  function resetStick(){
    stickPointerId=null
    stickX=0; stickY=0
    stick?.classList.remove('active')
    if(stickKnob)stickKnob.style.transform=''
  }
  function updateStick(clientX:number,clientY:number){
    if(!stick||!stickKnob)return
    const rect=stick.getBoundingClientRect()
    const radius=rect.width*.34
    const dx=clientX-(rect.left+rect.width*.5)
    const dy=clientY-(rect.top+rect.height*.5)
    const dist=Math.hypot(dx,dy)
    const clamped=Math.min(dist,radius)
    const nx=dist>0?dx/dist:0, ny=dist>0?dy/dist:0
    const mag=clamped/radius
    stickKnob.style.transform=`translate(${(nx*clamped).toFixed(1)}px,${(ny*clamped).toFixed(1)}px)`
    if(mag<.08){stickX=0;stickY=0}
    else{
      const scaled=(mag-.08)/.92
      stickX=nx*scaled
      stickY=-ny*scaled
    }
  }
  function move(dx:number,dy:number) {
    if(driver.active){
      const angle=driver.lookYaw-clamp(dx,-350,350)*.00192
      driver.lookYaw=driver.model==='81-765'?Math.atan2(Math.sin(angle),Math.cos(angle)):clamp(angle,-.38,.38)
      driver.lookPitch=clamp(driver.lookPitch-clamp(dy,-350,350)*.00192,CAB_VIEW.minPitch,CAB_VIEW.maxPitch)
      return
    }
    if(transit.seconds>=0 && (dx||dy))manual=true
    aim-=clamp(dx,-350,350)*.00192
    tilt=clamp(tilt-clamp(dy,-350,350)*.00192,-1.08,.42)
  }
  const locked=()=>document.pointerLockElement===canvas
  function begin(){
    transit.running=true
    audio.start()
    if(!chase.streaming)help(false)
  }
  function resetPointer(){
    dragging=false
    if(lookPointerId!==null && canvas.hasPointerCapture(lookPointerId))canvas.releasePointerCapture(lookPointerId)
    lookPointerId=null
    resetStick()
  }
  function clear(){
    resetPointer()
    keys.clear()
    heldYaw=undefined
    velocity.set(0,0)
  }
  function restart(){
    leaveTrack()
    pos.set(start.x,start.z)
    aim=yaw=start.yaw
    tilt=pitch=start.pitch
    facing=yaw
    chase.restart()
    avatar?.restart()
    steps.reset()
    crouch=0
    crouchToggle=false
    seated=false
    sitBlend=0
    btnCrouch?.setAttribute('aria-pressed','false')
    transit.restart()
    ui.resetCrossing()
    begin()
    clear()
  }
  function nextMode(){
    if(!cam)return
    chase.nextMode()
    help(!locked() || chase.streaming)
    // FPS and TPS share the same movement axes and pointer lock.
    if(!chase.firstPerson && !chase.streaming)return
    resetPointer()
    // Keep the same world-space movement while the camera swings around.
    // A new WASD combination takes its bearing from the camera again.
    for(const code of keys)if(!isMovementKey(code) && !isRunKey(code))keys.delete(code)
    if([...keys].some(isMovementKey))heldYaw??=chase.viewYaw
    else velocity.set(0,0)
    // Stop steering without snapping the pose, spring bones or camera.
    steps.turn=0
    if(transit.seconds>=0)manual=true
    if(chase.streaming){
      if(locked())document.exitPointerLock()
      void cam.start()
    }else{
      cam.stop()
      // Keep the avatar still and bring the FPS view to its heading.
      aim=yaw=facing
    }
  }
  document.getElementById('mode')!.onclick=nextMode
  window.addEventListener('pagehide',()=>{if(chase.streaming)nextMode()})
  document.addEventListener('pointerlockchange',()=>{
    if(chase.streaming || locked())resetPointer()
    else clear()
    if(chase.streaming && locked())document.exitPointerLock()
    help(!locked())
  })
  window.addEventListener('blur',()=>{clear();audio.pause()})
  window.addEventListener('focus',()=>{if(transit.running)audio.start()})
  window.addEventListener('metro-audio-unlock',()=>audio.start())
  canvas.addEventListener('pointerdown',event=>{
    if(!document.body.classList.contains('ready'))return
    if(chase.streaming || event.pointerType==='touch'){
      if(chase.streaming){
        if(event.pointerType!=='mouse'||event.button!==0)return
        canvas.focus()
      }else begin()
      if(lookPointerId===null){
        lookPointerId=event.pointerId
        lookX=event.clientX
        lookY=event.clientY
        try { canvas.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      }
      return
    }
    if(event.button!==0)return
    dragging=true
    begin()
    canvas.focus()
    if(!locked()) {
      // Capture mouse drag so turning left never loses events at the window edge.
      if(lookPointerId===null){
        lookPointerId=event.pointerId
        lookX=event.clientX
        lookY=event.clientY
        try { canvas.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      }
      // Drag and arrow-key look remain usable in embedded browser windows.
      try {void canvas.requestPointerLock?.()?.catch(()=>{})} catch { /* drag */ }
    }
  })
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId===lookPointerId){
      const dx=event.clientX-lookX, dy=event.clientY-lookY
      lookX=event.clientX; lookY=event.clientY
      if(chase.streaming)chase.orbit(dx,dy)
      else move(dx*1.45,dy*1.45)
    }
  })
  const endLook=(event:PointerEvent)=>{
    if(event.pointerId===lookPointerId)lookPointerId=null
  }
  canvas.addEventListener('pointerup',endLook)
  canvas.addEventListener('pointercancel',endLook)
  canvas.addEventListener('lostpointercapture',endLook)
  canvas.addEventListener('dblclick',()=>{if(chase.streaming)chase.front()})
  // iOS Safari reliably unlocks AudioContext on touchend as well as pointerdown.
  canvas.addEventListener('touchend',()=>{if(transit.running)audio.start()},{passive:true})

  if(stick){
    stick.addEventListener('pointerdown',event=>{
      if(!document.body.classList.contains('ready') || stickPointerId!==null)return
      event.stopPropagation()
      begin()
      stickPointerId=event.pointerId
      stick.classList.add('active')
      try { stick.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      updateStick(event.clientX,event.clientY)
    })
    stick.addEventListener('pointermove',event=>{
      if(event.pointerId!==stickPointerId)return
      event.stopPropagation()
      updateStick(event.clientX,event.clientY)
    })
    const endStick=(event:PointerEvent)=>{
      if(event.pointerId===stickPointerId)resetStick()
    }
    stick.addEventListener('pointerup',endStick)
    stick.addEventListener('pointercancel',endStick)
  }

  window.addEventListener('pointerup',()=>{dragging=false})
  window.addEventListener('mousemove',e=>{
    if(!chase.streaming && locked())move(e.movementX,e.movementY)
  })
  function cross(){
    ui.acknowledgeTravel()
    if(!chase.streaming)begin()
    transit.travel()
    canvas.focus()
  }
  document.querySelectorAll('#cross,#mobileCross,#returnHint').forEach(button=>button.addEventListener('click',cross))
  btnCrouch?.addEventListener('click',()=>{
    begin()
    crouchToggle=!crouchToggle
    btnCrouch.setAttribute('aria-pressed',String(crouchToggle))
  })
  btnMute?.addEventListener('click',()=>{
    begin()
    const muted=audio.toggle()
    btnMute.setAttribute('aria-pressed',String(muted))
  })
  btnRestart?.addEventListener('click',restart)
  sitHint?.addEventListener('pointerdown',e=>e.stopPropagation())
  sitHint?.addEventListener('click',e=>{
    e.stopPropagation()
    if(!document.body.classList.contains('ready') || driver.active)return
    audio.start()
    toggleSit()
  })
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!document.body.classList.contains('ready'))return
    if(e.target instanceof HTMLSelectElement && e.code.startsWith('Arrow'))return
    if(e.code==='KeyF'){ui.toggleReflections();return}
    if(e.code==='KeyH'){document.body.classList.toggle('help'); return}
    if(e.code==='KeyG' && document.body.classList.contains('station-locked')){
      audio.start()
      if(!driver.active && locked())document.exitPointerLock()
      toggleDriverMode()
      return
    }
    if(driver.active){
      if(missions.key(e.code)){e.preventDefault();return}
      if(e.code==='KeyR'){driver.lookYaw=0;driver.lookPitch=CAB_VIEW.pitch;return}
      if(e.code==='KeyM'){const muted=audio.toggle();btnMute?.setAttribute('aria-pressed',String(muted));return}
      if(e.code==='KeyP'){ui.togglePerf();return}
      if(e.code==='KeyO' && !e.repeat){audio.start();toggleDriverDoors();return}
      if(e.code==='KeyB' && !e.repeat){audio.start();soundHorn();return}
      if(e.code==='KeyQ' && !e.repeat){audio.start();flipDriverDirection();return}
      if(e.code==='KeyC' && !e.repeat){cycleCabCamera();return}
      if(e.code==='KeyK' && !e.repeat){toggleWiper();return}
      if(e.code==='KeyJ' && !e.repeat){toggleHeadlight();return}
      if(e.code==='Space' && !e.repeat){e.preventDefault();audio.start();emergencyBrake();return}
      if((e.code==='KeyW' || e.code==='ArrowUp') && !e.repeat){e.preventDefault();audio.start();setNotch(driver.notch+1);return}
      if((e.code==='KeyS' || e.code==='ArrowDown') && !e.repeat){e.preventDefault();audio.start();setNotch(driver.notch-1);return}
      if(e.code==='KeyA' || e.code==='ArrowLeft' || e.code==='KeyD' || e.code==='ArrowRight'){e.preventDefault();keys.add(e.code);return}
      if(e.code==='Escape'){clear();return}
      return
    }
    if(e.code==='KeyM'){const muted=audio.toggle();btnMute?.setAttribute('aria-pressed',String(muted));return}
    if(e.code==='KeyP'){ui.togglePerf();return}
    if(e.code==='KeyT'){e.preventDefault();cross();return}
    if(e.code==='Escape'){clear();help(true);return}
    if(e.code==='KeyV'){nextMode();return}
    if(e.code==='KeyE'){toggleSit();return}
    const {streaming}=chase
    if(streaming && e.code==='KeyN'){cam?.recenter();return}
    if(!streaming && e.code==='KeyR'){restart();return}
    const lookOrCrouch=!streaming && /^(KeyC|Arrow(Up|Down|Left|Right))$/.test(e.code)
    if(!isMovementKey(e.code) && !isRunKey(e.code) && !lookOrCrouch)return
    e.preventDefault()
    if(isMovementKey(e.code)){heldYaw=undefined;standUp()}
    keys.add(e.code)
    begin()
  })
  window.addEventListener('keyup',e=>{
    if(keys.delete(e.code) && isMovementKey(e.code))heldYaw=undefined
  })
  const down=(code:string)=>Number(keys.has(code))
  function update(dt:number,t:number){
    if(driver.active){
      if(sitHint)sitHint.classList.remove('on')
      document.body.classList.remove('journey')
      const trackX=driver.track===0?-10.75:10.75
      const dir=driver.track===0?1:-1
      const baseYaw=dir>0?Math.PI:0
      if(driver.cameraMode===1){
        // Elevated roof-chase camera (stays cleanly below tunnel crown 3.67 m).
        const camZ=dir*(driver.front-14.5)
        camera.position.set(trackX,3.30,camZ)
        camera.lookAt(trackX,1.65,dir*(driver.front+18))
        audio.position(trackX,camZ,baseYaw)
        return driver.speed
      }
      if(driver.cameraMode===2){
        // Low front-3/4 cinematic camera watching headlights & livery approach.
        const camX=trackX+dir*1.0
        const camZ=dir*(driver.front+12.5)
        camera.position.set(camX,1.85,camZ)
        camera.lookAt(trackX,1.35,dir*(driver.front-4))
        audio.position(camX,camZ,baseYaw+Math.PI)
        return driver.speed
      }
      // Driver's eye: 1.75 m up, 0.3 m behind the cab origin.
      const modern=driver.model==='81-765'
      // Shift forward and across the aisle when looking back, clear of the headrest.
      const turn=modern?T.MathUtils.smoothstep(Math.abs(driver.lookYaw),.65,2.85):0
      const cabZ=dir*(driver.front+.65-.30+.89*turn)
      const sway=Math.min(1,driver.speed/14)
      // Smooth left/right cab lean + glance maneuver (A/← left, D/→ right).
      const leanTarget=clamp((down('KeyA')||down('ArrowLeft'))-(down('KeyD')||down('ArrowRight'))+driver.touchLean,-1,1)
      driver.lean=damp(driver.lean,leanTarget,7.5,dt)
      // The driver sits right of the centre line (cab x +0.35).
      // A faint, slow ride motion rather than a shake.
      const camX=trackX-dir*(.35-.56*turn)+dir*driver.lean*.14+Math.sin(t*1.7)*.0025*sway
      const camY=1.75+Math.sin(t*3.1)*.0015*sway
      const yawNow=modern?driver.lookYaw+driver.lean*.22:clamp(driver.lookYaw+driver.lean*.22,-.46,.46)
      camera.position.set(camX,camY,cabZ)
      camera.rotation.order='YXZ'
      camera.rotation.set(driver.lookPitch,baseYaw+yawNow,-driver.lean*.02)
      audio.position(camX,cabZ,baseYaw+yawNow)
      return driver.speed
    }
    const {streaming}=chase
    const time=transit.seconds
    if(time<0){
      manual=false
      turnFrom=undefined
    }
    move(857*dt*(down('ArrowRight')-down('ArrowLeft')),631*dt*(down('ArrowDown')-down('ArrowUp')))
    const strafe=clamp(down('KeyD')-down('KeyA')+stickX,-1,1)
    const forward=clamp(down('KeyW')-down('KeyS')+stickY,-1,1)
    const stickMag=Math.hypot(stickX,stickY)
    // Only a stationary viewer glances up automatically. Any look or walking
    // input takes over immediately, from the angle already on screen.
    if(!streaming && !transit.manual && time>.4 && time<4.5) {
      if(strafe||forward)manual=true
      if(!manual){
        if(turnFrom===undefined){turnFrom=aim;tiltFrom=tilt}
        const u=T.MathUtils.smootherstep(time,.67,4.18)
        const arc=-.396-turnFrom
        aim=turnFrom+Math.atan2(Math.sin(arc),Math.cos(arc))*u
        tilt=T.MathUtils.lerp(tiltFrom,.117,u)
      }
    }
    yaw=damp(yaw,aim,26,dt)
    pitch=damp(pitch,tilt,25,dt)
    crouch=damp(crouch,streaming?0:Math.max(down('KeyC'),crouchToggle?1:0),10,dt)
    const fast=down('ShiftLeft')||down('ShiftRight')||stickMag>.85
    const pace=(fast?runSpeed:walkSpeed)*(1-crouch*.58)
    const moveScale=Math.min(1,Math.hypot(strafe,forward))
    const viewYaw=heldYaw??(streaming?chase.viewYaw:yaw)
    const sin=Math.sin(viewYaw),cos=Math.cos(viewYaw)
    target.set(strafe*cos-forward*sin,-forward*cos-strafe*sin)
    if(target.lengthSq()>0)target.normalize().multiplyScalar(pace*moveScale)
    // Brake for tight cuts, then accelerate out of the planted step.
    // Retain side/back steps across a switch without forcing a U-turn.
    const fixedFacing=streaming || heldYaw!==undefined
    let rotation=0,brake=0
    if(fixedFacing){
      if(target.lengthSq()){
        const lateral=(target.y*Math.sin(facing)-target.x*Math.cos(facing))/target.length()
        target.multiplyScalar(paceScale(lateral))
      }
      steps.steer(dt,0)
    }else{
      const desired=target.lengthSq()?Math.atan2(-target.x,-target.y)-facing:0
      const angle=Math.atan2(Math.sin(desired),Math.cos(desired))
      rotation=steps.steer(dt,angle)
      facing+=rotation
      if(!chase.firstPerson)brake=T.MathUtils.smoothstep(Math.abs(angle),.38,1.92)
      target.multiplyScalar(1-.96*brake)
    }
    velocity.lerp(target,1-Math.exp(-dt*(target.lengthSq()?10+2*brake:14)))
    last.copy(pos)
    pos.addScaledVector(velocity,dt)
    const upstairs=rise>escalator.rise/2
    const belt=walkways.length && ride.aboard<0 ? walkwayAt(pos) : undefined
    if(belt?.guide)pos.x=damp(pos.x,clamp(pos.x,belt.guide[0],belt.guide[1]),7,dt)
    if(belt?.speed){
      // Carried by the escalator; stand on the right when you stop walking.
      pos.y+=belt.speed*dt
      if(velocity.lengthSq()<.04)pos.x=damp(pos.x,(belt.x0+belt.x1)/2-Math.sign(belt.speed)*.2,3,dt)
    }
    const riding=!!belt?.speed || !walkways.length && inShaft(pos) && onSteps(pos,upstairs) && pos.y>lower+.1 && pos.y<upper-.1
    if(riding && !belt){
      // Carried along the step path at the escalator's speed.
      const along=escalator.speed*(pos.y>escalator.bottom && pos.y<escalator.top?Math.cos(escalator.angle):1)
      const dir=lane(pos.x)===escalator.down?-1:1
      pos.y+=dir*along*dt
      // Stand on the right, walk on the left: when you stop walking you step
      // over to the right-hand side of the step (−x going up, +x going down).
      if(velocity.lengthSq()<.04)pos.x=damp(pos.x,lane(pos.x)-dir*.24,3,dt)
    }
    if(ride.aboard>=0){
      const s=trains[ride.aboard]
      // Carried with the train; step back out onto the platform at a door.
      pos.y+=s.shift
      // Being carried is not walking: no footsteps or head bob from it.
      last.y+=s.shift
      if(Math.abs(pos.x)<edgeX+.15 && s.open>.85)ride.aboard=-1
      // Start work on departure, well before the tunnel fade.
      if(!preloaded && ride.aboard>=0 && s.front*s.dir>52){
        preloaded=true
        const next=currentStation().routes[ride.aboard].nextStation
        if(next!==stationState.current)window.dispatchEvent(new CustomEvent('metro-preload',{detail:next}))
      }
      if(s.front*s.dir<0)preloaded=false
    }else preloaded=false
    if(velocity.lengthSq()>0 || riding || (ride.aboard>=0 && !seated))constrain(pos,upstairs)
    if(onTrack.active){onTrack.x=pos.x;onTrack.z=pos.y}
    rise=elevation(pos,upstairs)
    lastRise=rise
    sitBlend=damp(sitBlend,seated?1:0,10,dt)
    if(sitHint){
      const jump=!streaming && canJumpDown(), climb=!streaming && canClimbUp()
      const canTransfer=!seated && !streaming && !onTrack.active && nearRedTransfer()
      const canSit=!seated && !streaming && !canTransfer && !onTrack.active && !jump && !!findSeat()
      const show=seated || canSit || canTransfer || jump || climb
      sitHint.classList.toggle('on',show)
      if(show){
        const az=document.documentElement.lang==='az'
        sitHint.innerHTML=jump ? '<kbd>E</kbd> Step down onto the tracks'
          : climb ? '<kbd>E</kbd> Climb up to the platform'
          : canTransfer
          ? (az?'<kbd>E</kbd> Transfer · Sahil (Red line)':'<kbd>E</kbd> Transfer · Sahil (Red line)')
          : seated
            ? (az?'<kbd>E</kbd> Stand up':'<kbd>E</kbd> Stand up')
            : (az?'<kbd>E</kbd> Sit':'<kbd>E</kbd> Sit')
      }
    }
    const traveled=pos.distanceTo(last)
    const speed=traveled/Math.max(.0001,dt)
    if(fixedFacing && traveled>.00001)steps.direction=Math.atan2(pos.x-last.x,pos.y-last.y)-(facing+Math.PI)
    else if(!fixedFacing && moveScale)steps.direction=0
    if(steps.advance(dt,traveled,speed,crouch,rotation)){
      const side=Math.floor(steps.cycle/Math.PI)%2?.111:-.111
      const heading=facing
      const x=pos.x+side*Math.cos(heading)-.17*Math.sin(heading)
      const z=pos.y-side*Math.sin(heading)-.17*Math.cos(heading)
      const wet=transit.age.value>.5?T.MathUtils.smoothstep(waterMargin(x,z),0,.21):0
      if(wet>0)splash(x,z,t)
      audio.step(Math.max(speed,Math.abs(steps.turn)),Math.abs(pos.x)>2.95,wet,side)
    }
    const {weight}=steps
    player.position.set(pos.x,rise,pos.y)
    player.rotation.y=facing+Math.PI
    const motion=weight+.39*steps.run
    const opacity=chase.update(dt,t,player,yaw,pitch,crouch,motion,steps.cycle,strafe,yaw-aim)
    camera.position.y+=rise-sitBlend*.56
    audio.position(pos.x,pos.y,chase.viewYaw)
    const blend=chase.blend
    if(avatar){
      avatar.opacity=opacity
      avatar.update(dt,t,steps,crouch,blend>0?{
        capture:avatar.cam.capture,lens:camera.position,blend
      }:undefined)
    }
    if(time>=0 && blend<1) {
      const kick=(1-blend)*(.51*tremor(time,.68)+tremor(time,reveal)+1.26*tremor(time,collapse))
      const tide=(1-blend)*transit.field.value.z
      camera.rotation.x+=.032*kick+.0026*tide*Math.sin(1.9*time)
      camera.rotation.y+=.009*kick*Math.cos(63*time)
      camera.rotation.z+=.019*kick+.014*tide*Math.cos(.79*time)
      camera.position.y+=.058*kick
    }
    return motion
  }
  return {
    update,
    board(i:number){
      const s=trains[i]
      ride.aboard=i
      pos.set(s.x,s.doors[9])
      last.copy(pos)
      yaw=aim=-s.dir*Math.PI/2
      pitch=tilt=0
      transit.running=true
    },
    get z(){return pos.y},
    get x(){return pos.x},
    get rise(){return rise},
    get aboard(){return ride.aboard>=0},
    // Hold the automatic train event while leaving stream mode.
    get streaming(){return chase.streaming || chase.blend>0}
  }
}
