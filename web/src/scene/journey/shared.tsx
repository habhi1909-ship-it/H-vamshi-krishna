import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import Env from '../Env'
import { JOURNEY_URL } from './route'

// Pieces shared by Part 2 (the ride), the world after the portal, and the world layout editor.

export const SKY = {
  bgIntensity: 0.9, // same as Part 1
  rotationY: 0, // turn the sky image (degrees)
  haze: '#d6e4f0', // the far road fades into this (pick a colour close to the sky's horizon)
  hazeNear: 70,
  hazeFar: 230,
}

export const ROAD = {
  width: 6.4,
  thickness: 0.35, // the road is a floating slab
  surface: '#3a3f45',
  side: '#c9d3dc',
  line: '#f4f6f8',
}

export const BIKE = {
  length: 2.1, // the model is scaled so its long side is this many metres
  yaw: Math.PI / 2, // turns the model so its front faces down the road (-Z). Flip the sign if it rides backwards
}

// Part 1's sky (env.hdr as background + lighting) and a soft haze so far things fade into it.
export function SkyEnv({ hazeFar = SKY.hazeFar, light = 1 }: { hazeFar?: number; light?: number }) {
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    scene.fog = new THREE.Fog(SKY.haze, SKY.hazeNear, hazeFar)
    return () => {
      scene.fog = null
    }
  }, [scene, hazeFar])
  return (
    <Env
      intensity={light}
      rotationX={0}
      rotationY={SKY.rotationY}
      rotationZ={0}
      asBackground={true}
      bgIntensity={SKY.bgIntensity}
      bgBlur={0}
    />
  )
}

// A floating road slab, its top at y = 0, running from z = from to z = to (to < from).
export function Road({ from, to }: { from: number; to: number }) {
  const dashes = useRef<THREE.InstancedMesh>(null)
  const len = from - to
  const mid = (from + to) / 2
  const dashCount = Math.max(1, Math.ceil(len / 6))

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < dashCount; i++) {
      m.makeTranslation(0, 0.004, from - i * 6)
      dashes.current?.setMatrixAt(i, m)
    }
    if (dashes.current) dashes.current.instanceMatrix.needsUpdate = true
  }, [dashCount, from])

  return (
    <group>
      <mesh position={[0, -ROAD.thickness / 2, mid]} receiveShadow>
        <boxGeometry args={[ROAD.width, ROAD.thickness, len]} />
        <meshStandardMaterial attach="material-0" color={ROAD.side} roughness={0.7} />
        <meshStandardMaterial attach="material-1" color={ROAD.side} roughness={0.7} />
        <meshStandardMaterial attach="material-2" color={ROAD.surface} roughness={0.85} />
        <meshStandardMaterial attach="material-3" color={ROAD.side} roughness={0.7} />
        <meshStandardMaterial attach="material-4" color={ROAD.side} roughness={0.7} />
        <meshStandardMaterial attach="material-5" color={ROAD.side} roughness={0.7} />
      </mesh>
      {[-(ROAD.width / 2 - 0.25), ROAD.width / 2 - 0.25].map((x) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x, 0.004, mid]}>
          <planeGeometry args={[0.12, len]} />
          <meshStandardMaterial color={ROAD.line} roughness={0.6} />
        </mesh>
      ))}
      <instancedMesh key={dashCount} ref={dashes} args={[undefined, undefined, dashCount]} receiveShadow frustumCulled={false}>
        <boxGeometry args={[0.14, 0.004, 2.6]} />
        <meshStandardMaterial color={ROAD.line} roughness={0.6} />
      </instancedMesh>
    </group>
  )
}

// The rider on the bike, scaled to BIKE.length, wheels on y = 0, facing -Z.
// clone: use a copy (needed when another canvas already shows the bike).
export function BikeModel({ clone = false }: { clone?: boolean }) {
  const { scene } = useGLTF(JOURNEY_URL)
  const fit = useMemo(() => {
    const obj = clone ? scene.clone(true) : scene
    obj.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    obj.scale.setScalar(1)
    obj.position.set(0, 0, 0)
    obj.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(obj)
    const size = box.getSize(new THREE.Vector3())
    const centre = box.getCenter(new THREE.Vector3())
    const s = BIKE.length / Math.max(size.x, size.z)
    return { obj, s, offset: new THREE.Vector3(-centre.x * s, -box.min.y * s, -centre.z * s) }
  }, [scene, clone])
  return (
    <group rotation-y={BIKE.yaw}>
      <primitive object={fit.obj} scale={fit.s} position={fit.offset} />
    </group>
  )
}
