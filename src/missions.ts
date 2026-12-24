import { currentStation, STATIONS, type StationId } from './stations'
import type { driver } from './driver'

type Result = { stars:number, seconds:number, score:number, error:number, stops:number, als:number, faults:number }
type Run = {
  route:StationId[], track:number, key:string, limit:number, elapsed:number,
  served:number, opened:boolean, error:number, score:number, als:number, faults:number
}

function clock(seconds:number) {
  return Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0')
}
function best(key:string):Result|undefined {
  try {
    const r = JSON.parse(localStorage.getItem(key) || 'null')
    if (r && [1,2,3].includes(r.stars) && Number.isFinite(r.seconds) && Number.isFinite(r.score)) return r
  } catch { /* storage blocked */ }
}
const stars = (n:number) => '★'.repeat(n) + '☆'.repeat(3-n)
const duration = (stops:number) => stops * 90
const stopCount = (n:number) => n + (n===1?' stop':' stops')

export function createMissions(d:typeof driver, atPlatform:()=>boolean, rateStop:()=>number) {
  const button = document.querySelector<HTMLButtonElement>('#missionBtn')!
  const card = document.getElementById('missionCard')!
  // A dialog in the middle of the screen, not inside the cab HUD's layout.
  document.body.append(card)
  let run:Run|undefined
  let picking = false, offered = false
  let choices:StationId[] = []
  let origin:StationId, track:number
  const keyFor = (id:StationId) => `bakuMetro.mission.v1.${origin}.${track}.${id}`
  const ready = () => !d.switching && !d.speed && atPlatform()

  function close() {
    picking = false
    choices = []
    card.hidden = true
    button.disabled = !!run
    button.innerHTML = '<kbd>I</kbd> Driver missions'
  }
  function show(title:string, content:string) {
    document.exitPointerLock?.()
    card.innerHTML = `<button class="mission-close" aria-label="Close">×</button><strong>${title}</strong>${content}`
    card.hidden = false
  }
  function toggle() {
    if (!d.active || run) return
    if (!card.hidden) return close()
    picking = true
    origin = currentStation().id
    track = d.track
    offered = ready()
    if (!offered) return show('Driver missions','<p>Bring the train to a stop at a platform to begin a mission.</p>')
    let id = origin
    while (choices.length < 3) {
      const next:StationId = STATIONS[id].routes[track].nextStation
      if (next === id) break
      choices.push(next)
      if (origin==='xatai') break // Shuttle ends at the interchange.
      id = next
    }
    const rows = choices.map((dest,i) => {
      const record = best(keyFor(dest))
      return `<button data-stops="${i+1}"><b>${i+1}</b><span>${STATIONS[dest].fullName}
        <small>${stopCount(i+1)} · ${clock(duration(i+1))}${record?` · Best ${stars(record.stars)} ${clock(record.seconds)}`:''}</small></span></button>`
    }).join('')
    show('Driver missions', choices.length
      ? '<p>Call at every station on the route: open the doors fully with <kbd>O</kbd>, then close them before departure.</p>' + rows
      : '<p>This is the terminus. Change direction with <kbd>Q</kbd> to see the available missions.</p>')
  }
  function start(n:number) {
    if (!choices[n-1] || !ready() || origin!==currentStation().id || track!==d.track) return
    d.approachTripped = false
    run = {route:[origin,...choices.slice(0,n)], track, key:keyFor(choices[n-1]), limit:duration(n),
      elapsed:0, served:0, opened:false, error:0, score:d.score, als:d.violations, faults:d.doorViolations}
    close()
  }
  function beats(old:Result|undefined, result:Result) {
    if (!old || result.stars!==old.stars) return !old || result.stars>old.stars
    return result.score===old.score ? result.seconds<old.seconds : result.score>old.score
  }
  function finish(reason='') {
    if (!run) return
    const r = run
    run = undefined
    close()
    const seconds = Math.ceil(r.elapsed), error = r.error / Math.max(1,r.served)
    const als = d.violations-r.als, faults = d.doorViolations-r.faults
    const score = Math.max(0,d.score-r.score)
    const rating = reason ? 0 : !als && !faults && error<=4.5 ? 3 : als+faults<=1 && error<=10 ? 2 : 1
    const result:Result = {stars:rating,seconds,error,score,stops:r.served,als,faults}
    let saved = false
    if (rating && beats(best(r.key),result)) {
      try { localStorage.setItem(r.key,JSON.stringify(result)); saved=true } catch { /* storage blocked */ }
    }
    show(reason || 'Mission complete', `
      ${STATIONS[r.route[0]].name} → ${STATIONS[r.route.at(-1)!].name}
      <div class="mission-stars">${stars(rating)}${saved?' · New personal best':''}</div>
      <dl><dt>Time</dt><dd>${clock(seconds)} / ${clock(r.limit)}</dd>
      <dt>Mean stop error</dt><dd>${r.served?error.toFixed(1)+' m':'—'}</dd>
      <dt>ALS violations</dt><dd>${als}</dd><dt>Door faults</dt><dd>${faults}</dd>
      <dt>Mission score</dt><dd>${score} pts</dd></dl>`)
  }

  function step(dt:number, pastPlatform:boolean) {
    const id = currentStation().id
    if (!run) {
      if (picking && (id!==origin || d.track!==track || offered!==ready())) {
        close()
        if (ready()) toggle()
      }
      return
    }
    const r = run
    r.elapsed = Math.min(r.limit,r.elapsed+dt)
    if (r.elapsed>=r.limit) return finish('Mission failed: time limit exceeded')
    const next = r.route[r.served+1]
    if (d.track!==r.track || (id!==r.route[r.served] && id!==next)) return finish('Mission failed: the train left the route')
    let hint = ''
    if (id===next && !d.switching) {
      if (pastPlatform) return finish('Mission failed: '+STATIONS[next].name+' was not served')
      if (ready() || (r.opened && !d.doorsOpen && atPlatform())) {
        if (d.doorsOpen && d.doorAnim===1) r.opened = true
        hint = r.opened ? (d.doorsOpen?'Close the doors <kbd>O</kbd>':'Doors closing') : d.doorsOpen?'Doors opening':'Open the doors <kbd>O</kbd>'
        if (r.opened && !d.doorsOpen && d.doorAnim===0) {
          r.error += rateStop()
          r.opened = false
          if (++r.served===r.route.length-1) return finish()
          hint = 'Clear to depart'
        }
      } else r.opened = false
    }
    const left = r.route.length-1-r.served
    const text = `Destination: ${STATIONS[r.route.at(-1)!].name} · ${stopCount(left)} remaining · ${clock(Math.ceil(r.limit-r.elapsed))}${hint?' · '+hint:''}`
    if (button.innerHTML!==text) button.innerHTML = text
  }
  button.onclick = toggle
  card.onclick = e => {
    e.stopPropagation()
    const target = (e.target as HTMLElement).closest('button')
    if (target?.dataset.stops) start(Number(target.dataset.stops))
    else if (target) close()
  }
  function key(code:string) {
    if (code==='KeyI') toggle()
    else if (code==='Escape' && !card.hidden) close()
    else if (choices.length && /^Digit[123]$/.test(code)) start(Number(code.slice(-1)))
    else return false
    return true
  }
  close()
  return {step,key, reset(){run=undefined;close()}, get active(){return !!run}}
}
