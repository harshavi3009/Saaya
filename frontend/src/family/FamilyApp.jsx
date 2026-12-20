import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AlertBanner, Ambient, Avatar, BellIcon, BottomNav, ChatIcon, ErrorBoundary, GridIcon, HomeIcon, ThemeToggle, UsersIcon, Wordmark } from '../shared/ui'
import useNight from '../shared/useNight.js'
import { nameOf } from './util.js'
import * as api from '../shared/api.js'
import GroupGate from '../shared/GroupGate.jsx'
import { useLive } from '../shared/live.js'
import { FamilyProvider, useFamily } from './FamilyContext.jsx'
import TodayScreen from './TodayScreen.jsx'
import RosterScreen from './RosterScreen.jsx'
import AlertsScreen from './AlertsScreen.jsx'
import AddTaskScreen from './AddTaskScreen.jsx'
import MoreScreen from './MoreScreen.jsx'
import AskScreen from './AskScreen.jsx'
import InsightsScreen from './InsightsScreen.jsx'
import CircleScreen from './CircleScreen.jsx'
import InviteScreen from './InviteScreen.jsx'

function Shell() {
  useNight()
  const { me, alert, dismissAlert, unseen, online, role } = useFamily()
  const { pathname } = useLocation()
  const nav = [
    { to: '/family/today', label: 'Today', Icon: HomeIcon },
    { to: '/family/roster', label: 'Roster', Icon: UsersIcon },
    { to: '/family/alerts', label: 'Alerts', Icon: BellIcon, badge: unseen },
    { to: '/family/ask', label: 'Ask', Icon: ChatIcon },
    { to: '/family/more', label: 'More', Icon: GridIcon },
  ]
  const wide = pathname.endsWith('/today')
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Ambient />
      {/* desktop sidebar */}
      <aside className="hidden lg:flex flex-col gap-8 sticky top-0 h-screen p-6 border-r border-line bg-surface/40 backdrop-blur">
        <Wordmark size={34} />
        <nav className="flex flex-col gap-1.5">
          {nav.map(({ to, label, Icon, badge }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `press flex items-center gap-3 rounded-2xl px-4 py-3 font-bold transition-colors ${isActive ? 'bg-accent text-ink' : 'text-fg-soft hover:bg-fg/5'}`}>
              <Icon size={22} /><span className="flex-1">{label}</span>
              {badge > 0 && <span className="bg-rose text-ink rounded-full text-xs font-extrabold min-w-5 h-5 px-1.5 flex items-center justify-center">{badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-3xl bg-surface border border-line p-3">
          <Link to="/profile" aria-label="Your profile" className="press flex flex-1 min-w-0 items-center gap-3">
            <Avatar id={me} size={44} />
            <div className="flex-1 min-w-0"><div className="text-[10px] font-extrabold tracking-widest text-muted">SIGNED IN</div><div className="font-extrabold truncate">{nameOf(me)}</div></div>
          </Link>
          <ThemeToggle className="!w-10 !h-10" />
        </div>
      </aside>

      <div className={`w-full mx-auto min-h-screen pb-32 lg:pb-12 ${wide ? 'max-w-md lg:max-w-5xl' : 'max-w-md lg:max-w-2xl'}`}>
        <div className="sticky top-0 z-40">
          {!online && <div className="bg-solid text-on-solid text-center text-sm font-semibold py-1.5">Can't reach the server. Retrying…</div>}
          <AlertBanner alert={alert} onDismiss={dismissAlert} />
          {role === 'admin' && <JoinRequestsStrip />}
        </div>
        <div className="lg:hidden px-5 pt-5"><Wordmark size={24} /></div>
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
              <Route path="invite" element={<InviteScreen />} />
              <Route path="more" element={<MoreScreen />} />
            </Routes>
          </div>
        </ErrorBoundary>
        <BottomNav items={nav} />
      </div>
    </div>
  )
}

// Admin only: "2 people want to join" until they are accepted or declined on the Profile.
function JoinRequestsStrip() {
  const [n, setN] = useState(0)
  const load = useCallback(() => { api.joinRequests().then((r) => setN(r.length)).catch(() => {}) }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'join_request' || m.kind === 'circle') load() })
  if (!n) return null
  return (
    <Link to="/profile" className="block bg-sun text-ink text-center font-extrabold py-2 animate-slide-down">
      {n === 1 ? '1 person wants' : `${n} people want`} to join · tap to choose a role
    </Link>
  )
}

export default function FamilyApp() {
  return <GroupGate need="family"><FamilyProvider><Shell /></FamilyProvider></GroupGate>
}
