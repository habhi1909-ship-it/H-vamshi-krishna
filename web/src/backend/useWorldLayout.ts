import { useEffect, useState } from 'react'
import { BUNDLED_LAYOUT, type WorldLayout } from '../data/world'
import { backend } from './backend'

// The world layout for the live site: shows the bundled copy instantly, then swaps in the
// latest saved version from the backend (if one is connected and has data).
export function useWorldLayout(): WorldLayout {
  const [layout, setLayout] = useState<WorldLayout>(BUNDLED_LAYOUT)
  useEffect(() => {
    let alive = true
    backend
      .loadLayout()
      .then((l) => alive && l && l.version === 2 && setLayout(l))
      .catch((e) => console.warn('[world] using the bundled layout:', e))
    return () => {
      alive = false
    }
  }, [])
  return layout
}
