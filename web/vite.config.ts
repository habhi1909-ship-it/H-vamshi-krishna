import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

// Dev-only (localhost without Supabase): the world admin (http://localhost:5173/?admin) saves the
// layout and uploaded files into the project. Not part of the production build.
function worldLayoutSaver(): Plugin {
  const file = fileURLToPath(new URL('./src/data/worldLayout.json', import.meta.url))
  const publicDir = fileURLToPath(new URL('./public/', import.meta.url))
  // only plain paths inside public/uploads/
  const safe = (p: string | null) => (p && /^uploads\/[a-z0-9._/-]+$/i.test(p) && !p.includes('..') ? publicDir + p : null)
  return {
    name: 'world-layout-saver',
    apply: 'serve',
    configureServer(server) {
      // serve uploaded files directly (the watcher ignores public/uploads, so Vite doesn't know about them)
      const types: Record<string, string> = {
        glb: 'model/gltf-binary',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        webp: 'image/webp',
        gif: 'image/gif',
        svg: 'image/svg+xml',
        pdf: 'application/pdf',
      }
      server.middlewares.use('/uploads', (req, res, next) => {
        const target = safe('uploads' + decodeURIComponent((req.url ?? '').split('?')[0]))
        if (!target || req.method !== 'GET') return next()
        const stream = createReadStream(target)
        stream.on('error', () => next())
        stream.on('open', () => {
          res.setHeader('Content-Type', types[target.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream')
          stream.pipe(res)
        })
      })
      server.middlewares.use('/__upload', async (req, res) => {
        const target = safe(new URL(req.url ?? '', 'http://x').searchParams.get('path'))
        if (req.method !== 'POST' || !target) {
          res.statusCode = 400
          return res.end('bad upload path')
        }
        try {
          await mkdir(dirname(target), { recursive: true })
          await pipeline(req, createWriteStream(target))
          res.end('ok')
        } catch (e) {
          res.statusCode = 500
          res.end(String(e))
        }
      })
      server.middlewares.use('/__delete', async (req, res) => {
        const target = safe(new URL(req.url ?? '', 'http://x').searchParams.get('path'))
        if (req.method !== 'POST' || !target) {
          res.statusCode = 400
          return res.end('bad path')
        }
        await rm(target, { force: true })
        res.end('ok')
      })
      server.middlewares.use('/__world-layout', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', async () => {
          try {
            const data = JSON.parse(body) // reject anything that isn't JSON
            await writeFile(file, JSON.stringify(data, null, 2) + '\n', 'utf8')
            res.end('ok')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e))
          }
        })
      })
    },
  }
}

export default defineConfig({
  // 打包后资源用相对路径（dist/index.html 引用 ./assets/...，可放任意子目录/直接打开）
  base: './',
  plugins: [react(), worldLayoutSaver()],
  // uploads from the admin must not reload the page mid-edit
  server: { host: true, port: 5173, watch: { ignored: ['**/public/uploads/**'] } },
})
