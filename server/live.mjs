// Baku Metro live API: players online now and the star count.
// No dependencies. Listens on 127.0.0.1:PORT behind nginx (/api/).
//   POST /api/ping  {id}  heartbeat from an open game tab (every ~25 s)
//   GET  /api/stats       {online, players, stars, starred}  (players: everyone who has played so far)
//   POST /api/leave {id}  the tab is closing
//   POST /api/idea  {text, contact?}  a suggestion for the game (saved, one line of JSON each)
//   POST /api/star        star the game once per visitor (toggle with {on:false})
import { createServer } from 'node:http'
import { attachRooms } from './rooms.mjs'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, existsSync, appendFileSync } from 'node:fs'

const PORT = Number(process.env.PORT || 8977)
const DATA = process.env.DATA || '/var/lib/metro-live/stars.json'
const SALT_FILE = DATA.replace(/[^/]+$/, 'salt')
const IDEAS = DATA.replace(/[^/]+$/, 'ideas.jsonl')
const WINDOW = 60_000
if (!existsSync(SALT_FILE)) writeFileSync(SALT_FILE, randomBytes(32).toString('hex'))
const SALT = readFileSync(SALT_FILE, 'utf8')

const seen = new Map()            // session id -> last ping time
let stars = new Set()             // salted hashes of visitors who starred
let players = new Set()           // salted hashes of everyone who has played
try { const d = JSON.parse(readFileSync(DATA, 'utf8')); stars = new Set(d.stars); players = new Set(d.players || []) } catch {}
const save = () => { writeFileSync(DATA + '.tmp', JSON.stringify({ stars: [...stars], players: [...players] })); renameSync(DATA + '.tmp', DATA) }
// New players are written out at most every 30 s.
let dirty = false
setInterval(() => { if (dirty) { dirty = false; save() } }, 30_000).unref()

const visitor = req => createHash('sha256').update(SALT + (req.headers['x-real-ip'] || req.socket.remoteAddress || '') + (req.headers['user-agent'] || '')).digest('hex').slice(0, 32)
const online = () => { const now = Date.now(); for (const [k, t] of seen) if (now - t > WINDOW) seen.delete(k); return seen.size }
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)) }
const body = (req, max = 512) => new Promise(r => { let s = ''; req.on('data', c => { s += c; if (s.length > max) req.destroy() }); req.on('end', () => { try { r(JSON.parse(s || '{}')) } catch { r({}) } }) })

// Rate limit per IP address, generous enough for a whole school or office
// behind one address (each tab pings ~2.4 times a minute): 600 a minute.
// Counted in fixed one-minute windows so it stays O(1) per request.
const hits = new Map()
const ideaCount = new Map()
const limited = v => { const w = Math.floor(Date.now() / 60_000); const h = hits.get(v); if (!h || h.w !== w) { hits.set(v, { w, n: 1 }); return false } return ++h.n > 600 }
setInterval(() => { const w = Math.floor(Date.now() / 60_000); for (const [k, h] of hits) if (h.w !== w) hits.delete(k); const hr = Math.floor(Date.now() / 3_600_000); for (const k of ideaCount.keys()) if (!k.endsWith(':' + hr)) ideaCount.delete(k) }, 60_000).unref()

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), v = visitor(req)
  if (limited(req.headers['x-real-ip'] || req.socket.remoteAddress || '')) return json(res, 429, { error: 'slow down' })
  // Cap how many tabs are tracked, so a flood of fake ids cannot grow memory.
  if (seen.size > 50_000) online()
  if (url.pathname === '/api/stats' && req.method === 'GET') return json(res, 200, { online: online(), players: players.size, stars: stars.size, starred: stars.has(v) })
  if (url.pathname === '/api/ping' && req.method === 'POST') {
    const { id } = await body(req)
    if (typeof id === 'string' && /^[a-z0-9]{8,40}$/i.test(id) && (seen.size < 50_000 || seen.has(id))) {
      seen.set(id, Date.now())
      // Bots and automated browsers do not count as players.
      const ua = String(req.headers['user-agent'] || '')
      if (!players.has(v) && !/bot|crawl|spider|headless|playwright|curl|python|wget/i.test(ua)) { players.add(v); dirty = true }
    }
    return json(res, 200, { online: online(), players: players.size, stars: stars.size })
  }
  // Sent by the page as it closes, so the player leaves the count at once.
  if (url.pathname === '/api/leave' && req.method === 'POST') {
    const { id } = await body(req)
    if (typeof id === 'string') seen.delete(id)
    return json(res, 200, { online: online() })
  }
  // Suggestions: at most 5 per visitor per hour.
  if (url.pathname === '/api/idea' && req.method === 'POST') {
    const { text, contact } = await body(req, 4096)
    const t = typeof text === 'string' ? text.trim().slice(0, 1500) : ''
    if (t.length < 3) return json(res, 400, { error: 'empty' })
    const h = Math.floor(Date.now() / 3_600_000), k = v + ':' + h
    const n = (ideaCount.get(k) || 0) + 1; ideaCount.set(k, n)
    if (n > 5) return json(res, 429, { error: 'slow down' })
    appendFileSync(IDEAS, JSON.stringify({ at: new Date().toISOString(), text: t, contact: typeof contact === 'string' ? contact.trim().slice(0, 120) : '', who: v.slice(0, 8), lang: String(req.headers['accept-language'] || '').slice(0, 20) }) + '\n')
    return json(res, 200, { ok: true })
  }
  if (url.pathname === '/api/star' && req.method === 'POST') {
    const { on } = await body(req)
    if (on === false) stars.delete(v); else stars.add(v)
    save()
    return json(res, 200, { online: online(), players: players.size, stars: stars.size, starred: stars.has(v) })
  }
  json(res, 404, { error: 'not found' })
})
attachRooms(server)
server.listen(PORT, '127.0.0.1', () => console.log('metro-live on', PORT))
