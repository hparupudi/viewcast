import { Link } from 'react-router-dom'
import BackgroundIcons from '../components/BackgroundIcons.jsx'
import ViewTicker from '../components/ViewTicker.jsx'
import Reveal from '../components/Reveal.jsx'
import './Home.css'

const INPUT_SIGNALS = [
  {
    id: 'thumbnail',
    label: 'Thumbnail',
    detail: 'Pixel-level read of contrast, faces, and text overlay.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8.5" cy="10" r="1.6" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3 16L8 12L12.5 15L16.5 11L21 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'title',
    label: 'Title',
    detail: 'Phrasing, length, and curiosity gap, scored against 1M+ titles.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M4 6H20M4 12H20M4 18H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'description',
    label: 'Description & tags',
    detail: 'Keyword coverage and topical relevance to your niche.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M6 4H18V16L12 20L6 16V4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M9 9H15M9 12.5H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'channel',
    label: 'Channel metadata',
    detail: 'Subscriber base, upload cadence, and category baseline.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5 20C5.8 16 8.5 14 12 14C15.5 14 18.2 16 19 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
]

export default function Home() {
  return (
    <div className="home">
      <section className="hero">
        <BackgroundIcons />
        <div className="page-shell hero-inner">
          <Reveal as="span" className="hero-eyebrow" delay={0}>
            Trained on 1M+ YouTube videos
          </Reveal>

          <Reveal as="h1" className="hero-headline" delay={100}>
            Know your view count
            <br />
            <span className="gradient-text">before you hit publish.</span>
          </Reveal>

          <Reveal as="p" className="hero-sub" delay={220}>
            Viewcast reads your thumbnail, title, description, hashtags, and channel history the way the algorithm
            does — and returns a view prediction on a log scale, in seconds.
          </Reveal>

          <Reveal className="hero-actions" delay={340}>
            <Link to="/predict" className="btn btn-primary">
              Predict a video
            </Link>
            <a href="#how-it-works" className="btn btn-ghost">
              See how it works
            </a>
          </Reveal>

          <Reveal className="hero-ticker" delay={460}>
            <ViewTicker exponent={5} />
          </Reveal>
        </div>
      </section>

      <section id="how-it-works" className="signals">
        <div className="page-shell">
          <Reveal as="h2" className="signals-heading">
            Four inputs. One number.
          </Reveal>
          <Reveal as="p" className="signals-sub" delay={80}>
            Everything the model weighs comes from what you'd upload anyway.
          </Reveal>

          <div className="signals-grid">
            {INPUT_SIGNALS.map((signal, i) => (
              <Reveal key={signal.id} className="signal-card" delay={i * 90}>
                <span className="signal-index mono">0{i + 1}</span>
                <span className="signal-icon">{signal.icon}</span>
                <h3 className="signal-label">{signal.label}</h3>
                <p className="signal-detail">{signal.detail}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="page-shell">
          <Reveal className="cta-band-inner" variant="pop">
            <div>
              <h2>Stop guessing what'll land.</h2>
              <p>Run your next upload through the model before it goes live.</p>
            </div>
            <Link to="/predict" className="btn btn-primary">
              Get a prediction
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
