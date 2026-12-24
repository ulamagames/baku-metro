import { random } from './parts'
import { trains, ride } from './train'
import { driver } from './driver'
import { isShallowStation } from './stations'
import { soundSources } from './soundSources'
import { trainMotion } from './daylight'

// Spatial layers of the soundscape, all synthesised at run time (no assets):
// the reverberant stone hall, both trains heard from where they really are,
// the ride inside a car through the tunnel, doors, and the murmur of the
// people nearby. Each layer can be switched off here; ?audio=legacy turns
// them all off and restores the previous mix.
const legacy=new URLSearchParams(location.search).get('audio')==='legacy'
export const audioFlags={
  reverb:!legacy,
  limiter:!legacy,
  trains:!legacy,
  interior:!legacy,
  doors:!legacy,
  crowd:!legacy,
}

// Platform ends: beyond these the track runs in the tunnel.
const PORTAL=53
const CAR=100
// Rail joints along the tunnel and the axle positions of one car (m).
const JOINT=25
const AXLES=[0,2.1,15.4,17.5]

// Undoes the limiter's built-in make-up gain (measured in Chrome: x1.148
// on quiet input with these settings).
const LIMIT_TRIM=.871

type Listener={x:number,z:number,yaw:number}

type TrainVoice={
  rumble:GainNode, roar:GainNode, whine:GainNode, whineOsc:OscillatorNode, whineBand:BiquadFilterNode,
  tone:BiquadFilterNode, out:GainNode, panner:PannerNode,
  speed:number, prevSpeed:number, accel:number,
  open:number, closing:boolean, wasMoving:boolean,
}

// A long, bright-to-dark decaying tail with a few early reflections: the
// marble and granite of a deep station hall.
function hallImpulse(ctx:BaseAudioContext,rt60:number,seed:number){
  const sr=ctx.sampleRate, n=Math.floor(rt60*1.08*sr)
  const ir=ctx.createBuffer(2,n,sr)
  const rand=random(seed)
  const early=[.009,.014,.021,.027,.034,.046,.058,.071,.083]
  for(let c=0;c<2;c++){
    const d=ir.getChannelData(c)
    let lp=0
    for(let i=0;i<n;i++){
      const t=i/sr
      // High frequencies die away faster on stone: the cutoff falls over the tail.
      const fc=8000*Math.exp(-t*1.6)+700
      const a=1-Math.exp(-2*Math.PI*fc/sr)
      lp+=a*((rand()*2-1)-lp)
      const env=Math.exp(-6.91*t/rt60)*Math.min(1,t/.02)
      d[i]=lp*env*Math.pow((2-a)/a,.25)*.5
    }
    early.forEach((t,k)=>{
      const at=Math.floor((t+(c?.0017:0)*(k%3))*sr)
      const amp=(.9-k*.08)*(rand()<.5?-1:1)
      for(let j=0;j<4 && at+j<n;j++)d[at+j]+=amp*[.5,1,.6,.25][j]
    })
  }
  return ir
}

// A bed of many distant voices: formant-filtered buzz shaped into syllables
// and phrases, rendered once offline and looped.
async function renderBabble(seconds:number,seed:number):Promise<AudioBuffer>{
  const sr=22050
  const off=new OfflineAudioContext(2,Math.floor((seconds+1)*sr),sr)
  const rand=random(seed)
  const noise=off.createBuffer(1,sr*2,sr)
  const nd=noise.getChannelData(0)
  for(let i=0;i<nd.length;i++)nd[i]=rand()*2-1
  const bus=off.createGain(); bus.gain.value=.5
  const soft=off.createBiquadFilter(); soft.type='lowpass'; soft.frequency.value=2600; soft.Q.value=.5
  bus.connect(soft).connect(off.destination)
  const vowels=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240],[500,1500,2500],[660,1700,2400]]
  for(let v=0;v<18;v++){
    const female=rand()<.45
    const f0=female?175+rand()*60:98+rand()*40
    const scale=female?1.16:1
    const osc=off.createOscillator(); osc.type='sawtooth'
    const env=off.createGain(); env.gain.value=0
    const pan=off.createStereoPanner(); pan.pan.value=rand()*1.6-.8
    const voiceGain=off.createGain(); voiceGain.gain.value=.5+rand()*.5
    const formants=[0,1,2].map(k=>{
      const f=off.createBiquadFilter(); f.type='bandpass'; f.Q.value=[7,11,13][k]
      const g=off.createGain(); g.gain.value=[1,.55,.3][k]
      osc.connect(f).connect(g).connect(env)
      return f
    })
    const hiss=off.createBufferSource(); hiss.buffer=noise; hiss.loop=true
    const hp=off.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=3200
    const hissGain=off.createGain(); hissGain.gain.value=0
    hiss.connect(hp).connect(hissGain).connect(pan)
    env.connect(voiceGain).connect(pan).connect(bus)
    let t=rand()*1.5
    while(t<seconds+1){
      const phrase=1.2+rand()*2.6, end=Math.min(seconds+1,t+phrase)
      let k=0
      while(t<end){
        const syl=.13+rand()*.16
        const vw=vowels[Math.floor(rand()*vowels.length)]
        formants.forEach((f,j)=>f.frequency.setTargetAtTime(vw[j]*scale*(.94+rand()*.12),t,.025))
        // Pitch drifts down over a phrase, with a lift on stressed syllables.
        const lift=rand()<.25?1.12:1
        osc.frequency.setTargetAtTime(f0*lift*(1.08-.14*(k/(phrase/.2))),t,.04)
        const peak=.5+rand()*.5
        env.gain.setTargetAtTime(peak,t,.018)
        env.gain.setTargetAtTime(peak*.15,t+syl*.62,.03)
        if(rand()<.45){
          hissGain.gain.setTargetAtTime(.05+rand()*.06,t-.03,.008)
          hissGain.gain.setTargetAtTime(0,t+.01,.012)
        }
        t+=syl; k++
      }
      env.gain.setTargetAtTime(0,t,.05)
      t+=.3+rand()*1.4
    }
    osc.start(0); hiss.start(0)
  }
  const raw=await off.startRendering()
  // Fold the last second over the first so the loop has no seam.
  const X=sr, L=raw.length-X
  const out=new AudioBuffer({numberOfChannels:2,length:L,sampleRate:sr})
  let peak=1e-6
  for(let c=0;c<2;c++){
    const src=raw.getChannelData(c), dst=out.getChannelData(c)
    for(let i=0;i<L;i++){
      let s=src[i]
      if(i<X){const w=i/X;s=src[i]*Math.sin(w*Math.PI/2)+src[L+i]*Math.cos(w*Math.PI/2)}
      dst[i]=s; peak=Math.max(peak,Math.abs(s))
    }
  }
  for(let c=0;c<2;c++){const d=out.getChannelData(c);for(let i=0;i<L;i++)d[i]*=.9/peak}
  return out
}

export class AudioSpace {
  readonly input:GainNode
  // Kept for checks.
  impulse?:AudioBuffer
  babble?:AudioBuffer
  private wet?:GainNode
  private voices:TrainVoice[]=[]
  private inside?:{bus:GainNode,rumble:GainNode,roar:GainNode,whine:GainNode,whineOsc:OscillatorNode,whineBand:BiquadFilterNode,clack:GainNode}
  private travelled=0
  private lastAt=0
  private murmur?:{gain:GainNode,tone:BiquadFilterNode,pan:StereoPannerNode}
  private aboardTrain=-1
  muted=false
  // Last computed levels, for checks.
  readonly debug={crowdNear:0,crowdGain:0,wet:0,interior:0,train:[0,0],speed:[0,0],doors:0,clacks:0}

  constructor(private ctx:AudioContext,private master:GainNode,private noise:AudioBuffer){
    this.input=ctx.createGain()
    let out:AudioNode=ctx.destination
    if(audioFlags.limiter){
      // A gentle peak limiter so overlapping loud clips never clip harshly.
      const lim=ctx.createDynamicsCompressor()
      lim.threshold.value=-3; lim.knee.value=3; lim.ratio.value=20
      lim.attack.value=.003; lim.release.value=.25
      // The compressor adds its own make-up gain; take it back out so quiet
      // passages keep their level.
      const trim=ctx.createGain(); trim.gain.value=LIMIT_TRIM
      lim.connect(trim).connect(ctx.destination)
      out=lim
    }
    this.input.connect(out)
    if(audioFlags.reverb){
      const hp=ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=200
      const lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=6500
      const pre=ctx.createDelay(.1); pre.delayTime.value=.022
      const conv=ctx.createConvolver(); conv.buffer=this.impulse=hallImpulse(ctx,2.6,71)
      this.wet=ctx.createGain(); this.wet.gain.value=this.roomLevel()
      this.input.connect(hp).connect(lp).connect(pre).connect(conv).connect(this.wet).connect(out)
    }
    if(audioFlags.trains)for(let i=0;i<2;i++)this.voices.push(this.trainVoice(i))
    if(audioFlags.interior)this.buildInterior()
    if(audioFlags.crowd)void renderBabble(9,23).then(b=>this.startMurmur(b)).catch(e=>console.warn('Cannot render crowd murmur',e))
  }

  private roomLevel(){
    if(this.aboardTrain>=0)return .08
    return isShallowStation()?.38:.52
  }

  private loop(rate:number,offset:number){
    const s=this.ctx.createBufferSource()
    s.buffer=this.noise; s.loop=true; s.playbackRate.value=rate
    s.start(0,offset)
    return s
  }

  private filter(type:BiquadFilterType,f:number,q:number){
    const b=this.ctx.createBiquadFilter(); b.type=type; b.frequency.value=f; b.Q.value=q
    return b
  }

  private gain(v=0){const g=this.ctx.createGain(); g.gain.value=v; return g}

  private trainVoice(i:number):TrainVoice{
    const ctx=this.ctx
    const mix=this.gain(1)
    const rumble=this.gain(), roar=this.gain(), whine=this.gain()
    this.loop(1,i*2.1).connect(this.filter('lowpass',150,.9)).connect(rumble).connect(mix)
    const roarBand=this.filter('bandpass',620,.65)
    this.loop(.97,1.3+i).connect(roarBand).connect(roar).connect(mix)
    // Slow wander of the wheel-rail roar so it never sounds like steady hiss.
    const lfo=ctx.createOscillator(), depth=this.gain(140)
    lfo.frequency.value=.17+i*.05; lfo.connect(depth).connect(roarBand.frequency); lfo.start()
    // Traction motor whine, its pitch following the speed.
    const whineOsc=ctx.createOscillator(); whineOsc.type='sawtooth'; whineOsc.frequency.value=90
    const whineBand=this.filter('bandpass',90,5)
    whineOsc.connect(whineBand).connect(whine).connect(mix); whineOsc.start()
    const tone=this.filter('lowpass',9000,.5)
    const out=this.gain()
    const panner=new PannerNode(ctx,{panningModel:'equalpower',distanceModel:'inverse',refDistance:7,rolloffFactor:1,maxDistance:10000})
    mix.connect(tone).connect(out).connect(panner).connect(this.master)
    return {rumble,roar,whine,whineOsc,whineBand,tone,out,panner,speed:0,prevSpeed:0,accel:0,open:0,closing:false,wasMoving:false}
  }

  private buildInterior(){
    const ctx=this.ctx
    const bus=this.gain()
    const rumble=this.gain(), roar=this.gain(), whine=this.gain(), clack=this.gain(1)
    this.loop(.8,3.3).connect(this.filter('lowpass',105,1)).connect(rumble).connect(bus)
    const roarBand=this.filter('bandpass',380,.5)
    this.loop(.9,4.1).connect(roarBand).connect(roar).connect(bus)
    const lfo=ctx.createOscillator(), depth=this.gain(90)
    lfo.frequency.value=.11; lfo.connect(depth).connect(roarBand.frequency); lfo.start()
    const whineOsc=ctx.createOscillator(); whineOsc.type='sawtooth'; whineOsc.frequency.value=90
    const whineBand=this.filter('bandpass',90,5)
    whineOsc.connect(whineBand).connect(whine).connect(bus); whineOsc.start()
    clack.connect(bus)
    bus.connect(this.master)
    this.inside={bus,rumble,roar,whine,whineOsc,whineBand,clack}
  }

  private startMurmur(buffer:AudioBuffer){
    const ctx=this.ctx
    const src=ctx.createBufferSource(); src.buffer=buffer; src.loop=true
    const tone=this.filter('lowpass',1800,.5)
    const gain=this.gain()
    const pan=ctx.createStereoPanner()
    src.connect(tone).connect(gain).connect(pan).connect(this.master)
    src.start(0,Math.random()*buffer.duration)
    this.murmur={gain,tone,pan}
    this.babble=buffer
  }

  // Short noise burst, shaped by a filter, through a given node.
  private burst(bus:AudioNode,type:BiquadFilterType,f:number,q:number,vol:number,attack:number,length:number,lag=0){
    const ctx=this.ctx, t=ctx.currentTime+lag
    const s=ctx.createBufferSource(); s.buffer=this.noise
    const filt=this.filter(type,f,q)
    const g=ctx.createGain()
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(vol,t+attack)
    g.gain.setTargetAtTime(0,t+attack,length/4)
    s.connect(filt).connect(g).connect(bus)
    s.start(t,Math.random()*4,attack+length+.05)
  }

  // A one-shot placed at a point in the world, relative to the listener.
  private spot(L:Listener,x:number,z:number){
    const p=new PannerNode(this.ctx,{panningModel:'equalpower',distanceModel:'inverse',refDistance:4,rolloffFactor:1})
    const [r,f]=this.relative(L,x,z)
    p.positionX.value=r; p.positionZ.value=-f
    p.connect(this.master)
    setTimeout(()=>p.disconnect(),4000)
    return p
  }

  private relative(L:Listener,x:number,z:number):[number,number]{
    const dx=x-L.x, dz=z-L.z
    return [dx*Math.cos(L.yaw)-dz*Math.sin(L.yaw), -dx*Math.sin(L.yaw)-dz*Math.cos(L.yaw)]
  }

  private chime(bus:AudioNode){
    const ctx=this.ctx, now=ctx.currentTime
    // Two soft bell tones as the doors begin to close.
    ;[[659.25,0],[523.25,.42]].forEach(([f,dt])=>{
      for(const [m,v] of [[1,.16],[2.76,.035],[5.4,.012]]){
        const o=ctx.createOscillator(), g=ctx.createGain()
        o.frequency.value=f*m
        const t=now+dt
        g.gain.setValueAtTime(0,t)
        g.gain.linearRampToValueAtTime(v,t+.008)
        g.gain.setTargetAtTime(0,t+.01,m>1?.12:.32)
        o.connect(g).connect(bus); o.start(t); o.stop(t+1.8)
      }
    })
  }

  private doorEvents(i:number,v:TrainVoice,L:Listener,present:boolean){
    const s=trains[i]
    const open=present?s.open:0
    // A jump (station switch, train re-entering the timetable) is no movement.
    if(!audioFlags.doors || this.muted || !present || Math.abs(open-v.open)>.5){v.open=open;v.closing=false;return}
    const near=s.doors.length?s.doors.reduce((a,b)=>Math.abs(b-L.z)<Math.abs(a-L.z)?b:a):s.front
    const doorX=s.x+(s.x<0?1.45:-1.45)
    if(v.open<=.02 && open>.02){
      // Doors open: a pneumatic sigh and the leaves sliding back.
      const p=this.spot(L,doorX,near)
      this.burst(p,'highpass',2400,.7,.16,.03,.55)
      this.burst(p,'bandpass',700,1.2,.09,.05,.5,.05)
      v.closing=false; this.debug.doors++
    }
    if(v.open>=.97 && open<.97 && !v.closing){
      v.closing=true
      const p=this.spot(L,doorX,near)
      this.chime(p)
      this.burst(p,'highpass',2600,.7,.13,.03,.45,.9)
      this.debug.doors++
    }
    if(v.closing && v.open>.02 && open<=.02){
      // The leaves meet: a dull rubber thump.
      const p=this.spot(L,doorX,near)
      this.burst(p,'lowpass',180,2,.55,.004,.16)
      this.burst(p,'bandpass',1100,3,.06,.003,.06)
      v.closing=false; this.debug.doors++
    }
    v.open=open
  }

  update(L:Listener){
    const ctx=this.ctx, now=ctx.currentTime
    const dt=Math.min(.25,Math.max(0,now-this.lastAt)); this.lastAt=now
    const cabView=driver.active && driver.cameraMode===0
    const insideOf=driver.active?(cabView?driver.track:-1):ride.aboard
    if(insideOf!==this.aboardTrain){this.aboardTrain=insideOf; this.travelled=0}
    this.wet?.gain.setTargetAtTime(this.roomLevel(),now,.6)
    this.debug.wet=this.roomLevel()
    this.voices.forEach((v,i)=>{
      const s=trains[i]
      const present=Math.abs(s.front)<1000
      const driven=driver.active && driver.track===i
      // Real speed from the timetable. Out of sight (timetable gap while you
      // ride through the tunnel) the last value holds; fast-forwarded
      // stretches are capped at line speed.
      if(dt>0){
        const motion=Math.abs(i?trainMotion.speedB.value:trainMotion.speedA.value)
        const raw=driven?driver.speed:present?Math.min(22,motion):insideOf===i?v.speed:0
        v.prevSpeed=v.speed
        v.speed+=(raw-v.speed)*Math.min(1,dt*6)
        v.accel+=((v.speed-v.prevSpeed)/dt-v.accel)*Math.min(1,dt*3)
      }
      this.debug.speed[i]=v.speed
      this.doorEvents(i,v,L,present)
      const sf=Math.min(1,v.speed/18)
      // Pneumatic brake release once the train has come to rest.
      if(v.wasMoving && v.speed<.25 && present && !this.muted && insideOf!==i){
        const p=this.spot(L,s.x,s.front-s.dir*CAR/2)
        this.burst(p,'highpass',1800,.6,.12,.05,1.1)
      }
      v.wasMoving=v.speed>3?true:v.speed<.25?false:v.wasMoving
      const whineHz=70+v.speed*38
      const work=Math.min(1,Math.abs(v.accel)/.6)
      v.whineOsc.frequency.setTargetAtTime(whineHz,now,.08)
      v.whineBand.frequency.setTargetAtTime(whineHz,now,.08)
      if(insideOf===i || !present){
        v.out.gain.setTargetAtTime(0,now,.25)
        this.debug.train[i]=0
        return
      }
      // Nearest point of the train; a train in the tunnel is heard through the
      // tunnel mouth, darker and quieter the further in it is.
      const tail=s.front-s.dir*CAR
      const z0=Math.min(tail,s.front), z1=Math.max(tail,s.front)
      let cz=Math.min(z1,Math.max(z0,L.z)), deep=0
      if(Math.abs(L.z)<PORTAL && Math.abs(cz)>PORTAL){deep=Math.abs(cz)-PORTAL; cz=Math.sign(cz)*PORTAL}
      const muffle=1/(1+deep/30)
      v.tone.frequency.setTargetAtTime(250+8500*muffle*muffle,now,.1)
      v.rumble.gain.setTargetAtTime(.05+.95*sf,now,.12)
      v.roar.gain.setTargetAtTime(.8*sf**1.3,now,.12)
      v.whine.gain.setTargetAtTime(.05*Math.min(1,sf*4)*(.35+.65*work),now,.15)
      const level=muffle*.9
      v.out.gain.setTargetAtTime(level,now,.1)
      this.debug.train[i]=level*(.05+.95*sf)
      const [r,f]=this.relative(L,s.x,cz)
      v.panner.positionX.setTargetAtTime(r,now,.04)
      v.panner.positionZ.setTargetAtTime(-f,now,.04)
    })
    this.updateInterior(insideOf,dt,now)
    this.updateCrowd(L,insideOf,now)
  }

  private updateInterior(k:number,dt:number,now:number){
    const I=this.inside
    if(!I)return
    const v=k>=0?this.voices[k]:undefined
    if(!v){
      I.bus.gain.setTargetAtTime(0,now,.3)
      this.debug.interior=0
      return
    }
    const s=trains[k]
    const sp=v.speed, sf=Math.min(1,sp/18)
    const centre=s.front-s.dir*CAR/2
    const tunnel=Math.abs(s.front)>=1000 || Math.abs(centre)>PORTAL+10
    I.bus.gain.setTargetAtTime(1,now,.3)
    I.rumble.gain.setTargetAtTime(.25+1.6*sf,now,.15)
    I.roar.gain.setTargetAtTime((tunnel?1.3:.55)*sf**1.2,now,.25)
    const whineHz=70+sp*38, work=Math.min(1,Math.abs(v.accel)/.6)
    I.whineOsc.frequency.setTargetAtTime(whineHz,now,.08)
    I.whineBand.frequency.setTargetAtTime(whineHz,now,.08)
    I.whine.gain.setTargetAtTime(.06*Math.min(1,sf*4)*(.3+.7*work),now,.15)
    this.debug.interior=.25+1.6*sf
    // Wheels over the rail joints under this car: ta-dam ... ta-dam.
    if(sp>1.5 && !this.muted){
      this.travelled+=sp*dt
      while(this.travelled>=JOINT){
        this.travelled-=JOINT
        for(const a of AXLES){
          const lag=a/sp
          if(lag>2)continue
          const loud=(a<10?1:.7)*(.35+.65*sf)*(tunnel?1.15:.9)
          this.burst(I.clack,'lowpass',240,4,.55*loud,.003,.12,lag)
          this.burst(I.clack,'bandpass',1500,3,.07*loud,.002,.05,lag+.003)
        }
        this.debug.clacks++
      }
    }
  }

  private updateCrowd(L:Listener,insideOf:number,now:number){
    const M=this.murmur
    if(!M)return
    let n=0, near=0, rx=0
    for(const a of soundSources.crowd){
      if(a.mode==='pool')continue
      // People inside the cars are heard only from inside the same train.
      if(a.mode==='aboard' && a.train!==insideOf)continue
      const d=Math.hypot(a.x-L.x,a.z-L.z)
      if(d>20)continue
      n++; near+=1-d/20
      rx+=this.relative(L,a.x,a.z)[0]/Math.max(d,1)
    }
    const c=Math.min(n,60)
    const closeness=n?near/n:0
    const g=c?.035*Math.sqrt(c)*(.55+.45*closeness):0
    M.gain.gain.setTargetAtTime(g,now,.9)
    M.tone.frequency.setTargetAtTime(900+2200*closeness,now,.9)
    M.pan.pan.setTargetAtTime(n?Math.max(-.5,Math.min(.5,.5*rx/n)):0,now,.9)
    this.debug.crowdNear=n; this.debug.crowdGain=g
  }
}
