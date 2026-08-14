import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import Home from './pages/Home.jsx'
import Functionality from './pages/Functionality.jsx'
import ComingSoon from './pages/ComingSoon.jsx'

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/predict" element={<Functionality />} />
          <Route
            path="/trends"
            element={<ComingSoon title="Trend Explorer" blurb="Browse what's climbing right now across niches, and see the signals our model weighs most heavily." />}
          />
          <Route
            path="/history"
            element={<ComingSoon title="Full History" blurb="A searchable, filterable archive of every prediction you've ever generated — synced to your Google account from the Predict page." />}
          />
          <Route
            path="/api"
            element={<ComingSoon title="API Access" blurb="Call the prediction model directly from your own tools with a simple REST endpoint." />}
          />
          <Route path="*" element={<ComingSoon title="Page not found" blurb="That page doesn't exist yet — but maybe it should." />} />
        </Routes>
      </main>
    </>
  )
}
