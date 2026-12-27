import axios from 'axios'
import { auth } from './firebase'

// API client for frontend -> backend
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
})

// Automatically attach the current Firebase ID token to every backend request
api.interceptors.request.use(
  async (config) => {
    try {
      const currentUser = auth?.currentUser
      if (currentUser) {
        const idToken = await currentUser.getIdToken()
        config.headers = config.headers || {}
        config.headers.Authorization = `Bearer ${idToken}`
      } else {
        const fallbackToken = localStorage.getItem('docease_token')
        if (fallbackToken && !config.headers?.Authorization) {
          config.headers = config.headers || {}
          config.headers.Authorization = `Bearer ${fallbackToken}`
        }
      }
    } catch (err) {
      console.warn('[API] Could not attach auth token:', err.message)
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      error.message = 'Request timeout. Please make sure the backend server is running on port 5000.'
    } else if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      error.message = 'Cannot connect to server. Please make sure the backend is running on http://localhost:5000'
    } else if (error.response) {
      console.error('Server error:', error.response.status, error.response.data)
    }
    return Promise.reject(error)
  }
)

export const setAuthToken = (token) => {
  if (token) api.defaults.headers.common['Authorization'] = `Bearer ${token}`
  else delete api.defaults.headers.common['Authorization']
}

export default api
