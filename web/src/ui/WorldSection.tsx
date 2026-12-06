import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import * as THREE from 'three'
import WorldScene from '../scene/world/WorldScene'
import { useWorldLayout } from '../backend/useWorldLayout'
import { ProjectPanel, ProjectPrompt } from './ProjectPopup'
import { WORLD_OVERLAP_VH } from './JourneySection'
import MuseumSection from './MuseumSection'
import { buildPath } from '../scene/world/worldPath'

// The world after the portal: a pinned 3D view that rides down the sky road past the builds.
// It opens on white so it continues seamlessly from the portal flash at the end of the ride.
// When the camera rests at a stop linked to a building, a glass prompt offers that project's details.
// At the end of the road the exit portal fills the screen with white and the page continues
// (MuseumSection) back on the website.

const VH_PER_STOP = 140 // scroll length per camera stop (more = slower)
const REST = 0.2 // how close to a stop (in stop-lengths) counts as "resting" there

export default function WorldSection() {
  const layout = useWorldLayout()
  const sectionRef = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  const [restingAt, setRestingAt] = useState<string | null>(null) // building id
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const nearObs = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), {
      rootMargin: '150% 0px 150% 0px',
    })
    const visObs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    nearObs.observe(el)
    visObs.observe(el)
    return () => {
      nearObs.disconnect()
      visObs.disconnect()
    }
  }, [])

  const height = Math.max(300, (layout.stops.length + 1) * VH_PER_STOP)
  const crossP = useMemo(() => buildPath(layout).exit.crossP, [layout])
  const flashLen = 20 / (height - 100) // the exit flash builds up over the last 20vh before the crossing

  const { scrollYProgress: p } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  })
  // white at the start (continuing the entry portal) and again at the exit portal
  const white = useTransform(p, (v) =>
    Math.max(1 - v / 0.015, THREE.MathUtils.smoothstep(v, crossP - flashLen, crossP))
  )
  // the section slides up over the end of the ride; stay invisible until pinned (= the portal crossing)
  const { scrollYProgress: enter } = useScroll({
    target: sectionRef,
    offset: ['start end', 'start start'],
  })
  // ...and hidden again once through the exit portal (the museum page takes over from there)
  const shown = useTransform([enter, p], ([e, v]: number[]) => (e >= 0.995 && v <= crossP + 0.004 ? 1 : 0))

  // which stop (if any) the camera is resting at: stops sit at p = k / (stops + 1)
  useMotionValueEvent(p, 'change', (v) => {
    const n = layout.stops.length + 1
    const x = v * n
    const k = Math.round(x)
    const stop = k >= 1 && k <= layout.stops.length && Math.abs(x - k) < REST ? layout.stops[k - 1] : null
    setRestingAt(stop?.piece ?? null)
  })

  const find = (id: string | null) => layout.pieces.find((pc) => pc.id === id) ?? null
  const close = useCallback(() => setOpenId(null), [])

  return (
    <>
      <section
        ref={sectionRef}
        className="world"
        style={{ height: `${height}vh`, marginTop: `-${WORLD_OVERLAP_VH}vh` }}
        aria-label="My builds"
      >
        <motion.div className="journey-sticky" style={{ opacity: shown }}>
          {near && (
            <Canvas
              className="journey-canvas"
              frameloop={visible ? 'always' : 'never'}
              shadows={{ type: THREE.PCFShadowMap }}
              dpr={[1, 1.5]}
              camera={{ position: [0, 2.4, 7], fov: 45, near: 0.1, far: 2000 }}
              gl={{
                antialias: false,
                stencil: false,
                depth: true,
                toneMapping: THREE.ACESFilmicToneMapping,
              }}
            >
              <Suspense fallback={null}>
                <WorldScene sectionRef={sectionRef} layout={layout} />
              </Suspense>
            </Canvas>
          )}
          <motion.div className="journey-flash" style={{ opacity: white }} aria-hidden="true" />
          <ProjectPrompt piece={openId ? null : find(restingAt)} onOpen={() => setOpenId(restingAt)} />
        </motion.div>
        <ProjectPanel piece={find(openId)} onClose={close} />
      </section>
      <MuseumSection overlapVh={height - (crossP + 0.003) * (height - 100)} />
    </>
  )
}
