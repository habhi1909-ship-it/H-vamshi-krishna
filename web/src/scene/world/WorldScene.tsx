import { useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { WorldLayout } from '../../data/world'
import { BikeModel, Road, SkyEnv } from '../journey/shared'
import Portal from '../journey/Portal'
import WorldPieces from './WorldPieces'
import { buildPath, type WorldPath } from './worldPath'

// The world after the portal: scroll rides the camera down the sky road, stopping at each build.
// Positions and camera stops come from worldLayout.json (set them in the editor: /?edit on localhost).

const SMOOTH = 5 // scroll smoothing (higher = snappier)
export const WORLD_LIGHT = { sun: 1.0, sky: 0.3, env: 0.45 } // sun + soft sky light for the buildings

export function WorldLights({ followRef }: { followRef?: MutableRefObject<THREE.Vector3> }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const f = followRef?.current
    if (sun.current && f) {
      sun.current.position.set(f.x + 6, 10, f.z + 4)
      sun.current.target.position.copy(f)
      sun.current.target.updateMatrixWorld()
    }
  })
  return (
    <>
      <hemisphereLight args={['#eaf3ff', '#9aa6b2', WORLD_LIGHT.sky]} />
      <directionalLight
        ref={sun}
        position={[6, 10, 4]}
        intensity={WORLD_LIGHT.sun}
        color="#fff8ee"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0004}
      />
    </>
  )
}

// Places the camera and bike along the path at progress p (shared with the editor's preview).
export function useRidePath(path: WorldPath, progressRef: MutableRefObject<number>, enabled = true) {
  const bike = useRef<THREE.Group>(null)
  const bikePos = useRef(new THREE.Vector3())
  const v = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3() }), [])
  useFrame(({ camera, clock }) => {
    if (!enabled) return
    const z = path.sample(progressRef.current, v.pos, v.look)
    camera.position.copy(v.pos)
    camera.lookAt(v.look)
    bikePos.current.set(0, 0, z)
    if (bike.current) bike.current.position.set(0, 0.004 * Math.sin(clock.elapsedTime * 22), z)
  })
  return { bike, bikePos }
}

export default function WorldScene({ sectionRef, layout }: { sectionRef: RefObject<HTMLElement>; layout: WorldLayout }) {
  const progressRef = useRef(0)
  const path = useMemo(() => buildPath(layout), [layout])
  const { bike, bikePos } = useRidePath(path, progressRef)

  useFrame((_, dt) => {
    const el = sectionRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const range = Math.max(1, el.offsetHeight - window.innerHeight)
    const target = THREE.MathUtils.clamp(-rect.top / range, 0, 1)
    progressRef.current += (target - progressRef.current) * (1 - Math.exp(-dt * SMOOTH))
  })

  return (
    <>
      <SkyEnv hazeFar={Math.max(300, layout.roadLength * 1.2)} light={WORLD_LIGHT.env} />
      <WorldLights followRef={bikePos} />
      <Road from={30} to={path.exit.z - 3} />
      <WorldPieces layout={layout} />
      <group ref={bike}>
        <BikeModel clone />
      </group>
      {/* the way back: the same portal, at the end of the road */}
      <Portal progressRef={progressRef} z={path.exit.z} appear={path.exit.appear} burst={path.exit.burst} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={1} luminanceSmoothing={0.25} />
        <Vignette offset={0.3} darkness={0.4} />
        <SMAA />
      </EffectComposer>
    </>
  )
}
