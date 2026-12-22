import { chromium } from 'playwright-core'
// Rush-hour crowd check: counts people closer than 0.5 m (same level) in the
// station and standing in the trains. Run with vite on 5450:
//   node tools/tests/crowd-overlap.mjs koroglu
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width:960,height:540}})
await p.goto(`http://127.0.0.1:5450/?station=${process.argv[2]||'koroglu'}&notitle&debug&clock=08:30`); await p.locator('body.ready').waitFor({timeout:240000})
await p.evaluate(()=>document.body.classList.add('station-locked')); await p.keyboard.press('KeyS')
let worst={station:0,train:0}, samples=0
for(let i=0;i<30;i++){await p.waitForTimeout(2000)
  const r=await p.evaluate(()=>{
    const A=window.__crowd.filter(a=>a.mode!=='pool'&&a.mode!=='ascend'&&a.mode!=='descend')
    let st=0,tr=0; const ex=[]
    for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){const a=A[i],b=A[j]
      if(Math.abs(a.y-b.y)>.3)continue
      const d=Math.hypot(a.x-b.x,a.z-b.z); if(d>=.5)continue
      if(a.mode==='aboard'&&b.mode==='aboard'){if(!(a.sit&&b.sit))tr++} else {st++; if(ex.length<3)ex.push([a.mode,a.goal,b.mode,b.goal,d.toFixed(2)].join('/'))}}
    return {st,tr,n:A.length,ex}})
  worst.station=Math.max(worst.station,r.st); worst.train=Math.max(worst.train,r.tr); samples++
  if(i%5==0)console.log(i*2+'s people',r.n,'close pairs: station',r.st,'train',r.tr,r.ex.join(' ; '))}
console.log('WORST',JSON.stringify(worst))
await b.close()
