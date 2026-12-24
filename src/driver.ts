import { createMissions } from './missions'
import { currentStation, stationState } from './stations'

// Driver's Cab Mode controller (81-765 "Moskva" & classic retro 81-717).
// Notch scale: -3 (full brake T3) .. 0 (coast N) .. +3 (full power X3).
export const STOP_Z = 49.5
// The cab hands over to the next station far down the tunnel, so a run
// between stations is about 900 m, as on the real line.
export const TUNNEL_EXIT_Z = 470
export const TUNNEL_ENTER_Z = -440
const MAX_SPEED = 20 // 72 km/h (m/s)
const NOTCH_LABELS = ['T3', 'T2', 'T1', 'N', 'X1', 'X2', 'X3']
const MODEL_KEY = 'bakuMetro.trainModel.v1'
export const CAB_VIEW = { pitch: -0.36, minPitch: -0.62, maxPitch: 0.26 } as const

export type TrainModel = '81-765' | '81-717'
export type CabCameraMode = 0 | 1 | 2 // 0: 3D cab, 1: roof chase, 2: front-3/4 cinematic
const CAMERA_LABELS = ['Cab', 'Exterior', 'Cinematic']

function loadTrainModel(): TrainModel {
  try {
    const v = localStorage.getItem(MODEL_KEY)
    return v === '81-717' ? '81-717' : '81-765'
  } catch {
    return '81-765'
  }
}

export const driver = {
  active: false,
  track: 0 as 0 | 1,       // 0: left track (x = -10.75, dir +1), 1: right track (x = +10.75, dir -1)
  front: STOP_Z,           // longitudinal position along the active track direction (+STOP_Z = platform stop)
  speed: 0,                // m/s (>= 0)
  notch: 0,                // -3..+3
  doorsOpen: false,
  doorAnim: 0,             // 0..1
  lookYaw: 0,              // gentle glance offset inside cab
  lookPitch: CAB_VIEW.pitch as number,
  lean: 0,                 // -1 (right) .. +1 (left) smooth cab lean/glance maneuver
  touchLean: 0,            // held by mobile ◄ / ► cab buttons
  announcedFor: '' as string,
  arrivedFor: '' as string,
  preloadedFor: '' as string,
  motorPlayed: false,
  switching: false,
  notice: '',
  noticeUntil: 0,
  stopRating: '',
  stopRatingUntil: 0,
  // 3D cockpit, train livery, and external cameras.
  model: loadTrainModel() as TrainModel,
  cameraMode: 0 as CabCameraMode,
  wiperOn: false,
  wiperPhase: 0,
  headlightOn: true,
  leverAnim: 0,
  // ALS-ARS ATP speed-limit supervision and shift rating.
  alsLimitKmh: 40,
  alsOverTimer: 0,
  alsBeepAt: 0,
  alsTripped: false,
  approachTripped: false,
  score: 100,
  stops: 0,
  perfectStops: 0,
  violations: 0,
  doorViolations: 0,
}

function flash(msg: string, sec = 2.4) {
  driver.notice = msg
  driver.noticeUntil = performance.now() + sec * 1000
}

function cue(name: string) {
  window.dispatchEvent(new CustomEvent('metro-cue', {
    detail: { name, x: driver.track === 0 ? -10.75 : 10.75, z: 0, inCar: true },
  }))
}

export function notchLabel(n: number) {
  return NOTCH_LABELS[Math.max(0, Math.min(6, n + 3))]
}

export function cameraModeLabel() {
  return CAMERA_LABELS[driver.cameraMode]
}

export function driverGrade() {
  if (driver.violations === 0 && driver.doorViolations === 0 && driver.score >= 100) return 'S'
  const avg = driver.stops > 0 ? driver.score / Math.max(1, driver.stops) : driver.score
  if (avg >= 85 && driver.violations <= 1) return 'A'
  if (avg >= 55) return 'B'
  return 'C'
}

export function alsSpeedLimitKmh(front = driver.front): number {
  const st = currentStation()
  const route = st.routes[driver.track]
  if (route.nextStation === st.id) {
    if (front >= 28) return 25
    if (front >= -30) return 40
    if (front >= -90) return 60
    return 72
  }
  if (front >= -25 && front <= 75) return 40
  if (front >= -90 && front < -25) return 60
  return 72
}

const platformEnd = 66
export function inPlatformZone() {
  return driver.front >= 18 && driver.front <= platformEnd
}

export function distanceToStop() {
  return STOP_Z - driver.front
}

export function setTrainModel(next: TrainModel) {
  if (driver.model === next) return
  driver.model = next
  try { localStorage.setItem(MODEL_KEY, next) } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('metro-train-model', { detail: next }))
  flash(next === '81-717' ? 'Train: Classic blue 81-717 (retro)' : 'Train: Modern purple 81-765 "Moskva"')
}

export function toggleTrainModel() {
  setTrainModel(driver.model === '81-765' ? '81-717' : '81-765')
}

export function cycleCabCamera() {
  if (!driver.active) return
  driver.cameraMode = ((driver.cameraMode + 1) % 3) as CabCameraMode
  flash(`Camera: ${cameraModeLabel()}`, 1.5)
}

export function toggleWiper() {
  if (!driver.active) return
  driver.wiperOn = !driver.wiperOn
  flash(driver.wiperOn ? 'Wiper: On' : 'Wiper: Off', 1.4)
}

export function toggleHeadlight() {
  if (!driver.active) return
  driver.headlightOn = !driver.headlightOn
  flash(driver.headlightOn ? 'Headlights: On' : 'Headlights: Off', 1.4)
}

export function enterDriverMode(track: 0 | 1 = 0) {
  driver.active = true
  driver.track = track
  driver.front = STOP_Z
  driver.speed = 0
  driver.notch = 0
  driver.doorsOpen = true
  driver.doorAnim = 1
  driver.lookYaw = 0
  driver.lookPitch = CAB_VIEW.pitch
  driver.lean = 0
  driver.touchLean = 0
  driver.leverAnim = 0
  driver.cameraMode = 0
  driver.announcedFor = ''
  driver.arrivedFor = ''
  driver.preloadedFor = ''
  driver.motorPlayed = false
  driver.stopRating = ''
  driver.alsLimitKmh = alsSpeedLimitKmh(STOP_Z)
  driver.alsOverTimer = 0
  driver.alsTripped = false
  driver.approachTripped = false
  document.body.classList.add('driving')
  document.body.classList.remove('journey')
  flash('Doors open · <kbd>O</kbd> close doors · <kbd>W</kbd> <kbd>S</kbd> drive · <kbd>C</kbd> camera · <kbd>K</kbd> wiper')
}

export function exitDriverMode() {
  missions.reset()
  const summary = driver.stops > 0
    ? `Shift ended · ${driver.score} pts (${driverGrade()}) · ${driver.perfectStops}/${driver.stops} on mark · ${driver.violations} ALS violations`
    : ''
  driver.active = false
  driver.speed = 0
  driver.notch = 0
  driver.doorsOpen = false
  driver.doorAnim = 0
  driver.alsTripped = false
  driver.alsOverTimer = 0
  driver.stopRating = ''
  document.body.classList.remove('driving')
  if (summary) window.dispatchEvent(new CustomEvent('metro-driver-summary', { detail: summary }))
}

export function toggleDriverMode() {
  if (driver.active) exitDriverMode()
  else enterDriverMode(0)
}

export function setNotch(next: number) {
  if (!driver.active) return
  const clamped = Math.max(-3, Math.min(3, next))
  if (driver.alsTripped && clamped > 0) {
    flash('ALS-ARS active — hold brake until below the speed limit', 1.8)
    return
  }
  if (clamped > 0 && (driver.doorsOpen || driver.doorAnim > 0.08)) {
    driver.notch = 0
    driver.doorViolations++
    driver.score = Math.max(0, driver.score - 10)
    flash('Close the doors before departure <kbd>O</kbd> · −10 pts')
    return
  }
  if (clamped !== driver.notch) cue('notch-click')
  driver.notch = clamped
}

export function emergencyBrake() {
  if (!driver.active) return
  driver.notch = -3
  cue('notch-click')
  flash('Emergency brake (T3)!', 1.6)
}

export function toggleDriverDoors() {
  if (!driver.active) return
  if (driver.speed > 0.4) {
    driver.doorViolations++
    driver.score = Math.max(0, driver.score - 10)
    flash('Cannot open doors while moving (−10 pts)')
    return
  }
  if (!driver.doorsOpen && !inPlatformZone()) {
    driver.doorViolations++
    driver.score = Math.max(0, driver.score - 10)
    flash('Doors open only at station platforms (−10 pts)')
    return
  }
  const st = currentStation()
  const route = st.routes[driver.track]
  if (driver.doorsOpen) {
    driver.doorsOpen = false
    driver.notch = 0
    driver.motorPlayed = false
    const key = `${st.id}:${driver.track}`
    if (route.nextStation !== st.id && driver.announcedFor !== key) {
      driver.announcedFor = key
      cue('next-' + route.nextStation)
    }
    flash(route.nextStation === st.id ? 'Terminus · press <kbd>Q</kbd> to change direction' : `Doors closing · ${route.nextName}`)
  } else {
    driver.doorsOpen = true
    driver.notch = 0
    flash(`Doors open · ${st.fullName}`)
  }
}

export function flipDriverDirection() {
  if (!driver.active) return
  if (driver.speed > 0.25 || !inPlatformZone()) {
    flash('Stop at a station to reverse direction')
    return
  }
  driver.track = driver.track === 0 ? 1 : 0
  driver.front = STOP_Z
  driver.notch = 0
  driver.doorsOpen = true
  driver.doorAnim = 1
  driver.announcedFor = ''
  driver.arrivedFor = ''
  driver.preloadedFor = ''
  driver.motorPlayed = false
  driver.alsTripped = false
  driver.alsOverTimer = 0
  const route = currentStation().routes[driver.track]
  flash(`Direction reversed: ${route.terminus}`)
}

export function soundHorn() {
  if (!driver.active) return
  cue('horn')
}

export function switchBranchAt28May() {
  if (!driver.active || stationState.current !== '28may' || driver.speed > 0.3) return
  window.dispatchEvent(new CustomEvent('metro-switch', { detail: { id: 'sahil', reset: false, driverJump: true } }))
  driver.track = 1
  driver.front = STOP_Z
  driver.doorsOpen = true
  driver.doorAnim = 1
  driver.announcedFor = ''
  driver.arrivedFor = ''
  driver.preloadedFor = ''
  driver.alsTripped = false
  driver.alsOverTimer = 0
  flash('Red Line: Sahil · Toward İçərişəhər')
}

function rateStop() {
  const err = Math.abs(STOP_Z - driver.front)
  driver.stops++
  let pts = 0
  if (err <= 4.5) {
    driver.perfectStops++
    pts = 100
    driver.stopRating = `Perfect stop! (±${err.toFixed(1)} m) +100`
  } else if (err <= 10) {
    pts = 60
    driver.stopRating = `Good stop (±${err.toFixed(1)} m) +60`
  } else {
    pts = 20
    driver.stopRating = `Off mark (±${err.toFixed(1)} m) +20`
  }
  if (!driver.approachTripped) {
    pts += 15
    driver.stopRating += ' · Clean ALS +15'
  }
  driver.score += pts
  driver.stopRating += ` · Grade: ${driverGrade()}`
  driver.stopRatingUntil = performance.now() + 4200
  driver.announcedFor = ''
  driver.motorPlayed = false
  driver.approachTripped = false
  return err
}

export const missions = createMissions(driver, inPlatformZone, rateStop)

export function stepDriver(dt: number) {
  if (!driver.active) return
  // Smooth lever animation and optional windscreen wiper sweep.
  driver.leverAnim += (driver.notch - driver.leverAnim) * Math.min(1, dt * 12)
  if (driver.wiperOn) driver.wiperPhase += dt * 3.1
  else if (driver.wiperPhase % (Math.PI * 2) > 0.05) {
    driver.wiperPhase += dt * 3.6
    if (driver.wiperPhase % (Math.PI * 2) < 0.14) driver.wiperPhase = 0
  }

  // Animate plug doors smoothly (~1.4s).
  const targetDoor = driver.doorsOpen ? 1 : 0
  if (driver.doorAnim < targetDoor) driver.doorAnim = Math.min(targetDoor, driver.doorAnim + dt * 0.72)
  else if (driver.doorAnim > targetDoor) driver.doorAnim = Math.max(targetDoor, driver.doorAnim - dt * 0.72)

  if (driver.doorAnim > 0.05 && driver.notch > 0) driver.notch = 0

  const st = currentStation()
  const route = st.routes[driver.track]
  const atTerminus = route.nextStation === st.id && driver.front >= STOP_Z - 0.5 && driver.notch > 0
  if (atTerminus) {
    driver.notch = 0
    driver.speed = 0
    flash('Terminus · press <kbd>Q</kbd> to change direction')
  }

  // ALS-ARS ATP speed-limit supervision.
  const limit = alsSpeedLimitKmh(driver.front)
  driver.alsLimitKmh = limit
  const kmh = driver.speed * 3.6
  const nowMs = performance.now()
  if (kmh > limit + 2) {
    driver.alsOverTimer += dt
    if (nowMs >= driver.alsBeepAt) {
      driver.alsBeepAt = nowMs + 900
      cue('als-beep')
    }
    if (kmh > limit + 5 && driver.alsOverTimer > 1.8 && !driver.alsTripped) {
      driver.alsTripped = true
      driver.approachTripped = true
      driver.notch = -3
      driver.violations++
      driver.score = Math.max(0, driver.score - 25)
      flash(`ALS-ARS: Limit ${limit} km/h exceeded — auto-brake! (−25 pts)`, 3.2)
    }
  } else {
    driver.alsOverTimer = Math.max(0, driver.alsOverTimer - dt * 2)
    if (driver.alsTripped && kmh <= Math.max(0, limit - 5)) {
      driver.alsTripped = false
      flash('ALS-ARS clear — control restored', 1.8)
    }
  }

  // Smooth electric metro traction/braking curve.
  const prevSpeed = driver.speed
  let accel = 0
  if (driver.notch > 0) accel = [0, 0.55, 0.95, 1.38][driver.notch]
  else if (driver.notch < 0) accel = -[0, 0.75, 1.35, 2.25][-driver.notch]
  else if (driver.speed > 0) accel = -0.08

  driver.speed = Math.max(0, Math.min(MAX_SPEED, driver.speed + accel * dt))
  if (prevSpeed < 0.6 && driver.speed >= 0.6 && !driver.motorPlayed) {
    driver.motorPlayed = true
    cue('depart-motor')
  }
  driver.front += driver.speed * dt

  // Mission stops are scored once, when the full door cycle confirms service.
  if (!missions.active && prevSpeed > 0.25 && driver.speed === 0 && inPlatformZone()) rateStop()
  missions.step(dt, driver.front > platformEnd)

  // Preload next station in background as soon as we leave platform.
  if (driver.front > STOP_Z + 2 && route.nextStation !== st.id) {
    const pKey = `${st.id}:${driver.track}`
    if (driver.preloadedFor !== pKey) {
      driver.preloadedFor = pKey
      window.dispatchEvent(new CustomEvent('metro-preload', { detail: route.nextStation }))
    }
  }

  // Real Baku Metro arrival melody + announcement as you pull into station.
  if (driver.front > -120 && driver.front < 10 && driver.speed > 1) {
    const key = `${st.id}:${driver.track}`
    if (driver.arrivedFor !== key) {
      driver.arrivedFor = key
      cue('arrive-' + st.id)
    }
  }

  // Seamless tunnel handoff to next station (preloaded — zero freeze!).
  if (driver.front >= TUNNEL_EXIT_Z && !driver.switching) {
    const next = route.nextStation
    if (next !== st.id) {
      driver.switching = true
      driver.front = TUNNEL_ENTER_Z
      driver.announcedFor = ''
      driver.arrivedFor = ''
      driver.preloadedFor = ''
      window.dispatchEvent(new CustomEvent('metro-switch', {
        detail: { id: next, reset: false, driverJump: true },
      }))
    } else {
      driver.front = TUNNEL_EXIT_Z
      driver.speed = 0
      driver.notch = 0
    }
  }

  if (route.nextStation === st.id && driver.front > STOP_Z + 12) {
    driver.front = STOP_Z + 12
    driver.speed = 0
    driver.notch = 0
    flash('Terminus · press <kbd>Q</kbd> to change direction')
  }
}

export function renderDriverHud() {
  const hud = document.getElementById('cabHud')
  if (!hud || !driver.active) return
  const st = currentStation()
  const route = st.routes[driver.track]
  const kmh = Math.round(driver.speed * 3.6)
  const lim = driver.alsLimitKmh
  const spdEl = document.getElementById('cabSpeed')
  const spdBar = document.getElementById('cabSpeedBar')
  const notchEl = document.getElementById('cabNotch')
  const alsEl = document.getElementById('cabAls')
  const scoreEl = document.getElementById('cabScore')
  const infoEl = document.getElementById('cabInfo')
  const distEl = document.getElementById('cabDist')
  const doorEl = document.getElementById('cabDoor')
  const msgEl = document.getElementById('cabMsg')
  const branchBtn = document.getElementById('cabBranchBtn')
  const camBtn = document.getElementById('cabCamBtn')
  const modelBtn = document.getElementById('cabModelBtn')
  const wiperBtn = document.getElementById('cabWiperBtn')
  const lampBtn = document.getElementById('cabLampBtn')

  if (spdEl) {
    spdEl.textContent = String(kmh).padStart(2, '0')
    spdEl.style.color = kmh > lim + 2 ? '#ff6b6b' : kmh > lim - 3 ? '#ffce56' : '#6cff9a'
  }
  if (spdBar) {
    spdBar.style.width = `${Math.min(100, (kmh / 72) * 100)}%`
    spdBar.style.background = kmh > lim + 2
      ? 'linear-gradient(90deg,#c92a2a,#ff6b6b)'
      : 'linear-gradient(90deg,#1e9b4b,#6cff9a)'
  }
  if (notchEl) {
    notchEl.textContent = notchLabel(driver.notch)
    notchEl.className = 'cab-notch ' + (driver.notch > 0 ? 'pwr' : driver.notch < 0 ? 'brk' : 'neu')
  }
  if (alsEl) {
    alsEl.textContent = `ALS ${lim}`
    alsEl.className = 'cab-als ' + (driver.alsTripped || kmh > lim + 2 ? 'bad' : lim <= 40 ? 'warn' : 'ok')
  }
  if (scoreEl) {
    scoreEl.textContent = `★ ${driver.score} · ${driverGrade()}`
  }
  if (infoEl) {
    const approaching = driver.front < STOP_Z - 12
    const labelText = approaching
      ? `Next: ${st.fullName}`
      : route.nextStation === st.id
        ? `Terminus: ${st.fullName}`
        : `Toward: ${route.nextName}`
    infoEl.textContent = `${labelText}  →  ${route.terminus}`
  }
  if (distEl) {
    const d = STOP_Z - driver.front
    if (d > 5) {
      distEl.textContent = `${Math.round(d)} m`
      distEl.className = 'cab-dist'
    } else if (d >= -4.5) {
      distEl.textContent = 'STOP'
      distEl.className = 'cab-dist ok'
    } else {
      distEl.textContent = `+${Math.round(-d)} m`
      distEl.className = 'cab-dist warn'
    }
  }
  if (doorEl) {
    doorEl.textContent = driver.doorsOpen ? 'DOORS OPEN' : 'DOORS CLOSED'
    doorEl.className = 'cab-door ' + (driver.doorsOpen ? 'open' : 'closed')
  }
  if (msgEl) {
    const now = performance.now()
    const text = now < driver.stopRatingUntil ? driver.stopRating
      : now < driver.noticeUntil ? driver.notice
      : ''
    // Messages are the game's own text, with <kbd> key labels.
    if (msgEl.innerHTML !== text) msgEl.innerHTML = text
    msgEl.classList.toggle('on', !!text)
  }
  if (branchBtn) branchBtn.hidden = !(stationState.current === '28may' && driver.speed < 0.3)
  if (camBtn) camBtn.innerHTML = `<kbd>C</kbd>${cameraModeLabel()}`
  if (modelBtn) modelBtn.textContent = driver.model
  if (wiperBtn) wiperBtn.classList.toggle('active', driver.wiperOn)
  if (lampBtn) lampBtn.classList.toggle('active', driver.headlightOn)
}

export function cabClearSwitch() {
  driver.switching = false
}
