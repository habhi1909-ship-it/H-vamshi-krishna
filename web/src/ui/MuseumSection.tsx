import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { MUSEUM_ID, PHOTOS, WORK } from '../museum/museumData'
import { createGallery } from '../museum/gallery'
import { createAbout } from '../museum/about'
import { createSky } from '../museum/sky'
import Projects from '../museum/Projects'
import Lightbox from '../museum/Lightbox'
import type { MuseumView } from '../museum/shared'

// The museum, back on the website after the exit portal: a full-screen space with three views
// (Gallery = photographs, Projects = freelance work, About) under the ride's sky, and a dock along the bottom.
// Once you scroll all the way in, the page holds still and the wheel drives the museum;
// "Back to the ride" in the dock lets the page go and takes you back up the road.
//
// overlapVh: how far this section slides up over the end of the world, so it takes over right
// at the portal crossing (computed by WorldSection from the camera path).

type View = 'gallery' | 'projects' | 'about'
const VIEWS: { id: View; label: string }[] = [
  { id: 'gallery', label: 'Gallery' },
  { id: 'projects', label: 'Projects' },
  { id: 'about', label: 'About' },
]

export default function MuseumSection({ overlapVh }: { overlapVh: number }) {
  const ref = useRef<HTMLElement>(null)
  const galleryHost = useRef<HTMLDivElement>(null)
  const aboutHost = useRef<HTMLDivElement>(null)
  const skyHost = useRef<HTMLDivElement>(null)
  const sky = useRef<MuseumView | null>(null)
  const gallery = useRef<MuseumView | null>(null)
  const about = useRef<MuseumView | null>(null)
  const leaving = useRef(false)

  const [visible, setVisible] = useState(false)
  const [active, setActive] = useState(false)
  const [view, setView] = useState<View>('gallery')
  const [dockUp, setDockUp] = useState(false)
  const [box, setBox] = useState<{ list: 'photos' | 'work'; i: number } | null>(null)

  // invisible while it slides up over the world; appears the moment it reaches the top (= the crossing)
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start end', 'start start'] })
  useMotionValueEvent(enter, 'change', (v) => setVisible(v >= 0.995))
  const shown = useTransform(enter, (v) => (v >= 0.995 ? 1 : 0))

  // the portal's white light fades as you scroll in; at the bottom the museum takes the wheel
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const white = useTransform(p, [0, 0.45], [1, 0])
  useMotionValueEvent(p, 'change', (v) => {
    if (v < 0.9) leaving.current = false
    if (v >= 0.995 && !leaving.current) setActive(true)
  })

  // hold the page still while the museum is active
  useEffect(() => {
    document.documentElement.classList.toggle('museum-locked', active)
    gallery.current?.setActive(active && view === 'gallery')
    about.current?.setActive(active && view === 'about')
    return () => document.documentElement.classList.remove('museum-locked')
  }, [active, view])

  // the site's film grain is turned right down in the museum, and off while the viewer is open,
  // so the photos and drawings read clearly (see styles.css: html.museum-on / html.museum-viewing)
  useEffect(() => {
    const html = document.documentElement
    html.classList.toggle('museum-on', visible)
    html.classList.toggle('museum-viewing', visible && !!box)
    return () => html.classList.remove('museum-on', 'museum-viewing')
  }, [visible, box])

  // build the 3D views lazily, the first time they're needed
  useEffect(() => {
    if (visible && !sky.current && skyHost.current) sky.current = createSky(skyHost.current)
    if (visible && !box) sky.current?.start()
    else sky.current?.stop()
    if (visible && !gallery.current && galleryHost.current) {
      gallery.current = createGallery(galleryHost.current, PHOTOS, {
        onOpen: (i) => setBox({ list: 'photos', i }),
        onIntroDone: () => setDockUp(true),
      })
    }
    if (visible && view === 'about' && !about.current && aboutHost.current) {
      about.current = createAbout(aboutHost.current)
    }
    // only the view on screen renders
    const g = gallery.current
    const a = about.current
    if (visible && view === 'gallery' && !box) g?.start()
    else g?.stop()
    if (visible && view === 'about') a?.start()
    else a?.stop()
    g?.setActive(active && view === 'gallery')
    a?.setActive(active && view === 'about')
  }, [visible, view, box, active])

  useEffect(
    () => () => {
      gallery.current?.dispose()
      about.current?.dispose()
      sky.current?.dispose()
      gallery.current = about.current = sky.current = null
    },
    []
  )

  // the dock shows up after the gallery intro (or after a moment regardless)
  useEffect(() => {
    if (!visible || dockUp) return
    const t = window.setTimeout(() => setDockUp(true), 6000)
    return () => window.clearTimeout(t)
  }, [visible, dockUp])

  const backToRide = useCallback(() => {
    leaving.current = true
    setActive(false)
    setBox(null)
    const top = ref.current!.getBoundingClientRect().top + window.scrollY
    // back onto the road, a little before the exit portal
    requestAnimationFrame(() => window.scrollTo({ top: top - window.innerHeight * 2.2, behavior: 'smooth' }))
  }, [])

  // 1 / 2 / 3 switch views while the museum is active
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (box || e.metaKey || e.ctrlKey || e.altKey) return
      const n = ['1', '2', '3'].indexOf(e.key)
      if (n >= 0) setView(VIEWS[n].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, box])

  const list = box?.list === 'work' ? WORK : PHOTOS
  return (
    <motion.section
      ref={ref}
      className={`museum${active ? ' is-active' : ''}`}
      style={{ marginTop: `-${overlapVh}vh`, opacity: shown }}
      aria-label="Museum"
    >
      <div className="museum-sticky">
        {/* the ride's sky, behind all three views */}
        <div className="mu-sky-layer" ref={skyHost} aria-hidden="true" />
        <div className={`mu-view${view === 'gallery' ? ' on' : ''}`} ref={galleryHost} aria-hidden={view !== 'gallery'} />
        <div className={`mu-view${view === 'projects' ? ' on' : ''}`} aria-hidden={view !== 'projects'}>
          {visible && <Projects items={WORK} shown={view === 'projects'} onOpen={(i) => setBox({ list: 'work', i })} />}
        </div>
        <div className={`mu-view ma${view === 'about' ? ' on' : ''}`} ref={aboutHost} aria-hidden={view !== 'about'} />

        {!active && visible && (
          <div className="mu-enter" aria-hidden="true">
            Keep scrolling to enter
          </div>
        )}

        <nav className={`mu-dock${dockUp ? ' up' : ''}`} aria-label="Museum">
          <span className="mu-mark">{MUSEUM_ID.mark}</span>
          <span className="mu-sep" />
          {VIEWS.map((v, i) => (
            <button
              key={v.id}
              className={view === v.id ? 'on' : ''}
              aria-current={view === v.id ? 'page' : undefined}
              onClick={() => {
                setView(v.id)
                // not all the way in yet: finish the scroll, the museum takes over at the bottom
                if (!active) {
                  leaving.current = false
                  const r = ref.current!.getBoundingClientRect()
                  window.scrollTo({ top: window.scrollY + r.bottom - window.innerHeight, behavior: 'smooth' })
                }
              }}
            >
              {v.label}
              <sup>{i + 1}</sup>
            </button>
          ))}
          <span className="mu-sep" />
          <button className="mu-back" onClick={backToRide}>
            ↑ Back to the ride
          </button>
        </nav>

        <Lightbox
          items={list}
          index={box ? box.i : null}
          onIndex={(i) => setBox((b) => (b ? { ...b, i } : b))}
          onClose={() => setBox(null)}
        />

        <motion.div className="journey-flash museum-white" style={{ opacity: white }} aria-hidden="true" />
      </div>
    </motion.section>
  )
}
