// ---------------------------------------------------------------
// Talks to the FastAPI backend in ../backend.
// Every number shown in the UI comes from the models on that server.
// ---------------------------------------------------------------

const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

/**
 * Errors carry the backend's `code` so the UI can pick copy per failure mode
 * instead of showing one catch-all message.
 */
export class ApiError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

const MESSAGES = {
  channel_not_found: 'No channel found with that name. Check the spelling and try again.',
  youtube_timeout: 'YouTube took too long to respond. Check your connection and try again.',
  youtube_unavailable: 'Could not reach YouTube right now — the API may be over quota. Try again shortly.',
  youtube_not_configured: 'The server has no YouTube API key set. Add YOUTUBE_API_KEY to backend/.env.',
  channel_not_in_store: 'The server no longer has that channel. Look it up again, then re-run the prediction.',
  model_unavailable: 'The prediction models are not loaded on the server yet.',
  invalid_thumbnail: 'That thumbnail could not be read. Upload a JPG or PNG under 10MB.',
  unsupported_image_type: 'Only JPG and PNG thumbnails are supported. Convert the file and try again.',
  missing_fields: 'Title, description and a thumbnail are all required.',
  prediction_failed: 'The model could not finish this prediction. Try again.',
  network_error: 'Could not reach the prediction server. Is the backend running on port 8000?',
}

function messageFor(code, fallback) {
  return MESSAGES[code] || fallback || 'Something went wrong. Try again.'
}

async function toApiError(response) {
  let code = 'prediction_failed'
  let message = null
  try {
    const body = await response.json()
    const detail = body?.detail
    if (detail && typeof detail === 'object') {
      code = detail.code || code
      message = detail.message || null
    } else if (typeof detail === 'string') {
      message = detail
    }
  } catch {
    // Non-JSON error body (a proxy 502 page, say) — keep the default code.
  }
  if (response.status === 504) code = 'youtube_timeout'
  return new ApiError(code, messageFor(code, message))
}

/**
 * Normalises the backend's snake_case into the camelCase shape the components
 * already use, and keeps channelId around for the predict call.
 */
function normaliseChannel(raw) {
  return {
    channelId: raw.channel_id,
    name: raw.name,
    avatarUrl: raw.avatar_url,
    avatarInitial: raw.avatar_initial || (raw.name?.[0] || '?').toUpperCase(),
    description: raw.description || '',
    subscriberCount: raw.subscriber_count ?? 0,
    videoCount: raw.video_count ?? 0,
    totalViewCount: raw.total_view_count ?? 0,
    location: raw.location || 'Unknown',
    category: raw.category || 'Unknown',
    channelAgeYears: raw.channel_age_years ?? 0,
    subscriberCountHidden: raw.subscriber_count_hidden ?? false,
  }
}

export async function fetchChannel(channelName) {
  let response
  try {
    response = await fetch(`${BASE}/api/channel?name=${encodeURIComponent(channelName)}`)
  } catch {
    throw new ApiError('network_error', MESSAGES.network_error)
  }

  if (!response.ok) throw await toApiError(response)
  return normaliseChannel(await response.json())
}

/**
 * @param {{channel: object, title: string, description: string, hashtags: string,
 *          thumbnailFile: File, durationMinutes: number}} payload
 */
export async function predictViews(payload) {
  const { channel, title, description, hashtags, thumbnailFile, durationMinutes } = payload

  if (!thumbnailFile) {
    throw new ApiError('invalid_thumbnail', 'Add a thumbnail — the model needs one to run.')
  }
  if (!channel?.channelId) {
    throw new ApiError('channel_not_in_store', MESSAGES.channel_not_in_store)
  }

  const form = new FormData()
  form.append('channel_id', channel.channelId)
  form.append('title', title || '')
  form.append('description', description || '')
  form.append('hashtags', hashtags || '')
  form.append('duration_minutes', String(durationMinutes ?? 0))
  form.append('video_age_years', '0')
  form.append('thumbnail', thumbnailFile)

  // Any edits made in the channel card are sent along and applied server-side
  // to the stored record, so the model sees exactly what the user sees.
  form.append(
    'channel_overrides',
    JSON.stringify({
      name: channel.name,
      description: channel.description,
      subscriber_count: channel.subscriberCount,
      total_view_count: channel.totalViewCount,
      video_count: channel.videoCount,
      location: channel.location,
      category: channel.category,
    })
  )

  let response
  try {
    response = await fetch(`${BASE}/api/predict`, { method: 'POST', body: form })
  } catch {
    throw new ApiError('network_error', MESSAGES.network_error)
  }

  if (!response.ok) throw await toApiError(response)

  const data = await response.json()
  return {
    finalPrediction: data.final_prediction,
    viewsLower: data.views_lower,
    viewsUpper: data.views_upper,
    displayText: data.display_text,
    timeline: data.timeline || [],
    defaultTimelineIndex: data.default_timeline_index ?? 0,
    thumbnailModel: data.thumbnail_model,
    textModel: data.text_model,
    ensemble: data.ensemble,
    features: data.features,
  }
}

export async function fetchHealth() {
  try {
    const response = await fetch(`${BASE}/api/health`)
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}
