import { group, shadow, texture, paint, unlit, box, plane, rod, bake, glass, metal, lamp, red, black, rubber, PI, glow } from './geometry.js'
import { place } from './coast.js'

const gold = paint(0xffbb16, .47, .16)
const green = paint(0x126048, .42, .27)
const white = paint(0xe6dbcb, .31, .26)
const plate = unlit(0xffbc28)
const sign = unlit(0xffdba9, {
  map: texture(512, 96, c => {
    c.fillStyle = '#1b1b1e'
    c.fillRect(0, 0, 512, 96)
    c.fillStyle = '#ffbf49'
    c.font = 'bold 56px monospace'
    c.fillText('83  CHURCHGATE', 16, 68)
  }),
})
function tires(g, x, y, z) {
  for (const s of [-1, 1]) {
    const a = s * x
    rod(g, rubber, [a - .114, y, z], [a + .114, y, z], y)
    rod(g, metal, [a - .12, y, z], [a + .12, y, z], y * .62)
    rod(g, black, [a - .126, y, z], [a + .126, y, z], y * .32)
  }
}
function tuk() {
  const g = group()
  tires(g, .586, .251, .664)
  rod(g, rubber, [-.082, .24, -.95], [.082, .24, -.95], .24)
  box(g, green, 0, .591, .096, 1.397, .61, 1.914, .1)
  box(g, green, 0, .712, -.877, 1.219, .643, .453, .127)
  box(g, black, 0, 1.282, .695, 1.4, .889, .836, .095)
  box(g, gold, 0, 1.75, 0, 1.477, .352, 2.232, .164)
  box(g, glass, 0, 1.27, -.94, 1.265, .645, .055).rotation.x = .22
  box(g, gold, 0, 1.331, 1.107, 1.349, .583, .066, .032)
  box(g, glass, 0, 1.334, 1.14, .837, .343, .056, .028)
  box(g, gold, 0, .862, 1.034, 1.392, .058, .074)
  box(g, rubber, 0, .363, 1.063, 1.42, .104, .106)
  box(g, plate, 0, .528, 1.059, .36, .145, .027)
  box(g, black, 0, .997, -.242, .52, .486, .097)
  for (let i = 0; i < 4; i++) box(g, black, 0, .669 + .036 * i, 1.061, .72, .017, .017)
  for (const s of [-1, 1]) {
    box(g, red, s * .553, .628, 1.059, .13, .226, .07, .025)
    box(g, lamp, s * .472, .719, -1.102, .16, .144, .033)
    rod(g, black, [.64 * s, .9, -.982], [.64 * s, 1.7, -.91], .04)
    rod(g, metal, [.68 * s, .39, .18], [.68 * s, 1.67, .18], .024)
  }
  return bake(g)
}
function car(color) {
  const g = group(), body = paint(color, .21, .45)
  for (const s of [-1, 1]) tires(g, .793, .323, s * 1.288)
  box(g, body, 0, .587, 0, 1.825, .688, 4.208, .15)
  box(g, glass, 0, 1.103, .162, 1.71, .544, 2.153, .114)
  box(g, glass, 0, 1.07, -.936, 1.678, .107, 1.011, .05).rotation.x = -.65
  box(g, body, 0, 1.4, .132, 1.625, .136, 1.927, .068)
  box(g, body, 0, .867, 1.576, 1.807, .242, .946, .087)
  box(g, glass, 0, 1.116, 1.285, 1.614, .101, .68, .049).rotation.x = .762
  for (const s of [-1, 1]) {
    box(g, red, s * .608, .79, 2.092, .491, .126, .056, .025)
    box(g, lamp, s * .607, .722, -2.086, .469, .159, .045)
    box(g, black, .859 * s, 1.116, .014, .027, .555, .099)
    box(g, body, .965 * s, .991, -.934, .25, .114, .14, .04)
  }
  box(g, plate, 0, .638, 2.113, .452, .106, .011)
  box(g, black, 0, .369, 2.084, 1.65, .134, .042)
  box(g, black, 0, .528, -2.11, .857, .191, .011)
  return bake(g)
}
function bus() {
  const g = group(), body = paint(0xbd2e24)
  for (const s of [-1, 1]) tires(g, 1.025, .47, s * 2.988)
  box(g, body, 0, 1.786, 0, 2.37, 2.7, 9.153, .117)
  box(g, white, 0, 3.139, 0, 2.378, .17, 9.158, .084)
  box(g, gold, 0, 1.316, 0, 2.39, .109, 9.175)
  for (const s of [-1, 1]) {
    box(g, glass, 0, 2.144, s * 4.585, 2.155, 1.169, .041)
    box(g, rubber, 0, .552, s * 4.591, 2.394, .207, .12)
    box(g, plate, 0, .838, s * 4.604, .54, .16, .035)
    plane(g, sign, 0, 2.875, s * 4.61, 1.55, .268, s < 0 ? PI : 0)
    for (let i = 0; i < 8; i++) box(g, glass, s * 1.19, 2.2, i * 1.11 - 3.889, .031, 1.182, .999)
    box(g, red, s * .952, .898, 4.585, .161, .423, .08)
    box(g, lamp, s * .937, .875, -4.585, .249, .19, .09)
  }
  return bake(g)
}

export function traffic(scene) {
  const molds = { auto: [tuk()], bus: [bus()], car: [0xbcc8cb, 0x354661, 0xd0361a, 0xe8dfd0].map(car) }
  const pool = {}
  return ({ track, player, cars }, cameraX) => {
    for (const list of Object.values(pool)) for (const g of list) g.visible = false
    for (const car of cars) {
      if (car.d < player.d - 10 || car.d > player.d + 233) continue
      const half = car.type === 'bus' ? 4.6 : car.type === 'car' ? 2.2 : 1.25
      if (car.d + half < player.d && Math.abs(car.x - cameraX) < (car.type === 'bus' ? 1.48 : 1.12)) continue
      const index = car.color % molds[car.type].length
      const list = pool[car.type + index] ??= []
      let g = list.find(g => !g.visible)
      if (!g) {
        g = group(scene)
        g.add(molds[car.type][index].clone())
        for (const side of [-1, 1]) {
          const x = side * (car.type === 'bus' ? .95 : .57)
          const z = car.type === 'bus' ? 4.63 : car.type === 'car' ? 2.13 : 1.12
          glow(g, 0xff270b, x, car.type === 'auto' ? .61 : .82, z, 1.22, .72, .56)
          glow(g, 0xffdb9b, x, .77, -z, 2.3, 1.5, .8)
        }
        shadow(g, 3.47, car.type === 'bus' ? 13 : car.type === 'auto' ? 4.8 : 6.9)
        list.push(g)
      }
      g.visible = true
      place(g, track, car.d, car.x)
      if (car.speed < 0) g.rotation.y += PI
    }
  }
}
