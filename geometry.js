import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export const PI = Math.PI, TAU = PI * 2
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const paint = (color, roughness = .63, metalness = 0, settings = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...settings })
export const unlit = (color, settings = {}) => new T.MeshBasicMaterial({ color, ...settings })
export const planeGeo = new T.PlaneGeometry()
const boxGeo = new T.BoxGeometry(), sphereGeo = new T.SphereGeometry(1, 24, 16)
const cylinderGeo = new T.CylinderGeometry(1, 1, 1, 16)
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  if (parent) parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.castShadow = !mat.transparent && !mat.isMeshBasicMaterial
  m.receiveShadow = true
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export function box(parent, mat, x, y, z, w, h, d, radius = 0) {
  if (radius) return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, radius), mat, x, y, z)
  const m = mesh(parent, boxGeo, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function plane(parent, mat, x, y, z, w, h, yaw = 0) {
  const m = mesh(parent, planeGeo, mat, x, y, z)
  m.scale.set(w, h, 1)
  m.rotation.y = yaw
  return m
}
export function sphere(parent, mat, x, y, z, w, h, d) {
  const m = mesh(parent, sphereGeo, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function rod(parent, mat, a, b, r) {
  const axis = V(...b).sub(V(...a))
  const m = mesh(parent, cylinderGeo, mat)
  m.scale.set(r, axis.length(), r)
  m.position.copy(axis).multiplyScalar(.5).add(V(...a))
  m.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
  return m
}
export function hose(parent, mat, points, r, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map(v => V(...v)), closed)
  return mesh(parent, new T.TubeGeometry(curve, points.length * 4, r, 6, closed), mat)
}
export function torus(parent, mat, x, y, z, radius, thickness, n = 40) {
  return mesh(parent, new T.TorusGeometry(radius, thickness, 10, n), mat, x, y, z)
}
// A set of cross-sections creates tailored clothing, curved bodywork and visors.
// Each ring: height, horizontal and depth radii, center Z, center X, squareness.
export function loft(parent, mat, rings, n = 32) {
  const pos = [], uv = [], indices = []
  const signed = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p)
  for (let j = 0; j < rings.length; j++) {
    const [y, w, d, z = 0, x = 0, p = 1] = rings[j]
    for (let i = 0; i <= n; i++) {
      const a = TAU * i / n
      pos.push(x + w * signed(Math.sin(a), p), y, z - d * signed(Math.cos(a), p))
      uv.push(i / n, j / (rings.length - 1))
      const k = j * (n + 1) + i
      if (i < n && j) indices.push(k - n - 1, k, k + 1, k - n - 1, k + 1, k - n)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(parent, g, mat)
}

export function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function bake(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const batches = new Map()
  root.traverse(m => {
    if (!m.isMesh) return
    if (!batches.has(m.material)) batches.set(m.material, [])
    const geo = m.geometry.index ? m.geometry.clone() : mergeVertices(m.geometry)
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld))
    batches.get(m.material).push(geo)
  })
  root.clear()
  for (const [mat, parts] of batches) mesh(root, mergeGeometries(parts), mat)
  return root
}

export const black = paint(0x151921, .5, .22)
export const rubber = paint(0x0e1015, .93)
export const metal = paint(0xaaaeb1, .26, .85)
export const gunmetal = paint(0x383d44, .36, .66)
export const glass = paint(0x1d2835, .12, .62, { envMapIntensity: 1.9 })
export const red = paint(0xee2109, .18, .24, { emissive: 0xff1302, emissiveIntensity: 1.5 })
export const lamp = unlit(0xfff6d7)
const shadeMap = texture(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#050813f9')
  g.addColorStop(.5, '#060710b9')
  g.addColorStop(1, '#06070f00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
})
const shade = unlit(0xffffff, { map: shadeMap, transparent: true, depthWrite: false })
export function shadow(parent, w, d, x = 0, z = 0) {
  const m = plane(parent, shade, x, .017, z, w, d)
  m.rotation.x = -PI / 2
  return m
}
export const glowMap = texture(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [[0, 1], [.08, .65], [.25, .23], [.6, .06], [1, 0]]) g.addColorStop(r, `rgba(255,255,255,${a})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
})
export function glow(parent, color, x, y, z, w, h = w, opacity = 1) {
  const m = new T.Sprite(new T.SpriteMaterial({
    map: glowMap, color, transparent: true, depthWrite: false, opacity, blending: T.AdditiveBlending,
  }))
  m.position.set(x, y, z)
  m.scale.set(w, h, 1)
  parent.add(m)
  return m
}
