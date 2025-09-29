/* eslint-env node */
/* global process, Buffer */
import express from 'express'
import fs from 'fs'
import multer from 'multer'
import path from 'path'
import crypto from 'crypto'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
app.use(express.json())
const uploadDir = path.join(__dirname, 'public', 'photos')
const suggestPath = path.join(__dirname, 'public', 'content-suggested.json')
const contentJsonPath = path.join(__dirname, 'public', 'content.json')

// admin password & token (basic dev auth)
// Default password set to 511216 as requested
const ADMIN_PASSWORD = process.env.UPLOAD_ADMIN_PASSWORD || '511216'
const ADMIN_TOKEN = Buffer.from(ADMIN_PASSWORD).toString('base64')

// helper to validate token from header
const requireAdmin = (req, res) => {
  const token = req.headers['x-admin-token']
  if (!token || token !== ADMIN_TOKEN) {
    res.status(401).json({ error: 'unauthorized' })
    return false
  }
  return true
}

// ensure directories/files exist
fs.mkdirSync(uploadDir, { recursive: true })
if (!fs.existsSync(suggestPath)) fs.writeFileSync(suggestPath, JSON.stringify([], null, 2))


const storage = multer.memoryStorage()
const upload = multer({ storage })

app.post('/upload', upload.array('photos', 12), async (req, res) => {
  const files = req.files || []
  const saved = []

  for (const f of files) {
    // unique id per upload: timestamp + random UUID
    const uid = `${Date.now()}-${crypto.randomUUID()}`
    const filename = `photo-${uid}.jpg`
    const filenameWebp = `photo-${uid}.webp`
    const thumbName = `photo-${uid}-thumb.jpg`
    const thumbWebp = `photo-${uid}-thumb.webp`
    const outPath = path.join(uploadDir, filename)
    const outWebp = path.join(uploadDir, filenameWebp)
    const thumbPath = path.join(uploadDir, thumbName)
    const thumbPathWebp = path.join(uploadDir, thumbWebp)

    try {
      // convert/normalize to JPEG and auto-rotate
      await sharp(f.buffer).rotate().jpeg({ quality: 82 }).toFile(outPath)
      // webp main
      await sharp(f.buffer).rotate().webp({ quality: 78 }).toFile(outWebp)

      // create a small thumbnail (300px) for fast listing
      await sharp(f.buffer).rotate().resize({ width: 300 }).jpeg({ quality: 70 }).toFile(thumbPath)
      await sharp(f.buffer).rotate().resize({ width: 300 }).webp({ quality: 66 }).toFile(thumbPathWebp)

      const webPaths = {
        main: '/photos/' + filename,
        mainWebp: '/photos/' + filenameWebp,
        thumb: '/photos/' + thumbName,
        thumbWebp: '/photos/' + thumbWebp
      }

      // persist suggestion entry
      const suggestions = JSON.parse(fs.readFileSync(suggestPath, 'utf8') || '[]')
      const entry = {
        id: uid,
        originalName: f.originalname,
        files: webPaths,
        createdAt: new Date().toISOString()
      }
      suggestions.push(entry)
      fs.writeFileSync(suggestPath, JSON.stringify(suggestions, null, 2))

  saved.push({ id: uid, files: webPaths })
    } catch (err) {
      console.error('Failed to process upload', err)
      void err
    }
  }

  res.json({ files: saved })
})

// list suggestions
app.get('/suggestions', (req, res) => {
  try {
    const suggestions = JSON.parse(fs.readFileSync(suggestPath, 'utf8') || '[]')
    res.json(suggestions)
  } catch (err) {
    console.error('read suggestions', err)
    void err
    res.status(500).json({ error: 'failed to read suggestions' })
  }
})

// approve a suggestion: move entry into public/content.json gallery array
app.post('/suggestions/:id/approve', (req, res) => {
  if (!requireAdmin(req, res)) return
  const id = req.params.id
  try {
    const suggestions = JSON.parse(fs.readFileSync(suggestPath, 'utf8') || '[]')
    const idx = suggestions.findIndex(s => String(s.id) === String(id))
    if (idx === -1) return res.status(404).json({ error: 'not found' })
    const entry = suggestions.splice(idx, 1)[0]

    // update content.json
  const content = JSON.parse(fs.readFileSync(contentJsonPath, 'utf8'))
  if (!Array.isArray(content.gallery)) content.gallery = []
    // prefer WebP when available (store the converted path)
    const chosen = entry.files.mainWebp || entry.files.main
    content.gallery.push(chosen)

    // normalize existing gallery: if both jpg and webp variants exist, prefer webp and dedupe
    const normalize = (arr) => {
      const seenBase = new Map()
      for (const p of arr) {
        if (!p || typeof p !== 'string') continue
        const base = p.replace(/-thumb|thumb|-thumb.webp|-thumb.jpg/g, '')
        // derive a canonical key (strip extension)
        const key = base.replace(/\.webp$|\.jpg$|\.jpeg$|\.png$/i, '')
        const prev = seenBase.get(key)
        if (!prev) {
          seenBase.set(key, p)
        } else {
          // prefer webp
          if (/\.webp$/i.test(p) && !/\.webp$/i.test(prev)) seenBase.set(key, p)
        }
      }
      return Array.from(seenBase.values())
    }

    content.gallery = normalize(content.gallery)
    fs.writeFileSync(contentJsonPath, JSON.stringify(content, null, 2))

    // save updated suggestions
    fs.writeFileSync(suggestPath, JSON.stringify(suggestions, null, 2))

  res.json({ ok: true, added: entry.files.main })
  } catch (err) {
    console.error('approve error', err)
    void err
    res.status(500).json({ error: 'failed to approve' })
  }
})

// reject a suggestion: remove suggestion and delete files
app.post('/suggestions/:id/reject', (req, res) => {
  if (!requireAdmin(req, res)) return
  const id = req.params.id
  try {
    const suggestions = JSON.parse(fs.readFileSync(suggestPath, 'utf8') || '[]')
    const idx = suggestions.findIndex(s => String(s.id) === String(id))
    if (idx === -1) return res.status(404).json({ error: 'not found' })
    const entry = suggestions.splice(idx, 1)[0]

    // attempt to delete files
    for (const key of Object.keys(entry.files || {})) {
      const p = entry.files[key]
      const fp = path.join(__dirname, 'public', p.replace(/^\//, ''))
      try { if (fs.existsSync(fp)) fs.unlinkSync(fp) } catch (err) { void err }
    }

    fs.writeFileSync(suggestPath, JSON.stringify(suggestions, null, 2))
    res.json({ ok: true })
  } catch (err) {
    console.error('reject error', err)
    void err
    res.status(500).json({ error: 'failed to reject' })
  }
})

// remove an already-approved gallery item (path), deletes file(s) from disk and updates content.json
app.delete('/gallery/remove', (req, res) => {
  if (!requireAdmin(req, res)) return
  try {
    const { path: p } = req.body || {}
    if (!p) return res.status(400).json({ error: 'missing path' })
    const content = JSON.parse(fs.readFileSync(contentJsonPath, 'utf8'))
    if (!Array.isArray(content.gallery)) content.gallery = []
    const idx = content.gallery.findIndex(x => x === p)
    if (idx === -1) return res.status(404).json({ error: 'not found' })
    // remove from gallery
    content.gallery.splice(idx, 1)
    fs.writeFileSync(contentJsonPath, JSON.stringify(content, null, 2))

    // try to delete files matching the path (main + thumb variants)
    const base = p.replace(/^\//, '')
    const baseDir = path.join(__dirname, 'public')
    const candidates = [base, base.replace('.jpg', '.webp'), base.replace('.jpg', '-thumb.jpg'), base.replace('.jpg', '-thumb.webp')]
    for (const c of candidates) {
      const fp = path.join(baseDir, c)
      try { if (fs.existsSync(fp)) fs.unlinkSync(fp) } catch (err) { void err }
    }

    res.json({ ok: true })
  } catch (err) {
    console.error('gallery remove', err)
    void err
    res.status(500).json({ error: 'failed' })
  }
})

app.listen(5174, () => console.log('Upload server listening on http://localhost:5174'))

