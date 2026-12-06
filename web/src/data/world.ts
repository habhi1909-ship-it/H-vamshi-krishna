import layoutJson from './worldLayout.json'

// The world after the portal: a road in the sky with your builds along it.
// Everything here is DATA, edited in the admin (/?admin): which buildings exist, where they sit,
// their colours, camera stops, and each project's detail popup (floor plans, PDFs, links).
// worldLayout.json is the copy bundled with the site; once Supabase is connected (backend.ts),
// the live site reads the latest version from there instead, so no code changes are needed.

export type Vec3 = [number, number, number]

export interface DetailItem {
  kind: 'image' | 'pdf' | 'link'
  url: string // uploaded file or any web link
  caption: string
}

export interface ProjectDetail {
  title: string
  subtitle: string
  description: string
  items: DetailItem[] // floor plans, renders, drawings, PDFs, links
}

export type ColorMode = 'white' | 'pastel' | 'original'
export const colorMode = (p: WorldPiece): ColorMode => p.colors?.mode ?? (p.colors?.on ? 'pastel' : 'original')

export interface WorldPiece {
  id: string
  label: string
  url: string // "models/world/x.glb" (inside the site) or a full https:// link (uploaded)
  position: Vec3
  rotation: Vec3 // degrees
  scale: number
  // look: white (clean model), pastel (each part a soft colour; seed shuffles which gets which) or the file's own materials
  colors: { mode?: ColorMode; on?: boolean /* old layouts */; seed: number }
  detail: ProjectDetail
}

// A camera stop: where the camera sits, what it looks at, and which building it presents.
export interface CameraStop {
  position: Vec3
  target: Vec3
  piece?: string // building id; when set, visitors are offered that project's detail popup here
}

export interface WorldLayout {
  version: 2
  roadLength: number // the road runs from z = 0 (portal exit) to z = -roadLength
  pieces: WorldPiece[]
  stops: CameraStop[]
}

export const BUNDLED_LAYOUT = layoutJson as unknown as WorldLayout

// Pastel palette for buildings (soft, light, low saturation)
export const PASTELS = [
  '#f2bfb8', // blush
  '#f5d3a8', // apricot
  '#f1e3a4', // butter
  '#bfe3bc', // mint
  '#b3dcdf', // aqua
  '#b8cff0', // sky
  '#cbc1ee', // lavender
  '#e6c0df', // lilac
  '#ead7c4', // sand
  '#cfdcc6', // sage
]

export const resolveUrl = (u: string) => (/^(https?:|blob:|data:)/.test(u) ? u : `${import.meta.env.BASE_URL}${u}`)

export function newPiece(id: string, label: string, url: string, position: Vec3): WorldPiece {
  return {
    id,
    label,
    url,
    position,
    rotation: [0, 0, 0],
    scale: 1,
    colors: { mode: 'white', seed: Math.floor(Math.random() * 100) },
    detail: { title: label, subtitle: '', description: '', items: [] },
  }
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'item'
