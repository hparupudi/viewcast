import { useEffect, useRef, useState } from 'react'
import './Reveal.css'

/**
 * Wraps children in a fade + slide-up (or "pop") entrance transition that
 * fires once the element scrolls into view. Elements already in the
 * viewport on load (like the hero) reveal almost immediately, which — when
 * given staggered `delay`s — reads as an intro sequence rather than a
 * scroll effect.
 */
export default function Reveal({ children, as: Tag = 'div', delay = 0, variant = 'default', className = '', once = true }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          if (once) observer.unobserve(node)
        } else if (!once) {
          setVisible(false)
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [once])

  const variantClass = variant === 'pop' ? 'reveal-pop' : 'reveal'

  return (
    <Tag
      ref={ref}
      className={`${variantClass} ${visible ? 'reveal-visible' : ''} ${className}`.trim()}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  )
}
