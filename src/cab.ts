import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { driver, notchLabel, driverGrade } from './driver'
import { currentStation } from './stations'

// 1:1 photo-researched 3D Driver's Cab interiors:
// - 81-765 ("Moskva"): sculpted cool-grey wraparound fiberglass desk, overhanging visor,
//   3 upper screens (CCTV wing, wide arc-speedometer center console + button matrix + gooseneck mic,
//   diagnostics LCD), twin circular white pneumatic gauges, dark white-bordered inset fascia plates,
//   short chrome-stem T-handle lever emerging from a curved detent barrel, color-coded door/brake rings.
// - 81-717 (classic Baku Metro retro): royal-blue steel cabinet, modular warm beige/tan faceplate racks
//   divided by brushed-silver grab handles, red LED speed + 6 classic ALS-ARS lamps (ОЧ/0/40/60/75/80),
//   twin pneumatic manometers, switch guards, horizontal rubber-booted КВ controller lever,
//   and brown bakelite №013 pneumatic brake valve handle on the right.
export type CabRig = {
  root: T.Group
  update: (trackX: number, dir: number, baseYaw: number, t: number) => void
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false })
  return { canvas, ctx, map, mat, lastKey: '' }
}

// Soft studio shading without scene lights: a matcap lit from above-left,
// with a slight rim, so the cab reads as moulded plastic and metal rather
// than flat colour.
let studio: T.Texture | null = null
function matcap() {
  if (studio) return studio
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(100, 86, 10, 128, 128, 128)
  r.addColorStop(0, '#ffffff'); r.addColorStop(0.45, '#d9d9d9'); r.addColorStop(0.85, '#8a8a8a'); r.addColorStop(1, '#bdbdbd')
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256)
  g.fillStyle = r; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill()
  studio = new T.CanvasTexture(c)
  studio.colorSpace = T.SRGBColorSpace
  return studio
}
function solid(color: number) {
  return new T.MeshMatcapMaterial({ color, matcap: matcap() })
}

// Boxes get softly rounded edges, like moulded panels.
const boxes = new Map<string, T.BufferGeometry>()
function boxGeometry(w: number, h: number, d: number) {
  const k = [w, h, d].map(v => v.toFixed(3)).join('/')
  if (!boxes.has(k)) {
    const r = Math.min(0.018, Math.min(w, h, d) * 0.3)
    boxes.set(k, r > 0.002 ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d))
  }
  return boxes.get(k)!
}

function addBox(p: T.Object3D, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(boxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz)
  p.add(mesh)
  return mesh
}

function addCyl(p: T.Object3D, m: T.Material, rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(new T.CylinderGeometry(rt, rb, h, Math.max(seg, 20)), m)
  mesh.position.set(x, y, z)
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz)
  p.add(mesh)
  return mesh
}

// ---------- 81-765 dynamic screens ----------
function draw81765Center(
  d: ReturnType<typeof makeCanvas>,
  kmh: number, lim: number, notch: string, tripped: boolean, nextName: string, score: number, grade: string,
) {
  const c = d.ctx
  c.fillStyle = '#181c20'; c.fillRect(0, 0, 768, 256)
  // Upper dark bezel around digital monitor.
  c.fillStyle = '#0e1318'; c.fillRect(10, 10, 748, 134)
  c.strokeStyle = tripped ? '#ff4d4d' : '#4a5a68'; c.lineWidth = 3; c.strokeRect(10, 10, 748, 134)

  // Left half: 5-car train schematic bar + route info (just like real 81-765 MFDU).
  for (let i = 0; i < 5; i++) {
    c.fillStyle = '#2c4f6b'
    c.fillRect(24 + i * 86, 22, 80, 26)
    c.strokeStyle = '#7bb0d4'; c.lineWidth = 1.5; c.strokeRect(24 + i * 86, 22, 80, 26)
    c.fillStyle = '#e8f4ff'; c.font = '700 13px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(`6500${i + 1}`, 64 + i * 86, 35)
  }
  c.fillStyle = '#12293d'; c.fillRect(24, 58, 424, 34)
  c.fillStyle = '#9fe2ff'; c.font = '700 18px system-ui, sans-serif'; c.textAlign = 'left'
  c.fillText(`NÖVBƏTİ: ${nextName}`.slice(0, 28), 34, 76)
  c.fillStyle = '#142029'; c.fillRect(24, 98, 140, 34)
  c.fillStyle = '#ffd166'; c.font = '800 19px monospace'; c.textAlign = 'center'
  c.fillText(`★${score} · ${grade}`, 94, 116)
  c.fillStyle = tripped ? '#4d1414' : lim <= 40 ? '#4d3a10' : '#123d24'
  c.fillRect(174, 98, 150, 34)
  c.fillStyle = tripped ? '#ff6b6b' : lim <= 40 ? '#ffd43b' : '#6cff9a'
  c.fillText(`ALS ${lim}`, 249, 116)
  c.fillStyle = notch.startsWith('X') ? '#17482a' : notch.startsWith('T') ? '#4d1818' : '#283038'
  c.fillRect(334, 98, 114, 34)
  c.fillStyle = '#fff'; c.fillText(notch, 391, 116)

  // Right half: iconic sweeping white arc speedometer (matches cab_81765_panel1.jpg!).
  const cx = 602, cy = 112, r = 82
  for (let i = 0; i <= 24; i++) {
    const v = (i / 24) * 80
    const a = Math.PI + (i / 24) * Math.PI
    const len = i % 3 === 0 ? 15 : 8
    c.strokeStyle = v <= kmh ? (kmh > lim + 2 ? '#ff5a5f' : '#6cff9a') : v > lim ? '#9e4444' : '#ced6de'
    c.lineWidth = i % 3 === 0 ? 4 : 2
    c.beginPath()
    c.moveTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len))
    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    c.stroke()
  }
  c.fillStyle = kmh > lim + 2 ? '#ff6b6b' : '#f2f7fa'
  c.font = '800 58px "DejaVu Sans Mono", monospace'
  c.textAlign = 'center'
  c.fillText(String(kmh).padStart(2, '0'), cx, cy - 8)
  c.fillStyle = '#8fa0ad'; c.font = '700 13px sans-serif'
  c.fillText('km/h', cx, cy + 20)

  // Lower button matrix (2 rows of real illuminated orange/red/green/blue square buttons).
  const row1 = ['#e88a25','#e88a25','#e88a25','#333b44','#333b44','#e88a25','#333b44','#333b44','#28a745','#28a745','#333b44','#333b44','#e88a25','#333b44','#28a745','#333b44']
  const row2 = ['#28a745','#333b44','#e63946','#e63946','#f4c430','#f4c430','#e63946','#e63946','#28a745','#28a745','#333b44','#e63946','#28a745','#2274e5','#2274e5','#f2f2f2']
  const rows = [row1, row2]
  rows.forEach((cols, ri) => {
    cols.forEach((col, ci) => {
      c.fillStyle = col
      c.fillRect(24 + ci * 45, 162 + ri * 40, 36, 28)
      c.strokeStyle = '#0a0c0e'; c.lineWidth = 2; c.strokeRect(24 + ci * 45, 162 + ri * 40, 36, 28)
    })
  })
  d.map.needsUpdate = true
}

function draw81765Diag(d: ReturnType<typeof makeCanvas>, doorsOpen: boolean, kmh: number) {
  const c = d.ctx
  c.fillStyle = '#121820'; c.fillRect(0, 0, 256, 256)
  c.strokeStyle = '#4e5d6a'; c.lineWidth = 4; c.strokeRect(3, 3, 250, 250)
  c.fillStyle = '#c8d6e0'; c.font = '700 18px sans-serif'; c.textAlign = 'center'
  c.fillText(doorsOpen ? 'QAPILAR AÇIQ' : 'QAPILAR BAĞLI', 128, 30)
  // Green/amber/red matrix bars like the right LCD in cab_81765_panel1.jpg.
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 5; col++) {
      c.fillStyle = row === 0 && doorsOpen ? '#ffbe3d' : row === 5 && kmh > 0 ? '#3ad16c' : row === 2 ? '#e6a825' : '#2fb35a'
      c.fillRect(22 + col * 44, 52 + row * 24, 38, 17)
    }
  }
  c.fillStyle = '#ff6b6b'; c.font = '700 16px monospace'
  c.fillText('750 V  ·  8.0 bar', 128, 224)
  d.map.needsUpdate = true
}

function draw81765Cctv(d: ReturnType<typeof makeCanvas>, doorsOpen: boolean) {
  const c = d.ctx, W = 256, H = 192
  // Platform camera looking back along the train, wide-angle, as on the
  // real monitor: violet car side on the left, platform floor and the
  // station wall on the right, a timestamp overlay.
  c.fillStyle = '#10151b'; c.fillRect(0, 0, W, H)
  const vx = 150, vy = 62
  const sky = c.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#c9c3b6'); sky.addColorStop(1, '#8c867b')
  c.fillStyle = sky; c.fillRect(0, 0, W, 150)
  // Platform floor.
  c.fillStyle = '#a39d92'
  c.beginPath(); c.moveTo(40, 150); c.lineTo(W, 150); c.lineTo(W, 100); c.lineTo(vx, vy); c.closePath(); c.fill()
  c.fillStyle = '#e0d8c4'
  c.beginPath(); c.moveTo(40, 150); c.lineTo(70, 150); c.lineTo(vx, vy); c.closePath(); c.fill()
  // Train side: violet body, window band, doors.
  c.fillStyle = '#5a3aa6'
  c.beginPath(); c.moveTo(0, 8); c.lineTo(vx - 4, vy - 14); c.lineTo(vx - 4, vy + 6); c.lineTo(40, 150); c.lineTo(0, 150); c.closePath(); c.fill()
  c.fillStyle = '#1b2230'
  c.beginPath(); c.moveTo(0, 30); c.lineTo(vx - 4, vy - 8); c.lineTo(vx - 4, vy - 2); c.lineTo(0, 78); c.closePath(); c.fill()
  for (let i = 0; i < 5; i++) {
    const f = i / 5, x = f * (vx - 4), w = 18 * (1 - f) + 2
    c.fillStyle = doorsOpen ? '#2a2f3a' : '#3d74d8'
    c.fillRect(x, 26 + f * (vy - 34), w, 110 * (1 - f) + 14)
  }
  // Station wall with pylons and lamps.
  for (let i = 0; i < 6; i++) {
    const f = i / 6, x = W - f * (W - vx)
    c.fillStyle = '#7d766a'; c.fillRect(x - 10 * (1 - f) - 2, 20 + f * 30, 12 * (1 - f) + 2, 90 * (1 - f) + 12)
  }
  c.fillStyle = 'rgba(255,248,220,.8)'
  for (let i = 0; i < 6; i++) c.fillRect(90 + i * 22, 8 + i * 6, 14 - i * 2, 3)
  // Slight vignette and scan noise for a camera feed.
  const v = c.createRadialGradient(W / 2, 80, 40, W / 2, 80, 170)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)')
  c.fillStyle = v; c.fillRect(0, 0, W, 150)
  for (let y = 0; y < 150; y += 3) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y, W, 1) }
  c.fillStyle = '#e8eef2'; c.font = '700 10px monospace'
  c.fillText('CAM 2  VAQON 1', 6, 14)
  c.fillText(new Date().toTimeString().slice(0, 8), W - 54, 14)
  // Bezel row of call buttons under the picture.
  c.fillStyle = '#0e1216'; c.fillRect(0, 150, W, 42)
  for (let i = 0; i < 12; i++) {
    c.fillStyle = i % 3 === 2 ? '#28a745' : '#f4c430'
    c.beginPath(); c.arc(16 + i * 20, 171, 6, 0, Math.PI * 2); c.fill()
  }
  d.map.needsUpdate = true
}

function drawManometers(d: ReturnType<typeof makeCanvas>, kmh: number, horiz = false) {
  const c = d.ctx
  const W = horiz ? 320 : 160, H = horiz ? 160 : 320
  c.fillStyle = '#1e2226'; c.fillRect(0, 0, W, H)
  for (let idx = 0; idx < 2; idx++) {
    const cx = horiz ? 80 + idx * 160 : 80
    const cy = horiz ? 80 : 80 + idx * 160
    const r = 64
    c.fillStyle = '#eef0f2'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#6c737a'; c.lineWidth = 6; c.stroke()
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5
      c.strokeStyle = k >= 8 ? '#d63031' : '#1e272e'; c.lineWidth = k % 2 === 0 ? 3 : 1.5
      c.beginPath()
      c.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12))
      c.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3))
      c.stroke()
    }
    const val = idx === 0 ? 0.76 : 0.42 + (kmh > 0 ? 0.14 : -0.1)
    const na = Math.PI * 0.75 + val * Math.PI * 1.5
    c.strokeStyle = idx === 0 ? '#1e272e' : '#c0392b'; c.lineWidth = 4
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16)); c.stroke()
    c.fillStyle = '#2d3436'; c.beginPath(); c.arc(cx, cy, 6, 0, Math.PI * 2); c.fill()
  }
  d.map.needsUpdate = true
}

function makeFasciaPlate(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  draw(cv.getContext('2d')!)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return new T.MeshBasicMaterial({ map: tex, toneMapped: false })
}

// ---------- 81-717 dynamic rack ----------
function draw81717AlsRack(d: ReturnType<typeof makeCanvas>, kmh: number, lim: number, tripped: boolean) {
  const c = d.ctx
  c.fillStyle = '#b3a585'; c.fillRect(0, 0, 512, 160)
  c.strokeStyle = '#6f644d'; c.lineWidth = 5; c.strokeRect(4, 4, 504, 152)
  // Red 2-digit LED readout window.
  c.fillStyle = '#181312'; c.fillRect(32, 34, 82, 54)
  c.fillStyle = kmh > lim + 2 ? '#ff4238' : '#ff8c2b'
  c.font = '800 44px "DejaVu Sans Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(String(kmh).padStart(2, '0'), 73, 62)
  c.fillStyle = '#2a241b'; c.font = '700 13px sans-serif'; c.fillText('СКОРОСТЬ КМ/Ч', 73, 108)

  // Classic 6 ALS lamps row: ОЧ / 0 / 40 / 60 / 75 / 80 (exact layout from cab_81717_panel1.jpg!).
  const labels = ['ОЧ', '0', '40', '60', '72', '80']
  labels.forEach((lbl, i) => {
    const lx = 152 + i * 44, ly = 64
    const on = (lbl === '0' && tripped) || (lbl === String(lim)) || (lbl === 'ОЧ' && tripped)
    c.fillStyle = on ? (i <= 1 ? '#ff3b30' : i === 2 ? '#f5b700' : '#4ce075') : '#2c2924'
    c.beginPath(); c.arc(lx, ly, 15, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#5a5343'; c.lineWidth = 2.5; c.stroke()
    c.fillStyle = '#242018'; c.font = '700 13px monospace'; c.fillText(lbl, lx, 96)
  })
  // Small green/amber lamp grid on right.
  const grid = [['ЛКВЦ','ЛН'],['РС','ЛКВД'],['ЛВД','ЛКТ']]
  for (let r = 0; r < 3; r++) for (let col = 0; col < 2; col++) {
    c.fillStyle = '#3e382e'; c.fillRect(410 + col * 42, 26 + r * 36, 36, 26)
    c.fillStyle = '#dad0b8'; c.font = '700 10px sans-serif'; c.fillText(grid[r][col], 428 + col * 42, 39 + r * 36)
  }
  d.map.needsUpdate = true
}

function draw81717LowerPanel(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#b3a585'; c.fillRect(0, 0, w, h)
  c.strokeStyle = '#6f644d'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8)
  // Perforated speaker grille (left).
  c.fillStyle = '#2e2a22'
  for (let y = 78; y < 146; y += 10) for (let x = 28; x < 98; x += 10) {
    c.beginPath(); c.arc(x, y, 2.2, 0, Math.PI * 2); c.fill()
  }
  // Toggle switches, silver button caps & red flip safety guards.
  c.strokeStyle = '#554d3b'; c.lineWidth = 3
  for (const bx of [150, 290, 430]) { c.beginPath(); c.moveTo(bx, 10); c.lineTo(bx, h - 10); c.stroke() }
  const btn = (x: number, y: number, r: number, col: string) => {
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#4a4336'; c.lineWidth = 2.5; c.stroke()
  }
  btn(205, 58, 12, '#28a745'); btn(240, 58, 12, '#e63946'); btn(205, 108, 14, '#e0e3e6'); btn(255, 108, 14, '#e0e3e6')
  btn(335, 62, 13, '#f5b700'); btn(375, 62, 13, '#28a745'); btn(335, 112, 13, '#1f2326'); btn(375, 112, 13, '#1f2326')
  btn(468, 52, 14, '#d63031'); btn(468, 96, 12, '#f5b700')
  // Red switch flip guards.
  for (const [gx, gy] of [[318, 138], [398, 138], [456, 138], [486, 138]]) {
    c.fillStyle = '#b91c1c'; c.fillRect(gx - 7, gy - 14, 14, 24)
  }
  // Small LCD car number window.
  c.fillStyle = '#53685c'; c.fillRect(36, 26, 74, 26)
  c.fillStyle = '#d4e6da'; c.font = '700 16px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText('0103', 73, 40)
}

export function createCabRig(scene: T.Scene): CabRig {
  const root = new T.Group()
  root.visible = false
  root.renderOrder = 10
  scene.add(root)

  // Shared additive headlight beam pool & soft cone ahead of train (0 GPU lights!).
  const beamGeo = new T.PlaneGeometry(3.2, 42)
  beamGeo.rotateX(-Math.PI / 2)
  const beamCanvas = document.createElement('canvas')
  beamCanvas.width = 128; beamCanvas.height = 256
  const bCtx = beamCanvas.getContext('2d')!
  const bGrad = bCtx.createLinearGradient(0, 256, 0, 0)
  bGrad.addColorStop(0, 'rgba(255,250,230,0.24)')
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
  const coneGeo = new T.PlaneGeometry(2.8, 38)
  coneGeo.rotateX(-Math.PI / 2)
  const coneMat = new T.MeshBasicMaterial({
    map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, opacity: 0.45,
  })
  const coneMid = new T.Mesh(coneGeo, coneMat)
  coneMid.position.set(0, 0.9, -20); coneMid.rotation.x = 0.04
  root.add(coneMid)

  // ===================== 1. MODERN 81-765 "MOSKVA" CAB =====================
  const modG = new T.Group()
  root.add(modG)
  const shellGrey = solid(0x9ba1a7)   // cool sculpted fiberglass
  const shellTop = solid(0xadb3b9)    // subtle highlight top surface
  const shellDark = solid(0x4b5259)   // recessed shadow apron
  const fasciaMat = solid(0x1b2025)   // matte charcoal control face
  const cabWall = solid(0x787f85)     // cab interior, in the dim cab light
  const cabCeil = solid(0x6b7278)
  const rubber = solid(0x16191c)
  const chrome = solid(0xaab2ba)
  const blackGrip = solid(0x0f1215)

  // Laid out after photos of the 81-765 cab: the driver sits right of the
  // centre line (eye 1.75 m, local x +0.35); the light-grey console wraps
  // round him from the front-left: a large CCTV monitor angled on the left
  // wing, the arc-speedometer screen with its button rows in the middle, the
  // diagnostics screen and two round gauges on the right, a lower deck with
  // the emergency mushroom, the controller and button plates, and a keypad
  // telephone low on the left. Light walls, side windows, fire extinguishers.
  const CX = 0.05
  const glassMat = new T.MeshBasicMaterial({ color: 0x0b1016, transparent: true, opacity: 0.12, depthWrite: false })
  const glass = new T.Mesh(new T.PlaneGeometry(2.04, 0.98), glassMat)
  glass.position.set(0, 1.79, -1.31)
  modG.add(glass)
  addBox(modG, rubber, 0, 2.35, -1.31, 2.36, 0.14, 0.08)
  addBox(modG, rubber, 0, 1.27, -1.31, 2.36, 0.06, 0.08)
  const sideGlass = new T.MeshBasicMaterial({ color: 0x0b1016, transparent: true, opacity: 0.18, depthWrite: false })
  const seam = solid(0x6f767c)
  for (const s of [-1, 1]) {
    addBox(modG, rubber, s * 1.10, 1.80, -1.31, 0.16, 1.16, 0.08)
    // Side wall built round a real window opening (1.55-2.15 m, z -1.15..-0.55),
    // so the tunnel shows through it.
    const x = s * 1.28
    addBox(modG, cabWall, x, 0.775, -0.40, 0.10, 1.55, 1.90)
    addBox(modG, cabWall, x, 2.475, -0.40, 0.10, 0.65, 1.90)
    addBox(modG, cabWall, x, 1.85, -1.25, 0.10, 0.60, 0.20)
    addBox(modG, cabWall, x, 1.85, 0.075, 0.10, 0.60, 1.25)
    const pane = new T.Mesh(new T.PlaneGeometry(0.60, 0.60), sideGlass)
    pane.position.set(s * 1.235, 1.85, -0.85); pane.rotation.y = -s * Math.PI / 2
    modG.add(pane)
    // Rubber surround and a rounded-look frame.
    addBox(modG, rubber, s * 1.228, 2.17, -0.85, 0.03, 0.04, 0.66)
    addBox(modG, rubber, s * 1.228, 1.53, -0.85, 0.03, 0.04, 0.66)
    addBox(modG, rubber, s * 1.228, 1.85, -1.17, 0.03, 0.66, 0.04)
    addBox(modG, rubber, s * 1.228, 1.85, -0.53, 0.03, 0.66, 0.04)
    // Panel seams and a grab handle below the window.
    for (const z of [-0.30, 0.30]) addBox(modG, seam, s * 1.228, 1.30, z, 0.005, 2.3, 0.008)
    addBox(modG, seam, s * 1.228, 1.15, -0.40, 0.005, 0.008, 1.88)
    addCyl(modG, chrome, 0.014, 0.014, 0.40, 10, s * 1.19, 1.42, -0.85, Math.PI / 2, 0, 0)
  }
  // Electrical panel with switch rows on the left wall, as in the photos.
  const elec = makeFasciaPlate(256, 512, c => {
    c.fillStyle = '#d9dde0'; c.fillRect(0, 0, 256, 512)
    c.strokeStyle = '#8f969c'; c.lineWidth = 3; c.strokeRect(4, 4, 248, 504)
    for (let r = 0; r < 9; r++) for (let k = 0; k < 4; k++) {
      c.fillStyle = '#2b3036'; c.fillRect(26 + k * 56, 40 + r * 50, 36, 26)
      c.fillStyle = r % 3 === 0 && k === 1 ? '#e63946' : '#f2f4f6'; c.fillRect(38 + k * 56, 44 + r * 50, 12, 18)
    }
  })
  const ep = new T.Mesh(new T.PlaneGeometry(0.34, 0.68), elec)
  ep.position.set(-1.225, 1.05, -0.05); ep.rotation.y = Math.PI / 2
  modG.add(ep)
  // Ceiling: ventilation grilles either side of the light panel.
  const grille = makeFasciaPlate(256, 128, c => {
    c.fillStyle = '#9aa1a7'; c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#5f666c'
    for (let i = 0; i < 16; i++) c.fillRect(10 + i * 15, 12, 8, 104)
  })
  for (const x of [-0.75, 0.75]) {
    const g = new T.Mesh(new T.PlaneGeometry(0.5, 0.25), grille)
    g.position.set(x, 2.468, -0.55); g.rotation.x = Math.PI / 2
    modG.add(g)
  }
  addBox(modG, cabCeil, 0, 2.52, -0.40, 2.60, 0.10, 1.90)
  addBox(modG, solid(0xe9eef2), 0, 2.465, -0.20, 0.50, 0.01, 0.9)
  addBox(modG, cabWall, 0, 0.62, -1.36, 2.60, 1.24, 0.10)
  // Two red fire extinguishers on the right-hand wall.
  const red = solid(0xc0262b)
  for (const [z, y] of [[0.05, 1.15], [0.35, 0.95]] as const) {
    addCyl(modG, red, 0.06, 0.06, 0.40, 14, 1.15, y, z)
    addCyl(modG, blackGrip, 0.02, 0.03, 0.07, 10, 1.15, y + 0.23, z)
    addBox(modG, chrome, 1.21, y, z, 0.02, 0.05, 0.12)
  }

  // Console body: front section across the cab and a wing to the driver's left.
  const mDesk = new T.Group()
  mDesk.position.set(CX, 1.0, -1.0)
  modG.add(mDesk)
  addBox(mDesk, shellGrey, 0, 0, 0, 1.80, 0.16, 0.62)
  addBox(mDesk, shellTop, 0, 0.085, 0.02, 1.78, 0.012, 0.58)
  addBox(mDesk, shellGrey, 0, -0.50, 0.27, 1.76, 0.86, 0.08)
  addBox(mDesk, rubber, 0, 0.075, 0.31, 1.80, 0.035, 0.03)

  // Instrument tier, tilted up towards the driver, in three angled sections.
  const tier = (x: number, z: number, ry: number) => {
    const g = new T.Group()
    g.position.set(CX + x, 1.20, -1.17 + z)
    g.rotation.order = 'YXZ'
    g.rotation.set(-0.55, ry, 0)
    modG.add(g)
    return g
  }
  const wingL = tier(-0.66, 0.16, 0.55)
  const mid = tier(0.0, 0, 0.12)
  const wingR = tier(0.62, -0.02, -0.08)
  const housing = solid(0x2b2f34)
  for (const [g, w] of [[wingL, 0.50], [mid, 0.82], [wingR, 0.54]] as const) {
    addBox(g, housing, 0, 0, -0.04, w, 0.31, 0.10)
    addBox(g, fasciaMat, 0, 0, 0.012, w - 0.03, 0.29, 0.01)
  }
  // One continuous backing and a light-grey visor over the whole tier, so
  // no gaps open between the angled sections.
  addBox(mid, housing, 0, -0.02, -0.10, 2.0, 0.34, 0.05)
  // Visor sitting directly on the housing, with a filler so no gap shows.
  addBox(mid, housing, 0.05, 0.158, -0.06, 1.55, 0.03, 0.16)
  addBox(mid, shellTop, 0.05, 0.170, -0.03, 1.55, 0.025, 0.21)
  addBox(wingL, housing, 0, 0.158, -0.06, 0.50, 0.03, 0.16)
  addBox(wingL, shellTop, 0, 0.170, -0.03, 0.50, 0.025, 0.21)
  // Speaker grille beside the centre screen.
  const speaker = makeFasciaPlate(64, 64, c => {
    c.fillStyle = '#1a1d21'; c.fillRect(0, 0, 64, 64)
    c.fillStyle = '#0a0c0e'
    for (let y = 6; y < 64; y += 7) for (let x = 6; x < 64; x += 7) { c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill() }
  })
  const spk = new T.Mesh(new T.PlaneGeometry(0.07, 0.07), speaker)
  spk.position.set(-0.37, -0.09, 0.02); mid.add(spk)

  const mCenter = makeCanvas(768, 256)
  const mDiag = makeCanvas(256, 256)
  const mCctv = makeCanvas(256, 192)
  const mMano = makeCanvas(160, 320)
  const screen = (g: T.Group, mat: T.Material, w: number, h: number, x: number, y = 0) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat)
    m.position.set(x, y, 0.019)
    g.add(m)
    addBox(g, rubber, x, y, 0.015, w + 0.02, h + 0.02, 0.004)
  }
  screen(wingL, mCctv.mat, 0.38, 0.25, 0)
  screen(mid, mCenter.mat, 0.66, 0.23, 0.04, 0.01)
  screen(wingR, mDiag.mat, 0.26, 0.21, -0.08)
  screen(wingR, mMano.mat, 0.10, 0.22, 0.17)

  // Gooseneck PA microphone between the left wing and the centre screen.
  addCyl(mid, blackGrip, 0.006, 0.006, 0.18, 8, -0.40, 0.08, 0.08, 0.9, 0, 0)
  addCyl(mid, blackGrip, 0.013, 0.013, 0.03, 10, -0.40, 0.13, 0.16, 0.9, 0, 0)

  // Lower deck on the console top: emergency mushroom and door buttons on
  // the left, the controller in the middle, the signal buttons on the right.
  const deckPlate = new T.Group()
  deckPlate.position.set(CX, 1.11, -0.88)
  deckPlate.rotation.x = 0.10
  modG.add(deckPlate)
  const leftPlateMat = makeFasciaPlate(256, 128, c => {
    c.fillStyle = '#1d2227'; c.fillRect(0, 0, 256, 128)
    c.strokeStyle = '#dde3e8'; c.lineWidth = 4; c.strokeRect(6, 6, 244, 116)
    for (const [bx, by] of [[150, 46], [196, 46], [150, 90], [196, 90]]) {
      c.fillStyle = '#c8d0d6'; c.beginPath(); c.arc(bx, by, 12, 0, Math.PI * 2); c.fill()
    }
    c.fillStyle = '#f5b700'; c.fillRect(30, 24, 74, 80)
  })
  const rightPlateMat = makeFasciaPlate(384, 128, c => {
    c.fillStyle = '#1d2227'; c.fillRect(0, 0, 384, 128)
    c.strokeStyle = '#dde3e8'; c.lineWidth = 4; c.strokeRect(6, 6, 372, 116)
    const row = [['#f2f4f6',42],['#28a745',92],['#f5b700',142],['#e63946',192],['#e63946',242],['#e63946',292],['#f2f4f6',342]] as const
    for (const [col, x] of row) {
      c.fillStyle = '#b4bcc4'; c.beginPath(); c.arc(x, 66, 16, 0, Math.PI * 2); c.fill()
      c.fillStyle = col; c.beginPath(); c.arc(x, 66, 11, 0, Math.PI * 2); c.fill()
    }
    for (const x of [92, 192, 292]) {
      c.fillStyle = '#d4dce2'; c.beginPath(); c.arc(x, 32, 8, 0, Math.PI * 2); c.fill()
    }
  })
  const lp = new T.Mesh(new T.PlaneGeometry(0.30, 0.15), leftPlateMat)
  lp.rotation.x = -Math.PI / 2; lp.position.set(-0.36, 0, 0.06); deckPlate.add(lp)
  const rp = new T.Mesh(new T.PlaneGeometry(0.46, 0.15), rightPlateMat)
  rp.rotation.x = -Math.PI / 2; rp.position.set(0.44, 0, 0.02); deckPlate.add(rp)
  // Red emergency-stop mushroom on the yellow pad.
  addCyl(deckPlate, red, 0.03, 0.03, 0.03, 16, -0.43, 0.02, 0.06)
  addCyl(deckPlate, red, 0.045, 0.04, 0.02, 16, -0.43, 0.045, 0.06)

  // Controller: chrome stem and T-grip in a slotted barrel.
  addBox(deckPlate, housing, 0, 0.015, 0.09, 0.20, 0.03, 0.24)
  const quadrant = makeFasciaPlate(128, 160, c => {
    c.fillStyle = '#16191c'; c.fillRect(0, 0, 128, 160)
    c.fillStyle = '#0a0b0d'; c.fillRect(56, 10, 16, 140)
    c.fillStyle = '#d7dde2'; c.font = '700 14px Arial'
    ;['X3', 'X2', 'X1', '0', 'T1', 'T2'].forEach((n, i) => c.fillText(n, n.length > 1 ? 82 : 86, 24 + i * 25))
  })
  const qd = new T.Mesh(new T.PlaneGeometry(0.15, 0.19), quadrant)
  qd.rotation.x = -Math.PI / 2; qd.position.set(0, 0.032, 0.09); deckPlate.add(qd)
  const modLever = new T.Group()
  modLever.position.set(0, 0.035, 0.09)
  deckPlate.add(modLever)
  addCyl(modLever, chrome, 0.008, 0.008, 0.09, 10, 0, 0.045, 0)
  addCyl(modLever, blackGrip, 0.017, 0.015, 0.10, 12, 0, 0.092, 0, 0, 0, Math.PI / 2)

  // Keypad telephone on a low angled panel at the left.
  const phone = new T.Group()
  phone.position.set(CX - 0.78, 0.92, -0.62)
  phone.rotation.order = 'YXZ'
  phone.rotation.set(-0.5, 0.6, 0)
  modG.add(phone)
  addBox(phone, shellGrey, 0, 0, -0.02, 0.36, 0.26, 0.06)
  const keypad = makeFasciaPlate(256, 192, c => {
    c.fillStyle = '#16191c'; c.fillRect(0, 0, 256, 192)
    c.fillStyle = '#9fb7c4'; c.fillRect(20, 16, 120, 56)
    c.fillStyle = '#d7dde2'
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) c.fillRect(24 + k * 40, 88 + r * 24, 30, 16)
  })
  const kp = new T.Mesh(new T.PlaneGeometry(0.22, 0.17), keypad)
  kp.position.set(-0.05, 0, 0.012)
  phone.add(kp)
  addBox(phone, blackGrip, 0.12, 0, 0.03, 0.05, 0.22, 0.05)

  // Windscreen wiper, parked along the bottom of the glass.
  const modWiper = new T.Group()
  modWiper.position.set(0.32, 1.32, -1.29)
  modG.add(modWiper)
  addBox(modWiper, rubber, 0, 0.22, 0, 0.012, 0.44, 0.012)

  // ===================== 2. RETRO 81-717 CAB =====================
  const retG = new T.Group()
  root.add(retG)
  const rBlue = solid(0x24559c)    // iconic Soviet royal-blue steel
  const rTan = solid(0xb3a585)     // warm beige anodized rack face
  const rTanSide = solid(0x867a61)
  const rSilver = solid(0xc2c8ce)
  const rBakelite = solid(0x8a3b22) // №013 brown bakelite valve handle

  for (const s of [-1, 1]) {
    addBox(retG, rBlue, s * 1.10, 1.80, -1.31, 0.16, 1.16, 0.08)
    addBox(retG, rBlue, s * 1.28, 1.40, -0.40, 0.10, 2.80, 1.90)
  }
  addBox(retG, rBlue, 0, 2.35, -1.31, 2.36, 0.14, 0.08)
  addBox(retG, rBlue, 0, 2.52, -0.40, 2.60, 0.10, 1.90)
  // Classic center split-windscreen divider bar.
  addBox(retG, rubber, 0, 1.80, -1.31, 0.06, 1.0, 0.08)
  addBox(retG, rBlue, 0, 0.62, -1.36, 2.60, 1.24, 0.10)
  addBox(retG, rBlue, 0, 1.06, -0.95, 2.36, 0.20, 0.72)
  addBox(retG, rBlue, 0, 0.51, -0.65, 2.30, 0.90, 0.10)

  // Modular dual-tier tan faceplate rack matching cab_81717_panel1.jpg 1:1!
  const rDesk = new T.Group()
  rDesk.position.set(0, 1.22, -1.12)
  rDesk.rotation.x = -0.35
  retG.add(rDesk)
  addBox(rDesk, rBlue, 0, 0.05, -0.10, 2.44, 0.30, 0.24)
  addBox(rDesk, rTanSide, 0, 0.05, -0.02, 1.62, 0.29, 0.14)

  const rAls = makeCanvas(512, 160)
  const rMano = makeCanvas(320, 160)
  const rLowMat = makeFasciaPlate(512, 160, c => draw81717LowerPanel(c, 512, 160))

  const rAlsMesh = new T.Mesh(new T.PlaneGeometry(0.62, 0.135), rAls.mat)
  rAlsMesh.position.set(-0.02, 0.145, 0.055); rAlsMesh.rotation.x = -0.12
  rDesk.add(rAlsMesh)
  const rManoMesh = new T.Mesh(new T.PlaneGeometry(0.24, 0.125), rMano.mat)
  rManoMesh.position.set(0.46, 0.145, 0.055); rManoMesh.rotation.x = -0.12
  rDesk.add(rManoMesh)
  const rLowMesh = new T.Mesh(new T.PlaneGeometry(1.16, 0.14), rLowMat)
  rLowMesh.position.set(0, 0.00, 0.068); rLowMesh.rotation.x = -0.08
  rDesk.add(rLowMesh)

  // Brushed silver rack grab handles between modules.
  for (const hx of [-0.62, -0.34, 0.30, 0.62]) {
    addBox(rDesk, rSilver, hx, 0.145, 0.068, 0.014, 0.11, 0.025)
  }

  // Iconic horizontal rubber-booted КВ controller lever (left beneath rack).
  const retLever = new T.Group()
  retLever.position.set(-0.26, -0.075, 0.14)
  rDesk.add(retLever)
  addCyl(retLever, rubber, 0.036, 0.036, 0.06, 12, 0, 0, 0, 0, 0, Math.PI / 2)
  addCyl(retLever, blackGrip, 0.012, 0.012, 0.19, 10, -0.095, 0, 0.04, 0, -0.38, Math.PI / 2)
  addCyl(retLever, rBakelite, 0.022, 0.022, 0.10, 12, -0.17, 0, 0.07, 0, -0.38, Math.PI / 2)

  // Iconic Soviet №013 brown bakelite brake valve handle (right beneath rack).
  const retBrake = new T.Group()
  retBrake.position.set(0.32, -0.07, 0.16)
  rDesk.add(retBrake)
  addCyl(retBrake, rBakelite, 0.032, 0.04, 0.07, 14, 0, 0, 0)
  addCyl(retBrake, rBakelite, 0.014, 0.018, 0.13, 10, -0.07, 0.02, 0.02, 0, 0, Math.PI / 2)

  const retWiper = new T.Group()
  retWiper.position.set(0.34, 1.32, -1.29)
  retG.add(retWiper)
  addBox(retWiper, rubber, 0, 0.20, 0, 0.01, 0.40, 0.01)

  return {
    root,
    update(trackX: number, dir: number, baseYaw: number, _t: number) {
      const show = driver.active && driver.cameraMode === 0
      root.visible = show
      if (!driver.active) return
      root.position.set(trackX, 0, dir * (driver.front + 0.65))
      root.rotation.set(0, baseYaw, 0)
      if (!show) return

      const retro = driver.model === '81-717'
      modG.visible = !retro
      retG.visible = retro

      // Headlight beam & tunnel lift.
      const inTunnel = Math.abs(driver.front) > 51
      beamFloor.visible = driver.headlightOn
      coneMid.visible = driver.headlightOn && inTunnel
      beamMat.opacity = inTunnel ? (retro ? 0.72 : 0.92) : 0.24

      // Wiper parks flat along bottom edge when off.
      const sweep = driver.wiperOn ? 0.5 - 0.5 * Math.cos(driver.wiperPhase) : 0
      const wRot = -1.42 + sweep * 2.55
      modWiper.rotation.z = wRot
      retWiper.rotation.z = wRot

      const kmh = Math.round(driver.speed * 3.6)
      const st = currentStation()
      const route = st.routes[driver.track]
      const nextName = driver.front < 37.5 ? st.fullName : route.nextName

      if (retro) {
        retLever.rotation.x = -driver.leverAnim * 0.24
        retBrake.rotation.y = driver.notch < 0 ? driver.notch * 0.35 : 0
        const k = `${kmh}|${driver.alsLimitKmh}|${driver.alsTripped}`
        if (k !== rAls.lastKey) {
          rAls.lastKey = k
          draw81717AlsRack(rAls, kmh, driver.alsLimitKmh, driver.alsTripped)
          drawManometers(rMano, kmh, true)
        }
      } else {
        modLever.rotation.x = -driver.leverAnim * 0.28
        const kc = `${kmh}|${driver.alsLimitKmh}|${driver.notch}|${driver.alsTripped}|${nextName}|${driver.score}`
        if (kc !== mCenter.lastKey) {
          mCenter.lastKey = kc
          draw81765Center(mCenter, kmh, driver.alsLimitKmh, notchLabel(driver.notch), driver.alsTripped, nextName, driver.score, driverGrade())
        }
        // The CCTV clock ticks once a second.
        const kd = `${driver.doorsOpen}|${kmh > 0 ? 1 : 0}|${Math.floor(Date.now() / 1000)}`
        if (kd !== mDiag.lastKey) {
          mDiag.lastKey = kd
          draw81765Diag(mDiag, driver.doorsOpen, kmh)
          draw81765Cctv(mCctv, driver.doorsOpen)
          drawManometers(mMano, kmh)
        }
      }
    },
  }
}
