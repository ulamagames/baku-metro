// Multiplayer rooms over WebSocket, no dependencies.
// Each station is a room. A client sends its position ~10 times a second
// and preset emotes (no free text); the server relays the room's state
// ~10 times a second.
//   client → {t:'hi', s:station}
//            {t:'p', s:station, x, y, z, h:yaw, m:moving 0/1, a:aboard 0/1}
//            {t:'e', e:emote index 0..7}
//   server → {t:'w', id}                     your id
//            {t:'s', p:[[id,x,y,z,h,m,a],...]} players in your room
//            {t:'e', id, e}                    someone's emote
import { createHash } from 'node:crypto'

const STATIONS = /^[a-z0-9]{2,16}$/
const MAX_CLIENTS = 3000, ROOM_CAP = 80, EMOTES = 8
const clients = new Set()
let nextId = 1

function send(c, obj) {
  if (c.closed) return
  const data = Buffer.from(JSON.stringify(obj))
  const n = data.length
  const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : null
  if (!head) return
  try { c.sock.write(Buffer.concat([head, data])) } catch { drop(c) }
}
function drop(c) {
  if (c.closed) return
  c.closed = true; clients.delete(c)
  try { c.sock.destroy() } catch {}
}

// Parse client frames (always masked); text and close only, small payloads.
function frames(c, chunk) {
  c.buf = Buffer.concat([c.buf, chunk])
  if (c.buf.length > 8192) return drop(c)
  for (;;) {
    const b = c.buf
    if (b.length < 2) return
    const op = b[0] & 15, masked = b[1] & 128
    let len = b[1] & 127, off = 2
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4 }
    else if (len === 127) return drop(c)
    if (!masked || len > 1024) return drop(c)
    if (b.length < off + 4 + len) return
    const mask = b.subarray(off, off + 4), payload = Buffer.alloc(len)
    for (let i = 0; i < len; i++) payload[i] = b[off + 4 + i] ^ mask[i & 3]
    c.buf = b.subarray(off + 4 + len)
    if (op === 8) return drop(c)
    if (op === 9) { try { c.sock.write(Buffer.from([0x8a, 0])) } catch {} continue }
    if (op !== 1) continue
    let m; try { m = JSON.parse(payload.toString()) } catch { continue }
    message(c, m)
  }
}

const num = (v, lim) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? Math.round(v * 100) / 100 : null
function message(c, m) {
  const now = Date.now()
  if (now - c.window > 1000) { c.window = now; c.count = 0 }
  if (++c.count > 40) return   // flood: ignore the rest of this second
  if ((m.t === 'hi' || m.t === 'p') && typeof m.s === 'string' && STATIONS.test(m.s)) c.room = m.s
  if (m.t === 'p') {
    const x = num(m.x, 200), y = num(m.y, 60), z = num(m.z, 1000), h = num(m.h, 10)
    if (x === null || y === null || z === null || h === null) return
    c.pos = [x, y, z, h, m.m ? 1 : 0, m.a ? 1 : 0]; c.seen = now
  } else if (m.t === 'e' && Number.isInteger(m.e) && m.e >= 0 && m.e < EMOTES && c.room) {
    if (now - c.lastEmote < 1500) return
    c.lastEmote = now
    for (const o of clients) if (o !== c && o.room === c.room) send(o, { t: 'e', id: c.id, e: m.e })
  }
}

export function attachRooms(server) {
  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key']
    if (new URL(req.url, 'http://x').pathname !== '/ws' || !key || clients.size >= MAX_CLIENTS) { sock.destroy(); return }
    const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n')
    sock.setNoDelay(true)
    const c = { id: nextId++, sock, buf: Buffer.alloc(0), room: '', pos: null, seen: 0, closed: false, window: 0, count: 0, lastEmote: 0 }
    clients.add(c)
    sock.on('data', d => frames(c, d))
    sock.on('close', () => drop(c)); sock.on('error', () => drop(c))
    send(c, { t: 'w', id: c.id })
  })
  // Broadcast each room's players ten times a second.
  setInterval(() => {
    const now = Date.now(), rooms = new Map()
    for (const c of clients) {
      if (now - c.seen > 15000 && c.seen) { drop(c); continue }
      if (!c.room || !c.pos) continue
      let r = rooms.get(c.room); if (!r) rooms.set(c.room, r = [])
      if (r.length < ROOM_CAP) r.push([c.id, ...c.pos])
    }
    for (const c of clients) {
      const r = rooms.get(c.room)
      if (r) send(c, { t: 's', p: r.filter(p => p[0] !== c.id) })
    }
  }, 100).unref()
}

export const roomStats = () => clients.size
