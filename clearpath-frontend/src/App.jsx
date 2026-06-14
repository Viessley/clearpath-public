import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './Pages/HomePage'
import DecisionTreePage from './Pages/DecisionTreePage'
import AIChatPage from './Pages/AIChatPage'
import CheatsheetPage from './Pages/CheatsheetPage'
import AuthPage from './Pages/AuthPage'
import AuthCallbackPage from './Pages/AuthCallbackPage'
import KitViewPage from './Pages/KitViewPage'
import QuizPage from './Pages/QuizPage'
import FeedbackPage from './Pages/FeedbackPage'

import GamePlanPage from './Pages/GamePlanPage'
import ComingSoonPage from './Pages/ComingSoonPage'
import StudyModePage from './Pages/StudyModePage'
import MockTestPage from './Pages/MockTestPage'
import FogMapPage from './Pages/FogMapPage'
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/decision-tree" element={<DecisionTreePage />} />
        <Route path="/ai-chat" element={<AIChatPage />} />
        <Route path="/cheatsheet" element={<CheatsheetPage />} />
        <Route path="/fog-map" element={<FogMapPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/kit/:id" element={<KitViewPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        {/* Old reports deep links (PWA caches, saved bookmarks) land on Feedback */}
        <Route path="/quiz-reports" element={<FeedbackPage />} />
        <Route path="/mock-test" element={<MockTestPage />} />

        <Route path="/study-mode" element={<StudyModePage />} />
        <Route path="/game-plan" element={<GamePlanPage />} />
        <Route path="/coming-soon" element={<ComingSoonPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App