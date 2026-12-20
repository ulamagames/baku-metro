import * as T from 'three'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import { bentPosition } from './materials'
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
  // The CCTV monitor's material, for a live camera picture.
  cctv: T.MeshBasicMaterial
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h * 2
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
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
  const routeText = `NEXT: ${nextName}`
  let routeFont = 18
  while (c.measureText(routeText).width > 404 && routeFont > 12) {
    c.font = `700 ${--routeFont}px system-ui, sans-serif`
  }
  c.fillText(routeText, 34, 76, 404)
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
      const x = 24 + ci * 45, y = 162 + ri * 40
      c.fillStyle = '#090d10'; c.fillRect(x-3,y-3,42,34)
      c.fillStyle = col; c.fillRect(x,y,36,28)
      c.fillStyle = 'rgba(255,255,255,.32)'; c.fillRect(x+2,y+2,32,2)
      if (col !== '#333b44') {
        c.fillStyle = '#142028'; c.font = 'bold 11px Arial'
        c.fillText((ri ? ['S','D','ST','T','Q','K','B','A','R','V','','C','M','+','−','0'] :
          ['1','2','3','','','4','','','5','6','','','7','','8',''])[ci],x+18,y+15)
      }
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
  c.fillText(doorsOpen ? 'DOORS OPEN' : 'DOORS CLOSED', 128, 30)
  // Five car columns surrounded by the diagnostic monitor's soft keys.
  for (let col=0;col<5;col++) {
    const x=24+col*38
    c.fillStyle='#c5d4e1'; c.font='bold 11px monospace'
    c.fillText(String(col+1),x+16,49)
    for (let row=0;row<10;row++) {
      c.fillStyle = row<2 && doorsOpen ? '#ffbe3d' : row===6 && !kmh ? '#e6a825' : '#49c95d'
      c.fillRect(x,56+row*13,33,10)
    }
  }
  c.strokeStyle='#97a6b1'; c.lineWidth=1.5
  for (let i=0;i<10;i++) {
    c.strokeRect(226,42+i*17,14,13)
    c.strokeRect(23+i*20,225,16,15)
  }
  c.fillStyle='#c8d6e0'; c.font='bold 15px monospace'
  c.fillText('750 V   ·   8.0 bar',117,208)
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
  c.fillText('CAM 2  CAR 1', 6, 14)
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
    c.fillStyle = '#3b434a'; c.font = '600 12px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
    for (const k of [0, 2, 4, 6, 8, 10]) {
      const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5
      c.fillText(String(k), cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24))
    }
    c.font = '600 11px Arial'; c.fillText('bar', cx, cy + 26)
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
  cv.width = w * 2; cv.height = h * 2
  const ctx = cv.getContext('2d')!
  ctx.scale(2, 2)
  draw(ctx)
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
  // Split along the beam so it follows the tunnel's curves (bend in materials.ts).
  const beamGeo = new T.PlaneGeometry(3.2, 42, 1, 24)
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
  const beamMat = new MeshBasicNodeMaterial({
    map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
  })
  beamMat.positionNode = bentPosition()
  const beamFloor = new T.Mesh(beamGeo, beamMat)
  beamFloor.position.set(0, -0.62, -22)
  root.add(beamFloor)
  const coneGeo = new T.PlaneGeometry(2.8, 38, 1, 24)
  coneGeo.rotateX(-Math.PI / 2)
  const coneMat = new MeshBasicNodeMaterial({
    map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, opacity: 0.45,
  })
  coneMat.positionNode = bentPosition()
  const coneMid = new T.Mesh(coneGeo, coneMat)
  coneMid.position.set(0, 0.9, -20); coneMid.rotation.x = 0.04
  root.add(coneMid)

  // ===================== 1. MODERN 81-765 "MOSKVA" CAB =====================
  const modG = new T.Group()
  root.add(modG)
  const housing = solid(0x2b2f34)
  const shellGrey = solid(0x9ba1a7)   // cool sculpted fiberglass
  const shellTop = solid(0xadb3b9)    // subtle highlight top surface
  const shellDark = solid(0x4b5259)   // recessed shadow apron
  const fasciaMat = solid(0x1b2025)   // matte charcoal control face
  const cabWall = solid(0xd9d9d5)     // cab interior, in the dim cab light
  const cabCeil = solid(0xb5b9be)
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
    // Side entrance and quarter light. Local +z runs back towards the saloon.
    const side = new T.Group()
    side.position.x = x
    side.scale.x = s
    modG.add(side)
    const wall = (y:number,z:number,h:number,w:number) =>
      addBox(side,cabWall,0,y,z,.10,h,w)
    wall(.59,.04,1.18,2.80)
    wall(2.38,.04,.38,2.80)
    for (const [z,w] of [[-1.26,.20],[-.46,.46],[.96,.96]]) wall(1.685,z,1.02,w)
    for (const [z,w] of [[-.925,.47],[.125,.71]]) {
      const pane = new T.Mesh(new T.PlaneGeometry(w,1.01), sideGlass)
      pane.position.set(-.032,1.685,z)
      pane.rotation.y=-Math.PI/2
      side.add(pane)
      for(const edge of [-1,1]) {
        addBox(side,rubber,-.05,1.685,z+edge*(w/2-.023),.042,1.04,.05)
        addBox(side,rubber,-.05,1.685+edge*.49,z,.042,.055,w)
      }
    }
    addBox(side,rubber,-.06,1.69,.125,.035,.041,.68)
    for(const z of [-.306,.56]) addBox(side,seam,-.052,1.19,z,.009,2.26,.013)
    addBox(side,seam,-.052,2.32,.127,.01,.012,.88)
    addBox(side,cabCeil,-.084,2.39,.127,.11,.15,1.02)
    for(const y of [.84,.95,1.06]) addCyl(side,chrome,.027,.027,.04,24,-.078,y,-.227,0,0,Math.PI/2)
    addBox(side,chrome,-.11,.95,-.145,.032,.026,.19)
    addBox(side,rubber,-.07,.131,.125,.06,.025,.86)
    addBox(side,cabCeil,-.065,1.31,.99,.05,2.22,.80)
    addBox(side,cabWall,-.097,1.31,.99,.025,2.19,.77)
    addBox(side,blackGrip,-.12,1.16,.72,.03,.12,.025)
  }
  // Rear service bulkhead, equipment lockers, louvres and recessed access door.
  addBox(modG,cabWall,0,1.24,1.43,2.56,2.48,.10)
  for (const x of [-.87,.87]) {
    addBox(modG,seam,x,1.29,1.37,.69,2.23,.04)
    addBox(modG,cabWall,x,1.29,1.343,.68,2.21,.035)
    for(const y of [.7,1.84]) addCyl(modG,chrome,.021,.021,.018,20,x-Math.sign(x)*.26,y,1.313,Math.PI/2)
    for(let i=0;i<8;i++) addBox(modG,seam,x,.31+i*.024,1.321,.45,.011,.01)
  }
  addBox(modG,seam,0,1.16,1.35,.90,2.21,.065)
  addBox(modG,cabWall,0,1.16,1.313,.866,2.18,.05)
  addBox(modG,rubber,0,1.59,1.28,.54,.78,.035)
  addBox(modG,solid(0x33414c),0,1.59,1.258,.48,.72,.016)
  addBox(modG,chrome,.33,1.04,1.26,.045,.21,.042)
  addBox(modG,chrome,.254,1.04,1.217,.18,.03,.045)
  addBox(modG,rubber,0,.108,1.26,2.46,.09,.05)
  const switches = makeFasciaPlate(320,480,c=>{
    c.fillStyle='#191e22'; c.fillRect(0,0,320,480)
    c.fillStyle='#d7cfac'; c.fillRect(213,24,78,55)
    c.fillStyle='#0c1012'; c.fillRect(19,24,160,55)
    for(let j=0;j<6;j++) for(let i=0;i<6;i++){
      const x=36+i*49,y=124+j*59
      c.fillStyle='#bebfbb'; c.fillRect(x-16,y-16,32,32)
      c.fillStyle=j===0?['#83f6be','#ffc04b','#387db7','#15191d','#15191d','#15191d'][i]:'#101519'
      c.beginPath(); c.arc(x,y,13,0,Math.PI*2); c.fill()
      c.fillStyle='#dde1dd'; c.fillRect(x-10,y+20,20,3)
      if(j) c.fillRect(x-2,y-10,4,10)
    }
  })
  const breakers = new T.Mesh(new T.PlaneGeometry(.59,.88),switches)
  breakers.rotation.y=Math.PI/2
  breakers.position.set(-1.149,1.77,.99)
  modG.add(breakers)
  addBox(modG,rubber,-1.16,2.30,.99,.14,.13,.23,0,0,-.32)
  addCyl(modG,cabWall,.062,.08,.07,24,-1.066,2.42,.47)
  addCyl(modG,blackGrip,.043,.023,.047,24,-1.066,2.37,.47)
  // Adjustable seat, padded armrests and blue side bolsters.
  const seat = new T.Group()
  seat.position.set(.35,0,.20)
  modG.add(seat)
  const fabric=solid(0x565e67), blue=solid(0x239cc6)
  const pad=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0)=>{
    const cushion=new T.Mesh(new RoundedBoxGeometry(w,h,d,4,Math.min(w,h,d)*.42),m)
    cushion.position.set(x,y,z); cushion.rotation.x=tilt; seat.add(cushion)
  }
  addBox(seat,rubber,0,.132,0,.58,.085,.56)
  addCyl(seat,chrome,.065,.085,.41,24,0,.36,0)
  for(let i=0;i<5;i++) addBox(seat,housing,0,.56+i*.043,0,.38,.034,.34)
  pad(rubber,0,.793,0,.59,.10,.55)
  pad(fabric,0,.87,0,.54,.13,.56)
  pad(fabric,0,1.269,.302,.51,.79,.15,.14)
  pad(rubber,0,1.271,.39,.47,.75,.075,.14)
  pad(fabric,0,1.78,.374,.40,.236,.18,.14)
  for(const s of [-1,1]){
    pad(blue,s*.235,.886,0,.103,.133,.55)
    pad(blue,s*.225,1.26,.251,.113,.73,.167,.14)
    pad(blue,s*.192,1.78,.374,.04,.20,.158,.14)
    addBox(seat,housing,s*.316,1.02,.173,.04,.30,.053)
    pad(rubber,s*.316,1.17,0,.086,.068,.425)
  }
  addBox(modG,solid(0x343c47),0,.043,.03,2.54,.086,2.80)
  addBox(modG,chrome,.23,.189,-.51,.81,.055,.42,.22)
  for(const x of [.06,.39]){
    addBox(modG,rubber,x,.25,-.51,.145,.05,.23,.28)
    for(let k=-3;k<=3;k++) addBox(modG,seam,x,.279-k*.007,-.51+k*.025,.128,.007,.011,.28)
  }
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
  addBox(modG, cabCeil, 0, 2.52, .04, 2.60, 0.10, 2.82)
  addBox(modG, solid(0xe9eef2), 0, 2.465, -0.20, 0.50, 0.01, 0.9)
  addBox(modG, cabWall, 0, 0.62, -1.36, 2.60, 1.24, 0.10)
  // Two red fire extinguishers on the right-hand wall.
  const red = solid(0xc0262b)
  const labelBand=solid(0xf2f1eb)
  for (const y of [.88,1.53]) {
    addCyl(modG,red,.089,.089,.414,32,1.12,y,-.458)
    addCyl(modG,red,.035,.089,.047,32,1.12,y+.228,-.458)
    addCyl(modG,chrome,.02,.02,.06,20,1.12,y+.268,-.458)
    addBox(modG,rubber,1.12,y+.30,-.414,.028,.02,.14,-.26)
    addBox(modG,labelBand,1.031,y,-.458,.009,.247,.106)
    for(const offset of [-.11,.11]) addCyl(modG,blue,.095,.095,.025,32,1.12,y+offset,-.458)
    const hose=new T.CatmullRomCurve3([[y+.278,-.46],[y+.24,-.57],[y+.11,-.60],[y-.14,-.575]].map(([h,z])=>new T.Vector3(1.10,h,z)))
    modG.add(new T.Mesh(new T.TubeGeometry(hose,20,.011,8),rubber))
  }

  // Console body: front section across the cab and a wing to the driver's left.
  addBox(modG, shellGrey, CX, 0.52, -0.98, 1.81, 0.92, 0.38)

  // Instrument tier, tilted up towards the driver, in three angled sections.
  const tier = (x: number, z: number, ry: number) => {
    const g = new T.Group()
    g.position.set(CX + x, 1.25, -1.17 + z)
    g.rotation.order = 'YXZ'
    g.rotation.set(-0.55, ry, 0)
    modG.add(g)
    return g
  }
  const wingL = tier(-0.66, 0.16, 0.55)
  const mid = tier(0, 0, 0)
  // The main display, diagnostics and gauges share a single fascia plane.
  // Separate rotations made their edges overlap and broke the continuous visor.
  const wingR = new T.Group()
  wingR.position.x = 0.68
  mid.add(wingR)
  addBox(wingL, housing, 0, 0, -0.04, 0.50, 0.31, 0.10)
  addBox(wingL, fasciaMat, 0, 0, 0.012, 0.47, 0.29, 0.01)
  addBox(mid, housing, 0.27, 0, -0.04, 1.40, 0.31, 0.10)
  addBox(mid, fasciaMat, 0.27, 0, 0.012, 1.37, 0.29, 0.01)
  // Each visor follows its housing and meets the adjoining section at the seam.
  addBox(mid, housing, 0.27, 0.158, -0.04, 1.42, 0.025, 0.15)
  addBox(mid, shellTop, 0.27, 0.178, -0.03, 1.44, 0.018, 0.17)
  addBox(wingL, housing, 0, 0.158, -0.04, 0.50, 0.025, 0.15)
  addBox(wingL, shellTop, 0, 0.178, -0.03, 0.52, 0.018, 0.17)
  // Close the wedge between the angled CCTV wing and the straight fascia.
  // Joining transformed edges keeps the seam sealed along its entire height.
  const joinSections = (leftX: number, rightX: number, bottom: number, top: number, back: number, front: number, material: T.Material) => {
    wingL.updateMatrix(); mid.updateMatrix()
    const vertices: number[] = []
    for (const [section, x] of [[wingL, leftX], [mid, rightX]] as const) {
      for (const [y, z] of [[bottom, back], [bottom, front], [top, front], [top, back]]) {
        const v = new T.Vector3(x, y, z).applyMatrix4(section.matrix)
        vertices.push(v.x, v.y, v.z)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setIndex([
      0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5,
      1, 5, 6, 1, 6, 2, 0, 3, 7, 0, 7, 4,
      0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7,
    ])
    const flat = geo.toNonIndexed()
    geo.dispose()
    flat.computeVertexNormals()
    modG.add(new T.Mesh(flat, material))
  }
  joinSections(0.22, -0.40, -0.148, 0.155, -0.08, 0.008, fasciaMat)
  joinSections(0.23, -0.42, 0.169, 0.187, -0.10, 0.045, shellTop)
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
  screen(wingR, mDiag.mat, 0.23, 0.23, -0.09, 0.01)
  screen(wingR, mMano.mat, 0.11, 0.22, 0.16, 0.01)

  const cable = (parent: T.Group, points: number[][], radius: number) => {
    const path = new T.CatmullRomCurve3(points.map(([x,y,z]) => new T.Vector3(x,y,z)))
    parent.add(new T.Mesh(new T.TubeGeometry(path, 32, radius, 8), blackGrip))
  }
  cable(mid, [[-.36,0,.025],[-.35,0,.11],[-.26,.045,.15],[-.18,.12,.16]], .004)
  addCyl(mid, blackGrip, .014,.011,.06,20,-.16,.14,.16,0,0,-.78)
  addCyl(mid, rubber, .018,.018,.045,20,-.36,0,.045,Math.PI/2)
  for (const x of [-.398,.396,.735,.935]) for (const y of [-.128,.128])
    addCyl(mid, chrome, .006,.006,.005,12,x,y,.02,Math.PI/2)

  // Lower deck on the console top: emergency mushroom and door buttons on
  // the left, the controller in the middle, the signal buttons on the right.
  const deckPlate = new T.Group()
  deckPlate.position.set(CX, 1.10, -0.88)
  deckPlate.rotation.x = 0.10
  modG.add(deckPlate)
  // In plan the console wraps around the seat, with a deeper shelf for the radio.
  const outline = new T.Shape()
  outline.moveTo(-1.12,.39)
  outline.lineTo(.98,.39)
  outline.lineTo(.98,-.23)
  outline.quadraticCurveTo(.98,-.31,.86,-.31)
  outline.bezierCurveTo(.70,-.31,.77,-.205,.57,-.205)
  outline.lineTo(-.12,-.205)
  outline.bezierCurveTo(-.38,-.205,-.31,-.41,-.56,-.41)
  outline.lineTo(-1.04,-.41)
  outline.quadraticCurveTo(-1.12,-.41,-1.12,-.32)
  outline.closePath()
  const desk = new T.Mesh(new T.ExtrudeGeometry(outline, {
    depth:.105, bevelSize:.018, bevelThickness:.018, bevelSegments:5,
  }), shellTop)
  desk.rotation.x = -Math.PI/2
  desk.position.y = -.123
  deckPlate.add(desk)

  // Layout coordinates are millimetres from the rear left corner of each insert.
  const white = 0xe5edf0, dark = 0x171a1e
  const capMaterials = new Map<number,T.Material>()
  function insert(left: number, width: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const mat = makeFasciaPlate(width, 320, c => {
      c.fillStyle = '#22292e'; c.fillRect(0,0,width,320)
      c.strokeStyle = '#d0d7d9'; c.lineWidth = 2.5
      c.beginPath(); c.roundRect(6,6,width-12,308,16); c.stroke()
      for (const x of [13,width-13]) for (const y of [13,307]) {
        c.fillStyle = '#adb6ba'; c.beginPath(); c.arc(x,y,4,0,Math.PI*2); c.fill()
        c.fillStyle = '#353b40'; c.fillRect(x-3,y-1,6,2)
      }
      c.textAlign = 'center'; c.font = '600 10px Arial'; c.fillStyle = '#eff3f4'
      draw(c)
    })
    const face = new T.Mesh(new T.PlaneGeometry(width/1000,.32),mat)
    face.rotation.x = -Math.PI/2
    face.position.set(left+width/2000,.002,.014)
    deckPlate.add(face)
  }
  function key(x:number, y:number, color:number, r=17) {
    const z=y/1000-.146
    if (!capMaterials.has(color)) capMaterials.set(color, solid(color))
    addCyl(deckPlate, chrome,(r+4)/1000,(r+6)/1000,.006,24,x,.005,z)
    addCyl(deckPlate, capMaterials.get(color)!,r/1000,(r+1)/1000,.009,24,x,.012,z)
  }
  insert(-.476,320,c=>{
    c.fillText('EMERG BRAKE',99,48); c.fillText('MODE',234,48)
    c.fillText('DOORS',161,153); c.fillText('LEFT',161,233); c.fillText('RIGHT',247,233)
  })
  key(-.377,93,0xd32920,24)
  addCyl(deckPlate,red,.034,.026,.023,32,-.377,.028,-.053)
  key(-.242,93,dark,22)
  addBox(deckPlate,blackGrip,-.242,.024,-.053,.011,.022,.048,0,-.45)
  for (const [x,y,col] of [[70,194,dark],[161,194,white],[247,194,white],[119,268,dark],[247,268,white]])
    key(-.476+x/1000,y,col,21)

  insert(-.156,330,()=>{})
  const modLever = new T.Group()
  modLever.position.set(.009,.003,.018)
  deckPlate.add(modLever)
  for (const x of [-.06,.078])
    addCyl(deckPlate, housing,.083,.083,.116,48,x,-.031,.018,0,0,Math.PI/2)
  const scale = makeFasciaPlate(116,160,c=>{
    c.fillStyle='#161b20'; c.fillRect(0,0,116,160)
    c.font='bold 12px Arial'; c.fillStyle='#f0f2f4'
    for(let i=0;i<7;i++) {
      c.fillRect(6,19+i*20,12,2); c.fillText(notchLabel(3-i),24,24+i*20)
    }
  })
  // Project the seven notch markings along the curved face, towards the seat.
  const band = new T.PlaneGeometry(.116,.16,1,32)
  const pos = band.getAttribute('position')
  for (let i=0;i<pos.count;i++) {
    const angle = .26 - pos.getY(i)*10
    pos.setXYZ(i,pos.getX(i),.084*Math.cos(angle),.084*Math.sin(angle))
  }
  band.computeVertexNormals()
  const arc = new T.Mesh(band,scale)
  arc.position.set(.078,-.031,.018)
  deckPlate.add(arc)
  addCyl(modLever,blackGrip,.011,.014,.123,24,0,.061,0)
  addCyl(modLever,blackGrip,.021,.021,.132,32,0,.124,0,0,0,Math.PI/2)
  for(const x of [-.065,.065]) addCyl(modLever,housing,.022,.022,.006,24,x,.124,0,0,0,Math.PI/2)

  const rows = [[white,white,dark,white,0xf5ae19,dark],
    [0x28bcb1,0xf5ae19,dark,0xe12925,0xe12925,0xe12925]]
  insert(.174,434,c=>{
    c.fillText('CONTROL',100,42); c.fillText('SIGNAL',315,42)
    c.fillText('DOORS',80,125); c.fillText('BRAKE',315,125)
    c.fillText('BACKUP',51,222); c.fillText('LIGHT',381,222)
  })
  rows.forEach((row,i)=>row.forEach((color,j)=>key(.225+j*.066,80+i*86,color,19)))
  key(.225,260,dark,21); key(.555,260,white,21)
  insert(.608,260,c=>{
    c.fillText('COMMS',130,38); c.fillText('AUDIO',166,138)
  })
  for(const x of [.686,.782]) for(const y of [87,178,254]) key(x,y,y===254?dark:white,y===87?24:17)
  const handset = new T.Group()
  handset.position.set(.889,.041,.002)
  handset.rotation.y=-.21
  deckPlate.add(handset)
  addBox(handset,blackGrip,0,.012,0,.051,.04,.26)
  for(const z of [-.112,.112]) addBox(handset,rubber,0,0,z,.078,.077,.074)
  cable(deckPlate,[[.865,.046,.134],[.869,.019,.223],[.81,.014,.253],[.735,.015,.212],[.647,.005,.158]],.008)

  const phone = new T.Group()
  phone.position.set(-.759,.031,.202)
  phone.rotation.y=.52
  deckPlate.add(phone)
  addBox(phone,rubber,0,0,0,.416,.056,.19)
  const keypad = makeFasciaPlate(386,160,c=>{
    c.fillStyle='#22292f'; c.fillRect(0,0,386,160)
    c.fillStyle='#a6d1df'; c.fillRect(26,31,154,76)
    c.fillStyle='#224251'; c.font='bold 18px monospace'; c.fillText('01   RADIO',39,76)
    for(let j=0;j<4;j++) for(let i=0;i<5;i++){
      c.fillStyle=i===4?'#769794':'#d5dbde'
      c.fillRect(211+i*33,17+j*34,24,22)
      c.fillStyle='#121820'; c.font='bold 12px Arial'
      c.fillText(String((i+j*5)%10),219+i*33,33+j*34)
    }
  })
  const kp = new T.Mesh(new T.PlaneGeometry(.386,.16),keypad)
  kp.rotation.x=-Math.PI/2; kp.position.y=.029; phone.add(kp)

  // Windscreen wiper: parked neatly along bottom glass edge, sweeps cleanly across the view on [K].
  const modWiper = new T.Group()
  modWiper.position.set(0.30, 1.48, -1.26)
  modG.add(modWiper)
  addBox(modWiper, rubber, 0, 0.29, 0, 0.014, 0.58, 0.014)
  addBox(modWiper, chrome, 0, 0.42, 0.008, 0.022, 0.34, 0.008)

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
  retWiper.position.set(0.32, 1.48, -1.26)
  retG.add(retWiper)
  addBox(retWiper, rubber, 0, 0.28, 0, 0.014, 0.56, 0.014)
  addBox(retWiper, rSilver, 0, 0.40, 0.008, 0.022, 0.32, 0.008)

  return {
    root,
    cctv: mCctv.mat,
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
