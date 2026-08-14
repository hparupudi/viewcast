import './BackgroundIcons.css'

// Minimal line-art icons relevant to the product's world: play, view/eye,
// upward trend, thumbs up, and a chat bubble. Rendered faint and floating
// behind the hero copy so they read as atmosphere, not clutter.
const ICONS = [
  {
    id: 'play',
    style: { top: '14%', left: '8%', fontSize: '38px', animationDelay: '0s', animationDuration: '9s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeWidth="1.4" />
        <path d="M10 8.5L16 12L10 15.5V8.5Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'eye',
    style: { top: '62%', left: '5%', fontSize: '30px', animationDelay: '1.2s', animationDuration: '10s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <path d="M2 12C4.5 7 8 4.5 12 4.5C16 4.5 19.5 7 22 12C19.5 17 16 19.5 12 19.5C8 19.5 4.5 17 2 12Z" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: 'trend',
    style: { top: '20%', right: '7%', fontSize: '40px', animationDelay: '0.6s', animationDuration: '8s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <path d="M3 17L9.5 10.5L14 15L21 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 7H21V13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'thumb',
    style: { top: '68%', right: '10%', fontSize: '30px', animationDelay: '2s', animationDuration: '11s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <path
          d="M7 20H4.5C3.67 20 3 19.33 3 18.5V12.5C3 11.67 3.67 11 4.5 11H7M7 20V11M7 20H16.4C17.4 20 18.24 19.24 18.38 18.25L19.3 12.25C19.48 11.03 18.53 10 17.32 10H13.5L14 5.5C14.1 4.6 13.4 3.8 12.5 3.8C12.06 3.8 11.65 4.03 11.42 4.41L7 11"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'spark',
    style: { top: '40%', left: '20%', fontSize: '20px', animationDelay: '0.9s', animationDuration: '7s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <path d="M12 3L13.8 9.6L20 12L13.8 14.4L12 21L10.2 14.4L4 12L10.2 9.6L12 3Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'spark2',
    style: { top: '78%', left: '30%', fontSize: '16px', animationDelay: '2.6s', animationDuration: '8.5s' },
    svg: (
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none">
        <path d="M12 3L13.8 9.6L20 12L13.8 14.4L12 21L10.2 14.4L4 12L10.2 9.6L12 3Z" fill="currentColor" />
      </svg>
    ),
  },
]

export default function BackgroundIcons() {
  return (
    <div className="bg-icons" aria-hidden="true">
      {ICONS.map((icon) => (
        <span key={icon.id} className="bg-icon" style={icon.style}>
          {icon.svg}
        </span>
      ))}
    </div>
  )
}
