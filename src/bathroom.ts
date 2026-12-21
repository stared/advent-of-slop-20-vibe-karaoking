import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { showerGlass } from './glass'

type Finish = T.MeshStandardMaterial
type Surfaces = { light: T.Texture; tile: T.Texture; stone: T.Texture }

function buildRoom(scene: T.Scene, maps: Surfaces, width: number, portrait: boolean, short: boolean) {
  // At z=0, one world unit is the height of the camera's field of view.
  const unit = Math.min(width * 0.82, 1)
  const mirrorW = width * (portrait ? 0.87 : short ? 0.76 : 0.695)
  const mirrorH = portrait ? 0.736 : short ? 0.796 : 0.59
  const cy = portrait ? 0.034 : short ? -0.01 : 0.056
  const finish = (color: number, metalness = 0, roughness = 0.54) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const bronze = finish(0xb78a53, 0.91, 0.29)
  const gold = finish(0xe6b376, 0.95, 0.18)
  const black = finish(0x282320, 0.42, 0.33)
  const porcelain = finish(0xeee7d6, 0.05, 0.22)
  const warm = finish(0xffefd0)
  warm.emissive.set(0xffdd9b)
  warm.emissiveIntensity = 3
  const mirror = finish(0x364546, 1, 0.145)
  // The tinted glass reflects the opposite wall. Sample the full-resolution
  // panorama for the reflection rather than the diffuse lighting mip levels.
  mirror.onBeforeCompile = (shader) => {
    shader.uniforms.panorama = { value: maps.light }
    shader.fragmentShader =
      'uniform sampler2D panorama;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      vec2 uvMirror=vec2(.237+atan(ray.x,ray.z)*.35,.49+asin(ray.y)*.55);
      vec3 reflection=texture2D(panorama,uvMirror,1.3).rgb;
      outgoingLight = vec3(.009,.021,.023)+reflection*vec3(.096,.14,.15);
      #include <opaque_fragment>
    `,
      )
  }
  const wall = finish(0x8dbcb6, 0.03, 0.35)
  wall.map = maps.tile
  maps.tile.repeat.set((width + 0.6) / 0.98, 1.5)
  wall.bumpMap = maps.tile
  wall.bumpScale = 0.0018
  const marble = finish(0xdac6af, 0, 0.4)
  marble.map = maps.stone
  maps.stone.repeat.set(2.4, 1)
  marble.bumpMap = maps.stone
  marble.bumpScale = 0.001

  function place(geometry: T.BufferGeometry, material: Finish, x: number, y: number, z: number) {
    const object = new T.Mesh(geometry, material)
    object.position.set(x, y, z)
    object.receiveShadow = object.castShadow = true
    scene.add(object)
    return object
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, mat: Finish, r = 0.002) {
    return place(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z)
  }
  function cylinder(x: number, y: number, z: number, r: number, h: number, mat: Finish) {
    return place(new T.CylinderGeometry(r, r, h, 40), mat, x, y, z)
  }
  function pipe(path: number[][], r: number, mat: Finish) {
    const curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x, y, z)))
    return place(new T.TubeGeometry(curve, 48, r, 16, false), mat, 0, 0, 0)
  }
  function lathe(x: number, y: number, z: number, profile: number[][], mat: Finish) {
    return place(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        64,
      ),
      mat,
      x,
      y,
      z,
    )
  }
  place(new T.PlaneGeometry(width + 0.6, 1.47), wall, 0, 0, -0.074)
  // Recessed, illuminated, smoked mirror with a narrow polished edge.
  function panel(w: number, h: number, z: number, d: number, mat: Finish) {
    const r = Math.min(w * 0.1, h * 0.14, 0.065)
    const shape = new T.Shape()
    const a = w / 2 - r,
      b = h / 2 - r
    shape.moveTo(-a, -h / 2)
    for (const [i, x, y] of [
      [0, a, -b],
      [1, a, b],
      [2, -a, b],
      [3, -a, -b],
    ] as const)
      shape.absarc(x, y, r, ((i - 1) * Math.PI) / 2, (i * Math.PI) / 2, false)
    shape.closePath()
    place(
      new T.ExtrudeGeometry(shape, { depth: d, bevelSegments: 3, bevelThickness: 0.001, bevelSize: 0.001 }),
      mat,
      0,
      cy,
      z,
    )
  }
  panel(mirrorW - 0.025, mirrorH - 0.025, -0.073, 0.04, black)
  panel(mirrorW + 0.014, mirrorH + 0.014, -0.044, 0.034, bronze)
  panel(mirrorW + 0.006, mirrorH + 0.006, -0.009, 0.003, warm)
  panel(mirrorW, mirrorH, -0.005, 0.004, mirror)
  const led = new T.PointLight(0xffbe71, 0.035, 0.28)
  led.position.set(0, cy + mirrorH / 2 + 0.03, 0.02)
  scene.add(led)

  // A stone vanity, shallow ceramic basin, arched mixer and two valve handles.
  const surface = cy - mirrorH / 2 - (portrait ? 0.065 : 0.105)
  box(0, surface - 0.035, 0.045, width + 0.4, 0.07, 0.29, marble, 0.005)
  box(0, surface - 0.16, 0.015, width + 0.4, 0.2, 0.29, bronze)
  const scale = portrait ? 0.66 : short ? 0.62 : 1
  const basin = lathe(
    0,
    surface,
    0.195,
    [
      [0, 0],
      [0.185, 0],
      [0.222, 0.014],
      [0.247, 0.063],
      [0.247, 0.068],
      [0.243, 0.071],
      [0.238, 0.071],
      [0.231, 0.055],
      [0.21, 0.026],
      [0.174, 0.016],
      [0, 0.016],
    ],
    porcelain,
  )
  basin.scale.set(scale, scale, scale * 0.54)
  cylinder(-0.039 * scale, surface + 0.01, 0.03, 0.025 * scale, 0.02, gold)
  const spout = pipe(
    [
      [0, 0, 0],
      [0, 0.115, 0],
      [0, 0.155, 0.01],
      [0, 0.175, 0.038],
      [0, 0.175, 0.073],
      [0, 0.148, 0.098],
      [0, 0.13, 0.098],
    ],
    0.011,
    gold,
  )
  spout.position.set(-0.039 * scale, surface, 0.03)
  spout.rotation.y = 0.46
  spout.scale.setScalar(scale)
  cylinder(0.0045 * scale, surface + 0.13 * scale, 0.03 + 0.088 * scale, 0.012 * scale, 0.009 * scale, bronze)
  for (const sign of [-1, 1]) {
    const x = (sign * 0.09 - 0.039) * scale
    cylinder(x, surface + 0.025 * scale, 0.034, 0.014 * scale, 0.05 * scale, bronze)
    cylinder(x, surface + 0.004, 0.034, 0.026 * scale, 0.008, gold)
    box(
      x + sign * 0.012 * scale,
      surface + 0.049 * scale,
      0.034,
      0.065 * scale,
      0.009 * scale,
      0.014 * scale,
      gold,
      0.004,
    )
  }
  function bottle(x: number, z: number, size: number, color: number) {
    const mat = finish(color, 0.13, 0.19)
    const s = size * unit
    const base = lathe(
      x,
      surface,
      z,
      [
        [0, 0],
        [0.036, 0],
        [0.039, 0.006],
        [0.039, 0.105],
        [0.037, 0.116],
        [0.028, 0.124],
        [0.016, 0.126],
        [0.014, 0.14],
        [0, 0.14],
      ],
      mat,
    )
    base.scale.setScalar(s)
    cylinder(x, surface + 0.065 * s, z, 0.0393 * s, 0.064 * s, finish(0xd6c6a9))
    cylinder(x, surface + 0.143 * s, z, 0.017 * s, 0.021 * s, black)
    cylinder(x, surface + 0.16 * s, z, 0.007 * s, 0.02 * s, bronze)
    box(x + 0.012 * s, surface + 0.173 * s, z, 0.055 * s, 0.008 * s, 0.016 * s, black)
    for (const h of [0.082, 0.076, 0.056, 0.052, 0.048])
      box(x, surface + h * s, z + 0.0395 * s, 0.024 * s, 0.001 * s, 0.0004, black, 0.0001)
  }
  bottle(-width * 0.31, 0.08, 1.12, 0x743312)
  bottle(-width * 0.25, 0.11, 0.85, 0x204c3e)
  const vaseX = width * (portrait ? 0.382 : 0.352)
  const vase = lathe(
    vaseX,
    surface,
    0.072,
    [
      [0, 0],
      [0.046, 0],
      [0.06, 0.02],
      [0.068, 0.081],
      [0.06, 0.108],
      [0.035, 0.13],
      [0.033, 0.147],
      [0.027, 0.149],
      [0.026, 0.117],
      [0, 0.102],
    ],
    porcelain,
  )
  vase.scale.setScalar(unit)
  // Small eucalyptus branches with cupped leaves, each pair facing the light.
  const greens = [0x304928, 0x597141, 0x5d714f, 0x284737].map((c) => {
    const m = finish(c, 0.03, 0.48)
    m.side = T.DoubleSide
    return m
  })
  for (let i = 0; i < 6; i++) {
    const dx = (0.02 + Math.cos(i * 2.35) * 0.11) * unit
    const h = (0.16 + 0.098 * Math.sin(i * 8)) * unit
    const z = 0.072 + Math.sin(i * 2.35) * 0.1 * unit
    const base = surface + 0.125 * unit
    pipe(
      [
        [vaseX, base, 0.072],
        [vaseX + dx * 0.42, base + h * 0.6, z * 0.5 + 0.036],
        [vaseX + dx, base + h, z],
      ],
      0.0015 * unit,
      greens[1]!,
    )
    for (let j = 1; j <= 7; j++) {
      const t = j / 7
      const g = new T.SphereGeometry(1, 16, 10)
      const points = g.attributes.position!
      for (let k = 0; k < points.count; k++) {
        const x = points.getX(k)
        points.setY(k, points.getY(k) + 1.55 * x * x)
        points.setZ(k, points.getZ(k) * (1 - 0.3 * x))
      }
      g.computeVertexNormals()
      const leaf = place(
        g,
        greens[(i + j) % 4]!,
        vaseX + dx * t + (j % 2 ? 1 : -1) * 0.018 * unit,
        base + h * t,
        z * t + 0.072 * (1 - t),
      )
      leaf.scale.set(0.037 * unit, 0.0016 * unit, 0.019 * unit)
      leaf.rotation.set(Math.sin(i + j) * 0.7, 0.1 * j, i * 0.55 + Math.sin(j) * 0.54)
    }
  }
  if (!portrait) {
    for (const sign of [-1, 1]) {
      const x = sign * (mirrorW / 2 + (width - mirrorW) * 0.235)
      cylinder(x, cy, -0.052, 0.049, 0.036, bronze).rotation.x = Math.PI / 2
      cylinder(x, cy, 0.001, 0.025, 0.27, warm)
      for (let j = 0; j < 20; j++) {
        const a = (j * Math.PI) / 10
        cylinder(x + Math.cos(a) * 0.026, cy, 0.001 + Math.sin(a) * 0.026, 0.002, 0.27, porcelain)
      }
      for (const side of [-1, 1]) cylinder(x, cy + side * 0.142, 0.001, 0.03, 0.018, gold)
      const bulb = new T.PointLight(0xffba70, 0.062, 0.5)
      bulb.position.set(x, cy, 0.057)
      scene.add(bulb)
    }
  }
  const sun = new T.DirectionalLight(0xffeddb, 1.6)
  sun.position.set(-1.3, 1.6, 1.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  const reach = Math.max(width * 0.58, 0.9)
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 0.1,
    far: 5,
  })
  sun.shadow.normalBias = 0.001
  sun.shadow.radius = 4
  scene.add(sun, new T.HemisphereLight(0xfff3df, 0x836452, 0.57))
}

// The shower fittings sit on the viewer's side of the glass and stay in focus.
function addShowerHead(front: T.Scene, width: number, portrait: boolean) {
  const brass = new T.MeshStandardMaterial({ color: 0xc2a77e, metalness: 0.96, roughness: 0.21 })
  const face = new T.MeshStandardMaterial({ color: 0x848582, metalness: 0.8, roughness: 0.36 })
  const rubber = new T.MeshStandardMaterial({ color: 0x23211e })
  const group = new T.Group()
  function disc(r: number, h: number, y: number, m: Finish) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r, r, h, 80), m)
    mesh.position.y = y
    group.add(mesh)
  }
  disc(0.097, 0.014, 0, brass)
  disc(0.093, 0.004, -0.007, face)
  disc(0.032, 0.014, 0.012, brass)
  disc(0.017, 0.048, 0.03, brass)
  disc(0.012, 0.28, 0.18, brass)
  const lip = new T.Mesh(new T.TorusGeometry(0.095, 0.002, 10, 80), brass)
  lip.rotation.x = Math.PI / 2
  lip.position.y = -0.007
  group.add(lip)
  const jets = new T.InstancedMesh(new T.CylinderGeometry(0.002, 0.0028, 0.004, 10), rubber, 126)
  let index = 0
  for (let ring = 1; ring <= 6; ring++) {
    for (let i = 0; i < 6 * ring; i++) {
      const angle = (Math.PI * i) / (3 * ring)
      jets.setMatrixAt(
        index++,
        new T.Matrix4().makeTranslation(
          0.0143 * ring * Math.cos(angle),
          -0.01,
          0.0143 * ring * Math.sin(angle),
        ),
      )
    }
  }
  group.add(jets)
  group.rotation.set(-0.39, 0, 0.32)
  const depth = 0.6
  const projected = (1.45 - depth) / 1.45
  group.position.set(-width * 0.482 * projected, (portrait ? 0.453 : 0.404) * projected, depth)
  group.scale.setScalar(Math.min(width * 1.03, 1) * projected)
  front.add(group, new T.HemisphereLight(0xfff0cc, 0xc0ad9d, 1.3))
}

export async function bathroom(main: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false })
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  canvas.id = 'vanity'
  canvas.title = 'Drag to wipe the glass'
  const loader = new T.TextureLoader()
  const [light, tile, stone] = await Promise.all(
    ['light', 'tile', 'stone'].map(async (name) => {
      const tex = await loader.loadAsync(import.meta.env.BASE_URL + 'bath/' + name + '.webp')
      tex.colorSpace = T.SRGBColorSpace
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      return tex
    }),
  )
  const maps = { light: light!, tile: tile!, stone: stone! }
  maps.light.mapping = T.EquirectangularReflectionMapping
  const scene = new T.Scene()
  const front = new T.Scene()
  front.environment = maps.light
  scene.environment = maps.light
  scene.environmentIntensity = 0.87
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const camera = new T.PerspectiveCamera((2 * Math.atan(0.5 / 1.45) * 180) / Math.PI, 1, 0.01, 6)
  camera.position.z = 1.45
  const glass = showerGlass(renderer, main)
  let built = false
  const render = () => {
    if (document.body.dataset.room !== 'shower') return
    const w = main.clientWidth,
      h = main.clientHeight
    const dpr = Math.min(devicePixelRatio, 2, 2200 / Math.max(w, h))
    if (built && canvas.width === Math.round(w * dpr) && canvas.height === Math.round(h * dpr)) return
    renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    for (const layer of [scene, front]) {
      layer.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.DirectionalLight) o.shadow.dispose()
      })
      layer.clear()
    }
    const portrait = matchMedia('(max-width:699px),(max-aspect-ratio:4/5)').matches
    const short = !portrait && innerHeight <= 570
    buildRoom(scene, maps, w / h, portrait, short)
    addShowerHead(front, w / h, portrait)
    glass.capture(scene, front, camera, portrait, short)
    built = true
    main.classList.add('modeled')
  }
  main.prepend(canvas)
  canvas.addEventListener('webglcontextlost', () => main.classList.remove('modeled'))
  canvas.addEventListener('webglcontextrestored', () => {
    built = false
    render()
  })
  let frame = 0
  function redraw() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(render)
  }
  new ResizeObserver(redraw).observe(main)
  return redraw
}
