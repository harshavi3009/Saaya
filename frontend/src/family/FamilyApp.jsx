import { Navigate, Route, Routes } from 'react-router-dom'
import { AlertBanner, BottomNav, ErrorBoundary } from '../shared/ui'
import { getPerson } from '../shared/person.js'
import { FamilyProvider, useFamily } from './FamilyContext.jsx'
import TodayScreen from './TodayScreen.jsx'
import RosterScreen from './RosterScreen.jsx'
import AlertsScreen from './AlertsScreen.jsx'
import AddTaskScreen from './AddTaskScreen.jsx'
import MoreScreen from './MoreScreen.jsx'
import AskScreen from './AskScreen.jsx'
import InsightsScreen from './InsightsScreen.jsx'
import CircleScreen from './CircleScreen.jsx'

function Shell() {
  const { alert, dismissAlert, unseen, online } = useFamily()
  const nav = [
    { to: '/family/today', label: 'Today', icon: '📅' },
    { to: '/family/roster', label: 'Roster', icon: '👥' },
    { to: '/family/alerts', label: 'Alerts', icon: '🔔', badge: unseen },
    { to: '/family/ask', label: 'Ask', icon: '💬' },
    { to: '/family/more', label: 'More', icon: '☰' },
  ]
  return (
    <div className="max-w-md mx-auto min-h-screen pb-20">
      <div className="sticky top-0 z-40">
        {!online && <div className="bg-sand-500 text-white text-center text-sm py-1">Can't reach the server. Retrying…</div>}
        <AlertBanner alert={alert} onDismiss={dismissAlert} />
      </div>
      <ErrorBoundary>
      <Routes>
        <Route index element={<Navigate to="today" replace />} />
        <Route path="today" element={<TodayScreen />} />
        <Route path="roster" element={<RosterScreen />} />
        <Route path="alerts" element={<AlertsScreen />} />
        <Route path="add" element={<AddTaskScreen />} />
        <Route path="ask" element={<AskScreen />} />
        <Route path="insights" element={<InsightsScreen />} />
        <Route path="circle" element={<CircleScreen />} />
        <Route path="more" element={<MoreScreen />} />
      </Routes>
      </ErrorBoundary>
      <BottomNav items={nav} />
    </div>
  )
}

export default function FamilyApp() {
  if (!getPerson()) return <Navigate to="/" replace />
  return <FamilyProvider><Shell /></FamilyProvider>
}
