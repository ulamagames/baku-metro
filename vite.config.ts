import { defineConfig } from 'vite'
import { seoFiles } from './seo.config'

// Keep the renderer cacheable independently from the station model.
export default defineConfig({
  base: './',
  plugins:[seoFiles()],
  worker:{format:'es'},
  // The live API (players online, stars) runs on the production server.
  server:{proxy:{'/api':{target:'https://metro.ulamagames.org',changeOrigin:true},'/ws':{target:'ws://127.0.0.1:8977',ws:true}}},
  build:{
    rolldownOptions:{
      output:{
        codeSplitting:{
          groups:[
            {name:'vrm',test:/@pixiv\/three-vrm/},
            {name:'three-core',test:/three\.core\.js$/,priority:3},
            {name:'three-tsl',test:/three\.tsl\.js$/,priority:2},
            {name:'three-renderer',test:/three\.(?:webgpu|module)\.js$/,priority:1}
          ]
        }
      }
    }
  }
})
