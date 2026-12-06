import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, TransformControls } from '@react-three/drei'
import * as THREE from 'three'
import {
  BUNDLED_LAYOUT,
  colorMode,
  newPiece,
  type ColorMode,
  slug,
  type CameraStop,
  type DetailItem,
  type Vec3,
  type WorldLayout,
  type WorldPiece,
} from '../../data/world'
import { backend } from '../../backend/backend'
import { BikeModel, Road, SkyEnv } from '../journey/shared'
import { PieceGroup } from './WorldPieces'
import { WORLD_LIGHT, WorldLights, useRidePath } from './WorldScene'
import { buildPath, exitPortalZ } from './worldPath'
import { PORTAL } from '../journey/route'

// World admin: open /?admin (on localhost, or on the live site once Supabase is connected).
// Add / remove buildings (GLBs are compressed in the browser before upload), place them with the
// arrows, colour them, set camera stops, and fill each project's detail popup (floor plans, PDFs, links).
// Save publishes it: the live site reads the saved layout, no code changes needed.

type Mode = 'translate' | 'rotate' | 'scale'
const r2 = (n: number) => Math.round(n * 100) / 100
const vec = (v: THREE.Vector3): Vec3 => [r2(v.x), r2(v.y), r2(v.z)]
const copy = (l: WorldLayout): WorldLayout => JSON.parse(JSON.stringify(l))
const mb = (n: number) => `${(n / 1e6).toFixed(1)} MB`

// every uploaded file a layout refers to (to clean up storage after a save removes one)
function urlsOf(l: WorldLayout) {
  const s = new Set<string>()
  l.pieces.forEach((p) => {
    s.add(p.url)
    p.detail?.items.forEach((i) => s.add(i.url))
  })
  return s
}

// Exposes the live camera + orbit target so the panel can read/set the view.
function ViewBridge({ apiRef }: { apiRef: React.MutableRefObject<any> }) {
  const { camera, controls } = useThree() as any
  useEffect(() => {
    apiRef.current = {
      get: (): CameraStop => ({ position: vec(camera.position), target: controls ? vec(controls.target) : [0, 0, 0] }),
      set: (s: CameraStop) => {
        camera.position.set(...s.position)
        if (controls) {
          controls.target.set(...s.target)
          controls.update()
        } else camera.lookAt(...s.target)
      },
    }
  }, [camera, controls, apiRef])
  return null
}

function Preview({ layout, p }: { layout: WorldLayout; p: number }) {
  const path = useMemo(() => buildPath(layout), [layout])
  const progressRef = useRef(p)
  progressRef.current = p
  const { bike } = useRidePath(path, progressRef)
  return (
    <group ref={bike}>
      <BikeModel />
    </group>
  )
}

function StopMarkers({ stops }: { stops: CameraStop[] }) {
  return (
    <>
      {stops.map((s, i) => (
        <group key={i}>
          <mesh position={s.position}>
            <boxGeometry args={[0.8, 0.5, 0.8]} />
            <meshBasicMaterial color="#ff6a3d" />
          </mesh>
          <mesh position={s.target}>
            <sphereGeometry args={[0.35, 12, 8]} />
            <meshBasicMaterial color="#ffd23d" />
          </mesh>
        </group>
      ))}
    </>
  )
}

function NumberRow({ label, value, step, onChange }: { label: string; value: Vec3; step: number; onChange: (v: Vec3) => void }) {
  return (
    <div className="we-row">
      <span className="we-label">{label}</span>
      {value.map((n, i) => (
        <input
          key={i}
          type="number"
          step={step}
          value={n}
          onChange={(e) => {
            const v = [...value] as Vec3
            v[i] = parseFloat(e.target.value) || 0
            onChange(v)
          }}
        />
      ))}
    </div>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="we-login">
      <form
        className="we-login-box"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setErr('')
          try {
            await backend.signIn(email, password)
            onDone()
          } catch (x: any) {
            setErr(x?.message ?? String(x))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h1>World admin</h1>
        <p className="we-hint">Sign in to edit the buildings on your site.</p>
        <input type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className="we-save" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        {err && <p className="we-error">{err}</p>}
      </form>
    </div>
  )
}

export default function WorldEditorGate() {
  const [user, setUser] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    backend.currentUser().then(setUser, () => setUser(null))
  }, [])
  if (!backend.canEdit)
    return (
      <div className="we-login">
        <div className="we-login-box">
          <h1>World admin</h1>
          <p className="we-hint">
            No backend is connected to this site yet, so it can't be edited online. Add your Supabase project to
            <code> src/backend/config.ts</code> (see supabase/README.md).
          </p>
        </div>
      </div>
    )
  if (user === undefined) return <div className="we-login" />
  if (!user) return <Login onDone={() => backend.currentUser().then(setUser)} />
  return <WorldEditor user={user} onSignOut={() => backend.signOut().then(() => setUser(null))} />
}

function WorldEditor({ user, onSignOut }: { user: string; onSignOut: () => void }) {
  const [layout, setLayout] = useState<WorldLayout>(() => copy(BUNDLED_LAYOUT))
  const [saved, setSaved] = useState<WorldLayout>(() => copy(BUNDLED_LAYOUT))
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('translate')
  const [preview, setPreview] = useState(false)
  const [previewP, setPreviewP] = useState(0)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState('')
  const [dirty, setDirty] = useState(false)
  const groups = useRef<Record<string, THREE.Group | null>>({})
  const [selObj, setSelObj] = useState<THREE.Group | null>(null)
  const view = useRef<any>(null)
  const glbInput = useRef<HTMLInputElement>(null)
  const mediaInput = useRef<HTMLInputElement>(null)

  // latest saved version from the backend
  useEffect(() => {
    backend
      .loadLayout()
      .then((l) => {
        if (l && l.version === 2) {
          setLayout(copy(l))
          setSaved(copy(l))
        }
      })
      .catch((e) => setStatus('Could not load the online layout: ' + (e?.message ?? e)))
  }, [])

  const refFor = useMemo(() => {
    const cache: Record<string, (g: THREE.Group | null) => void> = {}
    return (id: string) => (cache[id] ??= (g) => (groups.current[id] = g))
  }, [])
  useEffect(() => setSelObj(selected ? groups.current[selected] ?? null : null), [selected, preview, layout.pieces.length])

  const update = useCallback((fn: (l: WorldLayout) => void) => {
    setLayout((prev) => {
      const next = copy(prev)
      fn(next)
      return next
    })
    setDirty(true)
  }, [])

  const sel = layout.pieces.find((p) => p.id === selected) ?? null
  const setPiece = (id: string, fn: (p: WorldPiece) => void) =>
    update((l) => {
      const p = l.pieces.find((x) => x.id === id)
      if (p) fn(p)
    })

  const commitDrag = () => {
    if (!selected || !selObj) return
    const rot = selObj.rotation
    setPiece(selected, (p) => {
      p.position = vec(selObj.position)
      p.rotation = [r2(THREE.MathUtils.radToDeg(rot.x)), r2(THREE.MathUtils.radToDeg(rot.y)), r2(THREE.MathUtils.radToDeg(rot.z))]
      p.scale = r2(selObj.scale.x)
    })
  }

  const save = useCallback(async () => {
    setStatus('Saving…')
    try {
      await backend.saveLayout(layout)
      // files that are no longer used anywhere: delete them from storage
      const keep = urlsOf(layout)
      const gone = [...urlsOf(saved)].filter((u) => !keep.has(u))
      await Promise.all(gone.map((u) => backend.remove(u).catch(() => {})))
      setSaved(copy(layout))
      setDirty(false)
      setStatus(backend.kind === 'supabase' ? 'Saved. The live site shows it on the next visit.' : 'Saved to src/data/worldLayout.json')
    } catch (e: any) {
      setStatus('Save failed: ' + (e?.message ?? e))
    }
  }, [layout, saved])

  // add a building: compress the GLB in the browser, upload, place it where the camera is looking
  const addGlb = async (file: File) => {
    try {
      setBusy('Loading compressor…')
      const { compressGlb } = await import('../../backend/compressGlb')
      const r = await compressGlb(file, setBusy)
      const name = file.name.replace(/\.glb$/i, '')
      const id = `${slug(name)}-${Date.now().toString(36)}`
      setBusy(`Uploading ${mb(r.sizeAfter)}…`)
      const url = await backend.upload(`models/${id}.glb`, r.blob, 'model/gltf-binary')
      const t = view.current?.get()?.target ?? [0, 0, -40]
      update((l) => l.pieces.push(newPiece(id, name, url, [r2(t[0]), 0, r2(t[2])])))
      setSelected(id)
      setStatus(
        `Added "${name}": ${mb(r.sizeBefore)} → ${mb(r.sizeAfter)}, ${r.trisBefore.toLocaleString()} → ${r.trisAfter.toLocaleString()} triangles. Place it, then Save.`
      )
    } catch (e: any) {
      setStatus('Could not add the model: ' + (e?.message ?? e))
    } finally {
      setBusy('')
    }
  }

  const addMedia = async (files: FileList) => {
    if (!sel) return
    const id = sel.id
    try {
      for (const f of Array.from(files)) {
        setBusy(`Uploading ${f.name}…`)
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase()
        const kind: DetailItem['kind'] = f.type === 'application/pdf' || ext === 'pdf' ? 'pdf' : 'image'
        const url = await backend.upload(
          `media/${id}/${Date.now().toString(36)}-${slug(f.name.replace(/\.[^.]+$/, ''))}.${ext}`,
          f,
          f.type || 'application/octet-stream'
        )
        setPiece(id, (p) => p.detail.items.push({ kind, url, caption: f.name.replace(/\.[^.]+$/, '') }))
      }
      setStatus('Files added. Save to publish.')
    } catch (e: any) {
      setStatus('Upload failed: ' + (e?.message ?? e))
    } finally {
      setBusy('')
    }
  }

  const removePiece = (id: string) => {
    const p = layout.pieces.find((x) => x.id === id)
    if (!p || !confirm(`Remove "${p.label}" from the road? (Its files are deleted when you Save.)`)) return
    update((l) => {
      l.pieces = l.pieces.filter((x) => x.id !== id)
      l.stops.forEach((s) => s.piece === id && delete s.piece)
    })
    setSelected(null)
  }

  // keyboard: G move, R rotate, S scale (like Blender), Ctrl+S save, Esc deselect
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        save()
        return
      }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName)) return
      const k = e.key.toLowerCase()
      if (k === 'g' || k === 'w') setMode('translate')
      if (k === 'r' || k === 'e') setMode('rotate')
      if (k === 's') setMode('scale')
      if (k === 'escape') setSelected(null)
      if (k === 'delete' && selected) removePiece(selected)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return (
    <div className="we">
      <Canvas
        className="we-canvas"
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [40, 35, 30], fov: 45, near: 0.1, far: 5000 }}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping }}
        onPointerMissed={() => setSelected(null)}
      >
        <Suspense fallback={null}>
          <SkyEnv hazeFar={4000} light={WORLD_LIGHT.env} />
          <WorldLights />
          <Road from={30} to={exitPortalZ(layout.roadLength) - 3} />
          {/* where the exit portal stands (it follows the road length) */}
          <mesh position={[0, PORTAL.y, exitPortalZ(layout.roadLength)]}>
            <torusGeometry args={[PORTAL.radius, 0.12, 12, 96]} />
            <meshBasicMaterial color="#cfe4ff" />
          </mesh>
          {layout.pieces.map((p) => (
            <PieceGroup key={p.id} piece={p} groupRef={refFor(p.id)} onSelect={preview ? undefined : setSelected} />
          ))}
          {preview ? (
            <Preview layout={layout} p={previewP} />
          ) : (
            <>
              <BikeModel />
              <StopMarkers stops={layout.stops} />
            </>
          )}
        </Suspense>
        {!preview && <OrbitControls makeDefault target={[0, 0, -40]} />}
        {!preview && selObj && <TransformControls object={selObj} mode={mode} onMouseUp={commitDrag} size={0.9} />}
        <ViewBridge apiRef={view} />
      </Canvas>

      <aside className="we-panel">
        <div className="we-top">
          <h1>World admin</h1>
          <span className="we-user">
            {user}
            {backend.needsLogin && (
              <button className="we-link" onClick={onSignOut}>
                Sign out
              </button>
            )}
          </span>
        </div>
        <p className="we-hint">
          Click a build, drag the arrows. <b>G</b> move · <b>R</b> rotate · <b>S</b> scale · <b>Del</b> remove · <b>Esc</b>{' '}
          deselect · <b>Ctrl+S</b> save. Drag to orbit, right-drag to pan, wheel to zoom.
        </p>

        <div className="we-actions">
          <button className="we-save" onClick={save} disabled={!dirty || !!busy}>
            {dirty ? 'Save & publish' : 'Saved'}
          </button>
          <button
            onClick={() => {
              if (confirm('Throw away unsaved changes?')) {
                setLayout(copy(saved))
                setDirty(false)
                setSelected(null)
              }
            }}
            disabled={!dirty}
          >
            Undo all
          </button>
        </div>
        {busy && <p className="we-status">⏳ {busy}</p>}
        {status && !busy && <p className="we-status">{status}</p>}

        <h2>Buildings</h2>
        <ul className="we-list">
          {layout.pieces.map((p) => (
            <li key={p.id}>
              <button className={p.id === selected ? 'is-on' : ''} onClick={() => setSelected(p.id)}>
                {p.label}
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={glbInput}
          type="file"
          accept=".glb,model/gltf-binary"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) addGlb(f)
          }}
        />
        <button className="we-wide" disabled={!!busy} onClick={() => glbInput.current?.click()}>
          + Add a building (GLB)
        </button>

        {sel && (
          <div className="we-box">
            <div className="we-row">
              <span className="we-label">Name</span>
              <input type="text" value={sel.label} onChange={(e) => setPiece(sel.id, (p) => (p.label = e.target.value))} />
            </div>
            <div className="we-modes">
              {(['translate', 'rotate', 'scale'] as Mode[]).map((m) => (
                <button key={m} className={m === mode ? 'is-on' : ''} onClick={() => setMode(m)}>
                  {m === 'translate' ? 'Move' : m === 'rotate' ? 'Rotate' : 'Scale'}
                </button>
              ))}
            </div>
            <NumberRow label="Position" value={sel.position} step={0.5} onChange={(v) => setPiece(sel.id, (p) => (p.position = v))} />
            <NumberRow label="Rotation°" value={sel.rotation} step={5} onChange={(v) => setPiece(sel.id, (p) => (p.rotation = v))} />
            <div className="we-row">
              <span className="we-label">Scale</span>
              <input
                type="number"
                step={0.05}
                value={sel.scale}
                onChange={(e) => setPiece(sel.id, (p) => (p.scale = Math.max(0.001, parseFloat(e.target.value) || 1)))}
              />
            </div>
            <div className="we-row">
              <span className="we-label">Colours</span>
              <select
                value={colorMode(sel)}
                onChange={(ev) => setPiece(sel.id, (p) => {
                  p.colors.mode = ev.target.value as ColorMode
                  delete p.colors.on
                })}
              >
                <option value="white">White</option>
                <option value="pastel">Pastel</option>
                <option value="original">Original</option>
              </select>
              <button disabled={colorMode(sel) !== 'pastel'} onClick={() => setPiece(sel.id, (p) => (p.colors.seed += 1))}>
                Shuffle
              </button>
            </div>
            <div className="we-row">
              <button
                onClick={() => {
                  const t = sel.position
                  view.current?.set({ position: [t[0] + 30, t[1] + 25, t[2] + 30], target: t })
                }}
              >
                Look at it
              </button>
              <button className="we-danger" onClick={() => removePiece(sel.id)}>
                Remove building
              </button>
            </div>

            <h3>Project popup</h3>
            <input
              type="text"
              placeholder="Title"
              value={sel.detail.title}
              onChange={(e) => setPiece(sel.id, (p) => (p.detail.title = e.target.value))}
            />
            <input
              type="text"
              placeholder="Subtitle (e.g. Housing · 2025 · Hyderabad)"
              value={sel.detail.subtitle}
              onChange={(e) => setPiece(sel.id, (p) => (p.detail.subtitle = e.target.value))}
            />
            <textarea
              rows={4}
              placeholder="Description"
              value={sel.detail.description}
              onChange={(e) => setPiece(sel.id, (p) => (p.detail.description = e.target.value))}
            />
            <ul className="we-items">
              {sel.detail.items.map((it, i) => (
                <li key={i}>
                  <span className="we-kind">{it.kind}</span>
                  <input
                    type="text"
                    value={it.caption}
                    placeholder="Caption"
                    onChange={(e) => setPiece(sel.id, (p) => (p.detail.items[i].caption = e.target.value))}
                  />
                  <button disabled={i === 0} onClick={() => setPiece(sel.id, (p) => p.detail.items.splice(i - 1, 0, ...p.detail.items.splice(i, 1)))}>
                    ↑
                  </button>
                  <button onClick={() => setPiece(sel.id, (p) => p.detail.items.splice(i, 1))}>✕</button>
                </li>
              ))}
            </ul>
            <input
              ref={mediaInput}
              type="file"
              accept="image/*,application/pdf"
              multiple
              hidden
              onChange={(e) => {
                const f = e.target.files
                if (f?.length) addMedia(f)
                e.target.value = ''
              }}
            />
            <div className="we-row">
              <button disabled={!!busy} onClick={() => mediaInput.current?.click()}>
                + Floor plans / images / PDFs
              </button>
              <button
                onClick={() => {
                  const url = prompt('Link (https://…)')
                  if (!url) return
                  const caption = prompt('Caption for this link') ?? ''
                  setPiece(sel.id, (p) => p.detail.items.push({ kind: 'link', url, caption }))
                }}
              >
                + Link
              </button>
            </div>
          </div>
        )}

        <h2>Road</h2>
        <div className="we-row">
          <span className="we-label">Length (m)</span>
          <input
            type="number"
            step={10}
            value={layout.roadLength}
            onChange={(e) => update((l) => (l.roadLength = Math.max(50, parseFloat(e.target.value) || 100)))}
          />
        </div>

        <h2>Camera stops</h2>
        <p className="we-hint">
          Frame a building, then <b>Add stop</b>. Pick which building each stop presents: visitors are offered its project
          popup there. Orange box = camera, yellow ball = what it looks at.
        </p>
        <button className="we-wide" disabled={preview} onClick={() => {
          const s = view.current?.get()
          if (s) update((l) => l.stops.push({ ...s, piece: selected ?? undefined }))
        }}>
          + Add stop from this view
        </button>
        <ol className="we-stops">
          {layout.stops.map((s, i) => (
            <li key={i}>
              <span>{i + 1}</span>
              <select
                value={s.piece ?? ''}
                onChange={(e) =>
                  update((l) => {
                    if (e.target.value) l.stops[i].piece = e.target.value
                    else delete l.stops[i].piece
                  })
                }
              >
                <option value="">(no popup)</option>
                {layout.pieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button disabled={preview} title="Go to this view" onClick={() => view.current?.set(s)}>
                Go
              </button>
              <button
                disabled={preview}
                title="Replace with the current view"
                onClick={() => {
                  const v = view.current?.get()
                  if (v) update((l) => (l.stops[i] = { ...v, piece: l.stops[i].piece }))
                }}
              >
                ⟳
              </button>
              <button disabled={i === 0} onClick={() => update((l) => l.stops.splice(i - 1, 0, ...l.stops.splice(i, 1)))}>
                ↑
              </button>
              <button
                disabled={i === layout.stops.length - 1}
                onClick={() => update((l) => l.stops.splice(i + 1, 0, ...l.stops.splice(i, 1)))}
              >
                ↓
              </button>
              <button onClick={() => update((l) => l.stops.splice(i, 1))}>✕</button>
            </li>
          ))}
        </ol>

        <h2>Preview the scroll</h2>
        <label className="we-row we-check">
          <input
            type="checkbox"
            checked={preview}
            onChange={(e) => {
              setPreview(e.target.checked)
              setSelected(null)
            }}
          />
          <span>Ride preview</span>
        </label>
        {preview && (
          <input
            className="we-slider"
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={previewP}
            onChange={(e) => setPreviewP(parseFloat(e.target.value))}
          />
        )}
      </aside>
    </div>
  )
}
