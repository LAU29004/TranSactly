'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Brand from './Brand'
import styles from './styles/Navbar.module.css'

const links = [
  ['Features', '/#features'],
  ['Testimonials', '/#testimonials'],
  ['How it works', '/#workflow'],
  ['Contact', '/contact'],
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const path = usePathname()
  const close = () => setOpen(false)
  useEffect(() => {
    const desktop = matchMedia('(min-width: 1000px)')
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])
  return (
    <header
      className={styles.bar}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          close()
          toggle.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close()
      }}
    >
      <Brand onClick={close} />
      <button
        type="button"
        ref={toggle}
        className={'action ' + styles.toggle}
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <nav
        id="site-menu"
        aria-label="Main"
        className={styles.menu}
        data-open={open}
      >
        <div className={styles.links}>
          {links.map(([label, url]) => (
            <Link
              key={url}
              href={url}
              onClick={close}
              aria-current={path === url ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className={styles.actions}>
          <Link href="/login" className="action" onClick={close}>
            Login
          </Link>
          <Link href="/#cta" className="action primary" onClick={close}>
            Download app
          </Link>
        </div>
      </nav>
      {open && (
        <div aria-hidden="true" className={styles.shade} onClick={close} />
      )}
    </header>
  )
}
