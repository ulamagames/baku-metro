import { isMobile } from './device'

export type GfxPreset = 'low' | 'medium' | 'high' | 'custom'
export type GfxSettings = {
  preset: GfxPreset
  scale: number | null
  ssr: boolean
  ao: boolean
  bloom: boolean
  aa: boolean
}

const KEY = 'bakuMetro.gfx.v1'

export const GFX_PRESETS: Record<Exclude<GfxPreset, 'custom'>, Omit<GfxSettings, 'preset'>> = {
  low: { scale: 0.8, ssr: false, ao: false, bloom: false, aa: false },
  medium: { scale: isMobile ? 1.15 : 1.0, ssr: true, ao: true, bloom: true, aa: true },
  high: { scale: isMobile ? 1.45 : 1.5, ssr: true, ao: true, bloom: true, aa: true },
}

const DEFAULT_GFX: GfxSettings = {
  preset: isMobile ? 'medium' : 'high',
  scale: null,
  ssr: true,
  ao: true,
  bloom: true,
  aa: true,
}

function loadGfx(): GfxSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_GFX }
    const p = JSON.parse(raw) as Partial<GfxSettings>
    const scale = typeof p.scale === 'number' && Number.isFinite(p.scale)
      ? Math.max(0.5, Math.min(2, p.scale))
      : null
    const ssr = typeof p.ssr === 'boolean' ? p.ssr : DEFAULT_GFX.ssr
    const ao = typeof p.ao === 'boolean' ? p.ao : DEFAULT_GFX.ao
    const bloom = typeof p.bloom === 'boolean' ? p.bloom : DEFAULT_GFX.bloom
    const aa = typeof p.aa === 'boolean' ? p.aa : DEFAULT_GFX.aa
    const preset: GfxPreset = p.preset === 'low' || p.preset === 'medium' || p.preset === 'high' || p.preset === 'custom'
      ? p.preset
      : inferPreset({ scale, ssr, ao, bloom, aa })
    return { preset, scale, ssr, ao, bloom, aa }
  } catch {
    return { ...DEFAULT_GFX }
  }
}

function inferPreset(s: Omit<GfxSettings, 'preset'>): GfxPreset {
  for (const name of ['low', 'medium', 'high'] as const) {
    const pr = GFX_PRESETS[name]
    if (s.ssr === pr.ssr && s.ao === pr.ao && s.bloom === pr.bloom && s.aa === pr.aa && (s.scale === pr.scale || (name === (isMobile ? 'medium' : 'high') && s.scale === null))) {
      return name
    }
  }
  return 'custom'
}

export const gfx: GfxSettings = loadGfx()

function saveGfx() {
  try { localStorage.setItem(KEY, JSON.stringify(gfx)) } catch { /* Storage may be blocked. */ }
}

export function wireGraphicsPanel(
  onApply: () => void,
  onResize: () => void,
  getResLabel: () => string,
) {
  const btn = document.getElementById('gfxBtn')
  const modal = document.getElementById('gfxModal')
  const closeBtn = document.getElementById('gfxClose')
  const scaleSel = document.getElementById('gfxScale') as HTMLSelectElement | null
  const ssrBox = document.getElementById('gfxSsr') as HTMLInputElement | null
  const aoBox = document.getElementById('gfxAo') as HTMLInputElement | null
  const bloomBox = document.getElementById('gfxBloom') as HTMLInputElement | null
  const aaBox = document.getElementById('gfxAa') as HTMLInputElement | null
  const statsEl = document.getElementById('gfxStats')
  const presetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('#gfxModal .gfx-preset'))

  let open = false
  let lastTick = 0
  let frames = 0
  let fpsTimer = 0
  let currentFps = 0

  const syncUI = () => {
    if (scaleSel) scaleSel.value = gfx.scale === null ? '' : String(gfx.scale)
    if (ssrBox) ssrBox.checked = gfx.ssr
    if (aoBox) aoBox.checked = gfx.ao
    if (bloomBox) bloomBox.checked = gfx.bloom
    if (aaBox) aaBox.checked = gfx.aa
    for (const pb of presetBtns) {
      pb.setAttribute('aria-pressed', String(pb.dataset.preset === gfx.preset))
    }
    if (statsEl) {
      const fpsText = currentFps > 0 ? `${Math.round(currentFps)} FPS` : '-- FPS'
      statsEl.textContent = `${fpsText} · ${getResLabel()}`
    }
  }

  const commit = (resized: boolean) => {
    gfx.preset = inferPreset(gfx)
    saveGfx()
    if (resized) onResize()
    onApply()
    syncUI()
  }

  const setOpen = (next: boolean) => {
    open = next
    if (modal) {
      modal.classList.toggle('open', open)
      modal.setAttribute('aria-hidden', String(!open))
    }
    if (btn) btn.setAttribute('aria-expanded', String(open))
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock?.()
      lastTick = 0
      frames = 0
      fpsTimer = 0
      syncUI()
    }
  }

  btn?.addEventListener('click', e => { e.stopPropagation(); setOpen(!open) })
  closeBtn?.addEventListener('click', e => { e.stopPropagation(); setOpen(false) })
  modal?.addEventListener('click', e => {
    e.stopPropagation()
    if (e.target === modal) setOpen(false)
  })
  window.addEventListener('keydown', e => {
    if (open && e.code === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  })

  for (const pb of presetBtns) {
    pb.addEventListener('click', e => {
      e.stopPropagation()
      const name = pb.dataset.preset as Exclude<GfxPreset, 'custom'>
      const p = GFX_PRESETS[name]
      if (!p) return
      const prevScale = gfx.scale
      gfx.preset = name
      gfx.scale = p.scale
      gfx.ssr = p.ssr
      gfx.ao = p.ao
      gfx.bloom = p.bloom
      gfx.aa = p.aa
      saveGfx()
      if (prevScale !== gfx.scale) onResize()
      onApply()
      syncUI()
    })
  }

  scaleSel?.addEventListener('change', () => {
    gfx.scale = scaleSel.value === '' ? null : Math.max(0.5, Math.min(2, Number(scaleSel.value)))
    commit(true)
  })
  ssrBox?.addEventListener('change', () => { gfx.ssr = ssrBox.checked; commit(false) })
  aoBox?.addEventListener('change', () => { gfx.ao = aoBox.checked; commit(false) })
  bloomBox?.addEventListener('change', () => { gfx.bloom = bloomBox.checked; commit(false) })
  aaBox?.addEventListener('change', () => { gfx.aa = aaBox.checked; commit(false) })

  syncUI()

  return {
    get open() { return open },
    tick(now: number) {
      if (!open) return
      if (lastTick > 0) {
        const dt = now - lastTick
        if (dt > 0 && dt < 500) {
          fpsTimer += dt
          frames++
          if (fpsTimer >= 250) {
            currentFps = (frames * 1000) / fpsTimer
            frames = 0
            fpsTimer = 0
            if (statsEl) statsEl.textContent = `${Math.round(currentFps)} FPS · ${getResLabel()}`
          }
        }
      }
      lastTick = now
    },
  }
}
