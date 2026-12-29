'use client'
import { useState } from 'react'
import Link from 'next/link'
import Brand from './Brand'
import DownloadDialog from './DownloadDialog'
import styles from './styles/Footer.module.css'

const columns = {
  Product: [
    ['Features', '/#features'],
    ['App preview', '/#showcase'],
    ['How it works', '/#workflow'],
  ],
  Centfluence: [
    ['Testimonials', '/#testimonials'],
    ['Contact us', '/contact'],
    ['Login', '/login'],
  ],
}

export default function Footer() {
  const [download, setDownload] = useState(false)
  return (
    <footer className={styles.footer}>
      <svg
        className={styles.lines}
        viewBox="0 0 700 320"
        fill="none"
        aria-hidden="true"
      >
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${240 + i * 5} C280 ${350 - i * 10} 420 ${
              -60 + i * 12
            } 720 ${90 + i * 4}`}
          />
        ))}
      </svg>
      <div className={styles.grid}>
        <div className={styles.intro}>
          <Brand />
          <p>
            Download our finance app and track your finances effortlessly.
            Smart, secure, and beautifully designed.
          </p>
          <button className="action" onClick={() => setDownload(true)}>
            Show download QR code
          </button>
        </div>
        {Object.entries(columns).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <div className={styles.base}>
        <span>&copy; {new Date().getFullYear()} Centfluence</span>
        <a href="#">Back to top</a>
      </div>
      {download && <DownloadDialog onClose={() => setDownload(false)} />}
    </footer>
  )
}
