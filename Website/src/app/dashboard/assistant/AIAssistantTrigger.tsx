'use client'
import { useRouter } from 'next/navigation'

interface Props {
  prompt?: string
}

export default function AIAssistantTrigger({
  prompt,
}: Props) {

  const router = useRouter()

  const handleClick = () => {

    if (prompt) {

      router.push(
        `/dashboard/assistant?prompt=${encodeURIComponent(prompt)}`
      )

      return
    }

    router.push('/dashboard/assistant')
  }

  return (
    <button
      onClick={handleClick}
      className="action"
    >
      AI Assistant
    </button>
  )
}
