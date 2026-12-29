import Image from 'next/image'
import Link from 'next/link'
import styles from './styles/Navbar.module.css'

export default function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      className={styles.brand}
      onClick={onClick}
      aria-label="Centfluence home"
    >
      <Image src="/screenLogo.png" alt="" width={34} height={34} />
      <span>
        cent<span>fluence</span>
      </span>
    </Link>
  )
}
