export type StationId =
  | 'darnagul'
  | 'azadliq'
  | 'nasimi'
  | 'memarecemi'
  | '20yanvar'
  | 'inshaatchilar'
  | 'elmler'
  | 'nizami'
  | '28may'
  | 'ganclik'
  | 'narimanov'
  | 'ulduz'
  | 'koroglu'
  | 'qaraqarayev'
  | 'neftchilar'
  | 'xalqlar'
  | 'ahmadli'
  | 'haziaslanov'
  | 'sahil'
  | 'icherisheher'
  | 'xatai'

export type TrackRoute = {
  terminus: string
  nextStation: StationId
  nextName: string
}

export type StationMeta = {
  id: StationId
  name: string
  fullName: string
  english: string
  line: string
  opened: string
  shallow?: boolean
  // Keyed by train index: 0 = left track (x = -10.75, +z), 1 = right track (x = +10.75, -z).
  routes: [TrackRoute, TrackRoute]
}

export const STATIONS: Record<StationId, StationMeta> = {
  darnagul: {
    id: 'darnagul',
    name: 'Dərnəgül',
    fullName: 'Dərnəgül',
    english: 'Darnagul',
    line: 'Green line',
    opened: '29 June 2011',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'azadliq', nextName: 'Azadlıq prospekti' },
      { terminus: 'Dərnəgül', nextStation: 'darnagul', nextName: 'Dərnəgül' },
    ],
  },
  azadliq: {
    id: 'azadliq',
    name: 'Azadlıq pr.',
    fullName: 'Azadlıq prospekti',
    english: 'Azadlig Avenue',
    line: 'Green line',
    opened: '30 December 2009',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'nasimi', nextName: 'Nəsimi' },
      { terminus: 'Dərnəgül', nextStation: 'darnagul', nextName: 'Dərnəgül' },
    ],
  },
  nasimi: {
    id: 'nasimi',
    name: 'Nəsimi',
    fullName: 'Nəsimi',
    english: 'Nasimi',
    line: 'Green line',
    opened: '9 October 2008',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'memarecemi', nextName: 'Memar Əcəmi' },
      { terminus: 'Dərnəgül', nextStation: 'azadliq', nextName: 'Azadlıq prospekti' },
    ],
  },
  memarecemi: {
    id: 'memarecemi',
    name: 'Memar Əcəmi',
    fullName: 'Memar Əcəmi',
    english: 'Memar Ajami',
    line: 'Green line',
    opened: '31 December 1985',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: '20yanvar', nextName: '20 Yanvar' },
      { terminus: 'Dərnəgül', nextStation: 'nasimi', nextName: 'Nəsimi' },
    ],
  },
  '20yanvar': {
    id: '20yanvar',
    name: '20 Yanvar',
    fullName: '20 Yanvar',
    english: '20 January',
    line: 'Green line',
    opened: '31 December 1985',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'inshaatchilar', nextName: 'İnşaatçılar' },
      { terminus: 'Dərnəgül', nextStation: 'memarecemi', nextName: 'Memar Əcəmi' },
    ],
  },
  inshaatchilar: {
    id: 'inshaatchilar',
    name: 'İnşaatçılar',
    fullName: 'İnşaatçılar',
    english: 'Inshaatchilar (Builders)',
    line: 'Green line',
    opened: '31 December 1985',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'elmler', nextName: 'Elmlər Akademiyası' },
      { terminus: 'Dərnəgül', nextStation: '20yanvar', nextName: '20 Yanvar' },
    ],
  },
  elmler: {
    id: 'elmler',
    name: 'Elmlər Akademiyası',
    fullName: 'Elmlər Akademiyası',
    english: 'Academy of Sciences',
    line: 'Green line',
    opened: '31 December 1985',
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'nizami', nextName: 'Nizami Gəncəvi' },
      { terminus: 'Dərnəgül', nextStation: 'inshaatchilar', nextName: 'İnşaatçılar' },
    ],
  },
  nizami: {
    id: 'nizami',
    name: 'Nizami',
    fullName: 'Nizami Gəncəvi',
    english: 'Nizami Ganjavi',
    line: 'Green line',
    opened: '31 December 1976',
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: '28may', nextName: '28 May' },
      { terminus: 'Dərnəgül', nextStation: 'elmler', nextName: 'Elmlər Akademiyası' },
    ],
  },
  '28may': {
    id: '28may',
    name: '28 May',
    fullName: '28 May',
    english: '28 May (Independence Day)',
    line: 'Red & Green lines',
    opened: '6 November 1967',
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'ganclik', nextName: 'Gənclik' },
      { terminus: 'Dərnəgül', nextStation: 'nizami', nextName: 'Nizami Gəncəvi' },
    ],
  },
  ganclik: {
    id: 'ganclik',
    name: 'Gənclik',
    fullName: 'Gənclik',
    english: 'Ganjlik (Youth)',
    line: 'Red & Green lines',
    opened: '6 November 1967',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'narimanov', nextName: 'Nəriman Nərimanov' },
      { terminus: 'Dərnəgül', nextStation: '28may', nextName: '28 May' },
    ],
  },
  narimanov: {
    id: 'narimanov',
    name: 'N. Nərimanov',
    fullName: 'Nəriman Nərimanov',
    english: 'Nariman Narimanov',
    line: 'Red & Green lines',
    opened: '6 November 1967',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'ulduz', nextName: 'Ulduz' },
      { terminus: 'Dərnəgül', nextStation: 'ganclik', nextName: 'Gənclik' },
    ],
  },
  ulduz: {
    id: 'ulduz',
    name: 'Ulduz',
    fullName: 'Ulduz',
    english: 'Ulduz (Star)',
    line: 'Red & Green lines',
    opened: '5 May 1970',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'koroglu', nextName: 'Koroğlu' },
      { terminus: 'Dərnəgül', nextStation: 'narimanov', nextName: 'Nəriman Nərimanov' },
    ],
  },
  koroglu: {
    id: 'koroglu',
    name: 'Koroğlu',
    fullName: 'Koroğlu',
    english: 'Koroglu',
    line: 'Red & Green lines',
    opened: '6 November 1972',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'qaraqarayev', nextName: 'Qara Qarayev' },
      { terminus: 'Dərnəgül', nextStation: 'ulduz', nextName: 'Ulduz' },
    ],
  },
  qaraqarayev: {
    id: 'qaraqarayev',
    name: 'Qara Qarayev',
    fullName: 'Qara Qarayev',
    english: 'Gara Garayev',
    line: 'Red & Green lines',
    opened: '6 November 1972',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'neftchilar', nextName: 'Neftçilər' },
      { terminus: 'Dərnəgül', nextStation: 'koroglu', nextName: 'Koroğlu' },
    ],
  },
  neftchilar: {
    id: 'neftchilar',
    name: 'Neftçilər',
    fullName: 'Neftçilər',
    english: 'Neftchilar (Oil Workers)',
    line: 'Red & Green lines',
    opened: '6 November 1972',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'xalqlar', nextName: 'Xalqlar dostluğu' },
      { terminus: 'Dərnəgül', nextStation: 'qaraqarayev', nextName: 'Qara Qarayev' },
    ],
  },
  xalqlar: {
    id: 'xalqlar',
    name: 'Xalqlar dostluğu',
    fullName: 'Xalqlar dostluğu',
    english: 'Friendship of Peoples',
    line: 'Red & Green lines',
    opened: '28 April 1989',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'ahmadli', nextName: 'Əhmədli' },
      { terminus: 'Dərnəgül', nextStation: 'neftchilar', nextName: 'Neftçilər' },
    ],
  },
  ahmadli: {
    id: 'ahmadli',
    name: 'Əhmədli',
    fullName: 'Əhmədli',
    english: 'Ahmadli',
    line: 'Red & Green lines',
    opened: '28 April 1989',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'haziaslanov', nextName: 'Həzi Aslanov' },
      { terminus: 'Dərnəgül', nextStation: 'xalqlar', nextName: 'Xalqlar dostluğu' },
    ],
  },
  haziaslanov: {
    id: 'haziaslanov',
    name: 'Həzi Aslanov',
    fullName: 'Həzi Aslanov',
    english: 'Hazi Aslanov',
    line: 'Red & Green lines',
    opened: '10 December 2002',
    shallow: true,
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'haziaslanov', nextName: 'Həzi Aslanov' },
      { terminus: 'Dərnəgül', nextStation: 'ahmadli', nextName: 'Əhmədli' },
    ],
  },
  sahil: {
    id: 'sahil',
    name: 'Sahil',
    fullName: 'Sahil',
    english: 'Sahil (Coast)',
    line: 'Red line',
    opened: '6 November 1967',
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: '28may', nextName: '28 May' },
      { terminus: 'İçərişəhər', nextStation: 'icherisheher', nextName: 'İçərişəhər' },
    ],
  },
  icherisheher: {
    id: 'icherisheher',
    name: 'İçərişəhər',
    fullName: 'İçərişəhər',
    english: 'Icherisheher (Old City)',
    line: 'Red line',
    opened: '6 November 1967',
    routes: [
      { terminus: 'Həzi Aslanov', nextStation: 'sahil', nextName: 'Sahil' },
      { terminus: 'İçərişəhər', nextStation: 'icherisheher', nextName: 'İçərişəhər' },
    ],
  },
  xatai: {
    id: 'xatai',
    name: 'Xətai',
    fullName: 'Xətai',
    english: 'Khatai',
    line: 'Green line',
    opened: '22 February 1968',
    routes: [
      { terminus: 'Cəfər Cabbarlı', nextStation: '28may', nextName: 'Cəfər Cabbarlı' },
      { terminus: 'Xətai', nextStation: 'xatai', nextName: 'Xətai' },
    ],
  },
}

// 28 May, westbound: the trains alternate between the two lines that meet
// here: one to Dərnəgül by Nizami, the next to İçərişəhər by Sahil (in the cab
// the driver sets the route). The other stations keep their one route a track.
export const branch28 = { toSahil: false }
const toDarnagul: TrackRoute = { terminus: 'Dərnəgül', nextStation: 'nizami', nextName: 'Nizami Gəncəvi' }
const toIcherisheher: TrackRoute = { terminus: 'İçərişəhər', nextStation: 'sahil', nextName: 'Sahil' }
Object.defineProperty(STATIONS['28may'].routes, 1, { get: () => branch28.toSahil ? toIcherisheher : toDarnagul, enumerable: true })

const param = new URLSearchParams(location.search).get('station')
const initial: StationId =
  param && param in STATIONS ? (param as StationId) : 'nizami'

export const stationState = {
  current: initial as StationId,
  pending: null as StationId | null,
}

export function currentStation(): StationMeta {
  return STATIONS[stationState.current]
}

export function isShallowStation(id: StationId = stationState.current): boolean {
  return !!STATIONS[id].shallow
}
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __lines: { STATIONS, branch28, stationState } })
