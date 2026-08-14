# Viewcast — YouTube view count predictor UI

A Vite + React front end for a model that predicts a YouTube video's view
count (log scale) from its thumbnail, title, description, hashtags, and
channel metadata.

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL (usually http://localhost:5173).

## Project structure

```
src/
  api/
    mockApi.js          # Mock backend calls — replace with real fetch() calls
  components/
    Navbar.jsx           # Top nav with links to Predict + placeholder pages
    BackgroundIcons.jsx  # Decorative floating icons behind the hero
    ViewTicker.jsx        # Animated counter, hero's signature element
    ChannelCard.jsx       # Channel display + inline edit form
    PredictionForm.jsx    # Title / description / hashtags / thumbnail upload
    ResultCard.jsx        # Prominent predicted view count
    HistorySidebar.jsx    # Collapsible list of past predictions
    Spinner.jsx
  pages/
    Home.jsx              # Marketing landing page
    Functionality.jsx     # The working predictor (channel lookup + form)
    ComingSoon.jsx         # Placeholder for Trends / Compare / History / API
  styles/
    index.css              # Design tokens (color, type, spacing) + resets
```

## Setting up Google sign-in

The Predict page has a "Sign in with Google" button that, once configured,
persists each account's prediction history across sessions (stored in
`localStorage`, keyed by the signed-in email — see `src/utils/historyStorage.js`).

1. In the [Google Cloud Console](https://console.cloud.google.com/apis/credentials),
   create an **OAuth client ID** of type **Web application**.
2. Add `http://localhost:5173` (and your production URL, once you have one)
   under **Authorized JavaScript origins**.
3. Copy `.env.example` to `.env` and paste the client ID into
   `VITE_GOOGLE_CLIENT_ID`.
4. Restart `npm run dev`.

Without a client ID configured, the button shows a "Sign-in not configured"
placeholder instead of erroring, and predictions still work — they just
aren't saved once you leave the page.

Note: this only handles client-side sign-in (Google Identity Services). A
production app should also verify the ID token on your backend before
trusting the user's identity for anything sensitive.

## Wiring up a real backend

All network calls are mocked in `src/api/mockApi.js` so the UI is fully
interactive without a backend. Two functions to replace:

- `fetchChannel(channelName)` → should `POST /api/channel` with
  `{ channelName }` and resolve a `ChannelInfo` object (see the JSDoc
  typedef in that file for the exact shape the UI expects).
- `predictViews(payload)` → should `POST /api/predict` (as
  `multipart/form-data` if you're sending the thumbnail file directly)
  with the channel info, title, description, hashtags, and thumbnail file,
  and resolve `{ predictedViews, logScore, confidence }`.

Everything downstream (the channel card, the edit form, the result card,
history) already consumes those shapes, so swapping the function bodies for
real `fetch` calls is the only change needed.

## Pages wired into the navbar

- **Predict** — fully built (this is the "Functionality" page).
- **Trends**, **History**, **API** — placeholder routes so the navigation
  reads as a complete product; each renders a short "coming soon" blurb and
  links back to Predict. Swap in real pages as you build them.

## Log-scale predictions

The model predicts on a log scale, so the UI shows the order-of-magnitude
bracket a video falls into (e.g. `10^5` → 100,000–999,999 views) rather than
a falsely-precise number. See `src/utils/logRange.js` for the conversion —
`logRangeFromScore(logScore)` is what both the hero ticker and the
Predict-page result card use.
