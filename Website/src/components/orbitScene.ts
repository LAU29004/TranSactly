import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function mountOrbit(node: HTMLElement, reset: () => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 25)
  camera.position.z = 6
  const scene = new T.Scene()
  const room = new RoomEnvironment()
  const gen = new T.PMREMGenerator(renderer)
  const light = gen.fromScene(room, 0.03)
  scene.environment = light.texture
  scene.environmentIntensity = 1.65
  room.dispose()
  gen.dispose()
  const group = new T.Group()
  scene.add(group)
  const gold = new T.MeshStandardMaterial({
    color: 0xffc66b,
    metalness: 1,
    roughness: 0.2,
  })
  const silver = new T.MeshStandardMaterial({
    color: 0x8399d1,
    metalness: 0.94,
    roughness: 0.22,
  })
  const ring = new T.TorusGeometry(1.21, 0.096, 16, 96)
  const wire = new T.TorusGeometry(1.38, 0.009, 6, 96)
  const bead = new T.SphereGeometry(0.16, 24, 16)
  const rings = [gold, silver, gold].map((material, i) => {
    const axis = new T.Group()
    group.add(axis)
    axis.add(new T.Mesh(ring, material), new T.Mesh(wire, material))
    const satellite = new T.Mesh(bead, material)
    satellite.position.x = 1.38
    axis.add(satellite)
    axis.scale.setScalar(1.1 - i * 0.25)
    return axis
  })
  const core = new T.Mesh(bead, silver)
  core.scale.setScalar(2.4)
  group.add(core)
  const canvas = renderer.domElement
  node.append(canvas)
  const scroll = node.closest('main[data-scroll]') || window
  let frame = 0,
    visible = true,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0
  let pose = 0
  const changes = new MutationObserver(request)
  changes.observe(node, { attributes: true, attributeFilter: ['data-pose'] })
  const start = performance.now()
  let previous = start, distance = 0
  function draw(time: number) {
    frame = 0
    if (!visible) return
    const progress = Math.min(1, (time - start) / 1300)
    const intro = (1 - progress) ** 3
    const target = Number(node.dataset.pose || 0) * 0.78
    const dt = Math.max(0,Math.min((time-previous)/1000, 1/24))
    previous=time
    pose = T.MathUtils.damp(pose,target,6,dt)
    x = T.MathUtils.damp(x,tx,8,dt)
    y = T.MathUtils.damp(y,ty,8,dt)
    const travel =
      (scroll === window ? window.scrollY : (scroll as HTMLElement).scrollTop) /
      innerHeight
    distance=T.MathUtils.damp(distance,travel,11,dt)
    group.rotation.set(
      0.35 + y,
      0.45 + x,
      -0.45 + intro + distance * 0.7 + pose
    )
    rings.forEach((axis, i) =>
      axis.rotation.set(
        0.75 + i * 0.52 + intro * 0.7,
        0.15 + i * 0.87 + x * 0.4,
        i * 2 + distance * (i + 1) * 0.5
      )
    )
    renderer.render(scene, camera)
    if (
      progress < 1 || Math.abs(travel-distance)>.001 ||
      Math.abs(target - pose) > 0.001 ||
      Math.abs(tx - x) + Math.abs(ty - y) > 0.001
    )
      request()
  }
  function request() {
    if (!frame && visible) frame = requestAnimationFrame(draw)
  }
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !visible) return
    tx = e.clientX / innerWidth - 0.5
    ty = e.clientY / innerHeight - 0.5
    request()
  }
  const resize = new ResizeObserver(() => {
    const size = Math.min(
      960,
      Math.round(node.clientWidth * Math.min(2, devicePixelRatio))
    )
    if (size) renderer.setSize(size, size, false)
    request()
  })
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    request()
  })
  resize.observe(node)
  visibility.observe(node)
  canvas.addEventListener('webglcontextlost', reset)
  scroll.addEventListener('scroll', request, { passive: true })
  window.addEventListener('pointermove', move)
  return () => {
    cancelAnimationFrame(frame)
    changes.disconnect()
    resize.disconnect()
    visibility.disconnect()
    scroll.removeEventListener('scroll', request)
    window.removeEventListener('pointermove', move)
    canvas.removeEventListener('webglcontextlost', reset)
    canvas.remove()
    ;[ring, wire, bead, gold, silver, light, renderer].forEach((r) =>
      r.dispose()
    )
  }
}
