import * as T from 'three'
import { hall, passageCentres, pylonCentres, vestibule } from './baku'
import { stationState } from './stations'
import { isMobile } from './device'

// Short English notes for visitors, shown as a card when you walk up to
// something worth explaining. Titles keep their Azerbaijani names.
type Note = { title:string, english:string, text:string }
type Spot = Note & { x:number, z:number, y:number, radius:number }

const STATION:Note = {
  title:'Nizami Gəncəvi',
  english:'Baku Metro · Green line · opened 31 December 1976',
  text:'A deep-level pylon station with three vaults, designed by the architect Mikayil Useynov. '+
    'Its eighteen smalt mosaics by Mikayil Abdullayev illustrate the Khamsa, the "Five Poems" of the '+
    '12th-century poet Nizami Ganjavi. The station was restored in 2017. Walk up to the mosaics, the '+
    'portrait and the escalators to learn more.',
}

// The Khamsa panels, keyed by their Azerbaijani captions.
const KHAMSA_NOTES:Record<string,[string,string]> = {
  'Leylinin qəbri üstündə':['At Leyli\'s Grave',
    'From Leyli and Majnun (1188). Kept apart from his beloved, Qays — "Majnun", the one possessed by love — '+
    'wanders the desert among wild animals. When Leyli dies he comes to her grave and dies there of grief, '+
    'the animals still guarding him.'],
  'Daranın ölümü':['The Death of Darius',
    'From the Iskandar-nameh. Alexander the Great defeats the Persian king Darius, finds him mortally wounded '+
    'by his own men, and mourns him with the dying king\'s head in his lap.'],
  'Leyli və Məcnun':['Leyli and Majnun',
    'Qays and Leyli fall in love as schoolchildren. Forbidden to marry, Qays loses himself in love and becomes '+
    'Majnun. In 1908 Üzeyir Hacıbəyov turned Nizami\'s story into "Leyli and Majnun", the first opera of the '+
    'Muslim East.'],
  'Nüşabə və İsgəndər':['Nushaba and Iskandar',
    'Iskandar visits Queen Nushaba of Barda in disguise, pretending to be his own envoy. The wise queen recognises '+
    'him from a portrait she keeps and receives him with honour — wisdom outweighs power.'],
  'Məcnun və atası':['Majnun and His Father',
    'Hoping to cure his son, Majnun\'s father takes him to the Kaaba to pray to be freed from love. Instead Majnun '+
    'prays that his love for Leyli may only grow.'],
  'Yeddi alim':['The Seven Sages',
    'From the Iskandar-nameh. At Iskandar\'s court seven philosophers, among them Aristotle, Plato and Socrates, '+
    'each explain how the world began.'],
  'Fərhad və Şirin':['Farhad and Shirin',
    'From Khosrow and Shirin (1180). The sculptor Farhad falls in love with Princess Shirin and, for her, cuts a '+
    'channel through solid rock to bring milk down from the mountain pastures.'],
  'İsgəndər və çoban':['Iskandar and the Shepherd',
    'One of the moral episodes of the Iskandar-nameh: the world conqueror meets a simple shepherd whose plain '+
    'wisdom puts a king\'s ambitions in their place.'],
  'Nəqqaş Mani':['Mani the Painter',
    'The legendary painter Mani, whose art was said to be so lifelike it could deceive the eye. The panel honours '+
    'the craft of the artist — fitting for a station made by artists.'],
  'Xosrov və Şirin':['Khosrow and Shirin',
    'Riding through the forest, Prince Khosrow comes upon Shirin bathing in a spring and falls in love: the famous '+
    'opening of Nizami\'s romance of the Persian king and the Armenian princess.'],
  'Fitnə':['Fitna',
    'From the Seven Beauties (1197). The slave girl Fitna carries a calf up a staircase every day until it is a '+
    'full-grown bull, showing the king that anything can be mastered with practice.'],
  'Sultan Səncər və qarı':['Sultan Sanjar and the Old Woman',
    'From the Treasury of Mysteries. An old woman stops Sultan Sanjar and boldly reproaches him for the injustice '+
    'of his officials — Nizami\'s call for rulers to be just.'],
  'Fərhad Bisütunda':['Farhad on Mount Bisotun',
    'Farhad carves the mountain of Bisotun for Shirin. Told falsely that she has died, he throws himself from the '+
    'cliff — one of the great tragic scenes of the poem.'],
}

function spots(captions:string[]):Spot[] {
  const list:Spot[]=[]
  let n=0
  for (const s of [-1,1]) for (const z of pylonCentres) {
    const caption=captions[n++]
    const [english,text]=KHAMSA_NOTES[caption]??['','']
    list.push({x:s*(hall.half-1.2),z,y:0,radius:2.4,title:caption,english:'Mosaic · '+english,text})
  }
  list.push({x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'Nizami Gəncəvi',english:'Nizami Ganjavi (c. 1141–1209)',
    text:'The great poet of Ganja, author of the Khamsa: the Treasury of Mysteries, Khosrow and Shirin, Leyli and '+
      'Majnun, the Seven Beauties and the Iskandar-nameh. His portrait in pastel smalt closes the central hall; '+
      'people often leave flowers beneath it.'})
  list.push({x:0,z:passageCentres[5],y:0,radius:2.2,title:'Çilçıraqlar',english:'The chandeliers',
    text:'Stylised muqarnas — the honeycomb "stalactite" vaults of Islamic architecture — cast in bronze-coloured '+
      'aluminium. A band of lit cells hangs above every passage, so the light follows the rhythm of the arches.'})
  for (const s of [-1,1]) list.push({x:s*(hall.half+hall.pylon)/2,z:passageCentres[3],y:0,radius:1.4,
    title:'Şəbəkə',english:'Lattice screens',
    text:'Geometric lattices like these are a classic Azerbaijani craft: in the Palace of the Shaki Khans, şəbəkə '+
      'windows are assembled from thousands of wooden pieces without glue or nails. Here the pattern is cast in metal.'})
  for (const s of [-1,1]) list.push({x:s*(hall.edge-.6),z:s*22,y:0,radius:3,title:'NİZAMİ GƏNCƏVİ',
    english:'The track wall',
    text:'Bronze letters spell the station\'s full name on the marble. The enamel plates below map the network: '+
      'red for the Red line, green for the Green line, and the dark plate marks Nizami — you are here.'})
  for (const s of [-1,1]) list.push({x:s*(hall.edge-.8),z:s*(hall.platformEnd-4),y:0,radius:3.2,
    title:'Interval saatı',english:'The platform clock',
    text:'Above each tunnel: the direction of travel, the time in Baku, and how long ago the last train left. '+
      'Trains here have five cars and open their doors on the platform side only.'})
  list.push({x:0,z:hall.hallEnd+1.5,y:0,radius:3,title:'Eskalatorlar',english:'Escalators',
    text:'Deep-level stations like Nizami are reached by long escalators in an inclined shaft. Step onto one of the '+
      'left escalators to ride up to the vestibule; the right one comes back down. Stand on the right, walk on the left.'})
  list.push({x:0,z:vestibule.z0+5,y:vestibule.y,radius:4,title:'Bakı Metropoliteni',english:'The Baku Metro',
    text:'Opened on 6 November 1967. Three lines — Red, Green and Purple — run under the city, and many of the '+
      'stations, like this one, are decorated with marble, mosaics and motifs of Azerbaijani art.'})
  list.push({x:0,z:93.5,y:vestibule.y,radius:3.5,title:'Çıxış',english:'Way out',
    text:'The vestibule opens onto Cəfər Cabbarlı Street in central Baku. To go back down, take the escalator on '+
      'the right.'})
  return list
}

const STATION_28MAY:Note = {
  title:'28 May',
  english:'Baku Metro · Red & Green lines · opened 6 November 1967',
  text:'One of Baku\'s first stations and its busiest interchange, designed by Y. Khachiev and Sh. Kuliev and '+
    'renovated in 2013–2015. Bright veined marble pylons, a continuous backlit geometric lattice ceiling, and a '+
    'dark-grey granite floor with diagonal inlays define the hall.',
}

function spots28May():Spot[] {
  const list:Spot[]=[]
  for (const s of [-1,1]) list.push({x:s*(hall.half-1.2),z:pylonCentres[4],y:0,radius:2.6,
    title:'Mərmər pilonlar',english:'Marble pylons & arches',
    text:'Warm-white veined marble pylons with stepped cornices and dark granite plinths alternate with wide arches '+
      'to keep the busy interchange spacious.'})
  list.push({x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'28 May · 1918–1920',
    english:'Azerbaijan Democratic Republic',
    text:'Originally opened in 1967 as "28 April", the station was renamed "28 May" in 1992 to honour the '+
      'proclamation of the Azerbaijan Democratic Republic on 28 May 1918.'})
  list.push({x:0,z:passageCentres[4],y:0,radius:2.5,title:'Tavan və döşəmə şəbəkəsi',
    english:'Geometric ceiling & granite floor',
    text:'A continuous backlit triangular lattice runs down both the central vault and the side platforms, '+
      'mirroring the light-grey diagonal granite grid across the dark-grey floor.'})
  for (const s of [-1,1]) list.push({x:s*(hall.edge-.6),z:s*22,y:0,radius:3,title:'28 MAY',
    english:'The track wall',
    text:'From 28 May you can transfer to Cəfər Cabbarlı station for the Green line branch to Xətai, or ride '+
      'the main line toward Nizami, Dərnəgül, İçərişəhər and Həzi Aslanov.'})
  for (const s of [-1,1]) list.push({x:s*(hall.edge-.8),z:s*(hall.platformEnd-4),y:0,radius:3.2,
    title:'İnterval saatı',english:'The platform clock',
    text:'Above each tunnel: the direction of travel (Həzi Aslanov or Dərnəgül), the time in Baku, and the '+
      'interval since the last train.'})
  list.push({x:0,z:hall.hallEnd+1.5,y:0,radius:3,title:'Çıxış və keçid',
    english:'Baku Railway Station & Cəfər Cabbarlı transfer',
    text:'The escalators lead up to the main concourse beside Baku Central Railway Station and the underground '+
      'transfer passage to Cəfər Cabbarlı.'})
  return list
}

const STATION_ELMLER:Note = {
  title:'Elmlər Akademiyası',
  english:'Baku Metro · Green line · opened 31 December 1985',
  text:'A deep-level three-vault pylon station serving the Azerbaijan National Academy of Sciences and Baku State '+
    'University. Designed by M. Huseynov and G. Rajabov with warm cream marble, golden-bronze vault ribs, and '+
    'tiered crystal chandeliers.',
}

const STATION_GANCLIK:Note = {
  title:'Gənclik',
  english:'Baku Metro · Red & Green lines · opened 6 November 1967',
  text:'A shallow-level three-span column station designed by Konstantin Senchikhin. Octagonal beige-marble '+
    'columns with flared oriental capitals uplit the bright coffered ceiling, leading to Tofiq Bahramov Stadium.',
}

function spotsElmler():Spot[] {
  return [
    {x:0,z:passageCentres[4],y:0,radius:2.8,title:'Qızılı tağlar və çilçıraqlar',english:'Vault ribs & chandeliers',
      text:'Golden-bronze ribs arch across the white plaster vault between tiered crystal chandeliers.'},
    {x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'Elmlər Akademiyası',english:'Academy of Sciences',
      text:'Named after the nearby Academy of Sciences; trains arriving here traditionally play the song "Tələbə".'},
  ]
}

function spotsGanclik():Spot[] {
  return [
    {x:5.3,z:0,y:0,radius:3.2,title:'Səkkizbucaqlı sütunlar',english:'Octagonal columns & oriental capitals',
      text:'Unlike deep pylon stations, Gənclik opens into a bright three-span hall supported by octagonal marble '+
        'columns whose flared capitals conceal the uplighting.'},
    {x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'Gənclik · 1967',english:'Youth & sports',
      text:'Opened in 1967 alongside 28 May, Gənclik celebrates youth and sport near the Republican Stadium.'},
  ]
}

const STATION_NARIMANOV:Note = {
  title:'Nəriman Nərimanov',
  english:'Baku Metro · Red & Green lines · opened 6 November 1967',
  text:'One of Baku\'s original 1967 stations. Fluted olive-gold columns with flared fan capitals rise from '+
    'circular sage-marble bases beneath a slate-grey ceiling dotted with twin rows of warm downlights.',
}

const STATION_ULDUZ:Note = {
  title:'Ulduz',
  english:'Baku Metro · Red & Green lines · opened 5 May 1970',
  text:'Designed by architect Ənvər Qasımzadə. Thirty-two marble columns line the shallow hall under '+
    'sawtooth geometric ceiling lights echoing the station\'s name — "Star".',
}

const STATION_INSHAATCHILAR:Note = {
  title:'İnşaatçılar',
  english:'Baku Metro · Green line · opened 31 December 1985',
  text:'A shallow column station defined by cream marble pillars tapering wider toward the ceiling, warm '+
    'bronze octagonal pendant chandeliers, and a grey-blue granite floor with stepped cream inlays.',
}

function spotsNarimanov():Spot[] {
  return [
    {x:4.65,z:0,y:0,radius:3.2,title:'Nəriman Nərimanov · 1967',english:'Fluted olive-gold columns',
      text:'The distinctive fluted columns and golden cornice lead from Gənclik toward Ulduz and Bakmil depot.'},
  ]
}

function spotsUlduz():Spot[] {
  return [
    {x:0,z:0,y:0,radius:3.5,title:'Ulduz · 1970',english:'Star-motif lighting',
      text:'Geometric sawtooth light strips run the full length of the 32-column hall.'},
  ]
}

function spotsInshaatchilar():Spot[] {
  return [
    {x:4.65,z:0,y:0,radius:3.2,title:'İnşaatçılar · 1985',english:'Tapered marble columns',
      text:'Cream marble pillars flare upward into transverse beams between warm bronze chandeliers.'},
  ]
}

const STATION_KOROGLU:Note = {
  title:'Koroğlu',
  english:'Baku Metro · Red & Green lines · opened 6 November 1972',
  text:'Originally opened as Məşədi Əzizbəyov and thoroughly reconstructed in 2011. Split columns combine '+
    'veined grey marble lower shafts with sleek black metallic uppers beneath a slatted ceiling with '+
    'recessed 2×2 square LED panels.',
}

const STATION_QARAQARAYEV:Note = {
  title:'Qara Qarayev',
  english:'Baku Metro · Red & Green lines · opened 6 November 1972',
  text:'Named after composer Qara Qarayev. Thirty-two pairs of slender luminous marble columns support a '+
    'ribbed ceiling glowing through traditional Azerbaijani şəbəkə lattice screens above Karelian granite floors.',
}

const STATION_NEFTCHILAR:Note = {
  title:'Neftçilər',
  english:'Baku Metro · Red & Green lines · opened 6 November 1972',
  text:'A tribute to Caspian oil workers. Silver corrugated metallic columns line the hall between colourful '+
    'smalt mosaic panels inspired by Arif Ağamalov\'s offshore derrick and sea compositions.',
}

const STATION_XALQLAR:Note = {
  title:'Xalqlar dostluğu',
  english:'Baku Metro · Red & Green lines · opened 28 April 1989',
  text:'Cylindrical cream-beige marble columns rise into bold flared golden-bronze capitals supporting '+
    'large circular white ceiling discs. Track walls feature carved botanical floral reliefs.',
}

const STATION_AHMADLI:Note = {
  title:'Əhmədli',
  english:'Baku Metro · Red & Green lines · opened 28 April 1989',
  text:'Designed by L. Kochubey and L. Avramenko. Rectangular columns clad in white marble and brown granite '+
    'stand over a grey granite floor inlaid with hexagonal white marble borders.',
}

const STATION_HAZIASLANOV:Note = {
  title:'Həzi Aslanov',
  english:'Baku Metro · Red & Green lines · opened 10 December 2002',
  text:'The first station opened in independent Azerbaijan, designed by Rasim Əliyev and Akif Abdullayev. '+
    'Three crystalline stalactite chandeliers hang between granite columns with console-beam capitals.',
}

function spotsKoroglu():Spot[] {
  return [{x:4.65,z:0,y:0,radius:3.2,title:'Koroğlu · 2011',english:'Reconstructed interchange hub',
    text:'Grey marble and black metal columns lead up to the major transport hub on Heydər Əliyev Avenue.'}]
}

function spotsQaraQarayev():Spot[] {
  return [{x:0,z:0,y:0,radius:3.5,title:'Şəbəkə tavanı',english:'Şəbəkə luminous ceiling',
    text:'Traditional Azerbaijani latticework softens the warm ceiling lamps between paired columns.'}]
}

function spotsNeftchilar():Spot[] {
  return [{x:0,z:0,y:0,radius:3.5,title:'Neft daşları mozaikası',english:'Oil workers mosaics',
    text:'Bright smalt mosaics along the track walls celebrate the oilmen of the Caspian Sea.'}]
}

function spotsXalqlar():Spot[] {
  return [{x:4.65,z:0,y:0,radius:3.2,title:'Bürünc sütun başlıqları',english:'Bronze capitals & ceiling discs',
    text:'Golden-bronze capitals support wide circular white discs beneath the coffered hall ceiling.'}]
}

function spotsAhmadli():Spot[] {
  return [{x:4.65,z:0,y:0,radius:3.2,title:'Altıbucaqlı döşəmə',english:'Hexagonal floor inlays',
    text:'White marble border lines intersect in hexagonal motifs between white-and-brown granite columns.'}]
}

function spotsHaziAslanov():Spot[] {
  return [{x:0,z:0,y:0,radius:3.8,title:'Büllur çilçıraqlar',english:'Stalactite chandeliers',
    text:'Three grand glass-lattice chandeliers illuminate the eastern terminus of the line.'}]
}

const STATION_20YANVAR:Note = {
  title:'20 Yanvar',
  english:'Baku Metro · Green line · opened 31 December 1985',
  text:'Originally opened as 11th Red Army Square and renamed in 1992 to honour the victims of Black January 1990. '+
    'Travertine octagonal columns with stepped capitals rise toward recessed cove lighting and framed geometric ceiling medallions.',
}

const STATION_MEMARECEMI:Note = {
  title:'Memar Əcəmi',
  english:'Baku Metro · Green line · opened 31 December 1985',
  text:'Named after the renowned medieval architect Ajami Nakhchivani. Faceted grey-and-cream octagonal marble '+
    'columns rise beneath a slate-grey coffered ceiling with warm octagonal lights; transfers to the Purple line.',
}

const STATION_NASIMI:Note = {
  title:'Nəsimi',
  english:'Baku Metro · Green line · opened 9 October 2008',
  text:'Honours the great poet and thinker İmadəddin Nəsimi. Light veined marble walls and columns framed in '+
    'crisp black marble contrast warmly with polished red granite flooring.',
}

const STATION_AZADLIQ:Note = {
  title:'Azadlıq prospekti',
  english:'Baku Metro · Green line · opened 30 December 2009',
  text:'The first single-vault (column-free) station in Baku Metro history. A sweeping white concrete vault '+
    'opens unobstructed beneath bold multi-tier modern chandeliers.',
}

const STATION_DARNAGUL:Note = {
  title:'Dərnəgül',
  english:'Baku Metro · Green line · opened 29 June 2011',
  text:'The northern terminus of the Green line and Baku\'s second single-vault station. Curved suspended light canopies, '+
    'cream marble floors with geometric inlays, parabolic wall moldings, and bronze buta benches define the hall.',
}

const STATION_SAHIL:Note = {
  title:'Sahil',
  english:'Baku Metro · Red line · opened 6 November 1967',
  text:'Deep three-vault pylon station beside Baku Boulevard, reconstructed in 2017–2018. Its cerulean vault '+
    'evokes the Caspian Sea above sandy marble pylons and Rosso Levanto crimson track walls.',
}

const STATION_ICHERISHEHER:Note = {
  title:'İçərişəhər',
  english:'Baku Metro · Red line · opened 6 November 1967',
  text:'Western terminus of the Red line beside the historic Old City, completely renovated in 2008–2009. '+
    'Warm Baku ağlay limestone pylons frame ceramic panels depicting the Maiden Tower and fortress walls.',
}

const STATION_XATAI:Note = {
  title:'Şah İsmayıl Xətai',
  english:'Baku Metro · Green line · opened 22 February 1968',
  text:'The deepest station of the Baku Metro and the first one built: work began here in 1951. '+
    'Opened as Şaumyan, renamed in 1990 and rebuilt in 2014–2017 with white quilted walls, light pipes along the vault '+
    'and a bronze composition to Shah Ismail Khatai, the Safavid shah and poet.',
}

function spots20Yanvar():Spot[] {
  return [{x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'20 Yanvar · 1990',english:'Black January memorial',
    text:'Red carnation and tricolor motifs commemorate the tragedy of 20 January 1990.'}]
}
function spotsMemarEcemi():Spot[] {
  return [{x:0,z:29,y:0,radius:3.5,title:'Bənövşəyi xəttə keçid',english:'Transfer to Memar Əcəmi-2',
    text:'Connects the Green line with the modern Purple line running toward Avtovağzal and 8 Noyabr.'}]
}
function spotsNasimi():Spot[] {
  return [{x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'İmadəddin Nəsimi',english:'1369–1417',
    text:'Poet and philosopher whose verses shaped Azerbaijani literary tradition.'}]
}
function spotsAzadliq():Spot[] {
  return [{x:0,z:0,y:0,radius:4.0,title:'İlk təktağlı stansiya',english:'First single-vault hall',
    text:'Favourable limestone rock allowed engineers to build the wide column-free arch in 2009.'}]
}
function spotsDarnagul():Spot[] {
  return [{x:0,z:0,y:0,radius:4.0,title:'Buta ornamentləri',english:'Green line northern terminus',
    text:'Turquoise and gold buta motifs celebrate Azerbaijani national craftsmanship.'}]
}
function spotsSahil():Spot[] {
  return [{x:0,z:0,y:0,radius:3.8,title:'Dəniz səması və mərmər',english:'Sunrise by the Sea',
    text:'Cerulean vault, sandy pylons, carpet-pattern friezes, and Rosso Levanto red marble track walls.'}]
}
function spotsIcherisheher():Spot[] {
  return [{x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'Qız Qalası',english:'Old City (UNESCO)',
    text:'Steps from the surface glass pyramid stand the medieval walls of İçərişəhər and the Maiden Tower.'}]
}

function spotsXatai():Spot[] {
  return [{x:0,z:-hall.hallEnd+3,y:0,radius:4.5,title:'Şah İsmayıl Xətai',english:'Shah Ismail Khatai (1487–1524)',
    text:'Bronze composition by Khanlar Ahmadov: the Safavid shah and poet Khatai among figures in arched niches. Restored in polyester in 2017.'}]
}

export function visitorNotes(captions:string[]) {
  const card=document.getElementById('note')!
  const chip=document.getElementById('noteChip')!
  const closeBtn=document.getElementById('noteClose')!
  const title=card.querySelector('h2')!
  const english=card.querySelector('h3')!
  const text=card.querySelector('p')!
  let collapsed=isMobile
  const syncVisibility=(hasNote:boolean)=>{
    card.classList.toggle('on',hasNote && !collapsed)
    chip.classList.toggle('show',hasNote && collapsed)
    chip.setAttribute('aria-expanded',String(hasNote && !collapsed))
  }
  chip.addEventListener('click',e=>{
    e.stopPropagation()
    collapsed=false
    syncVisibility(!!current)
  })
  closeBtn.addEventListener('click',e=>{
    e.stopPropagation()
    collapsed=true
    syncVisibility(!!current)
  })
  const lists = {
    darnagul: spotsDarnagul(),
    azadliq: spotsAzadliq(),
    nasimi: spotsNasimi(),
    memarecemi: spotsMemarEcemi(),
    '20yanvar': spots20Yanvar(),
    inshaatchilar: spotsInshaatchilar(),
    elmler: spotsElmler(),
    nizami: spots(captions),
    '28may': spots28May(),
    ganclik: spotsGanclik(),
    narimanov: spotsNarimanov(),
    ulduz: spotsUlduz(),
    koroglu: spotsKoroglu(),
    qaraqarayev: spotsQaraQarayev(),
    neftchilar: spotsNeftchilar(),
    xalqlar: spotsXalqlar(),
    ahmadli: spotsAhmadli(),
    haziaslanov: spotsHaziAslanov(),
    sahil: spotsSahil(),
    icherisheher: spotsIcherisheher(),
    xatai: spotsXatai(),
  }
  const greetings = {
    darnagul: STATION_DARNAGUL,
    azadliq: STATION_AZADLIQ,
    nasimi: STATION_NASIMI,
    memarecemi: STATION_MEMARECEMI,
    '20yanvar': STATION_20YANVAR,
    inshaatchilar: STATION_INSHAATCHILAR,
    elmler: STATION_ELMLER,
    nizami: STATION,
    '28may': STATION_28MAY,
    ganclik: STATION_GANCLIK,
    narimanov: STATION_NARIMANOV,
    ulduz: STATION_ULDUZ,
    koroglu: STATION_KOROGLU,
    qaraqarayev: STATION_QARAQARAYEV,
    neftchilar: STATION_NEFTCHILAR,
    xalqlar: STATION_XALQLAR,
    ahmadli: STATION_AHMADLI,
    haziaslanov: STATION_HAZIASLANOV,
    sahil: STATION_SAHIL,
    icherisheher: STATION_ICHERISHEHER,
    xatai: STATION_XATAI,
  }
  let lastStation=stationState.current
  let list=lists[lastStation]
  let current:Note|null=null
  let welcome=0
  const dir=new T.Vector3()
  function show(note:Note|null){
    if(note===current)return
    current=note
    syncVisibility(!!note)
    if(!note)return
    title.textContent=note.title
    english.textContent=note.english
    text.textContent=note.text
  }
  return (dt:number,x:number,z:number,y:number,camera:T.Camera)=>{
    if(stationState.current!==lastStation){
      lastStation=stationState.current
      list=lists[lastStation]
      welcome=0
      collapsed=isMobile
      current=null
      syncVisibility(false)
    }
    // The station card greets you for the first seconds of the walk.
    welcome+=dt
    if(welcome<9){show(greetings[lastStation]);return}
    camera.getWorldDirection(dir)
    let best:Spot|null=null,score=Infinity
    for(const s of list){
      if(Math.abs(s.y-y)>3)continue
      const dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,dz)
      if(d>s.radius)continue
      // Prefer what you are looking at.
      const facing=d>.3?(dx*dir.x+dz*dir.z)/(d*Math.hypot(dir.x,dir.z)||1):1
      const cost=d/s.radius-.4*facing
      if(cost<score){score=cost;best=s}
    }
    show(best)
  }
}
