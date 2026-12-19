import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AlertBanner, BellIcon, BottomNav, ChatIcon, ErrorBoundary, GridIcon, HomeIcon, UsersIcon } from '../shared/ui'
import { getPerson, signedIn } from '../shared/person.js'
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
  const { pathname } = useLocation()
  const nav = [
    { to: '/family/today', label: 'Today', Icon: HomeIcon },
    { to: '/family/roster', label: 'Roster', Icon: UsersIcon },
    { to: '/family/alerts', label: 'Alerts', Icon: BellIcon, badge: unseen },
    { to: '/family/ask', label: 'Ask', Icon: ChatIcon },
    { to: '/family/more', label: 'More', Icon: GridIcon },
  ]
  return (
    <div className="max-w-md mx-auto min-h-screen pb-28">
      <div className="sticky top-0 z-40">
        {!online && <div className="bg-ink text-white text-center text-sm font-semibold py-1.5">Can't reach the server. Retrying…</div>}
        <AlertBanner alert={alert} onDismiss={dismissAlert} />
      </div>
      <ErrorBoundary key={pathname}>
        {/* key = route, so every screen replays its entrance animation */}
        <div key={pathname}>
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
        </div>
      </ErrorBoundary>
      <BottomNav items={nav} />
    </div>
  )
}

export default function FamilyApp() {
  if (!signedIn() || getPerson() === 'ma') return <Navigate to="/" replace />
  return <FamilyProvider><Shell /></FamilyProvider>
}
