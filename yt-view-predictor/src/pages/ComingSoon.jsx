import { Link } from 'react-router-dom'
import './ComingSoon.css'

export default function ComingSoon({ title, blurb }) {
  return (
    <div className="coming-soon page-shell">
      <span className="hero-eyebrow">Coming soon</span>
      <h1>{title}</h1>
      <p>{blurb}</p>
      <Link to="/predict" className="btn btn-primary">
        Try the predictor instead
      </Link>
    </div>
  )
}
