import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { motion, useScroll, useTransform } from 'framer-motion'
import * as THREE from 'three'
import JourneyScene from '../scene/journey/JourneyScene'
import { CROSS_P } from '../scene/journey/route'

// Part 2 ("the ride"): a tall scroll section with its own pinned 3D view.
// Part 1 is untouched; this sits after its turn-back space.
// The Canvas only mounts once you get near (so the first screen stays fast) and pauses when off screen.

const SECTION_VH = 550 // scroll length of the ride; longer = slower ride

// The world section slides up over the end of the ride, so it is pinned and taking over
// just after the portal crossing (no empty white scroll in between).
export const WORLD_OVERLAP_VH = SECTION_VH - (CROSS_P + 0.005) * (SECTION_VH - 100)

export default function JourneySection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false) // mount (and load journey.glb) once close
  const [visible, setVisible] = useState(false) // render only while on screen

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const nearObs = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), {
      rootMargin: '200% 0px 200% 0px',
    })
    const visObs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    nearObs.observe(el)
    visObs.observe(el)
    return () => {
      nearObs.disconnect()
      visObs.disconnect()
    }
  }, [])

  // entering: the view fades up as the section slides in over Part 1
  const { scrollYProgress: enter } = useScroll({ target: sectionRef, offset: ['start end', 'start start'] })
  const viewOpacity = useTransform(enter, [0, 0.7], [0, 1])

  // through the portal: the screen fills with light and stays white;
  // the world section below opens from that same white
  const { scrollYProgress: p } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const flash = useTransform(p, [CROSS_P - 0.035, CROSS_P], [0, 1])

  return (
    <section ref={sectionRef} className="journey" style={{ height: `${SECTION_VH}vh` }} aria-label="The ride">
      <motion.div className="journey-sticky" style={{ opacity: viewOpacity }}>
        {near && (
          <Canvas
            className="journey-canvas"
            frameloop={visible ? 'always' : 'never'}
            shadows={{ type: THREE.PCFShadowMap }}
            dpr={[1, 1.5]}
            camera={{ position: [4, 1.2, 0], fov: 40, near: 0.1, far: 600 }}
            gl={{ antialias: false, stencil: false, depth: true, toneMapping: THREE.ACESFilmicToneMapping }}
          >
            <color attach="background" args={['#0a0e16']} />
            <Suspense fallback={null}>
              <JourneyScene sectionRef={sectionRef} />
            </Suspense>
          </Canvas>
        )}
        <motion.div className="journey-flash" style={{ opacity: flash }} aria-hidden="true" />
      </motion.div>
    </section>
  )
}
