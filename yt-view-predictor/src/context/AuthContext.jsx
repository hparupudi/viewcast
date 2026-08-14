import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const STORAGE_KEY = 'viewcast_user'

function decodeJwt(token) {
  try {
    const payload = token.split('.')[1]
    const json = decodeURIComponent(
      atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    )
    return JSON.parse(json)
  } catch {
    return null
  }
}

/**
 * Wraps the app with Google sign-in state. Requires a Google OAuth client ID
 * in VITE_GOOGLE_CLIENT_ID (see .env.example) — without one, `clientConfigured`
 * is false and the UI shows a "sign-in not configured" placeholder instead of
 * trying to load Google's script.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [scriptStatus, setScriptStatus] = useState(CLIENT_ID ? 'loading' : 'unconfigured')

  const handleCredential = useCallback((response) => {
    const payload = decodeJwt(response.credential)
    if (!payload) return
    const nextUser = {
      name: payload.name,
      email: payload.email,
      picture: payload.picture,
    }
    setUser(nextUser)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser))
    } catch {
      // storage unavailable — user stays signed in for this session only
    }
  }, [])

  useEffect(() => {
    if (!CLIENT_ID) return

    if (window.google?.accounts?.id) {
      window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: handleCredential })
      setScriptStatus('ready')
      return
    }

    const existing = document.getElementById('google-identity-script')
    if (existing) {
      existing.addEventListener('load', () => setScriptStatus('ready'))
      return
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.id = 'google-identity-script'
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: handleCredential })
        setScriptStatus('ready')
      } else {
        setScriptStatus('error')
      }
    }
    script.onerror = () => setScriptStatus('error')
    document.head.appendChild(script)
  }, [handleCredential])

  function signOut() {
    setUser(null)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect()
    }
  }

  return (
    <AuthContext.Provider value={{ user, signOut, scriptStatus, clientConfigured: Boolean(CLIENT_ID) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
