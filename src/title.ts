import './title.css'
import { STATIONS, stationState, type StationId } from './stations'
import { HISTORY } from './passport'

// The title screen shown before anything heavy loads, as in real games:
// the game's name, Play, a station select along the lines, how many people
// are playing right now and a star for the game. It resolves with the
// chosen station; the renderer boots only then.
//
// Skipped when the URL already names a station or a camera (links shared
// from inside the game, screenshots and tools), or with ?notitle.

const API = '/api/'
const LAST = 'metro.lastStation'
const base = import.meta.env.BASE_URL

type Stats = { online: number, players?: number, stars: number, starred?: boolean }

function lineOf(id: StationId) {
  const l = STATIONS[id].line
  return l.includes('&') ? 'shared' : l.startsWith('Red') ? 'red' : 'green'
}
const year = (id: StationId) => STATIONS[id].opened.match(/\d{4}/)?.[0] ?? ''

function storage(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key)
    localStorage.setItem(key, value)
  } catch { /* private mode */ }
  return null
}

// One id per open tab; the server counts tabs that pinged in the last minute.
function sessionId() {
  try {
    let id = sessionStorage.getItem('metro.session')
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('metro.session', id) }
    return id
  } catch { return Math.random().toString(36).slice(2, 14) }
}

async function api(path: string, body?: unknown): Promise<Stats | null> {
  try {
    const r = await fetch(API + path, body === undefined ? { cache: 'no-store' } : {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true,
    })
    return r.ok ? await r.json() : null
  } catch { return null }
}

// Keep this tab counted while it is open (title and game alike).
export function heartbeat(onStats?: (s: Stats) => void) {
  const id = sessionId()
  const beat = async () => {
    if (document.visibilityState !== 'visible') return
    const s = await api('ping', { id })
    if (s && onStats) onStats(s)
  }
  void beat()
  const timer = setInterval(beat, 25_000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void beat() })
  // Closing or leaving the page takes this tab out of the count right away
  // (a tab that just disappears still drops out within a minute).
  const leave = () => {
    const data = JSON.stringify({ id })
    if (!navigator.sendBeacon?.(API + 'leave', new Blob([data], { type: 'application/json' })))
      void fetch(API + 'leave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: data, keepalive: true }).catch(() => {})
  }
  addEventListener('pagehide', leave)
  // Back from the browser's back/forward cache: count this tab again.
  addEventListener('pageshow', e => { if (e.persisted) void beat() })
  return () => clearInterval(timer)
}

async function webgpuOk() {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
    if (!gpu) return false
    return !!(await gpu.requestAdapter())
  } catch { return false }
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

export function titleScreen(): Promise<void> {
  const q = new URLSearchParams(location.search)
  if (q.has('station') || q.has('at') || q.has('tour') || q.has('notitle')) {
    heartbeat()
    return Promise.resolve()
  }

  const ids = Object.keys(STATIONS) as StationId[]
  const last = storage(LAST) as StationId | null
  let chosen: StationId = last && last in STATIONS ? last : 'nizami'

  const root = el('div', 'title')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'Baku Metro')
  const bgA = el('div', 'title-bg'), bgB = el('div', 'title-bg')
  root.append(bgA, bgB, el('div', 'title-shade'))

  // Left: brand, name, tagline, play, live numbers.
  const side = el('section', 'title-side')
  const brand = el('a', 'title-brand')
  brand.href = 'https://ulamagames.org'; brand.target = '_blank'; brand.rel = 'noopener'
  const mark = el('img'); mark.src = base + 'ulama-mark.png'; mark.alt = ''; mark.width = 40; mark.height = 40
  brand.append(mark, el('span', '', 'ULAMA GAMES'))
  // The game's emblem: the 81-765 under a golden arch, on the rails.
  const emblem = el('img', 'title-emblem'); emblem.src = base + 'baku-metro-emblem.png'; emblem.alt = 'Baku Metro'; emblem.width = 96; emblem.height = 96
  const h1 = el('h1', 'title-name')
  h1.append(el('span', '', 'BAKU'), el('span', 'gold', 'METRO'))
  const tag = el('p', 'title-tag', 'Walk, ride and drive through 21 stations of the Baku Metro.')

  const play = el('button', 'title-play')
  play.type = 'button'
  const playLabel = el('span', 'title-play-label', 'Play')
  const playAt = el('span', 'title-play-at')
  play.append(playLabel, playAt)

  const live = el('div', 'title-live')
  const online = el('span', 'title-online')
  online.innerHTML = '<i></i><b>–</b> playing now<span class="title-total"></span>'
  const star = el('button', 'title-star')
  star.type = 'button'
  star.setAttribute('aria-pressed', 'false')
  star.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg><span>Star</span><b>–</b>'
  const ideaBtn = el('button', 'title-idea-btn')
  ideaBtn.type = 'button'
  ideaBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span>Suggest an idea</span>'
  live.append(online, star, ideaBtn)

  const warn = el('p', 'title-warn')
  warn.hidden = true

  const foot = el('p', 'title-foot')
  foot.innerHTML = 'Best in Chrome or Edge on a computer · <kbd>Enter</kbd> to play'
  // The emblem is the favicon and app icon; on this screen it is off.
  const SHOW_EMBLEM = false
  side.append(brand, ...(SHOW_EMBLEM ? [emblem] : []), h1, tag, play, warn, live, foot)

  // Right: the station select, by line, and the chosen station's card.
  const pick = el('section', 'title-pick')
  pick.append(el('h2', 'title-pick-head', 'Choose your station'))
  const groups: [string, string, StationId[]][] = [
    ['green', 'Green line', ids.filter(i => lineOf(i) === 'green')],
    ['shared', 'Red & Green lines', ids.filter(i => lineOf(i) === 'shared')],
    ['red', 'Red line', ids.filter(i => lineOf(i) === 'red')],
  ]
  const buttons = new Map<StationId, HTMLButtonElement>()
  const list = el('div', 'title-lines')
  for (const [key, label, group] of groups) {
    const g = el('div', 'title-line')
    g.dataset.line = key
    g.append(el('h3', '', label))
    const row = el('div', 'title-stops')
    for (const id of group) {
      const b = el('button', 'title-stop')
      b.type = 'button'
      b.dataset.station = id
      const img = el('img'); img.src = base + 'previews/' + id + '.jpg'; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'
      b.append(img, el('span', 'n', STATIONS[id].fullName), el('span', 'y', year(id)))
      b.onclick = () => select(id, true)
      b.ondblclick = () => { select(id, true); start() }
      row.append(b)
      buttons.set(id, b)
    }
    g.append(row)
    list.append(g)
  }
  const card = el('div', 'title-card')
  const cardName = el('strong'), cardMeta = el('span'), cardText = el('p')
  card.append(cardName, cardMeta, cardText)
  pick.append(list, card)
  root.append(side, pick)
  document.body.append(root)
  document.body.classList.add('titled')

  let front = bgA, back = bgB
  function select(id: StationId, user = false) {
    chosen = id
    for (const [k, b] of buttons) b.setAttribute('aria-current', String(k === id))
    const st = STATIONS[id]
    playAt.textContent = st.fullName
    cardName.textContent = st.fullName
    cardMeta.textContent = `${st.line} · opened ${st.opened}`
    cardText.textContent = HISTORY[id] ?? ''
    root.dataset.line = lineOf(id)
    // Cross-fade the background to the chosen station.
    back.style.backgroundImage = `url("${base}previews/${id}.jpg")`
    back.classList.add('on'); front.classList.remove('on')
    ;[front, back] = [back, front]
    if (user) buttons.get(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  select(chosen)

  const show = (s: Stats | null) => {
    if (!s) return
    // Each reply may carry only some of the numbers; update what came.
    if (Number.isFinite(s.online)) online.querySelector('b')!.textContent = String(Math.max(1, s.online))
    if (Number.isFinite(s.players) && s.players! > 0) online.querySelector('.title-total')!.textContent = ` · ${s.players!.toLocaleString('en')} players so far`
    if (Number.isFinite(s.stars)) star.querySelector('b')!.textContent = String(s.stars)
    if (s.starred !== undefined) star.setAttribute('aria-pressed', String(s.starred))
  }
  void api('stats').then(show)
  heartbeat(show)
  star.onclick = async () => {
    const on = star.getAttribute('aria-pressed') !== 'true'
    star.setAttribute('aria-pressed', String(on))
    const s = await api('star', { on })
    show(s)
  }

  // Keyboard: arrows move along the stops, Enter plays.
  root.addEventListener('keydown', e => {
    const i = ids.indexOf(chosen)
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select(ids[(i + 1) % ids.length], true); buttons.get(chosen)?.focus() }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select(ids[(i - 1 + ids.length) % ids.length], true); buttons.get(chosen)?.focus() }
    else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); start() }
  })

  let resolveStart!: () => void
  const done = new Promise<void>(r => { resolveStart = r })
  let started = false
  function start() {
    if (started || play.disabled) return
    started = true
    storage(LAST, chosen)
    stationState.current = chosen
    const u = new URL(location.href)
    u.searchParams.set('station', chosen)
    history.replaceState(null, '', u)
    // The loading sign names the station being loaded.
    for (const s of document.querySelectorAll<HTMLElement>('#loading .sign strong')) s.textContent = STATIONS[chosen].fullName.toUpperCase()
    root.classList.add('leaving')
    setTimeout(() => { root.remove(); document.body.classList.remove('titled') }, 600)
    // Once the game is up, settle the in-game picker on this station.
    const settle = () => {
      if (!document.body.classList.contains('ready')) return false
      document.querySelector<HTMLButtonElement>(`#stationPicker .picker-item[data-station="${chosen}"]`)?.click()
      return true
    }
    const obs = new MutationObserver(() => { if (settle()) obs.disconnect() })
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    resolveStart()
  }
  play.onclick = start

  // "What would you like to see next?" — a short form; ideas are saved on
  // the server for the team to read.
  const dlg = el('div', 'title-idea')
  dlg.hidden = true
  dlg.setAttribute('role', 'dialog')
  dlg.setAttribute('aria-label', 'Suggest an idea')
  const form = el('form')
  const h = el('h2', '', 'What would you like to see next?')
  const hint = el('p', '', 'A station, a train, a feature, something that is wrong — tell us. Every idea is read.')
  const ta = el('textarea')
  ta.maxLength = 1500; ta.rows = 5; ta.required = true
  ta.placeholder = 'e.g. add Cəfər Cabbarlı, let me buy a BakıKart, night mode…'
  const contact = el('input')
  contact.type = 'text'; contact.maxLength = 120; contact.placeholder = 'Name or contact (optional)'
  const row = el('div', 'title-idea-row')
  const status = el('span', 'title-idea-status')
  const cancel = el('button', 'title-idea-cancel', 'Close'); cancel.type = 'button'
  const send = el('button', 'title-idea-send', 'Send'); send.type = 'submit'
  row.append(status, cancel, send)
  form.append(h, hint, ta, contact, row)
  dlg.append(form)
  root.append(dlg)
  const openIdea = () => { dlg.hidden = false; status.textContent = ''; ta.focus() }
  const closeIdea = () => { dlg.hidden = true; ideaBtn.focus() }
  ideaBtn.onclick = openIdea
  cancel.onclick = closeIdea
  dlg.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') closeIdea() })
  dlg.addEventListener('click', e => { if (e.target === dlg) closeIdea() })
  form.onsubmit = async e => {
    e.preventDefault()
    const text = ta.value.trim()
    if (text.length < 3) { status.textContent = 'Write a little more.'; return }
    send.disabled = true; status.textContent = 'Sending…'
    try {
      const r = await fetch(API + 'idea', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, contact: contact.value }) })
      if (r.ok) { status.textContent = 'Thank you! We got it.'; ta.value = ''; setTimeout(closeIdea, 1600) }
      else status.textContent = r.status === 429 ? 'Too many ideas for now — try again later.' : 'Could not send, try again.'
    } catch { status.textContent = 'No connection, try again.' }
    send.disabled = false
  }
  play.focus()

  void webgpuOk().then(ok => {
    if (ok) return
    play.disabled = true
    playLabel.textContent = 'Not supported'
    warn.hidden = false
    warn.innerHTML = 'This browser cannot run the game yet: it needs <b>WebGPU</b>. ' +
      'Open it in <b>Chrome</b> or <b>Edge</b> (113+) on a computer, <b>Chrome on Android</b>, or <b>Safari 26</b> on Mac, iPhone and iPad.'
  })
  return done
}
