export type StationId =
  | 'inshaatchilar'
  | 'elmler'
  | 'nizami'
  | '28may'
  | 'ganclik'
  | 'narimanov'
  | 'ulduz'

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
  inshaatchilar: {
    id: 'inshaatchilar',
    name: 'İnşaatçılar',
    fullName: 'İnşaatçılar',
    english: 'Inshaatchilar (Builders)',
    line: 'Green line',
    opened: '31 December 1985',
    shallow: true,
    routes: [
      { terminus: 'HƏZİ ASLANOV', nextStation: 'elmler', nextName: 'Elmlər Akademiyası' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'inshaatchilar', nextName: 'İnşaatçılar' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: 'nizami', nextName: 'Nizami' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'inshaatchilar', nextName: 'İnşaatçılar' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: '28may', nextName: '28 May' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'elmler', nextName: 'Elmlər Akademiyası' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: 'ganclik', nextName: 'Gənclik' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'nizami', nextName: 'Nizami' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: 'narimanov', nextName: 'Nəriman Nərimanov' },
      { terminus: 'DƏRNƏGÜL', nextStation: '28may', nextName: '28 May' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: 'ulduz', nextName: 'Ulduz' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'ganclik', nextName: 'Gənclik' },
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
      { terminus: 'HƏZİ ASLANOV', nextStation: 'ulduz', nextName: 'Ulduz' },
      { terminus: 'DƏRNƏGÜL', nextStation: 'narimanov', nextName: 'Nəriman Nərimanov' },
    ],
  },
}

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
