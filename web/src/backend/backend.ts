import type { SupabaseClient } from '@supabase/supabase-js'
import type { WorldLayout } from '../data/world'
import { SUPABASE } from './config'

// Where the world's data lives, behind one small interface:
//  - 'supabase': online. The live site reads the layout from Supabase; the admin logs in and writes there.
//  - 'local':    localhost without Supabase. The admin saves into the project files (dev server only).
//  - 'none':     a built site without Supabase. Read-only, uses the layout bundled with the site.

export interface Backend {
  kind: 'supabase' | 'local' | 'none'
  canEdit: boolean
  needsLogin: boolean
  loadLayout(): Promise<WorldLayout | null>
  saveLayout(layout: WorldLayout): Promise<void>
  upload(path: string, data: Blob, contentType: string): Promise<string> // returns the url to store
  remove(url: string): Promise<void>
  currentUser(): Promise<string | null>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

const TABLE = 'world_layout'
const ROW_ID = 1

let client: Promise<SupabaseClient> | null = null
function supabase() {
  // loaded only when configured, so the site stays light without a backend
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.anonKey))
  return client
}

const supabaseBackend: Backend = {
  kind: 'supabase',
  canEdit: true,
  needsLogin: true,
  async loadLayout() {
    const sb = await supabase()
    const { data, error } = await sb.from(TABLE).select('data').eq('id', ROW_ID).maybeSingle()
    if (error) throw error
    return (data?.data as WorldLayout) ?? null
  },
  async saveLayout(layout) {
    const sb = await supabase()
    const { error } = await sb.from(TABLE).upsert({ id: ROW_ID, data: layout, updated_at: new Date().toISOString() })
    if (error) throw error
  },
  async upload(path, data, contentType) {
    const sb = await supabase()
    const { error } = await sb.storage.from(SUPABASE.bucket).upload(path, data, { contentType, upsert: true })
    if (error) throw error
    return sb.storage.from(SUPABASE.bucket).getPublicUrl(path).data.publicUrl
  },
  async remove(url) {
    const marker = `/storage/v1/object/public/${SUPABASE.bucket}/`
    const i = url.indexOf(marker)
    if (i < 0) return // not an uploaded file (e.g. a model bundled with the site): nothing to delete
    const sb = await supabase()
    await sb.storage.from(SUPABASE.bucket).remove([decodeURIComponent(url.slice(i + marker.length))])
  },
  async currentUser() {
    const sb = await supabase()
    const { data } = await sb.auth.getSession()
    return data.session?.user.email ?? null
  },
  async signIn(email, password) {
    const sb = await supabase()
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  async signOut() {
    const sb = await supabase()
    await sb.auth.signOut()
  },
}

// localhost only: the dev server (vite.config.ts) writes files into the project
async function post(url: string, body: BodyInit, type = 'application/octet-stream') {
  const res = await fetch(url, { method: 'POST', body, headers: { 'Content-Type': type } })
  if (!res.ok) throw new Error(await res.text())
}
const localBackend: Backend = {
  kind: 'local',
  canEdit: true,
  needsLogin: false,
  async loadLayout() {
    return null // the bundled worldLayout.json is the local copy
  },
  async saveLayout(layout) {
    await post('/__world-layout', JSON.stringify(layout), 'application/json')
  },
  async upload(path, data) {
    const p = `uploads/${path}`
    await post(`/__upload?path=${encodeURIComponent(p)}`, data)
    return p
  },
  async remove(url) {
    if (url.startsWith('uploads/')) await post(`/__delete?path=${encodeURIComponent(url)}`, '')
  },
  async currentUser() {
    return 'localhost'
  },
  async signIn() {},
  async signOut() {},
}

const readOnly: Backend = {
  ...localBackend,
  kind: 'none',
  canEdit: false,
  async saveLayout() {
    throw new Error('No backend connected')
  },
  async upload() {
    throw new Error('No backend connected')
  },
  async remove() {},
}

export const backend: Backend =
  SUPABASE.url && SUPABASE.anonKey ? supabaseBackend : import.meta.env.DEV ? localBackend : readOnly
