import { Navigate, Route, Routes } from 'react-router-dom'
import { BottomNav, EmptyState } from '../shared/ui'
import { getPerson } from '../shared/person.js'

const NAV = [
  { to: '/family/today', label: 'Today', icon: '📅' },
  { to: '/family/roster', label: 'Roster', icon: '👥' },
  { to: '/family/alerts', label: 'Alerts', icon: '🔔' },
  { to: '/family/ask', label: 'Ask', icon: '💬' },
  { to: '/family/more', label: 'More', icon: '☰' },
]

const Soon = ({ name }) => <EmptyState icon="🚧" title={name} hint="Coming in the next stage." />

export default function FamilyApp() {
  if (!getPerson()) return <Navigate to="/" replace />
  return (
    <div className="max-w-md mx-auto min-h-screen pb-20">
      <Routes>
        <Route index element={<Navigate to="today" replace />} />
        <Route path="today" element={<Soon name="Today" />} />
        <Route path="roster" element={<Soon name="Roster" />} />
        <Route path="alerts" element={<Soon name="Alerts" />} />
        <Route path="ask" element={<Soon name="Ask" />} />
        <Route path="more" element={<Soon name="More" />} />
      </Routes>
      <BottomNav items={NAV} />
    </div>
  )
}
