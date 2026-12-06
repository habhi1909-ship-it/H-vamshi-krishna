// Part 2 ("the ride") choreography, shared by JourneyScene, Portal and JourneySection.
// Everything is driven by p = scroll progress through the journey section (0 → 1).
// World axes: the road runs along -Z, Y is up. The bike starts at the origin and rides toward -Z.

export const JOURNEY_URL = `${import.meta.env.BASE_URL}models/journey.glb`

export const ROUTE = {
  length: 120, // total distance the bike travels over the whole section (units ≈ metres)
  portalZ: -100, // where the portal stands on the road
  startMove: 0.06, // progress where the bike starts rolling (before this: the intro side shot)
  weave: 0.45, // sideways S-curve amplitude while riding (0 = dead straight)
  straightFrom: 0.5, // progress where the weave has straightened out for the portal run
}

export const PORTAL = {
  radius: 3.2, // ring radius
  y: 3.35, // ring centre height (radius + a little: the full ring stands on the road)
  appearFrom: 0.3, // progress where the portal starts to form
  appearTo: 0.5, // fully formed
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Distance curve: starts from rest, accelerates, still moving when it hits the portal.
function travel(p: number) {
  const t = clamp01((p - ROUTE.startMove) / (1 - ROUTE.startMove))
  return t * t * (2 - t)
}

export function bikeZ(p: number) {
  return -ROUTE.length * travel(p)
}

export function bikeX(p: number) {
  const f = travel(p)
  // fade the weave in after the start and out before the straight portal run
  const damp =
    smoothstep(ROUTE.startMove, ROUTE.startMove + 0.08, p) * (1 - smoothstep(ROUTE.straightFrom - 0.12, ROUTE.straightFrom, p))
  return ROUTE.weave * Math.sin(f * Math.PI * 6) * damp
}

// Progress at which the bike crosses the portal plane (found once by bisection).
export const CROSS_P = (() => {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (bikeZ(mid) > ROUTE.portalZ) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
})()
