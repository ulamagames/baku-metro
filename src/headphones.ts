// Headphones: the player's own music while walking and riding. I opens a
// short list in the bottom-right corner, a digit picks a song, I or Esc
// closes it, 0 stops. The station sound drops away under the music, as it
// does with real headphones on.
//
// Songs come from public/audio/headphones.json ([{file, title, artist?}]),
// so tracks can be added without touching the code; only music the game is
// allowed to ship belongs there.
import './headphones.css'

type Song = { file: string, title: string, artist?: string }
const FALLBACK: Song[] = [
  { file: 'music-arshin', title: 'Arşın mal alan' },
  { file: 'music-sevgilim', title: 'Sevgilim' },
  { file: 'music-sensiz', title: 'Sənsiz' },
  { file: 'music-alagozlu', title: 'Ala gözlü' },
  { file: 'music-saribulbul', title: 'Sarı bülbül' },
  { file: 'music-benovshe', title: 'Bənövşə' },
  { file: 'music-bahar', title: 'Bahar' },
  { file: 'music-nizami-dance', title: 'Nizami rəqsi' },
  { file: 'music-retro', title: 'Retro' },
]

export function headphones() {
  const base = import.meta.env.BASE_URL + 'audio/'
  let songs = FALLBACK
  fetch(base + 'headphones.json').then(r => r.ok ? r.json() : null).then(list => {
    if (Array.isArray(list) && list.length) { songs = list; draw() }
  }).catch(() => {})

  const el = new Audio()
  el.preload = 'none'
  el.volume = .8
  // Mute (M) silences the headphones as well.
  window.addEventListener('metro-muted', e => { el.muted = !!(e as CustomEvent<boolean>).detail })
  let playing = -1, open = false, closeAt = 0

  const hint = document.createElement('div')
  hint.className = 'hp-hint'
  const list = document.createElement('div')
  list.className = 'hp-list'
  document.body.append(list, hint)

  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  function draw() {
    const song = songs[playing]
    hint.innerHTML = song
      ? `<kbd>I</kbd><span class="hp-on">${esc(song.title)}</span>`
      : '<kbd>I</kbd><span>Headphones</span>'
    list.innerHTML = '<div class="hp-head">Headphones</div>' + songs.slice(0, 9).map((s, i) =>
      `<button data-i="${i}" class="${i === playing ? 'on' : ''}"><kbd>${i + 1}</kbd><span>${esc(s.title)}${s.artist ? ` <em>${esc(s.artist)}</em>` : ''}</span></button>`
    ).join('') + (playing >= 0 ? '<button data-i="-1"><kbd>0</kbd><span>Stop</span></button>' : '')
  }
  const duck = (on: boolean) => window.dispatchEvent(new CustomEvent('metro-headphones', { detail: on }))
  function play(i: number) {
    if (i < 0 || !songs[i]) {
      el.pause(); playing = -1; duck(false)
    } else {
      playing = i
      el.src = base + songs[i].file + (/\.\w+$/.test(songs[i].file) ? '' : '.mp3')
      void el.play().catch(() => {})
      duck(true)
    }
    document.body.classList.toggle('hp-playing', playing >= 0)
    draw(); toggle(false)
  }
  // At the end of a song the next one starts, round the list.
  el.addEventListener('ended', () => play((playing + 1) % songs.length))
  function toggle(on = !open) {
    open = on
    document.body.classList.toggle('hp-open', open)
    closeAt = open ? performance.now() + 8000 : 0
  }
  hint.addEventListener('click', () => toggle())
  list.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button')
    if (b) play(Number(b.dataset.i))
  })
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !document.body.classList.contains('station-locked')) return
    if ((e.target as HTMLElement)?.closest?.('input,textarea')) return
    if (document.body.classList.contains('driving')) return
    if (e.code === 'KeyI') { toggle(); return }
    // One list at a time: the quick chat takes the digits while it is open.
    if (e.code === 'KeyQ') { toggle(false); return }
    if (!open) return
    if (e.code === 'Escape') { toggle(false); return }
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5))
      play(n === 0 ? -1 : n - 1)
    }
  })
  setInterval(() => { if (closeAt && performance.now() > closeAt) toggle(false) }, 500)
  draw()
}
