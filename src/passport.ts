import { STATIONS, type StationId } from './stations'

const STORAGE_KEY = 'bakuMetro.passport.v1'

const HISTORY: Record<StationId, string> = {
  darnagul: 'Yaşıl xəttin şimal son stansiyası və Bakı metrosunun ikinci təktağlı (sütunsuz) stansiyasıdır.',
  azadliq: 'Bakı metrosunun ilk təktağlı (sütunsuz) stansiyasıdır; əhəngdaşı süxurları geniş tağ tikintisinə imkan verdi.',
  nasimi: 'Görkəmli Azərbaycan şairi və mütəfəkkiri İmadəddin Nəsiminin adını daşıyır.',
  memarecemi: 'Orta əsr memarı Əcəmi Naxçıvaninin şərəfinə adlandırılıb; Bənövşəyi xəttə keçid stansiyasıdır.',
  '20yanvar': '1985-ci ildə açılıb, 1992-ci ildə Qara Yanvar şəhidlərinin xatirəsinə 20 Yanvar adlandırılıb.',
  inshaatchilar: 'Yasamal rayonunda yerləşir; yuxarıya genişlənən sütunları və bürünc çilçıraqları ilə seçilir.',
  elmler: 'AMEA və BDU-ya xidmət edir; tələbə mahnısı melodiyası və qızılı tağları ilə məşhurdur.',
  nizami: 'Memar Mikayıl Useynovun şah əsəridir; Mikayıl Abdullayevin 18 "Xəmsə" mozaikası ilə bəzədilib.',
  '28may': '1967-ci ildə açılan ilk stansiyalardan biridir; Bakının ən sıx keçid və qovşaq stansiyasıdır.',
  ganclik: 'Tofiq Bəhramov stadionu yaxınlığındadır; işıqlı zanbaqvari sütun başlıqları ilə tanınır.',
  narimanov: '1967-ci il buraxılışının əsas stansiyalarındandır; yivli zeytuni sütunları və Bakmil xətti ilə seçilir.',
  ulduz: 'Memar Ənvər Qasımzadə layihələndirib; ulduz motivli mişarvari tavan işıqlarına sahibdir.',
  koroglu: '2011-ci ildə tam yenidən qurulub; mərmər-metal sütunları və böyük nəqliyyat qovşağı ilə fərqlənir.',
  qaraqarayev: 'Bəstəkar Qara Qarayevin adını daşıyır; tavan işıqları milli şəbəkə panelləri arxasından süzülür.',
  neftchilar: 'Xəzər neftçilərinə həsr olunub; gümüşü qofrəli sütunları və Arif Ağamalovun mozaikaları ilə seçilir.',
  xalqlar: '8-ci kilometr qəsəbəsindədir; qızılı-bürünc sütun başlıqları və ağ tavan diskləri ilə tanınır.',
  ahmadli: '1989-cu ildə açılıb; ağ mərmər–qəhvəyi qranit sütunları və altıbucaqlı döşəmə naxışları var.',
  haziaslanov: 'Müstəqil Azərbaycanda açılan ilk stansiyadır; büllur stalaktit çilçıraqları ilə məşhurdur.',
  sahil: 'Dənizkənarı bulvara açılır; 2018-ci ildə yenilənib, mavi tavanı Xəzər səmasını xatırladır.',
  icherisheher: 'Qırmızı xəttin qərb son stansiyasıdır; şüşə piramida girişi və Qız Qalası panelləri ilə bəzədilib.',
}

const GREEN_ORDER: StationId[] = [
  'darnagul', 'azadliq', 'nasimi', 'memarecemi', '20yanvar',
  'inshaatchilar', 'elmler', 'nizami', '28may', 'ganclik',
  'narimanov', 'ulduz', 'koroglu', 'qaraqarayev', 'neftchilar',
  'xalqlar', 'ahmadli', 'haziaslanov',
]
const RED_ORDER: StationId[] = ['sahil', 'icherisheher']
const ALL_IDS: StationId[] = [...GREEN_ORDER, ...RED_ORDER]

function loadVisited(): Set<StationId> {
  const set = new Set<StationId>()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) {
        for (const id of arr) if (id in STATIONS) set.add(id as StationId)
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
  let toastTimer = 0
  let open = false

  function showToast(id: StationId) {
    const st = STATIONS[id]
    const yr = st.opened.match(/\d{4}/)?.[0] ?? ''
    toast.innerHTML = `<span class="pt-dot ${st.line === 'Red line' ? 'red' : st.line.includes('&') ? 'shared' : ''}"></span>`
      + `<div><strong>Yeni stansiya açıldı: ${st.fullName}</strong><small>${yr} · ${visited.size} / ${ALL_IDS.length}</small></div>`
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
        + `<p class="pp-desc">${ok ? HISTORY[id] : 'Qatarla bu stansiyaya gedərək tarixçəni aç.'}</p>`
      container.appendChild(card)
    }
  }

  function sync() {
    const total = ALL_IDS.length
    const n = visited.size
    countEl.textContent = `${n} / ${total}`
    progressLabel.textContent = `${n} / ${total} stansiya kəşf edildi`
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
