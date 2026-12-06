import { WebIO, type Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, metalRough, prune, simplify, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

// Shrinks an uploaded GLB in the browser before it is stored, the same way the bundled builds were:
// merge parts, weld, simplify to a triangle budget, textures → max 1024px WebP, meshopt compression.

export interface CompressResult {
  blob: Blob
  sizeBefore: number
  sizeAfter: number
  trisBefore: number
  trisAfter: number
}

export const COMPRESS = {
  targetTris: 200_000, // triangle budget per building
  maxTexture: 1024, // px
  webpQuality: 0.82,
}

function countTris(doc: Document) {
  let n = 0
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices()
      const pos = prim.getAttribute('POSITION')
      n += (idx ? idx.getCount() : pos ? pos.getCount() : 0) / 3
    }
  return Math.round(n)
}

async function shrinkTextures(doc: Document) {
  const textures = doc.getRoot().listTextures()
  if (!textures.length || typeof OffscreenCanvas === 'undefined') return
  let used = false
  for (const tex of textures) {
    const img = tex.getImage()
    if (!img) continue
    try {
      const bmp = await createImageBitmap(new Blob([img as BlobPart], { type: tex.getMimeType() || 'image/png' }))
      const s = Math.min(1, COMPRESS.maxTexture / Math.max(bmp.width, bmp.height))
      const w = Math.max(1, Math.round(bmp.width * s))
      const h = Math.max(1, Math.round(bmp.height * s))
      const canvas = new OffscreenCanvas(w, h)
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
      const out = await canvas.convertToBlob({ type: 'image/webp', quality: COMPRESS.webpQuality })
      if (out.type !== 'image/webp') continue // browser can't encode WebP: keep the original
      tex.setImage(new Uint8Array(await out.arrayBuffer())).setMimeType('image/webp')
      used = true
    } catch {
      // unreadable image: leave it as is
    }
  }
  if (used) doc.createExtension(EXTTextureWebP).setRequired(true)
}

export async function compressGlb(file: File, onStep: (msg: string) => void): Promise<CompressResult> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const io = new WebIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

  onStep('Reading the file…')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let doc: Document
  try {
    doc = await io.readBinary(bytes)
  } catch (e) {
    const msg = String(e)
    if (/draco/i.test(msg))
      throw Object.assign(new Error('This GLB uses Draco compression. Re-export it from Blender with "Compression" turned off, then upload again.'), { cause: e })
    if (/string longer|Invalid string length/i.test(msg))
      throw Object.assign(new Error('This file is too big to process in the browser. Reduce it in Blender first (or ask me to), then upload.'), { cause: e })
    throw e
  }
  const trisBefore = countTris(doc)

  onStep('Merging parts…')
  await doc.transform(metalRough(), dedup(), flatten(), join(), weld())

  const ratio = Math.min(1, COMPRESS.targetTris / Math.max(1, countTris(doc)))
  if (ratio < 1) {
    onStep(`Simplifying ${countTris(doc).toLocaleString()} triangles…`)
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.004 }))
  }

  onStep('Shrinking textures…')
  await shrinkTextures(doc)

  onStep('Compressing…')
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  const out = await io.writeBinary(doc)
  return {
    blob: new Blob([out as BlobPart], { type: 'model/gltf-binary' }),
    sizeBefore: file.size,
    sizeAfter: out.byteLength,
    trisBefore,
    trisAfter: countTris(doc),
  }
}
