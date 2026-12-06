import * as THREE from 'three'
import type { CameraStop, WorldLayout } from '../../data/world'

// Scroll path through the world: portal exit → each camera stop (in order) → through the exit portal
// at the end of the road (which takes you back to the website).
// The camera glides between stops and eases to a near-pause at each one.
// The bike rides along the road centre and parks beside whatever the camera is looking at.

export interface WorldPath {
  sample: (p: number, pos: THREE.Vector3, look: THREE.Vector3) => number // returns the bike's z
  count: number // number of points, including start and end
  exit: { z: number; appear: [number, number]; burst: [number, number]; crossP: number } // the exit portal
}

// the exit portal stands a little past the road's end mark
export const exitPortalZ = (L: number) => -L - 6

export function startStop(): CameraStop {
  return { position: [0, 2.4, 7], target: [0, 1.6, -12] }
}

export function endStop(L: number): CameraStop {
  // just through the exit portal, looking on into the light
  return { position: [0, 2.6, exitPortalZ(L) - 4], target: [0, 2.6, exitPortalZ(L) - 40] }
}

export function buildPath(layout: WorldLayout): WorldPath {
  const L = layout.roadLength
  const pts = [startStop(), ...layout.stops, endStop(L)]
  const pos = new THREE.CatmullRomCurve3(pts.map((s) => new THREE.Vector3(...s.position)), false, 'centripetal')
  const look = new THREE.CatmullRomCurve3(pts.map((s) => new THREE.Vector3(...s.target)), false, 'centripetal')
  // where the bike is at each point: next to what the camera looks at, never riding backwards
  const bz: number[] = []
  pts.forEach((s, i) => {
    let z = THREE.MathUtils.clamp(s.target[2], -L + 2, 0)
    if (i === 0) z = 0
    if (i === pts.length - 1) z = exitPortalZ(L) - 12 // the bike rides through ahead of the camera
    bz.push(i > 0 ? Math.min(z, bz[i - 1]) : z)
  })
  const n = pts.length - 1

  const sample: WorldPath['sample'] = (p, outPos, outLook) => {
    const x = THREE.MathUtils.clamp(p, 0, 1) * n
    const i = Math.min(n - 1, Math.floor(x))
    const t = x - i
    const e = t * t * (3 - 2 * t) // slow down into and out of each stop
    const u = (i + e) / n
    pos.getPoint(u, outPos)
    look.getPoint(u, outLook)
    return THREE.MathUtils.lerp(bz[i], bz[i + 1], e)
  }

  // where the camera reaches the exit portal (bisection on the last segment)
  const ez = exitPortalZ(L)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  let lo = (n - 1) / n
  let hi = 1
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2
    sample(mid, a, b)
    if (a.z > ez + 0.5) lo = mid
    else hi = mid
  }
  const crossP = hi
  const seg = 1 / n
  return {
    count: pts.length,
    sample,
    exit: {
      z: ez,
      appear: [1 - seg, 1 - seg * 0.45],
      burst: [crossP - seg * 0.3, crossP + seg * 0.05],
      crossP,
    },
  }
}
