import { useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import './GoogleSignInButton.css'

export default function GoogleSignInButton() {
  const { scriptStatus, clientConfigured } = useAuth()
  const buttonRef = useRef(null)

  useEffect(() => {
    if (scriptStatus === 'ready' && buttonRef.current && window.google?.accounts?.id) {
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'filled_black',
        size: 'medium',
        shape: 'pill',
        text: 'signin_with',
      })
    }
  }, [scriptStatus])

  if (!clientConfigured) {
    return (
      <span className="google-signin-placeholder" title="Set VITE_GOOGLE_CLIENT_ID in .env to enable Google sign-in">
        Sign-in not configured
      </span>
    )
  }

  if (scriptStatus === 'error') {
    return <span className="google-signin-placeholder">Sign-in unavailable</span>
  }

  return <div ref={buttonRef} className="google-signin-button" aria-label="Sign in with Google" />
}
