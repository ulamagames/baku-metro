import { STATIONS, type StationId } from './stations'

const STORAGE_KEY = 'bakuMetro.passport.v1'

export const HISTORY: Record<StationId, string> = {
  darnagul: 'Northern terminus of the Green Line and the second single-vault (column-free) station on the Baku Metro.',
  azadliq: 'First single-vault (column-free) station on the Baku Metro; solid limestone allowed for a wide arched hall.',
  nasimi: 'Named after the renowned Azerbaijani poet and thinker İmadəddin Nəsimi.',
  memarecemi: 'Named after medieval architect Əcəmi Naxçıvani; transfer station to the Purple Line.',
  '20yanvar': 'Opened in 1985 and renamed 20 Yanvar in 1992 in memory of the Black January victims.',
  inshaatchilar: 'Located in the Yasamal district; notable for its flaring columns and bronze chandeliers.',
  elmler: 'Serves the Academy of Sciences and Baku State University; famous for its student-song chime and gilded arches.',
  nizami: 'Masterpiece by architect Mikayıl Useynov, decorated with 18 "Khamsa" mosaics by Mikayıl Abdullayev.',
  '28may': 'One of the original 1967 stations and the busiest interchange hub on the Baku Metro.',
  ganclik: 'Near Tofiq Bəhramov Stadium; known for its illuminated lily-shaped column capitals.',
  narimanov: 'A key station from the 1967 opening; distinguished by its fluted olive columns and the Bakmil branch.',
  ulduz: 'Designed by architect Ənvər Qasımzadə; features sawtooth ceiling lights with star motifs.',
  koroglu: 'Completely rebuilt in 2011; features marble-and-metal columns and a major transport hub.',
  qaraqarayev: 'Named after composer Qara Qarayev; ceiling light filters through traditional shebeke lattice panels.',
  neftchilar: 'Dedicated to Caspian oil workers; features fluted silver columns and mosaics by Arif Ağamalov.',
  xalqlar: 'Located in the 8th Kilometer district; known for its golden-bronze capitals and white ceiling discs.',
  ahmadli: 'Opened in 1989; features white marble and brown granite columns with hexagonal floor patterns.',
  haziaslanov: 'First station opened in independent Azerbaijan; famous for its crystal stalactite chandeliers.',
  sahil: 'Opens onto the Seaside Boulevard; renovated in 2018 with a blue ceiling recalling the Caspian sky.',
  icherisheher: 'Western terminus of the Red Line; marked by its glass pyramid entrance and Maiden Tower panels.',
  xatai: 'The deepest station and the first one built (1951). Opened in 1968 as Şaumyan; rebuilt in 2017 with white quilted walls and a bronze composition to Shah Ismail Khatai.',
}

const GREEN_ORDER: StationId[] = [
  'darnagul', 'azadliq', 'nasimi', 'memarecemi', '20yanvar',
  'inshaatchilar', 'elmler', 'nizami', '28may', 'ganclik',
  'narimanov', 'ulduz', 'koroglu', 'qaraqarayev', 'neftchilar',
  'xalqlar', 'ahmadli', 'haziaslanov', 'xatai',
]
const RED_ORDER: StationId[] = ['sahil', 'icherisheher']
const ALL_IDS: StationId[] = [...GREEN_ORDER, ...RED_ORDER]

// Shared stops have one stamp but count on both lines.
const lines = [
  {name:'Green', ids:GREEN_ORDER},
  {name:'Red', ids:[...RED_ORDER,...GREEN_ORDER.filter(id => STATIONS[id].line.includes('&'))]},
]

function loadVisited(): Set<StationId> {
  const set = new Set<StationId>()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) {
        for (const id of arr) if (ALL_IDS.includes(id)) set.add(id as StationId)
      }
    }
  } catch { /* storage blocked */ }
  return set
}

function saveVisited(set: Set<StationId>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
  } catch { /* storage blocked */ }
}

export function createPassport() {
  const visited = loadVisited()
  const btn = document.getElementById('passportBtn')!
  const countEl = document.getElementById('passportCount')!
  const modal = document.getElementById('passportModal')!
  const closeBtn = document.getElementById('passportClose')!
  const progressFill = document.getElementById('passportFill')!
  const progressLabel = document.getElementById('passportProgressLabel')!
  const greenGrid = document.getElementById('passportGreen')!
  const redGrid = document.getElementById('passportRed')!
  const toast = document.getElementById('passportToast')!
  const badges = document.getElementById('passportBadges')!
  const completed = () => lines.filter(line => line.ids.every(id => visited.has(id)))
  let toastTimer = 0
  let open = false

  function showToast(id: StationId) {
    const st = STATIONS[id]
    const yr = st.opened.match(/\d{4}/)?.[0] ?? ''
    toast.innerHTML = `<span class="pt-dot ${st.line === 'Red line' ? 'red' : st.line.includes('&') ? 'shared' : ''}"></span>`
      + `<div><strong>New station unlocked: ${st.fullName}</strong><small>${yr} · ${visited.size} / ${ALL_IDS.length}</small></div>`
    const earned = completed().filter(line => line.ids.includes(id))
    if (earned.length) {
      const award = earned.map(line => line.name[0].toUpperCase()+line.name.slice(1)+' line completed').join(' · ')
      const final = visited.size === ALL_IDS.length
      toast.firstElementChild!.insertAdjacentHTML('afterend',
        `<div class="pp-award">★ ${final?'All 21 stations of the Baku Metro visited<br>':''}${award}</div>`)
    }
    toast.classList.add('on')
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => toast.classList.remove('on'), 4200)
  }

  function renderCards(container: HTMLElement, ids: StationId[]) {
    container.innerHTML = ''
    for (const id of ids) {
      const st = STATIONS[id]
      const ok = visited.has(id)
      const yr = st.opened.match(/\d{4}/)?.[0] ?? ''
      const dotCls = st.line === 'Red line' ? 'red' : st.line.includes('&') ? 'shared' : ''
      const card = document.createElement('div')
      card.className = 'pp-card' + (ok ? ' visited' : '')
      card.innerHTML =
        `<div class="pp-top"><span class="dot ${dotCls}"></span><span class="pp-name">${st.fullName}</span><span class="pp-yr">${yr}</span></div>`
        + `<p class="pp-desc">${ok ? HISTORY[id] : 'Ride the train to this station to unlock its history.'}</p>`
      container.appendChild(card)
    }
  }

  function sync() {
    const total = ALL_IDS.length
    const n = visited.size
    badges.innerHTML = completed().map(line =>
      `<span class="pp-badge ${line.name}">★ ${line.name} line · ${line.ids.length}/${line.ids.length}</span>`
    ).join('')
    countEl.textContent = `${n} / ${total}`
    progressLabel.textContent = `${n} / ${total} stations discovered`
    progressFill.style.width = `${Math.round((n / total) * 100)}%`
    renderCards(greenGrid, GREEN_ORDER)
    renderCards(redGrid, RED_ORDER)
  }

  function setOpen(next: boolean) {
    open = next
    modal.classList.toggle('open', open)
    modal.setAttribute('aria-hidden', String(!open))
    if (open) {
      document.exitPointerLock?.()
      sync()
    }
  }

  btn.onclick = e => {
    e.stopPropagation()
    setOpen(!open)
  }
  closeBtn.onclick = e => {
    e.stopPropagation()
    setOpen(false)
  }
  modal.onclick = e => {
    e.stopPropagation()
    if (e.target === modal) setOpen(false)
  }
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyL' && document.body.classList.contains('station-locked')) {
      e.preventDefault()
      setOpen(!open)
    } else if (e.code === 'Escape' && open) {
      setOpen(false)
    }
  })

  sync()

  return {
    visit(id: StationId, notify = true) {
      if (visited.has(id)) return false
      visited.add(id)
      saveVisited(visited)
      sync()
      if (notify) showToast(id)
      return true
    },
    isOpen: () => open,
    size: () => visited.size,
  }
}
