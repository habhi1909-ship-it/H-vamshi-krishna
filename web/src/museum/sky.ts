import * as THREE from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { reducedMotion, type MuseumView } from './shared'

// The sky behind every museum tab: the same env.hdr sky as the ride and the first scene,
// drifting very slowly, leaning a touch with the cursor. One canvas under all three views.

export const SKY = { bgIntensity: 0.9, haze: '#d6e4f0' } // same as the ride (journey/shared.tsx)
export const SKY_URL = `${import.meta.env.BASE_URL}textures/env.hdr`

// one load of the sky for everything in the museum that wants it (the sky layer, the bot's reflections)
let skyPromise: Promise<THREE.DataTexture> | null = null
export function loadSky() {
  skyPromise ??= new Promise((res, rej) =>
    new RGBELoader().load(
      SKY_URL,
      (tx) => {
        tx.mapping = THREE.EquirectangularReflectionMapping
        res(tx)
      },
      undefined,
      rej
    )
  )
  return skyPromise
}

export function createSky(host: HTMLElement): MuseumView {
  const renderer = new THREE.WebGLRenderer({ antialias: false })
  renderer.setPixelRatio(1) // a soft sky needs no extra pixels
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping // as the ride's canvas, so the colours match
  renderer.setClearColor(SKY.haze)
  renderer.domElement.className = 'mu-sky-canvas'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10)
  loadSky().then((tx) => {
    scene.background = tx
    scene.backgroundIntensity = SKY.bgIntensity
  })

  const reduce = reducedMotion()
  const lean = new THREE.Vector2()
  const leanGoal = new THREE.Vector2()
  const onMove = (e: PointerEvent) => leanGoal.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
  window.addEventListener('pointermove', onMove)

  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  let raf = 0
  let last = performance.now()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    lean.lerp(leanGoal, 1 - Math.exp(-dt * 1.5))
    // look a little above the horizon, drift slowly, lean with the cursor
    camera.rotation.set(0.12 - lean.y * 0.03, (reduce ? 0 : -now / 1000 * 0.006) - lean.x * 0.05, 0, 'YXZ')
    renderer.render(scene, camera)
  }

  return {
    start() {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
    setActive() {},
    dispose() {
      cancelAnimationFrame(raf)
      raf = 0
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
