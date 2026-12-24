import * as T from 'three'
import { clockMounts } from './baku'
import { service } from './train'
import { currentStation } from './stations'

// Platform-end displays as in the Baku Metro: a green direction sign next
// to a black LED panel with the time to the second and the interval since
// the last train on that track. They redraw live, so they stay out of the
// batched, compressed station model.

export function intervalClocks(scene:T.Scene) {
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
  const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0')
  const geometry=new T.PlaneGeometry(2.6,.325)
  const panels=[-1,1].map(track=>{
    const canvas=document.createElement('canvas')
    canvas.width=1600
    canvas.height=200
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    const material=new T.MeshBasicMaterial({map,color:new T.Color(1.9,1.9,1.9),toneMapped:false})
    // A CPU-backed canvas: the panels redraw every second, and uploading a
    // GPU-backed canvas waits for the GPU (tens of milliseconds per upload
    // on a busy machine). The text comes out the same to within 2/255.
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    return {track,canvas,ctx,map,material,shown:''}
  })
  for(const {x,y,z,ry,track} of clockMounts()){
    const dial=new T.Mesh(geometry,panels.find(p=>p.track===track)!.material)
    dial.position.set(x,y,z)
    dial.rotation.y=ry
    scene.add(dial)
  }
  function draw(p:typeof panels[number],dir:string,clock:string,interval:string){
    const c=p.ctx
    c.fillStyle='#050505'
    c.fillRect(0,0,1600,200)
    c.fillStyle='#0f7a5c'
    c.fillRect(8,14,560,172)
    c.fillStyle='#e9fff6'
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='700 92px Arial, sans-serif'
    c.fillText(dir,288,104,520)
    c.fillStyle='#0b0b0d'
    c.fillRect(592,14,1000,172)
    c.font='700 112px "DejaVu Sans Mono", "Courier New", monospace'
    c.fillStyle='#f4f4f0'
    c.fillText(clock,900,106)
    c.fillStyle='#c9c9c4'
    c.fillText(interval,1404,106)
    p.map.needsUpdate=true
  }
  return ()=>{
    const clock=time.format(new Date())
    const routes=currentStation().routes
    for(const p of panels){
      const dir=p.track<0?routes[0].terminus:routes[1].terminus
      const last=p.track<0?service.lastDeparture:service.lastDepartureBack
      const since=Math.max(0,service.railNow-last)
      const interval=pad(since/60%100)+':'+pad(since%60)
      const text=dir+'|'+clock+'|'+interval
      if(text===p.shown)continue
      p.shown=text
      draw(p,dir,clock,interval)
    }
  }
}
