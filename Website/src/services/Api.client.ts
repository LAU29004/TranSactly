import axios from 'axios'
import { accountId, auth } from '@/utils/auth'

export function apiRoot() {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL
  if (!raw) throw new Error('API URL is required')
  const url = new URL(raw)
  const local = process.env.NODE_ENV === 'development' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.protocol === 'http:'
  if ((!local && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid API transport')
  }
  const base = url.href.replace(/\/+$/, '')
  return base.endsWith('/api/v1') ? base : base + '/api/v1'
}

const api = axios.create({ timeout: 60000 })
api.interceptors.request.use(config => {
  accountId()
  config.baseURL = apiRoot()
  config.allowAbsoluteUrls = false
  config.headers.Authorization = 'Bearer ' + localStorage.getItem('auth_token')
  return config
})

api.interceptors.response.use(response => {
  accountId()
  return response
}, async error => {
  const request = error.config
  if (error.response?.status !== 401 || !request || request._retry) throw error
  request._retry = true
  const owner = accountId()
  const refresh = localStorage.getItem('refresh_token')
  try {
    if (!refresh) throw new Error('Missing session')
    // Separate transport prevents recursive interception of refresh failures.
    const { data } = await axios.post(apiRoot() + '/auth/refresh',
      { refresh_token: refresh }, { timeout: 15000 })
    if (accountId() !== owner || refresh !== localStorage.getItem('refresh_token') ||
        !data.access_token) throw new Error('Session changed')
    localStorage.setItem('auth_token', data.access_token)
  } catch (failure) {
    if (owner === localStorage.getItem('user_id') && refresh === localStorage.getItem('refresh_token')) {
      auth.logout()
      window.location.replace('/login')
    }
    throw failure
  }
  return api(request)
})

export default api
