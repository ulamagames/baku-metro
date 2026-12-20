import { chromium } from 'playwright-core'
const qs=process.argv[2]
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage()
p.on('console',m=>{const t=m.text();if(/PICK|FAIL/.test(t))console.log(t)})
await p.goto('http://localhost:5326/scripts/pick.html?'+qs)
await p.waitForFunction(()=>document.title==='done',null,{timeout:300000})
await b.close()
