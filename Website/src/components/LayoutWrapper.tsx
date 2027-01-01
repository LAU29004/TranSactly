'use client'
import ThemeButton from './ThemeButton'
import { usePathname } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import {LedgerProvider,LedgerBar} from './Ledger'
import Orbit from './Orbit'
import './studio.css'

export default function LayoutWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  const path = usePathname()
  if (path === '/')
    return (
      <>
        <Navbar />
        {children}
        <Footer />
      </>
    )
  const workspace = path.startsWith('/dashboard')
  const login = path === '/login'
  const budgets = path.startsWith('/budgets')
  const publicPage = !workspace && !login
  return (
    <div
      className="studio"
      data-route={workspace ? 'dashboard' : budgets ? 'budgets' : path.slice(1)}
    >
      {login && <div style={{position:"absolute",right:16,top:16,zIndex:20}}><ThemeButton/></div>}
      {publicPage && <Navbar />}
      <div key={workspace ? '/dashboard' : path} className={publicPage ? 'studio-page' : 'studio-app'}>
        {publicPage && <Orbit />}
        {workspace || budgets ? <LedgerProvider>{budgets && <LedgerBar budgets/>}{children}</LedgerProvider> : children}
      </div>
      {publicPage && <Footer />}
    </div>
  )
}
