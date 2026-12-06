import * as THREE from 'three'
import { resolveUrl } from '../data/world'

// Shared bits for the three museum views.

export const SANS = '"Geist", ui-sans-serif, system-ui, sans-serif'
export const SERIF = '"Newsreader", ui-serif, Georgia, serif'
export const C = { bg: '#0c0c0d', ink: '#ededeb', mute: '#8a8a88', pill: '#1c1c1e', line: '#232325' }
export const BG = new THREE.Color(C.bg)

export const isTouch = () => typeof window !== 'undefined' && matchMedia('(hover: none)').matches
export const reducedMotion = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const dpr = () => Math.min(window.devicePixelRatio || 1, 2)

// A view the museum shell can start, stop, resize and feed input to.
export interface MuseumView {
  start(): void
  stop(): void
  setActive(active: boolean): void // true = this view owns the mouse wheel (the page is locked)
  dispose(): void
}

// ---------- text drawn into canvases ----------

export interface TextRun {
  text: string
  font: string // canvas font shorthand, e.g. `300 22px ${SERIF}`
  color?: string
  dx?: number // extra space before the run (px)
  dy?: number // baseline shift (px, negative = up)
  tracking?: number // letter-spacing in px
}

const measureCtx = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  return c
}
let _m: CanvasRenderingContext2D | null = null
export function measure(text: string, font: string, tracking = 0) {
  _m ??= measureCtx()
  _m.font = font
  return _m.measureText(text).width + Math.max(0, text.length - 1) * tracking
}

// wraps text to a pixel width, returns lines
export function wrap(text: string, font: string, maxW: number) {
  const words = text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (cur && measure(t, font) > maxW) {
      lines.push(cur)
      cur = w
    } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

// A canvas texture holding one line made of runs. Returns texture + its css-pixel size.
export function lineTexture(runs: TextRun[], lineHeight: number, padX = 2) {
  const r = dpr()
  let w = padX * 2
  runs.forEach((run) => (w += (run.dx ?? 0) + measure(run.text, run.font, run.tracking ?? 0)))
  const h = Math.ceil(lineHeight)
  const cv = document.createElement('canvas')
  cv.width = Math.max(2, Math.ceil(w * r))
  cv.height = Math.max(2, Math.ceil(h * r))
  const ctx = cv.getContext('2d', { willReadFrequently: true })!
  ctx.scale(r, r)
  ctx.textBaseline = 'alphabetic'
  let x = padX
  const base = h * 0.76
  for (const run of runs) {
    x += run.dx ?? 0
    ctx.font = run.font
    ctx.fillStyle = run.color ?? C.ink
    const tr = run.tracking ?? 0
    if (tr) {
      for (const ch of run.text) {
        ctx.fillText(ch, x, base + (run.dy ?? 0))
        x += ctx.measureText(ch).width + tr
      }
      x -= tr
    } else {
      ctx.fillText(run.text, x, base + (run.dy ?? 0))
      x += ctx.measureText(run.text).width
    }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return { tex, w: Math.ceil(w), h, canvas: cv }
}

// a plane mesh showing a line texture at its css-pixel size (scale = world units per css px)
export function textPlane(runs: TextRun[], lineHeight: number, scale = 1) {
  const { tex, w, h } = lineTexture(runs, lineHeight)
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
  mesh.scale.set(w * scale, h * scale, 1)
  mesh.userData.size = { w, h }
  return mesh
}

// ---------- media ----------

const loader = new THREE.TextureLoader()
export function loadImageTexture(url: string): Promise<THREE.Texture> {
  return new Promise((res, rej) =>
    loader.load(
      resolveUrl(url),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 4
        res(t)
      },
      undefined,
      rej
    )
  )
}

export function makeVideo(url: string, preload: 'auto' | 'metadata' = 'metadata') {
  const v = document.createElement('video')
  v.crossOrigin = 'anonymous'
  v.muted = true
  v.loop = true
  v.playsInline = true
  v.setAttribute('playsinline', '')
  v.setAttribute('webkit-playsinline', '')
  v.preload = preload
  v.src = resolveUrl(url)
  return v
}

export const mediaAspect = (t: THREE.Texture) => {
  const img: any = t.image
  const w = img?.videoWidth || img?.naturalWidth || img?.width || 16
  const h = img?.videoHeight || img?.naturalHeight || img?.height || 9
  return w / h
}

// a DOM element helper
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, html?: string) {
  const e = document.createElement(tag)
  e.className = cls
  if (html !== undefined) e.innerHTML = html
  parent?.appendChild(e)
  return e
}
