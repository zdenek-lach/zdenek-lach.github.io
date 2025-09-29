import { useEffect, useState } from 'react'

// show admin panel only when ?admin is present — computed early but hooks remain unconditioned
const showAdminFlag = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('admin')

const AdminPanel = () => {
    const [suggestions, setSuggestions] = useState([])
    const [loading, setLoading] = useState(true)
    const [actioning, setActioning] = useState(null)
    const [token, setToken] = useState(null)
    const [password, setPassword] = useState('')
    const [minimized, setMinimized] = useState(false)
    const [expanded, setExpanded] = useState(false)

    // NEW: track batch processing so we can disable UI during "approve all"
    const [processingAll, setProcessingAll] = useState(false)

    const fetchList = async () => {
        setLoading(true)
        try {
            const res = await fetch('/suggestions')
            const json = await res.json()
            setSuggestions(json)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchList() }, [])

    // fetch approved gallery (to allow removal)
    const [gallery, setGallery] = useState([])
    const fetchGallery = async () => {
        try {
            const r = await fetch('/content.json')
            if (!r.ok) return
            const j = await r.json()
            setGallery(j.gallery || [])
        } catch (e) { console.debug('fetchGallery failed', e) }
    }
    useEffect(() => { fetchGallery() }, [])

    const doAction = async (id, verb) => {
        setActioning(id)
        try {
            const headers = {}
            if (token) headers['x-admin-token'] = token
            const res = await fetch(`/suggestions/${id}/${verb}`, { method: 'POST', headers })
            if (!res.ok) throw new Error('failed')
            await fetchList()
            // if approved, notify clients
            if (verb === 'approve') {
                // if API returns added path, include it in event detail
                try {
                    const j = await res.json()
                    const added = j && j.added
                    window.dispatchEvent(new CustomEvent('gallery-updated', { detail: { added } }))
                    if (added) setGallery((g) => (g || []).concat([added]))
                } catch { window.dispatchEvent(new Event('gallery-updated')) }
            }
        } catch (e) {
            console.error(e)
            alert('Akce selhala')
        } finally {
            setActioning(null)
        }
    }

    // Approve all suggestions (sequential). Minimal, localized logic.
    const approveAll = async () => {
        if (!suggestions || suggestions.length === 0) return
        if (!confirm(`Opravdu schválit všech ${suggestions.length} návrhů?`)) return

        setProcessingAll(true)
        try {
            const headers = {}
            if (token) headers['x-admin-token'] = token

            for (const s of suggestions) {
                try {
                    const res = await fetch(`/suggestions/${s.id}/approve`, { method: 'POST', headers })
                    if (!res.ok) {
                        console.warn('approve failed for', s.id)
                        continue
                    }
                    // try to parse added result like single-approve does
                    try {
                        const j = await res.json()
                        const added = j && j.added
                        if (added) {
                            window.dispatchEvent(new CustomEvent('gallery-updated', { detail: { added } }))
                            setGallery((g) => (g || []).concat([added]))
                        } else {
                            // notify generically if no added path returned
                            window.dispatchEvent(new Event('gallery-updated'))
                        }
                    } catch (e) {
                        // no json body — still trigger a generic update
                        window.dispatchEvent(new Event('gallery-updated'))
                    }
                } catch (e) {
                    console.error('approveAll item failed', s.id, e)
                    // continue to next item
                }
            }

            // refresh suggestions & gallery after loop
            await fetchList()
            await fetchGallery()
        } catch (e) {
            console.error(e)
            alert('Schválení všech selhalo')
        } finally {
            setProcessingAll(false)
        }
    }

    // quick remove for already-approved gallery photos
    const removeApproved = async (path) => {
        if (!confirm('Opravdu odstranit tuto fotku z galerie?')) return
        setLoading(true)
        try {
            const headers = { 'Content-Type': 'application/json' }
            if (token) headers['x-admin-token'] = token
            const res = await fetch('/gallery/remove', { method: 'DELETE', headers, body: JSON.stringify({ path }) })
            if (!res.ok) throw new Error('failed')
            // notify clients
            window.dispatchEvent(new Event('gallery-updated'))
            // refresh local gallery state
            await fetchGallery()
            await fetchList()
        } catch (e) {
            console.error(e)
            alert('Odstranění selhalo')
        } finally {
            setLoading(false)
        }
    }

    // hide if admin flag is not present in URL
    if (!showAdminFlag) return null

    const doLogin = () => {
        if (!password) return alert('Zadejte heslo')
        const t = btoa(password)
        setToken(t)
        setPassword('')
    }

    return (
        <div className={`fixed bottom-4 right-4 z-60 ${minimized ? 'w-12 h-12 p-1' : 'w-96 p-3'} bg-white/90 border border-white/60 glass-weak rounded-md shadow-lg`}>
            <div className="flex items-center justify-between">
                {!minimized && <h3 className="font-semibold mb-2">Admin - návrhy fotek</h3>}
                <div>
                    <button onClick={() => setMinimized(!minimized)} className="px-2 py-1 bg-slate-100 rounded-sm text-sm">{minimized ? '▣' : '–'}</button>
                </div>
            </div>
            {!minimized && (
                <>
                    {!token && (
                        <div className="mb-3">
                            <div className="text-sm mb-1">Zadejte administrátorské heslo</div>
                            <div className="flex gap-2">
                                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" className="flex-1 p-1 rounded-md shadow-sm" />
                                <button onClick={doLogin} className="px-2 py-1 bg-sky-200 rounded-sm">Přihlásit</button>
                            </div>
                        </div>
                    )}

                    {token && (
                        <>
                            {loading && <div>Načítání…</div>}
                            {!loading && suggestions.length === 0 && <div>Žádné návrhy.</div>}

                            {/* --- Single "Approve all" button (minimal, localized change) --- */}
                            {!loading && suggestions.length > 0 && (
                                <div className="mb-3">
                                    <button
                                        disabled={processingAll || loading}
                                        onClick={approveAll}
                                        className="px-3 py-1 bg-emerald-300 rounded-sm text-sm font-medium shadow-sm"
                                    >
                                        {processingAll ? 'Schvaluji...' : 'Schválit vše'}
                                    </button>
                                </div>
                            )}

                            <div className="space-y-2 max-h-80 overflow-auto">
                                {suggestions.map((s) => {
                                    // suggestions may be old shape (files: [main, thumb]) or new object
                                    let thumb = null
                                    if (s.files) {
                                        if (Array.isArray(s.files)) {
                                            thumb = s.files[1] || s.files[0]
                                        } else {
                                            thumb = s.files.thumbWebp || s.files.thumb || s.files.mainWebp || s.files.main
                                        }
                                    }

                                    // fallback: derive a -thumb variant from main file path if server generated thumbs
                                    if (!thumb && s.files && !Array.isArray(s.files)) {
                                        const main = s.files.mainWebp || s.files.main
                                        if (main) {
                                            thumb = main.replace(/(-thumb)?(\.webp|\.jpg|\.jpeg|\.png)$/i, '-thumb$2')
                                        }
                                    }

                                    return (
                                        <div key={s.id} className="p-2 rounded-md bg-white/60 border border-white/40 flex items-center gap-3">
                                            <div className="w-20 h-12 overflow-hidden rounded-sm">
                                                <img src={thumb || '/problem.png'} alt={s.originalName} className="w-full h-full object-cover" />
                                            </div>

                                            <div className="flex-1 text-sm">
                                                <div className="font-medium">{s.originalName}</div>
                                                <div className="text-xs text-slate-600">{new Date(s.createdAt).toLocaleString()}</div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button disabled={actioning === s.id || processingAll} onClick={() => doAction(s.id, 'approve')} className="px-2 py-1 bg-emerald-200 rounded-sm text-sm">Schválit</button>
                                                <button disabled={actioning === s.id || processingAll} onClick={() => doAction(s.id, 'reject')} className="px-2 py-1 bg-red-100 rounded-sm text-sm">Odmítnout</button>
                                                {/* quick delete (bin) for suggestions */}
                                                <button title="Rychle odstranit" disabled={actioning === s.id || processingAll} onClick={() => doAction(s.id, 'reject')} className="px-2 py-1 bg-white/80 rounded-sm text-sm">🗑️</button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            <div className="mt-3 border-t pt-3">
                                <div className="text-sm font-medium mb-2">Schválená galerie (rychlé odstranění)</div>
                                <div className="text-xs text-slate-500 mb-2 "> <button onClick={() => setExpanded(!expanded)} className="font-bold cursor-pointer">{expanded ? "Sbalit" : "Rozbalit"}</button></div>
                                <div className={`space-y-2 ${expanded ? 'max-h-96' : 'max-h-24'} overflow-auto transition-all`}>
                                    {gallery.map((g, i) => (
                                        <div key={i} className="flex items-center gap-2 p-2 bg-white/60 rounded-md border">
                                            <div className="w-16 h-10 overflow-hidden rounded-sm">
                                                <img src={g || '/problem.png'} alt={`gal-${i}`} className="w-full h-full object-cover" />
                                            </div>
                                            <div className="flex-1 text-sm text-slate-700">{g}</div>
                                            <div>
                                                <button onClick={() => removeApproved(g)} className="px-2 py-1 bg-red-100 rounded-sm text-sm">🗑️ Odstranit</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </>
            )}
        </div>
    )
}

export default AdminPanel
