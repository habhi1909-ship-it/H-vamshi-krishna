import * as THREE from 'three'
import gsap from 'gsap'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ABOUT_FINALE, ABOUT_HEADLINE, ABOUT_STOPS, ABOUT_SUB, MUSEUM_ID, type AboutStop } from './museumData'
import { dpr, el, reducedMotion, type MuseumView } from './shared'
import { loadSky } from './sky'

// About: a little chrome bot in the middle of the screen that watches your cursor, blinks, falls
// asleep after 30 s alone and spins when you poke it. Behind it, the story runs sideways (wheel or
// drag to move it; the cards slide up / down out of the bot's way) and ends on one red line, the
// last thing on the website. At the end the bot floats up out of the way to look at it.

const SLEEP_AFTER = 30_000

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function stopHtml(s: AboutStop, i: number) {
  const side = i % 2 ? 'below' : 'above'
  switch (s.kind) {
    case 'paragraph':
      return `<div class="ma-stop ${side}"><h4>${esc(s.heading)}</h4><p>${esc(s.text)}</p></div>`
    case 'list':
      return `<div class="ma-stop ${side}"><h4>${esc(s.heading)}</h4><ul>${s.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`
    case 'chapter':
      return `<div class="ma-stop chapter ${side}"><span class="ma-num">${esc(s.numeral)}</span><h4>${esc(s.heading)}</h4><p>${esc(s.text)}</p></div>`
    case 'quote':
      return `<div class="ma-stop quote ${side}"><blockquote>${esc(s.text)}</blockquote><cite>${esc(s.by)}</cite></div>`
    case 'stats':
      return `<div class="ma-stop stats ${side}"><h4>${esc(s.heading)}</h4><ul>${s.items
        .map((t) => {
          const [n, ...rest] = t.split(/\s{2,}/)
          return `<li><b>${esc(n)}</b><span>${esc(rest.join(' '))}</span></li>`
        })
        .join('')}</ul></div>`
    case 'links':
      return `<div class="ma-stop links ${side}"><h4>${esc(s.heading)}</h4><ul>${s.items
        .map((l) =>
          l.href
            ? `<li><a href="${esc(l.href)}" target="${l.href.startsWith('mailto:') ? '_self' : '_blank'}" rel="noopener">${esc(l.text)}</a></li>`
            : `<li>${esc(l.text)}</li>`
        )
        .join('')}</ul></div>`
  }
}

export function createAbout(host: HTMLElement): MuseumView {
  // ---------- DOM: headline, track, hints ----------
  const head = el('div', 'ma-head', host)
  head.innerHTML =
    `<h2>${ABOUT_HEADLINE.map((l) => `<span>${esc(l).replace('™', '<sup>™</sup>')}</span>`).join('')}</h2>` +
    `<p>${esc(MUSEUM_ID.name)} — ${esc(MUSEUM_ID.role)}. ${esc(ABOUT_SUB.lead)}<u>${esc(ABOUT_SUB.link)}</u>.</p>`
  const trackWrap = el('div', 'ma-track-wrap', host)
  const track = el('div', 'ma-track', trackWrap)
  const set = ABOUT_STOPS.map(stopHtml).join('')
  track.innerHTML = `<div class="ma-set">${set}<p class="ma-finale">${ABOUT_FINALE.map((l) => `<span>${esc(l)}</span>`).join('')}</p></div>`
  const finale = track.querySelector<HTMLElement>('.ma-finale')!
  const stops = Array.from(track.querySelectorAll<HTMLElement>('.ma-stop'))
  const hint = el('div', 'ma-hint', host, 'Scroll →')
  const zzz = el('div', 'ma-zzz', host, 'z<span>z</span><span>z</span>')
  const burst = el('div', 'ma-burst', host)

  // ---------- the bot ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(dpr())
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.localClippingEnabled = true
  renderer.domElement.className = 'ma-canvas'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTex
  // once the ride's sky is in, the chrome reflects that instead of the studio room
  let skyEnv: THREE.Texture | null = null
  loadSky().then((tx) => {
    skyEnv = pmrem.fromEquirectangular(tx).texture
    scene.environment = skyEnv
  })
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  camera.position.set(0, 0, 9)

  // reveal: a clipping plane sweeps up through the bot the first time you open About
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -2.2)
  const chrome = new THREE.MeshStandardMaterial({
    color: '#d9dadc',
    metalness: 1,
    roughness: 0.14,
    clippingPlanes: [clip],
  })
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#08080a',
    metalness: 0.6,
    roughness: 0.06,
    clippingPlanes: [clip],
  })
  const glow = new THREE.MeshBasicMaterial({ color: '#d8fff6', toneMapped: false, clippingPlanes: [clip] })

  const bot = new THREE.Group()
  const headG = new THREE.Group()
  bot.add(headG)
  const headGeo = new RoundedBoxGeometry(1.7, 1.3, 1.35, 6, 0.42)
  headG.add(new THREE.Mesh(headGeo, chrome))
  const visorGeo = new RoundedBoxGeometry(1.36, 0.82, 0.2, 5, 0.09)
  const visor = new THREE.Mesh(visorGeo, visorMat)
  visor.position.set(0, 0.02, 0.6)
  headG.add(visor)
  const eyeGeo = new THREE.CapsuleGeometry(0.085, 0.16, 6, 12)
  const eyes = [-0.27, 0.27].map((x) => {
    const e = new THREE.Mesh(eyeGeo, glow)
    e.position.set(x, 0.03, 0.72)
    headG.add(e)
    return e
  })
  const earGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 28)
  ;[-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(earGeo, chrome)
    ear.rotation.z = Math.PI / 2
    ear.position.set(s * 0.9, 0, 0)
    headG.add(ear)
  })
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 12), chrome)
  stalk.position.set(0, 0.82, 0)
  headG.add(stalk)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), glow)
  bulb.position.set(0, 1.03, 0)
  headG.add(bulb)
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.72, 0.8, 5, 0.3), chrome)
  body.position.set(0, -1.12, 0)
  bot.add(body)
  scene.add(bot)

  // ---------- state ----------
  const reduce = reducedMotion()
  let active = false
  let raf = 0
  let revealed = false
  const mouse = new THREE.Vector2() // -1..1
  const look = new THREE.Vector2()
  let lastMove = performance.now()
  let asleep = false
  let nextBlink = performance.now() + 2500
  let blink = 0 // 1 = closed
  let hoverBot = false
  const spin = { y: 0, z: 0, push: 0 }

  // track motion
  let x = 0
  let vx = 0
  let minX = -1 // how far the track can go: the finale centred on screen
  let dragX: number | null = null

  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const overBot = (cx: number, cy: number) => {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return ray.intersectObject(bot, true).length > 0
  }

  function wake() {
    lastMove = performance.now()
    if (!asleep) return
    asleep = false
    zzz.classList.remove('on')
    // a little shake as it wakes up
    if (!reduce) gsap.fromTo(spin, { z: 0.18 }, { z: 0, duration: 0.9, ease: 'elastic.out(1.2, 0.25)' })
  }

  function poke(cx: number, cy: number) {
    if (reduce) return
    gsap.killTweensOf(spin)
    const tl = gsap.timeline()
    tl.to(spin, { push: 1, duration: 0.12, ease: 'power2.out' })
    tl.to(spin, { push: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' })
    gsap.to(spin, { y: spin.y + Math.PI * 2, duration: 1.1, ease: 'power3.out' })
    burst.style.left = cx + 'px'
    burst.style.top = cy + 'px'
    burst.classList.remove('go')
    void burst.offsetWidth
    burst.classList.add('go')
  }

  const onMove = (e: PointerEvent) => {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    wake()
    if (dragX !== null) {
      vx += (e.clientX - dragX) * 0.9
      dragX = e.clientX
    }
    hoverBot = overBot(e.clientX, e.clientY)
    host.style.cursor = hoverBot ? 'pointer' : dragX !== null ? 'grabbing' : ''
  }
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('a')) return
    if (overBot(e.clientX, e.clientY)) {
      poke(e.clientX, e.clientY)
      return
    }
    dragX = e.clientX
  }
  const onUp = () => (dragX = null)
  const onWheel = (e: WheelEvent) => {
    if (!active) return
    e.preventDefault()
    wake()
    vx -= (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.35
  }
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  host.addEventListener('wheel', onWheel, { passive: false })

  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = w / h < 0.8 ? 17 : 12.5
    camera.updateProjectionMatrix()
    minX = Math.min(0, -(finale.offsetLeft + finale.offsetWidth / 2 - w / 2))
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  function reveal() {
    if (revealed) return
    revealed = true
    if (reduce) {
      clip.constant = 3
      return
    }
    gsap.fromTo(clip, { constant: -2.2 }, { constant: 3, duration: 1.8, ease: 'power2.inOut' })
    gsap.fromTo(
      head.querySelectorAll('h2 span'),
      { yPercent: 110, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 1, stagger: 0.09, ease: 'expo.out', delay: 0.2 }
    )
    gsap.fromTo(stops, { opacity: 0 }, { opacity: 1, duration: 0.8, stagger: 0.04, delay: 0.5 })
  }

  // ---------- loop ----------
  let last = performance.now()
  const botScreen = new THREE.Vector3()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const k = dt * 60
    const t = now / 1000

    // the track: inertia, soft stops at both ends
    x += vx * 0.08 * k
    vx *= Math.pow(0.9, k)
    if (x > 0) x += (0 - x) * Math.min(1, 0.15 * k)
    if (x < minX) x += (minX - x) * Math.min(1, 0.15 * k)
    track.style.transform = `translate3d(${x}px,0,0)`
    // how close we are to the end (0 → 1 over the last stretch before the finale is centred)
    const endP = minX < 0 ? THREE.MathUtils.clamp(x / minX, 0, 1) : 0
    const end = THREE.MathUtils.smoothstep(endP, 0.8, 1)
    head.style.opacity = String(1 - end)
    hint.classList.toggle('gone', end > 0.05 || x < -40)
    finale.classList.toggle('lit', end > 0.6)

    // sleep after a while alone
    if (!asleep && now - lastMove > SLEEP_AFTER) {
      asleep = true
      zzz.classList.add('on')
    }

    // blink
    if (!asleep && now > nextBlink) {
      blink = 1
      nextBlink = now + 2600 + Math.random() * 3200
    }
    blink = Math.max(0, blink - dt * 7)
    const eyeY = asleep ? 0.12 : 1 - Math.sin(Math.min(1, blink) * Math.PI) * 0.9
    eyes.forEach((e) => (e.scale.y += (eyeY - e.scale.y) * Math.min(1, 0.4 * k)))
    glow.color.setRGB(hoverBot ? 1 : 0.85, 1, hoverBot ? 1 : 0.96).multiplyScalar(asleep ? 0.45 : hoverBot ? 1.6 : 1)

    // follow the cursor (head more than body), float, droop when asleep
    // (at the end it looks down at the red line)
    const tx = asleep ? 0 : mouse.x * (1 - end)
    const ty = asleep ? -0.6 : THREE.MathUtils.lerp(mouse.y, -0.9, end)
    look.x += (tx - look.x) * Math.min(1, 0.07 * k)
    look.y += (ty - look.y) * Math.min(1, 0.07 * k)
    headG.rotation.y = look.x * 0.55 + spin.y
    headG.rotation.x = -look.y * 0.32
    headG.rotation.z = spin.z - look.x * 0.06
    body.rotation.y = look.x * 0.25
    bot.position.y = (reduce ? 0 : Math.sin(t * 1.3) * 0.09) + 0.15 + end * 2.6
    bot.scale.setScalar(1 - end * 0.4)
    bot.position.z = -spin.push * 0.6
    renderer.render(scene, camera)

    // keep the cards out of an oval around the bot
    botScreen.set(0, bot.position.y, 0).project(camera)
    const bx = (botScreen.x * 0.5 + 0.5) * host.clientWidth
    const rx = Math.min(host.clientWidth * 0.26, 300)
    const ry = Math.min(host.clientHeight * 0.1, 90)
    for (const s of stops) {
      const r = s.getBoundingClientRect()
      const cx = r.left + r.width / 2 - host.getBoundingClientRect().left
      const d = Math.abs(cx - bx) / (rx + r.width / 2)
      const push = d < 1 ? Math.sqrt(1 - d * d) * ry : 0
      const sign = s.classList.contains('below') ? 1 : -1
      const prev = +(s.dataset.push || 0)
      const p = prev + (push - prev) * Math.min(1, 0.2 * k)
      s.dataset.push = String(p)
      s.style.transform = `translate3d(0, ${(sign * p).toFixed(1)}px, 0)`
      // and fade as they pass behind it
      s.style.opacity = revealed ? String(1 - 0.8 * (p / ry)) : ''
    }
  }

  return {
    start() {
      if (raf) return
      reveal()
      lastMove = performance.now()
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
      ro.disconnect()
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      host.removeEventListener('wheel', onWheel)
      scene.traverse((o: any) => o.geometry?.dispose())
      ;[chrome, visorMat, glow].forEach((m) => m.dispose())
      envTex.dispose()
      skyEnv?.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.innerHTML = ''
    },
  }
}
