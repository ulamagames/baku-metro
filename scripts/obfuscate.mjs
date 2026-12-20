// Obfuscate the app's own bundle after `vite build`. Library chunks (three.js,
// MediaPipe, VRM) are left alone: they are public and would only get slower.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import JavaScriptObfuscator from 'javascript-obfuscator'

const dir=(process.argv[2]||'dist')+'/assets/'
for (const name of await readdir(dir)) {
  if (!/^(index|avatar)-.*\.js$/.test(name)) continue
  const code=await readFile(dir+name,'utf8')
  const out=JavaScriptObfuscator.obfuscate(code,{
    compact:true,
    identifierNamesGenerator:'hexadecimal',
    renameGlobals:false,
    stringArray:true,
    stringArrayEncoding:['base64'],
    stringArrayThreshold:.75,
    rotateStringArray:true,
    controlFlowFlattening:false,
    deadCodeInjection:false,
    selfDefending:false,
    sourceMap:false,
  })
  await writeFile(dir+name,out.getObfuscatedCode())
  console.log('obfuscated',name,code.length,'→',out.getObfuscatedCode().length)
}
