import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server=await createServer({server:{host:'127.0.0.1',port:5390,strictPort:true,watch:null,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  page.on('console',m=>console.log(m.text()))
  page.on('pageerror',e=>console.log('ERROR',e))
  await page.goto('http://127.0.0.1:5390/scripts/leaks.html')
  await page.waitForFunction(()=>document.title==='done',null,{timeout:600000})
}finally{
  await browser.close()
  await server.close()
}
