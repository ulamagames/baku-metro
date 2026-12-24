import * as T from 'three'
import './multiplayer.css'
import { loadPeople } from './humans'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { lightMaterials } from './materials'
import { stationState } from './stations'
import { obstacles } from './parts'

// Other players in the same station, live: each one a passenger model that
// walks where they walk, with a coloured tag and speech bubbles for preset
// phrases (keys 1–6 or the phrase bar). There is no free text chat.
//
// Local rooms: DATA="$(mktemp -d)/stars.json" PORT=8977 node server/live.mjs
// Run Vite in another terminal and choose the same station in two tabs.
// Off with ?solo. The socket is /ws on the same host.

export const EMOTES = [
  { label: 'Salam', text: 'Salam' },
  { label: 'Destination?', text: 'Where does this train go?' },
  { label: 'Ride together', text: 'Shall we ride together?' },
  { label: 'Beautiful station', text: 'A beautiful station.' },
  { label: 'Thank you', text: 'Thank you.' },
  { label: 'Goodbye', text: 'Goodbye.' },
]
const COLORS = ['#f2a04a', '#5ad17f', '#5aa8ff', '#e56bd6', '#ffd94a', '#4fd6c9', '#ff6b6b', '#b38cff']

type Remote = {
  id: number, root: T.Object3D, mixer: T.AnimationMixer,
  idle: T.AnimationAction, walk: T.AnimationAction,
  tag: HTMLDivElement, bubble: HTMLDivElement, bubbleUntil: number,
  from: T.Vector4, to: T.Vector4, at: number, moving: boolean, seen: number,
  box: { x: number, z: number, w: number, d: number, height: number },
}

export async function multiplayer(scene: T.Scene, probes: T.Data3DTexture, camera: T.PerspectiveCamera,
  me: () => { x: number, z: number, y: number, aboard: boolean, playing: boolean }) {
  if (new URLSearchParams(location.search).has('solo')) return () => {}
  const people = await loadPeople().catch(() => null)
  if (!people) return () => {}
  const clips = people[0].animations
  const idleClip = clips.find(a => a.name === 'Idle') ?? clips[0]
  const walkClip = clips.find(a => a.name === 'Walk') ?? idleClip

  const layer = document.createElement('div')
  layer.className = 'mp-layer'
  document.body.append(layer)
  // Quick chat, as in other online games: a small prompt in the corner; Q
  // opens the list, a number sends a phrase and closes it.
  const hint = document.createElement('button')
  hint.type = 'button'
  hint.className = 'mp-hint'
  hint.innerHTML = '<kbd>Q</kbd><span>Quick chat</span>'
  const count = document.createElement('span')
  count.className = 'mp-count'
  hint.append(count)
  hint.onclick = ev => { ev.stopPropagation(); toggleChat() }
  hint.addEventListener('pointerdown', ev => ev.stopPropagation())
  document.body.append(hint)
  const bar = document.createElement('div')
  bar.className = 'mp-bar'
  bar.setAttribute('role', 'menu')
  bar.setAttribute('aria-label', 'Quick chat')
  let closeAt = 0
  const toggleChat = (show = !document.body.classList.contains('mp-chat')) => {
    document.body.classList.toggle('mp-chat', show)
    closeAt = show ? performance.now() + 6000 : 0
  }
  EMOTES.forEach((e, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.title = `${i + 1} · ${e.text}`
    b.innerHTML = `<kbd>${i + 1}</kbd><span>${e.label}</span>`
    b.onclick = ev => { ev.stopPropagation(); emote(i) }
    b.addEventListener('pointerdown', ev => ev.stopPropagation())
    bar.append(b)
  })
  document.body.append(bar)

  const remotes = new Map<number, Remote>()
  let ws: WebSocket | null = null, open = false, retry = 1000
  let myBubble: HTMLDivElement | null = null, myBubbleUntil = 0

  function make(id: number): Remote {
    // A person look per player; the top is dyed in the player's tag colour
    // so real players stand out from the passengers.
    const root = cloneSkinned(people![id % people!.length].scene)
    const color = COLORS[id % COLORS.length]
    root.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      o.frustumCulled = false; o.castShadow = false
      const name = (o.material as T.Material).name
      if (name === 'Hair') { const m = (o.material as T.MeshStandardMaterial).clone(); m.color.set(['#2a1d16', '#3b2a1e', '#1a1412', '#6b5240'][id % 4]); o.material = m }
      if (/^(Tee|Joggers|Sneaker|Skin)$/.test(name)) {
        const m = (o.material as T.MeshStandardMaterial).clone()
        if (name !== 'Skin') m.map = null
        m.color.set(name === 'Tee' ? color : name === 'Joggers' ? '#2b2e33' : name === 'Sneaker' ? '#f2f2ef' : '#d9ab8a')
        if (name === 'Skin') m.map = null
        o.material = m
      }
    })
    scene.add(root)
    lightMaterials(root as T.Group, probes, true)
    const mixer = new T.AnimationMixer(root)
    const idle = mixer.clipAction(idleClip).play()
    const walk = mixer.clipAction(walkClip).play(); walk.setEffectiveWeight(0)
    const tag = document.createElement('div')
    tag.className = 'mp-tag'
    tag.innerHTML = `<i style="background:${color}"></i>Player ${id}`
    const bubble = document.createElement('div')
    bubble.className = 'mp-bubble'
    layer.append(tag, bubble)
    // A body you cannot walk through (not a station obstacle: it survives station switches).
    const box = { x: 1e4, z: 0, w: .22, d: .22, height: 1.9 }
    obstacles.push(box)
    return { id, root, mixer, idle, walk, tag, bubble, bubbleUntil: 0, from: new T.Vector4(), to: new T.Vector4(), at: 0, moving: false, seen: 0, box }
  }
  function remove(r: Remote) {
    scene.remove(r.root); r.tag.remove(); r.bubble.remove(); remotes.delete(r.id)
    const i = obstacles.indexOf(r.box); if (i >= 0) obstacles.splice(i, 1)
  }

  function connect() {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'
    try { ws = new WebSocket(url) } catch { return }
    ws.onopen = () => { open = true; retry = 1000; ws!.send(JSON.stringify({ t: 'hi', s: stationState.current })) }
    ws.onclose = () => {
      open = false
      for (const r of [...remotes.values()]) remove(r)
      count.textContent = ''
      setTimeout(connect, retry); retry = Math.min(retry * 2, 30000)
    }
    ws.onmessage = ev => {
      let m: any; try { m = JSON.parse(ev.data) } catch { return }
      if (m.t === 's') {
        const now = performance.now(), here = new Set<number>()
        for (const [id, x, y, z, h, mv] of m.p as number[][]) {
          here.add(id)
          const r = remotes.get(id) ?? (remotes.set(id, make(id)), remotes.get(id)!)
          if (!r.seen) r.from.set(x, y, z, h)
          else r.from.set(r.root.position.x, r.root.position.y, r.root.position.z, r.root.rotation.y)
          r.to.set(x, y, z, h); r.at = now; r.moving = !!mv; r.seen = now
        }
        for (const r of [...remotes.values()]) if (!here.has(r.id)) remove(r)
        count.textContent = remotes.size ? `${remotes.size + 1} players here` : ''
        count.hidden = !remotes.size
      } else if (m.t === 'e') {
        const r = remotes.get(m.id), e = EMOTES[m.e]
        if (r && e) { r.bubble.textContent = e.text; r.bubbleUntil = performance.now() + 4000 }
      }
    }
  }
  connect()

  function emote(i: number) {
    if (!open || !EMOTES[i]) return
    ws!.send(JSON.stringify({ t: 'e', e: i }))
    toggleChat(false)
    // Show my own phrase too, above the centre of the view.
    if (!myBubble) { myBubble = document.createElement('div'); myBubble.className = 'mp-bubble mine'; layer.append(myBubble) }
    myBubble.textContent = EMOTES[i].text
    myBubbleUntil = performance.now() + 3000
  }
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !document.body.classList.contains('station-locked')) return
    if ((e.target as HTMLElement)?.closest?.('input,textarea')) return
    if (document.body.classList.contains('driving') || !document.body.classList.contains('mp-on')) return
    if (e.code === 'KeyQ') { toggleChat(); return }
    if (e.code === 'KeyI') { toggleChat(false); return }
    if (e.code === 'Escape') { toggleChat(false); return }
    const n = Number(e.code.replace('Digit', '')) - 1
    if (document.body.classList.contains('mp-chat') && e.code.startsWith('Digit') && n >= 0 && n < EMOTES.length) emote(n)
  })

  let lastSend = 0, lastPos = new T.Vector3(), lastStation = ''
  const dir = new T.Vector3(), v = new T.Vector3()
  return (dt: number) => {
    const now = performance.now(), p = me()
    document.body.classList.toggle('mp-on', open && p.playing)
    if (closeAt && now > closeAt) toggleChat(false)
    // Send my position ten times a second while playing.
    if (open && p.playing && now - lastSend > 100) {
      camera.getWorldDirection(dir)
      const h = Math.atan2(dir.x, dir.z)
      const moving = Math.hypot(p.x - lastPos.x, p.z - lastPos.z) > .04
      if (stationState.current !== lastStation) { lastStation = stationState.current; for (const r of [...remotes.values()]) remove(r) }
      ws!.send(JSON.stringify({ t: 'p', s: stationState.current, x: p.x, y: p.y, z: p.z, h, m: moving ? 1 : 0, a: p.aboard ? 1 : 0 }))
      lastPos.set(p.x, 0, p.z); lastSend = now
    }
    for (const r of remotes.values()) {
      // Ease from the last shown pose to the newest over one update.
      const k = Math.min(1, (now - r.at) / 110)
      r.root.position.set(r.from.x + (r.to.x - r.from.x) * k, r.from.y + (r.to.y - r.from.y) * k, r.from.z + (r.to.z - r.from.z) * k)
      let dh = r.to.w - r.from.w; dh = Math.atan2(Math.sin(dh), Math.cos(dh))
      r.root.rotation.y = r.from.w + dh * k
      const w = r.walk.getEffectiveWeight(), target = r.moving ? 1 : 0
      const nw = w + (target - w) * Math.min(1, dt * 8)
      r.walk.setEffectiveWeight(nw); r.idle.setEffectiveWeight(1 - nw)
      r.mixer.update(dt)
      r.box.x = p.aboard ? 1e4 : r.root.position.x; r.box.z = r.root.position.z
      // Never draw a body around the camera (two players on the same spot).
      const near = Math.hypot(r.root.position.x - camera.position.x, r.root.position.z - camera.position.z) < .9
        && Math.abs(r.root.position.y + 1.6 - camera.position.y) < 1.2
      r.root.visible = !near
      // Tag and bubble follow the head on screen; hidden behind the camera or far away.
      v.copy(r.root.position); v.y += 2.05
      const dist = v.distanceTo(camera.position)
      v.project(camera)
      const show = v.z < 1 && dist < 40
      const sx = (v.x * .5 + .5) * innerWidth, sy = (-v.y * .5 + .5) * innerHeight
      r.tag.style.display = show ? '' : 'none'
      r.tag.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%) scale(${Math.max(.6, Math.min(1, 8 / dist))})`
      const talking = show && now < r.bubbleUntil
      r.bubble.style.display = talking ? '' : 'none'
      if (talking) r.bubble.style.transform = `translate(${sx}px,${sy - 26}px) translate(-50%,-100%)`
    }
    if (myBubble) myBubble.style.display = now < myBubbleUntil ? '' : 'none'
  }
}
