import Header from './components/Header'
import './App.css'
import { useEffect, useState } from 'react'
import UploadPhotos from './components/UploadPhotos'

import AdminPanel from './components/AdminPanel'
import PersonCard from './components/PersonCard'
import InfoCard from './components/InfoCard'

const FALLBACK = {
  title: 'A + Z',
  subtitle: 'Vítejte na naší svatební stránce. Těšíme se na oslavu s vámi.',
  sections: [
  ]
}

function App() {
  const [content, setContent] = useState(FALLBACK)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch('/content.json')
      .then((r) => {
        if (!r.ok) throw new Error('network')
        return r.json()
      })
      .then((data) => {
        if (!cancelled && data) setContent((prev) => ({ ...prev, ...data }))
      })
      .catch(() => {
        // fallback already set
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [])

  // listen to gallery-updated events to refetch content.json (so approvals appear)
  useEffect(() => {
    const onUpdated = (e) => {
      // If an approved path was provided via detail, append it immediately
      try {
        const added = e && e.detail && e.detail.added
        if (added) {
          setContent((c) => ({ ...c, gallery: (c.gallery || []).concat([added]) }))
          return
        }
      } catch (err) { void err }
      fetch('/content.json').then(r => r.ok ? r.json() : null).then(d => { if (d) setContent((prev) => ({ ...prev, ...d })) }).catch(() => { })
    }
    window.addEventListener('gallery-updated', onUpdated)
    return () => window.removeEventListener('gallery-updated', onUpdated)
  }, [])

  // merge any client-side uploaded images stored in localStorage
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('userPhotos') || '[]')
    if (stored && stored.length) {
      setContent((c) => ({ ...c, gallery: (c.gallery || []).concat(stored) }))
    }
  }, [])

  const [preview, setPreview] = useState(null)
  const [previewIndex, setPreviewIndex] = useState(-1)

  const isDataUrl = (s) => typeof s === 'string' && s.startsWith('data:')

  // close preview on Escape and support left/right navigation
  useEffect(() => {
    if (!preview) return
    const onKey = (e) => {
      if (e.key === 'Escape') { setPreview(null); setPreviewIndex(-1) }
      if (e.key === 'ArrowLeft') setPreviewIndex((i) => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setPreviewIndex((i) => i + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  // update preview image when previewIndex changes
  useEffect(() => {
    if (previewIndex === -1) return
    const g = content.gallery || []
    if (previewIndex < 0 || previewIndex >= g.length) {
      setPreview(null)
      setPreviewIndex(-1)
      return
    }
    const item = g[previewIndex]
    let main = null
    if (!item) { setPreview(null); return }
    if (typeof item === 'string') main = item
    else if (item && item.files) main = item.files.mainWebp || item.files.main
    setPreview(main)
  }, [previewIndex, content.gallery])

  return (
    <>
      <Header />

      <AdminPanel />

      <main className="pt-28">
        <section id="home" className="section w-full">
          <div className="content-wrap">
            <div className=" relative flex flex-col items-center justify-center h-80 md:h-96">

              {/* Sheen overlay */}
              <div className="sheen absolute inset-0" aria-hidden="true"></div>

              {/* Centered title */}
              <h1 className="text-stone-900 mb-2 text-8xl z-10  text-center font-qwigley ">{content.title}</h1>

              {/* Bottom left: date */}
              <p className="section-subtitle text-6xl font-qwigley ">{content.subtitle}</p>

              {/* {/* Bottom right: place with icon 
              <div className="absolute bottom-4 right-4 z-10">
                <InfoCard className="" classIcon="" classText="text-6xl font-qwigley " text1="Ranch Tyra" icon="icons/map_point.svg" size="10" />
              </div> */}
            </div>
          </div>
        </section>


        {loading && (
          <section className="section w-full">
            <div className="content-wrap">
              <div className="content-card">
                <p className="section-sub">Načítání obsahu…</p>
              </div>
            </div>
          </section>
        )}

        {content.sections.map((s) => (
          <section id={s.id} key={s.id} className="section">
            <div className="content-wrap">
              <div className="content-card">
                <div className="sheen" aria-hidden></div>
                <h2 className="text-stone-900 mb-2 text-2xl">{s.title}</h2>
                <p className="section-sub">{s.body}</p>
                {s.id === 'place_date' && (
                  <div className="mt-4">
                    <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: 12 }}>
                      <iframe
                        title="place-map"
                        src={`https://www.google.com/maps?q=${encodeURIComponent('49.6187219N, 18.6422844E')}&output=embed`}
                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                        loading="lazy"
                      />
                    </div>
                    <div className="text-xs text-slate-500 mt-2">Klikněte do mapy pro navigaci a trasy.</div>
                  </div>
                )}

                {s.id === 'dress_code' && (
                  <div className="mt-4">
                    <div className="sheen" aria-hidden></div>
                    <div className="mt-6 flex justify-center gap-8">
                      <div className="w-24 h-24 rounded-full bg-skyblue shadow-md"></div>
                      <div className="w-24 h-24 rounded-full bg-sagegreen shadow-md"></div>
                      <div className="w-24 h-24 rounded-full bg-peach shadow-md"></div>
                    </div>
                  </div>
                )}

                {s.id === 'people' && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    <PersonCard name="Eva" role="Profi organizátorka" img="/people/eva.jpg" />
                    <PersonCard name="Maty" role="Svědek nevěsty" img="/people/maty.jpg" />
                    <PersonCard name="Honza" role="Svědek ženicha" img="/people/jackie.jpg" />
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}


        {/* INFO section rendered as a list */}
        <section id="info" className="section">
          <div className="content-wrap">
            <div className="content-card">
              <div className="sheen" aria-hidden></div>
              <h2 className="text-stone-900 mb-2 text-2xl">Informace a odpovědi na otázky</h2>
              <div className="mt-4 space-y-3">
                {(content.info || []).map((item, idx) => (
                  <div key={idx} className="rounded-md p-3 bg-white/30 border border-white/40">
                    <div className="font-semibold ">{item.q}</div>
                    <p className="mt-2 text-sm text-slate-700">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Program section rendered as a list of info cards */}
        <section id="program" className="section">
          <div className="content-wrap">
            <div className="content-card">
              <div className="sheen" aria-hidden></div>
              <h2 className="text-stone-900 mb-2 text-2xl">Program</h2>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(content.program || []).map((item, idx) => (
                  <InfoCard
                    key={idx}
                    text1={item.title}
                    text2={item.detail}
                    icon={item.icon}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>



        {/* QR code section allowing for quick donation */}
        <section id="qr" className="section">
          <div className="content-wrap">
            <div className="content-card">
              <div className="sheen" aria-hidden></div>
              <h2 className="text-stone-900 mb-2 text-2xl">Pokud stejně jako my nenosíte hotovost a chcete nám příspět.</h2>

              <div className="mt-4 flex justify-center">
                <img
                  src="/qr.png"
                  alt="QR kód pro platbu"
                  className="w-60 object-contain transition-transform transform hover:scale-105"
                  onError={(e) => {
                    e.currentTarget.src = '/error.svg'
                  }}
                />
              </div>
            </div>
          </div>
        </section>


        {/* Gallery section (reads from content.json "gallery" array + local uploads) */}
        <section id="gallery" className="section">
          <div className="content-wrap">
            <div className="content-card">
              <div className="sheen" aria-hidden></div>
              <h2 className="text-stone-900 mb-2 text-2xl">Galerie</h2>
              <p className="section-sub">{content.gallery && content.gallery.length ? '' : 'Žádné fotky.. zatím.'}</p>

              <div>
                <UploadPhotos onAdd={(added) => setContent((c) => ({ ...c, gallery: (c.gallery || []).concat(added) }))} />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {(content.gallery || []).map((item, idx) => {
                    let thumb = null
                    let main = null
                    let pending = false

                    if (!item) return null
                    if (typeof item === 'string') {
                      main = item
                      thumb = item
                      pending = isDataUrl(item)
                    } else if (item && item.files) {
                      thumb = item.files.thumbWebp || item.files.thumb || item.files.mainWebp || item.files.main
                      main = item.files.mainWebp || item.files.main
                    }

                    return (
                      <div key={idx} className="relative overflow-hidden rounded-md shadow-md bg-slate-50">
                        {pending && (
                          <div className="absolute top-2 left-2 z-40 bg-yellow-200 text-xs px-2 py-1 rounded-full">Pending</div>
                        )}
                        <button onClick={() => { setPreview(main || thumb); setPreviewIndex(idx) }} className="block w-full h-48 overflow-hidden">
                          <img src={thumb} alt={`photo-${idx}`} className="w-full h-full object-cover transition-transform transform hover:scale-105" onError={(e) => { e.currentTarget.src = '/problem.png' }} />
                        </button>
                      </div>
                    )
                  })}
                </div>


              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Fixed preview overlay rendered at top-level so it's never clipped by section/card */}
      {preview && (
        <div className="fixed inset-0" style={{ zIndex: 200000 }}>
          <div className="absolute inset-0 bg-black/60" onClick={() => { setPreview(null); setPreviewIndex(-1) }} />

          <button
            type="button"
            aria-label="Zavřít náhled"
            onClick={(e) => { e.stopPropagation(); setPreview(null); setPreviewIndex(-1) }}
            onMouseDown={(e) => { e.stopPropagation(); setPreview(null); setPreviewIndex(-1) }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPreview(null); setPreviewIndex(-1) } }}
            className="absolute top-6 right-6 bg-white/90 rounded-full p-2 shadow"
            style={{ zIndex: 200010, pointerEvents: 'auto' }}
          >✕</button>

          <div className="relative z-10 flex items-center justify-center min-h-screen p-6">
            <div className="relative pointer-events-auto max-w-[92vw] max-h-[92vh] lightbox-animate">
              <div onClick={(e) => e.stopPropagation()} className="rounded-md overflow-hidden bg-white lightbox-frame">
                <img src={preview} alt="preview" className="block border-radius rounded-md shadow-2xl bg-white" style={{ maxWidth: '88vw', maxHeight: '88vh', objectFit: 'contain' }} />
              </div>
            </div>
          </div>
          <button aria-label="Previous" onClick={(e) => { e.stopPropagation(); setPreviewIndex((i) => Math.max(0, i - 1)) }} className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-2" style={{ zIndex: 200010 }}>◀</button>
          <button aria-label="Next" onClick={(e) => { e.stopPropagation(); setPreviewIndex((i) => i + 1) }} className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-2" style={{ zIndex: 200010 }}>▶</button>
        </div>
      )}
    </>
  )
}

export default App
