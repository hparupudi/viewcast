import { useState } from 'react'
import './ChannelCard.css'

const CATEGORY_OPTIONS = [
  'Gaming', 'Tech Reviews', 'Education', 'Vlogs', 'Music', 'Finance', 'Cooking',
  'Entertainment', 'Comedy', 'Sports', 'Travel', 'Autos', 'Lifestyle',
  'News & Politics', 'Film & Animation', 'Society', 'Unknown', 'Other',
]

function formatCompact(n) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export default function ChannelCard({ channel, onSave }) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(channel)

  function startEdit() {
    setDraft(channel)
    setIsEditing(true)
  }

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }))
  }

  function handleSave() {
    onSave({
      ...draft,
      subscriberCount: Number(draft.subscriberCount) || 0,
      videoCount: Number(draft.videoCount) || 0,
      totalViewCount: Number(draft.totalViewCount) || 0,
    })
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="channel-card channel-card-editing">
        <div className="channel-edit-grid">
          <label className="field">
            <span>Channel name</span>
            <input value={draft.name} onChange={(e) => updateField('name', e.target.value)} />
          </label>
          <label className="field">
            <span>Subscriber count</span>
            <input
              type="number"
              min="0"
              value={draft.subscriberCount}
              onChange={(e) => updateField('subscriberCount', e.target.value)}
            />
          </label>
          <label className="field">
            <span>Total view count</span>
            <input
              type="number"
              min="0"
              value={draft.totalViewCount}
              onChange={(e) => updateField('totalViewCount', e.target.value)}
            />
          </label>
          <label className="field">
            <span>Video count</span>
            <input
              type="number"
              min="0"
              value={draft.videoCount}
              onChange={(e) => updateField('videoCount', e.target.value)}
            />
          </label>
          <label className="field">
            <span>Location</span>
            <input value={draft.location} onChange={(e) => updateField('location', e.target.value)} />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={draft.category} onChange={(e) => updateField('category', e.target.value)}>
              {(CATEGORY_OPTIONS.includes(draft.category)
                ? CATEGORY_OPTIONS
                : [draft.category, ...CATEGORY_OPTIONS]
              ).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
          <label className="field field-wide">
            <span>Description</span>
            <textarea rows={3} value={draft.description} onChange={(e) => updateField('description', e.target.value)} />
          </label>
        </div>

        <div className="channel-edit-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setIsEditing(false)} type="button">
            Cancel
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSave} type="button">
            Save changes
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="channel-card">
      {channel.avatarUrl ? (
        <img className="channel-avatar channel-avatar-img" src={channel.avatarUrl} alt="" width="56" height="56" />
      ) : (
        <div className="channel-avatar" aria-hidden="true">
          {channel.avatarInitial}
        </div>
      )}

      <div className="channel-details">
        <div className="channel-title-row">
          <h3>{channel.name}</h3>
          <button className="edit-btn" onClick={startEdit} type="button" aria-label="Edit channel details">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 20L4.7 16.6L15.6 5.7C16.2 5.1 17.1 5.1 17.7 5.7L18.3 6.3C18.9 6.9 18.9 7.8 18.3 8.4L7.4 19.3L4 20Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            Edit
          </button>
        </div>

        <div className="channel-stats">
          <span>
            <strong className="mono">{formatCompact(channel.subscriberCount)}</strong> subscribers
          </span>
          <span className="dot">·</span>
          <span>
            <strong className="mono">{formatCompact(channel.videoCount)}</strong> videos
          </span>
          <span className="dot">·</span>
          <span>
            <strong className="mono">{formatCompact(channel.totalViewCount)}</strong> total views
          </span>
        </div>

        <div className="channel-tags">
          <span className="tag">{channel.category}</span>
          <span className="tag tag-muted">{channel.location}</span>
        </div>

        <p className="channel-description">{channel.description}</p>
      </div>
    </div>
  )
}
