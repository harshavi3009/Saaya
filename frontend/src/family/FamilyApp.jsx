import React from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'

const NAV_ITEMS = [
  { path: '/family', label: 'Today', icon: '📅' },
  { path: '/family/roster', label: 'Roster', icon: '👥' },
  { path: '/family/alerts', label: 'Alerts', icon: '🔔' },
  { path: '/family/handover', label: 'Handover', icon: '🤝' },
  { path: '/family/add-task', label: 'Add Task', icon: '➕' },
  { path: '/family/insights', label: 'Insights', icon: '📊' },
  { path: '/family/circle', label: 'Circle', icon: '👨‍👩‍👧‍👦' },
]

export default function FamilyApp() {
  const location = useLocation()

  return (
    <div className="min-h-screen bg-saaya-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-saaya-200 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-saaya-800">Saaya Family</h1>
          <Link to="/" className="text-sm text-saaya-500 hover:text-saaya-700">← Switch Person</Link>
        </div>
      </header>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-saaya-200 px-2 py-2 safe-area-bottom z-10">
        <div className="max-w-2xl mx-auto flex justify-around">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors ${
                location.pathname.startsWith(item.path)
                  ? 'text-saaya-600 bg-saaya-100'
                  : 'text-saaya-400 hover:text-saaya-600'
              }`}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* Content */}
      <main className="flex-1 pb-20 px-4 py-4 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}