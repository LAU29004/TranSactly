'use client'
import {useSyncExternalStore} from 'react'

function subscribe(update:()=>void) {
  function sync(event:StorageEvent) {
    if (event.key && event.key !== 'centfluence-theme') return
    document.documentElement.dataset.theme = event.newValue === 'dark' ? 'dark' : 'light'
    update()
  }
  window.addEventListener('storage',sync)
  window.addEventListener('themechange',update)
  return () => {
    window.removeEventListener('storage',sync)
    window.removeEventListener('themechange',update)
  }
}
export function useSiteTheme() {
  return useSyncExternalStore(subscribe,()=>document.documentElement.dataset.theme==='dark'?'dark':'light',()=> 'light' as const)
}
export default function ThemeButton(){
  const dark = useSiteTheme()==='dark'
  return <button className="theme-switch" aria-label="Dark mode" aria-pressed={dark} onClick={()=>{
    const next=dark?'light':'dark'
    document.documentElement.dataset.theme=next
    try {localStorage.setItem('centfluence-theme',next)} catch {}
    window.dispatchEvent(new Event('themechange'))
  }}><span className="theme-track" aria-hidden="true"/>Dark mode</button>
}
