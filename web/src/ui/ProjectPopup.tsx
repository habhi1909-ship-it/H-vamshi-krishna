import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { resolveUrl, type DetailItem, type WorldPiece } from '../data/world'

// The glass prompt ("View project?") shown while the camera rests at a building,
// and the glass detail panel it opens: description + floor plans / images / PDFs / links.
// All content comes from the admin, nothing here needs editing to change it.

export function ProjectPrompt({ piece, onOpen }: { piece: WorldPiece | null; onOpen: () => void }) {
  return (
    <AnimatePresence>
      {piece && (
        <motion.div
          key={piece.id}
          className="pp-prompt glass"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.35 }}
        >
          <div className="pp-prompt-text">
            <span className="pp-kicker">Project</span>
            <span className="pp-prompt-title">{piece.detail?.title || piece.label}</span>
          </div>
          <button className="pp-btn" onClick={onOpen}>
            View in detail
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Item({ item, onZoom }: { item: DetailItem; onZoom: (url: string) => void }) {
  const url = resolveUrl(item.url)
  if (item.kind === 'image')
    return (
      <figure className="pp-item">
        <button className="pp-img" onClick={() => onZoom(url)} aria-label={`Enlarge ${item.caption || 'image'}`}>
          <img src={url} alt={item.caption} loading="lazy" />
        </button>
        {item.caption && <figcaption>{item.caption}</figcaption>}
      </figure>
    )
  return (
    <a className="pp-item pp-file" href={url} target="_blank" rel="noreferrer">
      <span className="pp-file-kind">{item.kind === 'pdf' ? 'PDF' : 'LINK'}</span>
      <span>{item.caption || (item.kind === 'pdf' ? 'Open document' : url)}</span>
    </a>
  )
}

export function ProjectPanel({ piece, onClose }: { piece: WorldPiece | null; onClose: () => void }) {
  const [zoom, setZoom] = useState<string | null>(null)

  useEffect(() => {
    if (!piece) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (zoom ? setZoom(null) : onClose())
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden' // keep the scroll (and the camera) where it is
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [piece, zoom, onClose])

  const d = piece?.detail
  return (
    <AnimatePresence>
      {piece && d && (
        <motion.div
          className="pp-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="pp-panel glass"
            role="dialog"
            aria-modal="true"
            aria-label={d.title || piece.label}
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="pp-close" onClick={onClose} aria-label="Close">
              ✕
            </button>
            <header className="pp-head">
              <span className="pp-kicker">Project</span>
              <h2>{d.title || piece.label}</h2>
              {d.subtitle && <p className="pp-sub">{d.subtitle}</p>}
            </header>
            {d.description && <p className="pp-desc">{d.description}</p>}
            {d.items.length > 0 ? (
              <div className="pp-grid">
                {d.items.map((it, i) => (
                  <Item key={i} item={it} onZoom={setZoom} />
                ))}
              </div>
            ) : (
              !d.description && <p className="pp-desc pp-muted">Drawings and details coming soon.</p>
            )}
          </motion.div>
          {zoom && (
            <div
              className="pp-zoom"
              onClick={(e) => {
                e.stopPropagation()
                setZoom(null)
              }}
            >
              <img src={zoom} alt="" />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
