'use client'
import {useEffect, useRef} from 'react'
import QRCode from 'react-qr-code'

const release = process.env.NEXT_PUBLIC_ANDROID_APK_URL
export default function DownloadDialog({onClose}:{onClose:()=>void}) {
  const apk = release?.startsWith("https://") ? release : new URL("/Centfluence-1.1.0.apk",window.location.origin).href
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog = ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return (
    <dialog ref={ref} className="download-dialog" aria-labelledby="download-title" onCancel={onClose}
      onClick={e=>{if(e.target===e.currentTarget) onClose()}}>
      <div>
        <header>
          <h3 id="download-title">Download centfluence</h3>
          <button type="button" className="action" onClick={onClose}>Close</button>
        </header>
        <p>Scan this QR code on your Android phone.</p>
        <QRCode value={apk} size={220} title="Scan QR to download for Android" />
        <a className="action primary" href={apk}>Download Android APK</a>
        <p>Version 1.1 · Demo and Manual modes. No SMS access required.</p>
        <a className="action" href="https://drive.google.com/file/d/1FsbMqtaUgaHRyhQf4GXgGETUT0OEIRNV/view?usp=drive_link" target="_blank" rel="noopener noreferrer">Watch Demo Video</a>
      </div>
    </dialog>
  )
}
