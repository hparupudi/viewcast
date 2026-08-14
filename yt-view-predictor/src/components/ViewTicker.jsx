import { useEffect, useRef, useState } from 'react'
import { logRangeFromExponent } from '../utils/logRange.js'
import './ViewTicker.css'

// The hero's signature element: a counter that climbs like a live YouTube
// view count, then settles into the full range the model actually predicts —
// a small enactment of the product's job (turning an unpublished video into
// a bracketed view estimate, not a falsely-precise single number).
export default function ViewTicker({ exponent = 5, duration = 2200 }) {
  const [value, setValue] = useState(0)
  const [settled, setSettled] = useState(false)
  const rafRef = useRef(null)
  const range = logRangeFromExponent(exponent)

  useEffect(() => {
    const start = performance.now()
    setSettled(false)

    function tick(now) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(eased * range.upper))
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        setSettled(true)
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.upper, duration])

  return (
    <div className="view-ticker">
      <span className="view-ticker-number mono gradient-text">
        {settled ? range.rangeText : value.toLocaleString('en-US')}
      </span>
      <span className="view-ticker-label">predicted views</span>
    </div>
  )
}
