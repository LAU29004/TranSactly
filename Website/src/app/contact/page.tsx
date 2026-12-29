import Link from 'next/link'
import Image from 'next/image'

export default function ContactPage() {
  return (
    <main className="contact-panel">
      <Image
        src="/screenLogo.png"
        alt="Centfluence Logo"
        width={52}
        height={52}
      />
      <h1>Contact Me</h1>
      <p>
        Have a question, feature request, or just want to chat? Reach out via
        email and we will get back to you.
      </p>
      <Link
        href="https://mail.google.com/mail/?view=cm&fs=1&to=laukikwaikar@gmail.com"
        target="_blank"
        rel="noopener noreferrer"
        className="gold-action"
      >
        Contact on Gmail
      </Link>
    </main>
  )
}
