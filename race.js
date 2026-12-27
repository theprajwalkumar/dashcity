export const courses = [
  { name: 'Marine Drive', length: 1600, sky: 'Sunset', bends: [0.30, 0.13], pace: 25.1, traffic: 42 },
  { name: 'Bandra Link', length: 2200, sky: 'Daylight', bends: [0.21, 0.23], pace: 26.1, traffic: 36 },
  { name: 'Colaba Market', length: 2800, sky: 'Dusk', bends: [0.42, 0.17], pace: 27, traffic: 34 },
]

export const teams = [
  { name: 'You', color: '#ff570d', brand: 'DASH' },
  { name: 'Zoya', color: '#00abbb', brand: 'TIDE' },
  { name: 'Arjun', color: '#fbb318', brand: 'BOLT' },
  { name: 'Kabir', color: '#7842df', brand: 'VOLT' },
].map((team, id) => ({ ...team, id }))

export const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-dt * rate))
export function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

// The road is parameterized by actual distance. Traffic, camera, scenery and
// the mini-map all sample this same spine and its lateral normal.
export function makeCourse(index) {
  const config = courses[index]
  const [a, b] = config.bends
  const path = []
  let x = 0, z = 0
  for (let d = 0; d <= config.length + 400; d++) {
    const t = Math.max(0, d - 52)
    const yaw = a * Math.sin(t / 63) + b * Math.sin(t / 29)
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    path.push({ x, z, yaw, sin, cos })
    x += sin
    z -= cos
  }
  function at(d, side = 0) {
    const i = clamp(Math.floor(d), 0, path.length - 2)
    const p = path[i], next = path[i + 1]
    return {
      x: p.x + p.sin * (d - i) + p.cos * side,
      z: p.z - p.cos * (d - i) + p.sin * side,
      yaw: p.yaw + (next.yaw - p.yaw) * (d - i),
    }
  }
  return { ...config, index, at }
}

const lanes = [-5.4, -1.8, 1.8, 5.4]
export function newRace(index = 0) {
  const track = makeCourse(index), rnd = random(22 + index)
  const riders = teams.map((team, id) => ({
    ...team, id, x: [0, -2.65, 3.1, -5.3][id], d: [0, 3.2, 6, 1][id],
    speed: 0, lateral: 0, boost: 70, using: false, hit: 0, finish: null,
    lean: 0, gate: 0, bags: 0, earnings: 0,
  }))
  const cars = []
  for (let i = 0, d = 18; d < track.length + 70; i++, d += track.traffic * (.7 + rnd() * .6)) {
    const lane = i < 4 ? [2, 0, 3, 1][i] : Math.floor(rnd() * 4)
    const type = i === 0 || i % 5 === 2 ? 'auto' : i % 9 === 1 ? 'bus' : 'car'
    const speed = lane === 3 ? -13 : [10, 12, 14][lane]
    cars.push({ type, x: lanes[lane], lane, d, speed, color: i % 4, passed: false, sway: i % 7 === 4 || i % 8 === 5 })
  }
  const gates = []
  for (let i = 0; i < 5; i++) {
    const d = Math.round(track.length * [.073, .264, .458, .67, .86][i])
    gates.push({ d, x: [0, -4.7, 3.6, -1.8, 4.6][(i + index) % 5], owner: null })
  }
  return { track, riders, player: riders[0], cars, gates, time: 0, draft: false, shake: 0, events: [] }
}

export function ranking(race) {
  return [...race.riders].sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.d - a.d)
}

function bot(race, rider) {
  const { id, d, x } = rider
  const gate = race.gates[rider.gate]
  let target = lanes[(id + rider.gate) % 3] + .9 * Math.sin(.06 * d + id)
  const dist = gate ? gate.d - d : Infinity
  if (dist < 78) target = gate.x + (id - 2) * .8
  // Leave an escape lane when approaching slower or oncoming traffic.
  for (const car of race.cars) {
    if (car.d < d - 3 || car.d > d + (car.speed < 0 ? 46 : 24)) continue
    if (Math.abs(target - car.x) < 2 || Math.abs(x - car.x) < 1.6) {
      target = car.x + (car.x > 3 || (car.x > -3 && x < car.x) ? -3.35 : 3.35)
    }
  }
  const gap = race.player.d - d
  const pace = race.track.pace + Math.sin(d / 75 + id * 2) * 1.6 + (2 - id) * .48 + clamp(gap / 22, -1.4, 2.5)
  return {
    steer: clamp((target - x) * .64, -1, 1),
    throttle: rider.speed < pace || rider.using, brake: false,
    boost: (d > 75 && rider.boost > 67 && dist > 90) || (rider.using && rider.boost > 35) ||
      (gap > 13 && rider.boost > 29),
  }
}

function collect(race, rider) {
  const gate = race.gates[rider.gate]
  if (!gate || rider.d < gate.d) return
  rider.gate++
  if (Math.abs(rider.x - gate.x) > 2.25) {
    if (!rider.id) race.events.push({ type: 'miss', text: 'Missed pickup' })
    return
  }
  const first = gate.owner === null
  if (first) gate.owner = rider.id
  rider.bags++
  rider.earnings += first ? 120 : 60
  rider.boost = Math.min(100, rider.boost + (first ? 45 : 22))
  if (!rider.id) race.events.push({ type: 'bag', text: first ? 'Express pickup  +₹120' : 'Pickup  +₹60' })
}

export function step(race, input, dt) {
  const { track, player, riders, cars } = race
  if (player.finish !== null) return
  race.time += dt
  race.shake = Math.max(0, race.shake - dt * 2.2)
  for (const car of cars) {
    car.d += car.speed * dt
    if (car.sway && car.lane !== 3) {
      car.x = lanes[car.lane] + (car.lane === 2 ? -1 : 1) * (.55 + .56 * Math.sin(car.d / 37))
    }
  }
  for (const r of riders) {
    if (r.finish !== null) continue
    const controls = r.id ? bot(race, r) : input
    const draft = riders.some(b => b.d > r.d + 1 && b.d < r.d + 14 && Math.abs(b.x - r.x) < 1.3)
    if (!r.id) race.draft = draft && r.speed > 10
    r.hit = Math.max(0, r.hit - dt)
    r.using = controls.boost && !controls.brake && r.boost > (r.using ? 0 : 9) && r.speed > 4 && r.hit < .8
    const regen = r.speed < 5 ? 0 : draft ? 14 : 1.7
    r.boost = clamp(r.boost + (r.using ? -29 : regen) * dt, 0, 100)
    const top = r.using ? 39 : 29
    const accel = controls.brake ? -23 : r.using ? 16 : controls.throttle ? 10.6 - r.speed * .22 : -5.2
    const limit = r.speed > top ? 39 : top
    r.speed = clamp(r.speed + dt * (r.speed > top ? Math.min(-8, accel) : accel), 0, limit)
    const grip = Math.min(1, r.speed / 7)
    const turn = track.at(r.d + 8).yaw - track.at(r.d).yaw
    r.lateral = damp(r.lateral, controls.steer * grip * 8.5 - turn * r.speed * .84, 7.5, dt)
    r.lean = damp(r.lean, clamp(-r.lateral * .055 - turn * grip * 2.7, -.55, .55), 8, dt)
    r.x += r.lateral * dt
    if (Math.abs(r.x) > 6.6) {
      r.speed *= 1 - dt * clamp((Math.abs(r.x) - 6.6) * 1.15, 0, .44)
    }
    if (Math.abs(r.x) > 7) {
      r.x = Math.sign(r.x) * 7
      // Scrubbing the barrier costs speed, but never cancels the throttle at rest.
      r.speed *= 1 - .68 * dt
      r.lateral = -Math.sign(r.x) * Math.min(2.5, r.speed * .2)
    }
    r.d += r.speed * dt
    for (const car of cars) {
      const dx = r.x - car.x, dz = car.d - r.d
      const size = car.type === 'bus' ? 1.58 : car.type === 'auto' ? 1.08 : 1.28
      if (!r.hit && Math.abs(dx) < size && Math.abs(dz) < (car.type === 'bus' ? 5.3 : car.type === 'auto' ? 2 : 2.75)) {
        r.hit = 1.35
        r.speed *= .39
        r.using = false
        const direction = Math.abs(car.x) > 5 ? -Math.sign(car.x) : dx >= 0 ? 1 : -1
        r.lateral = 13 * direction
        r.x = car.x + direction * size
        if (!r.id) {
          race.shake = 1
          race.events.push({ type: 'hit', text: 'Traffic hit' })
        }
      }
      if (!r.id && !car.passed && dz < 0) {
        car.passed = true
        if (!r.hit && Math.abs(dx) < size + .78 && r.speed > 16) {
          r.boost = Math.min(100, r.boost + 14)
          race.events.push({ type: 'pass', text: 'Close pass  +14 boost' })
        }
      }
    }
    collect(race, r)
    if (r.d >= track.length) {
      r.finish = race.time - (r.d - track.length) / Math.max(r.speed, .01)
      r.d = track.length
      if (r.bags) r.earnings += [500, 300, 200, 100][ranking(race).indexOf(r)]
    }
  }
  for (let i = 0; i < riders.length; i++) {
    const a = riders[i]
    for (const b of riders.slice(i + 1)) {
      if (Math.abs(a.x - b.x) >= 1 || Math.abs(a.d - b.d) >= 1.85) continue
      const shift = (1 - Math.abs(a.x - b.x)) * (a.x > b.x ? .5 : -.5)
      a.x = clamp(a.x + shift, -7, 7)
      b.x = clamp(b.x - shift, -7, 7)
    }
  }
}
