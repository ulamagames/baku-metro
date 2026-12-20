import { waterSSR } from './waterline'
import { isMobile } from './device'
import { currentStation } from './stations'

const messages={
  az:{
    controls:{reflectionTitle:'Water reflections',planar:'Planar',ratioAuto:'Auto'},
    touch:{crouch:'Crouch',mute:'Mute',restart:'Restart',perf:'Stats'},
    touchCanvas:'Nizami Gəncəvi metro station, Baku. Move with the left stick and drag to look around.',
    canvas:'Nizami Gəncəvi metro station, Baku. Click to start. Look around with the mouse. Zoom with the wheel in third-person and stream modes. Use WASD to move, Shift to run, C to crouch, V to cycle through first-person, third-person and stream modes, N to recenter your face, R to restart, M to mute, P to toggle stats, H to show controls, and Esc to release the mouse. Drop a VRM file to change avatars.',
    nowTitle:'Nizami Gəncəvi station at 17:24 | Baku Metro',futureTitle:'Nizami Gəncəvi station | Baku Metro',
    now:'Present day',future:'Present day',station:'Nizami',forward:'',back:'',
    webgpu:'WebGPU could not start. Use a WebGPU-capable browser with hardware acceleration enabled.',
    hdr:'This scene requires a GPU that supports HDR rendering.',
    lost:'The graphics context was lost during startup. Reload the page to try again.',
    compression:'Your GPU needs this feature to display compressed textures.',
    load:'Could not load the station. Reload the page to try again.'
  },
  en:{
    controls:{reflectionTitle:'Water reflections',planar:'Planar',ratioAuto:'Auto'},
    touch:{crouch:'Crouch',mute:'Mute',restart:'Restart',perf:'Stats'},
    touchCanvas:'Nizami Gəncəvi metro station, Baku. Move with the left stick and drag to look around.',
    canvas:'Nizami Gəncəvi metro station, Baku. Click to start. Look around with the mouse. Zoom with the wheel in third-person and stream modes. Use WASD to move, Shift to run, C to crouch, V to cycle through first-person, third-person and stream modes, N to recenter your face, R to restart, M to mute, P to toggle stats, H to show controls, and Esc to release the mouse. Drop a VRM file to change avatars.',
    nowTitle:'Nizami Gəncəvi station at 17:24 | Baku Metro',futureTitle:'Nizami Gəncəvi station | Baku Metro',
    now:'Present day',future:'Present day',station:'Nizami',forward:'',back:'',
    webgpu:'WebGPU could not start. Use a WebGPU-capable browser with hardware acceleration enabled.',
    hdr:'This scene requires a GPU that supports HDR rendering.',
    lost:'The graphics context was lost during startup. Reload the page to try again.',
    compression:'Your GPU needs this feature to display compressed textures.',
    load:'Could not load the station. Reload the page to try again.'
  }
}

export class StartupError extends Error {
  constructor(readonly reason:'webgpu'|'hdr'|'compression'|'lost',readonly detail='',cause?:unknown){
    super(reason+' '+detail,{cause})
  }
}

export function stationUI(startInFuture:boolean){
  if(isMobile)document.body.classList.add('mobile')
  const reflections=document.getElementById('reflections')!
  const ssr=document.getElementById('ssr')!
  const planar=document.getElementById('planar')!
  const year=document.getElementById('year')!
  const era=document.getElementById('era')!
  const next=document.getElementById('destination')!
  const mobileCross=document.getElementById('mobileCross')!
  const touchUI=document.getElementById('touchUI')!
  const btnCrouch=document.getElementById('btnCrouch')!
  const btnMute=document.getElementById('btnMute')!
  const btnRestart=document.getElementById('btnRestart')!
  const btnPerf=document.getElementById('btnPerf')!
  const cross=document.querySelector<HTMLButtonElement>('#cross')!
  const returnHint=document.getElementById('returnHint')!
  const loading=document.getElementById('loading')!
  const line=loading.querySelector<HTMLElement>('.line')!
  let text=messages.en
  let age=startInFuture?1:0, future=startInFuture, finish=0
  let crossed=startInFuture
  let failure:StartupError | 'load' | undefined
  let peekTimer=0
  let onPerfToggle:(()=>boolean)|undefined
  const travelKey='koenji.travelUsed'
  let travelUsed=false
  try { travelUsed=localStorage.getItem(travelKey)==='1' } catch { /* Storage may be blocked. */ }

  function setSSR(enabled:boolean){
    waterSSR.value=enabled
    ssr.setAttribute('aria-pressed',String(enabled))
    planar.setAttribute('aria-pressed',String(!enabled))
  }
  ssr.onclick=()=>setSSR(true)
  planar.onclick=()=>setSSR(false)
  setSSR(waterSSR.value)

  function updateTime(){
    reflections.hidden=age===0
    if(age===1)crossed=true
    mobileCross.hidden=!crossed
    const st=currentStation()
    year.textContent=String(2026+Math.round(age*100))
    era.textContent=st.fullName
    const dest=future?text.back:text.forward
    next.textContent=dest
    mobileCross.textContent=dest
    const title=`${st.fullName} | ${document.documentElement.lang==='az'?'Baku Metro':'Baku Metro'}`
    if(document.title!==title)document.title=title
  }

  function localize(){
    text=document.documentElement.lang==='az'?messages.az:messages.en
    for(const [id,label] of Object.entries(text.controls))document.getElementById(id)!.textContent=label
    btnCrouch.setAttribute('aria-label',text.touch.crouch)
    btnMute.setAttribute('aria-label',text.touch.mute)
    btnRestart.setAttribute('aria-label',text.touch.restart)
    btnPerf.setAttribute('aria-label',text.touch.perf)
    document.querySelector('canvas')!.setAttribute('aria-label',isMobile?text.touchCanvas:text.canvas)
    updateTime()
    if(failure){
      document.getElementById('status')!.textContent=failure==='load'?text.load:
        [text[failure.reason],failure.detail].filter(Boolean).join(' ')
    }
  }
  localize()
  window.addEventListener('languagechange',localize)

  return {
    ready(){
      cross.disabled=false
      touchUI.setAttribute('aria-hidden',String(!isMobile))
      document.body.classList.add('ready')
    },
    resetCrossing(){
      crossed=false
      mobileCross.hidden=true
    },
    acknowledgeTravel(){
      if(travelUsed)return
      travelUsed=true
      returnHint.classList.remove('show')
      try { localStorage.setItem(travelKey,'1') } catch { /* Remember for this page only. */ }
    },
    bindPerf(handler:()=>boolean){
      onPerfToggle=handler
      btnPerf.onclick=()=>{
        const on=handler()
        btnPerf.setAttribute('aria-pressed',String(on))
      }
    },
    syncPerf(on:boolean){
      btnPerf.setAttribute('aria-pressed',String(on))
    },
    togglePerf(){
      const on=onPerfToggle?.()
      if(typeof on==='boolean')btnPerf.setAttribute('aria-pressed',String(on))
    },
    toggleReflections(){
      if(reflections.hidden)return
      setSSR(!waterSSR.value)
      if(!document.body.classList.contains('help')){
        reflections.classList.add('peek')
        clearTimeout(peekTimer)
        peekTimer=window.setTimeout(()=>reflections.classList.remove('peek'),1600)
      }
    },
    progress(percent:number){
      line.style.setProperty('--progress',String(percent/100))
      line.setAttribute('aria-valuenow',String(Math.round(percent)))
    },
    display(t:number,value:number,target:boolean){
      if(age!==value||future!==target){
        // Only a completed crossing can prompt. Loading directly in 2126 doesn't count.
        returnHint.classList.toggle('show',value===1 && target && !travelUsed)
        finish=t+2.15
        age=value
        future=target
        updateTime()
      }
      document.body.classList.toggle('travel',t<finish)
    },
    fail(error:unknown){
      if(failure instanceof StartupError&&failure.reason==='lost')return
      failure=error instanceof StartupError?error:'load'
      loading.classList.add('failed')
      localize()
    }
  }
}
