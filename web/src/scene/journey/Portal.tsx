import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CROSS_P, PORTAL, ROUTE, smoothstep } from './route'

// The portal: a glowing ring + a swirling disc + square "pixels" orbiting the ring.
// Pixels fly in as the portal forms, orbit faster the faster you scroll, and burst outward
// as the bike rides through.

const PIXELS = {
  count: 1400, // halved automatically on small screens
  spread: 0.7, // how far pixels stray from the ring (in/out)
  depth: 0.6, // thickness of the swarm along the road
  sizeMin: 0.035,
  sizeMax: 0.13,
  idleSpin: 0.18, // orbit speed when you are not scrolling
  scrollSpin: 6, // extra orbit speed per unit of scroll speed
  palette: ['#ffffff', '#f2f8ff', '#dcecff', '#c4defa', '#a9cdf2'], // white + pastel sky blues
  glow: 1.5, // >1 so Bloom picks them up
}

const RING = { tube: 0.055, glow: 1.8 }

const easeOutBack = (t: number) => {
  const c = 1.7
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

function gauss() {
  // cheap normal-ish random in about [-1, 1]
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
}

// Defaults are the ride's portal; the world reuses it at the end of the road with its own timings.
export default function Portal({
  progressRef,
  z = ROUTE.portalZ,
  appear: [appearFrom, appearTo] = [PORTAL.appearFrom, PORTAL.appearTo],
  burst: [burstFrom, burstTo] = [CROSS_P - 0.06, CROSS_P + 0.02],
}: {
  progressRef: MutableRefObject<number>
  z?: number
  appear?: [number, number] // progress range over which it forms
  burst?: [number, number] // progress range over which it bursts as you go through
}) {
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const discMat = useRef<THREE.ShaderMaterial>(null)
  const pixelsRef = useRef<THREE.InstancedMesh>(null)
  const spin = useRef(0)
  const lastP = useRef(0)

  const count = typeof window !== 'undefined' && window.innerWidth < 768 ? PIXELS.count / 2 : PIXELS.count

  // per-pixel random parameters, made once
  const data = useMemo(() => {
    const R = PORTAL.radius
    const theta = new Float32Array(count)
    const radius = new Float32Array(count)
    const z = new Float32Array(count)
    const size = new Float32Array(count)
    const speed = new Float32Array(count)
    const delay = new Float32Array(count)
    const from = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      theta[i] = Math.random() * Math.PI * 2
      radius[i] = R + gauss() * PIXELS.spread
      z[i] = gauss() * PIXELS.depth
      size[i] = THREE.MathUtils.lerp(PIXELS.sizeMin, PIXELS.sizeMax, Math.pow(Math.random(), 2.2))
      // pixels hugging the ring spin faster than stragglers
      speed[i] = (0.6 + Math.random() * 0.9) * (1.4 - Math.min(1, Math.abs(radius[i] - R) / PIXELS.spread) * 0.6)
      delay[i] = Math.random()
      // fly-in start: scattered around the portal
      const d = new THREE.Vector3().randomDirection().multiplyScalar(8 + Math.random() * 18)
      from[i * 3] = d.x
      from[i * 3 + 1] = Math.abs(d.y) * 0.6
      from[i * 3 + 2] = d.z
    }
    return { theta, radius, z, size, speed, delay, from }
  }, [count])

  const colors = useMemo(() => {
    const arr = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      c.set(PIXELS.palette[i % PIXELS.palette.length]).multiplyScalar(PIXELS.glow * (0.6 + Math.random() * 0.6))
      c.toArray(arr, i * 3)
    }
    return arr
  }, [count])

  // per-pixel colour (instanceColor), set once
  useLayoutEffect(() => {
    const mesh = pixelsRef.current
    if (!mesh) return
    mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3)
    mesh.instanceColor.needsUpdate = true
  }, [colors])

  const discUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uSpin: { value: 0 }, uOpacity: { value: 0 }, uBurst: { value: 0 } }),
    []
  )

  const m = useMemo(() => new THREE.Matrix4(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const scl = useMemo(() => new THREE.Vector3(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])

  useFrame((state, dt) => {
    const p = progressRef.current
    const appear = smoothstep(appearFrom, appearTo, p)
    // burst: from just before the crossing until a little after
    const burst = smoothstep(burstFrom, burstTo, p)

    // orbit speed follows scroll speed
    const v = Math.abs(p - lastP.current) / Math.max(dt, 1e-3)
    lastP.current = p
    spin.current += dt * (PIXELS.idleSpin + PIXELS.scrollSpin * v) * (1 + burst * 3)

    if (group.current) group.current.visible = appear > 0.001
    if (ring.current) {
      const s = appear > 0 ? Math.max(0.0001, easeOutBack(appear)) * (1 + burst * 0.4) : 0.0001
      ring.current.scale.setScalar(s)
      ring.current.rotation.z = spin.current * 0.15
    }
    discUniforms.uTime.value = state.clock.elapsedTime
    discUniforms.uSpin.value = spin.current
    discUniforms.uOpacity.value = smoothstep(0.4, 1, appear) * (1 - burst * 0.3)
    discUniforms.uBurst.value = burst

    const mesh = pixelsRef.current
    if (!mesh) return
    // squares always face the camera
    q.copy(state.camera.quaternion) // the portal group itself is never rotated
    const { theta, radius, z, size, speed, delay, from } = data
    for (let i = 0; i < count; i++) {
      // staggered fly-in
      const arrive = THREE.MathUtils.clamp((appear * 1.6 - delay[i] * 0.6) / 0.6, 0, 1)
      const k = 1 - Math.pow(1 - arrive, 3)
      const a = theta[i] + spin.current * speed[i]
      const r = radius[i] * (1 + burst * (1.2 + delay[i] * 2.5))
      const ox = Math.cos(a) * r
      const oy = Math.sin(a) * r
      const oz = z[i] + burst * (4 + delay[i] * 10) // burst flies toward the rider/camera (+Z)
      pos.set(
        THREE.MathUtils.lerp(from[i * 3], ox, k),
        THREE.MathUtils.lerp(from[i * 3 + 1], oy, k),
        THREE.MathUtils.lerp(from[i * 3 + 2], oz, k)
      )
      const s = size[i] * k * (1 - burst * 0.5)
      scl.set(s, s, s)
      m.compose(pos, q, scl)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={group} position={[0, PORTAL.y, z]}>
      <mesh ref={ring}>
        <torusGeometry args={[PORTAL.radius, RING.tube, 16, 160]} />
        <meshBasicMaterial color={new THREE.Color('#f2f8ff').multiplyScalar(RING.glow)} toneMapped={false} />
      </mesh>

      <mesh>
        <circleGeometry args={[PORTAL.radius * 0.995, 96]} />
        <shaderMaterial
          ref={discMat}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          uniforms={discUniforms}
          vertexShader={/* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={/* glsl */ `
            uniform float uTime;
            uniform float uSpin;
            uniform float uOpacity;
            uniform float uBurst;
            varying vec2 vUv;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main() {
              vec2 c = vUv - 0.5;
              float r = length(c) * 2.0;            // 0 centre → 1 rim
              float a = atan(c.y, c.x);
              // pixelated swirl: twist the angle by radius, then snap to a coarse grid
              float tw = a + uSpin * 0.8 + (1.0 - r) * 4.0;
              vec2 g = floor(vec2(tw * 6.0, r * 22.0 - uTime * 0.6) );
              float cell = hash(g);
              float bands = 0.5 + 0.5 * sin(tw * 3.0 + r * 9.0 - uTime * 1.5);
              float glow = smoothstep(1.0, 0.75, r) * 0.25 + smoothstep(0.55, 1.0, r) * 0.55;
              float spark = step(0.86, cell) * bands;
              vec3 col = mix(vec3(0.68, 0.82, 1.0), vec3(1.0), bands); // pastel blue → white
              float alpha = (glow * 0.6 + spark * 0.7 + bands * 0.08) * smoothstep(1.0, 0.96, r);
              alpha += uBurst * smoothstep(1.0, 0.0, r) * 1.2;   // fills with light as you go through
              gl_FragColor = vec4(col * 0.9 + uBurst, alpha * uOpacity * 0.75);
            }
          `}
        />
      </mesh>

      <instancedMesh ref={pixelsRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  )
}
