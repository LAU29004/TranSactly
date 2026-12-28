// A document may serve one signed-in account. Login and logout replace it.
const initialOwner = typeof window === 'undefined' ? null : localStorage.getItem('user_id')
const listeners = new Set<() => void>()
let ended = false

export function onSessionEnd(clear: () => void) {
  listeners.add(clear)
}

function invalidate() {
  ended = true
  listeners.forEach(clear => clear())
}

export function accountId(): string {
  const id = localStorage.getItem('user_id')
  if (ended || !id || id !== initialOwner || !/^[1-9]\d*$/.test(id) ||
      !localStorage.getItem('auth_token')) throw new Error('Session changed')
  return id
}

if (typeof window !== 'undefined') {
  const reset = () => {
    invalidate()
    document.documentElement.style.visibility = 'hidden'
    window.location.replace('/login')
  }
  window.addEventListener('storage', event => {
    if (!event.key || event.key === 'user_id' || event.key === 'refresh_token' ||
        (event.key === 'auth_token' && !event.newValue)) reset()
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) reset()
  })
}

export const auth = {
  logout() {
    invalidate()
    localStorage.removeItem('auth_token')
    localStorage.removeItem('refresh_token')

    localStorage.removeItem('user_id')
    localStorage.removeItem('user_name')
    localStorage.removeItem('user_email')
  },

  isAuthenticated() {
    return !!localStorage.getItem(
      'auth_token'
    )
  },
}