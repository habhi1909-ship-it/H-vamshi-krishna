import { Component, Suspense, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { PASTELS, colorMode, resolveUrl, type ColorMode, type WorldLayout, type WorldPiece } from '../../data/world'

// Every build along the road, placed and coloured from the layout data.
// A missing or broken file only hides that one building instead of breaking the page.

class Skip extends Component<{ children: ReactNode; id: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.warn(`[world] could not load "${this.props.id}"`, e)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export const toRad = (r: [number, number, number]) => r.map((d) => THREE.MathUtils.degToRad(d)) as [number, number, number]

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export const WHITE = { color: '#f4f3ef', roughness: 0.75 } // the clean "white model" look

// white: every surface matte white; pastel: each material its own pastel; original: the file's materials.
// Glass stays see-through in white and pastel.
function applyColors(root: THREE.Object3D, mode: ColorMode, seed: number) {
  const seen = new Map<THREE.Material, number>()
  root.traverse((o: any) => {
    if (!o.isMesh) return
    o.receiveShadow = true
    // some heavily reduced models ship without normals; lighting needs them
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals()
    const mats: any[] = Array.isArray(o.material) ? o.material : [o.material]
    mats.forEach((m) => {
      if (!m) return
      m.side = THREE.DoubleSide // CAD exports often have one-sided faces
      // some converters write an absurd index of refraction (e.g. 1000), which turns every surface into a mirror
      if (m.ior !== undefined && m.ior > 3) m.ior = 1.5
      if (!m.userData.orig && m.color)
        m.userData.orig = { color: m.color.clone(), metalness: m.metalness, roughness: m.roughness, map: m.map }
      if (!seen.has(m)) seen.set(m, seen.size)
      if (!m.color) return
      const orig = m.userData.orig
      if (mode === 'original') {
        m.color.copy(orig.color)
        if (orig.metalness !== undefined) m.metalness = orig.metalness
        if (orig.roughness !== undefined) m.roughness = orig.roughness
        m.map = orig.map ?? null
        m.needsUpdate = true
        return
      }
      // clean matte look: no texture, no metal, so the colour reads clearly
      m.map = null
      if (m.metalness !== undefined) m.metalness = 0
      if (m.roughness !== undefined) m.roughness = mode === 'white' ? WHITE.roughness : Math.max(0.65, orig.roughness ?? 0.8)
      const glass = /glass|glaz|window|vidrio|verre/i.test(m.name ?? '') || m.opacity < 1 || m.transparent
      if (glass) {
        m.color.set('#e8f3ff')
        m.transparent = true
        m.opacity = Math.min(m.opacity, 0.45)
      } else if (mode === 'white') {
        m.color.set(WHITE.color)
      } else {
        const key = (m.name || `m${seen.get(m)}`) + ':' + seed
        m.color.set(PASTELS[hash(key) % PASTELS.length])
      }
      m.needsUpdate = true
    })
  })
}

function Model({ piece }: { piece: WorldPiece }) {
  const { scene } = useGLTF(resolveUrl(piece.url))
  // normalise: millimetre files → metres, origin at the bottom-centre (so it sits on its position)
  const fit = useMemo(() => {
    scene.position.set(0, 0, 0)
    scene.scale.setScalar(1)
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    const size = box.getSize(new THREE.Vector3())
    const s = Math.max(size.x, size.y, size.z) > 2000 ? 0.001 : 1
    const c = box.getCenter(new THREE.Vector3())
    return { s, offset: new THREE.Vector3(-c.x * s, -box.min.y * s, -c.z * s) }
  }, [scene])
  const mode = colorMode(piece)
  useLayoutEffect(() => applyColors(scene, mode, piece.colors?.seed ?? 0), [scene, mode, piece.colors?.seed])
  return (
    <group position={fit.offset} scale={fit.s}>
      <primitive object={scene} />
    </group>
  )
}

export function PieceGroup({
  piece,
  groupRef,
  onSelect,
}: {
  piece: WorldPiece
  groupRef?: (g: THREE.Group | null) => void
  onSelect?: (id: string) => void
}) {
  return (
    <group
      ref={groupRef}
      position={piece.position}
      rotation={toRad(piece.rotation)}
      scale={piece.scale}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation()
              onSelect(piece.id)
            }
          : undefined
      }
    >
      <Skip key={piece.url} id={piece.id}>
        <Suspense fallback={null}>
          <Model piece={piece} />
        </Suspense>
      </Skip>
    </group>
  )
}

export default function WorldPieces({ layout }: { layout: WorldLayout }) {
  return (
    <>
      {layout.pieces.map((p) => (
        <PieceGroup key={p.id} piece={p} />
      ))}
    </>
  )
}
