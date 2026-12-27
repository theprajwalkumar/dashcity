import * as T from 'three'
import { group, mesh, paint, unlit, plane, rod, box, bake, texture, PI, V, metal, black, rubber, lamp, hose, sphere, glow } from './geometry.js'
import { random } from './race.js'

export async function loadArt() {
  const loader = new T.TextureLoader()
  const names = ['sky.webp', 'environment.jpg', 'asphalt_02.jpg', 'asphalt_02_nor_gl.jpg', 'asphalt_02_rough.jpg', 'concrete_wall_007.jpg']
  const maps = await Promise.all(names.map(name => loader.loadAsync(`/art/${name}`)))
  for (const [i, map] of maps.entries()) {
    if (i !== 3 && i !== 4) map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = i < 2 ? 2 : 8
  }
  const [sky, env, asphalt, normal, rough, concrete] = maps
  env.mapping = T.EquirectangularReflectionMapping
  return { sky, env, asphalt, normal, rough, concrete }
}

const lightPresets = [
  { sun: [.72, .205, -1], light: 0xffce8d, strength: 4.4, haze: 0xf2b88c, height: .0047, ambient: 0xd6e2ff, intensity: 1.34, env: 1.05 },
  { sun: [.91, .75, -.44], light: 0xfff3df, strength: 3.4, haze: 0xb9d6ed, height: .004, ambient: 0xcbe7ff, intensity: 1.63, env: 1.16 },
  { sun: [.2, .06, -1], light: 0xff9365, strength: 1.55, haze: 0x776888, height: .0062, ambient: 0x9eb9ff, intensity: 1.05, env: .72 },
]

export function atmosphere(scene, art, low) {
  scene.environment = art.env
  const uniforms = {
    panorama: { value: art.sky }, light: { value: V() }, mood: { value: 0 }, time: { value: 0 },
  }
  const sky = mesh(scene, new T.SphereGeometry(640, 40, 24), new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 ray;
      void main(){ray = position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 light;
      uniform sampler2D panorama;
      uniform float mood;
      void main(){
        vec3 v=normalize(ray);
        float a=atan(v.x,-v.z)-atan(light.x,-light.z);
        vec2 uv=vec2(.604+a/6.283185, .5+asin(clamp(v.y,-1.,1.))/.79/3.14159);
        vec3 c=texture2D(panorama,uv).rgb;
        float dist=length(v-light);
        float h=max(0.,v.y);
        if(mood<.5){
          vec3 hot=vec3(1.5,.63,.22);
          c=mix(c*vec3(.41,.61,.92),c*vec3(1.8,.82,.5)+hot*.27,exp(-h*3.7));
          c+=hot*(.34*exp(-h*11.)+1.06*exp(-dist*9.));
          c+=vec3(.84,.46,.18)*pow(.021/max(dist,.012),1.85);
        }else if(mood>1.5){
          c=c*vec3(.24,.21,.53)+vec3(1.,.21,.075)*exp(-h*16.)*.7;
        }else c=c*vec3(.87,1.,1.26);
        c+=vec3(3.,2.5,2.)*(1.-smoothstep(.023,.027,dist));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.castShadow = false
  sky.renderOrder = -5
  const sea = mesh(scene, new T.PlaneGeometry(1200, 1200), new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 pos;
      void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
      varying vec3 pos;
      uniform float time, mood;
      uniform vec3 light;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(21.22, 54.5)))*313.6); }
      void main(){
        vec3 v=normalize(pos-cameraPosition);
        float near=1.-smoothstep(8.,172.,length(pos-cameraPosition));
        float a=hash(floor(pos.xz*vec2(4.,11.)+time*1.9));
        float ripple=sin(pos.z*5.+pos.x*.45+time*1.4+sin(pos.x*2.+time));
        float glint=pow(max(0.,dot(normalize(v.xz),normalize(light.xz))),65.);
        vec3 c=mix(vec3(.37,.43,.49),vec3(.037,.113,.154),near);
        c+=.05*near*(a+ripple);
        if(mood<.5)c+=vec3(.98,.46,.15)*(.24+glint*(.3+near*max(0.,a+ripple)));
        if(mood>1.5)c*=vec3(.37,.34,.6);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }), 0, -1.25, 0)
  sea.rotation.x = -PI / 2
  sea.castShadow = false
  const ambient = new T.HemisphereLight(0xffffff, 0xb39687)
  const sun = new T.DirectionalLight()
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 125 })
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048)
  sun.shadow.normalBias = .017
  sun.shadow.bias = -.00013
  sun.shadow.radius = 3.2
  scene.add(sun, sun.target, ambient)
  const line = skyline(scene)
  const flock = group(scene)
  const bird = unlit(0x443842)
  const rnd = random(214)
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 41, y = rnd() * 8 + 17
    for (const s of [-1, 1]) {
      const wing = box(flock, bird, x + s * .16, y, -80, .36, .046, .09)
      wing.rotation.z = s * (.17 + rnd() * .45)
    }
  }
  bake(flock)
  return {
    preset(index) {
      const p = lightPresets[index]
      uniforms.mood.value = index
      uniforms.light.value.set(...p.sun).normalize()
      sun.color.set(p.light)
      sun.intensity = p.strength
      ambient.color.set(p.ambient)
      ambient.intensity = p.intensity
      scene.environmentIntensity = p.env
      scene.fog = new T.FogExp2(p.haze, p.height)
      line.children[0].material.emissive.set([0x846462, 0x596c84, 0x242036][index])
    },
    update(camera, center, t) {
      uniforms.time.value = t
      sky.position.copy(camera.position)
      sea.position.set(camera.position.x, -1.25, camera.position.z)
      sun.target.position.set(center.x, .3, center.z)
      sun.position.copy(sun.target.position).addScaledVector(uniforms.light.value, 69)
      line.position.set(camera.position.x * .76, 0, camera.position.z)
      flock.position.set(camera.position.x + 15 * Math.cos(t * .08), 3 + 3 * Math.sin(t * .14), camera.position.z)
    },
    light: uniforms.light.value,
  }
}

function skyline(scene) {
  const g = group(scene), rnd = random(927)
  const tower = new T.MeshLambertMaterial({
    vertexColors: true, fog: false,
    map: texture(256, 512, (c, w, h) => {
      c.fillStyle = '#cbcbcb'
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 36; j++) for (let i = 0; i < 12; i++) {
        c.fillStyle = rnd() < .14 ? '#eee2bd' : rnd() < .44 ? '#747474' : '#323232'
        c.fillRect(1 + i * 21, j * 14, 19, 11)
      }
    }),
    emissive: 0x705c5a,
  })
  for (let j = 0; j < 156; j++) {
    const angle = -.97 + j * .021
    const radius = 274 + rnd() * 123
    const x = Math.sin(angle) * radius, z = -Math.cos(angle) * radius
    const w = 5 + rnd() * 12
    const h = 4 + Math.pow(rnd(), 2.6) * (Math.cos(angle * 9) + 1.16) * 30 * (Math.abs(angle - .62) < .18 ? .21 : 1)
    const color = new T.Color(0x5d667e).multiplyScalar(.63 + rnd() * 1.5)
    const towerPart = (x, y, z, w, h, d) => {
      const part = box(g, tower, x, y, z, w, h, d)
      const geom = part.geometry = part.geometry.clone()
      const colors = new Float32Array(geom.attributes.position.count * 3)
      for (let k = 0; k < colors.length; k += 3) color.toArray(colors, k)
      geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    towerPart(x, h / 2 - 2, z, w, h, w)
    if (h > 23) {
      towerPart(x, h - 2, z, w * .65, 6, w * .68)
      if (j % 3 === 0) towerPart(x, h + 5, z, .45, 11, .45)
      else for (let y = 7; y < h - 1; y += 5) towerPart(x, y, z, w * 1.1, .71, w * 1.1)
    }
  }
  bake(g)
  g.children[0].castShadow = false
  return g
}

// Parametric ribbons keep curbs, painted markings and asphalt on the same bend.
function ribbon(track, x1, x2, y, uvScale = 1) {
  const v = [], uv = [], idx = []
  for (let d = -64; d <= track.length + 300; d += 2) {
    const k = v.length / 3
    for (const x of [x1, x2]) {
      const p = track.at(d, x)
      v.push(p.x, y, p.z)
      uv.push((x - x1) / uvScale, d / uvScale)
    }
    if (k) idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}
export function pavement(scene, art) {
  const road = paint(0xc6c4c6, .77, .06, {
    map: art.asphalt, normalMap: art.normal, normalScale: new T.Vector2(.48, .48),
    roughnessMap: art.rough,
  })
  road.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p=vMapUv*8.;
      float x=p.x-7.7;
      float stripe=abs(mod(x+1.8,3.6)-1.8);
      float grit=texture2D(map,vMapUv*.4).r;
      float wear=texture2D(map,vMapUv*1.91).r;
      float fade=smoothstep(.017,.11,wear+.018);
      float rubber=1.-smoothstep(.04,.52,abs(stripe-.97+grit*.23));
      diffuseColor.rgb*=.88+grit*1.5-rubber*.32;
      float aa=max(fwidth(x),.006);
      float dash=1.-smoothstep(.065-aa,.065+aa,stripe+grit*.04);
      float line=1.-smoothstep(.064-aa,.064+aa,abs(abs(x)-7.05));
      dash*=step(mod(p.y+4.,9.),3.6)*step(abs(x),6.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.77,.69),dash*fade);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.54,.085),line*fade);
      diffuseColor.rgb*=1.-.55*smoothstep(7.2,7.68,abs(x));
    `)
  }
  const stone = paint(0xe8dbcd, .96, 0, { map: art.concrete })
  const curbMap = texture(64, 512, (c, w, h) => {
    c.fillStyle = '#edb222'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#1d2027'; c.fillRect(0, 0, w, h / 2)
    c.fillStyle = '#362e286a'
    const rnd = random(12)
    for (let j = 0; j < 950; j++) c.fillRect(w * rnd(), h * rnd(), rnd() * 2, rnd() * 4)
  })
  curbMap.wrapT = T.RepeatWrapping
  const edge = paint(0xffffff, .8, 0, { map: curbMap, side: T.DoubleSide })
  const ground = group(scene)
  return track => {
    for (const m of ground.children) m.geometry.dispose()
    ground.clear()
    mesh(ground, ribbon(track, -7.7, 7.7, 0, 8), road).castShadow = false
    mesh(ground, ribbon(track, -36, -7.58, .144, 4), stone).castShadow = false
    mesh(ground, ribbon(track, 7.58, track.index === 2 ? 30 : 12.1, .144, 4), stone).castShadow = false
    for (const s of [-1, 1]) {
      const geo = ribbon(track, s * 7.56, s * 7.64, .17, 2)
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i += 2) pos.setY(i, -.01)
      geo.computeVertexNormals()
      mesh(ground, geo, edge).castShadow = false
      mesh(ground, ribbon(track, s * 7.64, s * 7.85, .17, 2), edge).castShadow = false
    }
  }
}

const curb = paint(0xf6b936, .78)
const steel = paint(0x515360, .35, .43)
const base = paint(0xada293)
function palmFronds() {
  const rnd = random(59)
  const mat = new T.MeshLambertMaterial({
    side: T.DoubleSide, alphaTest: .34,
    map: texture(512, 1024, c => {
      c.lineCap = 'round'
      for (const s of [-1, 1]) for (let i = 0; i < 98; i++) {
        const t = i / 98, y = 988 - 909 * t
        const x = 256 + s * (12 + (172 + rnd() * 72) * Math.pow(Math.sin(PI * t), .67))
        const end = y - 51 - rnd() * 83
        c.strokeStyle = `hsl(${70 + rnd() * 37} 45% ${17 + rnd() * 28}%)`
        c.lineWidth = 3 + rnd() * 9
        c.beginPath()
        c.moveTo(256, y)
        c.quadraticCurveTo(x - s * 30, y - 47, x, end)
        c.stroke()
      }
      c.strokeStyle = '#7b8a41'
      c.lineWidth = 9
      c.beginPath(); c.moveTo(256, 1024); c.lineTo(256, 54); c.stroke()
    }),
  })
  const crown = group()
  for (let i = 0; i < 23; i++) {
    const geo = new T.PlaneGeometry(1, 1, 4, 12)
    const pos = geo.attributes.position
    const len = 2.2 + 2 * rnd(), up = i / 22 * 4.2
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), t = pos.getY(j) + .5
      pos.setXYZ(j, x * 1.67, t * up - t * t * 2.45 - Math.abs(x) * .66, len * t * (1 - up * .112))
    }
    geo.computeVertexNormals()
    mesh(crown, geo, mat).rotation.y = i * 2.4 + rnd() * .6
  }
  bake(crown)
  return crown
}

function shopMaterials() {
  const list = [
    ['चाय घर', 'TEA HOUSE', '#953320'], ['सागर', 'SAGAR STORES', '#15585d'],
    ['पॅलेस', 'PALACE HOTEL', '#273d68'], ['मुंबई', 'MUMBAI CAFÉ', '#7d3c21'],
    ['भारत', 'BHARAT MOTORS', '#1a433b'], ['सिटी', 'CITY PHARMACY', '#235670'],
  ]
  return list.map(([local, label, color]) => {
    const map = texture(1024, 192, (ctx, w, h) => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#e6ba75'
      ctx.lineWidth = 5
      ctx.strokeRect(7, 7, w - 14, h - 14)
      ctx.fillStyle = '#fff6cd'
      ctx.font = 'bold 85px sans-serif'
      ctx.fillText(local, 36, 126, 280)
      ctx.font = '92px Anton, sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(label, 987, 137, 637)
    })
    return unlit(0xffffff, { map })
  })
}

function shopfront(seed) {
  const rnd = random(seed * 13 + 161)
  const map = texture(1024, 256, c => {
    c.fillStyle = '#201f20'; c.fillRect(0, 0, 1024, 256)
    for (let j = 0; j < 3; j++) {
      const x = 10 + 338 * j
      if (rnd() < .34) {
        for (let y = 8; y < 254; y += 5) {
          c.fillStyle = `hsl(208 6% ${21 + rnd() * 9}%)`
          c.fillRect(x, y, 326, 4)
        }
        continue
      }
      const bg = c.createLinearGradient(0, 0, 0, 256)
      bg.addColorStop(0, '#211820')
      bg.addColorStop(.38, '#936a4f')
      bg.addColorStop(1, '#242631')
      c.fillStyle = bg
      c.fillRect(x, 12, 326, 220)
      for (let i = 0; i < 5; i++) {
        const y = 57 + i * 34
        c.fillStyle = '#3a2620'; c.fillRect(x, y, 324, 7)
        for (let k = 0; k < 22; k++) {
          c.fillStyle = `hsl(${rnd() * 240} 36% ${23 + rnd() * 46}%)`
          c.fillRect(x + 15 * k, y - 2, 7 + rnd() * 6, -12 - rnd() * 15)
        }
      }
      c.fillStyle = '#141822c4'; c.fillRect(x, 0, 326, 245)
      c.fillStyle = '#ffe2ab'; c.shadowColor = '#ffad51'; c.shadowBlur = 24
      c.fillRect(x + 25, 30, 273, 5); c.shadowBlur = 0
      c.fillStyle = '#151a24'; c.fillRect(x + 159, 8, 8, 248)
      c.fillRect(x, 70, 324, 6)
      c.fillStyle = '#d9c8a388'; c.fillRect(x + 14, 92, 43, 54)
      c.fillStyle = '#eee6dd'; c.fillRect(x + 136, 149, 4, 23)
    }
  })
  return paint(0xf0eeef, .54, .16, { map, emissiveMap: map, emissive: 0xbfb4ad })
}

function facades(art) {
  const rnd = random(54), signs = shopMaterials()
  const window = paint(0x37424a, .32, .35)
  const warm = unlit(0xffc384)
  const awnings = [0x87312a, 0xd39242, 0x184e51].map(c => paint(c))
  const fronts = [0, 1, 2].map(shopfront)
  const leaves = paint(0x355530, .9)
  const terracotta = paint(0x965336)
  const walls = [0xd4b18b, 0x98aba4, 0xe1cbac, 0xb88463].map(c => paint(c, .98, 0, { map: art.concrete }))
  const blocks = []
  for (let i = 0; i < 6; i++) {
    const g = group()
    for (const offset of [-6, 6]) {
      const count = 2 + Math.floor(rnd() * 6), h = 4.5 + count * 3
      const shed = group(g, offset, 0, rnd() * .9)
      box(shed, walls[(i + (offset < 0 ? 1 : 0)) % 4], 0, h * .5, -4.9, 11.85, h, 9.8)
      for (let floor = 0; floor < count; floor++) {
        const y = 6 + floor * 3
        box(shed, base, 0, y - 1.47, .28, 12, .22, 1.32)
        for (let k = 0; k < 5; k++) {
          const x = k * 2.32 - 4.64
          box(shed, rnd() < .12 ? warm : window, x, y, .012, 1.66, 1.92, .079)
          box(shed, steel, x, y, .073, .045, 2, .04)
          if (k % 2 === 1 && rnd() < .72) {
            box(shed, base, x + .72, y + .56, .261, .73, .52, .4)
            box(shed, steel, x + .72, y + .56, .467, .56, .36, .02)
          }
        }
        if (i % 3 !== 2) {
          for (let j = 0; j < 3; j++) box(shed, steel, 0, y - .48 - j * .31, .85, 11.75, .045, .045)
          for (let j = 0; j < 12; j++) box(shed, steel, j - 5.5, y - .96, .85, .04, .97, .04)
        }
      }
      box(shed, base, 0, h, .11, 12, .4, .93)
      const variant = (i + (offset < 0 ? 1 : 0)) % 3
      plane(shed, fronts[variant], 0, 1.6, .06, 11.3, 2.94)
      for (let k = 0; k < 4; k++) box(shed, steel, k * 3.74 - 5.61, 1.7, .11, .16, 3.4, .14)
      box(shed, awnings[variant], 0, 3.03, .74, 11.42, .13, 1.73).rotation.x = .23
      box(shed, awnings[variant], 0, 2.76, 1.56, 11.4, .23, .054)
      if (variant !== 1) for (let k = 0; k < 16; k++) {
        box(shed, base, k * .71 - 5.4, 3.04, .74, .32, .144, 1.73).rotation.x = .23
        box(shed, base, k * .71 - 5.4, 2.76, 1.57, .32, .23, .065)
      }
      plane(shed, signs[(i + (offset < 0 ? 1 : 0)) % 6], 0, 3.97, .31, 8.96, 1.33)
      for (const s of [-1, 1]) {
        box(shed, base, s * 5.78, 2.3, .16, .47, 4.67, .75)
        box(shed, lamp, s * 2.6, 2.93, .54, 3.65, .06, .08)
        rod(shed, terracotta, [s * 4.7, .13, 1.21], [s * 4.7, .64, 1.21], .27)
        sphere(shed, leaves, s * 4.7, .91, 1.21, .36, .59, .36)
      }
      rod(shed, black, [3.4, h, -1.9], [3.4, h + 1.8, -1.9], 1.1)
      if (variant === 2) {
        rod(shed, steel, [-4.3, h, -1], [-4.3, h + 5, -1], .042)
        for (let n = 0; n < 4; n++) box(shed, steel, -4.3, h + 3 + n * .49, -1, 1.5, .047, .044)
      }
    }
    blocks.push(bake(g))
  }
  return blocks
}

function boulevard(side, market) {
  const g = group()
  if (side > 0 && !market) for (let i = 0; i < 24; i += 3) box(g, steel, 10.98, .81, i - 10.5, .086, .97, .085)
  if (side > 0 && !market) {
    box(g, base, 11, .18, 0, .5, .68, 24.4)
    for (let i = 0; i < 3; i++) box(g, steel, 10.98, .7 + .25 * i, 0, .066, .063, 24.35)
  }
  const x = side * 8.27
  if (side < 0 || market) {
    for (let j = 0; j < 3; j++) hose(g, black, [[x, 6 + j * .3, -8], [x + side * .25, 5 + j * .38, 4], [x, 6 + .3 * j, 16]], .014)
  }
  rod(g, steel, [x, .1, -8], [x, 8.5, -8], .063)
  rod(g, steel, [x, 7.71, -8], [x - side * 1.16, 8.88, -8], .064)
  rod(g, steel, [x, 8.5, -8], [x - side * 2.63, 9.18, -8], .059)
  box(g, steel, x - side * 2.73, 9.19, -8, 1.07, .14, .44)
  box(g, lamp, x - side * 2.73, 9.11, -8, 1.03, .04, .39)
  rod(g, steel, [x, .08, -8], [x, 1.34, -8], .144)
  for (let k = 0; k < 4; k++) rod(g, curb, [x, .21 + .3 * k, -8], [x, .36 + .3 * k, -8], .15)
  return bake(g)
}

function bridge() {
  const g = group(), concrete = paint(0xa29b97)
  for (const s of [-1, 1]) {
    rod(g, concrete, [s * 9.6, 0, 0], [s * 5.6, 40, 0], .91)
    for (let i = 1; i <= 8; i++) for (const dir of [-1, 1]) {
      rod(g, metal, [s * 6.44, 30 + i, 0], [s * 8.2, .25, dir * i * 6], .062)
    }
  }
  box(g, concrete, 0, 14, 0, 16.6, 1.16, 1.61)
  box(g, concrete, 0, 35, 0, 12.6, 1.73, 1.61)
  return bake(g)
}

function wayfinding(district, local, exit) {
  const g = group(), board = unlit(0xffffff, {
    map: texture(1024, 256, (c, w, h) => {
      c.fillStyle = '#14534f'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = c.fillStyle = '#f7f3dc'
      c.lineWidth = 6
      c.strokeRect(9, 9, w - 18, h - 18)
      c.fillRect(722, 11, 4, h - 22)
      c.font = 'bold 76px sans-serif'
      c.fillText(local, 182, 111, 514)
      c.font = 'bold 68px Arial'
      c.fillText(district, 180, 201, 510)
      c.font = 'bold 42px Arial'
      c.fillText('EXIT', 811, 87)
      c.font = 'bold 84px Arial'
      c.fillText(exit, 821, 183)
      c.fill(new Path2D('M46 116L103 48L160 116L124 116L124 207L82 207L82 116Z'))
    }),
  })
  rod(g, steel, [-8.47, .14, 0], [-8.47, 8.12, 0], .146)
  rod(g, steel, [-8.47, 6.7, 0], [.49, 6.7, 0], .134)
  rod(g, steel, [-8.47, 7.96, 0], [.49, 6.7, 0], .066)
  box(g, steel, -3.71, 6.75, .16, 7.59, 1.96, .12)
  plane(g, board, -3.71, 6.75, .23, 7.52, 1.88)
  return bake(g)
}

function bystanders() {
  const g = group()
  const skin = paint(0x874d32)
  const shirts = [paint(0x506985), paint(0xbc4e26), paint(0xe6c99b)]
  for (let i = 0; i < 3; i++) {
    const person = group(g, i % 2 * .47, .15, i * 1.47)
    person.rotation.y = i * 2.5
    person.scale.setScalar(1 - i * .049)
    const tee = shirts[i]
    for (const s of [-1, 1]) {
      const x = s * .114
      rod(person, black, [x, .08, s * .14], [x, .91, 0], .078)
      box(person, rubber, x, .053, s * .14 + .054, .139, .092, .267)
      rod(person, tee, [s * .189, 1.35, 0], [s * .254, 1.122, .02], .078)
      rod(person, skin, [s * .254, 1.122, .02], [s * .246, .863, .115], .051)
    }
    box(person, tee, 0, 1.132, 0, .421, .61, .292, .115)
    sphere(person, skin, 0, 1.571, .025, .124, .174, .133)
    sphere(person, rubber, 0, 1.655, -.014, .136, .118, .144)
  }
  return bake(g)
}

export function place(obj, track, d, x, y = 0) {
  const p = track.at(d, x)
  obj.position.set(p.x, y, p.z)
  obj.rotation.y = -p.yaw
}

export function streets(scene, art) {
  const crowns = palmFronds(), shops = facades(art), cable = bridge()
  const directions = [
    wayfinding('Nariman Point', 'नरीमन पॉइंट', '3'),
    wayfinding('Bandra', 'वांद्रे', '5'),
    wayfinding('Colaba', 'कुलाबा', '7'),
  ]
  scene.add(...directions)
  const people = bystanders()
  const sides = [boulevard(-1), boulevard(1), boulevard(1, true)]
  const trunk = paint(0x79583f, .91)
  const slots = []
  for (let j = 0; j < 14; j++) {
    const g = group(scene)
    const palms = []
    for (const s of [-1, 1]) {
      const palm = group(g, s * (s < 0 ? 9.55 : 9.08), 0, s < 0 ? 2 : -9)
      const h = 6 + (j * 7 + s) % 5
      rod(palm, trunk, [0, 0, 0], [s * .44, h, 0], .168)
      const crown = crowns.clone()
      crown.position.set(s * .44, h, 0)
      crown.rotation.y = j * 1.4
      palm.add(crown)
      palms.push(palm)
    }
    const buildings = [shops[j % 6].clone(), shops[(j + 3) % 6].clone()]
    buildings[0].position.x = -13.5
    buildings[0].rotation.y = PI / 2
    buildings[1].position.x = 13.5
    buildings[1].rotation.y = -PI / 2
    const pavement = sides.map(model => model.clone())
    const span = cable.clone()
    g.add(...buildings, ...pavement, span)
    const lights = [-1, 1].map(s => glow(g, 0xffbc68, s * 5.56, 9.03, -8, 6, 4, .65))
    const groupA = people.clone(), groupB = people.clone()
    groupA.position.set(-10, 0, 6)
    groupB.position.set(9, 0, -.5)
    groupB.rotation.y = PI
    g.add(groupA, groupB)
    slots.push({ g, palms, buildings, pavement, span, lights, groupA, groupB })
  }
  return (track, distance) => {
    const near = Math.floor((distance + 12) / 24)
    const signAt = 78 + Math.max(0, Math.ceil((distance - 98) / 392)) * 392
    for (const [index, sign] of directions.entries()) {
      sign.visible = index === track.index && signAt < track.length - 45 && signAt - distance < 253
      if (sign.visible) place(sign, track, signAt, 0)
    }
    for (let i = -1; i < slots.length - 1; i++) {
      const n = near + i, d = n * 24
      const { g, palms, buildings, pavement, span, lights, groupA, groupB } = slots[(n + slots.length) % slots.length]
      place(g, track, d, 0)
      const overWater = track.index === 1 && (n % 21 + 21) % 21 < 13
      const market = track.index === 2 || (!overWater && n % 19 >= 12)
      span.visible = overWater && n % 6 === 0
      groupA.visible = !overWater && n % 3 === 2 && i < 6
      groupB.visible = !overWater && n % 4 === 1 && i < 6
      pavement[1].visible = !market
      pavement[2].visible = market
      buildings[0].visible = !overWater
      buildings[1].visible = market
      for (const p of palms) p.visible = !overWater
      for (const light of lights) light.visible = track.index === 2
    }
  }
}
