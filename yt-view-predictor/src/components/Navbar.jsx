import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import GoogleSignInButton from './GoogleSignInButton.jsx'
import UserMenu from './UserMenu.jsx'
import './Navbar.css'

const links = [
  { to: '/predict', label: 'Predict' },
  { to: '/trends', label: 'Trends' },
  { to: '/history', label: 'History' },
  { to: '/api', label: 'API' },
]

export default function Navbar() {
  const { user } = useAuth()

  return (
    <header className="navbar">
      <div className="navbar-inner page-shell">
        <NavLink to="/" className="navbar-logo">
          <span className="navbar-logo-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M9 7L17 12L9 17V7Z" fill="currentColor" />
            </svg>
          </span>
          Viewcast
        </NavLink>

        <nav className="navbar-links" aria-label="Primary">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => 'navbar-link' + (isActive ? ' navbar-link-active' : '')}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar-right">
          {user ? <UserMenu /> : <GoogleSignInButton />}
          <NavLink to="/predict" className="navbar-cta">
            Try it free
          </NavLink>
        </div>
      </div>
    </header>
  )
}
