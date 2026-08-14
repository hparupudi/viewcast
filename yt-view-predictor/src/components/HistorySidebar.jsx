import { useState } from 'react'
import { logRangeFromExponent } from '../utils/logRange.js'
import './HistorySidebar.css'

function timeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export default function HistorySidebar({ history, onSelect, activeId }) {
  const [isOpen, setIsOpen] = useState(true)

  return (
    <aside className={'history-sidebar' + (isOpen ? '' : ' history-sidebar-collapsed')}>
      <button className="history-toggle" onClick={() => setIsOpen((v) => !v)} type="button" aria-expanded={isOpen}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ transform: isOpen ? 'rotate(0deg)' : 'rotate(180deg)' }}>
          <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {isOpen && <span>History</span>}
      </button>

      {isOpen && (
        <div className="history-body">
          {history.length === 0 ? (
            <p className="history-empty">Your past predictions will show up here once you run one.</p>
          ) : (
            <ul className="history-list">
              {history.map((item) => {
                const range = logRangeFromExponent(item.exponent)
                return (
                  <li key={item.id}>
                    <button
                      className={'history-item' + (item.id === activeId ? ' history-item-active' : '')}
                      onClick={() => onSelect(item)}
                      type="button"
                    >
                      <span className="history-item-title">{item.title}</span>
                      <span className="history-item-meta">
                        <span className="mono">{range.label} · {range.compactRangeText}</span>
                        <span className="dot">·</span>
                        <span>{timeAgo(item.timestamp)}</span>
                      </span>
                      <span className="history-item-channel">{item.channelName}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
