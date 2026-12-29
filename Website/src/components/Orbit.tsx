'use client'
import { useEffect, useRef } from 'react'

// All movement follows input. An idle screen never needs a render loop.
export default function Orbit({ pose = 0 }: { pose?: number }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = host.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let stop: (() => void) | undefined
    let version = 0
    function reset() {
      version++
      stop?.()
      stop = undefined
    }
    async function update() {
      reset()
      if (reduced.matches || !node.clientWidth) return
      const id = version
      try {
        const { mountOrbit } = await import('./orbitScene')
        if (id === version) stop = mountOrbit(node, reset)
      } catch {
        if (id === version) reset()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect()
        reduced.addEventListener('change', update)
        void update()
      }
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      reduced.removeEventListener('change', update)
      reset()
    }
  }, [])
  return (
    <div aria-hidden="true" ref={host} data-pose={pose} className="orbit" />
  )
}
