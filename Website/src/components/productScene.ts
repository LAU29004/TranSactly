import {phoneDisplay} from './phoneDisplay'
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

function panel(w: number, h: number, r: number, depth = 0) {
  const path = new T.Shape()
  const x = w / 2 - r,
    y = h / 2 - r
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * i) / 2
    path.absarc(
      i === 0 || i === 3 ? x : -x,
      i < 2 ? y : -y,
      r,
      a,
      a + Math.PI / 2,
      false
    )
  }
  if (depth)
    return new T.ExtrudeGeometry(path, {
      depth,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 8,
    })
  const geo = new T.ShapeGeometry(path, 10)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5)
  return geo
}

function paint(draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  draw(c.getContext('2d')!)
  return new T.CanvasTexture(c)
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => T.MathUtils.smoothstep(v, 0, 1)

export function mount(
  track: HTMLElement,
  stage: HTMLElement,
  fallback: () => void
) {
  gsap.registerPlugin(ScrollTrigger)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 60)
  const room = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const studio = pmrem.fromScene(room, 0.035)
  room.dispose()
  pmrem.dispose()
  scene.environment = studio.texture
  scene.environmentIntensity = 1.35
  const key = new T.DirectionalLight(0xfff5e2, 2)
  key.position.set(-4, 5, 7)
  scene.add(key)
  const table = new T.Group(),
    phone = new T.Group()
  scene.add(table)
  table.add(phone)
  function add<M extends T.Material>(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    material: M,
    x = 0,
    y = 0,
    z = 0
  ) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const shade = paint((ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#261500')
    g.addColorStop(0.55, 'rgba(38,21,0,.6)')
    g.addColorStop(1, 'rgba(38,21,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
  })
  function shadow(parent: T.Object3D, w: number, h: number) {
    return add(
      parent,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: shade,
        transparent: true,
        depthWrite: false,
      })
    )
  }
  const base = shadow(phone, 3.7, 6.6)
  base.position.set(0.12, -0.21, -0.012)
  const metal = new T.MeshStandardMaterial({
    color: 0x62636a,
    metalness: 0.94,
    roughness: 0.24,
  })
  const black = new T.MeshStandardMaterial({
    color: 0x060609,
    metalness: 0.5,
    roughness: 0.24,
  })
  add(phone, panel(2, 4.32, 0.29, 0.18), metal, 0, 0, 0.012)
  add(phone, panel(1.97, 4.29, 0.28, 0.018), black, 0, 0, 0.201)
  for (const [x, y, h] of [
    [1.02, 0.42, 0.5],
    [-1.02, 0.91, 0.31],
    [-1.02, 0.49, 0.31],
    [-1.02, 1.38, 0.17],
  ]) {
    add(phone, panel(0.035, h, 0.017, 0.068), metal, x, y, 0.075)
  }
  const screen = new T.CanvasTexture(phoneDisplay())
  screen.anisotropy = 4
  screen.colorSpace = T.SRGBColorSpace
  const display = add(
    phone,
    panel(1.89, 4.21, 0.25),
    new T.MeshBasicMaterial({ map: screen }),
    0,
    0,
    0.233
  )
  const glass = add(
    phone,
    panel(1.9, 4.22, 0.25),
    new T.MeshPhysicalMaterial({
      transparent: true,
      opacity: 0.12,
      roughness: 0.085,
      metalness: 1,
      color: 0xffffff,
    }),
    0,
    0,
    0.235
  )
  add(phone, panel(0.51, 0.116, 0.058), black, 0, 1.999, 0.238)
  add(
    phone,
    new T.CircleGeometry(0.036, 24),
    new T.MeshPhysicalMaterial({ color: 0x192440, clearcoat: 1 }),
    0.186,
    2,
    0.24
  )

  // Relief map for the stamped faces and knurled rim.
  const stamp = paint((c) => {
    c.fillStyle = '#444'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = c.fillStyle = '#fff'
    c.translate(128, 128)
    for (const radius of [122, 100, 96]) {
      c.lineWidth = radius === 122 ? 7 : 2
      c.beginPath()
      c.arc(0, 0, radius, 0, 2 * Math.PI)
      c.stroke()
    }
    for (let i = 0; i < 72; i++) {
      c.rotate(Math.PI / 36)
      c.fillRect(-1.5, 104, 3, 10)
    }
    c.font = 'bold 154px Arial'
    c.textAlign = 'center'
    c.fillText('₹', 0, 55)
  })
  const grooves = paint((c) => {
    c.fillStyle = 'white'
    for (let i = 0; i < 256; i += 8) c.fillRect(i, 0, 4, 256)
  })
  grooves.wrapS = T.RepeatWrapping
  grooves.repeat.x = 3
  // Brushed gold with a polished crest and darker recessed field.
  const finish = paint((c) => {
    const g = c.createLinearGradient(20, 0, 236, 256)
    const tones = [64, 145, 233, 120, 56, 95, 202, 255]
    tones.forEach((v, i) => {
      g.addColorStop(i / 7, 'rgb(' + v + ',' + v + ',' + v + ')')
    })
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    c.globalCompositeOperation = 'multiply'
    c.globalAlpha = 0.55
    c.drawImage(stamp.image, 0, 0)
  })
  const gold = { color: 0xffbb48, metalness: 0.96, roughness: 0.29 }
  const face = new T.MeshStandardMaterial({
    ...gold,
    map: finish,
    bumpMap: stamp,
    bumpScale: 0.48,
  })
  const edge = new T.MeshStandardMaterial({
    ...gold,
    color: 0xd28a29,
    bumpMap: grooves,
    bumpScale: 0.55,
  })
  const disk = new T.CylinderGeometry(1, 1, 0.24, 64)
  disk.rotateX(Math.PI / 2)
  const lip = new T.TorusGeometry(0.96, 0.04, 6, 64)
  const rim = new T.MeshStandardMaterial({ ...gold, roughness: 0.17 })
  // Coordinates are local to the tilted surface. Last field is stack level.
  const spots = [
    [-1.45, -1.53, 0.36, 0],
    [1.53, -0.98, 0.39, 0],
    [-1.39, 0.84, 0.29, 0],
    [0.75, -1.74, 0.28, 0],
    [-0.79, 1.56, 0.26, 0],
    [1.5, 1.27, 0.34, 0],
    [-1.45, -1.53, 0.36, 1],
    [1.53, -0.98, 0.39, 1],
    [1.34, -1.9, 0.28, 0],
    [-1.53, -0.52, 0.32, 0],
    [1.53, -0.98, 0.39, 2],
    [-1.45, -1.53, 0.36, 2],
    [-2.12, -1.81, 0.35, 0],
    [2.23, -1.54, 0.37, 0],
    [-2.42, -0.85, 0.44, 0],
    [2.49, 0.51, 0.34, 0],
    [-2.04, 1.58, 0.4, 0],
    [3.08, -1.07, 0.31, 0],
    [-3.22, -1.41, 0.3, 0],
    [2.23, -1.54, 0.37, 1],
    [2.81, 1.65, 0.26, 0],
    [-3.06, 0.43, 0.27, 0],
    [-2.12, -1.81, 0.35, 1],
    [2.23, -1.54, 0.37, 2],
  ]
  const coins = spots.map(([x, y, r, level], i) => {
    const group = new T.Group()
    table.add(group)
    group.scale.setScalar(r)
    const coin = new T.Mesh(disk, [edge, face, face])
    group.add(coin)
    add(group, lip, rim, 0, 0, 0.12)
    add(group, lip, rim, 0, 0, -0.12)
    const contact = shadow(table, r * 3.4, r * 3.4)
    const surface = Math.abs(x) < 1 ? 0.24 : level * r * 0.32
    return { group, contact, x, y, r, level, surface }
  })
  // Strands of light follow a twisting elliptical path around the product.
  const trails = new T.Group()
  table.add(trails)
  const strands = Array.from({ length: 32 }, (_, i) => {
    const points = Array.from({ length: 181 }, (_, j) => {
      const a = (j * Math.PI) / 90
      const radius = 3.05 + i * 0.039
      return new T.Vector3(
        radius * Math.cos(a),
        (0.86 + i * 0.022) * Math.sin(a) + 0.42 * Math.sin(2 * a + i * 0.05),
        0.7 * Math.sin(a) - 1.25
      )
    })
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({
        color: i % 6 === 0 ? 0xffd383 : 0x91b8ff,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    )
    trails.add(line)
    return line
  })
  const floating = [
    [-1.58, 1.34, 0.75],
    [1.25, -1.49, 0.66],
    [1.85, 1.39, -0.35],
    [-1.78, -1.28, -0.35],
  ]
  const pointer = { x: 0, y: 0 }
  const narrow = matchMedia('(max-width:900px),(max-height:640px)')
  let frame = 0
  function requestDraw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        draw()
      })
  }
  const steer = gsap.quickTo(pointer, 'x', {
    duration: 0.65,
    ease: 'power3.out',
    onUpdate: requestDraw,
  })
  const pitch = gsap.quickTo(pointer, 'y', {
    duration: 0.65,
    ease: 'power3.out',
    onUpdate: requestDraw,
  })
  function follow(e: PointerEvent) {
    if (!visible || e.pointerType !== 'mouse') return
    steer(e.clientX / window.innerWidth - 0.5)
    pitch(e.clientY / window.innerHeight - 0.5)
  }
  window.addEventListener('pointermove', follow)
  let lastPan = -1
  const state = { progress: 0 }
  let timeline: gsap.core.Tween | undefined
  let disposed = false
  let visible = true

  function draw() {
    if (!visible || disposed) return
    const p = state.progress
    const height = Math.max(
      6.12,
      (narrow.matches ? 4.65 : 9.05 - 4.4 * ease(p / 0.44)) / camera.aspect
    )
    camera.position.z = height / (2 * Math.tan(Math.PI / 12))
    const reveal = ease(p / 0.44)
    const rest = ease((p - 0.38) / 0.24)
    const opening = 1 - reveal
    const pan = narrow.matches ? 0 : 0.237 * (1 - ease((p - 0.075) / 0.36))
    if (pan !== lastPan) {
      lastPan = pan
      stage.style.setProperty('--focus', 50 + pan * 100 + '%')
    }
    table.position.set(pan * height * camera.aspect, -0.08 - 0.14 * opening, 0)
    table.rotation.set(
      -0.55 * rest - 0.14 * opening,
      0.08 * opening,
      0.145 * rest
    )
    trails.rotation.set(
      -0.09,
      0.28 * opening,
      0.43 + p * 1.2 + pointer.y * 0.14
    )
    trails.scale.setScalar(1 + 0.55 * reveal)
    trails.visible = p < 0.58
    strands.forEach(({ material }, i) => {
      material.opacity =
        (i % 6 === 0 ? 0.29 : 0.095) * (1 - ease((p - 0.25) / 0.33))
    })
    const zoom = Math.sin(Math.PI * ease(p / 0.57))
    phone.scale.setScalar(1 + 0.17 * zoom)
    phone.rotation.y = opening * (-0.52 + pointer.x * 0.32) + 0.31 * zoom
    phone.rotation.x = opening * (0.05 + pointer.y * 0.2)
    phone.rotation.z = opening * (-0.179 + pointer.x * 0.06) + 0.09 * zoom
    phone.position.y = 0.04 * zoom
    key.position.set(-4 + pointer.x * 6 + reveal * 4, 5 - pointer.y * 6, 7)
    glass.material.opacity = 0.008 + 0.018 * opening
    base.material.opacity = 0.38 * rest
    display.material.color.setScalar(1)
    coins.forEach(({ group, contact, x, y, r, level, surface }, i) => {
      if (i < floating.length && p < 0.45) {
        const [u, v, d] = floating[i]
        const arc = ease(p / 0.45)
        const angle = arc * 2.6
        const radius = 1 + arc * 1.8
        group.visible = true
        contact.visible = false
        group.position.set(
          (u * Math.cos(angle) - v * Math.sin(angle)) * radius +
            pointer.x * 0.22 * d,
          (v * Math.cos(angle) + u * Math.sin(angle)) * radius +
            pointer.y * 0.26 * d,
          d + arc * 2
        )
        group.rotation.set(
          0.38 + i * 0.28 + angle * 2,
          0.62 - i * 0.47 + angle + pointer.x * 0.3,
          i * 0.9 - 0.4 + angle
        )
        group.scale.setScalar(
          r * (i === 1 ? 1.13 : 1) * (1 - ease((p - 0.24) / 0.21))
        )
        return
      }
      group.scale.setScalar(r)
      const delay = level
        ? 0.104 + level * 0.046 + (i % 3) * 0.004
        : ((i * 7) % 17) * 0.008
      const t = (p - 0.45 - delay) / 0.115
      group.visible = contact.visible =
        t > 0 && (i < 12 || camera.aspect > 0.98)
      if (!group.visible) return
      const flight = 1 - clamp(t) ** 2
      const bounce = (start: number, duration: number) => {
        const u = clamp((t - start) / duration)
        return 4 * u * (1 - u)
      }
      const lift = 0.36 * bounce(1, 0.38) + 0.085 * bounce(1.38, 0.2)
      const tilt = flight * (3 + (i % 4)) + lift * 0.85
      const z = surface + r * 0.16 + flight * 4 + lift
      group.position.set(
        x + Math.sin(i * 4) * flight * 0.76,
        y + flight * (height * 0.72 + 2),
        z
      )
      group.rotation.set(tilt, Math.sin(i) * tilt, i * 2.41 + flight * 4 + lift)
      contact.position.set(x + 0.04, y - 0.05, surface + 0.002)
      contact.material.opacity = (0.48 * (1 - flight) ** 6) / (1 + lift * 6)
    })
    renderer.render(scene, camera)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = stage
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.25), w < 700 ? 2 : 1.65))
    renderer.setSize(w, h, false)
    draw()
  }
  const size = new ResizeObserver(resize)
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) draw()
  })
  function start() {
    if (disposed) return
    try {
      stage.append(renderer.domElement)
      renderer.domElement.addEventListener('webglcontextlost', fallback)
      track.dataset.live = 'true'
      resize()
      size.observe(stage)
      visibility.observe(stage)
      timeline = gsap.to(state, {
        progress: 1,
        ease: 'none',
        onUpdate: requestDraw,
        scrollTrigger: {
          trigger: track,
          start: () =>
            narrow.matches
              ? 'top+=' +
                Math.max(
                  0,
                  stage.previousElementSibling!.clientHeight -
                    (innerHeight - stage.clientHeight) / 2
                ) +
                ' top'
              : 'top top',
          end: 'bottom bottom',
          scrub: 0.58,
        },
      })
    } catch {
      fallback()
    }
  }
  queueMicrotask(start)
  return () => {
    disposed = true
    window.removeEventListener('pointermove', follow)
    cancelAnimationFrame(frame)
    steer.tween.kill()
    pitch.tween.kill()
    strands.forEach((line) => {
      line.geometry.dispose()
      line.material.dispose()
    })
    stage.style.removeProperty('--focus')
    timeline?.scrollTrigger?.kill()
    timeline?.kill()
    size.disconnect()
    visibility.disconnect()
    renderer.domElement.removeEventListener('webglcontextlost', fallback)
    renderer.domElement.remove()
    const resources = new Set<T.BufferGeometry | T.Material | T.Texture>([
      screen,
      shade,
      stamp,
      finish,
      grooves,
    ])
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        resources.add(obj.geometry)
        for (const mat of [obj.material].flat()) resources.add(mat)
      }
    })
    resources.forEach((resource) => resource.dispose())
    studio.dispose()
    renderer.dispose()
  }
}
