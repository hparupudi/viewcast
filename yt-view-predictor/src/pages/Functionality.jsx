import { useEffect, useState } from 'react'
import ChannelCard from '../components/ChannelCard.jsx'
import PredictionForm from '../components/PredictionForm.jsx'
import ResultCard from '../components/ResultCard.jsx'
import HistorySidebar from '../components/HistorySidebar.jsx'
import Spinner from '../components/Spinner.jsx'
import GoogleSignInButton from '../components/GoogleSignInButton.jsx'
import { fetchChannel, predictViews, fetchHealth, ApiError } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { loadHistory, saveHistory } from '../utils/historyStorage.js'
import './Functionality.css'

let historyIdCounter = 0

export default function Functionality() {
  const { user } = useAuth()

  const [channelQuery, setChannelQuery] = useState('')
  const [channel, setChannel] = useState(null)
  const [isLoadingChannel, setIsLoadingChannel] = useState(false)
  const [channelError, setChannelError] = useState(null)

  const [isPredicting, setIsPredicting] = useState(false)
  const [predictError, setPredictError] = useState(null)
  const [result, setResult] = useState(null)
  const [predictedTitle, setPredictedTitle] = useState('')

  const [health, setHealth] = useState(null)

  const [history, setHistory] = useState([])
  const [activeHistoryId, setActiveHistoryId] = useState(null)

  // Ask the backend what it can actually do, so missing weights or a missing
  // API key surface as a banner instead of a failed request later on.
  useEffect(() => {
    let cancelled = false
    fetchHealth().then((data) => {
      if (!cancelled) setHealth(data)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Load this account's saved history when a user signs in; clear back to a
  // session-only, empty list when they sign out.
  useEffect(() => {
    setHistory(user ? loadHistory(user.email) : [])
    setActiveHistoryId(null)
  }, [user])

  // Persist history to this account as it changes.
  useEffect(() => {
    if (user) saveHistory(user.email, history)
  }, [user, history])

  async function runChannelLookup() {
    if (!channelQuery.trim() || isLoadingChannel) return

    setIsLoadingChannel(true)
    setChannelError(null)
    setPredictError(null)
    setResult(null)
    setActiveHistoryId(null)

    try {
      const data = await fetchChannel(channelQuery.trim())
      setChannel(data)
    } catch (err) {
      // Each failure mode gets its own copy: a misspelled name and a YouTube
      // timeout call for different reactions from the user.
      setChannel(null)
      setChannelError({
        code: err instanceof ApiError ? err.code : 'prediction_failed',
        message: err.message,
      })
    } finally {
      setIsLoadingChannel(false)
    }
  }

  function handleChannelSubmit(e) {
    e.preventDefault()
    runChannelLookup()
  }

  async function handlePredictSubmit(formValues) {
    setIsPredicting(true)
    setPredictError(null)
    setResult(null)

    try {
      const prediction = await predictViews({ channel, ...formValues })
      setResult(prediction)
      setPredictedTitle(formValues.title)

      historyIdCounter += 1
      const entry = {
        id: historyIdCounter,
        title: formValues.title,
        channelName: channel.name,
        exponent: prediction.finalPrediction,
        displayText: prediction.displayText,
        timeline: prediction.timeline,
        defaultTimelineIndex: prediction.defaultTimelineIndex,
        viewsLower: prediction.viewsLower,
        viewsUpper: prediction.viewsUpper,
        thumbnailPrediction: prediction.thumbnailModel?.prediction,
        textPrediction: prediction.textModel?.prediction,
        ensemblePrediction: prediction.ensemble?.prediction,
        timestamp: Date.now(),
      }
      setHistory((prev) => [entry, ...prev])
      setActiveHistoryId(entry.id)
    } catch (err) {
      setPredictError(err.message)
    } finally {
      setIsPredicting(false)
    }
  }

  function handleHistorySelect(entry) {
    setResult({
      finalPrediction: entry.exponent,
      displayText: entry.displayText,
      timeline: entry.timeline || [],
      defaultTimelineIndex: entry.defaultTimelineIndex ?? 0,
      viewsLower: entry.viewsLower,
      viewsUpper: entry.viewsUpper,
      thumbnailModel: { prediction: entry.thumbnailPrediction },
      textModel: { prediction: entry.textPrediction },
      ensemble: { prediction: entry.ensemblePrediction },
    })
    setPredictedTitle(entry.title)
    setPredictError(null)
    setActiveHistoryId(entry.id)
  }

  const serverWarning = buildServerWarning(health)

  return (
    <div className="functionality-layout">
      <div className="functionality-main">
        <div className="page-shell functionality-inner">
          <header className="functionality-header">
            <span className="hero-eyebrow">Predict</span>
            <h1>Run a prediction</h1>
            <p>Look up a channel, describe the video, and get a view estimate grounded in real channel data.</p>
          </header>

          {serverWarning && (
            <div className="server-warning" role="status">
              <strong>{serverWarning.title}</strong>
              <span>{serverWarning.body}</span>
            </div>
          )}

          {!user && (
            <div className="signin-banner">
              <div>
                <span className="signin-banner-title">Sign in to save your history</span>
                <span className="signin-banner-copy">Predictions you run now will disappear when you leave this page.</span>
              </div>
              <GoogleSignInButton />
            </div>
          )}

          <form className="channel-search" onSubmit={handleChannelSubmit}>
            <input
              type="text"
              placeholder="Enter a YouTube channel name…"
              value={channelQuery}
              onChange={(e) => setChannelQuery(e.target.value)}
              aria-label="YouTube channel name"
            />
            <button type="submit" className="btn btn-primary" disabled={isLoadingChannel || !channelQuery.trim()}>
              {isLoadingChannel ? <Spinner size={16} /> : 'Look up channel'}
            </button>
          </form>

          {channelError && (
            <p className={'channel-error' + (channelError.code === 'youtube_timeout' ? ' channel-error-timeout' : '')}>
              {channelError.message}
              {(channelError.code === 'youtube_timeout' || channelError.code === 'network_error') && (
                <button type="button" className="retry-link" onClick={runChannelLookup}>
                  Retry
                </button>
              )}
            </p>
          )}

          {isLoadingChannel && (
            <div className="channel-loading">
              <Spinner size={20} label="Fetching channel info…" />
            </div>
          )}

          {channel && !isLoadingChannel && (
            <div className="functionality-section">
              <ChannelCard channel={channel} onSave={setChannel} />
            </div>
          )}

          {channel && !isLoadingChannel && (
            <div className="functionality-section">
              <PredictionForm onSubmit={handlePredictSubmit} isSubmitting={isPredicting} />
            </div>
          )}

          {predictError && <p className="channel-error">{predictError}</p>}

          {result && (
            <div className="functionality-section">
              <ResultCard result={result} title={predictedTitle} />
            </div>
          )}
        </div>
      </div>

      <HistorySidebar history={history} onSelect={handleHistorySelect} activeId={activeHistoryId} />
    </div>
  )
}

// Turns /api/health into a single banner, or nothing when the server is ready.
function buildServerWarning(health) {
  // health is null when the backend is unreachable; the request that follows
  // will say so far more usefully than a banner would.
  if (!health) return null

  const LABELS = {
    thumbnail_weights: 'thumbnail model',
    text_checkpoint: 'text model',
    catboost_model: 'final model',
  }

  const missing = Object.keys(LABELS).filter((key) => health[key] && !health[key].present)
  if (missing.length) {
    return {
      title: 'Models not loaded',
      body: `The server cannot find the ${missing.map((k) => LABELS[k]).join(', ')} file(s). Check the paths in backend/.env.`,
    }
  }

  const failed = Object.keys(health.errors || {})
  if (failed.length) {
    return {
      title: 'A model failed to load',
      body: `${Object.values(health.errors)[0]}`,
    }
  }

  if (health.youtube_api_key_set === false) {
    return {
      title: 'YouTube lookup is not configured',
      body: 'Add YOUTUBE_API_KEY to backend/.env and restart the server to search for channels.',
    }
  }

  return null
}
