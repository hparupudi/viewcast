import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import './UserMenu.css'

export default function UserMenu() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (!user) return null

  return (
    <div className="user-menu" ref={menuRef}>
      <button className="user-menu-trigger" onClick={() => setOpen((v) => !v)} type="button" aria-expanded={open}>
        <img src={user.picture} alt="" className="user-avatar" referrerPolicy="no-referrer" />
        <span className="user-name">{user.name?.split(' ')[0] || 'Account'}</span>
      </button>

      {open && (
        <div className="user-menu-dropdown">
          <div className="user-menu-header">
            <img src={user.picture} alt="" className="user-avatar user-avatar-lg" referrerPolicy="no-referrer" />
            <div>
              <span className="user-menu-name">{user.name}</span>
              <span className="user-menu-email">{user.email}</span>
            </div>
          </div>
          <button
            type="button"
            className="user-menu-signout"
            onClick={() => {
              signOut()
              setOpen(false)
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
