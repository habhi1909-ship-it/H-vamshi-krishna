import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

const root = createRoot(document.getElementById('root')!)

// /?admin opens the world admin (login required once Supabase is connected; ?edit also works).
// It is loaded as a separate chunk, so normal visitors never download it.
const q = new URLSearchParams(location.search)
if (q.has('admin') || q.has('edit')) {
  import('./scene/world/WorldEditor').then(({ default: WorldAdmin }) => root.render(<WorldAdmin />))
} else {
  root.render(<App />)
}
