import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const ids=process.argv.slice(2)
const server=await createServer({server:{host:'127.0.0.1',port:5391,strictPort:true,watch:null,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const id of ids){
    const page=await browser.newPage()
    page.on('console',m=>{const t=m.text();if(/GAPS|  at |FAIL/.test(t))console.log(t)})
    page.on('pageerror',e=>console.log('ERROR',id,String(e).slice(0,200)))
    await page.goto('http://127.0.0.1:5391/scripts/gaps.html?station='+id)
    await page.waitForFunction(()=>document.title==='done',null,{timeout:600000}).catch(()=>console.log('TIMEOUT',id))
    await page.close()
  }
}finally{await browser.close();await server.close()}
