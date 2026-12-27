import * as T from 'three'
import { group, plane, box, PI, texture, unlit, black, glow, V, bake } from './geometry.js'
import { loadArt, atmosphere, pavement, streets, place } from './coast.js'
import { createBike } from './bike.js'
import { traffic } from './traffic.js'
import { clamp, damp, teams, random } from './race.js'

function wind(scene, camera) {
  const rnd = random(28)
  const positions = new Float32Array(80 * 6)
  const lines = new T.BufferGeometry()
  const coords = new T.BufferAttribute(positions, 3)
  const streaks = new T.LineSegments(lines, new T.LineBasicMaterial({
    transparent: true, opacity: 0, color: 0xfff8dd, depthWrite: false,
  }))
  lines.setAttribute('position', coords)
  streaks.frustumCulled = false
  scene.add(streaks)
  const offsets = Array.from({ length: 80 }, (_, k) => [
    (k % 2 ? 1 : -1) * (.9 + rnd() * 1.1), rnd() * 1.6 - .8, rnd() * 5, .18 + rnd() * .58,
  ])
  return (active, clock, dt) => {
    streaks.material.opacity = damp(streaks.material.opacity, active ? .35 : 0, 10, dt)
    streaks.visible = streaks.material.opacity > .015
    if (!streaks.visible) return
    streaks.position.copy(camera.position)
    streaks.quaternion.copy(camera.quaternion)
    offsets.forEach(([x, y, phase, length], k) => {
      const z = -5.75 + (phase + clock * 14) % 5
      coords.setXYZ(k * 2, x * camera.aspect, y, z)
      coords.setXYZ(k * 2 + 1, x * camera.aspect, y, z + length)
    })
    coords.needsUpdate = true
  }
}

function checkpoint(scene) {
  const g = group(scene), finish = group(scene)
  const amber = unlit(0xff7416, { fog: false })
  const white = unlit(0xfff3ce)
  const checkered = unlit(0xffffff, { map: texture(1024, 128, c => {
    for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) {
      c.fillStyle = (x + y) % 2 ? '#171922' : '#fff'
      c.fillRect(x * 32, y * 32, 32, 32)
    }
  }) })
  for (const s of [-1, 1]) {
    box(g, amber, s * 2.21, .96, 0, .092, 1.92, .1)
    box(g, white, s * 2.21, 1.95, 0, .105, .3, .107)
    glow(g, 0xff7b00, s * 2.21, 1, .12, 1.55, 5)
    box(finish, black, s * 7.44, 3.5, 0, .47, 7, .52)
    box(finish, amber, s * 7.44, 2.8, .27, .24, 5.5, .03)
    for (let j = 0; j < 4; j++) {
      box(g, amber, s * .95, .029, 1.1 + j * 1.83, 2.12, .016, .34).rotation.y = -s * .43
    }
  }
  box(g, white, 0, .029, 0, 4.43, .009, .13)
  plane(finish, checkered, 0, .026, 0, 14.85, 1.8).rotation.x = -PI / 2
  box(finish, black, 0, 6.41, 0, 15.25, 1.53, .55)
  plane(finish, checkered, 0, 6.4, .31, 15.24, 1.4)
  plane(finish, unlit(0xffffff, {
    map: texture(512, 128, c => {
      c.fillStyle = '#ff6016'; c.fillRect(0, 0, 512, 128)
      c.fillStyle = '#121418'; c.font = '109px Anton'; c.textAlign = 'center'
      c.fillText('FINISH', 256, 112)
    }),
  }), 0, 6.4, .32, 5.75, 1.46)
  bake(finish)
  return { g, finish }
}

export async function createWorld(canvas) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45, 1, .062, 780)
  const low = matchMedia('(pointer:coarse)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const art = await loadArt()
  const air = atmosphere(scene, art, low)
  const buildRoad = pavement(scene, art)
  const updateCity = streets(scene, art)
  const updateCars = traffic(scene)
  const updateWind = wind(scene, camera)
  const { g: gate, finish } = checkpoint(scene)
  const bikes = teams.map(createBike)
  for (const bike of bikes) scene.add(bike.root)
  const grid = group(scene)
  const line = unlit(0x9b9894)
  for (const [x, d] of [[0, 0], [-2.65, 3.2], [3.1, 6], [-5.3, 1]]) {
    box(grid, line, x, .008, -d - 1.44, 1.96, .007, .078)
    for (const s of [-1, 1]) box(grid, line, x + s * .939, .008, -d - 1.104, .082, .007, .689)
  }
  bake(grid)
  const project = V()
  let width, height, intro = 1, side = 0, kit = 0, cameraDistance = 5.6
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.6 : 2, Math.sqrt(3100000 / (width * height))))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  function setCourse(track) {
    buildRoad(track)
    air.preset(track.index)
    place(finish, track, track.length, 0)
    intro = 1
    side = 0
  }
  function draw(race, { menu, near, brake, clock, dt, reduced }) {
    const { track, player } = race
    const portrait = width < height * .94
    const d = player.d
    intro = menu ? 1 : damp(intro, 0, 4.8, dt)
    side = damp(side, player.x * .89, 7.8, dt)
    cameraDistance = damp(cameraDistance, near ? 3.45 : 5.6, 6, dt)
    const speed = player.speed / 32
    const p = track.at(d, player.x)
    const wobble = reduced ? 0 : Math.sin(clock * .48) * .061
    const dist = portrait ? Math.max(4.08, 4.08 * 760 / height) : 3.39
    const menuCam = V(portrait ? -.94 : -1.48 + wobble, portrait ? 1.09 : 1.175 + wobble * .36, dist)
    const cam = track.at(d - cameraDistance - speed * .51, side)
    const target = track.at(d + (near ? 5.2 : 8.8), player.x * .71)
    const jitter = reduced ? 0 : race.shake * .135 + speed * .007
    camera.position.set(cam.x + Math.sin(clock * 68) * jitter, (near ? 1.84 : 2.65) + jitter * Math.cos(clock * 86), cam.z)
    camera.position.lerp(menuCam, intro)
    const aim = V(target.x, 1.13, target.z).lerp(V(0, .976, 0), intro)
    camera.lookAt(aim)
    camera.rotateZ(reduced ? 0 : player.lean * .072)
    const raceFov = (portrait ? 70 : 51) + speed * 6 + (player.using && !reduced ? 5 : 0)
    camera.fov = damp(camera.fov, raceFov, 6, dt)
    camera.fov += ((portrait ? 50 : 43) - camera.fov) * intro
    const offset = portrait ? .077 : .14
    const menuY = portrait ? Math.max(.087, 169 / height - .135) : -.004
    camera.setViewOffset(width, height, -width * offset * intro, height * (menuY * intro + (1 - intro) * (portrait ? -.014 : .04)), width, height)
    camera.updateMatrixWorld()
    air.update(camera, track.at(d + 6), clock)
    updateCity(track, d)
    updateCars(race, side)
    updateWind(!menu && player.using && !reduced, clock, dt)
    grid.visible = d < 17
    for (const r of race.riders) {
      const bike = bikes[r.id === 0 ? kit : r.id === kit ? 0 : r.id]
      const delta = r.d - d
      bike.root.visible = delta > -cameraDistance + 1.2 && delta < 153 &&
        !(delta < -1.8 && Math.abs(side - r.x) < .85)
      if (!bike.root.visible) continue
      const stopped = r.finish && r.id
      place(bike.root, track, r.d + (stopped ? 12 + r.id * 4 : 0), r.x, .006)
      bike.root.rotation.y -= Math.atan2(r.lateral, Math.max(12, r.speed)) * .83
      bike.tilt.rotation.z = r.lean - .038 * intro
      bike.tilt.position.y = .002 * Math.sin(clock * 19) * (reduced ? 0 : 1)
      for (const wheel of bike.wheels) wheel.rotation.z = -r.d / .308
      bike.tail.material.opacity = brake && !r.id ? 1.45 : .52
      bike.jet.visible = r.using
      bike.jet.scale.x = .54 + .06 * Math.sin(clock * 57)
    }
    const next = race.gates[player.gate]
    gate.visible = !menu && !!next && next.d - d < 172
    if (gate.visible) place(gate, track, next.d, next.x)
    finish.visible = track.length - d < 244
    renderer.render(scene, camera)
    const dest = next || { d: track.length, x: 0 }
    const marker = track.at(dest.d, dest.x)
    project.set(marker.x, next ? 2.7 : 7.6, marker.z).project(camera)
    return { x: clamp((project.x + 1) / 2, .12, .88), y: clamp((1 - project.y) / 2, .24, .56), distance: Math.ceil(dest.d - d) }
  }
  resize()
  return { draw, resize, setCourse, setKit: id => { kit = id } }
}
