import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { resolveUrl } from '../data/world'
import type { MuseumItem } from './museumData'

// The full-screen viewer for one photo or one piece of work, with the overview band
// (every item as a thumbnail) along the bottom. ← / → step, Esc closes.

export default function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: MuseumItem[]
  index: number | null
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const open = index !== null
  const it = open ? items[index] : null
  const band = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onIndex((index + 1) % items.length)
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, index, items.length, onClose, onIndex])

  // keep the current thumbnail in view
  useEffect(() => {
    if (!open) return
    const b = band.current?.children[index] as HTMLElement | undefined
    b?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [open, index])

  return (
    <AnimatePresence>
      {it && (
        <motion.div
          className="mu-box"
          role="dialog"
          aria-modal="true"
          aria-label={it.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          onWheel={(e) => e.stopPropagation()}
        >
          <button className="mu-box-bg" aria-label="Close" onClick={onClose} />
          <button className="mu-box-close" onClick={onClose}>
            Close <kbd>Esc</kbd>
          </button>

          <AnimatePresence mode="wait">
            <motion.figure
              key={it.url}
              className="mu-box-fig"
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {it.kind === 'video' ? (
                <video
                  src={resolveUrl(it.url)}
                  poster={it.poster ? resolveUrl(it.poster) : undefined}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              ) : (
                <img src={resolveUrl(it.url)} alt={it.title} />
              )}
              <figcaption>
                <span className="mu-box-n">
                  {String(index! + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
                </span>
                <b>{it.title}</b>
                <span className="mu-box-meta">{[it.category, it.year].filter(Boolean).join(' · ')}</span>
                {it.description && <p>{it.description}</p>}
              </figcaption>
            </motion.figure>
          </AnimatePresence>

          <button
            className="mu-box-step prev"
            aria-label="Previous"
            onClick={() => onIndex((index! - 1 + items.length) % items.length)}
          >
            ←
          </button>
          <button className="mu-box-step next" aria-label="Next" onClick={() => onIndex((index! + 1) % items.length)}>
            →
          </button>

          <div className="mu-box-band" ref={band}>
            {items.map((m, i) => (
              <button
                key={m.url + i}
                className={i === index ? 'on' : ''}
                onClick={() => onIndex(i)}
                aria-label={m.title}
              >
                <img src={resolveUrl(m.poster ?? m.thumb ?? m.url)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
