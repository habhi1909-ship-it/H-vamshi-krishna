import { useEffect, useRef, useState } from 'react'
import { resolveUrl } from '../data/world'
import type { MuseumItem } from './museumData'

// Projects: your freelance work as a grid of 16:9 tiles. Tiles shimmer until their image is in,
// rise in as they scroll into view, and a short video (kind 'video') plays on hover.
// A "View" bubble follows the cursor over the grid; click opens the viewer.

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/'

// letters settle one by one out of random glyphs
function useScramble(text: string, run: boolean) {
  const [out, setOut] = useState(text.replace(/\S/g, ' '))
  useEffect(() => {
    if (!run) return
    let frame = 0
    let raf = 0
    const tick = () => {
      frame++
      const settled = Math.floor(frame / 1.6)
      setOut(
        text
          .split('')
          .map((ch, i) =>
            ch === ' ' || i < settled ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
          )
          .join('')
      )
      if (settled < text.length) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [text, run])
  return out
}

function Tile({ item, i, onOpen }: { item: MuseumItem; i: number; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [inView, setInView] = useState(false)
  const [hover, setHover] = useState(false)

  useEffect(() => {
    const el = ref.current!
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setInView(true), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const v = vid.current
    if (!v) return
    if (hover) v.play().catch(() => {})
    else v.pause()
  }, [hover])

  const still = item.kind === 'video' ? item.poster : (item.thumb ?? item.url)
  return (
    <button
      ref={ref}
      className={`mp-tile${loaded ? ' loaded' : ''}${inView ? ' in' : ''}${hover ? ' hover' : ''}`}
      style={{ transitionDelay: `${(i % 3) * 90}ms` }}
      onClick={onOpen}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      aria-label={`${item.title}, ${item.category}`}
    >
      <span className="mp-media">
        {still && <img src={resolveUrl(still)} alt="" loading="lazy" onLoad={() => setLoaded(true)} />}
        {item.kind === 'video' && (
          <video
            ref={vid}
            src={resolveUrl(item.url)}
            muted
            loop
            playsInline
            preload="metadata"
            onLoadedData={() => !still && setLoaded(true)}
          />
        )}
        <span className="mp-chip">{item.category}</span>
      </span>
      <span className="mp-meta">
        <span className="mp-n">{String(i + 1).padStart(2, '0')}</span>
        <span className="mp-title">{item.title}</span>
        <span className="mp-year">{item.year}</span>
      </span>
    </button>
  )
}

export default function Projects({
  items,
  shown,
  onOpen,
}: {
  items: MuseumItem[]
  shown: boolean
  onOpen: (i: number) => void
}) {
  const head = useScramble('SELECTED FREELANCE WORK', shown)
  const bubble = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)

  // back to the top each time the view opens
  useEffect(() => {
    if (shown) scroller.current?.scrollTo({ top: 0 })
  }, [shown])

  const move = (e: React.PointerEvent) => {
    const b = bubble.current
    if (!b) return
    const overTile = (e.target as HTMLElement).closest('.mp-tile')
    b.classList.toggle('on', !!overTile)
    b.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
  }

  return (
    <div className="mp" onPointerMove={move} onPointerLeave={() => bubble.current?.classList.remove('on')}>
      <div className="mp-scroll" ref={scroller}>
        <header className="mp-head">
          <h2 aria-label="Selected freelance work">{head}</h2>
          <p>
            Renders, interiors and visualisation for private clients, hostels, cafés and bars.{' '}
            <span className="mp-count">({String(items.length).padStart(2, '0')})</span>
          </p>
        </header>
        <div className="mp-grid">
          {items.map((it, i) => (
            <Tile key={it.url + i} item={it} i={i} onOpen={() => onOpen(i)} />
          ))}
        </div>
        <footer className="mp-foot">Open to freelance projects — say hello from the About page.</footer>
      </div>
      {/* the glass lens: soft blurred bands at the top and bottom edges */}
      <div className="mp-lens top" aria-hidden="true" />
      <div className="mp-lens bottom" aria-hidden="true" />
      <div className="mp-bubble" ref={bubble} aria-hidden="true">
        View
      </div>
    </div>
  )
}
