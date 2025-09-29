import { useState, useRef } from 'react'

const UploadPhotos = ({ onAdd }) => {
  const [files, setFiles] = useState([])
  const inputRef = useRef(null)

  const handleFiles = (fileList) => {
    // merge incoming files with existing selection so users can pick multiple times before upload
    const incoming = Array.from(fileList)
    setFiles((prev) => {
      // avoid duplicates by name+size
      const existingKeys = new Set((prev || []).map(f => `${f.name}::${f.size}`))
      const merged = prev ? prev.slice() : []
      for (const f of incoming) {
        const key = `${f.name}::${f.size}`
        if (!existingKeys.has(key)) {
          merged.push(f)
          existingKeys.add(key)
        }
      }
      return merged
    })
  }

  const handleChange = (e) => handleFiles(e.target.files)

  const handleDrop = (e) => {
    e.preventDefault()
    handleFiles(e.dataTransfer.files)
  }

  const handleDragOver = (e) => e.preventDefault()

  const [message, setMessage] = useState(null)

  const handleUpload = async () => {
    if (!files || files.length === 0) return
    const form = new FormData()
    for (const f of files) form.append('photos', f)

    try {
      const res = await fetch('/upload', { method: 'POST', body: form })
      if (!res.ok) throw new Error('no-server')
      const json = await res.json()
      // server returns suggestion entries: [{id, files:{main, mainWebp, thumb, thumbWebp}}]
      const saved = json.files || []
      setMessage(`Nahráno jako návrhy (${saved.map(s => s.id).join(', ')}) — administrátor je musí schválit.`)
      // optionally show inline suggestion thumbs
      if (saved.length) {
        setTimeout(() => setMessage(null), 8000)
      }
      setFiles([])
  // reset the underlying input so selecting the same file again fires change
  if (inputRef.current) inputRef.current.value = ''
      return
    } catch (err) {
      console.debug('Upload failed, falling back to client storage', err)
      // fallback to client-side data-URL storage
      const uploaded = []
      for (const f of files) {
        const dataUrl = await readAsDataURL(f)
        uploaded.push(dataUrl)
      }
      const existing = JSON.parse(localStorage.getItem('userPhotos') || '[]')
      const merged = existing.concat(uploaded)
      localStorage.setItem('userPhotos', JSON.stringify(merged))
      onAdd && onAdd(uploaded)
      setFiles([])
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const readAsDataURL = (file) => new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result)
    r.onerror = rej
    r.readAsDataURL(file)
  })

  return (
    <div className="mt-4 p-4">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        className="border-2 border-dashed border-white/30 rounded-md p-4 bg-white/40 cursor-pointer flex items-center justify-center shadow-lg hover:border-s-peach hover:border-e-skyblue hover:border-t-skyblue hover:border-b-peach  hover:border-3"
        onClick={() => inputRef.current && inputRef.current.click()}
        style={{ boxShadow: '0 8px 30px rgba(2,6,23,0.06)' }}
      >
        <div className="text-center">
          <div className="text-sm font-medium text-slate-700">Klikni sem a přidej fotky</div>
          <div className="text-xs text-slate-500 mt-1">Můžeš až 12 najednou</div>
        </div>
        <input ref={inputRef} type="file" accept="image/*" multiple onChange={handleChange} className="hidden" />
      </div>

        {files && files.length > 0 && (
        <div className="mt-3 flex gap-3 items-center">
          {files.slice(0,6).map((f, i) => (
            <div key={i} className="w-20 h-20 rounded-md overflow-hidden border bg-slate-100">
              <img src={URL.createObjectURL(f)} alt={f.name} className="w-full h-full object-cover" />
            </div>
          ))}
          <div className="flex-1 text-sm text-slate-600">{files.length} soubor(ů) vybráno</div>
          <button onClick={handleUpload} className="px-4 py-2 rounded-md bg-pink-200 text-sm">Nahrát</button>
        </div>
      )}
      {message && <div className="mt-3 text-sm text-slate-700">{message}</div>}
    </div>
  )
}

export default UploadPhotos
