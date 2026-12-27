import '@fontsource/anton/latin-400.css'
import '@fontsource-variable/dm-sans'
import './style.css'
import { newRace, step, ranking, teams, courses, clamp } from './race.js'
import { createWorld } from './world.js'
import { soundOn, mute, engine, effect } from './audio.js'

const $ = s => document.querySelector(s)
const icons = {
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  pad: 'M7 6h10q3 0 4 5l1 5q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-5q1-5 4-5M6 11h4M8 9v4m7-1h.1M18 10h.1',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  road: 'M2 21 7 3m10 0 5 18M12 3v3m0 4v4m0 4v3',
  riders: 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4q6 3 0 7m1 4q4 1 4 6',
  left: 'M15 5 8 12l7 7', right: 'M9 5l7 7-7 7',
  go: 'M3 4l8 8-8 8m10-16 8 8-8 8', pause: 'M8 5v14M16 5v14',
  Sunset: 'M2 17h20M6 21h12M5.5 17a6.5 6.5 0 0 1 13 0M12 3v4M2 8l2 2m16 0 2-2',
  Dusk: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11zM18 3v5m-2.5-2.5h5',
  Daylight: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  flag: 'M4 22V4q4-2 8 0t8 0v11q-4 2-8 0t-8 0M4 9q4-2 8 0t8 0M9 4v10m6-9v10',
  check: 'M5 12l5 5 9-10', package: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4.5l9 5',
  brake: 'M8 5v14M16 5v14M4 6q-5 6 0 12m16 0q5-6 0-12',
}
const icon = name => name === 'bolt'
  ? '<svg viewBox="0 0 40 40" fill="currentColor"><path d="M10 3h29L22 18h13L4 38l10-14H1l7-8h8l4-5H4z"/></svg>'
  : `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(e => { e.innerHTML = icon(e.dataset.icon) })
$('.bolt').innerHTML = icon('bolt')
const dialog = $('dialog'), keys = new Set()
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const touch = matchMedia('(pointer:coarse),(max-width:900px)')
const map = $('#map').getContext('2d')
const pad = n => String(n).padStart(2, '0')
const timer = t => `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}.${pad(Math.floor(t * 100) % 100)}`
const distance = m => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`
let race, world, route = 0, kit = 0, state = 'loading', clock = 0, countdown = 0, near = false, messageEnd = 0
let previous = 0, remainder = 0

function mode(next) {
  state = document.body.dataset.state = next
  const menu = state === 'menu'
  $('#options').hidden = false
  $('#lobby').hidden = !menu
  $('#hud').hidden = menu
  $('#pause').hidden = menu
  $('#help').hidden = !menu
  $('#fullscreen').hidden = !menu || !document.fullscreenEnabled
  if (menu) {
    $('#impact').style.opacity = 0
    engine(race.player, false)
  }
}
function loadRoute(id) {
  route = (id + courses.length) % courses.length
  race = newRace(route)
  const { name, sky, length } = race.track
  $('#route-name').textContent = $('#race-name').textContent = name
  $('#route-no').textContent = pad(route + 1)
  $('#weather').textContent = sky
  $('#weather-icon').innerHTML = icon(sky)
  $('#length').textContent = distance(length)
  world.setCourse(race.track)
  mode('menu')
}
function start() {
  soundOn()
  race = newRace(route)
  keys.clear()
  messageEnd = 0
  remainder = 0
  near = false
  countdown = 3
  effect('tick')
  mode('countdown')
  $('#countdown').textContent = '3'
}
function modal(title, kicker, html, action, buttons, confirm) {
  keys.clear()
  engine(race.player, false)
  $('#kicker').textContent = kicker
  $('dialog h2').textContent = title
  $('#details').innerHTML = html
  $('#resume').textContent = action
  $('#retry').hidden = buttons !== 'pause'
  $('#home').hidden = buttons === 'help'
  $('#resume').onclick = () => {
    dialog.close()
    confirm?.()
  }
  dialog.showModal()
}
const guide = () => `<p>Race three couriers to the finish. Ride through the orange gates for parcels and boost. First through earns double.</p>
  <p>Follow close behind a rival to recharge. A traffic hit costs speed.</p>
  ${touch.matches ? '<div>Throttle<b>Automatic</b></div><div>Steer<b>Left / right</b></div><div>Brake / boost<b>Right buttons</b></div>' :
    '<div>Accelerate / brake<b>W / S or ↑ / ↓</b></div><div>Steer<b>A / D or ← / →</b></div><div>Boost<b>Shift or Space</b></div><div>Change view<b>V</b></div><div>Pause<b>Esc or P</b></div>'}`
function help() {
  if (dialog.open || state === 'loading' || state === 'results') return
  const menu = state === 'menu'
  modal(menu ? 'How to race' : 'Race paused', race.track.name, guide(), menu ? 'Got it' : 'Resume', menu ? 'help' : 'pause')
}
function results() {
  mode('results')
  const player = race.player
  const order = ranking(race)
  const rank = order.indexOf(player)
  engine(player, false)
  effect('finish')
  let record = player.finish
  try {
    const key = `dash-best-${route}`
    record = Math.min(record, Number(localStorage.getItem(key)) || Infinity)
    localStorage.setItem(key, record)
  } catch { /* A race also works when browser storage is disabled. */ }
  modal(player.bags ? ['Victory', 'Second place', 'Third place', 'Fourth place'][rank] : 'No deliveries', race.track.name,
    `<div>Time<b>${timer(player.finish)}</b></div><div>Personal best<b>${timer(record)}</b></div>
     <div>Delivered<b>${player.bags} / ${race.gates.length}</b></div>
     <div>Race earnings<b>₹${player.earnings}</b></div><hr>${order.map((r, i) =>
       `<div>${i + 1}. ${r.name}<b>${r.finish ? timer(r.finish) : `${Math.ceil(player.d - r.d)} m behind`}</b></div>`).join('')}`,
    'Race again', 'results', start)
}
$('#prev').onclick = () => { effect('select'); loadRoute(route - 1) }
$('#next').onclick = () => { effect('select'); loadRoute(route + 1) }
$('#start').onclick = start
$('#help').onclick = $('#pause').onclick = help
$('#home').onclick = () => { dialog.close(); loadRoute(route) }
$('#retry').onclick = () => { dialog.close(); start() }
dialog.oncancel = e => {
  e.preventDefault()
  if (state === 'results') $('#home').click()
  else dialog.close()
}
$('#sound').onclick = () => {
  const muted = mute()
  $('#sound').innerHTML = icon(muted ? 'mute' : 'sound')
  $('#sound').setAttribute('aria-label', muted ? 'Enable audio' : 'Mute audio')
  effect('select')
}
$('#fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  $('#fullscreen').innerHTML = icon(full ? 'shrink' : 'expand')
  $('#fullscreen').setAttribute('aria-label', full ? 'Exit fullscreen' : 'Enter fullscreen')
}
for (const team of teams) {
  const swatch = document.createElement('button')
  swatch.setAttribute('aria-label', `Wear ${team.brand} kit`)
  swatch.setAttribute('aria-pressed', kit === team.id)
  swatch.style.setProperty('--color', team.color)
  swatch.innerHTML = icon('check')
  swatch.onclick = () => {
    kit = team.id
    world.setKit(kit)
    $('#kit [aria-pressed=true]').setAttribute('aria-pressed', false)
    swatch.setAttribute('aria-pressed', true)
    effect('select')
  }
  $('#kit .row').append(swatch)
}
const key = e => ({ ArrowLeft: 'a', ArrowRight: 'd', ArrowDown: 's', ArrowUp: 'w' })[e.key] ?? e.key.toLowerCase()
window.onkeydown = e => {
  if (dialog.open || e.metaKey || e.ctrlKey || e.altKey || state === 'loading') return
  const k = key(e)
  if (k === 'enter' && e.target.closest('button')) return
  if (!['a', 's', 'd', 'w', 'shift', ' ', 'enter', 'escape', 'p', 'v'].includes(k)) return
  e.preventDefault()
  if (e.repeat) return
  if (state === 'menu') {
    if (k === 'a') return $('#prev').click()
    if (k === 'd') return $('#next').click()
    if (!['w', 'enter', ' '].includes(k)) return
    start()
  } else if (k === 'escape' || k === 'p') return help()
  else if (k === 'v') near = !near
  keys.add(k)
}
window.onkeyup = e => keys.delete(key(e))
window.onblur = () => {
  keys.clear()
  if (state === 'racing' || state === 'countdown') help()
}
document.querySelectorAll('[data-key]').forEach(button => {
  button.onpointerdown = e => {
    button.setPointerCapture(e.pointerId)
    keys.add(button.dataset.key)
  }
  button.onlostpointercapture = () => keys.delete(button.dataset.key)
})

function radar() {
  const { track, riders, player } = race
  const p = track.at(player.d, player.x)
  const dot = (x, y, size, color) => {
    map.fillStyle = color
    map.beginPath()
    map.arc(x, y, size, 0, 2 * Math.PI)
    map.fill()
  }
  map.clearRect(0, 0, 360, 360)
  map.save()
  map.translate(180, 242)
  map.rotate(-p.yaw)
  map.scale(1.28, 1.28)
  map.translate(-p.x, -p.z)
  map.beginPath()
  for (let d = player.d - 160; d < player.d + 312; d += 3) {
    const q = track.at(d)
    map.lineTo(q.x, q.z)
  }
  for (const [w, c] of [[34, '#81848d'], [26, '#2c343c'], [4, '#ff681e']]) {
    map.strokeStyle = c; map.lineWidth = w; map.stroke()
  }
  for (const gate of race.gates.slice(player.gate)) {
    const q = track.at(gate.d, gate.x)
    dot(q.x, q.z, 8, '#ff832d')
  }
  for (const r of riders.slice(1)) {
    const q = track.at(r.d, r.x)
    dot(q.x, q.z, 6, r.id === kit ? teams[0].color : r.color)
  }
  map.restore()
  map.fillStyle = 'white'
  map.beginPath()
  map.moveTo(180, 223); map.lineTo(167, 254); map.lineTo(180, 249); map.lineTo(193, 254); map.fill()
}
function hud(pointer) {
  const { player, track, gates } = race
  const remaining = Math.max(0, Math.ceil(track.length - player.d))
  $('#impact').style.opacity = race.shake * .6
  $('#rank').textContent = ranking(race).indexOf(player) + 1
  $('#purse').textContent = `₹${player.earnings}`
  $('#time').textContent = timer(race.time)
  $('#remaining').textContent = distance(remaining)
  $('#progress div').style.width = `${100 * player.d / track.length}%`
  $('#bags').textContent = `${player.bags}/${gates.length} pickups`
  $('#speed').textContent = Math.round(player.speed * 3.6)
  $('#charge').textContent = player.using ? 'Boosting' : race.draft ? 'Slipstream' : 'Boost'
  $('#tank div').style.width = `${player.boost}%`
  $('#waypoint').hidden = countdown > 0 || pointer.distance < 5
  $('#waypoint').style.left = `${pointer.x * 100}%`
  $('#waypoint').style.top = `${pointer.y * 100}%`
  $('#waypoint b').textContent = distance(pointer.distance)
  const sign = player.gate === gates.length ? 'flag' : 'package'
  if ($('#waypoint span').dataset.icon !== sign) {
    $('#waypoint span').innerHTML = icon(sign)
    $('#waypoint span').dataset.icon = sign
  }
  $('#keys').hidden = race.time > 9 && player.speed > 0
  $('#countdown').textContent = countdown > 0 ? Math.ceil(countdown) : race.time < .65 ? 'GO' : ''
  for (const e of race.events.splice(0)) {
    effect(e.type)
    messageEnd = race.time + 1.42
    $('#notice').textContent = e.text
  }
  if (countdown > 0) {
    $('#notice').textContent = 'Ride through orange pickup gates'
    $('#notice').hidden = false
  } else if (!touch.matches && race.time >= messageEnd && race.time > .65 && player.speed < .5) {
    $('#notice').textContent = 'Hold W or ↑ to accelerate'
    $('#notice').hidden = false
  } else $('#notice').hidden = race.time >= messageEnd
  radar()
}

function frame(now) {
  requestAnimationFrame(frame)
  if (dialog.open) { previous = now; return }
  const dt = clamp((now - previous) / 1000, 0, .12)
  if (state === 'menu' && dt < 1 / 32) return
  previous = now
  clock += dt
  if (state === 'countdown') {
    const old = Math.ceil(countdown)
    countdown -= dt
    if (countdown <= 0) {
      mode('racing')
      effect('go')
    } else if (Math.ceil(countdown) !== old) effect('tick')
  }
  const brake = keys.has('s')
  if (state === 'racing') {
    const input = { throttle: touch.matches || keys.has('w'), steer: keys.has('d') - keys.has('a'), brake, boost: keys.has('shift') || keys.has(' ') }
    remainder += dt
    while (remainder >= 1 / 90) {
      step(race, input, 1 / 90)
      remainder -= 1 / 90
    }
  }
  const menu = state === 'menu'
  const pointer = world.draw(race, { menu, near, clock, brake, dt, reduced })
  if (!menu) {
    hud(pointer)
    engine(race.player, true)
    if (race.player.finish !== null) results()
  }
}
async function init() {
  await Promise.all([document.fonts.load('24px Anton'), document.fonts.load('700 16px "DM Sans Variable"')])
  world = await createWorld($('#city'))
  window.onresize = world.resize
  loadRoute(0)
  frame(performance.now())
  $('#loading').hidden = true
}
init().catch(e => {
  console.error(e)
  $('#loading strong').textContent = 'Could not load the city'
  const retry = document.createElement('button')
  retry.textContent = 'Reload game'
  retry.onclick = () => location.reload()
  $('#loading').append(retry)
})
