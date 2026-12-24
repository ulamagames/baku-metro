import { random } from './parts'
import { nose, trainLength } from './daylight'
import { score } from './score'

// Overall loudness of the soundscape (the original used .24).
const volume=.42
import { windAt } from './wind'

// Announcements with the announcer's voice, and the music level they duck.
const VOICE=new Set([
  'depart-28may','next-nizami','arrive-nizami',
  'next-28may','arrive-28may',
  'next-elmler','arrive-elmler',
  'next-ganclik','arrive-ganclik',
  'next-narimanov','arrive-narimanov',
  'next-ulduz','arrive-ulduz',
  'next-inshaatchilar','arrive-inshaatchilar',
  'next-koroglu','arrive-koroglu',
  'next-qaraqarayev','arrive-qaraqarayev',
  'next-neftchilar','arrive-neftchilar',
  'next-xalqlar','arrive-xalqlar',
  'next-ahmadli','arrive-ahmadli',
  'next-haziaslanov','arrive-haziaslanov',
  'next-20yanvar','arrive-20yanvar',
  'next-memarecemi','arrive-memarecemi',
  'next-nasimi','arrive-nasimi',
  'next-azadliq','arrive-azadliq',
  'next-darnagul','arrive-darnagul',
  'next-sahil','arrive-sahil',
  'next-icherisheher','arrive-icherisheher',
  'next-xatai','arrive-xatai',
])
const musicLevel=.55
import { transit } from './transit'
import { currentStation, isShallowStation, type StationId } from './stations'
import { AudioSpace, audioFlags } from './audioSpace'

// Spatially quiet layers of traffic, overhead air and fluorescent ballast.
// Sound only starts on user interaction.
export class Soundscape {
  private ctx?:AudioContext
  private master?:GainNode
  private street?:GainNode
  private canopy?:GainNode
  private passage?:GainNode
  private music?:GainNode
  private nextCall=0
  private cue?:AudioBuffer
  private puddles?:AudioBuffer
  private recentSplashes:number[]=[]
  private playback?:AudioBufferSourceNode
  private startedAt=0
  private noise?:AudioBuffer
  private hum?:GainNode
  private train?:GainNode
  private direction?:StereoPannerNode
  private previousFront=nose.value
  private speed=0
  private speedFront=nose.value
  private speedAt=0
  private muted=false
  private ducked=false
  private level(){return this.muted?0:this.ducked?volume*.2:volume}

  start(){
    if(this.ctx){
      if (this.ctx.state==='suspended') void this.ctx.resume()
      return
    }
    const ctx=this.ctx=new AudioContext()
    this.master=ctx.createGain()
    this.master.gain.value=this.level()
    const noise=this.noise=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
    const data=noise.getChannelData(0)
    const rand=random(39)
    for(let i=0;i<data.length;i++) data[i]=rand()*2-1
    // Hall reverb, limiter, spatial trains, ride and crowd layers.
    try{
      this.space=new AudioSpace(ctx,this.master,noise)
      this.master.connect(this.space.input)
    }catch(e){
      console.warn('Spatial audio unavailable',e)
      this.master.connect(ctx.destination)
    }
    if(new URLSearchParams(location.search).has('debug'))Object.assign(window,{__sound:this})
    // With headphones on, the station is heard only faintly underneath.
    window.addEventListener('metro-headphones',e=>{
      this.ducked=!!(e as CustomEvent<boolean>).detail
      this.master?.gain.setTargetAtTime(this.level(),ctx.currentTime,.25)
    })
    this.street=ctx.createGain()
    this.street.gain.value=1-transit.age.value
    this.street.connect(this.master)
    this.canopy=ctx.createGain()
    this.canopy.gain.value=transit.age.value
    this.canopy.connect(this.master)
    this.passage=ctx.createGain()
    this.passage.gain.value=0
    this.passage.connect(this.master)
    this.music=ctx.createGain()
    this.music.connect(this.master)
    void score().then(buffer=>this.cue=buffer)
    void this.loadSteps(ctx).catch(e=>console.warn('水たまりの足音を読み込めません',e))
    // Underground: a low ventilation drone instead of street wind.
    this.wind(142,.35,.065,33)
    this.wind(285,.46,.071,109,this.canopy)
    this.wind(1540,.12,.16,431,this.canopy)
    this.wind(6840,.036,.238,925,this.canopy)
    this.wind(74,2.4,.19,32,this.passage)
    this.wind(690,.37,.32,460,this.passage)
    this.wind(3500,.11,.28,1980,this.passage)
    this.train=ctx.createGain()
    this.train.gain.value=0
    this.direction=ctx.createStereoPanner()
    this.train.connect(this.direction).connect(this.street)
    // The single-train rumble is replaced by the spatial layer of both
    // trains; the bus stays for the wheel clicks over the joints.
    if(!audioFlags.trains){
      this.wind(85,1.36,.149,5,this.train)
      this.wind(320,.41,.21,15,this.train)
      this.wind(1260,.115,.115,38,this.train)
      this.wind(4450,.042,.081,145,this.train)
    }
    void this.loadClips(ctx)
    window.addEventListener('metro-cue',e=>{
      const {name,x,z,offset,inCar}=(e as CustomEvent).detail
      this.play(name,x,z,offset,inCar)
    })
    window.addEventListener('metro-switch',e=>{
      const d=(e as CustomEvent<StationId|{id:StationId}>).detail
      const id=typeof d==='string'?d:d?.id
      if(id)this.prefetchStation(id)
      this.fadePlatformClips()
    })
    window.addEventListener('metro-preload',e=>{
      const id=(e as CustomEvent<StationId>).detail
      if(id)this.prefetchStation(id)
    })
    // Escalator machinery: a low motor drone, the hiss of the handrails and
    // the steady clack of steps over the comb plates.
    this.escalator=ctx.createGain()
    this.escalator.gain.value=0
    this.escalator.connect(this.master)
    this.wind(120,.9,.05,8,this.escalator)
    this.wind(900,.18,.09,60,this.escalator)
    for(const f of [50,100,150]){
      const o=ctx.createOscillator(),g=ctx.createGain()
      o.frequency.value=f; g.gain.value=f===100?.05:.025
      o.connect(g).connect(this.escalator); o.start()
    }
    // Wind: low rushing air, gusting with the piston effect and the draught.
    this.gust=ctx.createGain()
    this.gust.gain.value=0
    this.gust.connect(this.master)
    this.wind(260,1.4,.31,120,this.gust)
    this.wind(700,.5,.47,260,this.gust)
    this.wind(1900,.16,.6,500,this.gust)
    // Music from the station loudspeakers: an old radio sound, low and warm.
    this.radio(ctx)
    this.hum=ctx.createGain()
    this.hum.gain.value=0
    this.hum.connect(this.street)
    for(const f of [99.89,201.5,298,417]) {
      const tone=ctx.createOscillator()
      tone.frequency.value=f
      tone.connect(this.hum)
      tone.start()
    }
  }
  // Recorded platform sounds and announcements, lazy-loaded per station so boot
  // avoids downloading and decoding all 40+ MP3 clips upfront.
  private space?:AudioSpace
  // Platform recordings still sounding, faded out when the station changes so
  // the old platform's arrival never overlaps the new one.
  private platformClips=new Set<{source:AudioBufferSourceNode,gain:GainNode}>()
  private fadePlatformClips(){
    const ctx=this.ctx
    if(!ctx)return
    const now=ctx.currentTime
    for(const c of this.platformClips){
      c.gain.gain.cancelScheduledValues(now)
      c.gain.gain.setValueAtTime(c.gain.gain.value,now)
      c.gain.gain.setTargetAtTime(0,now,.12)
      try{c.source.stop(now+.8)}catch{}
    }
    this.platformClips.clear()
  }
  private clips=new Map<string,AudioBuffer>()
  private loadingClips=new Map<string,Promise<AudioBuffer|null>>()
  private listener={x:0,z:0,yaw:0}
  private fetchClip(name:string):Promise<AudioBuffer|null>{
    const cached=this.clips.get(name)
    if(cached)return Promise.resolve(cached)
    const inflight=this.loadingClips.get(name)
    if(inflight)return inflight
    const ctx=this.ctx
    if(!ctx)return Promise.resolve(null)
    const p=fetch(import.meta.env.BASE_URL+'audio/'+name+'.mp3')
      .then(r=>{if(!r.ok)throw Error(String(r.status));return r.arrayBuffer()})
      .then(buf=>ctx.decodeAudioData(buf))
      .then(dec=>{this.clips.set(name,dec);return dec})
      .catch(e=>{console.warn('Cannot load sound',name,e);return null})
      .finally(()=>this.loadingClips.delete(name))
    this.loadingClips.set(name,p)
    return p
  }
  private prefetchStation(id:StationId){
    if(!this.ctx)return
    void this.fetchClip('arrive-'+id)
    void this.fetchClip('next-'+id)
  }
  private async loadClips(_ctx:AudioContext){
    const core=['depart-motor','depart','arrive','depart-28may']
    const st=currentStation()
    const ids=new Set<StationId>([st.id,st.routes[0].nextStation,st.routes[1].nextStation])
    if(st.id==='28may')ids.add('sahil').add('nizami')
    await Promise.all([
      ...core.map(n=>this.fetchClip(n)),
      ...[...ids].flatMap(id=>[this.fetchClip('arrive-'+id),this.fetchClip('next-'+id)]),
    ])
  }
  private escalator?:GainNode
  private gust?:GainNode
  private music2?:GainNode
  private radio(ctx:AudioContext){
    const tracks=[
      'music-retro','music-sensiz','music-arshin','music-bahar',
      'music-benovshe','music-nizami-dance','music-saribulbul',
      'music-alagozlu','music-sevgilim',
    ]
    const el=new Audio()
    el.crossOrigin='anonymous'
    let queue:string[]=[], last=''
    const refill=()=>{
      queue=[...tracks]
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[queue[i],queue[j]]=[queue[j],queue[i]]
      }
      if(queue[queue.length-1]===last && queue.length>1){
        ;[queue[0],queue[queue.length-1]]=[queue[queue.length-1],queue[0]]
      }
    }
    const next=()=>{
      if(!queue.length)refill()
      const pick=queue.pop()!
      last=pick
      el.src=import.meta.env.BASE_URL+'audio/'+pick+'.mp3'
      void el.play().catch(()=>{})
    }
    el.addEventListener('ended',next)
    const src=ctx.createMediaElementSource(el)
    const band=ctx.createBiquadFilter()
    band.type='bandpass'; band.frequency.value=1400; band.Q.value=.45
    const g=this.music2=ctx.createGain()
    g.gain.value=musicLevel
    // A short echo for the long marble hall.
    const delay=ctx.createDelay(1); delay.delayTime.value=.19
    const fb=ctx.createGain(); fb.gain.value=.28
    src.connect(band).connect(g).connect(this.master!)
    g.connect(delay).connect(fb).connect(delay)
    fb.connect(this.master!)
    next()
  }
  private nextClack=0
  private escalatorSound(x:number,z:number){
    const ctx=this.ctx!
    if(isShallowStation()){
      this.escalator!.gain.setTargetAtTime(0,ctx.currentTime,.15)
      return
    }
    // Distance from the listener to the escalator run (z 45.8..88, |x|<4).
    const dz=Math.max(45.8-z,z-88,0), dx=Math.max(Math.abs(x)-4,0)
    const d=Math.hypot(dx,dz)
    const level=1.6/(1+d*d*.04)
    this.escalator!.gain.setTargetAtTime(level,ctx.currentTime,.15)
    if(level>.08 && ctx.currentTime>=this.nextClack && !this.muted){
      // Two steps a second pass each comb plate.
      this.nextClack=ctx.currentTime+.5
      this.impact(this.escalator!,1500,0,.35,.05,3)
      this.impact(this.escalator!,420,.012,.4,.08,2)
    }
  }
  private playChime(arrive:boolean){
    const ctx=this.ctx
    if(!ctx||this.muted)return
    const now=ctx.currentTime
    const notes=arrive?[587.33,739.99,880,739.99]:[587.33,739.99,880]
    const step=.24
    notes.forEach((freq,i)=>{
      const osc=ctx.createOscillator(), g=ctx.createGain()
      osc.type='sine'
      const t0=now+i*step
      osc.frequency.setValueAtTime(freq,t0)
      g.gain.setValueAtTime(.0001,t0)
      g.gain.linearRampToValueAtTime(.13,t0+.03)
      g.gain.exponentialRampToValueAtTime(.0001,t0+step*1.5)
      osc.connect(g).connect(this.master!)
      osc.start(t0)
      osc.stop(t0+step*1.6)
    })
  }
  private playHorn(){
    const ctx=this.ctx
    if(!ctx||this.muted)return
    const now=ctx.currentTime
    // Authentic dual-tone metro air horn.
    for(const f of [311.13,392.0]){
      const osc=ctx.createOscillator(), filt=ctx.createBiquadFilter(), g=ctx.createGain()
      osc.type='sawtooth'; osc.frequency.setValueAtTime(f,now)
      filt.type='lowpass'; filt.frequency.value=1250
      g.gain.setValueAtTime(.0001,now)
      g.gain.linearRampToValueAtTime(.14,now+.04)
      g.gain.setValueAtTime(.14,now+.42)
      g.gain.exponentialRampToValueAtTime(.0001,now+.62)
      osc.connect(filt).connect(g).connect(this.master!)
      osc.start(now); osc.stop(now+.66)
    }
  }
  private playAlsBeep(){
    const ctx=this.ctx
    if(!ctx||this.muted)return
    const now=ctx.currentTime
    // Twin-pulse cab ALS-ARS ATP warning beep.
    for(const dt of [0,.18]){
      const osc=ctx.createOscillator(), g=ctx.createGain()
      osc.type='triangle'; osc.frequency.setValueAtTime(1480,now+dt)
      g.gain.setValueAtTime(.0001,now+dt)
      g.gain.linearRampToValueAtTime(.09,now+dt+.015)
      g.gain.exponentialRampToValueAtTime(.0001,now+dt+.12)
      osc.connect(g).connect(this.master!)
      osc.start(now+dt); osc.stop(now+dt+.14)
    }
  }
  private playNotchClick(){
    const ctx=this.ctx
    if(!ctx||this.muted)return
    const now=ctx.currentTime
    const osc=ctx.createOscillator(), g=ctx.createGain()
    osc.type='square'; osc.frequency.setValueAtTime(185,now)
    osc.frequency.exponentialRampToValueAtTime(68,now+.035)
    g.gain.setValueAtTime(.06,now)
    g.gain.exponentialRampToValueAtTime(.0001,now+.04)
    osc.connect(g).connect(this.master!)
    osc.start(now); osc.stop(now+.045)
  }
  play(name:string,x:number,z:number,offset=0,inCar=false){
    if(name==='horn'){this.playHorn();return}
    if(name==='als-beep'){this.playAlsBeep();return}
    if(name==='notch-click'){this.playNotchClick();return}
    if(name==='chime-next'||name==='chime-arrive'){
      this.playChime(name==='chime-arrive')
      return
    }
    const ctx=this.ctx
    if(!ctx||this.muted)return
    const buffer=this.clips.get(name)
    if(!buffer){
      void this.fetchClip(name).then(b=>{if(b && !this.muted)this.play(name,x,z,offset,inCar)})
      return
    }
    const {x:lx,z:lz,yaw}=this.listener
    const dx=x-lx,dz=z-lz,d=Math.hypot(dx,dz)
    const source=ctx.createBufferSource()
    source.buffer=buffer
    const gain=ctx.createGain()
    // In-car speakers play cleanly at full level from any carriage; platform
    // announcements drop off quickly with distance so the opposite track stays quiet.
    const isArriveVoice=name.startsWith('arrive-')
    const level=name==='arrive'?14/(1+d/22):(isArriveVoice||inCar)?8.5:VOICE.has(name)?9/(1+d*d/55):7/(1+d/22)
    const start=Math.max(0,Math.min(offset,buffer.duration-.1))
    // Starting part-way into a recording: a short fade in instead of a click.
    if(start>0){
      gain.gain.setValueAtTime(0,ctx.currentTime)
      gain.gain.linearRampToValueAtTime(level,ctx.currentTime+.04)
    }else gain.gain.value=level
    const pan=ctx.createStereoPanner()
    pan.pan.value=d>.1?.6*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d:0
    source.connect(gain).connect(pan).connect(this.master!)
    source.start(0,start)
    if(name==='arrive'){
      const entry={source,gain}
      this.platformClips.add(entry)
      source.onended=()=>this.platformClips.delete(entry)
    }
    // While the announcer speaks, the loudspeaker music drops so her words
    // come through, then fades back in.
    if(VOICE.has(name) && this.music2){
      const now=ctx.currentTime, end=now+buffer.duration-offset
      const g=this.music2.gain
      g.cancelScheduledValues(now)
      g.setTargetAtTime(musicLevel*.12,now,.25)
      g.setTargetAtTime(musicLevel,end+.4,.8)
    }
  }
  private wind(f:number,v:number,rate:number,drift:number,bus=this.street!) {
    const ctx=this.ctx!
    const source=ctx.createBufferSource()
    source.buffer=this.noise!
    source.loop=true
    const gain=ctx.createGain()
    gain.gain.value=v
    const filter=ctx.createBiquadFilter()
    filter.type='bandpass'
    filter.frequency.value=f
    filter.Q.value=bus===this.train ? .85 : 1.25
    const osc=ctx.createOscillator()
    osc.frequency.value=rate
    const amp=ctx.createGain()
    amp.gain.value=drift
    osc.connect(amp).connect(filter.frequency)
    osc.start()
    source.connect(filter).connect(gain).connect(bus)
    source.start(0,rate*19)
  }
  private impact(bus:AudioNode,cutoff:number,lag:number,vol:number,length:number,q:number) {
    const ctx=this.ctx!
    const t=ctx.currentTime+lag
    const s=ctx.createBufferSource()
    s.buffer=this.noise!
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.Q.value=q
    filter.frequency.value=cutoff*(.96+Math.random()*.09)
    const g=ctx.createGain()
    g.gain.setValueAtTime(.001,t)
    g.gain.linearRampToValueAtTime(vol,t+.005)
    g.gain.exponentialRampToValueAtTime(.001,t+length)
    s.connect(filter).connect(g).connect(bus)
    s.start(t,Math.random()*4,length+.01)
  }
  private async loadSteps(ctx:AudioContext){
    const response=await fetch(import.meta.env.BASE_URL+'puddles.wav')
    if(!response.ok)throw Error(String(response.status))
    this.puddles=await ctx.decodeAudioData(await response.arrayBuffer())
  }
  private waterStep(buffer:AudioBuffer,speed:number,wet:number,side:number){
    const ctx=this.ctx!
    // Nine equal slots, each including the spray and the release of the sole.
    const slots=[0,1,2,3,4,5,6,7,8]
    const choices=slots.filter(i=>!this.recentSplashes.includes(i))
    const index=choices[Math.floor(Math.random()*choices.length)]
    this.recentSplashes.push(index)
    if(this.recentSplashes.length>4)this.recentSplashes.shift()
    const length=buffer.duration/slots.length
    const source=ctx.createBufferSource()
    source.buffer=buffer
    source.playbackRate.value=.85+.049*speed+.09*Math.random()
    const pan=ctx.createStereoPanner()
    pan.pan.value=.12*Math.sign(side)
    const gain=ctx.createGain()
    gain.gain.value=wet*Math.pow(speed/1.69,.61)*(1.01+.12*Math.random())
    source.connect(gain).connect(pan).connect(this.canopy!)
    source.start(ctx.currentTime,index*length,length)
  }
  step(speed:number,tile:boolean,water:number,side:number) {
    if(!this.master || this.muted)return
    const v=Math.min(speed,2.65)
    const wet=this.puddles?water:0
    this.impact(this.master,168,0,(1.18-.41*wet)*v,.21,3)
    if(this.puddles && wet>0)this.waterStep(this.puddles,v,wet,side)
    const dry=v*(1-wet)
    if(!dry)return
    this.impact(this.master,980,.016,.195*dry,.126,1)
    this.impact(this.master,tile?3640:2450,.082,.086*dry,.19,0)
    if(transit.age.value>.05){
      // Small, staggered transients as the heel breaks dry leaf litter.
      for(let j=0;j<6;j++)
        this.impact(this.canopy!,1860+Math.random()*4160,.018*j+Math.random()*.02,
            dry*(.038+.063*Math.random()),.024+.08*Math.random(),1.5)
    }
  }
  private birdsong(ctx:AudioContext){
    const now=ctx.currentTime
    this.nextCall=now+3.8+Math.random()*8
    const pan=Math.random()*1.75-.875
    const base=1750+Math.random()*990
    const volume=.016+Math.random()*.025
    const notes=Math.random()<.42?[1,1.17,.91]:[.87,1.14,1.08,1.22,.97]
    notes.forEach((pitch,i)=>{
      const t=now+i*.164, hz=base*pitch
      const bird=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner()
      p.pan.value=pan
      bird.frequency.setValueAtTime(hz*.83,t)
      bird.frequency.exponentialRampToValueAtTime(hz*1.07,t+.052)
      bird.frequency.exponentialRampToValueAtTime(hz*(i%2?.76:.97),t+.141)
      g.gain.setValueAtTime(0,t)
      g.gain.linearRampToValueAtTime(volume*(1-.095*i),t+.032)
      g.gain.exponentialRampToValueAtTime(.0001,t+.142)
      bird.connect(g).connect(p).connect(this.canopy!)
      bird.start(t)
      bird.stop(t+.15)
    })
  }
  private joints(z:number){
    // Each 20 m car has two bogies. Only the closest few track joints carry.
    const from=this.previousFront,to=nose.value
    this.previousFront=to
    if(this.muted || to<=from || to-from>2)return
    for(let seam=-75;seam<=75;seam+=25) {
      const d=Math.abs(z-seam)
      const near=to-seam
      if(d>31 || near<0 || near>=trainLength)continue
      const base=seam+20*Math.floor(near/20)
      for(const axle of [2.34,4.32,15.68,17.66]){
        if(from>=base+axle || to<base+axle)continue
        const v=(.84+Math.random()*.30)/(1+.021*d*d)
        this.impact(this.train!,234,d/343,1.56*v,.222,6)
        this.impact(this.train!,1940,d/343+.004,.186*v,.098,5)
        this.impact(this.train!,790,d/343+.026,.112*v,.231,14)
      }
    }
  }
  private sequence(ctx:AudioContext) {
    const t=transit.seconds
    const drift=Math.abs(ctx.currentTime-this.startedAt-t)
    if(this.playback && (t<0 || drift>.18)) {
      this.playback.stop()
      this.playback=undefined
    }
    if(this.cue && !this.playback && t>=0 && t<this.cue.duration){
      this.playback=ctx.createBufferSource()
      this.playback.buffer=this.cue
      this.playback.connect(this.music!)
      this.startedAt=ctx.currentTime-t
      this.playback.start(0,t)
    }
    const a=transit.age.value
    const fade=a*a*(3-2*a)
    this.music!.gain.setTargetAtTime(1-fade,ctx.currentTime,.04)
    // Baku: the street bus also carries the train and hum; only the
    // street winds themselves are left out underground.
    this.street!.gain.setTargetAtTime(1,ctx.currentTime,.033)
    this.canopy!.gain.setTargetAtTime(fade,ctx.currentTime,.08)
    this.passage!.gain.setTargetAtTime(Math.sin(a*Math.PI)**2,ctx.currentTime,.04)
    if(fade>.82 && ctx.currentTime>=this.nextCall && !this.muted)this.birdsong(ctx)
  }
  position(x:number,z:number,yaw:number){
    this.listener={x,z,yaw}
    if(!this.hum || this.ctx?.state!=='running')return
    this.escalatorSound(x,z)
    this.gust!.gain.setTargetAtTime(.9*windAt(x,z)**1.3,this.ctx.currentTime,.4)
    this.sequence(this.ctx)
    const d=Math.min((z-4)**2+(x-.48)**2,(z+28.3)**2+(x+.48)**2)
    this.hum.gain.setTargetAtTime(.0014+.023/(1+d),this.ctx!.currentTime,.16)
    const along=nose.value-z
    const away=Math.max(-along,along-trainLength,0)
    const dx=-10.75-x,dz=Math.min(0,along)+Math.max(0,along-trainLength)
    const dist=Math.hypot(dx,dz)
    const pan=dist>1e-4?(dx*Math.cos(yaw)-dz*Math.sin(yaw))/dist:0
    this.direction!.pan.setTargetAtTime(pan*.72,this.ctx.currentTime,.052)
    this.joints(z)
    this.space?.update(this.listener)
    // The train stops at the platform: scale the rumble with its actual speed
    // and leave only a faint compressor hum while it stands.
    const now=this.ctx.currentTime, dt=now-this.speedAt
    if(dt>.05){
      this.speed=Math.abs(nose.value-this.speedFront)/dt
      this.speedFront=nose.value
      this.speedAt=now
    }
    const running=.12+.88*Math.min(1,this.speed/14)
    const rumble=12/(7+Math.hypot(dx,away))
    this.train!.gain.setTargetAtTime(rumble*running*Math.max(0,1-away/100),now,.082)
  }
  toggle(){
    this.muted=!this.muted
    if(this.space)this.space.muted=this.muted
    this.master?.gain.setTargetAtTime(this.level(),this.ctx!.currentTime,.04)
    window.dispatchEvent(new CustomEvent('metro-muted',{detail:this.muted}))
    return this.muted
  }
  pause(){void this.ctx?.suspend()}
}
