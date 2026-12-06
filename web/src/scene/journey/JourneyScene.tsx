import { useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, SMAA, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import Portal from './Portal'
import { ROUTE, bikeX, bikeZ } from './route'
import { BikeModel, Road, SkyEnv } from './shared'

// Part 2: the character rides the bike along a road floating in the sky, toward a portal.
// Same sky as Part 1 (env.hdr as the visible background). The model has no animation;
// the ride, lean, bounce and camera are all driven by scroll here.
// Tunables are plain constants, same style as Scene.tsx (sky / road / bike size live in shared.tsx).

const RIDE = {
  lean: 0.25, // how much it leans into the weave
  bounce: 0.006, // little road vibration while moving
}
const SMOOTH = 6 // scroll smoothing (higher = snappier)

// Camera shots, relative to the bike. pos = where the camera sits, look = what it aims at.
// p = scroll progress at which that shot is reached; in between it glides along a smooth curve.
const SHOTS: { p: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { p: 0.0, pos: [3.8, 1.15, -0.4], look: [0, 0.95, 0] }, // side portrait, standing still
  { p: 0.25, pos: [2.2, 1.5, 4.4], look: [0, 1.0, -1.5] }, // rear three-quarter as he sets off
  { p: 0.5, pos: [0, 2.4, 6.0], look: [0, 2.6, -14] }, // high behind: the portal is revealed
  { p: 0.72, pos: [0, 1.8, 4.6], look: [0, 2.2, -14] }, // chase
  { p: 0.86, pos: [0, 1.55, 3.4], look: [0, 1.8, -10] }, // tight chase into the ring
  { p: 1.0, pos: [0, 1.5, 3.0], look: [0, 1.6, -10] },
]

function shotCurves() {
  const pos = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.pos)), false, 'centripetal')
  const look = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.look)), false, 'centripetal')
  return { pos, look }
}

// scroll progress → curve parameter (each shot sits at an equal step along the curve)
function shotU(p: number) {
  const n = SHOTS.length - 1
  for (let i = 0; i < n; i++) {
    const a = SHOTS[i].p
    const b = SHOTS[i + 1].p
    if (p <= b) {
      const t = THREE.MathUtils.clamp((p - a) / (b - a), 0, 1)
      const e = t * t * (3 - 2 * t) // ease in/out within each shot
      return (i + e) / n
    }
  }
  return 1
}

function Bike({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const root = useRef<THREE.Group>(null)
  const tilt = useRef<THREE.Group>(null)

  useFrame((state) => {
    const p = progressRef.current
    const g = root.current
    if (!g) return
    const z = bikeZ(p)
    const x = bikeX(p)
    // heading from the path's slope, lean from its curvature
    const e = 0.002
    const dx = bikeX(p + e) - bikeX(p - e)
    const dz = bikeZ(p + e) - bikeZ(p - e)
    const heading = Math.abs(dz) > 1e-5 ? Math.atan2(-dx, -dz) : 0
    const curv = bikeX(p + e) - 2 * x + bikeX(p - e)
    const moving = Math.min(1, Math.abs(dz) * 40)
    g.position.set(x, RIDE.bounce * moving * Math.sin(state.clock.elapsedTime * 22), z)
    g.rotation.y = heading * 0.6
    if (tilt.current) tilt.current.rotation.z = -THREE.MathUtils.clamp(curv * 600 * RIDE.lean, -0.2, 0.2)
  })

  return (
    <group ref={root}>
      <group ref={tilt}>
        <BikeModel />
      </group>
    </group>
  )
}

function Rig({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const curves = useMemo(shotCurves, [])
  const light = useRef<THREE.DirectionalLight>(null)
  const v = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), bike: new THREE.Vector3() }), [])
  useFrame(({ camera }) => {
    const p = progressRef.current
    const u = shotU(p)
    v.bike.set(bikeX(p), 0, bikeZ(p))
    curves.pos.getPoint(u, v.pos).add(v.bike)
    curves.look.getPoint(u, v.look).add(v.bike)
    camera.position.copy(v.pos)
    camera.lookAt(v.look)
    // keep the sun's shadow box on the bike
    if (light.current) {
      light.current.position.set(v.bike.x + 5, 9, v.bike.z + 4)
      light.current.target.position.copy(v.bike)
      light.current.target.updateMatrixWorld()
    }
  })
  return (
    <directionalLight
      ref={light}
      intensity={1.6}
      color="#fff8ee"
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-5}
      shadow-camera-right={5}
      shadow-camera-top={5}
      shadow-camera-bottom={-5}
      shadow-bias={-0.0004}
    />
  )
}

export default function JourneyScene({ sectionRef }: { sectionRef: RefObject<HTMLElement> }) {
  const progressRef = useRef(0)

  useFrame((_, dt) => {
    const el = sectionRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const range = Math.max(1, el.offsetHeight - window.innerHeight)
    let target = THREE.MathUtils.clamp(-rect.top / range, 0, 1)
    // dev only: window.__journeyP = 0.5 in the console pins the ride at that progress (delete it to release)
    const pin = import.meta.env.DEV ? (window as any).__journeyP : undefined
    if (typeof pin === 'number') target = pin
    progressRef.current += (target - progressRef.current) * (1 - Math.exp(-dt * SMOOTH))
  })

  return (
    <>
      <SkyEnv />
      <ambientLight intensity={0.15} />
      <Road from={30} to={-ROUTE.length - 120} />
      <Bike progressRef={progressRef} />
      <Portal progressRef={progressRef} />
      <Rig progressRef={progressRef} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={1} luminanceSmoothing={0.25} />
        <Vignette offset={0.3} darkness={0.4} />
        <SMAA />
      </EffectComposer>
    </>
  )
}
