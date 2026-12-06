import * as THREE from 'three'
import gsap from 'gsap'
import { SKY } from './sky'
import type { MuseumItem } from './museumData'
import { dpr, el, loadImageTexture, mediaAspect, reducedMotion, type MuseumView } from './shared'

// Gallery: your photographs as sheets of paper drifting on the wind, under the same sky as the ride
// (drawn by the shared sky layer, sky.ts, behind this transparent canvas). Bring the cursor in and they gather into a slowly spinning sphere
// (axis tilted 23°) you can drag and spin; take it away (or leave it still a while) and they scatter
// back into the air. Hover shows a caption, click opens the photo.

const R = 3.2 // sphere radius
const TILE_H = 0.78 // photo height in world units (width follows the photo)
const MIN_TILES = 44 // fewer photos than this are repeated so the air never looks empty
const TILT = THREE.MathUtils.degToRad(23)
const IDLE_SCATTER = 8000 // ms without the cursor moving before the sphere lets go

export interface GalleryHooks {
  onOpen(index: number): void // index into the items list
  onIntroDone(): void
}

interface Tile {
  front: THREE.Mesh
  back: THREE.Mesh
  mat: THREE.MeshLambertMaterial
  item: number
  aspect: number
  hover: number
  dir: THREE.Vector3 // place on the sphere
  // flight
  pos: THREE.Vector3
  rot: THREE.Euler
  spin: THREE.Vector3 // tumble speeds
  phase: number
  fall: number
  sway: number
  // how far it has gathered into the sphere (0 = flying, 1 = on the sphere)
  form: number
  delay: number
  // where it sits on the sphere right now: it trails its exact spot a little, so the sphere moves like jelly
  sp: THREE.Vector3
  sq: THREE.Quaternion
  lag: number
  uni: { uBend: { value: number }; uWave: { value: number }; uTime: { value: number } }
}

// paper: the sheet curls along its width and ripples, both driven per tile
function paperize(mat: THREE.Material, uni: Tile['uni']) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBend;\nuniform float uWave;\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float cx = position.x * 2.0;
        transformed.z += uBend * (cx * cx - 1.0) * 0.5;
        transformed.z += uWave * sin(position.x * 5.0 + uTime * 3.1) * cos(position.y * 3.0 + uTime * 2.3);`
      )
  }
}

export function createGallery(host: HTMLElement, items: MuseumItem[], hooks: GalleryHooks): MuseumView {
  host.classList.add('mu-sky')
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(dpr())
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping // as the sky layer underneath
  renderer.domElement.className = 'mu-canvas'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(SKY.haze, 16, 40) // far sheets sink into the haze

  scene.add(new THREE.HemisphereLight('#ffffff', '#cbbd97', 2.2))
  const sun = new THREE.DirectionalLight('#fff6e6', 1.3)
  sun.position.set(3, 6, 8)
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(0, 0, 12)

  const tilt = new THREE.Group()
  tilt.rotation.z = -TILT
  const ball = new THREE.Group()
  tilt.add(ball)
  scene.add(tilt)

  // the box the paper flies in (set on resize from what the camera sees)
  const air = { w: 10, h: 6, zNear: 5, zFar: -5 }

  // ---- tiles ----
  const geo = new THREE.PlaneGeometry(1, 1, 12, 2)
  const backMat = new THREE.MeshLambertMaterial({ color: '#f3efe6', side: THREE.BackSide, transparent: true })
  const n = items.length ? Math.max(items.length, MIN_TILES) : 0
  const golden = Math.PI * (3 - Math.sqrt(5))
  const tiles: Tile[] = []
  const rand = (a: number, b: number) => a + Math.random() * (b - a)
  for (let k = 0; k < n; k++) {
    const y = 1 - ((k + 0.5) / n) * 2
    const r = Math.sqrt(1 - y * y)
    const th = k * golden
    const uni = { uBend: { value: 0 }, uWave: { value: 0 }, uTime: { value: 0 } }
    const mat = new THREE.MeshLambertMaterial({
      color: '#e9e4d8',
      transparent: true,
      toneMapped: false, // the photos keep their own colours; only the sky is tone-mapped
      emissive: '#ffffff',
      emissiveIntensity: 0,
    })
    paperize(mat, uni)
    const bMat = backMat.clone()
    paperize(bMat, uni)
    const front = new THREE.Mesh(geo, mat)
    const back = new THREE.Mesh(geo, bMat)
    front.add(back)
    scene.add(front)
    tiles.push({
      front,
      back,
      mat,
      item: k % items.length,
      aspect: 1.4,
      hover: 0,
      dir: new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r),
      pos: new THREE.Vector3(),
      rot: new THREE.Euler(rand(-0.6, 0.6), rand(-0.8, 0.8), rand(0, 6)),
      spin: new THREE.Vector3(rand(-0.45, 0.45), rand(-0.7, 0.7), rand(-0.6, 0.6)), // gentle, so the photo side shows most of the time
      phase: rand(0, Math.PI * 2),
      fall: rand(0.12, 0.32),
      sway: rand(0.4, 1.1),
      form: 0,
      delay: Math.random(),
      sp: new THREE.Vector3(),
      sq: new THREE.Quaternion(),
      lag: rand(3.5, 8),
      uni,
    })
  }
  const scatter = (t: Tile, anywhere: boolean) => {
    t.pos.set(rand(-air.w, air.w), anywhere ? rand(-air.h, air.h) : air.h + rand(0.5, 2.5), rand(air.zFar, air.zNear))
  }

  // ---- load each photo once, share the texture between repeated tiles ----
  const textures: THREE.Texture[] = []
  let loaded = 0
  const unique = items.map((it, i) =>
    loadImageTexture(it.thumb ?? it.url)
      .then((t) => {
        textures.push(t)
        const a = THREE.MathUtils.clamp(mediaAspect(t), 0.62, 1.8)
        tiles.forEach((tile) => {
          if (tile.item !== i) return
          tile.mat.map = t
          tile.mat.emissiveMap = t
          tile.mat.emissiveIntensity = 0.45 // keeps the photo's own colours under the soft light
          tile.mat.color.set('#ffffff')
          tile.mat.needsUpdate = true
          tile.aspect = a
        })
      })
      .catch(() => console.warn('[museum] photo failed to load:', it.url))
      .finally(() => {
        loaded++
        counter.textContent = String(Math.round((loaded / Math.max(1, items.length)) * 100)).padStart(3, '0')
      })
  )

  // ---- DOM: intro counter, caption, hint ----
  const counter = el('div', 'mu-counter', host, '000')
  const caption = el('div', 'mu-caption', host)
  const hint = el('div', 'mu-hint', host, 'Bring the cursor in')

  // ---- state ----
  const reduce = reducedMotion()
  let yaw = 0
  let pitch = 0
  let yawGoal = 0
  let pitchGoal = 0
  const lean = new THREE.Vector2() // the sphere leans a little toward the cursor
  const leanGoal = new THREE.Vector2()
  let vYaw = 0
  let vPitch = 0
  let gust = 0
  let wantSphere = false
  let lastMove = 0
  const intro = { shown: 0 }
  let introDone = false
  let active = false

  function runIntro() {
    if (introDone) return
    introDone = true
    gsap.to(counter, { opacity: 0, duration: 0.5, delay: 0.2 })
    gsap.to(intro, { shown: 1, duration: reduce ? 0.01 : 1.6, ease: 'power1.out' })
    hooks.onIntroDone()
    gsap.fromTo(hint, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, delay: 0.6 })
  }
  const introTimer = window.setTimeout(runIntro, 5000)
  Promise.all(unique).then(() => {
    window.clearTimeout(introTimer)
    runIntro()
  })

  // ---- input ----
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let hovered = -1
  let drag: { x: number; y: number; moved: number } | null = null

  function pick(cx: number, cy: number) {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(
      tiles.map((t) => t.front),
      false
    )
    for (const h of hits) {
      const idx = tiles.findIndex((t) => t.front === h.object)
      if (idx >= 0 && tiles[idx].mat.opacity > 0.5) return idx
    }
    return -1
  }

  const onEnter = () => {
    wantSphere = true
    lastMove = performance.now()
  }
  const onDown = (e: PointerEvent) => {
    onEnter()
    drag = { x: e.clientX, y: e.clientY, moved: 0 }
    renderer.domElement.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    onEnter()
    const rr = renderer.domElement.getBoundingClientRect()
    leanGoal.set(((e.clientX - rr.left) / rr.width) * 2 - 1, ((e.clientY - rr.top) / rr.height) * 2 - 1)
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      drag.moved += Math.abs(dx) + Math.abs(dy)
      drag.x = e.clientX
      drag.y = e.clientY
      vYaw += dx * 0.0042
      vPitch += dy * 0.0028
    }
    if (!introDone) return
    hovered = drag && drag.moved > 6 ? -1 : pick(e.clientX, e.clientY)
    renderer.domElement.style.cursor = drag && drag.moved > 6 ? 'grabbing' : hovered >= 0 ? 'pointer' : 'grab'
    if (hovered >= 0) {
      const it = items[tiles[hovered].item]
      caption.innerHTML = `<b>${it.title}</b><span>${[it.category, it.year].filter(Boolean).join(' · ')}</span>`
      caption.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 18}px)`
      caption.classList.add('on')
    } else caption.classList.remove('on')
  }
  const onUp = (e: PointerEvent) => {
    if (drag && drag.moved < 6 && introDone) {
      const i = pick(e.clientX, e.clientY)
      if (i >= 0) hooks.onOpen(tiles[i].item)
    }
    drag = null
  }
  const onLeave = () => {
    hovered = -1
    caption.classList.remove('on')
    if (!drag) wantSphere = false
  }
  const onWheel = (e: WheelEvent) => {
    if (!active) return
    e.preventDefault()
    const d = THREE.MathUtils.clamp(e.deltaY, -120, 120)
    vYaw += d * 0.00055
    gust += d * 0.004 // a gust for the paper in the air
  }
  const cv = renderer.domElement
  cv.addEventListener('pointerenter', onEnter)
  cv.addEventListener('pointerdown', onDown)
  cv.addEventListener('pointermove', onMove)
  cv.addEventListener('pointerup', onUp)
  cv.addEventListener('pointerleave', onLeave)
  host.addEventListener('wheel', onWheel, { passive: false })

  // ---- size ----
  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // back off until the whole sphere (plus a margin) fits the narrower side of the screen
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.position.z = (R * 1.3) / half / Math.min(1, w / h) + R * 0.3
    camera.updateProjectionMatrix()
    // the air: what the camera sees at z = 0, with some spare around the edges
    air.h = half * camera.position.z * 0.95
    air.w = air.h * camera.aspect
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()
  tiles.forEach((t) => scatter(t, true))

  // ---- loop ----
  let raf = 0
  let last = performance.now()
  const camDir = new THREE.Vector3()
  const sPos = new THREE.Vector3()
  const sDir = new THREE.Vector3()
  const sQuat = new THREE.Quaternion()
  const fQuat = new THREE.Quaternion()
  const ballQ = new THREE.Quaternion()
  const Z = new THREE.Vector3(0, 0, 1)
  const _wob = new THREE.Euler()
  const _wq = new THREE.Quaternion()
  let formAll = 0

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const k = dt * 60
    const t = now / 1000

    // the sphere lets go when the cursor leaves or rests for a while
    if (wantSphere && !drag && now - lastMove > IDLE_SCATTER) wantSphere = false
    const target = wantSphere && introDone ? 1 : 0
    formAll += (target - formAll) * Math.min(1, dt * 1.2)
    const h = target ? 'Drag to spin · click a photo' : 'Bring the cursor in'
    if (hint.textContent !== h) hint.textContent = h

    // sphere spin: input pushes a goal, the sphere glides after it (no hard stops)
    yawGoal += (reduce ? 0 : 0.0014 * k) + vYaw * k
    pitchGoal = THREE.MathUtils.clamp(pitchGoal + vPitch * k, -0.7, 0.7)
    const damp = Math.pow(0.93, k)
    vYaw *= damp
    vPitch *= damp
    pitchGoal *= Math.pow(0.99, k)
    const glide = 1 - Math.exp(-dt * 4)
    yaw += (yawGoal - yaw) * glide
    pitch += (pitchGoal - pitch) * glide
    if (!wantSphere) leanGoal.multiplyScalar(Math.pow(0.97, k))
    lean.lerp(leanGoal, 1 - Math.exp(-dt * 2.5))
    ball.rotation.y = yaw
    // a slow sway, plus a lean toward the cursor
    tilt.rotation.x = pitch + (reduce ? 0 : Math.sin(t * 0.37) * 0.06) + lean.y * 0.18
    tilt.rotation.y = lean.x * 0.22
    tilt.position.y = reduce ? 0 : Math.sin(t * 0.8) * 0.08
    tilt.updateMatrixWorld(true)
    ball.getWorldQuaternion(ballQ)

    gust *= Math.pow(0.96, k)
    const wind = reduce ? 0 : 0.55 + Math.sin(t * 0.21) * 0.35 + gust
    camDir.copy(camera.position).normalize()

    tiles.forEach((tl, i) => {
      // each sheet gathers / scatters in its own time, so the sphere builds up piece by piece
      const goal = THREE.MathUtils.clamp((formAll - tl.delay * 0.45) / 0.55, 0, 1)
      tl.form += (goal - tl.form) * Math.min(1, dt * (target ? 3.2 : 1.6))
      const f = tl.form * tl.form * (3 - 2 * tl.form) // smoothstep

      // flight: drift on the wind, fall like a leaf, sway and tumble
      if (!reduce) {
        const sway = Math.sin(t * tl.sway + tl.phase)
        tl.pos.x += (wind * 0.9 + sway * 0.6) * dt
        tl.pos.y += (-tl.fall + Math.cos(t * tl.sway * 1.3 + tl.phase) * 0.25) * dt
        tl.pos.z += Math.sin(t * 0.3 + tl.phase) * 0.25 * dt
        tl.rot.x += tl.spin.x * dt * (1 + Math.abs(sway) * 0.6)
        tl.rot.y += tl.spin.y * dt
        tl.rot.z += tl.spin.z * dt + sway * 0.4 * dt
      }
      // off the edge of the air: come back in from the other side / the top
      if (tl.pos.y < -air.h - 1.5) scatter(tl, false)
      if (tl.pos.x > air.w + 1.5) tl.pos.x = -air.w - 1.5
      if (tl.pos.x < -air.w - 1.5) tl.pos.x = air.w + 1.5
      fQuat.setFromEuler(tl.rot)

      // its place on the sphere, facing out: the surface breathes and a slow wave runs over it,
      // each sheet wobbles a little, and hovered sheets lift off the surface
      sDir.copy(tl.dir).applyQuaternion(ballQ)
      const breathe = reduce
        ? 0
        : Math.sin(t * 1.1 + tl.phase) * 0.06 + Math.sin(tl.dir.y * 3 + tl.dir.x * 2 - t * 1.4) * 0.1
      sPos.copy(sDir).multiplyScalar(R + breathe + tl.hover * 0.45)
      sQuat.setFromUnitVectors(Z, tl.dir).premultiply(ballQ)
      if (!reduce) {
        _wob.set(Math.sin(t * 0.9 + tl.phase) * 0.09, Math.cos(t * 0.7 + tl.phase) * 0.09, Math.sin(t * 0.5 + tl.phase) * 0.05)
        sQuat.multiply(_wq.setFromEuler(_wob))
      }
      // trail the exact spot (snap there while still in the air, so gathering starts from the right place)
      const follow = f < 0.01 ? 1 : 1 - Math.exp(-dt * tl.lag)
      tl.sp.lerp(sPos, follow)
      tl.sq.slerp(sQuat, follow)

      tl.front.position.lerpVectors(tl.pos, tl.sp, f)
      tl.front.quaternion.slerpQuaternions(fQuat, tl.sq, f)

      // paper bends and ripples in the air, and keeps a soft curl on the sphere
      tl.uni.uTime.value = t + tl.phase
      tl.uni.uBend.value = THREE.MathUtils.lerp(0.18 + Math.sin(t * 1.7 + tl.phase) * 0.14, 0.07 + Math.sin(t * 1.3 + tl.phase) * 0.04, f)
      tl.uni.uWave.value = THREE.MathUtils.lerp(0.035, 0.012, f)

      // on the sphere the sheets turned away fade out; in the air all are visible
      const back = THREE.MathUtils.smoothstep(sDir.dot(camDir), -0.15, 0.35)
      const o = THREE.MathUtils.lerp(1, back, f) * intro.shown
      tl.mat.opacity = o
      ;(tl.back.material as THREE.Material).opacity = o
      tl.front.visible = o > 0.01

      tl.hover += ((i === hovered ? 1 : 0) - tl.hover) * Math.min(1, 0.18 * k)
      const s = (1 + tl.hover * 0.12) * THREE.MathUtils.lerp(0.9, 1, f)
      tl.front.scale.set(TILE_H * tl.aspect * s, TILE_H * s, 1)
      const dim = hovered >= 0 && i !== hovered ? 0.6 : 1
      if (tl.mat.map) {
        tl.mat.emissiveIntensity = THREE.MathUtils.lerp(tl.mat.emissiveIntensity, 0.45 * dim, 0.15)
        tl.mat.color.setScalar(THREE.MathUtils.lerp(tl.mat.color.r, dim, 0.15))
      }
    })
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
    setActive(a) {
      active = a
    },
    dispose() {
      cancelAnimationFrame(raf)
      raf = 0
      window.clearTimeout(introTimer)
      ro.disconnect()
      host.removeEventListener('wheel', onWheel)
      host.classList.remove('mu-sky')
      geo.dispose()
      backMat.dispose()
      tiles.forEach((tl) => {
        tl.mat.dispose()
        ;(tl.back.material as THREE.Material).dispose()
      })
      textures.forEach((tx) => tx.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
      ;[cv, counter, caption, hint].forEach((nd) => nd.remove())
    },
  }
}
