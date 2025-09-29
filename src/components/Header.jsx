import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Logo from './Logo'

const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef(null)

  const navItems = [
    { id: 'home', label: 'Home' },
    { id: 'place_date', label: 'Kdy & Kde' },
    { id: 'dress_code', label: 'Dress Code' },
    { id: 'people', label: 'Důležití lidé' },
    { id: 'info', label: 'Info' },
    { id: 'program', label: 'Program' },
    { id: 'gallery', label: 'Galerie' }
  ]

  // tiny, smooth animation (same easing as before)
  const smoothScrollTo = (targetY, duration = 900) => {
    if (smoothScrollTo._raf) cancelAnimationFrame(smoothScrollTo._raf)
    const startY = window.pageYOffset || document.documentElement.scrollTop || 0
    const diff = targetY - startY
    let startTime = null
    const easeInOutCubic = (t) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp
      const elapsed = timestamp - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = easeInOutCubic(progress)
      window.scrollTo(0, Math.round(startY + diff * eased))
      if (elapsed < duration) {
        smoothScrollTo._raf = window.requestAnimationFrame(step)
      } else {
        smoothScrollTo._raf = null
      }
    }

    smoothScrollTo._raf = window.requestAnimationFrame(step)
  }

  // compute absolute top (walk offsetParent chain) — more robust than single offsetTop
  const computeAbsoluteTop = (el) => {
    let top = 0
    let node = el
    while (node) {
      top += node.offsetTop || 0
      node = node.offsetParent
    }
    return top
  }

  const scrollTo = (id) => {
    const el = document.getElementById(id)
    if (!el) return

    // measure header BEFORE we close the menu (closing might change header height)
    const headerEl = headerRef.current
    const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0

    // absolute target position
    const targetTop = computeAbsoluteTop(el)

    // read safe-area (you'll add this CSS var) — fallback to 0
    let safeTop = 0
    try {
      const s =
        getComputedStyle(document.documentElement).getPropertyValue('--safe-top') ||
        getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top') ||
        ''
      safeTop = parseFloat(s) || 0
    } catch (err) {
      safeTop = 0
    }

    // little extra padding so section title isn't glued to header
    const EXTRA = 12
    const finalTop = Math.max(0, targetTop - headerHeight - safeTop - EXTRA)

    // close the menu (we already measured headerHeight)
    setMenuOpen(false)

    const start = () => smoothScrollTo(finalTop, 900)

    // visualViewport exists on iOS; waiting a few ms helps avoid the address-bar race
    if (typeof window !== 'undefined' && window.visualViewport) {
      setTimeout(start, 45)
    } else {
      start()
    }

    // debug helper — uncomment while testing if you need logs:
    // console.log({ id, targetTop, headerHeight, safeTop, finalTop, visualViewportOffset: window.visualViewport?.offsetTop })
  }

  return (
    <div className="fixed top-4 left-0 right-0 z-50 flex justify-center pointer-events-none">
      <header
        ref={headerRef}
        className="pointer-events-auto w-full max-w-7xl mx-4 rounded-3xl glass-strong transition-all relative overflow-hidden"
      >
        <div className="sheen" aria-hidden></div>
        <div className="px-6 py-5 flex items-center justify-between gap-6">
          <Logo />

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-4 justify-end">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                aria-label={`Přejít na ${item.label}`}
                className="text-base md:text-lg font-semibold text-slate-800 py-3 px-6 rounded-full transition transform hover:scale-102 focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-pink-200/40"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(223,244,255,0.12) 0%, rgba(255,240,246,0.10) 100%)',
                  boxShadow: '0 6px 18px rgba(15,23,42,0.04)'
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Hamburger (only mobile) */}
          <button
            className="md:hidden relative z-50 w-10 h-10 flex flex-col justify-center items-center"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            <motion.span
              animate={menuOpen ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
              className="block w-6 h-0.5 bg-slate-800 rounded"
            />
            <motion.span
              animate={menuOpen ? { opacity: 0 } : { opacity: 1 }}
              className="block w-6 h-0.5 bg-slate-800 rounded my-1"
            />
            <motion.span
              animate={menuOpen ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
              className="block w-6 h-0.5 bg-slate-800 rounded"
            />
          </button>
        </div>

        {/* Mobile dropdown */}
        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="md:hidden flex flex-col items-center gap-4 pb-6"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => scrollTo(item.id)}
                  className="text-lg font-semibold text-slate-800 py-3 px-6 rounded-full transition hover:bg-slate-100"
                >
                  {item.label}
                </button>
              ))}
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
    </div>
  )
}

export default Header
