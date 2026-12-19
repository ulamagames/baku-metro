import * as T from 'three'
import { driver, notchLabel, driverGrade, type TrainModel } from './driver'
import { currentStation } from './stations'

// Lightweight 3D Driver's Cab interior for both 81-765 ("Moskva") and
// classic Baku Metro retro 81-717. Uses MeshBasicMaterial / emissive tones
// so instruments stay razor-sharp inside dark tunnels with zero extra GPU lights.
export type CabRig = {
  root: T.Group
  update: (trackX: number, dir: number, baseYaw: number, t: number) => void
}

function makeDisplay() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false })
  return { canvas, ctx, map, mat, lastKey: '' }
}

function drawModernScreen(
  d: ReturnType<typeof makeDisplay>,
  kmh: number,
  lim: number,
  notch: string,
  doorsOpen: boolean,
  tripped: boolean,
  nextName: string,
  score: number,
  grade: string,
) {
  const c = d.ctx
  c.fillStyle = '#090e12'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = tripped ? '#ff4d4d' : '#2d4b5a'
  c.lineWidth = 6
  c.strokeRect(4, 4, 504, 248)

  // Speed readout.
  const spdColor = kmh > lim + 2 ? '#ff6b6b' : kmh > lim - 3 ? '#ffd43b' : '#6cff9a'
  c.fillStyle = spdColor
  c.font = '800 108px "DejaVu Sans Mono", monospace'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillText(String(kmh).padStart(2, '0'), 26, 98)
  c.fillStyle = '#8aa0a8'
  c.font = '700 24px system-ui, sans-serif'
  c.fillText('km/h', 176, 124)

  // ALS-ARS limit pill.
  c.fillStyle = tripped || kmh > lim + 2 ? '#4d1414' : lim <= 40 ? '#473610' : '#103b22'
  c.fillRect(286, 26, 200, 68)
  c.strokeStyle = tripped || kmh > lim + 2 ? '#ff6b6b' : lim <= 40 ? '#ffd43b' : '#5cff9a'
  c.lineWidth = 3
  c.strokeRect(286, 26, 200, 68)
  c.fillStyle = '#d8e4e0'
  c.font = '700 18px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('ALS-ARS LIMIT', 386, 46)
  c.fillStyle = c.strokeStyle
  c.font = '800 32px "DejaVu Sans Mono", monospace'
  c.fillText(`${lim}`, 386, 76)

  // Notch & doors row.
  c.fillStyle = notch.startsWith('X') ? '#154226' : notch.startsWith('T') ? '#4a1818' : '#252c33'
  c.fillRect(286, 108, 92, 46)
  c.fillStyle = '#fff'
  c.font = '800 28px "DejaVu Sans Mono", monospace'
  c.fillText(notch, 332, 132)

  c.fillStyle = doorsOpen ? '#4a3812' : '#133a24'
  c.fillRect(388, 108, 98, 46)
  c.fillStyle = doorsOpen ? '#ffd17a' : '#7dffaa'
  c.font = '700 18px system-ui, sans-serif'
  c.fillText(doorsOpen ? 'AÇIQ' : 'BAĞLI', 437, 132)

  // Progress bar.
  c.fillStyle = '#1d272e'
  c.fillRect(24, 174, 462, 14)
  c.fillStyle = spdColor
  c.fillRect(24, 174, Math.min(462, (kmh / 72) * 462), 14)
  // Limit tick marker.
  const limX = 24 + Math.min(462, (lim / 72) * 462)
  c.fillStyle = '#fff'
  c.fillRect(limX - 2, 168, 4, 26)

  // Footer info.
  c.textAlign = 'left'
  c.fillStyle = '#dde6e2'
  c.font = '600 21px system-ui, sans-serif'
  c.fillText(nextName.slice(0, 26), 24, 222)
  c.textAlign = 'right'
  c.fillStyle = '#ffd17a'
  c.font = '700 22px "DejaVu Sans Mono", monospace'
  c.fillText(`★${score} ${grade}`, 486, 222)
  d.map.needsUpdate = true
}

function drawRetroScreen(
  d: ReturnType<typeof makeDisplay>,
  kmh: number,
  lim: number,
  notch: string,
  doorsOpen: boolean,
  tripped: boolean,
) {
  const c = d.ctx
  c.fillStyle = '#2d3933'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#9aa08c'
  c.lineWidth = 8
  c.strokeRect(4, 4, 504, 248)

  // Classic circular analog speedometer dial (0..80 km/h).
  const cx = 138, cy = 132, r = 98
  c.fillStyle = '#141715'
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill()
  c.strokeStyle = '#c8b88a'; c.lineWidth = 6; c.stroke()

  for (let v = 0; v <= 80; v += 10) {
    const a = Math.PI * 0.75 + (v / 80) * Math.PI * 1.5
    const x1 = cx + Math.cos(a) * (r - 12), y1 = cy + Math.sin(a) * (r - 12)
    const x2 = cx + Math.cos(a) * (r - 24), y2 = cy + Math.sin(a) * (r - 24)
    c.strokeStyle = v > lim ? '#e05252' : '#eae6d4'
    c.lineWidth = 3
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke()
    c.fillStyle = '#eae6d4'
    c.font = '700 18px "DejaVu Sans Mono", monospace'
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(String(v), cx + Math.cos(a) * (r - 40), cy + Math.sin(a) * (r - 40))
  }
  // Red sweeping needle.
  const na = Math.PI * 0.75 + Math.min(80, kmh) / 80 * Math.PI * 1.5
  c.strokeStyle = '#ff4238'; c.lineWidth = 5; c.lineCap = 'round'
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(na) * (r - 22), cy + Math.sin(na) * (r - 22)); c.stroke()
  c.fillStyle = '#c8b88a'; c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2); c.fill()

  // Classic Soviet ALS speed lamps row (0 / 40 / 60 / 72).
  const lamps = [0, 40, 60, 72]
  c.font = '800 22px "DejaVu Sans Mono", monospace'
  lamps.forEach((v, i) => {
    const lx = 285 + i * 54, ly = 66
    const active = lim === v || (v === 0 && tripped)
    c.fillStyle = active ? (v === 0 ? '#ff3b30' : v === 40 ? '#f5b700' : '#4ce075') : '#1c2420'
    c.beginPath(); c.arc(lx, ly, 22, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#8b8f7e'; c.lineWidth = 3; c.stroke()
    c.fillStyle = active ? '#111' : '#7f877f'
    c.fillText(v === 0 ? '0' : String(v), lx, ly + 1)
  })

  // Brass label plates.
  c.fillStyle = '#1d2420'; c.fillRect(268, 118, 212, 46)
  c.fillStyle = doorsOpen ? '#ffbe4f' : '#6cff9a'
  c.font = '700 20px system-ui, sans-serif'
  c.fillText(doorsOpen ? 'DVERİ / QAPI AÇIQ' : 'QAPILAR BAĞLI', 374, 142)

  c.fillStyle = '#191d1b'; c.fillRect(268, 178, 212, 46)
  c.fillStyle = '#f2e8cc'
  c.font = '800 26px "DejaVu Sans Mono", monospace'
  c.fillText(`81-717 · ${notch}`, 374, 202)
  d.map.needsUpdate = true
}

function addBox(p: T.Object3D, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  p.add(mesh)
  return mesh
}

export function createCabRig(scene: T.Scene): CabRig {
  const root = new T.Group()
  root.visible = false
  root.renderOrder = 10
  scene.add(root)

  const deskMat = new T.MeshBasicMaterial({ color: 0x1b2126 })
  const trimMat = new T.MeshBasicMaterial({ color: 0x3a434a })
  const frameMat = new T.MeshBasicMaterial({ color: 0x0e1114 })
  const leverMetal = new T.MeshBasicMaterial({ color: 0xbac2c9 })
  const leverGrip = new T.MeshBasicMaterial({ color: 0x111417 })
  const stopCapMat = new T.MeshBasicMaterial({ color: 0xe02828 })
  const doorLedMat = new T.MeshBasicMaterial({ color: 0x5cff9a, toneMapped: false })
  const alsLedMat = new T.MeshBasicMaterial({ color: 0x36c767, toneMapped: false })
  const lampIndMat = new T.MeshBasicMaterial({ color: 0xfff0b5, toneMapped: false })

  // Subtle panoramic windscreen frame (keeps center >80% clear).
  const frame = new T.Group()
  root.add(frame)
  for (const s of [-1, 1]) {
    const p = addBox(frame, frameMat, s * 0.96, 1.72, -0.78, 0.065, 1.05, 0.06)
    p.rotation.z = s * 0.06
  }
  addBox(frame, frameMat, 0, 2.22, -0.78, 2.02, 0.055, 0.06)
  addBox(frame, frameMat, 0, 1.32, -0.84, 1.98, 0.06, 0.08)

  // Angled driver's console desk (sits clearly above #cabHud with unobstructed tunnel ahead).
  const desk = new T.Group()
  desk.position.set(0, 1.39, -0.76)
  desk.rotation.x = 0.2
  root.add(desk)
  addBox(desk, deskMat, 0, -0.09, 0.02, 1.88, 0.16, 0.44)
  addBox(desk, trimMat, 0, 0.002, -0.18, 1.86, 0.025, 0.06)

  // Center live LCD / analog dial instrument display (mounted cleanly on front of bezel).
  const screen = makeDisplay()
  const scrGroup = new T.Group()
  scrGroup.position.set(0.02, 0.095, -0.04)
  scrGroup.rotation.x = -0.32
  desk.add(scrGroup)
  addBox(scrGroup, trimMat, 0, 0, -0.015, 0.45, 0.235, 0.024)
  const scrMesh = new T.Mesh(new T.PlaneGeometry(0.42, 0.21), screen.mat)
  scrMesh.position.z = 0.002
  scrGroup.add(scrMesh)

  // Animated traction/brake controller lever (kontroller T3..N..X3).
  const leverBase = addBox(desk, trimMat, -0.34, 0.015, -0.01, 0.12, 0.04, 0.22)
  void leverBase
  const leverPivot = new T.Group()
  leverPivot.position.set(-0.34, 0.02, -0.01)
  desk.add(leverPivot)
  addBox(leverPivot, leverMetal, 0, 0.09, 0, 0.018, 0.18, 0.018)
  const grip = addBox(leverPivot, leverGrip, 0, 0.18, 0, 0.11, 0.032, 0.036)
  addBox(leverPivot, trimMat, 0, 0.18, 0.019, 0.04, 0.014, 0.004)

  // Right-side emergency brake mushroom button + glowing indicator lamps.
  const stopBtn = new T.Mesh(new T.CylinderGeometry(0.036, 0.032, 0.036, 16), stopCapMat)
  stopBtn.position.set(0.37, 0.022, 0.02)
  desk.add(stopBtn)
  const stopRing = new T.Mesh(new T.CylinderGeometry(0.046, 0.046, 0.014, 16), trimMat)
  stopRing.position.set(0.37, 0.006, 0.02)
  desk.add(stopRing)

  const ledGeo = new T.SphereGeometry(0.014, 10, 8)
  const doorLed = new T.Mesh(ledGeo, doorLedMat)
  doorLed.position.set(0.32, 0.025, -0.08)
  const alsLed = new T.Mesh(ledGeo, alsLedMat)
  alsLed.position.set(0.37, 0.025, -0.08)
  const lampLed = new T.Mesh(ledGeo, lampIndMat)
  lampLed.position.set(0.42, 0.025, -0.08)
  desk.add(doorLed, alsLed, lampLed)

  // Animated windscreen wiper arm parked horizontally along bottom edge when off.
  const wiperPivot = new T.Group()
  wiperPivot.position.set(0.32, 1.44, -0.82)
  root.add(wiperPivot)
  addBox(wiperPivot, frameMat, 0, 0.21, 0, 0.011, 0.42, 0.011)
  addBox(wiperPivot, frameMat, 0, 0.3, 0.005, 0.018, 0.3, 0.008)

  // Lightweight additive headlight beam pool & soft cone ahead of train (0 GPU lights!).
  const beamGeo = new T.PlaneGeometry(3.2, 42)
  beamGeo.rotateX(-Math.PI / 2)
  const beamCanvas = document.createElement('canvas')
  beamCanvas.width = 128; beamCanvas.height = 256
  const bCtx = beamCanvas.getContext('2d')!
  const bGrad = bCtx.createLinearGradient(0, 256, 0, 0)
  bGrad.addColorStop(0, 'rgba(255,250,230,0.22)')
  bGrad.addColorStop(0.55, 'rgba(240,245,255,0.08)')
  bGrad.addColorStop(1, 'rgba(240,245,255,0)')
  bCtx.fillStyle = bGrad
  bCtx.beginPath()
  bCtx.moveTo(40, 256); bCtx.lineTo(88, 256); bCtx.lineTo(128, 0); bCtx.lineTo(0, 0); bCtx.closePath()
  bCtx.fill()
  const beamTex = new T.CanvasTexture(beamCanvas)
  const beamMat = new T.MeshBasicMaterial({
    map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
  })
  const beamFloor = new T.Mesh(beamGeo, beamMat)
  beamFloor.position.set(0, -0.62, -22)
  root.add(beamFloor)

  // Side volumetric wall-wash planes inside tunnels.
  const coneGeo = new T.PlaneGeometry(2.8, 38)
  coneGeo.rotateX(-Math.PI / 2)
  const coneMat = new T.MeshBasicMaterial({
    map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, opacity: 0.45,
  })
  const coneMid = new T.Mesh(coneGeo, coneMat)
  coneMid.position.set(0, 0.9, -20)
  coneMid.rotation.x = 0.04
  root.add(coneMid)

  let lastStyle: TrainModel | '' = ''

  const applyStyle = (style: TrainModel) => {
    if (lastStyle === style) return
    lastStyle = style
    if (style === '81-717') {
      deskMat.color.setHex(0x3a4a43)   // classic Soviet green-grey steel desk
      trimMat.color.setHex(0x6e7568)   // warm grey-olive steel trim
      leverGrip.color.setHex(0x7c1f1f) // vintage bakelite maroon handle
      grip.scale.set(0.68, 1.35, 1.35)
    } else {
      deskMat.color.setHex(0x1b2126)   // modern dark graphite 81-765 console
      trimMat.color.setHex(0x3a434a)
      leverGrip.color.setHex(0x111417) // modern T-bar controller
      grip.scale.set(1, 1, 1)
    }
    screen.lastKey = ''
  }

  return {
    root,
    update(trackX: number, dir: number, baseYaw: number, t: number) {
      const show = driver.active && driver.cameraMode === 0
      root.visible = show
      if (!driver.active) return
      root.position.set(trackX, 0, dir * (driver.front + 0.65))
      root.rotation.set(0, baseYaw, 0)
      if (!show) return

      applyStyle(driver.model)
      // Throttle/brake lever forward (+X) / back (-T).
      leverPivot.rotation.x = -driver.leverAnim * 0.24
      // Depress emergency brake button in T3.
      stopBtn.position.y = driver.notch === -3 ? 0.011 : 0.022
      // Wiper parks flat along bottom-right glass edge (1.45 rad) and sweeps across when on.
      const sweep = driver.wiperOn ? 0.5 - 0.5 * Math.cos(driver.wiperPhase) : 0
      wiperPivot.rotation.z = -1.42 + sweep * 2.55
      // Headlight beam & tunnel intensity boost.
      const inTunnel = Math.abs(driver.front) > 51
      beamFloor.visible = driver.headlightOn
      coneMid.visible = driver.headlightOn && inTunnel
      beamMat.opacity = inTunnel ? (driver.model === '81-717' ? 0.72 : 0.92) : 0.24
      // Instrument LEDs.
      doorLedMat.color.setHex(driver.doorsOpen ? 0xffb347 : 0x5cff9a)
      const kmh = Math.round(driver.speed * 3.6)
      const speedWarn = driver.alsTripped || kmh > driver.alsLimitKmh + 2
      alsLedMat.color.setHex(speedWarn ? (Math.floor(t * 6) % 2 === 0 ? 0xff3b30 : 0x550000) : 0x36c767)
      lampIndMat.color.setHex(driver.headlightOn ? 0xfff0b5 : 0x26292c)

      const st = currentStation()
      const route = st.routes[driver.track]
      const nextName = driver.front < 37.5 ? st.fullName : route.nextName
      const key = `${driver.model}|${kmh}|${driver.alsLimitKmh}|${driver.notch}|${driver.doorsOpen}|${driver.alsTripped}|${nextName}|${driver.score}`
      if (key !== screen.lastKey) {
        screen.lastKey = key
        if (driver.model === '81-717') {
          drawRetroScreen(screen, kmh, driver.alsLimitKmh, notchLabel(driver.notch), driver.doorsOpen, driver.alsTripped)
        } else {
          drawModernScreen(screen, kmh, driver.alsLimitKmh, notchLabel(driver.notch), driver.doorsOpen, driver.alsTripped, nextName, driver.score, driverGrade())
        }
      }
    },
  }
}
