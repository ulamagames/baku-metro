import { STATIONS, type StationId } from './stations'
import { HISTORY } from './passport'

// The station picker as a level-select screen: hovering or focusing a stop
// on the line diagram shows that station's card on the right.
export function pickerPreview(picker: HTMLElement) {
  const card = picker.querySelector<HTMLElement>('#pickerPreview')
  if (!card) return
  const name = card.querySelector<HTMLElement>('.pv-name')!
  const meta = card.querySelector<HTMLElement>('.pv-meta')!
  const text = card.querySelector<HTMLElement>('.pv-text')!
  const line = card.querySelector<HTMLElement>('.pv-line')!
  const show = (id: StationId) => {
    const st = STATIONS[id]
    if (!st) return
    name.textContent = st.fullName
    meta.textContent = `${st.english} · opened ${st.opened}`
    text.textContent = HISTORY[id] ?? ''
    line.textContent = st.line
    line.dataset.line = st.line.includes('&') ? 'shared' : st.line.startsWith('Red') ? 'red' : 'green'
  }
  for (const b of picker.querySelectorAll<HTMLButtonElement>('.picker-item')) {
    const id = b.dataset.station as StationId
    b.addEventListener('mouseenter', () => show(id))
    b.addEventListener('focus', () => show(id))
  }
  // The current station is marked after this runs, so show it a frame later.
  requestAnimationFrame(() => {
    const current = picker.querySelector<HTMLButtonElement>('.picker-item[data-current=true]') ?? picker.querySelector<HTMLButtonElement>('.picker-item')
    if (current) show(current.dataset.station as StationId)
  })
}
