'use client'
import ThemeButton, {useSiteTheme} from './ThemeButton'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import PillNav from './PillNav'
import styles from './styles/Navbar.module.css'

const items = [
  { label: 'Home', href: '/' },
  { label: 'Features', href: '/#features' },
  { label: 'Testimonials', href: '/#testimonials' },
  { label: 'How it works', href: '/#workflow' },
  { label: 'Contact', href: '/contact' },
  { label: 'Login', href: '/login' },
  { label: 'Download app', href: '/#cta' },
]

export default function Navbar() {
  const theme = useSiteTheme()
  const path = usePathname()
  const [section, setSection] = useState('/')
  useEffect(() => {
    if (path !== '/') return
    const sections = items.flatMap(({ href }) => {
      const node = href.startsWith('/#') && document.getElementById(href.slice(2))
      return node ? [{ node, href }] : []
    })
    let frame = 0
    const update = () => {
      frame = 0
      let current = '/'
      for (const { node, href } of sections) {
        if (node.getBoundingClientRect().top <= window.innerHeight * 0.38) current = href
      }
      setSection(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [path])

  const active = path === '/' ? section : items.find(item => item.href === '/#' + path.slice(1))?.href ?? path
  return (
    <header className={styles.bar}>
      <div style={{minWidth:0,display:"flex",justifyContent:"center",flex:"1 1 0",maxWidth:1020}}><PillNav logo="/screenLogo.png" logoAlt="Centfluence home" logoHref="/"
        items={items} activeHref={active} theme={theme} size="lg"
        layout="split" hoverEffect="fill" indicator="dot" /></div><ThemeButton/>
    </header>
  )
}
