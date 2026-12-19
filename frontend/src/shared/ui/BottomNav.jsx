import { NavLink } from 'react-router-dom'

// items: [{ to, label, icon, badge? }]
export default function BottomNav({ items }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 flex bg-white border-t border-sand-200 pb-[env(safe-area-inset-bottom)]">
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center py-2 min-h-14 text-xs font-medium relative ${
              isActive ? 'text-brand-600' : 'text-sand-500'
            }`
          }
        >
          <span className="text-2xl leading-none">{it.icon}</span>
          <span>{it.label}</span>
          {it.badge > 0 && (
            <span className="absolute top-1 right-1/4 bg-danger text-white rounded-full text-[10px] min-w-4 h-4 px-1 flex items-center justify-center">
              {it.badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
