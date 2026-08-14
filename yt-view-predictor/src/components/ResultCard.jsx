import { useEffect, useState } from 'react'
import { logRangeFromExponent } from '../utils/logRange.js'
import './ResultCard.css'

// Each branch reports its own decade, so a disagreement between the thumbnail
// and the text is visible rather than buried inside the stack.
const STAGES = [
  { key: 'thumbnailModel', label: 'Thumbnail' },
  { key: 'textModel', label: 'Text' },
  { key: 'ensemble', label: 'Weighted' },
]

export default function ResultCard({ result, title }) {
  const timeline = result?.timeline ?? []
  const hasTimeline = timeline.length > 1

  // The backend scores every horizon in one request, so dragging the slider
  // reads from an array rather than firing a new prediction.
  const [index, setIndex] = useState(result?.defaultTimelineIndex ?? 0)

  useEffect(() => {
    setIndex(result?.defaultTimelineIndex ?? 0)
  }, [result])

  if (!result) return null

  const point = hasTimeline ? timeline[Math.min(index, timeline.length - 1)] : null
  const exponent = point ? point.prediction : result.finalPrediction
  const rangeText =
    point?.display_text ||
    result.displayText ||
    logRangeFromExponent(exponent).rangeText

  return (
    <div className="result-card">
      <span className="result-eyebrow">Prediction for “{title}”</span>
      <span className="result-number mono gradient-text">{rangeText}</span>
      <span className="result-label">
        {point ? `predicted views after ${point.label}` : 'predicted views'}
      </span>

      {hasTimeline && (
        <div className="timeframe">
          <div className="timeframe-head">
            <span className="timeframe-title">Timeframe</span>
            <span className="timeframe-value mono">{point.label}</span>
          </div>

          <input
            className="timeframe-slider"
            type="range"
            min={0}
            max={timeline.length - 1}
            step={1}
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
            aria-label="Timeframe after publishing"
            aria-valuetext={`${point.label}, ${rangeText} views`}
          />

          <div className="timeframe-ticks" aria-hidden="true">
            {timeline.map((tick, i) => (
              <button
                key={tick.days}
                type="button"
                className={'timeframe-tick' + (i === index ? ' timeframe-tick-active' : '')}
                onClick={() => setIndex(i)}
                tabIndex={-1}
              >
                {tick.label}
              </button>
            ))}
          </div>

          <p className="timeframe-note">
            Each stop re-scores the video at that age rather than fitting a curve
            to one number, so the steps between decades are the model's own.
          </p>
        </div>
      )}

      <div className="result-stages">
        {STAGES.map(({ key, label }) => {
          const stage = result[key]
          if (!stage || stage.prediction === undefined || stage.prediction === null) return null
          return (
            <div className="result-stage" key={key}>
              <span className="result-stage-label">{label}</span>
              <span className="result-stage-value mono">10^{stage.prediction}</span>
            </div>
          )
        })}
        <div className="result-stage result-stage-final">
          <span className="result-stage-label">Final</span>
          <span className="result-stage-value mono">10^{exponent}</span>
        </div>
      </div>
    </div>
  )
}
