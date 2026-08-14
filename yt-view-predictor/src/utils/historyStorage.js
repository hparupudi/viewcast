const PREFIX = 'viewcast_history_'

export function loadHistory(email) {
  if (!email) return []
  try {
    const raw = localStorage.getItem(PREFIX + email)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveHistory(email, history) {
  if (!email) return
  try {
    localStorage.setItem(PREFIX + email, JSON.stringify(history))
  } catch {
    // storage full or unavailable — history still works for this session
  }
}
