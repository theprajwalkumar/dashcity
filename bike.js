import * as T from 'three'
import { PI, TAU, group, paint, unlit, box, plane, sphere, hose, rod, torus, loft, bake, texture, shadow, glow, black, gunmetal, rubber, metal, glass, lamp, red } from './geometry.js'
import { random } from './race.js'

const reflect = paint(0xe7e5dc, .36, .34, { emissive: 0x3c3831 })
const orange = paint(0xf97908, .32, .18)
const boot = paint(0x232329, .8)
const fabric = texture(256, 256, ctx => {
  const rnd = random(27)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = Math.round(128 + rnd() * 64 + 52 * ((x + 2 * y) % 4 < 2))
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(x, y, 1, 1)
  }
})
fabric.wrapS = fabric.wrapT = T.RepeatWrapping
fabric.repeat.set(3, 2)
const cloth = { map: fabric, bumpMap: fabric, bumpScale: .00075 }
const denim = paint(0x30415a, .91, 0, cloth)
const leather = paint(0x252832, .62, 0, cloth)
const trim = paint(0x080a10, .8)
function numberPlate(id) {
  const map = texture(384, 204, (ctx, w, h) => {
    ctx.fillStyle = '#efe9d8'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#1b4a9f'
    ctx.fillRect(0, 0, 42, h)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 19px Arial'
    ctx.fillText('IND', 4, 150)
    ctx.fillStyle = '#101317'
    ctx.textAlign = 'center'
    ctx.font = '900 87px Arial'
    ctx.fillText('MH 02', 210, 86)
    ctx.fillText(`DC  ${['07', '14', '23', '58'][id]}`, 210, 180)
  })
  return paint(0xffffff, .5, .1, { map })
}

function wheel(parent, z, rear, detail) {
  const g = group(parent, 0, .308, z)
  g.rotation.y = PI / 2
  const tire = torus(g, rubber, 0, 0, 0, .242, .066, 60)
  tire.scale.z = rear ? 1.3 : .95
  torus(g, black, 0, 0, 0, .196, .021)
  for (const s of [-1, 1]) {
    torus(g, gunmetal, 0, 0, s * .038, .192, .011)
    torus(g, orange, 0, 0, s * .041, .203, .003)
  }
  rod(g, gunmetal, [0, 0, -.1], [0, 0, .1], .054)
  rod(g, metal, [0, 0, .047], [0, 0, .054], .117)
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10
    rod(g, black, [0, 0, 0], [Math.cos(a) * .2, Math.sin(a) * .2, 0], .012)
    rod(g, black, [.09 * Math.cos(a), .09 * Math.sin(a), .054], [.09 * Math.cos(a), .09 * Math.sin(a), .055], .009)
  }
  if (detail) {
    for (let i = 0; i < 48; i++) {
      const a = TAU * i / 48
      for (const s of [-1, 1]) {
        const tread = box(g, trim, .302 * Math.cos(a), .302 * Math.sin(a), s * .031, .01, .008, .07)
        tread.rotation.order = 'ZYX'
        tread.rotation.z = a
        tread.rotation.x = .42 * s
      }
    }
  }
  bake(g)
  return g
}

function chassis(g, paintwork, id) {
  for (const side of [-1, 1]) {
    const x = side * .105
    rod(g, gunmetal, [x, .304, .69], [x, .4, .04], .037)
    rod(g, metal, [x, .307, -.69], [x, 1.06, -.425], .026)
    rod(g, black, [x, .31, -.69], [x, .63, -.58], .038)
    rod(g, black, [x, .46, -.3], [x, .72, .49], .032)
    rod(g, metal, [x, .33, .61], [x, .715, .4], .019)
    for (let i = 0; i < 10; i++) {
      const r = torus(g, side > 0 ? orange : metal, x, .42 + i * .023, .56 - i * .0126, .031, .0065, 14)
      r.rotation.x = PI / 2 - .5
    }
    box(g, black, x, .386, .13, .3, .025, .064)
    hose(g, gunmetal, [[0, 1, -.43], [side * .16, 1.036, -.44], [side * .33, 1.073, -.38]], .018)
    rod(g, rubber, [side * .277, 1.066, -.39], [side * .41, 1.069, -.36], .023)
    hose(g, metal, [[side * .24, 1.055, -.41], [side * .27, 1.19, -.47], [side * .4, 1.24, -.48]], .009)
    const mirror = group(g, side * .423, 1.25, -.48)
    mirror.rotation.z = .26 * side
    mirror.rotation.y = -.21 * side
    box(mirror, black, 0, 0, 0, .159, .09, .048, .023)
    box(mirror, glass, 0, 0, .025, .136, .067, .009, .004)
  }
  box(g, gunmetal, 0, .45, -.08, .39, .32, .48, .08)
  for (let i = 0; i < 7; i++) box(g, metal, 0, .44 + i * .025, -.13, .405, .011, .31)
  rod(g, black, [-.21, .421, 0], [.211, .421, 0], .125)
  rod(g, gunmetal, [-.215, .421, 0], [.216, .421, 0], .088)
  hose(g, metal, [[0, .5, -.31], [0, .232, -.36], [.16, .22, .12], [.201, .347, .52]], .032)
  rod(g, gunmetal, [.183, .258, .23], [.207, .429, .91], .076)
  rod(g, metal, [.206, .41, .845], [.208, .439, .94], .079)
  rod(g, trim, [.206, .43, .94], [.208, .44, .95], .052)
  box(g, paintwork, 0, .69, .13, .375, .16, .96, .063).rotation.x = -.08
  box(g, rubber, 0, .793, .214, .38, .115, .776, .047).rotation.x = -.098
  loft(g, paintwork, [[.58, .07, .15, -.25], [.7, .21, .31, -.21], [.87, .213, .269, -.23], [.952, .144, .176, -.27], [.968, 0, 0, -.27]])
  box(g, black, 0, .96, -.602, .363, .28, .236, .08).rotation.x = -.22
  box(g, lamp, 0, .945, -.716, .284, .105, .038, .018)
  box(g, glass, 0, 1.133, -.561, .255, .205, .03, .014).rotation.x = .37
  box(g, black, 0, .702, .683, .331, .142, .42, .058).rotation.x = -.18
  box(g, red, 0, .748, .875, .291, .065, .06, .026)
  box(g, red, 0, .724, .88, .166, .064, .054, .02)
  box(g, trim, 0, .728, .909, .245, .009, .005)
  box(g, black, 0, .556, .97, .16, .318, .062, .023).rotation.x = -.51
  const mud = group(g, 0, .568, 1.005)
  mud.rotation.x = -.23
  box(mud, trim, 0, 0, 0, .231, .132, .036, .012)
  plane(mud, numberPlate(id), 0, 0, .019, .218, .116)
  box(mud, red, 0, -.116, 0, .088, .022, .018, .007)
  for (const s of [-1, 1]) {
    rod(g, rubber, [0, .654, .874], [.204 * s, .654, .874], .014)
    sphere(g, orange, .214 * s, .654, .874, .046, .027, .038)
    rod(g, gunmetal, [.149 * s, .766, .426], [.149 * s, .875, .69], .019)
    for (let j = 0; j < 3; j++) box(g, trim, s * .186, .699, .28 + .079 * j, .012, .083, .022).rotation.x = .44
  }
}

function courier(g, color, jersey) {
  for (const s of [-1, 1]) {
    const leg = (y, w, d, z, x) => [y, w, d, z, s * x]
    loft(g, denim, [
      leg(.383, .044, .049, .12, .235), leg(.441, .071, .063, .112, .236),
      leg(.454, .065, .061, .083, .234), leg(.47, .076, .072, .082, .236),
      leg(.534, .082, .092, .016, .239), leg(.598, .084, .094, -.06, .246),
      leg(.628, .087, .096, -.084, .246), leg(.65, .094, .11, -.081, .239),
      leg(.708, .094, .15, -.04, .232), leg(.792, .101, .185, .053, .184),
      leg(.869, .105, .15, .072, .111), leg(.938, .082, .093, .061, .075),
    ])
    const shoe = group(g, .24 * s, .39, .065)
    shoe.rotation.x = -.16
    box(shoe, rubber, 0, -.045, 0, .132, .037, .296, .015)
    box(shoe, boot, 0, 0, 0, .133, .105, .296, .042)
    box(shoe, black, 0, .045, .075, .128, .13, .129, .04)
    box(shoe, reflect, .061 * s, .015, .041, .007, .014, .126)
  }
  loft(g, leather, [[.826, .125, .1, .051], [.91, .207, .156, .045], [.95, .192, .132, .044], [.97, .203, .157, .046], [1.05, .182, .143, .005], [1.25, .226, .16, -.035], [1.37, .237, .143, -.09], [1.41, .097, .094, -.117]], 40)
  loft(g, jersey, [[.967, .209, .167, .048], [1.013, .194, .151, .016], [1.036, .205, .144, .01], [1.177, .21, .16, -.01], [1.29, .252, .153, -.063], [1.365, .248, .124, -.092], [1.423, .126, .102, -.111]])
  for (const s of [-1, 1]) {
    const arm = (y, w, d, z, x) => [y, w, d, z, s * x]
    loft(g, leather, [
      arm(.998, .033, .043, -.241, .346), arm(1.036, .067, .153, -.228, .346),
      arm(1.075, .08, .163, -.222, .344), arm(1.136, .071, .099, -.16, .335),
      arm(1.176, .071, .082, -.143, .324), arm(1.26, .085, .094, -.114, .288),
      arm(1.348, .095, .105, -.091, .226), arm(1.389, .025, .062, -.092, .2),
    ])
    loft(g, jersey, [arm(1.157, .077, .09, -.141, .33), arm(1.189, .077, .086, -.137, .321), arm(1.196, .083, .087, -.135, .318), arm(1.286, .097, .107, -.108, .272), arm(1.357, .09, .106, -.096, .233), arm(1.392, .061, .091, -.095, .195), arm(1.4, .013, .01, -.101, .18)])
    loft(g, reflect, [arm(1.2, .085, .09, -.135, .316), arm(1.222, .087, .095, -.126, .305)])
    sphere(g, rubber, s * .352, 1.086, -.37, .058, .055, .084)
    hose(g, black, [[s * .22, 1.06, .172], [s * .187, 1.313, .061], [s * .159, 1.393, -.088], [s * .141, 1.311, -.19]], .026)
  }
  rod(g, rubber, [0, 1.371, -.127], [0, 1.55, -.155], .087)
  const helmet = group(g, 0, 1.61, -.165)
  helmet.rotation.x = -.12
  const enamel = paint(0x171b21, .19, .53, { envMapIntensity: 1.8 })
  loft(helmet, enamel, [[-.176, .108, .127, -.032], [-.158, .14, .185, -.027], [-.101, .156, .193, -.017], [-.037, .163, .193], [.039, .165, .19], [.09, .146, .171], [.134, .113, .14], [.158, .075, .096], [.169, .04, .055], [.172, 0, 0]], 48)
  loft(helmet, glass, [[-.08, .151, .17, -.068], [-.02, .168, .164, -.067], [.051, .159, .139, -.072]], 48)
  loft(helmet, color, [[-.106, .155, .198, -.014], [-.09, .16, .199, -.012]], 48)
  loft(helmet, trim, [[-.158, .144, .189, -.028], [-.143, .151, .194, -.028]], 48)
  for (const s of [-1, 1]) {
    rod(helmet, gunmetal, [s * .154, -.021, -.024], [s * .171, -.021, -.024], .036)
    hose(helmet, color, [[s * .075, -.084, .161], [s * .065, .03, .18], [s * .034, .14, .124], [s * .026, .171, 0], [s * .025, .145, -.122]], .007)
    box(helmet, black, s * .062, .064, .168, .072, .025, .027, .009).rotation.y = s * .37
  }
  box(helmet, reflect, 0, -.01, .194, .06, .013, .008)
}

function bag(g, team, jersey) {
  const bag = group(g, 0, 1.165, .43)
  bag.rotation.x = -.055
  const decal = texture(768, 384, (c, w, h) => {
    c.fillStyle = '#fffdf4'
    c.translate(w / 2, 0)
    c.transform(1, 0, -.18, 1, 0, 0)
    c.translate(40, 0)
    c.beginPath()
    for (const [x, y] of [[-115, 12], [105, 12], [12, 85], [89, 85], [-68, 179], [-21, 112], [-130, 112], [-99, 77], [-35, 77], [1, 49], [-138, 49]]) c.lineTo(x, y)
    c.fill()
    c.font = '175px Anton, sans-serif'
    c.textAlign = 'center'
    c.fillText(team.brand, 11, 351)
  })
  const print = paint(0xffffff, .7, 0, { map: decal, alphaTest: .35, emissive: 0x4c463b })
  box(bag, jersey, 0, 0, 0, .622, .547, .452, .045)
  box(bag, black, 0, -.254, 0, .631, .083, .46, .031)
  box(bag, black, 0, .219, 0, .646, .039, .474, .018)
  box(bag, jersey, 0, .263, 0, .648, .092, .478, .032)
  for (const s of [-1, 1]) {
    box(bag, black, s * .293, -.004, .212, .027, .456, .027, .009)
    box(bag, black, s * .313, -.01, -.15, .016, .437, .034)
    box(bag, black, s * .244, .192, .236, .034, .157, .012)
    box(bag, gunmetal, s * .244, .168, .244, .044, .049, .018, .007)
    box(bag, trim, s * .244, .167, .254, .028, .026, .004)
    box(bag, reflect, s * .312, -.161, 0, .006, .028, .407)
    box(bag, black, s * .163, .305, 0, .029, .012, .427)
    plane(bag, print, .313 * s, .035, .01, .361, .215, s * PI / 2)
  }
  plane(bag, print, 0, .033, .227, .527, .279)
  box(bag, reflect, 0, -.161, .227, .565, .028, .004)
  for (let i = 0; i < 6; i++) box(bag, black, -.098 + .04 * i, -.161, .231, .019, .036, .005).rotation.z = -.49
  hose(bag, black, [[-.092, .303, .003], [-.061, .336, .004], [.071, .336, .004], [.092, .302, .003]], .012)
}

export function createBike(team) {
  const root = group(), tilt = group(root), body = group(tilt)
  const paintwork = paint(team.color, .24, .38)
  const jersey = paint(team.color, .72, 0, { ...cloth, emissive: new T.Color(team.color).multiplyScalar(.17) })
  const wheels = [wheel(tilt, .69, true, true), wheel(tilt, -.69, false, false)]
  chassis(body, paintwork, team.id)
  courier(body, paintwork, jersey)
  bag(body, team, jersey)
  bake(body)
  const tail = glow(tilt, 0xff1a03, 0, .743, .944, 1.1, .51)
  const jet = glow(tilt, 0x4dbdff, .203, .436, 1, .48, .43)
  shadow(root, 1.42, 3.06)
  for (const z of [-.69, .69]) shadow(root, .42, .6, 0, z)
  return { root, tilt, wheels, tail, jet }
}
