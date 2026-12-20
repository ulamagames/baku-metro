import * as T from 'three'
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
