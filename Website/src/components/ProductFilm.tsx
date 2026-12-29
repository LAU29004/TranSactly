'use client'

import { useEffect, useRef } from 'react'
import styles from './styles/ProductFilm.module.css'

export default function ProductFilm({
  children,
}: {
  children: React.ReactNode
}) {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = section.current!
    const viewport = stage.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let release: (() => void) | undefined
    let version = 0
    function reset() {
      version++
      release?.()
      release = undefined
      delete track.dataset.live
    }
    async function prepare() {
      reset()
      if (motion.matches) return
      const current = version
      try {
        const { mount } = await import('./productScene')
        if (version === current) release = mount(track, viewport, reset)
      } catch {
        if (version === current) reset()
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        motion.addEventListener('change', prepare)
        void prepare()
      },
      { rootMargin: '100% 0px' }
    )
    observer.observe(track)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', prepare)
      reset()
    }
  }, [])

  return (
    <section
      ref={section}
      className={styles.track}
      aria-label="Centfluence mobile dashboard preview"
    >
      {children}
      <div ref={stage} className={styles.stage} />
    </section>
  )
}
