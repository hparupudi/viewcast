import { useRef, useState } from 'react'
import Spinner from './Spinner.jsx'
import './PredictionForm.css'

// Only these two make it to the model. Checked by MIME type and by extension,
// because browsers report an empty type for some drag-and-drop sources.
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png']
const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png']
const MAX_THUMBNAIL_BYTES = 10 * 1024 * 1024

function describeFileProblem(file) {
  const name = file.name.toLowerCase()
  const extensionOk = ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))
  const typeOk = ACCEPTED_TYPES.includes(file.type.toLowerCase())

  // A file passes on either signal — an extensionless file with a correct MIME
  // type is fine, and so is a .jpg whose type the browser failed to sniff.
  if (!extensionOk && !typeOk) {
    return 'Thumbnails must be a JPG or PNG image.'
  }
  if (file.size > MAX_THUMBNAIL_BYTES) {
    return 'That image is over 10MB. Export a smaller version and try again.'
  }
  if (file.size === 0) {
    return 'That file is empty. Pick a different image.'
  }
  return null
}

export default function PredictionForm({ onSubmit, isSubmitting }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [hashtags, setHashtags] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [thumbnailFile, setThumbnailFile] = useState(null)
  const [thumbnailPreview, setThumbnailPreview] = useState(null)
  const [errors, setErrors] = useState({})
  const fileInputRef = useRef(null)

  function clearError(field) {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handleThumbnailChange(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const problem = describeFileProblem(file)
    if (problem) {
      setErrors((prev) => ({ ...prev, thumbnail: problem }))
      setThumbnailFile(null)
      setThumbnailPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    clearError('thumbnail')
    setThumbnailFile(file)
    setThumbnailPreview(URL.createObjectURL(file))
  }

  function clearThumbnail() {
    setThumbnailFile(null)
    setThumbnailPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function validate() {
    const found = {}
    if (!title.trim()) found.title = 'Add a title — the text model reads it.'
    if (!description.trim()) found.description = 'Add a description — the text model reads it too.'
    if (!thumbnailFile) found.thumbnail = 'Upload a JPG or PNG thumbnail — the image model runs on it.'
    return found
  }

  function handleSubmit(e) {
    e.preventDefault()

    // Nothing leaves the browser until all three required inputs are present.
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      const firstField = ['title', 'description', 'thumbnail'].find((f) => found[f])
      document.getElementById(`field-${firstField}`)?.focus()
      return
    }

    onSubmit({
      title,
      description,
      hashtags,
      thumbnailFile,
      durationMinutes: Number(durationMinutes) || 0,
    })
  }

  const errorCount = Object.keys(errors).length

  return (
    <form className="prediction-form" onSubmit={handleSubmit} noValidate>
      <h3 className="form-heading">Tell us about the video</h3>

      <label className="field">
        <span>
          Title <em className="field-required">required</em>
        </span>
        <input
          id="field-title"
          type="text"
          className={errors.title ? 'field-invalid' : undefined}
          placeholder="e.g. I Built a $10,000 Gaming PC for $500"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            clearError('title')
          }}
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title && <span className="field-error">{errors.title}</span>}
      </label>

      <label className="field">
        <span>
          Description <em className="field-required">required</em>
        </span>
        <textarea
          id="field-description"
          rows={4}
          className={errors.description ? 'field-invalid' : undefined}
          placeholder="What's the video about? Paste your full description here."
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            clearError('description')
          }}
          aria-invalid={Boolean(errors.description)}
        />
        {errors.description && <span className="field-error">{errors.description}</span>}
      </label>

      <label className="field">
        <span>Hashtags</span>
        <input
          type="text"
          placeholder="#gaming #pcbuild #budget"
          value={hashtags}
          onChange={(e) => setHashtags(e.target.value)}
        />
      </label>

      <label className="field">
        <span>Duration (minutes)</span>
        <input
          type="number"
          min="0"
          step="0.1"
          placeholder="e.g. 12.5"
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(e.target.value)}
        />
        <span className="field-hint">The model weighs length. Leave blank if you have not settled on a cut yet.</span>
      </label>

      <div className="field">
        <span>
          Thumbnail <em className="field-required">required</em>
        </span>

        {thumbnailPreview ? (
          <div className="thumbnail-preview">
            <img src={thumbnailPreview} alt="Selected thumbnail preview" />
            <button type="button" className="thumbnail-remove" onClick={clearThumbnail} aria-label="Remove thumbnail">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M6 6L18 18M6 18L18 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ) : (
          <button
            id="field-thumbnail"
            type="button"
            className={'upload-btn' + (errors.thumbnail ? ' field-invalid' : '')}
            onClick={() => fileInputRef.current?.click()}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M12 16V4M12 4L7 9M12 4L17 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16V18.5C4 19.9 5.1 21 6.5 21H17.5C18.9 21 20 19.9 20 18.5V16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <span>Upload a thumbnail image</span>
            <span className="upload-hint">JPG or PNG, up to 10MB</span>
          </button>
        )}

        {errors.thumbnail && <span className="field-error">{errors.thumbnail}</span>}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          onChange={handleThumbnailChange}
          hidden
        />
      </div>

      <button type="submit" className="btn btn-primary submit-btn" disabled={isSubmitting}>
        {isSubmitting ? <Spinner size={16} label="Predicting…" /> : 'Predict view count'}
      </button>

      {errorCount > 0 && (
        <p className="form-summary-error" role="alert">
          {errorCount === 1
            ? 'One field still needs filling in before this can run.'
            : `${errorCount} fields still need filling in before this can run.`}
        </p>
      )}
    </form>
  )
}
