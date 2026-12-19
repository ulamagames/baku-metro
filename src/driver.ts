import { currentStation, stationState } from './stations'

// Driver's Cab Mode controller (81-765 "Moskva" single-train driving across all 20 stations).
// Notch scale: -3 (full brake T3) .. 0 (coast N) .. +3 (full power X3).
export const STOP_Z = 49.5
export const TUNNEL_EXIT_Z = 155
export const TUNNEL_ENTER_Z = -140
const MAX_SPEED = 20 // 72 km/h (m/s)
const NOTCH_LABELS = ['T3', 'T2', 'T1', 'N', 'X1', 'X2', 'X3']

export const driver = {
  active: false,
  track: 0 as 0 | 1,       // 0: left track (x = -10.75, dir +1), 1: right track (x = +10.75, dir -1)
  front: STOP_Z,           // longitudinal position along the active track direction (+STOP_Z = platform stop)
  speed: 0,                // m/s (>= 0)
  notch: 0,                // -3..+3
  doorsOpen: false,
  doorAnim: 0,             // 0..1
  lookYaw: 0,              // gentle glance offset inside cab
  lookPitch: -0.02,
  lean: 0,                 // -1 (right) .. +1 (left) smooth cab lean/glance maneuver
  announcedFor: '' as string,
  arrivedFor: '' as string,
  preloadedFor: '' as string,
  motorPlayed: false,
  switching: false,
  notice: '',
  noticeUntil: 0,
  stopRating: '',
  stopRatingUntil: 0,
}

function flash(msg: string, sec = 2.4) {
  driver.notice = msg
  driver.noticeUntil = performance.now() + sec * 1000
}

export function notchLabel(n: number) {
  return NOTCH_LABELS[Math.max(0, Math.min(6, n + 3))]
}

export function inPlatformZone() {
  return driver.front >= 18 && driver.front <= 66
}

export function distanceToStop() {
  return STOP_Z - driver.front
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
  driver.lookPitch = -0.02
  driver.lean = 0
  driver.announcedFor = ''
  driver.arrivedFor = ''
  driver.preloadedFor = ''
  driver.motorPlayed = false
  driver.stopRating = ''
  document.body.classList.add('driving')
  document.body.classList.remove('journey')
  flash('Qapılar açıqdır — bağlamaq üçün [O], sürmək üçün [W/S]')
}

export function exitDriverMode() {
  driver.active = false
  driver.speed = 0
  driver.notch = 0
  driver.doorsOpen = false
  driver.doorAnim = 0
  driver.stopRating = ''
  document.body.classList.remove('driving')
}

export function toggleDriverMode() {
  if (driver.active) exitDriverMode()
  else enterDriverMode(0)
}

export function setNotch(next: number) {
  if (!driver.active) return
  const clamped = Math.max(-3, Math.min(3, next))
  if (clamped > 0 && (driver.doorsOpen || driver.doorAnim > 0.08)) {
    driver.notch = 0
    flash('Əvvəlcə qapıları bağlayın [O]')
    return
  }
  driver.notch = clamped
}

export function emergencyBrake() {
  if (!driver.active) return
  driver.notch = -3
  flash('Fövqəladə əyləc (T3)!', 1.6)
}

export function toggleDriverDoors() {
  if (!driver.active) return
  if (driver.speed > 0.4) {
    flash('Qapıları açmaq üçün qatarı saxlayın')
    return
  }
  if (!driver.doorsOpen && !inPlatformZone()) {
    flash('Qapılar yalnız stansiya platformasında açılır')
    return
  }
  const st = currentStation()
  const route = st.routes[driver.track]
  if (driver.doorsOpen) {
    // Closing doors: play real next-station announcement.
    driver.doorsOpen = false
    driver.notch = 0
    driver.motorPlayed = false
    const key = `${st.id}:${driver.track}`
    if (route.nextStation !== st.id && driver.announcedFor !== key) {
      driver.announcedFor = key
      window.dispatchEvent(new CustomEvent('metro-cue', {
        detail: { name: 'next-' + route.nextStation, x: driver.track === 0 ? -10.75 : 10.75, z: 0, inCar: true },
      }))
    }
    flash(route.nextStation === st.id ? 'Son stansiya — istiqaməti dəyişmək üçün [Q]' : `Qapılar bağlanır · ${route.nextName}`)
  } else {
    driver.doorsOpen = true
    driver.notch = 0
    flash(`Qapılar açıldı · ${st.fullName}`)
  }
}

export function flipDriverDirection() {
  if (!driver.active) return
  if (driver.speed > 0.25 || !inPlatformZone()) {
    flash('İstiqaməti dəyişmək üçün stansiyada dayanın')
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
  const route = currentStation().routes[driver.track]
  flash(`İstiqamət dəyişdi: ${route.terminus}`)
}

export function soundHorn() {
  if (!driver.active) return
  window.dispatchEvent(new CustomEvent('metro-cue', { detail: { name: 'horn', x: 0, z: 0, inCar: true } }))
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
  flash('Qırmızı xətt: Sahil · İstiqamət İçərişəhər')
}

export function stepDriver(dt: number) {
  if (!driver.active) return
  // Animate plug doors smoothly (~1.4s).
  const targetDoor = driver.doorsOpen ? 1 : 0
  if (driver.doorAnim < targetDoor) driver.doorAnim = Math.min(targetDoor, driver.doorAnim + dt * 0.72)
  else if (driver.doorAnim > targetDoor) driver.doorAnim = Math.max(targetDoor, driver.doorAnim - dt * 0.72)

  // Block propulsion if doors aren't fully closed.
  if (driver.doorAnim > 0.05 && driver.notch > 0) driver.notch = 0

  const st = currentStation()
  const route = st.routes[driver.track]
  const atTerminus = route.nextStation === st.id && driver.front >= STOP_Z - 0.5 && driver.notch > 0
  if (atTerminus) {
    driver.notch = 0
    driver.speed = 0
    flash('Son stansiya! İstiqaməti dəyişmək üçün [Q]')
  }

  // Smooth electric metro traction/braking curve.
  const prevSpeed = driver.speed
  let accel = 0
  if (driver.notch > 0) accel = [0, 0.55, 0.95, 1.38][driver.notch]
  else if (driver.notch < 0) accel = -[0, 0.75, 1.35, 2.25][-driver.notch]
  else if (driver.speed > 0) accel = -0.08 // gentle coast drag in N

  driver.speed = Math.max(0, Math.min(MAX_SPEED, driver.speed + accel * dt))
  if (prevSpeed < 0.6 && driver.speed >= 0.6 && !driver.motorPlayed) {
    driver.motorPlayed = true
    window.dispatchEvent(new CustomEvent('metro-cue', {
      detail: { name: 'depart-motor', x: driver.track === 0 ? -10.75 : 10.75, z: 0, inCar: true },
    }))
  }
  driver.front += driver.speed * dt

  // Evaluate stop accuracy when coming to a halt inside a station platform.
  if (prevSpeed > 0.25 && driver.speed === 0 && inPlatformZone()) {
    const err = Math.abs(STOP_Z - driver.front)
    if (err <= 4.5) driver.stopRating = `Əla dayandı! (±${err.toFixed(1)} m)`
    else if (err <= 10) driver.stopRating = `Yaxşı dayandı (±${err.toFixed(1)} m)`
    else driver.stopRating = `Platformadan kənar (±${err.toFixed(1)} m)`
    driver.stopRatingUntil = performance.now() + 3600
    driver.announcedFor = ''
    driver.motorPlayed = false
  }

  // Preload the next station in the background as soon as we depart the platform
  // so tunnel handoff is instant with zero waiting in the dark.
  if (driver.front > 65 && route.nextStation !== st.id) {
    const pKey = `${st.id}:${driver.track}`
    if (driver.preloadedFor !== pKey) {
      driver.preloadedFor = pKey
      window.dispatchEvent(new CustomEvent('metro-preload', { detail: route.nextStation }))
    }
  }

  // Play real Baku Metro arrival melody + announcement as you pull into the station.
  if (driver.front > -120 && driver.front < 10 && driver.speed > 1) {
    const key = `${st.id}:${driver.track}`
    if (driver.arrivedFor !== key) {
      driver.arrivedFor = key
      window.dispatchEvent(new CustomEvent('metro-cue', {
        detail: { name: 'arrive-' + st.id, x: driver.track === 0 ? -10.75 : 10.75, z: 0, inCar: true },
      }))
    }
  }

  // Seamless tunnel handoff to the next station (NO black fade — continuous cab view!).
  if (driver.front >= TUNNEL_EXIT_Z && !driver.switching) {
    const next = route.nextStation
    if (next !== st.id) {
      driver.switching = true
      driver.front = TUNNEL_ENTER_Z
      driver.announcedFor = ''
      driver.arrivedFor = ''
      window.dispatchEvent(new CustomEvent('metro-switch', {
        detail: { id: next, reset: false, driverJump: true },
      }))
    } else {
      driver.front = TUNNEL_EXIT_Z
      driver.speed = 0
      driver.notch = 0
    }
  }

  // Hard stop at end of terminus tunnel buffer.
  if (route.nextStation === st.id && driver.front > STOP_Z + 12) {
    driver.front = STOP_Z + 12
    driver.speed = 0
    driver.notch = 0
    flash('Son stansiya! İstiqaməti dəyişmək üçün [Q]')
  }
}

export function renderDriverHud() {
  const hud = document.getElementById('cabHud')
  if (!hud || !driver.active) return
  const st = currentStation()
  const route = st.routes[driver.track]
  const kmh = Math.round(driver.speed * 3.6)
  const spdEl = document.getElementById('cabSpeed')
  const spdBar = document.getElementById('cabSpeedBar')
  const notchEl = document.getElementById('cabNotch')
  const infoEl = document.getElementById('cabInfo')
  const distEl = document.getElementById('cabDist')
  const doorEl = document.getElementById('cabDoor')
  const msgEl = document.getElementById('cabMsg')
  const branchBtn = document.getElementById('cabBranchBtn')

  if (spdEl) spdEl.textContent = String(kmh).padStart(2, '0')
  if (spdBar) spdBar.style.width = `${Math.min(100, (kmh / 72) * 100)}%`
  if (notchEl) {
    notchEl.textContent = notchLabel(driver.notch)
    notchEl.className = 'cab-notch ' + (driver.notch > 0 ? 'pwr' : driver.notch < 0 ? 'brk' : 'neu')
  }
  if (infoEl) {
    const approaching = driver.front < STOP_Z - 12
    const labelText = approaching
      ? `Növbəti: ${st.fullName}`
      : route.nextStation === st.id
        ? `Son stansiya: ${st.fullName}`
        : `İstiqamət: ${route.nextName}`
    infoEl.textContent = `${labelText}  →  ${route.terminus}`
  }
  if (distEl) {
    const d = STOP_Z - driver.front
    if (d > 5) {
      distEl.textContent = `${Math.round(d)} m`
      distEl.className = 'cab-dist'
    } else if (d >= -4.5) {
      distEl.textContent = 'DAYANMA'
      distEl.className = 'cab-dist ok'
    } else {
      distEl.textContent = `+${Math.round(-d)} m`
      distEl.className = 'cab-dist warn'
    }
  }
  if (doorEl) {
    doorEl.textContent = driver.doorsOpen ? 'QAPILAR AÇIQ' : 'QAPILAR BAĞLI'
    doorEl.className = 'cab-door ' + (driver.doorsOpen ? 'open' : 'closed')
  }
  if (msgEl) {
    const now = performance.now()
    const text = now < driver.stopRatingUntil ? driver.stopRating
      : now < driver.noticeUntil ? driver.notice
      : ''
    msgEl.textContent = text
    msgEl.classList.toggle('on', !!text)
  }
  if (branchBtn) {
    branchBtn.hidden = !(stationState.current === '28may' && driver.speed < 0.3)
  }
}

export function cabClearSwitch() {
  driver.switching = false
}
