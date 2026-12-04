import { AnimatePresence } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { PlanProvider } from './context/PlanContext'
import AssistantWorkspacePage from './pages/AssistantWorkspacePage'
import DashboardPage from './pages/DashboardPage'
import HistoryPage from './pages/HistoryPage'
import LandingPage from './pages/LandingPage'
import TracesPage from './pages/TracesPage'

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/assistant" element={<AssistantWorkspacePage />} />
        <Route path="/workspace" element={<AssistantWorkspacePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/traces" element={<TracesPage />} />
        <Route path="/history" element={<HistoryPage />} />
      </Routes>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <PlanProvider>
      <AppShell>
        <AnimatedRoutes />
      </AppShell>
    </PlanProvider>
  )
}
