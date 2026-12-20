import * as T from 'three'
import { buildCanopy, opposite } from './canopy'
import { buildDeck } from './deck'
import { buildStation } from './station'
import { buildRails } from './rails'
import { buildCity } from './city'
import { batchScene } from './batch'
import { afterCity } from './afterCity'
import { afterStation } from './afterStation'
import { afterRails } from './afterRails'
import { damageRoof } from './roofDecay'
import { reclaim } from './overgrowth'
import { yieldPage } from './startup'
import { buildBaku, clearStationLabelCaches, mountCctv } from './baku'
import { build28May } from './station28May'
import { buildElmler } from './stationElmler'
import { buildGanclik } from './stationGanclik'
import { buildNarimanov } from './stationNarimanov'
import { buildUlduz } from './stationUlduz'
import { buildInshaatchilar } from './stationInshaatchilar'
import { buildKoroglu } from './stationKoroglu'
import { buildQaraQarayev } from './stationQaraQarayev'
import { buildNeftchilar } from './stationNeftchilar'
import { buildXalqlar } from './stationXalqlar'
import { buildAhmadli } from './stationAhmadli'
import { buildHaziAslanov } from './stationHaziAslanov'
import { build20Yanvar } from './station20Yanvar'
import { buildMemarAcami } from './stationMemarAcami'
import { buildNasimi } from './stationNasimi'
import { buildAzadliq } from './stationAzadliq'
import { buildDarnagul } from './stationDarnagul'
import { buildXatai } from './stationXatai'
import { buildSahil } from './stationSahil'
import { buildIcherisheher } from './stationIcherisheher'
import { clearStationObstacles } from './parts'
import { stationState, type StationId } from './stations'

export async function buildStationModel(id:StationId=stationState.current) {
  clearStationObstacles()
  clearStationLabelCaches()
  const raw=new T.Group()
  await yieldPage()
  if(id==='28may') await build28May(raw)
  else if(id==='elmler') await buildElmler(raw)
  else if(id==='ganclik') await buildGanclik(raw)
  else if(id==='narimanov') await buildNarimanov(raw)
  else if(id==='ulduz') await buildUlduz(raw)
  else if(id==='inshaatchilar') await buildInshaatchilar(raw)
  else if(id==='koroglu') await buildKoroglu(raw)
  else if(id==='qaraqarayev') await buildQaraQarayev(raw)
  else if(id==='neftchilar') await buildNeftchilar(raw)
  else if(id==='xalqlar') await buildXalqlar(raw)
  else if(id==='ahmadli') await buildAhmadli(raw)
  else if(id==='haziaslanov') await buildHaziAslanov(raw)
  else if(id==='20yanvar') await build20Yanvar(raw)
  else if(id==='memarecemi') await buildMemarAcami(raw)
  else if(id==='nasimi') await buildNasimi(raw)
  else if(id==='azadliq') await buildAzadliq(raw)
  else if(id==='darnagul') await buildDarnagul(raw)
  else if(id==='sahil') await buildSahil(raw)
  else if(id==='icherisheher') await buildIcherisheher(raw)
  else if(id==='xatai') await buildXatai(raw)
  else await buildBaku(raw)
  mountCctv(raw)
  return raw
}

export async function buildModel() {
  return buildStationModel(stationState.current)
}

// The original Kōenji platform, kept for reference.
export async function buildKoenji() {
  const raw=new T.Group()
  const local=opposite(raw)
  await yieldPage()
  buildDeck(raw)
  buildCanopy(raw)
  await yieldPage()
  buildRails(raw)
  await yieldPage()
  await buildCity(raw)
  await buildStation(raw,local)
  return raw
}

// Freeze the present geometry first. The ruined version can then break and
// reposition whole assemblies while retaining exactly the same walking space.
export async function futureModel(raw:T.Group) {
  damageRoof(raw)
  afterStation(raw)
  await yieldPage()
  afterRails(raw)
  await yieldPage()
  afterCity(raw)
  await yieldPage()
  await reclaim(raw)
  await yieldPage()
  const materials=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>()
  raw.traverse(o=>{
    if(!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return
    const source=o.material
    if(!materials.has(source)) {
      const m=source.clone()
      if(!m.userData.organic) {
        if(source.emissiveIntensity>1.8 && source.emissiveMap) m.color.multiplyScalar(.038)
        if(source.emissiveIntensity>1 && !source.map) m.color.setHex(0x8e8b79)
        m.emissiveIntensity=0
        m.emissiveMap=null
      }
      materials.set(source,m)
    }
    o.material=materials.get(source)!
  })
  return batchScene(raw)
}
