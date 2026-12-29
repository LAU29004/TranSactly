import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="contact-panel">
      <strong>404</strong>
      <h1>
        Page not <span>found</span>
      </h1>
      <p>
        The page you are looking for does not exist or has been moved. Let us
        get you back on track.
      </p>
      <div className="recovery">
        <Link href="/" className="gold-action">
          Back to Home
        </Link>
        <Link href="https://mail.google.com/mail/?view=cm&fs=1&to=laukikwaikar@example.com">
          Contact on Email
        </Link>
      </div>
    </main>
  )
}
