import axios from 'axios'
import { API_BASE_URL } from '../../config/config'
import {
  getToken,
  sessionGeneration,
  refreshToken,
  renewAccess,
} from '../auth/authStorage'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,

  timeout: 60000,

  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use(async config => {
  const req = config as typeof config & { accountGeneration?: number }
  const generation = req.accountGeneration ?? sessionGeneration()
  req.accountGeneration = generation
  const token = await getToken()

  if (generation !== sessionGeneration()) throw new Error('Account changed')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})
let pending: { generation: number; promise: Promise<void> } | undefined
apiClient.interceptors.response.use(
  response => {
    if ((response.config as any).accountGeneration !== sessionGeneration())
      throw new Error('Session changed')
    return response
  },
  async error => {
    const req = error.config
    if (
      !req ||
      req.retried ||
      error.response?.status !== 401 ||
      req.url.includes('/auth/') ||
      req.accountGeneration !== sessionGeneration()
    )
      throw error
    req.retried = true
    const generation = sessionGeneration()
    if (req.headers.Authorization === 'Bearer ' + (await getToken())) {
      if (!pending || pending.generation !== generation) {
        const promise = (async () => {
          const refresh_token = await refreshToken()
          if (!refresh_token || generation !== sessionGeneration())
            throw new Error('Sign in again')
          const response = await axios.post(
            API_BASE_URL.replace(/\/$/, '') + '/api/v1/auth/refresh',
            { refresh_token },
            { timeout: 15000 },
          )
          await renewAccess(response.data.access_token, generation)
        })()
        pending = { generation, promise }
      }
      const current = pending
      try {
        await current.promise
      } finally {
        if (pending === current) pending = undefined
      }
    }
    return apiClient.request(req)
  },
)
